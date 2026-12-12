const mongoose = require('mongoose');

// Um registro por usuário e por curiosidade: o quiz dá +10 XP uma única
// vez (a rota verifica antes de criar; índice único protege a corrida).
const curiosityCompletionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  curiosityId: { type: String, required: true },
  xpEarned: { type: Number, default: 10 },
  completedAt: { type: Date, default: Date.now }
});

curiosityCompletionSchema.index({ user: 1, curiosityId: 1 }, { unique: true });

module.exports = mongoose.model('CuriosityCompletion', curiosityCompletionSchema);
