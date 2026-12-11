const mongoose = require('mongoose');

// Histórico de visualizações da Bíblia ("Continuar lendo").
// Um registro por usuário+tradução+livro+capítulo, atualizado a cada
// abertura — só do próprio usuário logado, sem rastreamento além disso.
const bibleHistorySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  translation: { type: String, required: true, lowercase: true, trim: true },
  book: { type: String, required: true, lowercase: true, trim: true },
  bookName: { type: String, required: true, trim: true },
  chapter: { type: Number, required: true, min: 1 },
  viewCount: { type: Number, default: 1, min: 1 },
  lastViewedAt: { type: Date, default: Date.now }
}, { timestamps: true });

bibleHistorySchema.index(
  { user: 1, translation: 1, book: 1, chapter: 1 },
  { unique: true }
);
bibleHistorySchema.index({ user: 1, lastViewedAt: -1 });

module.exports = mongoose.model('BibleHistory', bibleHistorySchema);
