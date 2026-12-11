// Espelho mínimo do catálogo de vídeos BibleProject do frontend
// (frontend/src/data/bibleProjectVideos.js): só os IDs verificados do canal
// oficial BibleProject - Português, para validar o registro de "assistido"
// e o XP idempotente. O vídeo em si é reproduzido pelo player incorporado
// oficial do YouTube dentro do app — nada é baixado nem re-hospedado.
const VIDEO_XP = 10;

const bibleProjectVideoIds = [
  'syzvUKr4f44', // Gênesis 1-11
  'VaZdOfekgo8', // Gênesis 12-50
  'fOPF8khGeII', // Salmos
  'tAWKUvWe5JI', // Isaías 40-66
  'VskOdIySJQI', // Mateus 1-13
  'x2Q23ddS1TM', // João 1-12
  'bKIiCTvr8CA', // João 13-21
  'w5rkwQb3cFM', // Romanos 5-16
  'OtJkruVf4b0', // Filipenses
  'yt4uHfHfixY' // Hebreus
];

function isKnownVideo(videoId) {
  return bibleProjectVideoIds.includes(String(videoId || ''));
}

module.exports = { VIDEO_XP, bibleProjectVideoIds, isKnownVideo };
