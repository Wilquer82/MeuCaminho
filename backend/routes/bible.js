const express = require('express');
const { getErrorMessage } = require('../utils/http');
const router = express.Router();
const { auth } = require('../middleware/auth');
const BibleReading = require('../models/BibleReading');
const ReadingSession = require('../models/ReadingSession');
const VerseFavorite = require('../models/VerseFavorite');
const BibleHistory = require('../models/BibleHistory');
const VerseAnnotation = require('../models/VerseAnnotation');
const ReadingPreference = require('../models/ReadingPreference');
const User = require('../models/User');
const { normalizeBookSlug } = require('../utils/slug');
const { addXp } = require('../utils/xp');
const { getCrossReferences } = require('../utils/crossReferences');
const { getReadingStructure } = require('../utils/readingStructure');
const { fetchArc1911Passage } = require('../utils/bibleApi');
const { licensedTranslations, canonicalTranslationName, getTranslation } = require('../utils/bibleTranslations');
const { collectBookChapters } = require('../utils/bookDownload');

// Minutos de leitura: o front mede o tempo na página do capítulo e envia
// segundos inteiros (1–3600 por envio). Cada envio vira um ReadingSession;
// GET /progress/stats soma os segundos e devolve minutos. Não há sessão
// aberta/fechada com startedAt/endedAt: um doc por pedaço de leitura evita
// sessão pendurada quando a aba morre ou o app vai para o fundo.
function parseReadingSeconds(value) {
  const seconds = Math.floor(Number(value));
  if (!Number.isFinite(seconds) || seconds < 1 || seconds > 3600) return null;
  return seconds;
}

async function recordReadingTime(userId, book, chapter, seconds) {
  const valid = parseReadingSeconds(seconds);
  if (valid === null) return null;
  await ReadingSession.create({ user: userId, book, chapter, seconds: valid });
  return valid;
}

// Tradução realmente servida pela fonte Midvash.
// VERIFICADO em 10/12/2026: GET /v1/nvi/genesis/1 responde
// versionNotice 'Version "nvi" is not available in this API. Served "onbv"'.
// O app rotulava o texto como NVI — agora o rótulo é o da tradução servida.

function resolveServedTranslation(requested, payload) {
  const notice = payload?.versionNotice || payload?.meta?.versionNotice || '';
  const match = String(notice).match(/Served\s+"([^"]+)"/i);
  if (match) return match[1].toLowerCase();
  // Sem aviso explícito, NVI é sabidamente substituída por ONBV na Midvash.
  if (String(requested).toLowerCase() === 'nvi') return 'onbv';
  return String(requested).toLowerCase();
}

function servedTranslationName(served) {
  // Nome canônico do catálogo allowlist; id cru nunca vira nome.
  return canonicalTranslationName(served);
}

