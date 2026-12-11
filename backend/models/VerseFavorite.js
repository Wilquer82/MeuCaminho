const mongoose = require('mongoose');

// Versículo favorito do usuário (estilo YouVersion). Antes os favoritos
// viviam só no localStorage do aparelho; agora persistem na conta e o
// front migra os favoritos locais antigos na primeira sincronização.
const verseFavoriteSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  translation: { type: String, required: true, lowercase: true, trim: true },
  book: { type: String, required: true, lowercase: true, trim: true },
  bookName: { type: String, required: true, trim: true },
  chapter: { type: Number, required: true, min: 1 },
  verse: { type: Number, required: true, min: 1 },
  text: { type: String, required: true, trim: true, maxlength: 2000 }
}, { timestamps: true });

verseFavoriteSchema.index(
  { user: 1, translation: 1, book: 1, chapter: 1, verse: 1 },
  { unique: true }
);
verseFavoriteSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('VerseFavorite', verseFavoriteSchema);
