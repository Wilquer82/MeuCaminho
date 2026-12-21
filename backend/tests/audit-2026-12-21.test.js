// Regressões da auditoria completa de 21/12/2026 (sem banco).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const User = require('../models/User');
const XpEvent = require('../models/XpEvent');

test('premium vencido não é premium; lifetime e vigente são', () => {
  const vencido = new User({ plan: 'premium', subscriptionExpires: new Date(Date.now() - 1000) });
  const vigente = new User({ plan: 'premium', subscriptionExpires: new Date(Date.now() + 86400000) });
  const vitalicio = new User({ plan: 'lifetime', subscriptionExpires: new Date(Date.now() - 1000) });
  const gratis = new User({ plan: 'free' });
  assert.equal(vencido.isPremium(), false);
  assert.equal(vigente.isPremium(), true);
  assert.equal(vitalicio.isPremium(), true);
  assert.equal(gratis.isPremium(), false);
});

test('XpEvent aceita refType mission/friend (celebrate idempotente)', async () => {
  for (const refType of ['mission', 'friend']) {
    const ev = new XpEvent({ user: new User()._id, amount: 5, source: 'celebrate', refType, refId: 'x' });
    await ev.validate();
  }
});

test('PWA não cacheia resposta autenticada da API', () => {
  const vite = fs.readFileSync(path.join(__dirname, '../../frontend/vite.config.js'), 'utf8');
  assert.match(vite, /urlPattern: \/\\\/api\\\/\.\*\/i,\s*\n\s*handler: 'NetworkOnly'/);
  assert.doesNotMatch(vite, /cacheName: 'api-cache'/);
});

test('compartilhamento aponta para o domínio real do app', () => {
  const share = fs.readFileSync(
    path.join(__dirname, '../../frontend/src/components/Devotional/SocialShare.jsx'), 'utf8');
  assert.doesNotMatch(share, /verbovivo\.app/);
  assert.match(share, /meucaminho\.onrender\.com/);
});

test('index.html tem OG/canonical e robots/sitemap existem', () => {
  const html = fs.readFileSync(path.join(__dirname, '../../frontend/index.html'), 'utf8');
  assert.match(html, /property="og:title"/);
  assert.match(html, /rel="canonical"/);
  assert.ok(fs.existsSync(path.join(__dirname, '../../frontend/public/robots.txt')));
  assert.ok(fs.existsSync(path.join(__dirname, '../../frontend/public/sitemap.xml')));
});
