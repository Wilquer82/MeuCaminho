import api from '../services/api';
import { notificationSupport } from './notificationState';

// Cliente Web Push de verdade. Substitui o setTimeout antigo
// (mobileNotifications.js), que morria ao fechar o app.

export function detectSupport() {
  const ua = navigator.userAgent || '';
  const isIos = /iphone|ipad|ipod/i.test(ua)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches
    || window.navigator.standalone === true;
  return notificationSupport({
    hasNotification: 'Notification' in window,
    hasServiceWorker: 'serviceWorker' in navigator,
    hasPushManager: 'PushManager' in window,
    isIos,
    isStandalone
  });
}

export function isInstalled() {
  return window.matchMedia?.('(display-mode: standalone)').matches
    || window.navigator.standalone === true
    || localStorage.getItem('pwaInstalled') === 'true';
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

export async function currentSubscription() {
  if (!('serviceWorker' in navigator)) return null;
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

// Estado real para a tela: suporte, permissão, assinatura deste
// aparelho e preferência salva na conta. Nada de "ativo" falso.
export async function getNotificationState() {
  const support = detectSupport();
  const permission = 'Notification' in window ? Notification.permission : 'unsupported';
  const subscription = support === 'supported' ? await currentSubscription() : null;
  let config = null;
  try {
    const { data } = await api.get('/notifications/config');
    config = data;
  } catch {
    config = null;
  }
  return {
    support,
    permission,
    subscribedHere: Boolean(subscription),
    enabled: Boolean(config?.enabled && subscription),
    hour: config?.hour ?? 20,
    minute: config?.minute ?? 0,
    subscriptionCount: config?.subscriptionCount ?? 0
  };
}

// Só chamar a partir de toque da pessoa: permissão do sistema exige gesto.
export async function enableNotifications(time) {
  const support = detectSupport();
  if (support !== 'supported') return { ok: false, reason: support };

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return { ok: false, reason: permission };

  const { data: config } = await api.get('/notifications/config');
  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(config.publicKey)
    });
  }
  const { data } = await api.post('/notifications/subscribe', {
    subscription: subscription.toJSON(),
    time
  });
  localStorage.removeItem('readingReminderEnabled');
  return { ok: true, ...data };
}

export async function disableNotificationsHere() {
  const subscription = await currentSubscription();
  if (subscription) {
    await api.delete('/notifications/subscribe', {
      data: { endpoint: subscription.endpoint }
    });
    await subscription.unsubscribe();
  } else {
    await api.put('/notifications/prefs', { enabled: false });
  }
  localStorage.removeItem('readingReminderEnabled');
  return { ok: true };
}

export async function updateReminderTime(time) {
  const { data } = await api.put('/notifications/prefs', { time });
  return data;
}

export async function sendTestNotification() {
  const { data } = await api.post('/notifications/test');
  return data;
}
