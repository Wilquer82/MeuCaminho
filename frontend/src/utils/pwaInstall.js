// Detecção de PWA instalado + captura do beforeinstallprompt.
//
// Defeitos que isto corrige (relato de 21/12/2026):
// 1. O evento beforeinstallprompt só era ouvido depois do login (banner
//    montava com usuário logado). Se o Chrome disparava o evento na tela
//    de login, ele se perdia e o botão "Instalar" caía na instrução
//    manual em vez do prompt nativo. Agora a captura começa no main.jsx,
//    antes de qualquer rota.
// 2. Nada gravava pwaInstalled nem ouvia appinstalled: quem já tinha
//    instalado e abria numa aba do navegador via o banner "Atalho do
//    app não criado" para sempre, e isInstalled() dizia false.
// 3. O banner aparecia para qualquer não-standalone, mesmo sem prompt
//    nativo disponível (ex.: já instalado, desktop sem suporte).

export const INSTALLED_KEY = 'pwaInstalled';
export const DISMISSED_KEY = 'pwaPromptDismissed';
export const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

// Modos em que o app roda como instalado (não é aba do navegador).
const INSTALLED_DISPLAY_MODES = ['standalone', 'minimal-ui', 'fullscreen', 'window-controls-overlay'];

export function isStandaloneDisplay(matchMediaFn, navigatorLike) {
  if (navigatorLike && navigatorLike.standalone === true) return true; // iOS Safari
  if (typeof matchMediaFn !== 'function') return false;
  return INSTALLED_DISPLAY_MODES.some(mode => {
    try { return matchMediaFn(`(display-mode: ${mode})`).matches; } catch { return false; }
  });
}

export function isIosDevice(userAgent = '', platform = '', maxTouchPoints = 0) {
  return /iphone|ipad|ipod/i.test(userAgent)
    || (platform === 'MacIntel' && maxTouchPoints > 1);
}

// Safari do iOS não tem beforeinstallprompt: instalar é manual
// (Compartilhar → Adicionar à Tela de Início). Outros navegadores iOS
// (Chrome/Firefox no iPhone) não instalam PWA de verdade.
export function isIosSafari(userAgent = '') {
  return /iphone|ipad|ipod/i.test(userAgent)
    && /safari/i.test(userAgent)
    && !/crios|fxios|edgios/i.test(userAgent);
}

// Decisão pura de exibição do banner.
export function shouldShowInstallBanner({
  standalone = false,
  installedRecorded = false,
  hasPrompt = false,
  iosSafari = false,
  dismissedAt = null,
  now = Date.now()
} = {}) {
  if (standalone || installedRecorded) return false;
  if (!hasPrompt && !iosSafari) return false;
  if (dismissedAt && now - dismissedAt < DISMISS_COOLDOWN_MS) return false;
  return true;
}

// --- Captura precoce (singleton de módulo) ---
let deferredPrompt = null;
let captureStarted = false;
const listeners = new Set();

function notify() {
  for (const listener of listeners) {
    try { listener(deferredPrompt); } catch { /* ouvinte quebrado não derruba os outros */ }
  }
}

export function getDeferredInstallPrompt() {
  return deferredPrompt;
}

export function subscribeInstallPrompt(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function markInstalled(storage) {
  try { (storage || localStorage).setItem(INSTALLED_KEY, 'true'); } catch { /* sem storage, standalone ainda detecta */ }
}

export function installedRecorded(storage) {
  try { return (storage || localStorage).getItem(INSTALLED_KEY) === 'true'; } catch { return false; }
}

// Chamado uma vez no main.jsx, antes do React montar: o evento pode
// disparar em qualquer rota (inclusive login) e não pode se perder.
export function initInstallCapture(win = typeof window !== 'undefined' ? window : null) {
  if (!win || captureStarted) return;
  captureStarted = true;
  win.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
    notify();
  });
  win.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    markInstalled();
    notify();
  });
}

export function clearDeferredInstallPrompt() {
  deferredPrompt = null;
  notify();
}

// Instalado de verdade, em qualquer contexto: rodando standalone,
// registro local de instalação, ou app relacionado detectado pelo
// Chrome (getInstalledRelatedApps) mesmo numa aba comum.
export function isInstalledNow() {
  if (typeof window === 'undefined') return false;
  return isStandaloneDisplay(window.matchMedia?.bind(window), window.navigator)
    || installedRecorded();
}

export async function detectInstalledRelatedApp(nav = typeof navigator !== 'undefined' ? navigator : null) {
  if (!nav || typeof nav.getInstalledRelatedApps !== 'function') return false;
  try {
    const related = await nav.getInstalledRelatedApps();
    return Array.isArray(related) && related.length > 0;
  } catch {
    return false;
  }
}
