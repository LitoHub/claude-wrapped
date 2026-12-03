// Precios de lista de la API de Anthropic, en USD por millón de tokens.
// Fuente: platform.claude.com/docs/en/about-claude/pricing (consultado en diciembre de 2026).
// Columnas: entrada, salida, lectura de caché. La escritura de caché cuesta 1.25x la entrada (5 min) o 2x (1 hora).
const TABLA = {
  'fable-5.2': [8, 40, 0.2], 'mythos-5.2': [8, 40, 0.2],
  'fable-5.1': [10, 50, 0.25], 'mythos-5.1': [10, 50, 0.25],
  'fable-5': [10, 50, 1], 'mythos-5': [10, 50, 1],
  'opus-5.5': [4, 20, 0.2], 'opus-5': [5, 25, 0.5],
  'opus-4.8': [5, 25, 0.5], 'opus-4.7': [5, 25, 0.5], 'opus-4.6': [5, 25, 0.5], 'opus-4.5': [5, 25, 0.5],
  'opus-4.1': [15, 75, 1.5], 'opus-4': [15, 75, 1.5],
  'sonnet-5.5': [2, 10, 0.1], 'sonnet-5': [2, 10, 0.2],
  'sonnet-4.6': [3, 15, 0.3], 'sonnet-4.5': [3, 15, 0.3], 'sonnet-4': [3, 15, 0.3],
  'haiku-5.5': [0.1, 0.5, 0.01], 'haiku-4.5': [1, 5, 0.1],
  // Modelos anteriores, por si el historial llega tan atrás.
  'sonnet-3.7': [3, 15, 0.3], 'sonnet-3.5': [3, 15, 0.3], 'opus-3': [15, 75, 1.5],
  'haiku-3.5': [0.8, 4, 0.08], 'haiku-3': [0.25, 1.25, 0.03],
};
// Cuando aparece un modelo que no está en la tabla, se usa el más reciente conocido de su familia.
const POR_FAMILIA = { fable: 'fable-5.2', mythos: 'mythos-5.2', opus: 'opus-5.5', sonnet: 'sonnet-5.5', haiku: 'haiku-5.5' };
const FAMILIAS = Object.keys(POR_FAMILIA);

// "claude-opus-4-5-20251101" -> { familia: 'opus', version: '4.5', nombre: 'Opus 4.5' }
export function identificar(id) {
  const partes = String(id).toLowerCase().replace(/\[.*?\]/g, '').split(/[-_@/:]/).filter(Boolean);
  const familia = partes.find(p => FAMILIAS.includes(p));
  if (!familia) return { familia: 'otro', version: '', nombre: String(id) };
  const nums = partes.filter(p => /^\d{1,2}$/.test(p));
  const i = partes.indexOf(familia);
  // Formato viejo: claude-3-5-sonnet. Formato nuevo: claude-sonnet-4-5.
  const despues = partes.slice(i + 1).filter(p => /^\d{1,2}$/.test(p));
  const usar = despues.length ? despues : nums;
  const version = usar.slice(0, 2).join('.');
  const titulo = familia[0].toUpperCase() + familia.slice(1);
  return { familia, version, nombre: version ? `${titulo} ${version}` : titulo };
}

export function tarifa(familia, version) {
  return TABLA[`${familia}-${version}`] || TABLA[POR_FAMILIA[familia]] || TABLA['sonnet-4.5'];
}

// m: { in, out, cr, cw5, cw1 } en tokens.
export function costoUSD(id, m) {
  const { familia, version } = identificar(id);
  const [e, s, lectura] = tarifa(familia, version);
  return (m.in * e + m.out * s + m.cr * lectura + m.cw5 * e * 1.25 + m.cw1 * e * 2) / 1e6;
}
