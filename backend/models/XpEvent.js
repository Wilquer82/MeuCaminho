const mongoose = require('mongoose');

// Log de cada ganho de XP — base do "XP da semana" e da meta diária.
// Sem ele, /missions/me/today devolvia xpToday: 0 fixo.
const xpEventSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  amount: { type: Number, required: true },
  source: {
    type: String,
    enum: ['lesson', 'bible', 'devotional', 'quiz', 'mission', 'celebrate', 'review', 'other'],
    default: 'other'
  },
  createdAt: { type: Date, default: Date.now }
});

xpEventSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('XpEvent', xpEventSchema);
