const mongoose = require('mongoose');

// Configuração interna do servidor (chave/valor). Hoje guarda o par
// VAPID gerado no primeiro boot quando as variáveis de ambiente não
// existem — produção no Render grátis não tem shell para Wilquer gerar
// chave na mão. A chave privada NUNCA sai por API/log; só a pública é
// entregue ao navegador (ela é pública por desenho do Web Push).
const appConfigSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  value: { type: mongoose.Schema.Types.Mixed, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('AppConfig', appConfigSchema);
