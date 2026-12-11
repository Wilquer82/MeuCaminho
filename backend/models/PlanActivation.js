const mongoose = require('mongoose');

// Auditoria da ativação manual de Fundador/Premium (Ponto 5). Enquanto o
// checkout é Pix/Kiwify fora do app, Wilquer ativa por e-mail e cada
// ativação/desativação fica registrada: quem, quando e de onde veio.
const planActivationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  action: { type: String, enum: ['activate', 'deactivate'], required: true },
  plan: { type: String, enum: ['free', 'premium', 'lifetime'], required: true },
  founder: { type: Boolean, default: false },
  source: {
    type: String,
    enum: ['kiwify', 'pix', 'manual', 'other'],
    default: 'manual'
  },
  activatedBy: { type: String, lowercase: true, trim: true },
  note: { type: String, trim: true, maxlength: 280 },
  createdAt: { type: Date, default: Date.now }
});

planActivationSchema.index({ createdAt: -1 });

module.exports = mongoose.model('PlanActivation', planActivationSchema);
