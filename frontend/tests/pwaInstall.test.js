import test from 'node:test';
import assert from 'node:assert';
import {
  isStandaloneDisplay,
  isIosSafari,
  shouldShowInstallBanner,
  DISMISS_COOLDOWN_MS
} from '../src/utils/pwaInstall.js';

const matchMediaFor = modes => query => ({
  matches: modes.some(mode => query === `(display-mode: ${mode})`)
});

test('standalone: modos de app instalado contam, aba do navegador não', () => {
  assert.equal(isStandaloneDisplay(matchMediaFor(['standalone']), {}), true);
  assert.equal(isStandaloneDisplay(matchMediaFor(['minimal-ui']), {}), true);
  assert.equal(isStandaloneDisplay(matchMediaFor(['fullscreen']), {}), true);
  assert.equal(isStandaloneDisplay(matchMediaFor(['browser']), {}), false);
  assert.equal(isStandaloneDisplay(matchMediaFor([]), { standalone: true }), true); // iOS
  assert.equal(isStandaloneDisplay(null, {}), false);
});

test('banner não aparece para quem já instalou (standalone ou registro)', () => {
  const base = { hasPrompt: true, iosSafari: false, dismissedAt: null, now: 1000 };
  assert.equal(shouldShowInstallBanner({ ...base, standalone: true }), false);
  assert.equal(shouldShowInstallBanner({ ...base, installedRecorded: true }), false);
});

test('banner só com prompt nativo ou iOS Safari; sem prompt não importuna', () => {
  const base = { standalone: false, installedRecorded: false, dismissedAt: null, now: 1000 };
  assert.equal(shouldShowInstallBanner({ ...base, hasPrompt: true, iosSafari: false }), true);
  assert.equal(shouldShowInstallBanner({ ...base, hasPrompt: false, iosSafari: true }), true);
  // Já instalado numa aba do Chrome / navegador sem suporte: sem prompt, sem banner.
  assert.equal(shouldShowInstallBanner({ ...base, hasPrompt: false, iosSafari: false }), false);
});

test('banner respeita dispensa de 7 dias e volta depois', () => {
  const now = 10 * DISMISS_COOLDOWN_MS;
  const base = { hasPrompt: true, iosSafari: false, now };
  assert.equal(shouldShowInstallBanner({ ...base, dismissedAt: now - 1000 }), false);
  assert.equal(shouldShowInstallBanner({ ...base, dismissedAt: now - DISMISS_COOLDOWN_MS - 1 }), true);
});

test('isIosSafari separa Safari de Chrome/Firefox no iPhone', () => {
  assert.equal(isIosSafari('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'), true);
  assert.equal(isIosSafari('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1'), false);
  assert.equal(isIosSafari('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36'), false);
});
