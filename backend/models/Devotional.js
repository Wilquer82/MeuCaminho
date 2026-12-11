const mongoose = require('mongoose');

// Devocional diário - estilo YouVersion
const devotionalSchema = new mongoose.Schema({
  date: { type: Date, required: true, unique: true },
  title: { type: String, required: true },
  bibleReference: { type: String, required: true },
  bibleText: { type: String, required: true },
  // Sem edição afirmada: pool segue a tradição Almeida e a decisão
  // ARC 1911 x ACF está pendente (ver data/devotionals.js).
  bibleVersion: { type: String, default: 'Almeida' },
  reflection: { type: String, required: true },
  meditationQuestion: String,
  prayer: String,
  shareImage: String,
  shareQuote: String,
  category: {
    type: String,
    enum: ['fé', 'esperança', 'amor', 'sabedoria', 'adoração', 'gratidão'],
    default: 'fé'
  },
  author: { type: String, default: 'Meu Caminho de Luz' },
  source: String,
  views: { type: Number, default: 0 },
  completedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  createdAt: { type: Date, default: Date.now }
});

devotionalSchema.statics.findToday = function() {
  // Dia civil em America/Sao_Paulo — antes usava meia-noite do servidor
  // (UTC no Render), então o devocional "virava" às 21h no Brasil.
  const { getSaoPauloDayRange } = require('../utils/dateKey');
  const { start, end } = getSaoPauloDayRange();
  return this.findOne({ date: { $gte: start, $lt: end } });
};

module.exports = mongoose.model('Devotional', devotionalSchema);
