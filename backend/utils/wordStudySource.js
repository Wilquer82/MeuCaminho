// Fontes externas do estudo de palavra — buscadas pelo backend e exibidas
// DENTRO do app (sem link de saída para o usuário):
//
// 1. Strong's Hebrew/Greek Dictionaries (James Strong, 1890/1894 — texto em
//    domínio público), edição JS do projeto Open Scriptures (arquivos
//    strongs-*-dictionary.js; a extensão .json não existe no repo e
//    respondia 404 — causa raiz da indisponibilidade vista em 11/12/2026)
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
  Hebraico: 'https://raw.githubusercontent.com/openscriptures/strongs/master/hebrew/strongs-hebrew-dictionary.js',
  Grego: 'https://raw.githubusercontent.com/openscriptures/strongs/master/greek/strongs-greek-dictionary.js'
};

const { fetchArc1911Passage } = require('./bibleApi');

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
    transliteration: String(entry.xlit || entry.translit || '').trim() || null,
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
    const dictionary = await loadDictionary(word.language, now);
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
    // API parametrizada: a User Input API dá 404 na ARC 1911 para a maioria
    // dos livros (ver utils/bibleApi.js).
    const verses = await fetchArc1911Passage(query);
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


// --- Busca livre no Strong's (além das 18 palavras do catálogo) ---
// Por número (H2617/G26) ou transliteração (chesed/agape). Reusa o cache
// do dicionário; sem XP — pontuação só nas palavras do catálogo com quiz.

const LANGUAGE_BY_PREFIX = { H: 'Hebraico', G: 'Grego' };

function parseStrongCode(value) {
  const match = String(value || '').trim().toUpperCase().match(/^([HG])(\d{1,5})$/);
  if (!match) return null;
  const number = Number(match[2]);
  if (number < 1) return null;
  return { code: `${match[1]}${number}`, language: LANGUAGE_BY_PREFIX[match[1]] };
}

async function loadDictionary(language, now = Date.now()) {
  const cached = dictionaryCache.get(language);
  if (cached && now - cached.at < CACHE_TTL_MS) return cached.data;
  const response = await fetchWithTimeout(STRONGS_URLS[language], 15000);
  if (!response.ok) throw new Error(`Open Scriptures respondeu ${response.status}`);
  const dictionary = parseStrongsDictionary(await response.text());
  dictionaryCache.set(language, { at: now, data: dictionary });
  return dictionary;
}

// A grafia do Strong's difere da comum (chêçêd, shâlôwm, rûwach): dobra
// variantes dos dois lados para "chesed"/"shalom"/"ruach" encontrarem.
function normalizeSearchTerm(value) {
  return String(value || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .trim().toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/ch/g, 'h').replace(/c/g, 's')
    .replace(/ow/g, 'o').replace(/uw/g, 'u');
}

// Busca por transliteração nos dois dicionários: igualdade primeiro,
// depois prefixo. Devolve no máximo `limit` entradas normalizadas.
function searchDictionary(dictionary, language, term, limit = 8) {
  const q = normalizeSearchTerm(term);
  if (q.length < 3) return [];
  const exact = [];
  const prefix = [];
  for (const [code, raw] of Object.entries(dictionary)) {
    const entry = normalizeStrongsEntry(raw);
    if (!entry?.transliteration) continue;
    const translit = normalizeSearchTerm(entry.transliteration);
    const item = { strong: code, language, ...entry };
    if (translit === q) exact.push(item);
    else if (translit.startsWith(q)) prefix.push(item);
  }
  return [...exact, ...prefix].slice(0, limit);
}

async function fetchStrongsByCode(value) {
  const parsed = parseStrongCode(value);
  if (!parsed) return null;
  try {
    const dictionary = await loadDictionary(parsed.language);
    const entry = normalizeStrongsEntry(dictionary[parsed.code]);
    if (!entry) return { status: 'not-found', strong: parsed.code, language: parsed.language, entry: null };
    return { status: 'ok', strong: parsed.code, language: parsed.language, entry };
  } catch (err) {
    console.warn('⚠️ Strong livre falhou:', err.message);
    return { status: 'unavailable', strong: parsed.code, language: parsed.language, entry: null };
  }
}

async function searchStrongs(term, limit = 8) {
  const parsed = parseStrongCode(term);
  if (parsed) {
    const found = await fetchStrongsByCode(parsed.code);
    return found?.status === 'ok'
      ? [{ strong: found.strong, language: found.language, ...found.entry }]
      : [];
  }
  try {
    const [hebrew, greek] = await Promise.all([
      loadDictionary('Hebraico'), loadDictionary('Grego')
    ]);
    return [
      ...searchDictionary(hebrew, 'Hebraico', term, limit),
      ...searchDictionary(greek, 'Grego', term, limit)
    ].slice(0, limit);
  } catch (err) {
    console.warn('⚠️ Busca Strong livre falhou:', err.message);
    return null; // fonte fora do ar != nenhum resultado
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
  parseStrongCode,
  searchDictionary,
  fetchStrongsByCode,
  searchStrongs,
  clearWordStudyCaches
};
