// Lectura de texto en español e inglés: palabras, modales, temas.
// Todo son conteos simples sobre lo que la persona escribió; nada sale del computador.

const sinTildes = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
export const normalizar = s => sinTildes(String(s).toLowerCase());

export function contarPalabras(s) {
  const m = String(s).match(/\S+/g);
  return m ? m.length : 0;
}

// Cada uso tiene pistas en los dos idiomas. Una pista con espacio se busca como frase.
const GENEROS = {
  'Crear apps y webs': 'app aplicacion web sitio pagina landing componente frontend backend react next vue svelte tailwind boton formulario pantalla dashboard feature funcionalidad prototipo mvp extension juego build implement website page component ui interfaz',
  'Arreglar errores': 'bug error errores falla fallo roto rota arregla arreglar corrige corregir crash traceback excepcion exception debug depura fix broken failing issue|no funciona|no sirve|sigue fallando|not working|stack trace',
  'Automatizar': 'automatiza automatizar automatizacion automation workflow flujo n8n zapier make agente agentes agent agents cron webhook integracion integration mcp pipeline bot scraper scrape scraping skill skills subagente',
  'Escribir contenido': 'escribe escribir redacta redactar reescribe guion copy post linkedin blog articulo newsletter caption hilo titulo titular correo email mensaje propuesta write rewrite script article outline hook tweet',
  'Ventas y marketing': 'campana campaign lead leads prospecto prospectos cliente clientes oferta embudo funnel anuncio anuncios ads outreach cold venta ventas marketing audiencia nicho icp crm conversion secuencia',
  'Analizar datos': 'datos data analiza analizar analisis analysis csv excel hoja spreadsheet sheet grafica grafico chart reporte informe metricas metrics sql consulta query tabla estadisticas forecast',
  'Investigar y aprender': 'investiga investigar explica explicame compara comparar resume resumir aprende aprender entender ensename research explain compare summarize learn understand|que es|como funciona|por que|what is|how does',
  'Diseño': 'diseno disena logo imagen imagenes video animacion anima color colores tipografia fuente estilo marca branding figma foto musica design image thumbnail miniatura render edita editar',
  'Servidores y despliegues': 'deploy despliega desplegar despliegue instala instalar install configura configurar config setup servidor server docker git github vercel netlify railway env ssh vps aws dominio dns ci droplet',
  'Ordenar código': 'refactor refactoriza limpia limpiar ordena ordenar organiza organizar renombra simplifica reestructura migra migrar migracion cleanup rename restructure tidy test tests prueba pruebas revisa revisar review audita',
};
const OTRO = 'Otros';
const INDICE = Object.entries(GENEROS).map(([nombre, pistas]) => {
  const [sueltas, ...frases] = pistas.split('|');
  return { nombre, palabras: new Set(sueltas.split(' ')), frases };
});

export function generoDe(texto) {
  if (!texto) return OTRO;
  const t = normalizar(texto);
  const tokens = t.match(/[a-z0-9.]+/g) || [];
  let mejor = OTRO, puntos = 0;
  for (const g of INDICE) {
    let n = 0;
    for (const tok of tokens) if (g.palabras.has(tok)) n++;
    for (const f of g.frases) if (t.includes(f)) n += 2;
    if (n > puntos) { puntos = n; mejor = g.nombre; }
  }
  return mejor;
}

const RX = {
  porfavor: /\b(por favor|porfa|porfis|plis|please|pls|plz)\b/,
  gracias: /\b(gracias|mil gracias|te agradezco|thanks|thank you|thx)\b/,
  perdon: /\b(perdon|perdona|disculpa|lo siento|mala mia|sorry|my bad)\b/,
  groserias: /\b(mierda|carajo|hijueputa|jueputa|hpta|puta|puto|joder|cono|verga|pendej\w*|maldita sea|wtf|fuck\w*|shit\w*|damn\w*)\b/,
  reclamos: /\b(no funciona|no sirve|sigue (sin|igual|fallando|roto)|otra vez lo mismo|eso no (es|era)|te dije|ya te dije|esta mal|lo danaste|still (not|broken)|doesn'?t work|not what i asked|try again|you broke)\b/,
  elogios: /\b(perfecto|excelente|genial|brutal|increible|buenisimo|me encanta|quedo (lindo|hermoso|perfecto)|eres un crack|perfect|amazing|awesome|love it|nailed it)\b/,
};
const RAZON = /(tienes toda la razon|tienes razon|absolutely right|you'?re right)/;

// Suma un prompt de la persona al conteo `c`. Devuelve cuántas palabras tenía.
export function leerPrompt(c, texto) {
  const palabras = contarPalabras(texto);
  c.palabras += palabras;
  const t = normalizar(texto);
  for (const k in RX) if (RX[k].test(t)) c[k]++;
  if (texto.includes('?')) c.preguntas++;
  const letras = texto.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g, '');
  if (letras.length >= 10) {
    const altas = letras.replace(/[^A-ZÁÉÍÓÚÑ]/g, '').length;
    if (altas / letras.length > 0.8) c.gritos++;
  }
  return palabras;
}

// Suma una respuesta de Claude.
export function leerRespuesta(c, texto) {
  c.palabrasClaude += contarPalabras(texto);
  if (RAZON.test(normalizar(texto.slice(0, 400)))) c.razon++;
}

export const conteoVacio = () => ({
  prompts: 0, respuestas: 0, palabras: 0, palabrasClaude: 0,
  porfavor: 0, gracias: 0, perdon: 0, groserias: 0, reclamos: 0, elogios: 0,
  preguntas: 0, gritos: 0, razon: 0, interrupciones: 0,
  lineas: 0, commits: 0, pushes: 0, subagentes: 0, busquedas: 0, archivosTocados: 0, comandosSlash: 0,
});
