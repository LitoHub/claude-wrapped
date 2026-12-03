// Hilo de trabajo: lee transcripciones de Claude Code (.jsonl) y devuelve un parcial que se puede sumar.
// Solo lectura. Lo único que sale del hilo son conteos, nunca rutas de archivos ni texto de prompts
// (salvo el primer prompt del año, recortado, que se muestra en la historia).
import { parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { conteoVacio, leerPrompt, leerRespuesta, generoDe } from './texto.mjs';

const { archivos, anio, pausaMs } = workerData;

const P = {
  archivos: 0, bytes: 0,
  conteo: conteoVacio(),
  modelos: {}, herramientas: {}, skills: {}, comandos: {}, mcp: {}, agentes: {},
  porHora: new Array(24).fill(0), porDiaSemana: new Array(7).fill(0),
  dias: {},
  sesiones: [],
  primer: null,
};
const vistos = new Set();        // líneas ya contadas (las sesiones retomadas repiten historial)
const mensajesCobrados = new Set(); // ids de respuesta cuyo consumo ya se sumó
const tocados = new Set();

const suma = (obj, k, n = 1) => { obj[k] = (obj[k] || 0) + n; };
const dos = n => String(n).padStart(2, '0');
const claveDia = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const dia = k => (P.dias[k] ||= { p: 0, m: 0, t: 0 });

const COMANDOS_DE_FABRICA = new Set(('clear compact model config help resume login logout cost status exit quit memory permissions doctor init mcp hooks agents context usage rewind effort fast vim theme terminal-setup ide add-dir export bug feedback release-notes statusline upgrade plugin plugins output-style todos tasks bashes privacy-settings rename stats insights goal loop sandbox btw copy skills remote-control install-github-app').split(' '));

function nombreProyecto(cwd, carpeta) {
  if (cwd) {
    const raiz = cwd.split(/[\\/]\.claude[\\/]worktrees[\\/]/)[0].replace(/[\\/]+$/, '');
    const base = raiz.split(/[\\/]/).pop();
    if (base) return base;
  }
  return carpeta.replace(/^-+/, '').split('-').pop() || 'sin nombre';
}

// Texto que la persona tecleó, o null si la línea es un resultado de herramienta o ruido del sistema.
function textoHumano(contenido) {
  if (typeof contenido === 'string') return contenido;
  if (!Array.isArray(contenido)) return null;
  const trozos = [];
  for (const b of contenido) {
    if (!b || typeof b !== 'object') continue;
    if (b.type === 'tool_result') return null;
    if (b.type === 'text' && typeof b.text === 'string' && !b.text.trimStart().startsWith('<system-reminder')) trozos.push(b.text);
  }
  return trozos.length ? trozos.join('\n') : null;
}

function leerArchivo(ruta) {
  const tam = fs.statSync(ruta).size;
  P.archivos++; P.bytes += tam;
  const esSub = /[\\/]subagents[\\/]/.test(ruta);
  const carpeta = ruta.split(/[\\/]projects[\\/]/)[1]?.split(/[\\/]/)[0] || '';
  const S = { cwd: null, marcas: [], prompts: 0, msgs: 0, muestra: '', nMuestra: 0 };

  const fd = fs.openSync(ruta, 'r');
  const trozo = Buffer.allocUnsafe(1 << 21);
  let resto = null, pos = 0;
  try {
    for (;;) {
      const n = fs.readSync(fd, trozo, 0, trozo.length, pos);
      if (n <= 0) break;
      pos += n;
      let datos = resto ? Buffer.concat([resto, trozo.subarray(0, n)]) : trozo.subarray(0, n);
      let ini = 0, fin;
      while ((fin = datos.indexOf(10, ini)) !== -1) {
        if (fin > ini) linea(datos.toString('utf8', ini, fin), S, esSub);
        ini = fin + 1;
      }
      resto = ini < datos.length ? Buffer.from(datos.subarray(ini)) : null;
    }
    if (resto?.length) linea(resto.toString('utf8'), S, esSub);
  } finally { fs.closeSync(fd); }

  if (esSub || !S.marcas.length) return;
  // Tiempo activo: tramos de actividad continua. Una pausa más larga que `pausaMs` corta el tramo.
  S.marcas.sort((a, b) => a - b);
  const tramos = [];
  let a = S.marcas[0], b = a;
  for (let i = 1; i < S.marcas.length; i++) {
    const t = S.marcas[i];
    if (t - b <= pausaMs) b = t; else { tramos.push(a, b + 60000); a = b = t; }
  }
  tramos.push(a, b + 60000);
  let activo = 0;
  for (let i = 0; i < tramos.length; i += 2) activo += tramos[i + 1] - tramos[i];
  P.sesiones.push({
    proyecto: nombreProyecto(S.cwd, carpeta), ini: S.marcas[0], fin: S.marcas.at(-1), activoMs: activo,
    prompts: S.prompts, msgs: S.msgs, genero: generoDe(S.muestra), tramos,
  });
}

const RX_MARCA = /"timestamp":"([^"]{20,35})"/;

