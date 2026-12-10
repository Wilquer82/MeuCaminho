// Normaliza slugs de livros vindos de fontes externas para o formato
// do backend (ex.: '1-samuel' -> '1samuel', 'salmos' -> 'psalms').
// Mesmo contrato de frontend/src/utils/offlineBible.js.
const SLUG_ALIASES = {
  salmos: 'psalms',
  'song-of-solomon': 'songofsolomon',
  cantares: 'songofsolomon'
};

function normalizeBookSlug(slug) {
  if (!slug) return slug;
  const cleaned = String(slug).trim().toLowerCase().replace(/-/g, '');
  return SLUG_ALIASES[cleaned] || SLUG_ALIASES[String(slug).trim().toLowerCase()] || cleaned;
}

module.exports = { normalizeBookSlug };
