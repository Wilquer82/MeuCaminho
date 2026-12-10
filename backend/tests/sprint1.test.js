const test = require('node:test');
const assert = require('node:assert');
const { getSaoPauloDateKey, daysSinceEpoch } = require('../utils/dateKey');
const { recalcLevel } = require('../utils/xp');
const { normalizeBookSlug } = require('../utils/slug');
const devotionals = require('../data/devotionals');
const { getDevotionalForDate } = require('../utils/devotionalPicker');
const User = require('../models/User');

// --- Dor 1: o dia vira às 21h em BRT se usar UTC/servidor local ---
test('data de SP: 01h UTC ainda é o dia anterior em Brasília', () => {
  // 2026-01-01T01:00:00Z = 2025-12-31 22:00 em SP
  assert.equal(getSaoPauloDateKey(new Date('2026-01-01T01:00:00Z')), '2025-12-31');
  assert.equal(getSaoPauloDateKey(new Date('2026-01-01T04:00:00Z')), '2026-01-01');
});

// --- Dor 1: nível recalculado em todo ganho de XP ---
test('recalcLevel: 0 XP = nível 1, 2000 XP = nível 2, 4500 XP = nível 3', () => {
  assert.equal(recalcLevel(0), 1);
  assert.equal(recalcLevel(1999), 1);
  assert.equal(recalcLevel(2000), 2);
  assert.equal(recalcLevel(4500), 3);
});

// --- Dor 1: congelador de ofensiva é consumido em vez de zerar a streak ---
test('streak: 1 dia perdido com congelador mantém a ofensiva e consome 1', () => {
  const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
  const user = new User({
    name: 'Teste', email: 'freeze@teste.com', password: '123456',
    streak: 5, bestStreak: 5, streakFreezes: 2, lastActive: twoDaysAgo
  });
  user.applyDailyStreak();
  assert.equal(user.streak, 6);
  assert.equal(user.streakFreezes, 1);
  assert.equal(user.bestStreak, 6);
});

test('streak: 2 dias perdidos sem congelador suficiente zera a ofensiva', () => {
  const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  const user = new User({
    name: 'Teste', email: 'freeze2@teste.com', password: '123456',
    streak: 5, bestStreak: 5, streakFreezes: 1, lastActive: threeDaysAgo
  });
  user.applyDailyStreak();
  assert.equal(user.streak, 1);
  assert.equal(user.bestStreak, 5);
});

// --- Dor 2: devocional precisa rodar por muitos dias sem repetir ---
test('pool de devocionais tem pelo menos 90 entradas', () => {
  assert.ok(devotionals.length >= 90, `pool tem ${devotionals.length}`);
});

test('devocional muda a cada dia e só repete após o tamanho do pool', () => {
  const a = getDevotionalForDate(new Date('2026-12-10T12:00:00-03:00'));
  const b = getDevotionalForDate(new Date('2026-12-11T12:00:00-03:00'));
  const c = getDevotionalForDate(new Date('2026-12-12T12:00:00-03:00'));
  assert.notEqual(a.title, b.title);
  assert.notEqual(b.title, c.title);
  assert.notEqual(a.title, c.title);
  // Rodízio determinístico: mesmo dia, mesmo devocional
  assert.equal(
    getDevotionalForDate(new Date('2026-12-10T08:00:00-03:00')).title,
    getDevotionalForDate(new Date('2026-12-10T22:00:00-03:00')).title
  );
  // daysSinceEpoch coerente com a rotação
  assert.equal(daysSinceEpoch(new Date('2026-12-11T12:00:00-03:00')) - daysSinceEpoch(new Date('2026-12-10T12:00:00-03:00')), 1);
});

test('toda entrada do pool tem referência, texto, reflexão e categoria válida', () => {
  const categories = new Set(['fé', 'esperança', 'amor', 'sabedoria', 'adoração', 'gratidão']);
  for (const d of devotionals) {
    assert.ok(d.title && d.bibleReference && d.bibleText && d.reflection, `entrada sem campos: ${d.title}`);
    assert.ok(categories.has(d.category), `categoria inválida: ${d.category}`);
  }
});

// --- Dor 3: slugs normalizados (1-samuel vs 1samuel) ---
test('normalizeBookSlug: hífens e aliases viram o id do backend', () => {
  assert.equal(normalizeBookSlug('1-samuel'), '1samuel');
  assert.equal(normalizeBookSlug('salmos'), 'psalms');
  assert.equal(normalizeBookSlug('song-of-solomon'), 'songofsolomon');
  assert.equal(normalizeBookSlug('genesis'), 'genesis');
});
