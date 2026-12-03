// Junta los parciales del escáner y del export, y calcula los números de la historia.
import { identificar, costoUSD } from './precios.mjs';
import { personalidad } from './perfiles.mjs';
import { conteoVacio } from './texto.mjs';

const dos = n => String(n).padStart(2, '0');
const claveDia = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;

export function parcialVacio() {
  return {
    archivos: 0, bytes: 0, conteo: conteoVacio(),
    modelos: {}, herramientas: {}, skills: {}, comandos: {}, mcp: {}, agentes: {},
    porHora: new Array(24).fill(0), porDiaSemana: new Array(7).fill(0), dias: {}, sesiones: [], primer: null,
  };
}

export function sumar(T, P) {
  T.archivos += P.archivos; T.bytes += P.bytes;
  for (const k in P.conteo) T.conteo[k] = (T.conteo[k] || 0) + P.conteo[k];
  for (const tabla of ['herramientas', 'skills', 'comandos', 'mcp', 'agentes'])
    for (const k in P[tabla]) T[tabla][k] = (T[tabla][k] || 0) + P[tabla][k];
  for (const id in P.modelos) {
    const a = (T.modelos[id] ||= { n: 0, in: 0, out: 0, cr: 0, cw5: 0, cw1: 0 });
    for (const k in a) a[k] += P.modelos[id][k] || 0;
  }
  for (let i = 0; i < 24; i++) T.porHora[i] += P.porHora[i];
  for (let i = 0; i < 7; i++) T.porDiaSemana[i] += P.porDiaSemana[i];
  for (const k in P.dias) { const a = (T.dias[k] ||= { p: 0, m: 0, t: 0 }); a.p += P.dias[k].p; a.m += P.dias[k].m; a.t += P.dias[k].t; }
  for (const s of P.sesiones) T.sesiones.push(s);
  if (P.primer && (!T.primer || P.primer.ts < T.primer.ts)) T.primer = P.primer;
  return T;
}

// Une tramos [ini, fin, ini, fin...] de todas las sesiones para no contar dos veces el tiempo en paralelo.
function tiempoReal(sesiones) {
  const pares = [];
  for (const s of sesiones) for (let i = 0; i < s.tramos.length; i += 2) pares.push([s.tramos[i], s.tramos[i + 1]]);
  pares.sort((a, b) => a[0] - b[0]);
  const porDia = {};
  let total = 0, ini = null, fin = null;
  const cerrar = () => {
    if (ini == null) return;
    total += fin - ini;
    // Reparte el tramo entre los días que toca (casi siempre uno solo).
    let c = ini;
    while (c < fin) {
      const d = new Date(c);
      const medianoche = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
      const hasta = Math.min(fin, medianoche);
      const k = claveDia(d);
      porDia[k] = (porDia[k] || 0) + (hasta - c);
      c = hasta;
    }
  };
  for (const [a, b] of pares) {
    if (ini == null) { ini = a; fin = b; }
    else if (a <= fin) { if (b > fin) fin = b; }
    else { cerrar(); ini = a; fin = b; }
  }
  cerrar();
  return { total, porDia };
}

// Función de distribución normal estándar.
function normalAcumulada(z) {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
}

// Estimado de "top %". Anthropic publica que Claude Code cuesta en promedio unos 13 USD por
// desarrollador por día activo y menos de 30 USD para el 90% de los usuarios. Una log-normal con
// mu = 1.744 y sigma = 1.2816 reproduce las dos cifras (media 13, percentil 90 en 29.5).
const ESCALONES = [0.1, 0.5, 1, 2, 3, 5, 8, 10, 15, 20, 25, 30, 40, 50];
function topEstimado(usdPorDia) {
  if (!(usdPorDia > 0)) return null;
  const arriba = (1 - normalAcumulada((Math.log(usdPorDia) - 1.744) / 1.2816)) * 100;
  return ESCALONES.find(e => arriba <= e) ?? null;
}

const ranking = (obj, n) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n).map(([nombre, veces]) => ({ nombre, veces }));
const redondo1 = x => Math.round(x * 10) / 10;

