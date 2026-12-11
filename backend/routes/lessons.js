const express = require('express');
const mongoose = require('mongoose');
const { getErrorMessage } = require('../utils/http');
const router = express.Router();
const { auth } = require('../middleware/auth');
const { checkDailyLimit, authRateLimiter } = require('../middleware/rateLimit');
const { getSaoPauloDateKey, daysSinceEpoch } = require('../utils/dateKey');
const { addXp } = require('../utils/xp');
const Lesson = require('../models/Lesson');
const Progress = require('../models/Progress');
const User = require('../models/User');

// GET /api/lessons — Listar lições por categoria
router.get('/', auth, async (req, res) => {
  try {
    const { category, unit } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (unit) filter.unit = unit;

    const lessons = await Lesson.find(filter).sort({ unit: 1, order: 1 });
    res.json(lessons);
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
    res.json({
      ...lesson.toObject(),
      date: todayKey,
      dateKey: todayKey,
      isReview: !nextLesson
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
    res.json(lesson);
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

    const userId = req.user._id.toString();
    const lessonId = lesson._id.toString();
    const alreadyInLesson = lesson.completedBy.some(id => id?.toString() === userId);
    const alreadyInUser = user.lessonsCompleted.some(id => id?.toString() === lessonId);
    // Idempotência dos dois lados: se qualquer registro diz que a lição
    // foi concluída, não concede XP de novo; apenas repara o lado que
    // ficou faltando numa gravação parcial antiga.
    const alreadyCompleted = alreadyInLesson || alreadyInUser;

    if (!alreadyInLesson) lesson.completedBy.push(req.user._id);
    if (!alreadyInUser) user.lessonsCompleted.push(lesson._id);

    if (!alreadyCompleted) {
      // Contador diário no mesmo documento que será salvo. O middleware
      // expõe req.incrementLesson, mas ele muta outro documento User.
      user.incrementDailyLessons();

      // XP + nível (addXp recalcula o nível em todo ganho de XP) + streak.
      await addXp(user, lesson.xpReward, 'lesson');
      user.applyDailyStreak();
    }

    await lesson.save();
    await user.save();

    // Progresso por categoria também é reparado numa repetição, para as
    // métricas não ficarem em 0 depois de uma gravação parcial.
    const totalInCategory = await Lesson.countDocuments({ category: lesson.category });
    let progress = await Progress.findOne({ user: user._id, category: lesson.category });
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
    progress.lastAccessed = new Date();
    await progress.save();

    res.json({
      success: true,
      alreadyCompleted,
      lessonId,
      xpEarned: alreadyCompleted ? 0 : lesson.xpReward,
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
