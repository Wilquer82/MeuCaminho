const express = require('express');
const { getErrorMessage } = require('../utils/http');
const router = express.Router();
const { auth } = require('../middleware/auth');
const Mission = require('../models/Mission');
const User = require('../models/User');
const XpEvent = require('../models/XpEvent');
const Devotional = require('../models/Devotional');
const { addXp } = require('../utils/xp');
const { getSaoPauloDayRange } = require('../utils/dateKey');
const { dailyLessonsToday } = require('../utils/lessonState');
const Progress = require('../models/Progress');

// GET /api/missions — Listar missões
router.get('/', auth, async (req, res) => {
  try {
    const { type } = req.query;
    const filter = type ? { type } : {};
    const missions = await Mission.find(filter).sort({ createdAt: -1 });
    res.json(missions);
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// GET /api/missions/me/today — Retornar progresso de hoje
router.get('/me/today', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const { start, end } = getSaoPauloDayRange();
    const xpTodayAgg = await XpEvent.aggregate([
      { $match: { user: user._id, createdAt: { $gte: start, $lt: end } } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    const devotional = await Devotional.findToday();
    const devotionalCompleted = devotional
      ? devotional.completedBy.some(id => id.toString() === req.user._id.toString())
      : false;

    // Contador diário só conta se for de hoje (SP). Evidência extra:
    // XpEvent de lição hoje ou Progress tocado hoje com lição concluída
    // (reparo de gravação parcial não incrementava o contador).
    const counterToday = dailyLessonsToday(user);
    let lessonCompletedToday = counterToday > 0;
    if (!lessonCompletedToday) {
      const [lessonXpToday, progressToday] = await Promise.all([
        XpEvent.exists({ user: user._id, source: 'lesson', createdAt: { $gte: start, $lt: end } }),
        Progress.exists({
          user: user._id,
          lastAccessed: { $gte: start, $lt: end },
          'completedLessons.0': { $exists: true }
        })
      ]);
      lessonCompletedToday = Boolean(lessonXpToday || progressToday);
    }

    res.json({
      missionPlan: user.selectedMissionPlan || 'free',
      lessonsCompletedToday: Math.max(counterToday, lessonCompletedToday ? 1 : 0),
      lessonCompletedToday,
      streakToday: user.streak || 0,
      xpToday: xpTodayAgg[0]?.total || 0,
      devotionalCompleted
    });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// POST /api/missions/:id/celebrate — Parabenizar amigo (+5 XP)
router.post('/:id/celebrate', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    // Auditoria 21/12/2026: +5 XP uma vez por alvo por dia (SP), sem farm.
    const { start, end } = getSaoPauloDayRange();
    const jaHoje = await XpEvent.exists({
      user: user._id, source: 'celebrate', refType: 'mission',
      refId: String(req.params.id), createdAt: { $gte: start, $lt: end }
    });
    if (jaHoje) return res.json({ success: true, xpEarned: 0, newXp: user.xp, alreadyCelebrated: true });
    await addXp(user, 5, 'celebrate', { refType: 'mission', refId: String(req.params.id) });
    await user.save();
    res.json({ success: true, xpEarned: 5, newXp: user.xp });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// POST /api/missions/:id/complete — Completar missão e ganhar XP
router.post('/:id/complete', auth, async (req, res) => {
  try {
    const mission = await Mission.findById(req.params.id);
    if (!mission) {
      return res.status(404).json({ message: 'Missão não encontrada' });
    }

    const user = await User.findById(req.user._id);
    const xpReward = 50; // XP base para completar missão
    const alreadyRegistered = (mission.completedBy || []).some(
      entry => entry?.user?.toString() === req.user._id.toString()
    );
    // Auditoria 21/12/2026: repetir a conclusão não credita XP de novo.
    if (alreadyRegistered) {
      return res.json({ success: true, xpEarned: 0, newXp: user.xp, newLevel: user.level, alreadyCompleted: true, missionCompleted: mission.title });
    }
    await addXp(user, xpReward, 'mission', { refType: 'mission', refId: String(mission._id) });
    
    // Registrar conclusão no formato do schema ({user, completedAt}).
    // Antes dava push do id puro, que não casava com o schema e não era
    // contado por GET /progress/stats.
    if (!mission.completedBy) mission.completedBy = [];
    mission.completedBy.push({ user: req.user._id, completedAt: new Date() });
    
    await user.save();
    await mission.save();
    
    res.json({
      success: true,
      xpEarned: xpReward,
      newXp: user.xp,
      newLevel: user.level,
      missionCompleted: mission.title
    });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

module.exports = router;
