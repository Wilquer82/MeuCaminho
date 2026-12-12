const express = require('express');
const { getErrorMessage } = require('../utils/http');
const router = express.Router();
const { auth } = require('../middleware/auth');
const BibleReading = require('../models/BibleReading');
const ReadingSession = require('../models/ReadingSession');
const VerseFavorite = require('../models/VerseFavorite');
const BibleHistory = require('../models/BibleHistory');
const User = require('../models/User');
const { normalizeBookSlug } = require('../utils/slug');
const { addXp } = require('../utils/xp');
const { getCrossReferences } = require('../utils/crossReferences');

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
const SERVED_TRANSLATION_NAMES = {
  onbv: 'ONBV — Open Nova Bíblia Viva',
  nvi: 'NVI — Nova Versão Internacional'
};

function resolveServedTranslation(requested, payload) {
  const notice = payload?.versionNotice || payload?.meta?.versionNotice || '';
  const match = String(notice).match(/Served\s+"([^"]+)"/i);
  if (match) return match[1].toLowerCase();
  // Sem aviso explícito, NVI é sabidamente substituída por ONBV na Midvash.
  if (String(requested).toLowerCase() === 'nvi') return 'onbv';
  return String(requested).toLowerCase();
}

function servedTranslationName(served) {
  return SERVED_TRANSLATION_NAMES[served] || served.toUpperCase();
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

async function fetchChapterFromMidvash(translation, apiBookId, chapter) {
  const response = await fetchWithTimeout(
    `https://api.midvash.com/v1/${translation}/${apiBookId}/${chapter}`
  );
  if (!response.ok) throw new Error('Fonte bíblica indisponível');
  const payload = await response.json();
  const { data } = payload;
  return {
    chapter,
    verses: (data.verses || []).map((text, index) => ({
      verse: Number(data.verse || 1) + index,
      text
    })),
    servedTranslation: resolveServedTranslation(translation, payload)
  };
}


const fallbackTranslations = [
  { id: 'onbv', name: 'Open Nova Bíblia Viva', language: 'pt-BR' },
  { id: 'ra', name: 'Almeida Revista e Atualizada', language: 'pt-BR' },
  { id: 'acf', name: 'Almeida Corrigida Fiel', language: 'pt-BR' },
  { id: 'ara', name: 'Almeida Revista e Atualizada (ARA)', language: 'pt-BR' },
  { id: 'tb', name: 'Tradução Brasileira', language: 'pt-BR' },
  { id: 'tbsi', name: 'Tradução Brasileira (TBSI)', language: 'pt-BR' },
  { id: 'bb', name: 'Bíblia do Brasil', language: 'pt-BR' },
  { id: 'blh', name: 'Bíblia Livre de Herança', language: 'pt-BR' },
  { id: 'nvt', name: 'Nova Versão Transformadora', language: 'pt-BR' },
  { id: 'rvr', name: 'Reina-Valera Revisada', language: 'pt-BR' },
  { id: 'rv1960', name: 'Reina-Valera 1960', language: 'pt-BR' },
  { id: 'vdl', name: 'Versão de Dom Lucas', language: 'pt-BR' },
  { id: 'tr', name: 'Tradução de João Ferreira de Almeida', language: 'pt-BR' },
  { id: 'pt', name: 'Português Tradicional', language: 'pt-BR' },
  { id: 'jfa', name: 'João Ferreira de Almeida', language: 'pt-BR' },
  { id: 'bpt', name: 'Bíblia Popular Traduzida', language: 'pt-BR' },
  { id: 'bv', name: 'Bíblia Viva', language: 'pt-BR' },
  { id: 'sbt', name: 'Sociedade Bíblica do Brasil', language: 'pt-BR' },
  { id: 'capa', name: 'Capa da Bíblia', language: 'pt-BR' },
  { id: 'gospel', name: 'Gospel Edition', language: 'pt-BR' },
  { id: 'kjv', name: 'King James Version', language: 'en' }
];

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
    const response = await fetch('https://api.midvash.com/v1/versions?language=pt-BR');
    if (!response.ok) throw new Error('Versões indisponíveis');
    const { data } = await response.json();
    
    // Se retornar vazio, tentar sem filtro de language
    if (!data || data.length === 0) {
      const fallbackResponse = await fetch('https://api.midvash.com/v1/versions');
      if (fallbackResponse.ok) {
        const { data: allVersions } = await fallbackResponse.json();
        const filtered = allVersions.filter(v => v.language && v.language.toLowerCase().includes('pt'));
        return res.json(filtered.map(version => ({
          id: version.slug,
          name: version.name,
          language: version.language
        })));
      }
    }
    
    res.json(data.map(version => ({
      id: version.slug,
      name: version.name,
      language: version.language
    })));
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
  const translation = String(req.params.translation || 'nvi').toLowerCase();
  if (!book) {
    return res.status(400).json({ message: 'Livro inválido' });
  }
  try {
    const apiBookId = book.apiId || book.id;
    const chapterNumbers = Array.from({ length: book.chapters }, (_, i) => i + 1);
    const chapters = [];
    const CONCURRENCY = 5;
    for (let i = 0; i < chapterNumbers.length; i += CONCURRENCY) {
      const batch = chapterNumbers.slice(i, i + CONCURRENCY);
      const results = await Promise.allSettled(
        batch.map(ch => fetchChapterFromMidvash(translation, apiBookId, ch))
      );
      for (const result of results) {
        if (result.status === 'fulfilled' && result.value.verses.length) {
          chapters.push(result.value);
        }
      }
    }
    if (!chapters.length) {
      return res.status(502).json({ message: 'Não foi possível carregar este livro agora' });
    }
    const served = chapters[0].servedTranslation || translation;
    res.json({
      book: book.name,
      bookId: book.id,
      chapters: chapters.sort((a, b) => a.chapter - b.chapter),
      totalChapters: book.chapters,
      chaptersLoaded: chapters.length,
      translation,
      servedTranslation: served,
      translationName: servedTranslationName(served),
      source: 'Midvash'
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
    const translation = req.query.translation || 'nvi';
    const apiBookId = book.apiId || book.id;
    const response = await fetchWithTimeout(`https://api.midvash.com/v1/${translation}/${apiBookId}/${chapter}`);
    if (!response.ok) throw new Error('Fonte bíblica indisponível');
    const payload = await response.json();
    const { data } = payload;
    const servedTranslation = resolveServedTranslation(translation, payload);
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
      verses: data.verses.map((text, index) => ({ verse: data.verse + index, text })),
      translation,
      servedTranslation,
      translationName: servedTranslationName(servedTranslation),
      source: 'Midvash',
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