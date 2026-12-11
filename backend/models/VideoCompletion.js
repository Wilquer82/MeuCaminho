const mongoose = require('mongoose');

// Um registro por usuário e por vídeo BibleProject marcado como assistido:
// marcar de novo não dá XP outra vez. Registra a ação no app (abrir e marcar
// como assistido), sem fingir medição de atenção/tempo assistido.
const videoCompletionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  videoId: { type: String, required: true },
  xpEarned: { type: Number, default: 10 },
  completedAt: { type: Date, default: Date.now }
});

videoCompletionSchema.index({ user: 1, videoId: 1 }, { unique: true });

module.exports = mongoose.model('VideoCompletion', videoCompletionSchema);
