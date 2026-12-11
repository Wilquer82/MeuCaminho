// Fontes externas do estudo de palavra — buscadas pelo backend e exibidas
// DENTRO do app (sem link de saída para o usuário):
//
// 1. Strong's Hebrew/Greek Dictionaries (James Strong, 1890/1894 — texto em
//    domínio público), edição JSON do projeto Open Scriptures
//    (github.com/openscriptures/strongs, CC-BY-SA). Atribuição exibida na
//    tela: "Strong's via Open Scriptures (CC-BY-SA)".
// 2. bible-api.com, tradução ARC 1911 (Almeida Revista e Corrigida, Lisboa
//    1911 — domínio público), para o versículo de exemplo. Limite da API:
//    15 requisições/30s por IP — por isso o cache abaixo é obrigatório.
//
// Cache em memória (24h para o dicionário, 6h para versículos): a fonte não
// é chamada a cada clique. Se a fonte cair, o estudo continua com o
// conteúdo autoral em português e status 'unavailable' — mensagem honesta,
// nenhum dado inventado.

const STRONGS_URLS = {
  Hebraico: 'https://raw.githubusercontent.com/openscriptures/strongs/master/hebrew/strongs-hebrew-dictionary.json',
  Grego: 'https://raw.githubusercontent.com/openscriptures/strongs/master/greek/strongs-greek-dictionary.json'
};

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const VERSE_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const dictionaryCache = new Map(); // language -> { at, data }
const verseCache = new Map(); // query -> { at, data }

function fetchWithTimeout(url, ms = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

// O arquivo do Open Scriptures pode vir como JSON puro ou como JS
// ("var strongsHebrewDictionary = {...};"). Extrai o objeto JSON do texto.
function parseStrongsDictionary(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Dicionário Strong em formato inesperado');
  const data = JSON.parse(text.slice(start, end + 1));
  if (!data || typeof data !== 'object') throw new Error('Dicionário Strong vazio');
  return data;
}

function normalizeStrongsEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const definition = String(entry.strongs_def || '').trim();
  const kjv = String(entry.kjv_def || '').trim();
  if (!definition && !kjv) return null;
  return {
    lemma: String(entry.lemma || '').trim() || null,
    transliteration: String(entry.xlit || '').trim() || null,
    pronunciation: String(entry.pron || '').trim() || null,
    derivation: String(entry.derivation || '').trim() || null,
    definition: definition || null,
    kjvRenderings: kjv || null
  };
}

async function fetchStrongsEntry(word, now = Date.now()) {
  const url = STRONGS_URLS[word.language];
  if (!url) return { status: 'unavailable', entry: null };
  try {
    const cached = dictionaryCache.get(word.language);
    let dictionary;
    if (cached && now - cached.at < CACHE_TTL_MS) {
      dictionary = cached.data;
    } else {
      const response = await fetchWithTimeout(url, 15000);
      if (!response.ok) throw new Error(`Open Scriptures respondeu ${response.status}`);
      dictionary = parseStrongsDictionary(await response.text());
      dictionaryCache.set(word.language, { at: now, data: dictionary });
    }
    const entry = normalizeStrongsEntry(dictionary[word.strong]);
    if (!entry) return { status: 'unavailable', entry: null };
    return { status: 'ok', entry };
  } catch (err) {
    console.warn('⚠️ WordStudy: Strong/Open Scriptures falhou:', err.message);
    return { status: 'unavailable', entry: null };
  }
}

async function fetchExampleVerse(word, now = Date.now()) {
  const query = word.example.bibleApiQuery;
  const cached = verseCache.get(query);
  if (cached && now - cached.at < VERSE_CACHE_TTL_MS) return cached.data;
  try {
    const url = `https://bible-api.com/${encodeURIComponent(query)}?translation=arc1911`;
    const response = await fetchWithTimeout(url);
    if (!response.ok) throw new Error(`bible-api.com respondeu ${response.status}`);
    const payload = await response.json();
    const verses = (payload.verses || [])
      .map((v) => ({ verse: v.verse, text: String(v.text || '').trim() }))
      .filter((v) => v.text);
    if (!verses.length) throw new Error('bible-api.com sem versos');
    const data = {
      status: 'ok',
      reference: word.example.reference,
      verses,
      translationName: 'Almeida Revista e Corrigida (Lisboa, 1911) — domínio público'
    };
    verseCache.set(query, { at: now, data });
    return data;
  } catch (err) {
    console.warn('⚠️ WordStudy: bible-api.com falhou:', err.message);
    return { status: 'unavailable', reference: word.example.reference, verses: [], translationName: null };
  }
}

function clearWordStudyCaches() {
  dictionaryCache.clear();
  verseCache.clear();
}

module.exports = {
  STRONGS_URLS,
  parseStrongsDictionary,
  normalizeStrongsEntry,
  fetchStrongsEntry,
  fetchExampleVerse,
  clearWordStudyCaches
};
