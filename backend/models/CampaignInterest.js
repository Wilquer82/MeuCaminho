const mongoose = require('mongoose');

// Interesse no desafio gratuito de 7 dias e/ou na lista Fundador
// (Ponto 5 — monetização). Uma linha por lista+e-mail: registrar de novo
// é idempotente e nunca duplica a pessoa no funil. O consentimento LGPD
// é explícito (consentAt) e a origem ajuda a saber qual canal trouxe.
const campaignInterestSchema = new mongoose.Schema({
  list: {
    type: String,
    enum: ['challenge7', 'founder'],
    required: true
  },
  email: { type: String, required: true, lowercase: true, trim: true },
  name: { type: String, trim: true, maxlength: 120 },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  source: { type: String, trim: true, maxlength: 60, default: 'app' },
  consentAt: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

campaignInterestSchema.index({ list: 1, email: 1 }, { unique: true });

module.exports = mongoose.model('CampaignInterest', campaignInterestSchema);
