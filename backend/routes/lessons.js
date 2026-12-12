const express = require('express');
const mongoose = require('mongoose');
const { getErrorMessage } = require('../utils/http');
const router = express.Router();
const { auth } = require('../middleware/auth');
const { checkDailyLimit, authRateLimiter } = require('../middleware/rateLimit');
const { getSaoPauloDateKey, getSaoPauloDayRange, daysSinceEpoch } = require('../utils/dateKey');
const { evaluateLessonCompletion, isCompletedToday } = require('../utils/lessonState');
const { normalizeLessonTips } = require('../utils/lessonTip');
const { fetchLessonPassage } = require('../utils/lessonPassage');
const { addXp } = require('../utils/xp');
const Lesson = require('../models/Lesson');
const Progress = require('../models/Progress');
const User = require('../models/User');
const XpEvent = require('../models/XpEvent');

// Evidências de XP da lição: evento com referência (prova de pagamento)
// e total de eventos de lição (para detectar XP faltante em reparo).
async function lessonXpEvidence(userId, lessonId) {
  const { start, end } = getSaoPauloDayRange();
  const [refEvent, lessonXpEventCount] = await Promise.all([
    XpEvent.findOne({ user: userId, refType: 'lesson', refId: lessonId }).select('createdAt'),
    XpEvent.countDocuments({ user: userId, source: 'lesson' })
  ]);
  return {
    xpRefExists: Boolean(refEvent),
    xpRefToday: Boolean(refEvent && refEvent.createdAt >= start && refEvent.createdAt < end),
    lessonXpEventCount
  };
}

