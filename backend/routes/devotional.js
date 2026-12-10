const express = require('express');
const { getErrorMessage } = require('../utils/http');
const router = express.Router();
const { auth } = require('../middleware/auth');
const { authRateLimiter } = require('../middleware/rateLimit');
const { getSaoPauloDayRange } = require('../utils/dateKey');
const { getDevotionalForDate } = require('../utils/devotionalPicker');
const { addXp } = require('../utils/xp');
const Devotional = require('../models/Devotional');
const User = require('../models/User');

// O pool vive em backend/data/devotionals.js (90 entradas, rodízio de
// 90 dias). O DEVOTIONAL_API_URL do .env.example nunca foi ligado e a
// função decodeHtml era resto morto dessa integração — removidos.
// O texto da versão "NVI" não é usado aqui: os versículos do pool seguem
// a tradição Almeida (domínio público) — ver o cabeçalho do data file.
async function createFromPublicVerse() {
  const devotional = getDevotionalForDate(new Date());
  try {
    return await Devotional.create(devotional);
  } catch (err) {
    if (err.code === 11000) return Devotional.findToday();
    throw err;
  }
}

// GET /api/devotional/today — Devocional do dia
router.get('/today', auth, async (req, res) => {
  try {
    let devotional = await Devotional.findToday();

    // Completa o conteúdo do dia com o versículo público quando necessário.
    if (!devotional) {
      try {
        devotional = await createFromPublicVerse();
      } catch {
        devotional = await Devotional.findOne().sort({ date: -1 });
      }
    }

    if (!devotional) {
      return res.status(404).json({ message: 'Nenhum devocional disponível' });
    }

    // Incrementar visualizações
    devotional.views++;
    await devotional.save();

    // Verificar se usuário já completou
    const completedByUser = devotional.completedBy.some(
      id => id.toString() === req.user._id.toString()
    );

    res.json({
      ...devotional.toObject(),
      completedByUser
    });

  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// POST /api/devotional/:id/complete — Marcar como lido
router.post('/:id/complete', auth, authRateLimiter, async (req, res) => {
  try {
    const devotional = await Devotional.findById(req.params.id);
    if (!devotional) {
      return res.status(404).json({ message: 'Devocional não encontrado' });
    }

    const userId = req.user._id.toString();
    const alreadyCompleted = devotional.completedBy.some(
      id => id.toString() === userId
    );

    if (alreadyCompleted) {
      return res.json({ success: true, message: 'Já completado', xpEarned: 0 });
    }

    devotional.completedBy.push(req.user._id);
    await devotional.save();

    // Dar XP ao usuário
    const user = await User.findById(req.user._id);
    await addXp(user, 10, 'devotional');
    user.applyDailyStreak();
    await user.save();

    res.json({
      success: true,
      message: 'Devocional completado!',
      xpEarned: 10,
      newXp: user.xp
    });

  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// GET /api/devotional — Listar todos (paginado)
router.get('/', auth, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const devotionals = await Devotional.find()
      .sort({ date: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    res.json(devotionals);
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// GET /api/devotional/history — Devocionais anteriores (para rever)
router.get('/history', auth, async (req, res) => {
  try {
    const { start, end } = getSaoPauloDayRange();
    const devotionals = await Devotional.find({ date: { $lt: start } })
      .sort({ date: -1 })
      .limit(30);
    res.json(devotionals);
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

module.exports = router;
