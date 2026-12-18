import test from 'node:test';
import assert from 'node:assert/strict';
import {
  notificationSupport,
  shouldShowPrompt,
  formatReminderTime
} from '../src/utils/notificationState.js';

const baseEnv = {
  hasNotification: true,
  hasServiceWorker: true,
  hasPushManager: true,
  isIos: false,
  isStandalone: false
};

test('suporte: iOS sem instalar pede tela de início; sem PushManager não suporta', () => {
  assert.equal(notificationSupport(baseEnv), 'supported');
  assert.equal(notificationSupport({ ...baseEnv, isIos: true }), 'ios-needs-install');
  assert.equal(
    notificationSupport({ ...baseEnv, isIos: true, isStandalone: true }),
    'supported'
  );
  assert.equal(notificationSupport({ ...baseEnv, hasPushManager: false }), 'unsupported');
});

test('cartão só no momento certo e respeita cooldown do "agora não"', () => {
  const now = Date.now();
  const base = {
    support: 'supported',
    permission: 'default',
    subscribed: false,
    installed: false,
    completedSomethingToday: false,
    dismissedAt: null,
    now
  };
  // Nem instalado nem concluiu: não pede.
  assert.equal(shouldShowPrompt(base), false);
  // Instalado ou concluiu algo: pede.
  assert.equal(shouldShowPrompt({ ...base, installed: true }), true);
  assert.equal(shouldShowPrompt({ ...base, completedSomethingToday: true }), true);
  // Já decidiu a permissão ou já assinou: não pede de novo.
  assert.equal(shouldShowPrompt({ ...base, installed: true, permission: 'granted' }), false);
  assert.equal(shouldShowPrompt({ ...base, installed: true, permission: 'denied' }), false);
  assert.equal(shouldShowPrompt({ ...base, installed: true, subscribed: true }), false);
  // "Agora não" ontem: silêncio; há 8 dias: pode voltar.
  assert.equal(
    shouldShowPrompt({ ...base, installed: true, dismissedAt: now - 86400000 }),
    false
  );
  assert.equal(
    shouldShowPrompt({ ...base, installed: true, dismissedAt: now - 8 * 86400000 }),
    true
  );
});

test('horário formatado para a tela', () => {
  assert.equal(formatReminderTime(20, 0), '20h');
  assert.equal(formatReminderTime(12, 30), '12h30');
});