function linea(s, S, esSub) {
  // Las líneas con resultados de herramientas pueden pesar megas; de ellas solo interesa la hora.
  if (s.length > 200000 && s.includes('"tool_result"') && !s.includes('"type":"assistant"')) {
    const m = RX_MARCA.exec(s.slice(-3000)) || RX_MARCA.exec(s.slice(0, 3000));
    const t = m ? Date.parse(m[1]) : 0;
    if (t && new Date(t).getFullYear() === anio && !esSub) S.marcas.push(t);
    return;
  }
  if (!s.includes('"timestamp"')) return;
  let o;
  try { o = JSON.parse(s); } catch { return; }
  if (o.type !== 'user' && o.type !== 'assistant') return;
  const t = Date.parse(o.timestamp);
  if (!t) return;
  const d = new Date(t);
  if (d.getFullYear() !== anio) return;
  const lateral = esSub || o.isSidechain === true;
  if (!S.cwd && typeof o.cwd === 'string') S.cwd = o.cwd;
  if (!lateral) S.marcas.push(t);
  if (o.uuid) { if (vistos.has(o.uuid)) return; vistos.add(o.uuid); }
  const k = claveDia(d);

  if (o.type === 'assistant') return respuesta(o, S, k, lateral);
  if (lateral || o.isMeta || o.isCompactSummary) return;

  const bruto = textoHumano(o.message?.content);
  if (bruto == null) return;
  let texto = bruto.trim();
  if (!texto) return;
  if (texto.startsWith('[Request interrupted')) { P.conteo.interrupciones++; return; }
  const cmd = /<command-name>\s*\/?([^<\s]+)\s*<\/command-name>/.exec(texto);
  if (cmd) {
    P.conteo.comandosSlash++;
    if (!COMANDOS_DE_FABRICA.has(cmd[1])) suma(P.comandos, cmd[1]);
    const args = /<command-args>([\s\S]*?)<\/command-args>/.exec(texto);
    texto = args?.[1].trim() || '';
    if (!texto) { P.conteo.prompts++; S.prompts++; dia(k).p++; P.porHora[d.getHours()]++; P.porDiaSemana[d.getDay()]++; return; }
  } else if (texto.startsWith('<') || texto.startsWith('Caveat:') || texto.startsWith('This session is being continued')) return;

  P.conteo.prompts++; S.prompts++;
  dia(k).p++;
  P.porHora[d.getHours()]++; P.porDiaSemana[d.getDay()]++;
  leerPrompt(P.conteo, texto);
  if (S.nMuestra < 4) { S.muestra += ' ' + texto.slice(0, 1200); S.nMuestra++; }
  if (!P.primer || t < P.primer.ts) P.primer = { ts: t, texto: texto.replace(/\s+/g, ' ').slice(0, 170), proyecto: nombreProyecto(S.cwd, '') };
}

function respuesta(o, S, k, lateral) {
  const m = o.message;
  if (!m || !m.model || m.model === '<synthetic>') return;
  if (m.id && !mensajesCobrados.has(m.id)) {
    mensajesCobrados.add(m.id);
    const u = m.usage || {};
    const mod = (P.modelos[m.model] ||= { n: 0, in: 0, out: 0, cr: 0, cw5: 0, cw1: 0 });
    const escritura = u.cache_creation_input_tokens || 0;
    const unaHora = u.cache_creation?.ephemeral_1h_input_tokens || 0;
    mod.n++;
    mod.in += u.input_tokens || 0; mod.out += u.output_tokens || 0; mod.cr += u.cache_read_input_tokens || 0;
    mod.cw1 += unaHora; mod.cw5 += Math.max(0, escritura - unaHora);
    dia(k).t += (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_read_input_tokens || 0) + escritura;
    P.conteo.busquedas += u.server_tool_use?.web_search_requests || 0;
    if (!lateral) { P.conteo.respuestas++; S.msgs++; dia(k).m++; }
  }
  if (!Array.isArray(m.content)) return;
  for (const b of m.content) {
    if (b?.type === 'text' && typeof b.text === 'string') { leerRespuesta(P.conteo, b.text); continue; }
    if (b?.type !== 'tool_use') continue;
    const nombre = String(b.name || '?'), e = b.input || {};
    if (nombre.startsWith('mcp__')) { suma(P.herramientas, 'MCP'); suma(P.mcp, nombre.split('__')[1] || 'mcp'); continue; }
    suma(P.herramientas, nombre);
    switch (nombre) {
      case 'Skill': { const sk = e.skill || e.command; if (sk) suma(P.skills, String(sk).replace(/^\//, '')); break; }
      case 'Task': case 'Agent': P.conteo.subagentes++; suma(P.agentes, e.subagent_type || 'general'); break;
      case 'WebSearch': P.conteo.busquedas++; break;
      case 'Bash':
        if (typeof e.command === 'string') {
          if (/\bgit\s+(-\S+\s+)*commit\b/.test(e.command)) P.conteo.commits++;
          if (/\bgit\s+(-\S+\s+)*push\b/.test(e.command)) P.conteo.pushes++;
        }
        break;
      case 'Write': if (typeof e.content === 'string') P.conteo.lineas += e.content.split('\n').length; break;
      case 'Edit': if (typeof e.new_string === 'string') P.conteo.lineas += e.new_string.split('\n').length; break;
      case 'MultiEdit': for (const ed of Array.isArray(e.edits) ? e.edits : []) if (typeof ed?.new_string === 'string') P.conteo.lineas += ed.new_string.split('\n').length; break;
    }
    if (/^(Write|Edit|MultiEdit|NotebookEdit)$/.test(nombre)) {
      const f = e.file_path || e.notebook_path;
      if (typeof f === 'string' && tocados.size < 300000) tocados.add(f);
    }
  }
}

for (const ruta of archivos) {
  try { leerArchivo(ruta); } catch { /* archivo ilegible: se omite */ }
  parentPort.postMessage({ avance: 1 });
}
P.conteo.archivosTocados = tocados.size;
parentPort.postMessage({ parcial: P });
