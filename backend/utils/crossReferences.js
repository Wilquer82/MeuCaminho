// Referências cruzadas na leitura — passagens relacionadas dentro do app.
//
// Fonte: OpenBible.info Bible Cross References (CC BY 4.0; dados vindos
// principalmente do Treasury of Scripture Knowledge, domínio público, com
// votos da comunidade). O arquivo TSV oficial tem ~344 mil relações
// (~8 MB); o backend busca uma vez, indexa só as melhores por versículo
// (votos positivos, top 8) e cacheia por 7 dias — mesmo padrão do
// dicionário Strong's, sem pesar o Render free a cada clique. Espelho do
// arquivo oficial no GitHub (meichthys/bible_databases, que redistribui o
// cross_references.txt da OpenBible.info com o cabeçalho CC-BY no próprio
// arquivo). Atribuição exibida na tela; nenhum link de saída.
//
// Se a fonte cair e não houver cache, devolve status 'unavailable' —
// mensagem honesta, nenhuma referência inventada.

const { bookBySlug, bookByOsis, formatReference } = require('../data/books');
const { fetchArc1911Passage, BIBLE_API_TRANSLATION_NAME } = require('./bibleApi');

const CROSS_REFERENCES_URL =
  'https://raw.githubusercontent.com/meichthys/bible_databases/master/cross_references.txt';
const CROSS_REFERENCES_ATTRIBUTION =
  'Referências cruzadas: OpenBible.info (CC BY 4.0), a partir do Treasury of Scripture Knowledge (domínio público)';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const TEXT_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_PER_VERSE = 8;
const MAX_WITH_TEXT = 5;

let indexCache = null; // { at, index: Map<'slug:chapter:verse', ref[]> }
let indexPromise = null;
const textCache = new Map();