async function fetchWithTimeout(url, ms = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Cache de capítulo em memória (6h): o download offline pede o livro
// inteiro e retomadas repetem pedidos; sem cache, cada retomada batia
// de novo na fonte (Midvash/bible-api) e livros grandes (Salmos, 150
// capítulos) estouravam o timeout do front, parecendo download travado.
const chapterCache = new Map();
const CHAPTER_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

async function fetchChapterFromSource(translation, book, chapter) {
  const cacheKey = `${translation}:${book.id}:${chapter}`;
  const cached = chapterCache.get(cacheKey);
  if (cached && Date.now() - cached.at < CHAPTER_CACHE_TTL_MS) return cached.value;

  let result;
  if (translation === 'arc1911') {
    const verses = await fetchArc1911Passage(`${book.id} ${chapter}`);
    result = { chapter, verses, servedTranslation: 'arc1911' };
  } else {
    const apiBookId = book.apiId || book.id;
    const response = await fetchWithTimeout(
      `https://api.midvash.com/v1/${translation}/${apiBookId}/${chapter}`
    );
    if (!response.ok) throw new Error('Fonte bíblica indisponível');
    const payload = await response.json();
    const { data } = payload;
    result = {
      chapter,
      verses: (data.verses || []).map((text, index) => ({
        verse: Number(data.verse || 1) + index,
        text
      })),
      servedTranslation: resolveServedTranslation(translation, payload)
    };
  }
  if (result.verses.length) chapterCache.set(cacheKey, { at: Date.now(), value: result });
  return result;
}


const fallbackTranslations = licensedTranslations([]);

// Allowlist + cobertura: tradução fora do catálogo não é servida, e
// versão só-NT (BLPT/TFT) não finge Antigo Testamento — responde
// honesto em vez de texto de outra versão disfarçado.
function translationGuard(translation, book) {
  const version = getTranslation(translation);
  if (!version) return { status: 404, body: { code: 'TRANSLATION_NOT_LICENSED', message: 'Esta tradução não está no catálogo aberto do app.' } };
  const bookIndex = books.findIndex(item => item.id === book.id);
  if (version.coverage === 'nt' && bookIndex >= 0 && bookIndex < 39) {
    return { status: 404, body: { code: 'TRANSLATION_NT_ONLY', message: `A ${version.shortName} tem só o Novo Testamento. ${book.name} não está nesta versão.` } };
  }
  return null;
}

const books = [
  { id: 'genesis', name: 'Gênesis', chapters: 50 },
  { id: 'exodus', name: 'Êxodo', chapters: 40 },
  { id: 'leviticus', name: 'Levítico', chapters: 27 },
  { id: 'numbers', name: 'Números', chapters: 36 },
  { id: 'deuteronomy', name: 'Deuteronômio', chapters: 34 },
  { id: 'joshua', name: 'Josué', chapters: 24 },
  { id: 'judges', name: 'Juízes', chapters: 21 },
  { id: 'ruth', name: 'Rute', chapters: 4 },
  { id: '1samuel', name: '1 Samuel', chapters: 31 },
  { id: '2samuel', name: '2 Samuel', chapters: 24 },
  { id: '1kings', name: '1 Reis', chapters: 22 },
  { id: '2kings', name: '2 Reis', chapters: 25 },
  { id: '1chronicles', name: '1 Crônicas', chapters: 29 },
  { id: '2chronicles', name: '2 Crônicas', chapters: 36 },
  { id: 'ezra', name: 'Esdras', chapters: 10 },
  { id: 'nehemiah', name: 'Neemias', chapters: 13 },
  { id: 'esther', name: 'Ester', chapters: 10 },
  { id: 'job', name: 'Jó', chapters: 42 },
  { id: 'psalms', apiId: 'salmos', name: 'Salmos', chapters: 150 },
  { id: 'proverbs', name: 'Provérbios', chapters: 31 },
  { id: 'ecclesiastes', name: 'Eclesiastes', chapters: 12 },
  { id: 'songofsolomon', name: 'Cânticos', chapters: 8 },
  { id: 'isaiah', name: 'Isaías', chapters: 66 },
  { id: 'jeremiah', name: 'Jeremias', chapters: 52 },
  { id: 'lamentations', name: 'Lamentações', chapters: 5 },
  { id: 'ezekiel', name: 'Ezequiel', chapters: 48 },
  { id: 'daniel', name: 'Daniel', chapters: 12 },
  { id: 'hosea', name: 'Oseias', chapters: 14 },
  { id: 'joel', name: 'Joel', chapters: 3 },
  { id: 'amos', name: 'Amós', chapters: 9 },
  { id: 'obadiah', name: 'Obadias', chapters: 1 },
  { id: 'jonah', name: 'Jonas', chapters: 4 },
  { id: 'micah', name: 'Miqueias', chapters: 7 },
  { id: 'nahum', name: 'Naum', chapters: 3 },
  { id: 'habakkuk', name: 'Habacuque', chapters: 3 },
  { id: 'zephaniah', name: 'Sofonias', chapters: 3 },
  { id: 'haggai', name: 'Ageu', chapters: 2 },
  { id: 'zechariah', name: 'Zacarias', chapters: 14 },
  { id: 'malachi', name: 'Malaquias', chapters: 4 },
  { id: 'matthew', name: 'Mateus', chapters: 28 },
  { id: 'mark', name: 'Marcos', chapters: 16 },
  { id: 'luke', name: 'Lucas', chapters: 24 },
  { id: 'john', name: 'João', chapters: 21 },
  { id: 'acts', name: 'Atos', chapters: 28 },
  { id: 'romans', name: 'Romanos', chapters: 16 },
  { id: '1corinthians', name: '1 Coríntios', chapters: 16 },
  { id: '2corinthians', name: '2 Coríntios', chapters: 13 },
  { id: 'galatians', name: 'Gálatas', chapters: 6 },
  { id: 'ephesians', name: 'Efésios', chapters: 6 },
  { id: 'philippians', name: 'Filipenses', chapters: 4 },
  { id: 'colossians', name: 'Colossenses', chapters: 4 },
  { id: '1thessalonians', name: '1 Tessalonicenses', chapters: 5 },
  { id: '2thessalonians', name: '2 Tessalonicenses', chapters: 3 },
  { id: '1timothy', name: '1 Timóteo', chapters: 6 },
  { id: '2timothy', name: '2 Timóteo', chapters: 4 },
  { id: 'titus', name: 'Tito', chapters: 3 },
  { id: 'philemon', name: 'Filemom', chapters: 1 },
  { id: 'hebrews', name: 'Hebreus', chapters: 13 },
  { id: 'james', name: 'Tiago', chapters: 5 },
  { id: '1peter', name: '1 Pedro', chapters: 5 },
  { id: '2peter', name: '2 Pedro', chapters: 3 },
  { id: '1john', name: '1 João', chapters: 5 },
  { id: '2john', name: '2 João', chapters: 1 },
  { id: '3john', name: '3 João', chapters: 1 },
  { id: 'jude', name: 'Judas', chapters: 1 },
  { id: 'revelation', name: 'Apocalipse', chapters: 22 }
];

// --- Favoritos e histórico (estilo YouVersion) ---
// Antes: favoritos só no localStorage e nenhum histórico de visualizações.
// Agora persistem na conta; o front mantém cópia local para uso offline
// e migra favoritos antigos na primeira sincronização.

function parseBibleRef(body, { requireVerse = false } = {}) {
  const book = books.find(item => item.id === normalizeBookSlug(body?.bookId || body?.book));
  const chapter = Number(body?.chapter);
  const verse = Number(body?.verse);
  const translation = String(body?.translation || '').trim().toLowerCase();
  if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) return null;
  if (requireVerse && (!Number.isInteger(verse) || verse < 1 || verse > 200)) return null;
  if (!/^[a-z0-9-]{2,20}$/.test(translation)) return null;
  return { book, chapter, verse, translation };
}

