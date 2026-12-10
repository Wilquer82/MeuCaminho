import test from 'node:test';
import assert from 'node:assert';
import {
  normalizeBookSlug,
  bookCacheKey,
  countSavedChapters,
  isBookComplete,
  verifyTranslationIntegrity,
  runWithConcurrency,
  fetchWithRetry
} from '../src/utils/offlineBible.js';

test('normalizeBookSlug: 1-samuel e salmos viram ids do backend', () => {
  assert.equal(normalizeBookSlug('1-samuel'), '1samuel');
  assert.equal(normalizeBookSlug('salmos'), 'psalms');
  assert.equal(normalizeBookSlug('song-of-solomon'), 'songofsolomon');
  assert.equal(normalizeBookSlug('genesis'), 'genesis');
});

test('bookCacheKey é por livro, não um put único da Bíblia', () => {
  assert.equal(bookCacheKey('nvi', 'genesis'), 'nvi:genesis');
  assert.notEqual(bookCacheKey('nvi', 'genesis'), bookCacheKey('nvi', 'exodus'));
});

test('verifyTranslationIntegrity só marca completo com 1189 capítulos', () => {
  const books = [
    { id: 'genesis', chapters: 50 },
    { id: 'exodus', chapters: 40 }
  ];
  const partial = {
    genesis: { chapters: Object.fromEntries(Array.from({ length: 50 }, (_, i) => [i + 1, {}])) },
    exodus: { chapters: { 1: {} } }
  };
  const result = verifyTranslationIntegrity(partial, books);
  assert.equal(result.complete, false);
  assert.equal(result.totalSaved, 51);
  assert.deepEqual(result.missingBooks, ['exodus']);

  const full = {
    genesis: { chapters: Object.fromEntries(Array.from({ length: 50 }, (_, i) => [i + 1, {}])) },
    exodus: { chapters: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, {}])) }
  };
  assert.equal(verifyTranslationIntegrity(full, books).complete, true);
});

test('isBookComplete exige todos os capítulos do livro', () => {
  assert.equal(isBookComplete({ chapters: { 1: {}, 2: {} } }, 2), true);
  assert.equal(isBookComplete({ chapters: { 1: {} } }, 2), false);
  assert.equal(countSavedChapters(null), 0);
});

test('runWithConcurrency respeita o limite de 5 paralelos', async () => {
  let running = 0;
  let maxRunning = 0;
  await runWithConcurrency(Array.from({ length: 12 }, (_, i) => i), 5, async () => {
    running++;
    maxRunning = Math.max(maxRunning, running);
    await new Promise(r => setTimeout(r, 5));
    running--;
  });
  assert.ok(maxRunning <= 5, `pico de ${maxRunning} paralelos`);
  assert.equal(maxRunning, 5);
});

test('fetchWithRetry tenta 3 vezes antes de desistir', async () => {
  let calls = 0;
  await assert.rejects(fetchWithRetry(async () => { calls++; throw new Error('falhou'); }, 3, 1));
  assert.equal(calls, 3);
});