function fetchWithTimeout(url, ms = 30000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

// "Gen.1.1" | "Ps.23.1" | "1Cor.13.4" | intervalo "Rom.8.35-Rom.8.39"
function parseOsisRef(value) {
  const match = String(value || '').trim()
    .match(/^([1-3]?[A-Za-z]+)\.(\d+)\.(\d+)(?:-([1-3]?[A-Za-z]+)\.(\d+)\.(\d+))?$/);
  if (!match) return null;
  const book = bookByOsis(match[1]);
  if (!book) return null;
  const chapter = Number(match[2]);
  const verse = Number(match[3]);
  let verseEnd = verse;
  if (match[4]) {
    const endBook = bookByOsis(match[4]);
    if (!endBook || endBook.slug !== book.slug || Number(match[5]) !== chapter) return null;
    verseEnd = Number(match[6]);
    if (verseEnd < verse) return null;
  }
  if (chapter < 1 || chapter > book.chapters || verse < 1 || verse > 200) return null;
  return { book, chapter, verse, verseEnd };
}

function toReference(parsed, votes) {
  return {
    bookId: parsed.book.slug,
    bookName: parsed.book.name,
    chapter: parsed.chapter,
    verse: parsed.verse,
    verseEnd: parsed.verseEnd,
    reference: formatReference(parsed.book, parsed.chapter, parsed.verse, parsed.verseEnd),
    votes
  };
}

// TSV: "From Verse\tTo Verse\tVotes\t#www.openbible.info CC-BY ..."
function parseCrossReferences(text) {
  const grouped = new Map();
  for (const line of String(text || '').split('\n')) {
    const [from, to, votesRaw] = line.split('\t');
    if (!from || !to || from === 'From Verse') continue;
    const votes = Number(votesRaw);
    if (!Number.isFinite(votes) || votes <= 0) continue;
    const fromRef = parseOsisRef(from);
    const toRef = parseOsisRef(to);
    if (!fromRef || !toRef) continue;
    const key = `${fromRef.book.slug}:${fromRef.chapter}:${fromRef.verse}`;
    const list = grouped.get(key) || [];
    list.push(toReference(toRef, votes));
    grouped.set(key, list);
  }
  const index = new Map();
  for (const [key, list] of grouped) {
    const seen = new Set();
    const top = list
      .sort((a, b) => b.votes - a.votes)
      .filter((ref) => {
        const id = `${ref.bookId}:${ref.chapter}:${ref.verse}-${ref.verseEnd}`;
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      })
      .slice(0, MAX_PER_VERSE);
    if (top.length) index.set(key, top);
  }
  return index;
}

async function loadIndex(now = Date.now()) {
  if (indexCache && now - indexCache.at < CACHE_TTL_MS) return indexCache.index;
  if (!indexPromise) {
    indexPromise = (async () => {
      const response = await fetchWithTimeout(CROSS_REFERENCES_URL);
      if (!response.ok) throw new Error(`OpenBible respondeu ${response.status}`);
      const index = parseCrossReferences(await response.text());
      if (!index.size) throw new Error('Dataset de referências cruzadas vazio');
      indexCache = { at: Date.now(), index };
      return index;
    })().finally(() => { indexPromise = null; });
  }
  try {
    return await indexPromise;
  } catch (err) {
    if (indexCache) return indexCache.index; // cache velho vale mais que erro
    throw err;
  }
}

async function fetchReferenceText(ref, now = Date.now()) {
  const key = `${ref.bookId}:${ref.chapter}:${ref.verse}-${ref.verseEnd}`;
  const cached = textCache.get(key);
  if (cached && now - cached.at < TEXT_CACHE_TTL_MS) return cached.verses;
  try {
    const verses = await fetchArc1911Passage(
      `${ref.bookId} ${ref.chapter}:${ref.verse}-${ref.verseEnd}`
    );
    textCache.set(key, { at: now, verses });
    return verses;
  } catch {
    return [];
  }
}

// Referências do versículo com texto ARC 1911 nas primeiras (rotulado);
// se o texto de alguma falhar, a referência continua tocável para abrir
// a passagem na Bíblia do app.
async function getCrossReferences(bookSlug, chapter, verse) {
  const book = bookBySlug(bookSlug);
  const chapterNum = Number(chapter);
  const verseNum = Number(verse);
  if (!book || !Number.isInteger(chapterNum) || chapterNum < 1 || chapterNum > book.chapters
    || !Number.isInteger(verseNum) || verseNum < 1 || verseNum > 200) {
    return null;
  }
  const base = {
    reference: formatReference(book, chapterNum, verseNum),
    attribution: CROSS_REFERENCES_ATTRIBUTION,
    translationName: BIBLE_API_TRANSLATION_NAME
  };
  try {
    const index = await loadIndex();
    const refs = index.get(`${book.slug}:${chapterNum}:${verseNum}`) || [];
    const withText = await Promise.all(refs.map(async (ref, i) => ({
      ...ref,
      verses: i < MAX_WITH_TEXT ? await fetchReferenceText(ref) : []
    })));
    return { ...base, status: 'ok', references: withText };
  } catch (err) {
    console.warn('⚠️ Referências cruzadas indisponíveis:', err.message);
    return { ...base, status: 'unavailable', references: [] };
  }
}

// Só as referências (sem buscar texto): linha de referências
// relacionadas sob o título de seção da leitura.
async function getCrossReferenceRefs(bookSlug, chapter, verse) {
  const book = bookBySlug(bookSlug);
  const chapterNum = Number(chapter);
  const verseNum = Number(verse);
  if (!book || !Number.isInteger(chapterNum) || !Number.isInteger(verseNum)) return [];
  const index = await loadIndex();
  return index.get(`${book.slug}:${chapterNum}:${verseNum}`) || [];
}

function clearCrossReferenceCaches() {
  indexCache = null;
  indexPromise = null;
  textCache.clear();
}

module.exports = {
  CROSS_REFERENCES_URL,
  CROSS_REFERENCES_ATTRIBUTION,
  parseOsisRef,
  parseCrossReferences,
  getCrossReferences,
  getCrossReferenceRefs,
  clearCrossReferenceCaches
};
