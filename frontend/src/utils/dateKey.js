// Mesmo contrato de backend/utils/dateKey.js, para o frontend.
// Dia civil em America/Sao_Paulo (UTC-3 fixo, sem horário de verão).
export const TIME_ZONE = 'America/Sao_Paulo';

export function getSaoPauloDateKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(date));
}

export function isSaoPauloToday(date) {
  if (!date) return false;
  return getSaoPauloDateKey(date) === getSaoPauloDateKey(new Date());
}
