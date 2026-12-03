// Datos de muestra de una persona inventada, para ver la historia sin escanear nada (--demo).
export function datosDemo(anio, nombre) {
  const calendario = {};
  const d = new Date(anio, 0, 4);
  for (let i = 0; i < 330; i++) {
    const ola = Math.sin(i * 1.3) * 0.5 + Math.sin(i * 0.21) * 0.35 + 0.45;
    if (ola > 0.02 && (d.getDay() !== 0 || ola > 0.7)) calendario[d.toISOString().slice(0, 10)] = Math.round(8 + ola * 70);
    d.setDate(d.getDate() + 1);
  }
  const horas = [3, 1, 0, 0, 0, 2, 9, 30, 84, 140, 171, 160, 96, 110, 150, 166, 131, 90, 62, 70, 88, 96, 61, 22];
  return {
    version: 1, anio, nombre, generado: new Date().toISOString(), demo: true,
    cobertura: { desde: `${anio}-01-04`, hasta: `${anio}-11-29`, desdeCode: `${anio}-01-04`, parcial: false, conChats: true },
    totales: { prompts: 9184, respuestas: 41250, sesiones: 1322, diasActivos: Object.keys(calendario).length, horas: 612, horasClaude: 1048,
      racha: 19, finRacha: `${anio}-06-21`, palabras: 318400, palabrasClaude: 2904000, tokens: 6.2e9, lineas: 412300, archivos: 5870,
      commits: 964, subagentes: 1730, busquedas: 2210, usosHerramientas: 128400, proyectos: 27 },
    primerPrompt: { fecha: `${anio}-01-04`, texto: 'ayúdame a ordenar esta carpeta, tengo archivos por todos lados', proyecto: 'escritorio' },
    calendario,
    modelos: [{ nombre: 'Opus 4.5', familia: 'opus', porc: 58, usd: 9100 }, { nombre: 'Sonnet 4.5', familia: 'sonnet', porc: 27, usd: 2300 }, { nombre: 'Fable 5.2', familia: 'fable', porc: 9, usd: 1900 }, { nombre: 'Haiku 4.5', familia: 'haiku', porc: 6, usd: 140 }],
    proyectos: [{ nombre: 'tienda-online', horas: 142.5, sesiones: 301, prompts: 2210 }, { nombre: 'bot-de-soporte', horas: 96.2, sesiones: 188, prompts: 1404 }, { nombre: 'panel-ventas', horas: 71.8, sesiones: 140, prompts: 980 }, { nombre: 'newsletter', horas: 44, sesiones: 122, prompts: 760 }, { nombre: 'sitio-personal', horas: 31.4, sesiones: 64, prompts: 402 }],
    app: { chats: 486, mensajes: 7420, artefactos: 133, adjuntos: 210, proyectos: 9, masLargo: { titulo: 'Plan de lanzamiento', mensajes: 212 } },
    skills: [{ nombre: 'frontend-design', veces: 214 }, { nombre: 'xlsx', veces: 131 }, { nombre: 'docx', veces: 88 }, { nombre: 'pdf', veces: 61 }, { nombre: 'skill-creator', veces: 40 }],
    comandos: [{ nombre: 'revisar', veces: 96 }, { nombre: 'deploy', veces: 71 }],
    herramientas: [{ nombre: 'Bash', veces: 38200 }, { nombre: 'Read', veces: 31400 }, { nombre: 'Edit', veces: 27900 }, { nombre: 'Grep', veces: 9800 }, { nombre: 'Write', veces: 7600 }, { nombre: 'MCP', veces: 5200 }],
    mcp: [{ nombre: 'notion', veces: 2100 }, { nombre: 'slack', veces: 1400 }],
    generos: [{ nombre: 'Crear apps y webs', porc: 34 }, { nombre: 'Arreglar errores', porc: 21 }, { nombre: 'Automatizar', porc: 16 }, { nombre: 'Escribir contenido', porc: 12 }, { nombre: 'Ventas y marketing', porc: 9 }, { nombre: 'Otros', porc: 8 }],
    reloj: { horas, pico: 10, etiqueta: 'En la mañana' }, semana: [210, 1720, 1810, 1690, 1640, 1480, 634],
    diaTop: { fecha: `${anio}-06-17`, prompts: 187, horas: 11.4, sesiones: 23 },
    confesiones: { porfavor: 742, gracias: 388, perdon: 41, groserias: 67, reclamos: 213, elogios: 356, gritos: 29, razon: 1264, interrupciones: 902, preguntas: 3110 },
    valor: { usd: 13440, porDia: 51.3, top: 5 },
    personalidad: { clave: 'arquitecto', nombre: 'Arquitecto', tema: 'brasa', frase: 'Lo tuyo es crear.',
      desc: 'Casi todo tu año con Claude fue para hacer cosas nuevas: archivos, cambios grandes y proyectos enteros. Tú das la idea y Claude la arma.',
      mezcla: [{ nombre: 'Arquitecto', porc: 46 }, { nombre: 'Inventor', porc: 31 }, { nombre: 'Lanzador', porc: 23 }] },
  };
}
