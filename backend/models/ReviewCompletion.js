const mongoose = require('mongoose');

// Um registro por usuário e por estudo: concluir o mesmo estudo duas
// vezes não dá XP de novo (a rota verifica antes de criar).
const reviewCompletionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  studyId: { type: String, required: true },
  reflection: { type: String, required: true, maxlength: 2000 },
  xpEarned: { type: Number, default: 30 },
  completedAt: { type: Date, default: Date.now }
});

reviewCompletionSchema.index({ user: 1, studyId: 1 }, { unique: true });

module.exports = mongoose.model('ReviewCompletion', reviewCompletionSchema);
