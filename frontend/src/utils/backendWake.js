// Lógica pura da tela de loading que aguarda o backend acordar.
//
// O backend roda no Render gratuito e dorme sem uso: a primeira requisição
// pode levar até ~1 minuto. A rota de health já existe no backend
// (GET /health, barata, sem tocar no banco) — aqui só derivamos a URL dela
// a partir da base da API e decidimos quanto a tela pode bloquear.
//
// Decisão offline/cache (o app é PWA e funciona offline): o loading nunca
// vira parede para quem já tem conteúdo salvo.
//   - 'block':      online, sem sessão salva e fora de rota estática
//                   (ex.: primeiro acesso caindo no login, que depende do
//                   backend). Splash em tela cheia até acordar, com teto.
//   - 'grace':      online, mas com sessão salva ou service worker no
//                   controle (usuário que volta, tem cache). Espera só
//                   poucos segundos; depois libera o app e o backend
//                   acorda em segundo plano, com aviso discreto.
//   - 'background': offline ou rota estática (termos/privacidade).
//                   Libera na hora; o ping de acordar roda em silêncio
//                   quando houver rede.

export const WAKE_POLL_INTERVAL_MS = 2500;
export const WAKE_ATTEMPT_TIMEOUT_MS = 10000;
export const WAKE_GRACE_MS = 4000;
export const WAKE_MAX_WAIT_MS = 90000;
export const WAKE_CONTINUE_AFTER_MS = 12000;

// Rotas públicas que não dependem do backend para renderizar.
const STATIC_ROUTES = ['/termos', '/privacidade'];

export function healthUrlFromApiBase(apiBaseUrl) {
  const base = String(apiBaseUrl || '').replace(/\/$/, '');
  if (!base) return '/health';
  // A base da API é ".../api" e o health mora na raiz do backend:
  // https://meucaminhoback.onrender.com/api -> .../health
  if (base.endsWith('/api')) return `${base.slice(0, -'/api'.length)}/health`;
  try {
    return `${new URL(base).origin}/health`;
  } catch {
    return `${base}/health`;
  }
}

export function decideGateMode({ online, hasStoredSession, hasServiceWorkerController, pathname }) {
  if (!online) return 'background';
  if (STATIC_ROUTES.includes(pathname)) return 'background';
  if (hasStoredSession || hasServiceWorkerController) return 'grace';
  return 'block';
}

export function wakeMessage(elapsedMs) {
  if (elapsedMs < 4000) return 'Carregando…';
  if (elapsedMs < 20000) return 'Acordando o servidor, pode levar até um minuto…';
  if (elapsedMs < 50000) return 'Ainda acordando… o servidor gratuito dorme quando ninguém está usando.';
  return 'Quase lá… se demorar mais, você pode continuar e ele acorda em segundo plano.';
}
