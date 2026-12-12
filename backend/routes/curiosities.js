const express = require('express');
const { getErrorMessage } = require('../utils/http');
const router = express.Router();
const { auth } = require('../middleware/auth');
const { authRateLimiter } = require('../middleware/rateLimit');
const User = require('../models/User');
const CuriosityCompletion = require('../models/CuriosityCompletion');
const { addXp } = require('../utils/xp');
const { CURIOSITY_XP, curiosities, findCuriosity } = require('../data/curiosities');
const { fetchArc1911Passage, BIBLE_API_TRANSLATION_NAME } = require('../utils/bibleApi');

// Curiosidades com fonte e aprofundamento dentro do app (catálogo em
// backend/data/curiosities.js). Antes: documentos soltos no banco + mock
// no frontend, sem fonte verificável e XP por endpoint inexistente.

function toListItem(item, completed) {
  return {
    id: item.id,
    title: item.title,
    category: item.category,
    summary: item.summary,
    xpReward: CURIOSITY_XP,
    completed: Boolean(completed),
    completedAt: completed ? completed.completedAt : null
  };
}

// GET /api/curiosities?category= — catálogo com progresso do usuário.
router.get('/', auth, async (req, res) => {
  try {
    const category = String(req.query.category || '').trim();
    const items = category
      ? curiosities.filter((item) => item.category === category)
      : curiosities;
    const completions = await CuriosityCompletion.find({ user: req.user._id })
      .select('curiosityId completedAt');
    const byId = new Map(completions.map((c) => [c.curiosityId, c]));
    res.json(items.map((item) => toListItem(item, byId.get(item.id) || null)));
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// GET /api/curiosities/:id — aprofundamento: texto, passagem ARC 1911
// (fallback honesto), fonte citada, palavra ligada e quiz.
router.get('/:id', auth, async (req, res) => {
  try {
    const item = findCuriosity(req.params.id);
    if (!item) return res.status(404).json({ message: 'Curiosidade não encontrada' });
    const completed = await CuriosityCompletion.findOne({ user: req.user._id, curiosityId: item.id });
    let passage = { status: 'unavailable', reference: item.passage.reference, verses: [], translationName: null };
    try {
      const verses = await fetchArc1911Passage(item.passage.query);
      passage = { status: 'ok', reference: item.passage.reference, verses, translationName: BIBLE_API_TRANSLATION_NAME };
    } catch (err) {
      console.warn('⚠️ Curiosidade: bible-api.com falhou:', err.message);
    }
    res.json({
      ...toListItem(item, completed),
      body: item.body,
      source: item.source,
      wordStudyId: item.wordStudyId,
      passage,
      quiz: { question: item.quiz.question, options: item.quiz.options }
    });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// POST /api/curiosities/:id/complete { answerIndex } — +10 XP uma vez.
router.post('/:id/complete', auth, authRateLimiter, async (req, res) => {
  try {
    const item = findCuriosity(req.params.id);
    if (!item) return res.status(404).json({ message: 'Curiosidade não encontrada' });
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'Usuário não encontrado' });

    const existing = await CuriosityCompletion.findOne({ user: user._id, curiosityId: item.id });
    if (existing) {
      return res.json({ success: true, alreadyCompleted: true, xpEarned: 0, newXp: user.xp, newLevel: user.level, newStreak: user.streak });
    }
    const answerIndex = Number(req.body?.answerIndex);
    if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= item.quiz.options.length) {
      return res.status(400).json({ message: 'Escolha uma resposta do quiz para concluir.' });
    }
    if (answerIndex !== item.quiz.correctIndex) {
      return res.status(400).json({ message: 'Resposta incorreta. Releia o aprofundamento e tente de novo.', correct: false });
    }
    try {
      await CuriosityCompletion.create({ user: user._id, curiosityId: item.id, xpEarned: CURIOSITY_XP });
    } catch (err) {
      if (err.code === 11000) {
        return res.json({ success: true, alreadyCompleted: true, xpEarned: 0, newXp: user.xp, newLevel: user.level, newStreak: user.streak });
      }
      throw err;
    }
    await addXp(user, CURIOSITY_XP, 'curiosity', { refType: 'curiosity', refId: item.id });
    user.applyDailyStreak();
    await user.save();
    res.json({ success: true, alreadyCompleted: false, correct: true, xpEarned: CURIOSITY_XP, newXp: user.xp, newLevel: user.level, newStreak: user.streak });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

module.exports = router;
