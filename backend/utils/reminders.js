// Regra do lembrete diário (funções puras, testáveis sem banco).
// Um lembrete por dia, no horário escolhido, fuso America/Sao_Paulo,
// e silêncio se lição e devocional do dia já foram concluídos.
const { getSaoPauloDateKey, TIME_ZONE } = require('./dateKey');

const DEFAULT_REMINDER = { hour: 20, minute: 0 };

function normalizeReminderTime(input = {}) {
  const hour = Number(input.hour);
  const minute = Number(input.minute);
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return null;
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

function saoPauloClock(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(new Date(date));
  const get = (type) => Number(parts.find((p) => p.type === type)?.value || 0);
  return { hour: get('hour') % 24, minute: get('minute') };
}

// Devido quando: lembrete ligado, relógio de SP já passou do horário
// escolhido hoje e ainda não houve lembrete neste dia civil.
function isReminderDue(prefs, now = new Date()) {
  if (!prefs?.enabled) return false;
  const time = normalizeReminderTime(prefs) || DEFAULT_REMINDER;
  const clock = saoPauloClock(now);
  const nowMinutes = clock.hour * 60 + clock.minute;
  const dueMinutes = time.hour * 60 + time.minute;
  if (nowMinutes < dueMinutes) return false;
  return prefs.lastReminderDateKey !== getSaoPauloDateKey(now);
}

function buildReminderPayload({ name, lessonPending, devotionalPending, streak }) {
  const firstName = String(name || '').trim().split(/\s+/)[0];
  const greeting = firstName ? `${firstName}, ` : '';
  let body;
  let url;
  if (lessonPending && devotionalPending) {
    body = `${greeting}sua lição e o devocional de hoje ainda te esperam. São poucos minutos.`;
    url = '/';
  } else if (lessonPending) {
    body = `${greeting}falta a lição do dia para fechar hoje.`;
    url = '/';
  } else {
    body = `${greeting}falta o devocional de hoje para fechar o dia.`;
    url = '/devotional';
  }
  if (streak > 1) {
    body += ` Sua ofensiva é de ${streak} dias.`;
  }
  return {
    title: 'Meu Caminho de Luz',
    body,
    url,
    tag: 'lembrete-diario'
  };
}

module.exports = {
  DEFAULT_REMINDER,
  normalizeReminderTime,
  saoPauloClock,
  isReminderDue,
  buildReminderPayload
};
