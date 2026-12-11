const express = require('express');
const { getErrorMessage } = require('../utils/http');
const router = express.Router();
const { auth } = require('../middleware/auth');
const { authRateLimiter } = require('../middleware/rateLimit');
const User = require('../models/User');
const VideoCompletion = require('../models/VideoCompletion');
const { addXp } = require('../utils/xp');
const { VIDEO_XP, isKnownVideo } = require('../data/bibleProjectVideos');

// GET /api/videos/watched — IDs dos vídeos já marcados como assistidos.
router.get('/watched', auth, async (req, res) => {
  try {
    const completions = await VideoCompletion.find({ user: req.user._id }).select('videoId completedAt');
    res.json(completions.map((c) => ({ videoId: c.videoId, completedAt: c.completedAt })));
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

// POST /api/videos/:videoId/watched — marca o vídeo BibleProject como
// assistido (ação do usuário no app após abrir o player incorporado).
// +10 XP uma única vez por vídeo (idempotente).
router.post('/:videoId/watched', auth, authRateLimiter, async (req, res) => {
  try {
    const { videoId } = req.params;
    if (!isKnownVideo(videoId)) {
      return res.status(404).json({ message: 'Vídeo não encontrado no catálogo.' });
    }

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'Usuário não encontrado' });

    const existing = await VideoCompletion.findOne({ user: user._id, videoId });
    if (existing) {
      return res.json({ success: true, alreadyCompleted: true, xpEarned: 0, newXp: user.xp, newLevel: user.level });
    }

    try {
      await VideoCompletion.create({ user: user._id, videoId, xpEarned: VIDEO_XP });
    } catch (err) {
      if (err.code === 11000) {
        return res.json({ success: true, alreadyCompleted: true, xpEarned: 0, newXp: user.xp, newLevel: user.level });
      }
      throw err;
    }

    await addXp(user, VIDEO_XP, 'bibleproject-video', { refType: 'bibleproject-video', refId: videoId });
    await user.save();

    res.json({ success: true, alreadyCompleted: false, xpEarned: VIDEO_XP, newXp: user.xp, newLevel: user.level });
  } catch (err) {
    res.status(500).json({ message: getErrorMessage(err) });
  }
});

module.exports = router;
