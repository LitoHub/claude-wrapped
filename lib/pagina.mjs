// Arma la página final: mete datos, tipografías y logo dentro de la plantilla para que quede un solo archivo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function enLinea(ruta, tipo) {
  return `data:${tipo};base64,${fs.readFileSync(ruta).toString('base64')}`;
}

export function construirPagina(datos) {
  const fuentes = path.join(RAIZ, 'plantilla', 'fuentes');
  const seguro = obj => JSON.stringify(obj).replace(/</g, '\\u003c');
  return fs.readFileSync(path.join(RAIZ, 'plantilla', 'historia.html'), 'utf8')
    .replace('"%%FUENTE_TITULOS%%"', () => `"${enLinea(path.join(fuentes, 'anybody.woff2'), 'font/woff2')}"`)
    .replace('"%%FUENTE_TEXTO%%"', () => `"${enLinea(path.join(fuentes, 'inter-tight.woff2'), 'font/woff2')}"`)
    .replace('"%%LOGO%%"', () => `"${enLinea(path.join(RAIZ, 'plantilla', 'marca', 'parallelo.png'), 'image/png')}"`)
    .replace('"%%DATOS%%"', () => seguro(datos));
}
