#!/usr/bin/env node
// Claude Wrapped en español. Lee el historial de Claude Code de este computador y arma una historia
// para pasar con el dedo, con música y una tarjeta para compartir. Nada se sube a internet.
//
//   node wrapped.mjs [--anio 2026] [--nombre Ana] [--chats <export de claude.ai>] [--salida <carpeta>] [--no-abrir] [--demo]
//
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parcialVacio, sumar, calcular } from './lib/calculo.mjs';
import { leerExport } from './lib/chats.mjs';
import { construirPagina } from './lib/pagina.mjs';
import { datosDemo } from './lib/demo.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const PAUSA_MS = 5 * 60 * 1000; // más de 5 minutos sin actividad no cuenta como tiempo con Claude
const decir = (...t) => process.stderr.write(t.join(' ') + '\n');

// ---- opciones ----
const args = process.argv.slice(2);
function opcion(...nombres) {
  for (const n of nombres) {
    const i = args.indexOf('--' + n);
    if (i !== -1 && args[i + 1] && !args[i + 1].startsWith('--')) return args[i + 1];
  }
  return null;
}
const bandera = n => args.includes('--' + n);
const ANIO = Number(opcion('anio', 'año', 'year')) || new Date().getFullYear();
const CHATS = opcion('chats', 'chat');
const SALIDA = path.resolve(opcion('salida', 'out') || path.join(os.homedir(), 'mi-claude-wrapped'));
const DIR_CLAUDE = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');

