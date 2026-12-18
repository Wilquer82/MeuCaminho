// DEPRECADO (18/12/2026): o lembrete antigo era um setTimeout dentro da
// página e morria ao fechar o app. O lembrete de verdade é Web Push —
// ver utils/pushNotifications.js. Este arquivo fica só como ponte para
// não quebrar import antigo; não agende nada aqui.
export function requestNotificationPermission() {
  if (!('Notification' in window)) return Promise.resolve('unsupported');
  return Promise.resolve(Notification.permission);
}

export function scheduleDailyReadingReminder() {
  // Sem efeito de propósito: quem lembra é o servidor, via Web Push.
}