export function calcular(T, { anio, nombre, app = null, extra = {} }) {
  const c = T.conteo;
  const sesiones = T.sesiones.filter(s => s.prompts > 0);
  const diasClave = Object.keys(T.dias).filter(k => T.dias[k].p || T.dias[k].m).sort();

  // Racha más larga de días seguidos.
  let racha = 0, corrida = 0, previo = null, finRacha = null;
  for (const k of diasClave) {
    const d = new Date(k + 'T12:00:00');
    corrida = previo && Math.round((d - previo) / 864e5) === 1 ? corrida + 1 : 1;
    if (corrida > racha) { racha = corrida; finRacha = k; }
    previo = d;
  }

  const real = tiempoReal(T.sesiones);
  const horasClaude = T.sesiones.reduce((a, s) => a + s.activoMs, 0) / 36e5;

  // Modelos y valor a precio de lista.
  const filas = {};
  let usd = 0, tokens = 0, mensajes = 0;
  for (const [id, m] of Object.entries(T.modelos)) {
    const info = identificar(id);
    const costo = costoUSD(id, m);
    usd += costo; mensajes += m.n;
    const t = m.in + m.out + m.cr + m.cw5 + m.cw1; tokens += t;
    const f = (filas[info.nombre] ||= { nombre: info.nombre, familia: info.familia, mensajes: 0, usd: 0 });
    f.mensajes += m.n; f.usd += costo;
  }
  const modelos = Object.values(filas).sort((a, b) => b.mensajes - a.mensajes).slice(0, 5)
    .map(f => ({ nombre: f.nombre, familia: f.familia, porc: Math.round((f.mensajes / (mensajes || 1)) * 100), usd: Math.round(f.usd) }));
  const diasConTokens = diasClave.filter(k => T.dias[k].t > 0).length;
  const usdPorDia = diasConTokens ? usd / diasConTokens : 0;

  // Proyectos y géneros.
  const proy = {}, gen = {};
  let promptsSesion = 0;
  for (const s of sesiones) {
    const p = (proy[s.proyecto] ||= { nombre: s.proyecto, ms: 0, sesiones: 0, prompts: 0 });
    p.ms += s.activoMs; p.sesiones++; p.prompts += s.prompts;
    gen[s.genero] = (gen[s.genero] || 0) + s.prompts; promptsSesion += s.prompts;
  }
  const proyectos = Object.values(proy).sort((a, b) => b.ms - a.ms);
  const generosPorc = {};
  for (const k in gen) generosPorc[k] = gen[k] / (promptsSesion || 1);
  const generos = Object.entries(generosPorc).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n, v]) => ({ nombre: n, porc: Math.round(v * 100) }));

  const duraciones = sesiones.map(s => s.activoMs / 60000).sort((a, b) => a - b);
  const medianaMin = duraciones.length ? duraciones[Math.floor(duraciones.length / 2)] : 0;
  const totalHerramientas = Object.values(T.herramientas).reduce((a, b) => a + b, 0);

  // Reloj.
  const pico = T.porHora.indexOf(Math.max(...T.porHora));
  const etiqueta = pico >= 21 || pico < 5 ? 'De noche' : pico < 12 ? 'En la mañana' : pico < 18 ? 'En la tarde' : 'Al final del día';

  // Día más intenso.
  const diaTopClave = diasClave.reduce((m, k) => (!m || T.dias[k].p > T.dias[m].p ? k : m), null);
  const sesionesPorDia = {};
  for (const s of sesiones) { const k = claveDia(new Date(s.ini)); sesionesPorDia[k] = (sesionesPorDia[k] || 0) + 1; }

  const calendario = {};
  for (const k of diasClave) calendario[k] = T.dias[k].p || Math.max(1, Math.round(T.dias[k].m / 4));

  const codeDias = extra.diasCode || diasClave;
  const inicioAnio = new Date(anio, 0, 1);
  const desdeCode = codeDias[0] || null;
  const hueco = desdeCode ? Math.round((new Date(desdeCode + 'T12:00:00') - inicioAnio) / 864e5) : 0;

  const perfil = personalidad({
    herramientas: T.herramientas, totalHerramientas, prompts: c.prompts, sesiones: sesiones.length, diasActivos: diasClave.length,
    porHora: T.porHora, subagentes: c.subagentes, medianaMin, commits: c.commits, comandosSlash: c.comandosSlash,
    porfavor: c.porfavor, gracias: c.gracias, proyectos: proyectos.length, generos: generosPorc,
  });

  return {
    version: 1, anio, nombre, generado: new Date().toISOString(),
    cobertura: { desde: diasClave[0] || null, hasta: diasClave.at(-1) || null, desdeCode, parcial: hueco > 20, conChats: !!app },
    totales: {
      prompts: c.prompts, respuestas: c.respuestas, sesiones: sesiones.length, diasActivos: diasClave.length,
      horas: Math.round(real.total / 36e5), horasClaude: Math.round(horasClaude),
      racha, finRacha, palabras: c.palabras, palabrasClaude: c.palabrasClaude, tokens,
      lineas: c.lineas, archivos: c.archivosTocados, commits: c.commits, subagentes: c.subagentes,
      busquedas: c.busquedas, usosHerramientas: totalHerramientas, proyectos: proyectos.length,
    },
    primerPrompt: T.primer ? { fecha: claveDia(new Date(T.primer.ts)), texto: T.primer.texto, proyecto: T.primer.proyecto } : null,
    calendario,
    modelos,
    proyectos: proyectos.slice(0, 5).map(p => ({ nombre: p.nombre, horas: redondo1(p.ms / 36e5), sesiones: p.sesiones, prompts: p.prompts })),
    app,
    skills: ranking(T.skills, 5), comandos: ranking(T.comandos, 5),
    herramientas: ranking(T.herramientas, 6),
    mcp: ranking(Object.fromEntries(Object.entries(T.mcp).filter(([k]) => !/^[0-9a-f]{8}-/i.test(k))), 4),
    generos,
    reloj: { horas: T.porHora, pico, etiqueta }, semana: T.porDiaSemana,
    diaTop: diaTopClave ? { fecha: diaTopClave, prompts: T.dias[diaTopClave].p, horas: redondo1((real.porDia[diaTopClave] || 0) / 36e5), sesiones: sesionesPorDia[diaTopClave] || 0 } : null,
    confesiones: {
      porfavor: c.porfavor, gracias: c.gracias, perdon: c.perdon, groserias: c.groserias, reclamos: c.reclamos,
      elogios: c.elogios, gritos: c.gritos, razon: c.razon, interrupciones: c.interrupciones, preguntas: c.preguntas,
    },
    valor: { usd: Math.round(usd), porDia: Math.round(usdPorDia * 100) / 100, top: topEstimado(usdPorDia) },
    personalidad: perfil,
  };
}
