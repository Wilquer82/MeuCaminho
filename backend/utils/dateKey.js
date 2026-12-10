// Dia civil no fuso de Brasília (America/Sao_Paulo).
// O Brasil não observa horário de verão desde 2019, então o offset
// fixo -03:00 é correto. Centralizar aqui evita que o servidor
// (Render, em UTC) vire o dia às 21h no Brasil.
const TIME_ZONE = 'America/Sao_Paulo';
const OFFSET = '-03:00';

function getSaoPauloDateKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(date));
}

function getSaoPauloDayStart(date = new Date()) {
  return new Date(`${getSaoPauloDateKey(date)}T00:00:00${OFFSET}`);
}

function getSaoPauloDayRange(date = new Date()) {
  const start = getSaoPauloDayStart(date);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
}

// Nº de dias desde 1970-01-01 (no fuso de SP) — usado para rodízio diário.
function daysSinceEpoch(date = new Date()) {
  return Math.floor(getSaoPauloDayStart(date).getTime() / 86400000);
}

module.exports = {
  TIME_ZONE,
  getSaoPauloDateKey,
  getSaoPauloDayStart,
  getSaoPauloDayRange,
  daysSinceEpoch
};
