import axios from 'axios';
import { healthUrlFromApiBase } from '../utils/backendWake';

const productionApiUrl = 'https://meucaminhoback.onrender.com/api';
const localApiUrl = 'http://localhost:3000/api';

function resolveApiBaseUrl() {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/$/, '');
  }

  if (typeof window === 'undefined') {
    return localApiUrl;
  }

  const isNativeMobile = !!window.Capacitor || /android|iphone|ipad|ipod/i.test(navigator.userAgent);
  const currentHost = window.location.hostname;
  const isLocalHost = ['localhost', '127.0.0.1', '::1', '0.0.0.0'].includes(currentHost);

  if (isNativeMobile) {
    return productionApiUrl;
  }

  if (import.meta.env.DEV && isLocalHost) {
    return localApiUrl;
  }

  if (import.meta.env.DEV) {
    return productionApiUrl;
  }

  // A API mora no backend dedicado (meucaminhoback.onrender.com): o host
  // do front (meucaminho.onrender.com) NÃO serve /api — POST /api/auth/login
  // lá devolve 200 vazio, o login "passa" sem token e o guarda devolve o
  // usuário para /login (o "pisca e volta"). Por isso o fallback também
  // aponta para o backend, e não para `https://${currentHost}/api`.
  if (currentHost && !isLocalHost) {
    return productionApiUrl;
  }

  return localApiUrl;
}

// GET /health do backend (rota existente, sem banco): alvo do polling da
// tela de loading que aguarda o Render gratuito acordar.
export function resolveHealthUrl() {
  return healthUrlFromApiBase(resolveApiBaseUrl());
}

const api = axios.create({
  baseURL: resolveApiBaseUrl()
});

const getStoredToken = () => {
  if (typeof window === 'undefined') return null;

  const candidates = [
    window.localStorage.getItem('token'),
    window.sessionStorage.getItem('token'),
    JSON.parse(window.localStorage.getItem('authSession') || 'null')?.token,
    JSON.parse(window.sessionStorage.getItem('authSession') || 'null')?.token,
    JSON.parse(window.localStorage.getItem('session') || 'null')?.token,
    JSON.parse(window.sessionStorage.getItem('session') || 'null')?.token
  ];

  return candidates.find(Boolean) || null;
};

api.interceptors.request.use(config => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401 && typeof window !== 'undefined' && window.location.pathname !== '/login') {
      ['token', 'authSession', 'session', 'user', 'rememberDevice', 'offlineMode'].forEach(key => {
        try { window.localStorage.removeItem(key); } catch {}
        try { window.sessionStorage.removeItem(key); } catch {}
      });
      window.dispatchEvent(new Event('auth:changed'));
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
