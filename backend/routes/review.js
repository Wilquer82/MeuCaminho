const express = require('express');
const { getErrorMessage } = require('../utils/http');
const router = express.Router();
const { auth } = require('../middleware/auth');
const { authRateLimiter } = require('../middleware/rateLimit');
const User = require('../models/User');
const ReviewCompletion = require('../models/ReviewCompletion');
const { addXp } = require('../utils/xp');
const { REVIEW_XP, reviewStudies, findStudy } = require('../data/reviewStudies');

// VERIFICADO ao vivo em 10/12/2026:
// - bible-api.com responde sem chave. `?translation=almeida` foi REMOVIDA
//   em nov/2026 (404) — o mantenedor não conseguiu confirmar que era domínio
//   público. A Almeida disponível é `arc1911` (Almeida Revista e Corrigida,
//   Lisboa 1911, "Public Domain"): GET /john+3:16?translation=arc1911
//   devolve "Porque Deus amou o mundo de tal maneira...".
//   Ortografia de 1911 (ex.: "aquelle") — é o texto original, não erro.
// - Fallback: Midvash (já usada pelo app) — serve ONBV quando pedem NVI.
//   O rótulo da tradução exibida é sempre o da tradução servida.
const BIBLE_API_TRANSLATION = 'arc1911';
const BIBLE_API_TRANSLATION_NAME = 'Almeida Revista e Corrigida (Lisboa, 1911) — domínio público';
const MIDVASH_TRANSLATION_NAME = 'ONBV — Open Nova Bíblia Viva';

// Livros usados pelos estudos: id Midvash (salmos tem apiId próprio).
const MIDVASH_BOOK_IDS = {
  genesis: 'genesis',
  psalms: 'salmos',
  john: 'john',
  romans: 'romans',
  isaiah: 'isaiah',
  matthew: 'matthew',
  philippians: 'philippians',
  hebrews: 'hebrews'
};

function fetchWithTimeout(url, ms = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

async function fetchPassageFromBibleApi(study) {
  const url = `https://bible-api.com/${encodeURIComponent(study.passage.bibleApiQuery)}?translation=${BIBLE_API_TRANSLATION}`;
  const response = await fetchWithTimeout(url);
  if (!response.ok) throw new Error('bible-api.com indisponível');
  const payload = await response.json();
  const verses = (payload.verses || []).map((v) => ({ verse: v.verse, text: String(v.text || '').trim() }));
  if (!verses.length) throw new Error('bible-api.com sem versos');
  return {
    reference: payload.reference || study.reference,
    verses,
    translation: BIBLE_API_TRANSLATION,
    translationName: BIBLE_API_TRANSLATION_NAME,
    source: 'bible-api.com',
    status: 'ok'
  };
}

async function fetchPassageFromMidvash(study) {
  const { book, chapter, from, to } = study.passage.midvash;
  const apiBookId = MIDVASH_BOOK_IDS[book] || book;
  const response = await fetchWithTimeout(`https://api.midvash.com/v1/nvi/${apiBookId}/${chapter}`);
  if (!response.ok) throw new Error('Midvash indisponível');
  const payload = await response.json();
  const data = payload.data || {};
  const allVerses = data.verses || [];
  const firstVerse = Number(data.verse || 1);
  const verses = allVerses
    .map((text, index) => ({ verse: firstVerse + index, text: String(text || '').trim() }))
    .filter((v) => v.verse >= from && v.verse <= to && v.text);
  if (!verses.length) throw new Error('Midvash sem versos');
  return {
    reference: study.reference,
    verses,
    translation: 'onbv',
    translationName: MIDVASH_TRANSLATION_NAME,
    source: 'Midvash',
    status: 'ok'
  };
}

// Busca o texto da passagem: bible-api.com (ARC 1911) primeiro, Midvash
// (ONBV) como fallback. Se as duas falharem, o estudo volta sem o texto
// (status 'unavailable') — contexto, léxico e reflexão continuam no app.
async function fetchPassage(study) {
  try {
    return await fetchPassageFromBibleApi(study);
  } catch (err) {
    console.warn('⚠️ Review: bible-api.com falhou, tentando Midvash:', err.message);
  }
  try {
    return await fetchPassageFromMidvash(study);
  } catch (err) {
    console.warn('⚠️ Review: Midvash falhou:', err.message);
  }
  return { reference: study.reference, verses: [], translation: null, translationName: null, source: null, status: 'unavailable' };
}

function toListItem(study, completed) {
  return {
    id: study.id,
    title: study.title,
    theme: study.theme,
    reference: study.reference,
    minutes: study.minutes,
    xpReward: study.xpReward,
    summary: study.summary,
    completed: Boolean(completed),
    completedAt: completed ? completed.completedAt : null
  };
}

// GET /api/review/studies — catálogo de estudos com o progresso do usuário.
router.get('/studies', auth, async (req, res) => {
  try {
    const completions = await ReviewCompletion.find({ user: req.user._id }).select('studyId completedAt');
    const byStudy = new Map(completions.map((c) => [c.studyId, c]));
    res.json(reviewStudies.map((study) => toListItem(study, byStudy.get(study.id) || null)));
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// GET /api/review/studies/:id — estudo completo + texto bíblico ao vivo.
router.get('/studies/:id', auth, async (req, res) => {
  try {
    const study = findStudy(req.params.id);
    if (!study) return res.status(404).json({ message: 'Estudo não encontrado' });
    const completed = await ReviewCompletion.findOne({ user: req.user._id, studyId: study.id });
    const passage = await fetchPassage(study);
    res.json({
      ...toListItem(study, completed),
      context: study.context,
      lexicon: study.lexicon,
      reflections: study.reflections,
      passage
    });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// POST /api/review/studies/:id/complete — conclui o estudo com uma reflexão
// escrita pelo usuário (mín. 10 caracteres) e dá XP. Idempotente: concluir
// de novo não dá XP outra vez.
router.post('/studies/:id/complete', auth, authRateLimiter, async (req, res) => {
  try {
    const study = findStudy(req.params.id);
    if (!study) return res.status(404).json({ message: 'Estudo não encontrado' });

    const reflection = String(req.body?.reflection || '').trim();
    if (reflection.length < 10) {
      return res.status(400).json({ message: 'Escreva uma reflexão com pelo menos 10 caracteres para concluir o estudo.' });
    }
    if (reflection.length > 2000) {
      return res.status(400).json({ message: 'A reflexão pode ter no máximo 2000 caracteres.' });
    }

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'Usuário não encontrado' });

    const existing = await ReviewCompletion.findOne({ user: user._id, studyId: study.id });
    if (existing) {
      return res.json({ success: true, alreadyCompleted: true, xpEarned: 0, newXp: user.xp, newLevel: user.level, newStreak: user.streak });
    }

    try {
      await ReviewCompletion.create({ user: user._id, studyId: study.id, reflection, xpEarned: REVIEW_XP });
    } catch (err) {
      if (err.code === 11000) {
        return res.json({ success: true, alreadyCompleted: true, xpEarned: 0, newXp: user.xp, newLevel: user.level, newStreak: user.streak });
      }
      throw err;
    }

    await addXp(user, REVIEW_XP, 'review');
    user.applyDailyStreak();
    await user.save();

    res.json({ success: true, alreadyCompleted: false, xpEarned: REVIEW_XP, newXp: user.xp, newLevel: user.level, newStreak: user.streak });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

module.exports = router;
