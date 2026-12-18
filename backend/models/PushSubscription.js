const mongoose = require('mongoose');

// Assinatura Web Push de um aparelho. Um usuário pode ter vários
// aparelhos; cada endpoint é único (o navegador gera um por instalação).
// Guardamos só o necessário para enviar: endpoint + chaves públicas do
// aparelho (p256dh/auth são chaves do aparelho, não segredo do servidor).
const pushSubscriptionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  endpoint: { type: String, required: true, unique: true },
  keys: {
    p256dh: { type: String, required: true },
    auth: { type: String, required: true }
  },
  userAgent: { type: String, maxlength: 300 },
  lastSuccessAt: Date,
  failureCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('PushSubscription', pushSubscriptionSchema);
