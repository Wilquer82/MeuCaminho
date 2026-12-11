const mongoose = require('mongoose');

// Um registro por usuário e por palavra: concluir o mesmo estudo de palavra
// duas vezes não dá XP de novo (a rota verifica antes de criar).
const wordStudyCompletionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  wordId: { type: String, required: true },
  xpEarned: { type: Number, default: 15 },
  completedAt: { type: Date, default: Date.now }
});

wordStudyCompletionSchema.index({ user: 1, wordId: 1 }, { unique: true });

module.exports = mongoose.model('WordStudyCompletion', wordStudyCompletionSchema);
