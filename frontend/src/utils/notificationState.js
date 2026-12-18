// Regras puras do pedido de notificação (testáveis sem DOM).
export const PROMPT_COOLDOWN_DAYS = 7;
export const REMINDER_TIME_OPTIONS = [
  { hour: 7, minute: 0, label: 'Manhã · 7h' },
  { hour: 12, minute: 30, label: 'Almoço · 12h30' },
  { hour: 20, minute: 0, label: 'Noite · 20h' }
];

// Estado do suporte neste aparelho/navegador.
// iOS: Web Push só com o app adicionado à tela de início (iOS 16.4+).
export function notificationSupport(env) {
  const {
    hasNotification,
    hasServiceWorker,
    hasPushManager,
    isIos,
    isStandalone
  } = env;
  if (isIos && !isStandalone) return 'ios-needs-install';
  if (!hasNotification || !hasServiceWorker || !hasPushManager) return 'unsupported';
  return 'supported';
}

// Mostrar o cartão só no momento certo: app instalado ou primeira
// conquista do dia, permissão ainda não decidida, sem assinatura ativa
// e fora do cooldown do "agora não".
export function shouldShowPrompt({
  support,
  permission,
  subscribed,
  installed,
  completedSomethingToday,
  dismissedAt,
  now = Date.now()
}) {
  if (support !== 'supported') return false;
  if (permission !== 'default') return false;
  if (subscribed) return false;
  if (!installed && !completedSomethingToday) return false;
  if (dismissedAt) {
    const elapsedDays = (now - dismissedAt) / 86400000;
    if (elapsedDays < PROMPT_COOLDOWN_DAYS) return false;
  }
  return true;
}

export function formatReminderTime(hour, minute) {
  return `${hour}h${minute ? String(minute).padStart(2, '0') : ''}`;
}
