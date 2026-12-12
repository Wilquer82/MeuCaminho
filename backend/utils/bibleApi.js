// bible-api.com — API parametrizada (precisa), tradução ARC 1911
// (Almeida Revista e Corrigida, Lisboa 1911 — domínio público).
//
// Causa raiz corrigida em 11/12/2026: a User Input API
// (GET /genesis%201:1?translation=arc1911) responde 404 "not found" para a
// maioria dos livros nessa tradução (só alguns, como john 3:16, resolvem),
// então definição/versículo apareciam "indisponíveis" em produção mesmo com
// a fonte no ar. A API parametrizada documentada
// (GET /data/arc1911/GEN/1) responde 200 com o capítulo inteiro; filtramos
// os versículos pedidos aqui. Verificado ao vivo em 11/12/2026:
// /data/arc1911/NUM/6 -> versículo 26 "O Senhor sobre ti levante o seu
// rosto, e te dê a paz."

const BIBLE_API_TRANSLATION = 'arc1911';
const BIBLE_API_TRANSLATION_NAME = 'Almeida Revista e Corrigida (Lisboa, 1911) — domínio público';

// Livros: mapa completo dos 66 (backend/data/books.js), slug do app ->
// ID USFM da API parametrizada. Aliases com espaço mantêm compatibilidade
// com as consultas já gravadas nos catálogos (ex.: '1 corinthians 13:13').
const { BOOKS } = require('../data/books');
const BOOK_IDS = Object.fromEntries(BOOKS.map((book) => [book.slug, book.usfm]));
for (const book of BOOKS) {
  const spaced = book.slug.replace(/^(\d)([a-z])/, '$1 $2');
  if (spaced !== book.slug) BOOK_IDS[spaced] = book.usfm;
}
BOOK_IDS['song of solomon'] = 'SNG';

// "psalms 136:1" | "genesis 1:1-5" | "psalms 23" (capítulo inteiro)
function parseReferenceQuery(query) {
  const match = String(query || '').trim().toLowerCase()
    .match(/^(.+?)\s+(\d+)(?::(\d+)(?:-(\d+))?)?$/);
  if (!match) return null;
  const bookId = BOOK_IDS[match[1].trim()];
  if (!bookId) return null;
  const chapter = Number(match[2]);
  const from = match[3] ? Number(match[3]) : null;
  const to = match[4] ? Number(match[4]) : from;
  return { bookId, chapter, from, to };
}

function fetchWithTimeout(url, ms = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

// Busca a passagem na ARC 1911 pela API parametrizada e devolve só os
// versículos pedidos. Lança erro se a fonte falhar (quem chama decide o
// fallback honesto).
async function fetchArc1911Passage(query) {
  const parsed = parseReferenceQuery(query);
  if (!parsed) throw new Error(`Referência fora do mapa da bible-api: ${query}`);
  const url = `https://bible-api.com/data/${BIBLE_API_TRANSLATION}/${parsed.bookId}/${parsed.chapter}`;
  const response = await fetchWithTimeout(url);
  if (!response.ok) throw new Error(`bible-api.com respondeu ${response.status}`);
  const payload = await response.json();
  const verses = (payload.verses || [])
    .map((v) => ({ verse: v.verse, text: String(v.text || '').trim() }))
    .filter((v) => v.text && (parsed.from == null || (v.verse >= parsed.from && v.verse <= parsed.to)));
  if (!verses.length) throw new Error('bible-api.com sem versos para a referência');
  return verses;
}

module.exports = {
  BIBLE_API_TRANSLATION,
  BIBLE_API_TRANSLATION_NAME,
  BOOK_IDS,
  parseReferenceQuery,
  fetchArc1911Passage
};
