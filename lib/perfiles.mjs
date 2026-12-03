// Personalidades de Claude Wrapped. Cada una puntúa según los rasgos; gana la más alta
// y las tres primeras forman la mezcla que se muestra en la lámina.
const tope = x => Math.max(0, Math.min(1, x));

export const PERFILES = [
  { clave: 'arquitecto', nombre: 'Arquitecto', tema: 'brasa', frase: 'Lo tuyo es crear.',
    desc: 'Casi todo tu año con Claude fue para hacer cosas nuevas: archivos, cambios grandes y proyectos enteros. Tú das la idea y Claude la arma.',
    puntos: r => r.crear * 0.55 + r.fondo * 0.35 },
  { clave: 'buho', nombre: 'Búho Nocturno', tema: 'uva', frase: 'La noche es tu mejor horario.',
    desc: 'Buena parte de tus prompts salió después de las 9 PM. Cuando todo está en silencio es cuando más avanzas.',
    puntos: r => r.noche * 1.7 },
  { clave: 'madrugador', nombre: 'Madrugador', tema: 'jade', frase: 'Arrancas antes que todos.',
    desc: 'Tus mejores horas son las de la mañana. Cuando el resto apenas empieza, tú ya llevas medio día de trabajo.',
    puntos: r => r.manana * 1.5 },
  { clave: 'delegador', nombre: 'Delegador', tema: 'fucsia', frase: 'Repartes el trabajo como un jefe.',
    desc: 'Usaste muchos subagentes al mismo tiempo. Para ti Claude es un equipo completo y tú lo diriges.',
    puntos: r => r.delegar * 1.15 },
  { clave: 'lanzador', nombre: 'Lanzador', tema: 'brasa', frase: 'Lo que empiezas, lo publicas.',
    desc: 'La mayoría de tus sesiones cierra con un commit. No dejas cosas a medias: las terminas y las subes.',
    puntos: r => r.despachar },
  { clave: 'inventor', nombre: 'Inventor', tema: 'foto', frase: 'Armas tu propio sistema.',
    desc: 'Tu trabajo corre con skills, comandos y conectores hechos a tu gusto. Ajustaste Claude hasta que quedó a tu medida.',
    puntos: r => r.taller * 0.95 },
  { clave: 'maratonista', nombre: 'Maratonista', tema: 'marea', frase: 'Te quedas hasta resolverlo.',
    desc: 'Tus sesiones duran horas. Cuando agarras un problema no lo sueltas hasta dejarlo listo.',
    puntos: r => r.fondo * 0.85 },
  { clave: 'velocista', nombre: 'Velocista', tema: 'jade', frase: 'Directo al grano.',
    desc: 'Haces muchas sesiones cortas. Llegas con la idea clara, pides lo que necesitas y pasas a lo siguiente.',
    puntos: r => (1 - r.fondo) * 0.45 + r.ritmo * 0.45 },
  { clave: 'escritor', nombre: 'Escritor', tema: 'fucsia', frase: 'Usas Claude para escribir.',
    desc: 'Guiones, publicaciones, correos y propuestas. Este año Claude te ayudó más con textos que con código.',
    puntos: r => r.escribir * 1.8 },
  { clave: 'detective', nombre: 'Detective', tema: 'foto', frase: 'Encuentras lo que falla.',
    desc: 'Pasaste buena parte del año arreglando errores. Para ti un mensaje de error es una pista, no un problema.',
    puntos: r => r.bugs * 1.8 + r.leer * 0.15 },
  { clave: 'explorador', nombre: 'Explorador', tema: 'marea', frase: 'Siempre tienes un proyecto nuevo.',
    desc: 'Trabajaste en muchos proyectos distintos este año. Te gusta probar ideas y aprender cosas nuevas.',
    puntos: r => r.variedad * 0.6 + r.leer * 0.3 },
  { clave: 'diplomatico', nombre: 'Diplomático', tema: 'uva', frase: 'Amable hasta con la IA.',
    desc: 'Pediste las cosas con por favor y diste las gracias más que la mayoría. Claude lo tiene en cuenta.',
    puntos: r => r.cortesia * 0.8 },
];

// d: datos ya calculados. Devuelve rasgos entre 0 y 1.
export function rasgos(d) {
  const h = d.herramientas, total = d.totalHerramientas || 1;
  const crear = (h.Edit || 0) + (h.Write || 0) + (h.MultiEdit || 0) + (h.NotebookEdit || 0);
  const leer = (h.Read || 0) + (h.Grep || 0) + (h.Glob || 0) + (h.WebFetch || 0) + (h.WebSearch || 0) + (h.LS || 0);
  const prompts = Math.max(1, d.prompts), sesiones = Math.max(1, d.sesiones), dias = Math.max(1, d.diasActivos);
  const totalHoras = d.porHora.reduce((a, b) => a + b, 0) || 1;
  const franja = (desde, hasta) => { let n = 0; for (let x = desde; x !== hasta; x = (x + 1) % 24) n += d.porHora[x]; return n / totalHoras; };
  return {
    crear: crear / Math.max(1, crear + leer),
    leer: leer / Math.max(1, crear + leer),
    noche: franja(21, 4),
    manana: franja(5, 10),
    delegar: tope(d.subagentes / sesiones / 3),
    fondo: tope(d.medianaMin / 80),
    ritmo: tope(sesiones / dias / 7),
    despachar: tope(d.commits / dias / 3),
    taller: tope(((h.Skill || 0) + (h.MCP || 0)) / total / 0.08 + (d.comandosSlash / prompts) * 2),
    cortesia: tope((d.porfavor + d.gracias) / prompts / 0.22),
    variedad: tope(d.proyectos / 22),
    escribir: d.generos['Escribir contenido'] || 0,
    bugs: d.generos['Arreglar errores'] || 0,
  };
}

export function personalidad(d) {
  const r = rasgos(d);
  const orden = PERFILES.map(p => ({ p, s: Math.max(0, p.puntos(r)) })).sort((a, b) => b.s - a.s);
  const top = orden.slice(0, 3);
  const suma = top.reduce((a, x) => a + x.s, 0) || 1;
  const porcs = top.map(x => Math.round((x.s / suma) * 100));
  porcs[0] += 100 - porcs.reduce((a, b) => a + b, 0);
  const g = top[0].p;
  return {
    clave: g.clave, nombre: g.nombre, frase: g.frase, desc: g.desc, tema: g.tema,
    mezcla: top.map((x, i) => ({ nombre: x.p.nombre, porc: porcs[i] })),
  };
}
