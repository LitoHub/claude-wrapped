// Lee el export de datos de claude.ai (Ajustes > Privacidad > Exportar datos) y lo lleva al mismo
// formato parcial que produce el escáner de Claude Code. Acepta el .zip, la carpeta o conversations.json.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { conteoVacio, leerPrompt, leerRespuesta, generoDe } from './texto.mjs';

function buscar(dir, nombre, nivel = 3) {
  let lista; try { lista = fs.readdirSync(dir, { withFileTypes: true }); } catch { return null; }
  const directo = lista.find(e => e.isFile() && e.name === nombre);
  if (directo) return path.join(dir, nombre);
  if (nivel > 0) for (const e of lista) if (e.isDirectory()) { const r = buscar(path.join(dir, e.name), nombre, nivel - 1); if (r) return r; }
  return null;
}

// Descomprime con las herramientas del sistema (unzip en Mac y Linux, tar en Windows 10+).
function descomprimir(zip) {
  const destino = fs.mkdtempSync(path.join(os.tmpdir(), 'wrapped-chats-'));
  const intentos = [['unzip', ['-o', '-q', zip, '-d', destino]], ['tar', ['-xf', zip, '-C', destino]]];
  for (const [cmd, args] of intentos) {
    const r = spawnSync(cmd, args, { stdio: 'ignore' });
    if (r.status === 0 && buscar(destino, 'conversations.json')) return destino;
  }
  fs.rmSync(destino, { recursive: true, force: true });
  throw new Error('no pude descomprimir el .zip. Descomprímelo a mano y pásame la carpeta');
}

function cargar(entrada) {
  const ruta = path.resolve(entrada.replace(/^~(?=$|[\\/])/, os.homedir()));
  if (!fs.existsSync(ruta)) throw new Error(`no encuentro ${ruta}`);
  let carpeta = null, temporal = null, archivo = ruta;
  if (fs.statSync(ruta).isDirectory()) carpeta = ruta;
  else if (/\.zip$/i.test(ruta)) carpeta = temporal = descomprimir(ruta);
  if (carpeta) {
    archivo = buscar(carpeta, 'conversations.json');
    if (!archivo) throw new Error(`no hay conversations.json dentro de ${ruta}`);
  }
  try {
    const leer = f => JSON.parse(fs.readFileSync(f, 'utf8'));
    const hermano = path.join(path.dirname(archivo), 'projects.json');
    let conversaciones;
    try { conversaciones = leer(archivo); } catch (e) { throw new Error(`conversations.json no se pudo leer (${e.message})`); }
    let proyectos = null;
    try { if (fs.existsSync(hermano)) proyectos = leer(hermano); } catch {}
    return { conversaciones, proyectos };
  } finally { if (temporal) fs.rmSync(temporal, { recursive: true, force: true }); }
}

// El texto de un mensaje ha venido como campo "text" y también como bloques en "content".
function textoDe(m) {
  if (Array.isArray(m.content)) {
    const t = m.content.filter(b => b?.type === 'text' && typeof b.text === 'string').map(b => b.text).join('\n');
    if (t) return t;
  }
  return typeof m.text === 'string' ? m.text : typeof m.content === 'string' ? m.content : '';
}

const dos = n => String(n).padStart(2, '0');
const claveDia = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
export const PROYECTO_APP = 'Chats en la app';

export function leerExport(entrada, anio, pausaMs) {
  const { conversaciones, proyectos } = cargar(entrada);
  const lista = Array.isArray(conversaciones) ? conversaciones : Array.isArray(conversaciones?.conversations) ? conversaciones.conversations : [];
  const P = {
    archivos: 0, bytes: 0, conteo: conteoVacio(),
    modelos: {}, herramientas: {}, skills: {}, comandos: {}, mcp: {}, agentes: {},
    porHora: new Array(24).fill(0), porDiaSemana: new Array(7).fill(0), dias: {}, sesiones: [], primer: null,
  };
  const dia = k => (P.dias[k] ||= { p: 0, m: 0, t: 0 });
  const app = { chats: 0, mensajes: 0, artefactos: 0, adjuntos: 0, proyectos: 0, masLargo: null };
  const visto = { chats: lista.length, mensajes: 0, anios: {}, camposChat: null, camposMensaje: null };

  for (const c of lista) {
    if (!c || typeof c !== 'object') continue;
    visto.camposChat ||= Object.keys(c).slice(0, 12);
    const crudos = Array.isArray(c.chat_messages) ? c.chat_messages : Array.isArray(c.messages) ? c.messages : [];
    visto.mensajes += crudos.length;
    if (crudos[0] && typeof crudos[0] === 'object') visto.camposMensaje ||= Object.keys(crudos[0]).slice(0, 12);
    const msgs = [];
    for (const m of crudos) {
      if (!m || typeof m !== 'object') continue;
      const t = Date.parse(m.created_at || m.updated_at || m.timestamp || c.created_at);
      if (!t) continue;
      const a = new Date(t).getFullYear();
      visto.anios[a] = (visto.anios[a] || 0) + 1;
      if (a === anio) msgs.push({ m, t });
    }
    if (!msgs.length) continue;
    msgs.sort((x, y) => x.t - y.t);
    let prompts = 0, respuestas = 0, muestra = '', nMuestra = 0;
    for (const { m, t } of msgs) {
      const d = new Date(t), k = claveDia(d);
      const quien = String(m.sender || m.role || '').toLowerCase();
      const texto = textoDe(m).trim();
      app.adjuntos += (m.attachments?.length || 0) + (m.files?.length || 0);
      for (const b of Array.isArray(m.content) ? m.content : []) {
        if (b?.type === 'tool_use' && /artifact/i.test(b.name || '') && (b.input?.command || 'create') === 'create') app.artefactos++;
      }
      if (quien === 'assistant') {
        respuestas++; app.mensajes++; P.conteo.respuestas++; dia(k).m++;
        if (texto) leerRespuesta(P.conteo, texto);
      } else if (quien === 'human' || quien === 'user') {
        app.mensajes++;
        if (!texto) continue;
        prompts++; P.conteo.prompts++; dia(k).p++;
        P.porHora[d.getHours()]++; P.porDiaSemana[d.getDay()]++;
        leerPrompt(P.conteo, texto);
        if (nMuestra < 4) { muestra += ' ' + texto.slice(0, 1200); nMuestra++; }
        if (!P.primer || t < P.primer.ts) P.primer = { ts: t, texto: texto.replace(/\s+/g, ' ').slice(0, 170), proyecto: 'la app de Claude' };
      }
    }
    if (!prompts) continue;
    app.chats++;
    const tramos = [];
    let a = msgs[0].t, b = a;
    for (let i = 1; i < msgs.length; i++) { const t = msgs[i].t; if (t - b <= pausaMs) b = t; else { tramos.push(a, b + 60000); a = b = t; } }
    tramos.push(a, b + 60000);
    let activo = 0; for (let i = 0; i < tramos.length; i += 2) activo += tramos[i + 1] - tramos[i];
    if (!app.masLargo || msgs.length > app.masLargo.mensajes) app.masLargo = { titulo: String(c.name || '').trim().slice(0, 70) || 'Chat sin título', mensajes: msgs.length };
    P.sesiones.push({ proyecto: PROYECTO_APP, ini: msgs[0].t, fin: msgs.at(-1).t, activoMs: activo, prompts, msgs: respuestas, genero: generoDe(muestra), tramos, app: true });
  }
  if (Array.isArray(proyectos)) app.proyectos = proyectos.filter(p => !p?.created_at || new Date(p.created_at).getFullYear() === anio).length;
  return { parcial: P, app, visto };
}
