import test from 'node:test';
import assert from 'node:assert';
import {
  AUTH_SESSION_KEYS,
  clearAuthStorage,
  isSessionEpochCurrent
} from '../src/utils/authSession.js';

function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
    has: (key) => data.has(key)
  };
}

test('logout apaga a sessão do localStorage e do sessionStorage', () => {
  const local = fakeStorage({
    token: 'tok',
    user: '{}',
    authSession: '{}',
    session: '{}',
    rememberDevice: 'true',
    offlineMode: 'true',
    lastSync: '123',
    theme: 'dark'
  });
  const session = fakeStorage({ token: 'tok', user: '{}', authSession: '{}' });

  clearAuthStorage([local, session]);

  for (const key of AUTH_SESSION_KEYS) {
    assert.equal(local.has(key), false, `localStorage ainda tem ${key}`);
    assert.equal(session.has(key), false, `sessionStorage ainda tem ${key}`);
  }
  // Preferências que não são sessão sobrevivem ao logout.
  assert.equal(local.getItem('theme'), 'dark');
});

test('sync iniciado antes do logout não é mais a sessão atual', () => {
  assert.equal(isSessionEpochCurrent(3, 3), true);
  assert.equal(isSessionEpochCurrent(3, 4), false);
});
