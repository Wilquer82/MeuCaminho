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

    res.json({
      missionPlan: user.selectedMissionPlan || 'free',
      lessonsCompletedToday: user.dailyLessonsCompleted?.count || 0,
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
    await addXp(user, 5, 'celebrate');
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

    await addXp(user, xpReward, 'mission');
    
    // Registrar conclusão no formato do schema ({user, completedAt}).
    // Antes dava push do id puro, que não casava com o schema e não era
    // contado por GET /progress/stats.
    if (!mission.completedBy) mission.completedBy = [];
    const alreadyRegistered = mission.completedBy.some(
      entry => entry?.user?.toString() === req.user._id.toString()
    );
    if (!alreadyRegistered) {
      mission.completedBy.push({ user: req.user._id, completedAt: new Date() });
    }
    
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
