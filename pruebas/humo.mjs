// Prueba de punta a punta: genera un historial falso, corre el Wrapped sobre él y revisa el resultado.
//   node pruebas/humo.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wrapped-prueba-'));
const anio = new Date().getFullYear();
const correr = (args, env = {}) => execFileSync(process.execPath, args, { cwd: raiz, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] }).toString();

try {
  const historial = path.join(tmp, 'claude'), salida = path.join(tmp, 'salida');
  correr([path.join('pruebas', 'historial-falso.mjs'), historial, String(anio)]);

  // 1. Historial de Claude Code
  correr(['wrapped.mjs', '--no-abrir', '--salida', salida, '--nombre', 'Prueba', '--anio', String(anio)], { CLAUDE_CONFIG_DIR: historial });
  const d = JSON.parse(fs.readFileSync(path.join(salida, `claude-wrapped-${anio}.json`), 'utf8'));
  const html = fs.readFileSync(path.join(salida, `claude-wrapped-${anio}.html`), 'utf8');
  assert.equal(d.nombre, 'Prueba');
  assert.ok(d.totales.prompts > 100, 'cuenta prompts');
  assert.ok(d.totales.horas > 0 && d.totales.horas <= d.totales.horasClaude + 1, 'horas de reloj no superan las sumadas');
  assert.ok(d.totales.diasActivos > 10 && d.totales.racha >= 1, 'días y racha');
  assert.ok(d.totales.tokens > 0 && d.valor.usd > 0, 'tokens y valor');
  assert.ok(d.modelos.length >= 2 && d.modelos.reduce((a, m) => a + m.porc, 0) <= 101, 'modelos');
  assert.ok(d.skills.some(s => s.nombre === 'frontend-design'), 'skills');
  assert.ok(d.comandos.some(c => c.nombre === 'revisar'), 'comandos propios');
  assert.ok(d.herramientas.some(h => h.nombre === 'MCP') && d.mcp.some(m => m.nombre === 'notion'), 'herramientas y conectores');
  assert.ok(d.confesiones.porfavor > 0 && d.confesiones.gracias > 0 && d.confesiones.groserias > 0 && d.confesiones.razon > 0, 'trato en español');
  assert.ok(d.generos.length > 1 && d.generos[0].nombre !== 'Otros', 'usos en español');
  assert.ok(d.primerPrompt?.texto && d.personalidad?.nombre && d.personalidad.mezcla.length === 3, 'primer prompt y personalidad');
  assert.equal(d.semana.length, 7); assert.equal(d.reloj.horas.length, 24);
  assert.ok(!html.includes('%%') && html.includes('"nombre":"Prueba"') && html.length > 100000, 'la página quedó armada con datos y tipografías');

  // 2. Solo export de claude.ai (sin historial de Claude Code)
  const exportDir = path.join(tmp, 'export');
  fs.mkdirSync(exportDir);
  fs.writeFileSync(path.join(exportDir, 'conversations.json'), JSON.stringify([{ uuid: 'a', name: 'Chat de prueba', created_at: `${anio}-03-02T14:00:00Z`, chat_messages: [
    { sender: 'human', text: 'por favor escribe un correo', created_at: `${anio}-03-02T14:00:00Z` },
    { sender: 'assistant', content: [{ type: 'text', text: 'Claro, aquí va.' }], created_at: `${anio}-03-02T14:00:20Z` },
    { sender: 'human', content: [{ type: 'text', text: 'gracias' }], created_at: `${anio}-03-02T14:02:00Z` }] }]));
  const salida2 = path.join(tmp, 'salida2');
  correr(['wrapped.mjs', '--no-abrir', '--salida', salida2, '--chats', exportDir, '--anio', String(anio)], { CLAUDE_CONFIG_DIR: path.join(tmp, 'vacio') });
  const c = JSON.parse(fs.readFileSync(path.join(salida2, `claude-wrapped-${anio}.json`), 'utf8'));
  assert.equal(c.app.chats, 1); assert.equal(c.totales.prompts, 2); assert.equal(c.modelos.length, 0);

  // 3. Sin nada que leer: sale con código 2 y un mensaje claro
  let codigo = 0;
  try { correr(['wrapped.mjs', '--no-abrir', '--salida', path.join(tmp, 's3')], { CLAUDE_CONFIG_DIR: path.join(tmp, 'vacio') }); } catch (e) { codigo = e.status; }
  assert.equal(codigo, 2);

  // 4. Demo
  correr(['wrapped.mjs', '--demo', '--no-abrir', '--salida', path.join(tmp, 'demo')]);
  console.log('Todo bien: historial, export de chats, caso vacío y demo.');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