function nombrePersona() {
  const dado = opcion('nombre', 'name');
  if (dado) return dado;
  let n = '';
  try { n = execFileSync('git', ['config', '--global', 'user.name'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().split(/\s+/)[0]; } catch {}
  if (!n) { try { n = os.userInfo().username; } catch {} }
  return n ? n[0].toUpperCase() + n.slice(1) : 'Tú';
}

function entregar(datos) {
  fs.mkdirSync(SALIDA, { recursive: true });
  const base = path.join(SALIDA, `claude-wrapped-${datos.anio}`);
  fs.writeFileSync(base + '.json', JSON.stringify(datos, null, 2));
  fs.writeFileSync(base + '.html', construirPagina(datos));
  console.log(base + '.html');
  if (bandera('no-abrir') || bandera('no-open')) return;
  const [cmd, a] = process.platform === 'darwin' ? ['open', [base + '.html']]
    : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', base + '.html']] : ['xdg-open', [base + '.html']];
  try { spawn(cmd, a, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); } catch {}
}

if (bandera('demo')) { entregar(datosDemo(ANIO, opcion('nombre', 'name') || 'Ana')); process.exit(0); }

// ---- buscar transcripciones ----
const dirProyectos = path.join(DIR_CLAUDE, 'projects');
const inicioAnio = new Date(ANIO, 0, 1).getTime();
function recoger(dir, lista) {
  let entradas; try { entradas = fs.readdirSync(dir, { withFileTypes: true }); } catch { return lista; }
  for (const e of entradas) {
    const ruta = path.join(dir, e.name);
    if (e.isDirectory()) recoger(ruta, lista);
    else if (e.name.endsWith('.jsonl')) {
      try { const st = fs.statSync(ruta); if (st.mtimeMs >= inicioAnio) lista.push({ ruta, peso: st.size }); } catch {}
    }
  }
  return lista;
}
// Cada carpeta de proyecto va entera al mismo hilo: las sesiones retomadas repiten líneas y así se detectan.
const grupos = [];
if (fs.existsSync(dirProyectos)) {
  for (const e of fs.readdirSync(dirProyectos, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const archivos = recoger(path.join(dirProyectos, e.name), []);
    if (archivos.length) grupos.push({ archivos, peso: archivos.reduce((a, f) => a + f.peso, 0) });
  }
}
const nArchivos = grupos.reduce((a, g) => a + g.archivos.length, 0);
const sinNada = () => {
  decir(`\nNo encontré sesiones de Claude Code de ${ANIO} en este computador, así que todavía no hay nada que envolver.`);
  decir(`Opciones: probar otro año con --anio ${ANIO - 1}, o sumar tus chats de la app con --chats <zip del export de claude.ai>.`);
  process.exit(2);
};
if (!nArchivos && !CHATS) sinNada();

// ---- escanear en paralelo ----
const T = parcialVacio();
if (nArchivos) {
  const gigas = grupos.reduce((a, g) => a + g.peso, 0) / 1e9;
  decir(`Claude Wrapped ${ANIO}: leyendo ${nArchivos.toLocaleString('es')} sesiones (${gigas.toFixed(2)} GB)`);
  const nHilos = Math.max(1, Math.min(8, os.availableParallelism?.() ? os.availableParallelism() - 1 : 2, grupos.length));
  const cargas = Array.from({ length: nHilos }, () => ({ archivos: [], peso: 0 }));
  for (const g of grupos.sort((a, b) => b.peso - a.peso)) {
    const liviano = cargas.reduce((m, x) => (x.peso < m.peso ? x : m));
    for (const f of g.archivos) liviano.archivos.push(f.ruta);
    liviano.peso += g.peso;
  }
  const t0 = Date.now();
  let hechos = 0, ultimo = 0;
  const parciales = await Promise.all(cargas.filter(x => x.archivos.length).map(x => new Promise((ok, mal) => {
    const w = new Worker(path.join(AQUI, 'lib', 'obrero.mjs'), { workerData: { archivos: x.archivos, anio: ANIO, pausaMs: PAUSA_MS } });
    w.on('message', m => {
      if (m.parcial) return ok(m.parcial);
      const pct = Math.floor((++hechos / nArchivos) * 4) * 25;
      if (pct > ultimo) { ultimo = pct; decir(`  ${pct}%`); }
    });
    w.on('error', mal);
  })));
  for (const p of parciales) sumar(T, p);
  decir(`  listo en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

// ---- días viejos que solo quedan en history.jsonl (Claude Code borra transcripciones antiguas) ----
const diasConTranscripcion = new Set(Object.keys(T.dias).filter(k => T.dias[k].p || T.dias[k].m));
try {
  const dos = n => String(n).padStart(2, '0');
  for (const l of fs.readFileSync(path.join(DIR_CLAUDE, 'history.jsonl'), 'utf8').split('\n')) {
    if (!l) continue;
    let o; try { o = JSON.parse(l); } catch { continue; }
    const d = new Date(o.timestamp);
    if (d.getFullYear() !== ANIO) continue;
    const k = `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
    const texto = String(o.display || '').trim();
    if (diasConTranscripcion.has(k) || !texto) continue;
    (T.dias[k] ||= { p: 0, m: 0, t: 0 }).p++;
    T.conteo.prompts++;
    T.porHora[d.getHours()]++; T.porDiaSemana[d.getDay()]++;
    if (!texto.startsWith('/') && (!T.primer || d.getTime() < T.primer.ts))
      T.primer = { ts: d.getTime(), texto: texto.replace(/\s+/g, ' ').slice(0, 170), proyecto: o.project ? path.basename(o.project) : null };
  }
} catch {}
const diasCode = Object.keys(T.dias).filter(k => T.dias[k].p || T.dias[k].m).sort();

// ---- export de claude.ai (opcional) ----
let app = null;
if (CHATS) {
  try {
    const r = leerExport(CHATS, ANIO, PAUSA_MS);
    if (!r.app.chats) {
      const anios = Object.keys(r.visto.anios).sort().reverse();
      if (!r.visto.chats) throw new Error('el export no trae conversaciones');
      if (anios.length && !anios.includes(String(ANIO))) throw new Error(`el export tiene chats de ${anios.join(', ')} pero ninguno de ${ANIO}. Prueba --anio ${anios[0]}`);
      throw new Error(`leí ${r.visto.chats} chats pero ningún mensaje tuyo. Puede que el formato haya cambiado (campos: ${(r.visto.camposMensaje || []).join(', ') || 'ninguno'})`);
    }
    sumar(T, r.parcial);
    app = r.app;
    decir(`  export de la app: ${app.chats.toLocaleString('es')} chats de ${ANIO}`);
  } catch (e) {
    decir(`\nNo pude usar el export de chats: ${e.message}.`);
    if (!nArchivos) process.exit(2);
    decir('Sigo solo con tu historial de Claude Code.');
  }
}
if (!T.conteo.prompts) sinNada();

const datos = calcular(T, { anio: ANIO, nombre: nombrePersona(), app, extra: { diasCode } });
const t = datos.totales;
decir(`\nListo: ${t.prompts.toLocaleString('es')} prompts, ${t.horas.toLocaleString('es')} horas, ${t.diasActivos} días activos. Personalidad: ${datos.personalidad.nombre}.`);
if (datos.cobertura.parcial) decir(`Ojo: tu historial de Claude Code empieza el ${datos.cobertura.desdeCode}. Claude Code borra las transcripciones a los 30 días si no subes cleanupPeriodDays.`);
entregar(datos);