// GET /api/lessons — Listar lições por categoria
router.get('/', auth, async (req, res) => {
  try {
    const { category, unit } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (unit) filter.unit = unit;

    const lessons = await Lesson.find(filter).sort({ unit: 1, order: 1 });
    res.json(lessons.map(lesson => normalizeLessonTips(lesson.toObject())));
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// GET /api/lessons/today — Lição do dia (aplica limite diário)
// Progressão (estilo Duolingo): a primeira lição ainda não concluída da
// categoria ativa, em ordem de trilha (unit/order). Se todas foram
// concluídas, volta ao rodízio determinístico por data (SP).
// A resposta inclui `date`/`dateKey` no fuso de Brasília — o frontend
// antigo exigia `data.date` e o backend nunca o devolvia, então a lição
// de hoje ficava para sempre em "Carregando...".
router.get('/today', auth, checkDailyLimit, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const category = user.activeCategory || 'poeticos';
    const lessons = await Lesson.find({
      category,
      isFree: true
    }).sort({ unit: 1, order: 1 });

    if (!lessons.length) {
      return res.status(404).json({ message: 'Nenhuma lição disponível' });
    }

    const completedIds = new Set((user.lessonsCompleted || []).map(id => id.toString()));
    const nextLesson = lessons.find(lesson => !completedIds.has(lesson._id.toString()));
    const lesson = nextLesson
      || lessons[Math.abs(daysSinceEpoch()) % lessons.length];

    const todayKey = getSaoPauloDateKey();
    const [progress, evidence] = await Promise.all([
      Progress.findOne({ user: user._id, category: lesson.category }),
      lessonXpEvidence(user._id, lesson._id)
    ]);
    const state = evaluateLessonCompletion({ user, lesson, progress, ...evidence });
    const completedToday = isCompletedToday({
      user,
      completed: state.completed,
      xpRefToday: evidence.xpRefToday,
      progress
    });
    res.json({
      ...normalizeLessonTips(lesson.toObject()),
      date: todayKey,
      dateKey: todayKey,
      isReview: !nextLesson,
      completed: state.completed,
      completedToday,
      // Concluída mas com XP faltante de gravação parcial: a Home deve
      // oferecer a conclusão/reparo em vez de esconder o botão.
      repairAvailable: state.repairAvailable
    });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// GET /api/lessons/:id/study — estudo da lição ANTES de concluir:
// título/referência/dica + texto da passagem da fonte licenciada
// (ARC 1911 via bible-api.com, ONBV via Midvash como fallback).
// Tocar no cartão abre este estudo; concluir continua sendo o POST
// /:id/complete, com a mesma idempotência/reparo de XP.
router.get('/:id/study', auth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Lição inválida. Atualize a tela e tente de novo.' });
    }
    const [lesson, user] = await Promise.all([
      Lesson.findById(req.params.id),
      User.findById(req.user._id)
    ]);
    if (!lesson) {
      return res.status(404).json({ message: 'Lição não encontrada' });
    }
    if (!user) {
      return res.status(404).json({ message: 'Usuário não encontrado' });
    }
    const [progress, evidence, passage] = await Promise.all([
      Progress.findOne({ user: user._id, category: lesson.category }),
      lessonXpEvidence(user._id, lesson._id),
      fetchLessonPassage(lesson.reference)
    ]);
    const state = evaluateLessonCompletion({ user, lesson, progress, ...evidence });
    const completedToday = isCompletedToday({
      user,
      completed: state.completed,
      xpRefToday: evidence.xpRefToday,
      progress
    });
    res.json({
      ...normalizeLessonTips(lesson.toObject()),
      completed: state.completed,
      completedToday,
      repairAvailable: state.repairAvailable,
      passage
    });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// GET /api/lessons/:id — Detalhes de uma lição
router.get('/:id', auth, async (req, res) => {
  try {
    const lesson = await Lesson.findById(req.params.id);
    if (!lesson) {
      return res.status(404).json({ message: 'Lição não encontrada' });
    }
    res.json(normalizeLessonTips(lesson.toObject()));
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// POST /api/lessons/:id/complete — Completar lição
router.post('/:id/complete', auth, authRateLimiter, checkDailyLimit, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Lição inválida. Atualize a tela e tente de novo.' });
    }

    const lesson = await Lesson.findById(req.params.id);
    const user = await User.findById(req.user._id);

    if (!lesson) {
      return res.status(404).json({ message: 'Lição não encontrada' });
    }
    if (!user) {
      return res.status(404).json({ message: 'Usuário não encontrado' });
    }

    // Documentos antigos podem ter os arrays ausentes/nulos. Normalizar
    // evita um 500 silencioso no clique da lição do dia.
    if (!Array.isArray(lesson.completedBy)) lesson.completedBy = [];
    if (!Array.isArray(user.lessonsCompleted)) user.lessonsCompleted = [];

    const lessonId = lesson._id.toString();

    // Progresso ANTES de tocar: lastAccessed recente é evidência do
    // reparo do PR #9 (dois lados completos, XP não creditado).
    let progress = await Progress.findOne({ user: user._id, category: lesson.category });
    const evidence = await lessonXpEvidence(user._id, lesson._id);
    const state = evaluateLessonCompletion({ user, lesson, progress, ...evidence });
    const alreadyCompleted = state.completed;
    const completedTodayBefore = isCompletedToday({
      user, completed: state.completed, xpRefToday: evidence.xpRefToday, progress
    });

    if (!state.alreadyInLesson) lesson.completedBy.push(req.user._id);
    if (!state.alreadyInUser) user.lessonsCompleted.push(lesson._id);

    let xpEarned = 0;
    if (state.shouldGrantXp) {
      // Conclusão normal ou reparo de gravação parcial: contador
      // diário, XP com referência (idempotência) e streak.
      user.incrementDailyLessons();
      await addXp(user, lesson.xpReward, 'lesson', { refType: 'lesson', refId: lesson._id });
      user.applyDailyStreak();
      xpEarned = lesson.xpReward;
    }

    await lesson.save();
    await user.save();

    // Progresso por categoria também é reparado numa repetição, para as
    // métricas não ficarem em 0 depois de uma gravação parcial.
    const totalInCategory = await Lesson.countDocuments({ category: lesson.category });
    if (!progress) {
      progress = new Progress({ user: user._id, category: lesson.category, completedLessons: [] });
    }
    if (!Array.isArray(progress.completedLessons)) progress.completedLessons = [];
    if (!progress.completedLessons.some(id => id?.toString() === lessonId)) {
      progress.completedLessons.push(lesson._id);
    }
    progress.percentage = totalInCategory
      ? Math.round((progress.completedLessons.length / totalInCategory) * 100)
      : 0;
    // Só toca lastAccessed quando houve concessão/reparo: tocar numa
    // repetição legada criaria evidência falsa de reparo recente e a
    // chamada seguinte creditaria XP retroativo indevido.
    if (xpEarned > 0 || state.partial) progress.lastAccessed = new Date();
    await progress.save();

    res.json({
      success: true,
      alreadyCompleted,
      repaired: state.repaired,
      completedToday: xpEarned > 0 || completedTodayBefore,
      lessonId,
      xpEarned,
      newXp: user.xp,
      newLevel: user.level,
      newStreak: user.streak,
      bestStreak: user.bestStreak,
      dailyLessonsCompleted: user.dailyLessonsCompleted
    });

  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

module.exports = router;
