const express = require('express');
const { getErrorMessage } = require('../utils/http');
const router = express.Router();
const { auth } = require('../middleware/auth');
const { authRateLimiter } = require('../middleware/rateLimit');
const User = require('../models/User');
const WordStudyCompletion = require('../models/WordStudyCompletion');
const { addXp } = require('../utils/xp');
const { WORD_STUDY_XP, wordStudies, findWordStudy, searchWordStudies } = require('../data/wordStudies');
const { fetchStrongsEntry, fetchExampleVerse, fetchStrongsByCode, searchStrongs } = require('../utils/wordStudySource');

function toListItem(word, completed) {
  return {
    id: word.id,
    strong: word.strong,
    term: word.term,
    transliteration: word.transliteration,
    language: word.language,
    meaning: word.meaning,
    xpReward: WORD_STUDY_XP,
    completed: Boolean(completed),
    completedAt: completed ? completed.completedAt : null
  };
}

// GET /api/word-studies?q= — catálogo (busca por termo, transliteração,
// número de Strong ou significado) com o progresso do usuário.
router.get('/', auth, async (req, res) => {
  try {
    const words = searchWordStudies(req.query.q);
    const completions = await WordStudyCompletion.find({ user: req.user._id }).select('wordId completedAt');
    const byWord = new Map(completions.map((c) => [c.wordId, c]));
    res.json(words.map((word) => toListItem(word, byWord.get(word.id) || null)));
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});


const STRONGS_ATTRIBUTION =
  "Strong's Exhaustive Concordance (James Strong, 1890/1894, domínio público), edição Open Scriptures (CC-BY-SA)";

function catalogIdForStrong(code) {
  const word = wordStudies.find((item) => item.strong === code);
  return word ? word.id : null;
}

// GET /api/word-studies/strong/search?q= — busca livre no Strong's por
// número (H2617/G26) ou transliteração, além do catálogo. Sem XP: a
// pontuação continua só nas palavras do catálogo com quiz.
router.get('/strong/search', auth, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) return res.json({ status: 'ok', results: [], attribution: STRONGS_ATTRIBUTION });
    const results = await searchStrongs(q);
    if (results === null) {
      return res.json({ status: 'unavailable', results: [], attribution: STRONGS_ATTRIBUTION });
    }
    res.json({
      status: 'ok',
      attribution: STRONGS_ATTRIBUTION,
      results: results.map((item) => ({ ...item, catalogId: catalogIdForStrong(item.strong) }))
    });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// GET /api/word-studies/strong/:code — entrada completa de um número Strong.
router.get('/strong/:code', auth, async (req, res) => {
  try {
    const found = await fetchStrongsByCode(req.params.code);
    if (!found) return res.status(400).json({ message: 'Use um número Strong válido, ex.: H2617 ou G26.' });
    res.json({ ...found, catalogId: catalogIdForStrong(found.strong), attribution: STRONGS_ATTRIBUTION });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// GET /api/word-studies/:id — estudo completo dentro do app: nota em
// português, definição clássica de Strong's (Open Scriptures) e versículo
// de exemplo (ARC 1911), com cache no backend e fallback honesto.
router.get('/:id', auth, async (req, res) => {
  try {
    const word = findWordStudy(req.params.id);
    if (!word) return res.status(404).json({ message: 'Palavra não encontrada' });
    const completed = await WordStudyCompletion.findOne({ user: req.user._id, wordId: word.id });
    const [strongs, example] = await Promise.all([fetchStrongsEntry(word), fetchExampleVerse(word)]);
    res.json({
      ...toListItem(word, completed),
      note: word.note,
      related: word.related,
      quiz: { question: word.quiz.question, options: word.quiz.options },
      strongs: {
        status: strongs.status,
        entry: strongs.entry,
        attribution: "Strong's Exhaustive Concordance (James Strong, 1890/1894, domínio público), edição Open Scriptures (CC-BY-SA)"
      },
      example
    });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// POST /api/word-studies/:id/complete { answerIndex } — conclui respondendo
// o quiz da palavra. +15 XP uma única vez por palavra (idempotente).
router.post('/:id/complete', auth, authRateLimiter, async (req, res) => {
  try {
    const word = findWordStudy(req.params.id);
    if (!word) return res.status(404).json({ message: 'Palavra não encontrada' });

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'Usuário não encontrado' });

    const existing = await WordStudyCompletion.findOne({ user: user._id, wordId: word.id });
    if (existing) {
      return res.json({ success: true, alreadyCompleted: true, xpEarned: 0, newXp: user.xp, newLevel: user.level, newStreak: user.streak });
    }

    const answerIndex = Number(req.body?.answerIndex);
    if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= word.quiz.options.length) {
      return res.status(400).json({ message: 'Escolha uma resposta do quiz para concluir.' });
    }
    if (answerIndex !== word.quiz.correctIndex) {
      return res.status(400).json({ message: 'Resposta incorreta. Releia o estudo e tente de novo.', correct: false });
    }

    try {
      await WordStudyCompletion.create({ user: user._id, wordId: word.id, xpEarned: WORD_STUDY_XP });
    } catch (err) {
      if (err.code === 11000) {
        return res.json({ success: true, alreadyCompleted: true, xpEarned: 0, newXp: user.xp, newLevel: user.level, newStreak: user.streak });
      }
      throw err;
    }

    await addXp(user, WORD_STUDY_XP, 'word-study', { refType: 'word-study', refId: word.id });
    user.applyDailyStreak();
    await user.save();

    res.json({ success: true, alreadyCompleted: false, correct: true, xpEarned: WORD_STUDY_XP, newXp: user.xp, newLevel: user.level, newStreak: user.streak });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

module.exports = router;
