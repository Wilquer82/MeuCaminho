const express = require('express');
const { getErrorMessage } = require('../utils/http');
const router = express.Router();
const { auth } = require('../middleware/auth');
const User = require('../models/User');
const { getLeagueForUser } = require('../utils/league');
const XpEvent = require('../models/XpEvent');
const { addXp } = require('../utils/xp');
const { getSaoPauloDayRange } = require('../utils/dateKey');
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/community/league — Liga semanal: posição, tier e vizinhos do usuário.
// Ranking por XP da semana (XpEvent, últimos 7 dias civis de SP).
// Tiers: Bronze 0–99, Prata 100–299, Ouro 300+ XP na semana.
router.get('/league', auth, async (req, res) => {
  try {
    const league = await getLeagueForUser(req.user._id);
    res.json(league);
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// GET /api/community/friends — Lista de amigos
router.get('/friends', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('friends', 'name xp streak level');
    res.json(user.friends);
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// GET /api/community/leaderboard — Ranking semanal
router.get('/leaderboard', auth, async (req, res) => {
  try {
    const users = await User.find()
      .select('name xp streak level')
      .sort({ xp: -1 })
      .limit(20);
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// POST /api/community/friends/:id/add — Adicionar amigo
router.post('/friends/:id/add', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const friendId = req.params.id;
    const friend = await User.findById(friendId).select('_id').catch(() => null);
    if (!friend) return res.status(404).json({ message: 'Usuário não encontrado.' });

    if (!user.friends.includes(friendId)) {
      user.friends.push(friendId);
      await user.save();
    }

    res.json({ success: true, friends: user.friends });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// POST /api/community/friends/:id/celebrate — Parabenizar amigo (+5 XP)
router.post('/friends/:id/celebrate', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user.friends.map(String).includes(String(req.params.id))) {
      return res.status(403).json({ message: 'Só dá para parabenizar quem é seu amigo no app.' });
    }
    const { start, end } = getSaoPauloDayRange();
    const jaHoje = await XpEvent.exists({
      user: user._id, source: 'celebrate', refType: 'friend',
      refId: String(req.params.id), createdAt: { $gte: start, $lt: end }
    });
    if (jaHoje) return res.json({ success: true, xpEarned: 0, newXp: user.xp, alreadyCelebrated: true });
    await addXp(user, 5, 'celebrate', { refType: 'friend', refId: String(req.params.id) });
    await user.save();
    res.json({ success: true, xpEarned: 5, newXp: user.xp });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// GET /api/community/search — Buscar usuários
router.get('/search', auth, async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) return res.json([]);

    const users = await User.find({
      name: { $regex: escapeRegex(String(q).slice(0, 60)), $options: 'i' }
    })
      .select('name xp streak level')
      .limit(10);

    res.json(users);
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

module.exports = router;
