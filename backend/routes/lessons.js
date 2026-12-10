const express = require('express');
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
    const lesson = await Lesson.findById(req.params.id);
    const user = await User.findById(req.user._id);

    if (!lesson) {
      return res.status(404).json({ message: 'Lição não encontrada' });
    }

    // Verificar se já completou
    const alreadyCompleted = lesson.completedBy.some(
      id => id.toString() === req.user._id.toString()
    );

    if (!alreadyCompleted) {
      lesson.completedBy.push(req.user._id);
      await lesson.save();

      // Registrar no usuário (antes nunca era preenchido) e no contador diário.
      // O middleware expõe req.incrementLesson, mas ele muta outro documento
      // User — por isso o contador é incrementado aqui, no documento salvo.
      if (!user.lessonsCompleted.some(id => id.toString() === lesson._id.toString())) {
        user.lessonsCompleted.push(lesson._id);
      }
      user.incrementDailyLessons();

      // XP + nível (addXp recalcula o nível em todo ganho de XP) + streak.
      await addXp(user, lesson.xpReward, 'lesson');
      user.applyDailyStreak();
      await user.save();

      // Progresso por categoria (antes ficava em 0 para sempre).
      const totalInCategory = await Lesson.countDocuments({ category: lesson.category });
      let progress = await Progress.findOne({ user: user._id, category: lesson.category });
      if (!progress) {
        progress = new Progress({ user: user._id, category: lesson.category, completedLessons: [] });
      }
      if (!progress.completedLessons.some(id => id.toString() === lesson._id.toString())) {
        progress.completedLessons.push(lesson._id);
      }
      progress.percentage = totalInCategory
        ? Math.round((progress.completedLessons.length / totalInCategory) * 100)
        : 0;
      progress.lastAccessed = new Date();
      await progress.save();
    }

    res.json({
      success: true,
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
