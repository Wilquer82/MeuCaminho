const express = require('express');
const mongoose = require('mongoose');
const { getErrorMessage } = require('../utils/http');
const router = express.Router();
const { auth } = require('../middleware/auth');
const Plan = require('../models/Plan');
const Lesson = require('../models/Lesson');
const Progress = require('../models/Progress');
const BibleReading = require('../models/BibleReading');
const { derivePlanProgress } = require('../utils/readingPlans');

async function completedChapterKeys(userId) {
  const readings = await BibleReading.find({ user: userId }).select('book chapter -_id').lean();
  return new Set(readings.map((item) => `${item.book}:${item.chapter}`));
}

// Catálogo real de lições: as leituras de cada plano vêm da categoria
// dele, não do vínculo gravado (planos antigos apontavam para a lição
// de outro plano). Ver utils/readingPlans.js.
async function catalogLessons() {
  return Lesson.find().select('title reference order unit category').lean();
}

async function planView(userId, plan, completed, catalog) {
  const enrollment = await Progress.exists({ user: userId, plan: plan._id });
  return derivePlanProgress(plan, completed, Boolean(enrollment), catalog);
}

// GET /api/plans — progresso derivado dos capítulos concluídos na
// leitura (sem XP novo e sem cronograma inventado).
router.get('/', auth, async (req, res) => {
  try {
    const [plans, completed, catalog] = await Promise.all([
      Plan.find().populate('lessons', 'title reference order unit category').lean(),
      completedChapterKeys(req.user._id),
      catalogLessons()
    ]);
    const views = [];
    for (const plan of plans) views.push(await planView(req.user._id, plan, completed, catalog));
    res.json(views);
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

router.get('/:id', auth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Plano não encontrado' });
    }
    const plan = await Plan.findById(req.params.id)
      .populate('lessons', 'title reference order unit category').lean();
    if (!plan) return res.status(404).json({ message: 'Plano não encontrado' });
    res.json(await planView(req.user._id, plan, await completedChapterKeys(req.user._id), await catalogLessons()));
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// Inscrição validada e idempotente: repetir não duplica, plano
// inexistente não cria progresso órfão.
router.post('/:id/enroll', auth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Plano não encontrado' });
    }
    const plan = await Plan.findById(req.params.id)
      .populate('lessons', 'title reference order unit category').lean();
    if (!plan) return res.status(404).json({ message: 'Plano não encontrado' });
    const existing = await Progress.findOne({ user: req.user._id, plan: plan._id });
    if (!existing) {
      try {
        await Progress.create({ user: req.user._id, plan: plan._id, startedAt: new Date() });
      } catch (err) {
        if (err.code !== 11000) throw err;
      }
    }
    const view = await planView(req.user._id, plan, await completedChapterKeys(req.user._id), await catalogLessons());
    res.status(existing ? 200 : 201).json(view);
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

module.exports = router;
