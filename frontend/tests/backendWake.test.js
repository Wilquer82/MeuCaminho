import test from 'node:test';
import assert from 'node:assert';
import {
  healthUrlFromApiBase,
  decideGateMode,
  wakeMessage,
  WAKE_MAX_WAIT_MS
} from '../src/utils/backendWake.js';

test('healthUrlFromApiBase: health mora na raiz do backend, fora do /api', () => {
  assert.equal(
    healthUrlFromApiBase('https://meucaminhoback.onrender.com/api'),
    'https://meucaminhoback.onrender.com/health'
  );
  assert.equal(
    healthUrlFromApiBase('https://meucaminhoback.onrender.com/api/'),
    'https://meucaminhoback.onrender.com/health'
  );
  assert.equal(healthUrlFromApiBase('http://localhost:3000/api'), 'http://localhost:3000/health');
  assert.equal(healthUrlFromApiBase(''), '/health');
});

test('decideGateMode: offline nunca bloqueia (PWA com cache entra na hora)', () => {
  assert.equal(
    decideGateMode({ online: false, hasStoredSession: true, hasServiceWorkerController: true, pathname: '/' }),
    'background'
  );
  assert.equal(
    decideGateMode({ online: false, hasStoredSession: false, hasServiceWorkerController: false, pathname: '/login' }),
    'background'
  );
});

test('decideGateMode: rota estática não espera backend', () => {
  assert.equal(
    decideGateMode({ online: true, hasStoredSession: false, hasServiceWorkerController: false, pathname: '/termos' }),
    'background'
  );
  assert.equal(
    decideGateMode({ online: true, hasStoredSession: false, hasServiceWorkerController: false, pathname: '/privacidade' }),
    'background'
  );
});

test('decideGateMode: quem volta (sessão ou service worker) só espera a graça curta', () => {
  assert.equal(
    decideGateMode({ online: true, hasStoredSession: true, hasServiceWorkerController: false, pathname: '/' }),
    'grace'
  );
  assert.equal(
    decideGateMode({ online: true, hasStoredSession: false, hasServiceWorkerController: true, pathname: '/login' }),
    'grace'
  );
});

test('decideGateMode: primeiro acesso online aguarda o backend (login depende dele)', () => {
  assert.equal(
    decideGateMode({ online: true, hasStoredSession: false, hasServiceWorkerController: false, pathname: '/login' }),
    'block'
  );
});

test('wakeMessage: mensagens progressivas em pt-BR até o teto', () => {
  assert.equal(wakeMessage(0), 'Carregando…');
  assert.match(wakeMessage(5000), /Acordando o servidor/);
  assert.match(wakeMessage(30000), /Ainda acordando/);
  assert.match(wakeMessage(WAKE_MAX_WAIT_MS - 1000), /segundo plano/);
});
