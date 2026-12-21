const mongoose = require('mongoose');

// Log de cada ganho de XP — base do "XP da semana" e da meta diária.
// Sem ele, /missions/me/today devolvia xpToday: 0 fixo.
const xpEventSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  amount: { type: Number, required: true },
  source: {
    type: String,
    enum: ['lesson', 'bible', 'devotional', 'quiz', 'mission', 'celebrate', 'review', 'word-study', 'bibleproject-video', 'curiosity', 'other'],
    default: 'other'
  },
  // Referência opcional ao que gerou o XP (ex.: lição). Permite provar
  // que o XP daquela lição já foi concedido e reparar gravações
  // parciais sem duplicar. Eventos antigos não têm referência.
  refType: { type: String, enum: ['lesson', 'review', 'devotional', 'word-study', 'bibleproject-video', 'curiosity', 'mission', 'friend', 'other'] },
  // String (não ObjectId): lições usam o id do documento, palavras/vídeos
  // usam o id do catálogo (ex.: 'chesed', ID do YouTube).
  refId: { type: String },
  createdAt: { type: Date, default: Date.now }
});

xpEventSchema.index({ user: 1, createdAt: -1 });
xpEventSchema.index({ user: 1, refType: 1, refId: 1 });

module.exports = mongoose.model('XpEvent', xpEventSchema);
