const mongoose = require('mongoose');

// Minutos de leitura — forma escolhida (ver routes/bible.js):
// o front mede o tempo na página do capítulo e envia UM registro por
// visualização (ao concluir o capítulo, junto com o POST complete, ou
// ao sair da página sem concluir, via POST reading-time). Cada doc é um
// "pedaço" de leitura em segundos; os minutos são a soma, nunca um
// cronômetro aberto — assim não há sessão pendurada se a aba morrer.
// Cap por envio: 3600 s (1 h); envios < 1 s são ignorados pelo front.
const readingSessionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  book: { type: String, required: true },
  chapter: { type: Number, required: true },
  seconds: { type: Number, required: true, min: 1, max: 3600 },
  createdAt: { type: Date, default: Date.now }
});

readingSessionSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('ReadingSession', readingSessionSchema);
