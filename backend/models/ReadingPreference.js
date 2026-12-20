const mongoose = require('mongoose');

// Preferências de leitura da Bíblia persistidas na conta (um documento
// por usuário), para a fonte/tema acompanharem a pessoa entre aparelhos.
// Sem documento salvo, a rota devolve os padrões abaixo sem gravar nada.
const READING_DEFAULTS = {
  fontSize: 18, // px
  lineHeight: 1.7,
  fontFamily: 'serif',
  theme: 'dark' // padrão escuro da leitura (20/12/2026); quem já salvou mantém o seu
};

const readingPreferenceSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  fontSize: { type: Number, default: READING_DEFAULTS.fontSize, min: 12, max: 32 },
  lineHeight: { type: Number, default: READING_DEFAULTS.lineHeight, min: 1.2, max: 2.4 },
  fontFamily: {
    type: String, enum: ['serif', 'sans'], default: READING_DEFAULTS.fontFamily
  },
  theme: {
    type: String,
    enum: ['light', 'dark', 'sepia', 'system'],
    default: READING_DEFAULTS.theme
  }
}, { timestamps: true });

readingPreferenceSchema.index({ user: 1 }, { unique: true });

const ReadingPreference = mongoose.model('ReadingPreference', readingPreferenceSchema);
ReadingPreference.READING_DEFAULTS = READING_DEFAULTS;

module.exports = ReadingPreference;