function favoriteToJson(fav) {
  return {
    id: fav._id.toString(),
    key: `${fav.translation}:${fav.book}:${fav.chapter}:${fav.verse}`,
    translation: fav.translation,
    bookId: fav.book,
    bookName: fav.bookName,
    chapter: fav.chapter,
    verse: fav.verse,
    text: fav.text,
    createdAt: fav.createdAt
  };
}

router.get('/favorites', auth, async (req, res) => {
  try {
    const favorites = await VerseFavorite.find({ user: req.user._id })
      .sort({ createdAt: -1 }).limit(500);
    res.json(favorites.map(favoriteToJson));
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// Cria (idempotente): repetir não duplica nem remove.
router.post('/favorites', auth, async (req, res) => {
  const ref = parseBibleRef(req.body, { requireVerse: true });
  const text = String(req.body?.text || '').trim();
  if (!ref || !text || text.length > 2000) {
    return res.status(400).json({ message: 'Versículo inválido.' });
  }
  try {
    const favorite = await VerseFavorite.findOneAndUpdate(
      { user: req.user._id, translation: ref.translation, book: ref.book.id, chapter: ref.chapter, verse: ref.verse },
      // $set (não só $setOnInsert): se o favorito já existia com texto de
      // outra fonte/cache, o texto exibido agora é o que fica salvo —
      // senão a lista mostrava trecho diferente do capítulo aberto.
      { $set: { bookName: ref.book.name, text } },
      { upsert: true, new: true }
    );
    res.json({ success: true, favorite: favoriteToJson(favorite) });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

router.delete('/favorites', auth, async (req, res) => {
  const ref = parseBibleRef(req.body, { requireVerse: true });
  if (!ref) return res.status(400).json({ message: 'Versículo inválido.' });
  try {
    await VerseFavorite.deleteOne({
      user: req.user._id, translation: ref.translation,
      book: ref.book.id, chapter: ref.chapter, verse: ref.verse
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

function historyToJson(entry) {
  return {
    id: entry._id.toString(),
    key: `${entry.translation}:${entry.book}:${entry.chapter}`,
    translation: entry.translation,
    bookId: entry.book,
    bookName: entry.bookName,
    chapter: entry.chapter,
    viewCount: entry.viewCount,
    lastViewedAt: entry.lastViewedAt
  };
}

router.get('/history', auth, async (req, res) => {
  try {
    const history = await BibleHistory.find({ user: req.user._id })
      .sort({ lastViewedAt: -1 }).limit(50);
    res.json(history.map(historyToJson));
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// Registra a abertura de um capítulo (upsert: revisitar atualiza a data).
router.post('/history', auth, async (req, res) => {
  const ref = parseBibleRef(req.body);
  if (!ref) return res.status(400).json({ message: 'Capítulo inválido.' });
  try {
    const entry = await BibleHistory.findOneAndUpdate(
      { user: req.user._id, translation: ref.translation, book: ref.book.id, chapter: ref.chapter },
      {
        $set: { bookName: ref.book.name, lastViewedAt: new Date() },
        $inc: { viewCount: 1 }
      },
      { upsert: true, new: true }
    );
    res.json({ success: true, entry: historyToJson(entry) });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});


// --- Destaques, notas e preferências de leitura (estilo YouVersion) ---
// Antes destas rotas, destacar/anotar não existia e fonte/tema viviam só
// no aparelho. Agora persistem na conta. ATENÇÃO à ordem: este bloco
// precisa ficar antes de /:translation/:book e /:book/:chapter, senão
// "annotations" seria lido como tradução/livro.

const MAX_ANNOTATION_SPAN = 50; // versículos contíguos por anotação

function parseAnnotationRef(body) {
  const book = books.find(item => item.id === normalizeBookSlug(body?.bookId || body?.book));
  const chapter = Number(body?.chapter);
  const verseStart = Number(body?.verseStart ?? body?.verse);
  const rawEnd = body?.verseEnd;
  const verseEnd = rawEnd === undefined || rawEnd === null || rawEnd === ''
    ? verseStart
    : Number(rawEnd);
  if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) return null;
  if (!Number.isInteger(verseStart) || verseStart < 1 || verseStart > 200) return null;
  if (!Number.isInteger(verseEnd) || verseEnd < verseStart || verseEnd > 200) return null;
  if (verseEnd - verseStart + 1 > MAX_ANNOTATION_SPAN) return null;
  return { book, chapter, verseStart, verseEnd };
}

// Campos editáveis de uma anotação. Só entra no resultado o que veio no
// corpo (POST/PATCH parciais não apagam o resto); color null/'' limpa o
// destaque e note null/'' limpa a nota.
function parseAnnotationFields(body) {
  const fields = {};
  const has = key => Boolean(body) && Object.prototype.hasOwnProperty.call(body, key);

  if (has('color')) {
    if (body.color === null || body.color === '') {
      fields.color = null;
    } else {
      const color = String(body.color).trim().toLowerCase();
      if (!VerseAnnotation.HIGHLIGHT_COLORS.includes(color)) {
        return { error: `Cor de destaque inválida. Use: ${VerseAnnotation.HIGHLIGHT_COLORS.join(', ')}.` };
      }
      fields.color = color;
    }
  }
  if (has('note')) {
    if (body.note !== null && typeof body.note !== 'string') {
      return { error: 'Nota inválida.' };
    }
    const note = String(body.note || '').trim();
    if (note.length > 2000) return { error: 'Nota muito longa (máx. 2000 caracteres).' };
    fields.note = note;
  }
  if (has('translation')) {
    const translation = String(body.translation || '').trim().toLowerCase();
    if (translation && !/^[a-z0-9-]{2,20}$/.test(translation)) {
      return { error: 'Tradução inválida.' };
    }
    fields.translation = translation;
  }
  if (has('text')) {
    if (body.text !== null && typeof body.text !== 'string') {
      return { error: 'Texto inválido.' };
    }
    const text = String(body.text || '').trim();
    if (text.length > 2000) return { error: 'Texto muito longo (máx. 2000 caracteres).' };
    fields.text = text;
  }
  return { fields };
}

function annotationToJson(annotation) {
  const range = annotation.verseEnd > annotation.verseStart
    ? `${annotation.verseStart}-${annotation.verseEnd}`
    : `${annotation.verseStart}`;
  return {
    id: annotation._id.toString(),
    bookId: annotation.book,
    bookName: annotation.bookName,
    chapter: annotation.chapter,
    verseStart: annotation.verseStart,
    verseEnd: annotation.verseEnd,
    reference: `${annotation.bookName} ${annotation.chapter}:${range}`,
    color: annotation.color || null,
    note: annotation.note || '',
    translation: annotation.translation || '',
    text: annotation.text || '',
    createdAt: annotation.createdAt,
    updatedAt: annotation.updatedAt
  };
}

const isAnnotationId = value => /^[a-f\d]{24}$/i.test(String(value || ''));

// Salva aplicando os campos; se sobrar sem cor e sem nota, apaga o
// documento (limpar os dois = remover a anotação). Devolve
// { annotation } ou { removed: true } ou { empty: true } (criação vazia).
async function saveAnnotation(annotation, fields, created) {
  Object.assign(annotation, fields);
  if (!annotation.color && !String(annotation.note || '').trim()) {
    if (created) return { empty: true };
    await annotation.deleteOne();
    return { removed: true };
  }
  try {
    await annotation.save();
  } catch (err) {
    // Corrida entre dois POSTs do mesmo intervalo: o índice único barrou
    // o segundo insert; reaplica os campos no documento que venceu.
    if (err.code !== 11000 || !created) throw err;
    const existing = await VerseAnnotation.findOne({
      user: annotation.user, book: annotation.book, chapter: annotation.chapter,
      verseStart: annotation.verseStart, verseEnd: annotation.verseEnd
    });
    if (!existing) throw err;
    return saveAnnotation(existing, fields, false);
  }
  return { annotation };
}

// GET /api/bible/annotations — lista geral paginada (mais recentes
// primeiro). Com ?bookId=&chapter= vira a lista do capítulo (ordenada
// por versículo), que é o que a tela de leitura consome.
// Filtros opcionais: ?color=yellow, ?hasNote=true|false.
// ?limit= (geral: padrão 50, máx. 100; capítulo: padrão 500, máx. 500)
// e ?offset= (padrão 0).
router.get('/annotations', auth, async (req, res) => {
  try {
    const filter = { user: req.user._id };
    const wantsChapter = req.query.bookId !== undefined || req.query.book !== undefined
      || req.query.chapter !== undefined;
    if (wantsChapter) {
      const book = books.find(
        item => item.id === normalizeBookSlug(req.query.bookId || req.query.book)
      );
      const chapter = Number(req.query.chapter);
      if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) {
        return res.status(400).json({ message: 'Livro ou capítulo inválido.' });
      }
      filter.book = book.id;
      filter.chapter = chapter;
    }
    if (req.query.color !== undefined) {
      const color = String(req.query.color).trim().toLowerCase();
      if (!VerseAnnotation.HIGHLIGHT_COLORS.includes(color)) {
        return res.status(400).json({ message: 'Cor de destaque inválida.' });
      }
      filter.color = color;
    }
    if (req.query.hasNote !== undefined) {
      if (req.query.hasNote === 'true') filter.note = { $ne: '' };
      else if (req.query.hasNote === 'false') filter.note = '';
      else return res.status(400).json({ message: 'hasNote deve ser true ou false.' });
    }

    const maxLimit = wantsChapter ? 500 : 100;
    const rawLimit = Number.parseInt(req.query.limit, 10);
    const limit = Math.min(
      Math.max(Number.isInteger(rawLimit) ? rawLimit : (wantsChapter ? 500 : 50), 1),
      maxLimit
    );
    const rawOffset = Number.parseInt(req.query.offset, 10);
    const offset = Math.max(Number.isInteger(rawOffset) ? rawOffset : 0, 0);

    const [total, annotations] = await Promise.all([
      VerseAnnotation.countDocuments(filter),
      VerseAnnotation.find(filter)
        .sort(wantsChapter ? { verseStart: 1, verseEnd: 1 } : { updatedAt: -1 })
        .skip(offset)
        .limit(limit)
    ]);
    res.json({ annotations: annotations.map(annotationToJson), total, limit, offset });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// POST /api/bible/annotations — cria ou atualiza (upsert idempotente por
// usuário+livro+capítulo+intervalo). Corpo: { bookId, chapter,
// verseStart (ou verse), verseEnd?, color?, note?, translation?, text? }.
// Só os campos enviados mudam; color null limpa o destaque, note ''
// limpa a nota, limpar os dois remove a anotação.
router.post('/annotations', auth, async (req, res) => {
  const ref = parseAnnotationRef(req.body);
  if (!ref) return res.status(400).json({ message: 'Referência inválida.' });
  const { fields, error } = parseAnnotationFields(req.body);
  if (error) return res.status(400).json({ message: error });
  if (!('color' in fields) && !('note' in fields)) {
    return res.status(400).json({ message: 'Informe uma cor de destaque e/ou uma nota.' });
  }
  try {
    const key = {
      user: req.user._id, book: ref.book.id, chapter: ref.chapter,
      verseStart: ref.verseStart, verseEnd: ref.verseEnd
    };
    let annotation = await VerseAnnotation.findOne(key);
    const created = !annotation;
    if (!annotation) {
      annotation = new VerseAnnotation({ ...key, bookName: ref.book.name });
    }
    annotation.bookName = ref.book.name;
    const result = await saveAnnotation(annotation, fields, created);
    if (result.empty) {
      return res.status(400).json({ message: 'Informe uma cor de destaque e/ou uma nota.' });
    }
    if (result.removed) return res.json({ success: true, annotation: null, removed: true });
    res.json({ success: true, created, annotation: annotationToJson(result.annotation) });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: getErrorMessage(err, 'Anotação inválida.') });
    }
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// Anotação de outra pessoa responde 404 igual a inexistente: a rota não
// confirma nem nega que o id existe fora da conta de quem chamou.
router.get('/annotations/:id', auth, async (req, res) => {
  try {
    const annotation = isAnnotationId(req.params.id)
      ? await VerseAnnotation.findOne({ _id: req.params.id, user: req.user._id })
      : null;
    if (!annotation) return res.status(404).json({ message: 'Anotação não encontrada.' });
    res.json({ annotation: annotationToJson(annotation) });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// PATCH /api/bible/annotations/:id — { color?, note?, translation?,
// text? }; limpar cor e nota remove a anotação (removed: true).
router.patch('/annotations/:id', auth, async (req, res) => {
  const { fields, error } = parseAnnotationFields(req.body);
  if (error) return res.status(400).json({ message: error });
  if (!Object.keys(fields).length) {
    return res.status(400).json({ message: 'Nada para atualizar.' });
  }
  try {
    const annotation = isAnnotationId(req.params.id)
      ? await VerseAnnotation.findOne({ _id: req.params.id, user: req.user._id })
      : null;
    if (!annotation) return res.status(404).json({ message: 'Anotação não encontrada.' });
    const result = await saveAnnotation(annotation, fields, false);
    if (result.removed) return res.json({ success: true, annotation: null, removed: true });
    res.json({ success: true, annotation: annotationToJson(result.annotation) });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: getErrorMessage(err, 'Anotação inválida.') });
    }
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// DELETE /api/bible/annotations/:id — idempotente (como desfavoritar):
// repetir ou apagar id de outra conta devolve removed: false, sem
// tocar em dado alheio e sem confirmar que o id existe.
router.delete('/annotations/:id', auth, async (req, res) => {
  try {
    let removed = false;
    if (isAnnotationId(req.params.id)) {
      const result = await VerseAnnotation.deleteOne({
        _id: req.params.id, user: req.user._id
      });
      removed = result.deletedCount > 0;
    }
    res.json({ success: true, removed });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

function preferencesToJson(preference) {
  return {
    fontSize: preference.fontSize,
    lineHeight: preference.lineHeight,
    fontFamily: preference.fontFamily,
    theme: preference.theme,
    updatedAt: preference.updatedAt || null
  };
}

// GET /api/bible/reading-preferences — sem nada salvo, devolve os
// padrões com isDefault: true (sem gravar documento só pela leitura).
router.get('/reading-preferences', auth, async (req, res) => {
  try {
    const preference = await ReadingPreference.findOne({ user: req.user._id });
    if (!preference) {
      return res.json({
        preferences: { ...ReadingPreference.READING_DEFAULTS, updatedAt: null },
        isDefault: true
      });
    }
    res.json({ preferences: preferencesToJson(preference), isDefault: false });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// PUT/PATCH /api/bible/reading-preferences — atualização parcial com
// upsert: { fontSize? 12–32, lineHeight? 1.2–2.4,
// fontFamily? 'serif'|'sans', theme? 'light'|'dark'|'sepia'|'system' }.
async function updateReadingPreferences(req, res) {
  const body = req.body || {};
  const fields = {};
  const has = key => Object.prototype.hasOwnProperty.call(body, key);

  if (has('fontSize')) {
    const fontSize = Number(body.fontSize);
    if (!Number.isInteger(fontSize) || fontSize < 12 || fontSize > 32) {
      return res.status(400).json({ message: 'fontSize deve ser um inteiro entre 12 e 32.' });
    }
    fields.fontSize = fontSize;
  }
  if (has('lineHeight')) {
    const lineHeight = Number(body.lineHeight);
    if (!Number.isFinite(lineHeight) || lineHeight < 1.2 || lineHeight > 2.4) {
      return res.status(400).json({ message: 'lineHeight deve estar entre 1.2 e 2.4.' });
    }
    fields.lineHeight = Math.round(lineHeight * 100) / 100;
  }
  if (has('fontFamily')) {
    if (!['serif', 'sans'].includes(body.fontFamily)) {
      return res.status(400).json({ message: "fontFamily deve ser 'serif' ou 'sans'." });
    }
    fields.fontFamily = body.fontFamily;
  }
  if (has('theme')) {
    if (!['light', 'dark', 'sepia', 'system'].includes(body.theme)) {
      return res.status(400).json({
        message: "theme deve ser 'light', 'dark', 'sepia' ou 'system'."
      });
    }
    fields.theme = body.theme;
  }
  if (!Object.keys(fields).length) {
    return res.status(400).json({ message: 'Nada para atualizar.' });
  }

  try {
    const preference = await ReadingPreference.findOneAndUpdate(
      { user: req.user._id },
      { $set: fields },
      { upsert: true, new: true, runValidators: true }
    );
    res.json({ success: true, preferences: preferencesToJson(preference), isDefault: false });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
}

router.put('/reading-preferences', auth, updateReadingPreferences);
router.patch('/reading-preferences', auth, updateReadingPreferences);

// GET /api/bible/cross-references/:book/:chapter/:verse — passagens
// relacionadas (OpenBible.info CC BY 4.0) com texto ARC 1911 rotulado,
// para abrir dentro do app. Antes de /:book/:chapter para não colidir.
router.get('/cross-references/:book/:chapter/:verse', auth, async (req, res) => {
  try {
    const data = await getCrossReferences(
      normalizeBookSlug(req.params.book), req.params.chapter, req.params.verse
    );
    if (!data) return res.status(400).json({ message: 'Versículo inválido.' });
    res.json(data);
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// GET /api/bible/structure/:book/:chapter — estrutura editorial da
// leitura visual (títulos de seção, referências paralelas e palavras
// de Jesus) do USFM da ONBV no eBible.org (CC BY-SA 4.0). Só a
// estrutura; o texto do capítulo continua vindo da rota de leitura.
// Antes de /:book/:chapter para não colidir.
router.get('/structure/:book/:chapter', auth, async (req, res) => {
  try {
    const data = await getReadingStructure(
      normalizeBookSlug(req.params.book), req.params.chapter
    );
    if (!data) return res.status(400).json({ message: 'Livro ou capítulo inválido' });
    res.json(data);
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

router.get('/books', auth, async (req, res) => {
  try {
    const completed = await BibleReading.find({ user: req.user._id }).select('book chapter -_id');
    res.json(books.map(book => ({
      ...book,
      completedChapters: completed.filter(item => item.book === book.id).length
    })));
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

router.get('/translations', auth, async (req, res) => {
  try {
    // Tentar com código ISO pt-BR (maiúsculo) primeiro
    const response = await fetch('https://api.midvash.com/v1/versions?language=pt-BR', { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('Versões indisponíveis');
    const { data } = await response.json();
    
    // Se retornar vazio, tentar sem filtro de language
    if (!data || data.length === 0) {
      const fallbackResponse = await fetch('https://api.midvash.com/v1/versions', { signal: AbortSignal.timeout(8000) });
      if (fallbackResponse.ok) {
        const { data: allVersions } = await fallbackResponse.json();
        const filtered = allVersions.filter(v => v.language && v.language.toLowerCase().includes('pt'));
        return res.json(licensedTranslations(filtered.map(version => ({
          id: version.slug,
          name: version.name,
          language: version.language
        }))));
      }
    }
    
    res.json(licensedTranslations(data.map(version => ({
      id: version.slug,
      name: version.name,
      language: version.language
    }))));
  } catch {
    res.json(fallbackTranslations);
  }
});

// GET /api/bible/:translation/:book — Livro inteiro numa requisição.
// O download offline antigo fazia 1 request por capítulo (1.189 no total);
// com esta rota são 66 requests (1 por livro), com capítulos em paralelo.
router.get('/:translation/:book', auth, async (req, res, next) => {
  // /genesis/1 é capítulo, não livro: deixa a rota de capítulo tratar.
  if (/^\d+$/.test(req.params.book)) return next();
  const book = books.find(item => item.id === normalizeBookSlug(req.params.book));
  const translation = String(req.params.translation || 'onbv').toLowerCase();
  if (!book) {
    return res.status(400).json({ message: 'Livro inválido' });
  }
  const guard = translationGuard(translation, book);
  if (guard) return res.status(guard.status).json(guard.body);
  try {
    const chapterNumbers = Array.from({ length: book.chapters }, (_, i) => i + 1);
    // Retry por capítulo + faltantes explícitos: capítulo que falha não
    // some em silêncio (era isso que fazia o download nunca fechar).
    const { chapters, missingChapters } = await collectBookChapters(
      ch => fetchChapterFromSource(translation, book, ch),
      chapterNumbers
    );
    if (!chapters.length) {
      return res.status(502).json({ message: 'Não foi possível carregar este livro agora', missingChapters });
    }
    const served = chapters[0].servedTranslation || translation;
    res.json({
      book: book.name,
      bookId: book.id,
      chapters,
      totalChapters: book.chapters,
      chaptersLoaded: chapters.length,
      missingChapters,
      translation,
      servedTranslation: served,
      translationName: servedTranslationName(served),
      attribution: getTranslation(served)?.attribution || '',
      license: getTranslation(served)?.license || '',
      coverage: getTranslation(served)?.coverage || 'full',
      source: translation === 'arc1911' ? 'bible-api.com' : 'Midvash'
    });
  } catch (err) {
    res.status(502).json({ message: 'Não foi possível carregar este livro agora' });
  }
});

router.get('/:book/:chapter', auth, async (req, res) => {
  const book = books.find(item => item.id === normalizeBookSlug(req.params.book));
  const chapter = Number(req.params.chapter);

  if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) {
    return res.status(400).json({ message: 'Livro ou capítulo inválido' });
  }

  try {
    const translation = String(req.query.translation || 'onbv').toLowerCase();
    const guard = translationGuard(translation, book);
    if (guard) return res.status(guard.status).json(guard.body);
    const fetched = await fetchChapterFromSource(translation, book, chapter);
    const servedTranslation = fetched.servedTranslation;
    const reading = await BibleReading.exists({ user: req.user._id, book: book.id, chapter });

    // Update book progress
    const user = await User.findById(req.user._id);
    if (user) {
      const progressIndex = user.bookProgress.findIndex(p => p.bookSlug === book.id);
      if (progressIndex > -1) {
        user.bookProgress[progressIndex].chapter = chapter;
        user.bookProgress[progressIndex].lastRead = new Date();
      } else {
        user.bookProgress.push({ bookSlug: book.id, chapter, lastRead: new Date() });
      }
      await user.save();
    }

    res.json({
      book: book.name,
      bookId: book.id,
      chapter,
      reference: `${book.name} ${chapter}`,
      verses: fetched.verses,
      translation,
      servedTranslation,
      translationName: servedTranslationName(servedTranslation),
      attribution: getTranslation(servedTranslation)?.attribution || '',
      license: getTranslation(servedTranslation)?.license || '',
      coverage: getTranslation(servedTranslation)?.coverage || 'full',
      source: translation === 'arc1911' ? 'bible-api.com' : 'Midvash',
      completed: Boolean(reading),
      xpReward: 10
    });
  } catch (err) {
    res.status(502).json({ message: 'Não foi possível carregar este capítulo agora' });
  }
});

router.post('/:book/:chapter/reading-time', auth, async (req, res) => {
  const book = books.find(item => item.id === req.params.book);
  const chapter = Number(req.params.chapter);

  if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) {
    return res.status(400).json({ message: 'Livro ou capítulo inválido' });
  }

  try {
    const seconds = await recordReadingTime(req.user._id, book.id, chapter, req.body?.seconds);
    if (seconds === null) {
      return res.status(400).json({ message: 'Informe seconds entre 1 e 3600.' });
    }
    res.json({ success: true, secondsRecorded: seconds });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

router.post('/:book/:chapter/complete', auth, async (req, res) => {
  const book = books.find(item => item.id === req.params.book);
  const chapter = Number(req.params.chapter);

  if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) {
    return res.status(400).json({ message: 'Livro ou capítulo inválido' });
  }

  try {
    const existing = await BibleReading.findOne({ user: req.user._id, book: book.id, chapter });
    const user = await User.findById(req.user._id);

    if (!existing) {
      await BibleReading.create({ user: user._id, book: book.id, chapter });
      await addXp(user, 10, 'bible');
      user.applyDailyStreak();
      await user.save();
    }

    // Tempo lido nesta visualização do capítulo, se o front mediu.
    // Registra mesmo quando o capítulo já estava concluído (releitura
    // também é tempo de leitura); segundos inválidos são só ignorados.
    const secondsRecorded = await recordReadingTime(
      req.user._id, book.id, chapter, req.body?.readingSeconds
    );

    res.json({ success: true, xpEarned: existing ? 0 : 10, newXp: user.xp, newStreak: user.streak, secondsRecorded });
  } catch (err) {
    if (err.code === 11000) {
      const user = await User.findById(req.user._id);
      return res.json({ success: true, xpEarned: 0, newXp: user.xp, newStreak: user.streak });
    }
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

module.exports = router;