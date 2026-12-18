const mongoose = require('mongoose');

// Destaque (cor) e/ou nota do usuário sobre um versículo ou uma seleção
// contígua de versículos do mesmo capítulo (estilo YouVersion).
// Um documento por usuário+livro+capítulo+intervalo: repetir o POST no
// mesmo intervalo atualiza cor/nota em vez de duplicar (upsert).
// A tradução é só registro de onde a anotação foi feita — não entra na
// chave única, então o destaque continua valendo ao trocar de tradução.
// Intervalos sobrepostos diferentes (ex.: 1–3 e 2) coexistem como
// documentos distintos; quem renderiza decide a precedência visual.
const HIGHLIGHT_COLORS = ['yellow', 'green', 'blue', 'pink', 'purple', 'orange'];

const verseAnnotationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  book: { type: String, required: true, lowercase: true, trim: true },
  bookName: { type: String, required: true, trim: true },
  chapter: { type: Number, required: true, min: 1, max: 150 },
  verseStart: { type: Number, required: true, min: 1, max: 200 },
  verseEnd: { type: Number, required: true, min: 1, max: 200 },
  // null = sem destaque (anotação só de nota); note '' = sem nota.
  color: { type: String, enum: [...HIGHLIGHT_COLORS, null], default: null },
  note: { type: String, default: '', trim: true, maxlength: 2000 },
  translation: {
    type: String, default: '', lowercase: true, trim: true, maxlength: 20
  },
  // Trecho exibido quando a anotação foi feita (opcional, como nos
  // favoritos): ajuda a lista geral a mostrar contexto sem buscar o
  // capítulo. É texto enviado pelo cliente, nunca gerado aqui.
  text: { type: String, default: '', trim: true, maxlength: 2000 }
}, { timestamps: true });

verseAnnotationSchema.path('verseEnd').validate(function validateRange(value) {
  return value >= this.verseStart && value - this.verseStart <= 49;
}, 'Intervalo de versículos inválido (máx. 50 versículos contíguos).');

// Anotação sem cor e sem nota não existe: a rota apaga o documento
// quando os dois são limpos; esta validação é a rede de segurança.
verseAnnotationSchema.pre('validate', function requireColorOrNote(next) {
  if (!this.color && !String(this.note || '').trim()) {
    return next(new Error('Informe uma cor de destaque e/ou uma nota.'));
  }
  return next();
});

verseAnnotationSchema.index(
  { user: 1, book: 1, chapter: 1, verseStart: 1, verseEnd: 1 },
  { unique: true }
);
verseAnnotationSchema.index({ user: 1, book: 1, chapter: 1, verseStart: 1 });
verseAnnotationSchema.index({ user: 1, updatedAt: -1 });

const VerseAnnotation = mongoose.model('VerseAnnotation', verseAnnotationSchema);
VerseAnnotation.HIGHLIGHT_COLORS = HIGHLIGHT_COLORS;

module.exports = VerseAnnotation;
