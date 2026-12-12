// Passagem da lição para a tela de estudo (antes de concluir).
//
// Fonte principal: bible-api.com, ARC 1911 (domínio público), pela API
// parametrizada já usada no Review/Lexicon (utils/bibleApi.js).
// Fallback: Midvash, que serve ONBV — Open Nova Bíblia Viva (mesmo
// padrão do Review; o rótulo exibido é sempre o da tradução servida).
// Se as duas fontes falharem, devolve status 'unavailable' com versos
// vazios: a tela mostra fallback honesto e ainda permite concluir com
// confirmação explícita, sem inventar texto.
const {
  BIBLE_API_TRANSLATION,
  BIBLE_API_TRANSLATION_NAME,
  fetchArc1911Passage
} = require('./bibleApi');

const MIDVASH_TRANSLATION_NAME = 'ONBV — Open Nova Bíblia Viva';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const cache = new Map();

// Nome do livro na referência em português -> slug usado no app/vídeo.
// Só os livros do catálogo de lições; fora do mapa = erro honesto.
const BOOK_SLUGS = {
  genesis: 'genesis',
  juizes: 'judges',
  rute: 'ruth',
  salmo: 'psalms',
  salmos: 'psalms',
  isaias: 'isaiah',
  jeremias: 'jeremiah',
  mateus: 'matthew',
  joao: 'john',
  romanos: 'romans',
  '1 corintios': '1 corinthians',
  apocalipse: 'revelation',
  efesios: 'ephesians',
  atos: 'acts',
  hebreus: 'hebrews'
};

function normalizeBookName(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();
}

// "Gênesis 1:1-2:3" | "Salmo 23:1-6" | "João 1:1-14" | "Salmos 23"
function parseLessonReference(reference) {
  const match = String(reference || '').trim()
    .match(/^(.+?)\s+(\d+)(?::(\d+)(?:-(?:(\d+):)?(\d+))?)?$/);
  if (!match) return null;
  const book = BOOK_SLUGS[normalizeBookName(match[1])];
  if (!book) return null;
  const startChapter = Number(match[2]);
  const startVerse = match[3] ? Number(match[3]) : null;
  const endChapter = match[4] ? Number(match[4]) : startChapter;
  const endVerse = match[5] ? Number(match[5]) : startVerse;
  if (endChapter < startChapter) return null;
  if (startVerse != null && endVerse != null
    && endChapter === startChapter && endVerse < startVerse) return null;
  return { book, startChapter, startVerse, endChapter, endVerse };
}

function chapterRange(parsed) {
  const chapters = [];
  for (let chapter = parsed.startChapter; chapter <= parsed.endChapter; chapter += 1) {
    chapters.push(chapter);
  }
  return chapters;
}

function verseInRange(parsed, chapter, verse) {
  if (parsed.startVerse == null) return true;
  if (chapter === parsed.startChapter && verse < parsed.startVerse) return false;
  if (chapter === parsed.endChapter && parsed.endVerse != null && verse > parsed.endVerse) return false;
  return true;
}

async function fetchFromBibleApi(parsed) {
  const verses = [];
  for (const chapter of chapterRange(parsed)) {
    // Capítulo inteiro ou intervalo dentro do capítulo: a consulta
    // parametrizada filtra; entre capítulos, filtramos aqui.
    const sameChapterRange = parsed.startChapter === parsed.endChapter
      && parsed.startVerse != null;
    const query = sameChapterRange
      ? `${parsed.book} ${chapter}:${parsed.startVerse}-${parsed.endVerse}`
      : `${parsed.book} ${chapter}`;
    const chapterVerses = await fetchArc1911Passage(query);
    for (const verse of chapterVerses) {
      if (verseInRange(parsed, chapter, verse.verse)) {
        verses.push({ chapter, verse: verse.verse, text: verse.text });
      }
    }
  }
  if (!verses.length) throw new Error('bible-api.com sem versos para a lição');
  return {
    verses,
    translation: BIBLE_API_TRANSLATION,
    translationName: BIBLE_API_TRANSLATION_NAME,
    source: 'bible-api.com'
  };
}

function fetchWithTimeout(url, ms = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

async function fetchFromMidvash(parsed) {
  const apiBookId = parsed.book === 'psalms' ? 'salmos' : parsed.book.replace(/\s+/g, '');
  const verses = [];
  for (const chapter of chapterRange(parsed)) {
    const response = await fetchWithTimeout(
      `https://api.midvash.com/v1/nvi/${apiBookId}/${chapter}`
    );
    if (!response.ok) throw new Error('Midvash indisponível');
    const payload = await response.json();
    const data = payload.data || {};
    const firstVerse = Number(data.verse || 1);
    (data.verses || []).forEach((text, index) => {
      const verse = firstVerse + index;
      const clean = String(text || '').trim();
      if (clean && verseInRange(parsed, chapter, verse)) {
        verses.push({ chapter, verse, text: clean });
      }
    });
  }
  if (!verses.length) throw new Error('Midvash sem versos para a lição');
  return {
    verses,
    translation: 'onbv',
    translationName: MIDVASH_TRANSLATION_NAME,
    source: 'Midvash'
  };
}

async function fetchLessonPassage(reference) {
  const parsed = parseLessonReference(reference);
  const base = {
    reference,
    book: parsed?.book || null,
    chapter: parsed?.startChapter || null
  };
  if (!parsed) {
    return { ...base, verses: [], translation: null, translationName: null, source: null, status: 'unavailable' };
  }

  const cached = cache.get(reference);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.passage;

  let passage = null;
  try {
    passage = { ...base, ...(await fetchFromBibleApi(parsed)), status: 'ok' };
  } catch (err) {
    console.warn('⚠️ Lição: bible-api.com falhou, tentando Midvash:', err.message);
  }
  if (!passage) {
    try {
      passage = { ...base, ...(await fetchFromMidvash(parsed)), status: 'ok' };
    } catch (err) {
      console.warn('⚠️ Lição: Midvash falhou:', err.message);
    }
  }
  if (!passage) {
    return { ...base, verses: [], translation: null, translationName: null, source: null, status: 'unavailable' };
  }
  cache.set(reference, { at: Date.now(), passage });
  return passage;
}

module.exports = { parseLessonReference, fetchLessonPassage };
