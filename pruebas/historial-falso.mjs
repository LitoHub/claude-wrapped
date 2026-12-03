// Genera un historial falso de Claude Code para probar el escáner sin datos reales.
//   node pruebas/historial-falso.mjs <carpeta destino> [año]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const destino = path.resolve(process.argv[2] || './tmp-claude');
const anio = Number(process.argv[3]) || new Date().getFullYear();
let semilla = 7;
const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const elige = l => l[Math.floor(azar() * l.length)];
const id = () => crypto.randomUUID();

const proyectos = ['tienda-online', 'bot-de-soporte', 'panel-ventas', 'newsletter'];
const frases = [
  'por favor arregla el error del formulario, no funciona', 'construye una landing page para la tienda', 'gracias, quedó perfecto',
  'escribe un correo para los clientes nuevos', 'analiza este csv de ventas y hazme un reporte', '¿por qué sigue fallando el deploy?',
  'NO ES ESO LO QUE TE PEDÍ', 'automatiza el flujo con un webhook', 'explícame cómo funciona este módulo', 'mierda, se rompió otra vez',
];
const modelos = ['claude-opus-4-5-20251101', 'claude-sonnet-4-5-20250929', 'claude-haiku-4-5-20251001'];
const herramientas = [
  () => ({ name: 'Read', input: { file_path: '/p/src/app.ts' } }), () => ({ name: 'Edit', input: { file_path: '/p/src/app.ts', old_string: 'a', new_string: 'b\nc\nd' } }),
  () => ({ name: 'Write', input: { file_path: `/p/src/${id().slice(0, 6)}.ts`, content: 'x\n'.repeat(40) } }), () => ({ name: 'Bash', input: { command: 'git commit -m "avance"' } }),
  () => ({ name: 'Grep', input: { pattern: 'todo' } }), () => ({ name: 'Skill', input: { skill: elige(['frontend-design', 'xlsx', 'pdf']) } }),
  () => ({ name: 'Task', input: { subagent_type: 'Explore', prompt: 'busca' } }), () => ({ name: 'mcp__notion__notion-search', input: {} }),
];

let total = 0;
for (let dia = 0; dia < 120; dia++) {
  if (azar() < 0.35) continue;
  const sesionesHoy = 1 + Math.floor(azar() * 3);
  for (let s = 0; s < sesionesHoy; s++) {
    const proyecto = elige(proyectos), sesion = id();
    const cwd = `/Users/ana/dev/${proyecto}`;
    const dir = path.join(destino, 'projects', cwd.replace(/[\\/]/g, '-'));
    fs.mkdirSync(dir, { recursive: true });
    let t = new Date(anio, 1, 1 + dia, 7 + Math.floor(azar() * 14), Math.floor(azar() * 60)).getTime();
    const lineas = [JSON.stringify({ type: 'summary', summary: 'x', leafUuid: id() })];
    const base = () => ({ uuid: id(), sessionId: sesion, cwd, version: '2.1.0', timestamp: new Date(t).toISOString() });
    const turnos = 2 + Math.floor(azar() * 8);
    for (let k = 0; k < turnos; k++) {
      t += 20000 + azar() * 240000;
      if (k === 1 && azar() < 0.2) lineas.push(JSON.stringify({ ...base(), type: 'user', message: { role: 'user', content: '<command-name>/revisar</command-name><command-args>el último cambio</command-args>' } }));
      else lineas.push(JSON.stringify({ ...base(), type: 'user', message: { role: 'user', content: elige(frases) } }));
      const pasos = 1 + Math.floor(azar() * 4), msgId = 'msg_' + id().slice(0, 12), modelo = elige(modelos);
      const usage = { input_tokens: 12, output_tokens: 300 + Math.floor(azar() * 900), cache_read_input_tokens: 40000 + Math.floor(azar() * 60000), cache_creation_input_tokens: 2000, cache_creation: { ephemeral_5m_input_tokens: 1500, ephemeral_1h_input_tokens: 500 } };
      for (let p = 0; p < pasos; p++) {
        t += 3000 + azar() * 20000;
        const h = elige(herramientas)(), usoId = 'toolu_' + id().slice(0, 10);
        // Claude Code escribe una línea por bloque de contenido y repite el mismo id de mensaje y consumo.
        lineas.push(JSON.stringify({ ...base(), type: 'assistant', message: { id: msgId, role: 'assistant', model: modelo, usage, content: [{ type: 'tool_use', id: usoId, ...h }] } }));
        t += 1000;
        lineas.push(JSON.stringify({ ...base(), type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: usoId, content: 'ok '.repeat(50) }] } }));
      }
      t += 4000;
      lineas.push(JSON.stringify({ ...base(), type: 'assistant', message: { id: msgId, role: 'assistant', model: modelo, usage, content: [{ type: 'text', text: azar() < 0.3 ? 'Tienes toda la razón, ya lo corrijo.' : 'Listo, quedó hecho el cambio que pediste.' }] } }));
      if (azar() < 0.1) lineas.push(JSON.stringify({ ...base(), type: 'user', message: { role: 'user', content: [{ type: 'text', text: '[Request interrupted by user]' }] } }));
    }
    fs.writeFileSync(path.join(dir, sesion + '.jsonl'), lineas.join('\n') + '\n');
    total++;
  }
}
console.log(`${total} sesiones falsas en ${destino}`);
