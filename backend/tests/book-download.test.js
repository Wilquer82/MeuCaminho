const test = require('node:test');
const assert = require('node:assert');
const { collectBookChapters } = require('../utils/bookDownload');

test('livro inteiro: capítulo que falha uma vez é recuperado no retry', async () => {
  const attempts = new Map();
  const fetchChapter = async (chapter) => {
    const count = (attempts.get(chapter) || 0) + 1;
    attempts.set(chapter, count);
    if (chapter === 2 && count === 1) throw new Error('fonte caiu');
    return { chapter, verses: [{ verse: 1, text: 'x' }] };
  };
  const { chapters, missingChapters } = await collectBookChapters(
    fetchChapter, [1, 2, 3], { retryDelayMs: 0 }
  );
  assert.deepEqual(chapters.map(c => c.chapter), [1, 2, 3]);
  assert.deepEqual(missingChapters, []);
});

test('livro inteiro: capítulo impossível vira faltante explícito, não some', async () => {
  const fetchChapter = async (chapter) => {
    if (chapter === 2) throw new Error('fonte fora');
    if (chapter === 3) return { chapter, verses: [] };
    return { chapter, verses: [{ verse: 1, text: 'x' }] };
  };
  const { chapters, missingChapters } = await collectBookChapters(
    fetchChapter, [1, 2, 3, 4], { retryDelayMs: 0 }
  );
  assert.deepEqual(chapters.map(c => c.chapter), [1, 4]);
  assert.deepEqual(missingChapters, [2, 3]);
});

test('livro inteiro: concorrência limitada e ordem por capítulo', async () => {
  let running = 0;
  let peak = 0;
  const fetchChapter = async (chapter) => {
    running++;
    peak = Math.max(peak, running);
    await new Promise(resolve => setTimeout(resolve, 2));
    running--;
    return { chapter, verses: [{ verse: 1, text: 'x' }] };
  };
  const numbers = Array.from({ length: 30 }, (_, i) => i + 1);
  const { chapters } = await collectBookChapters(fetchChapter, numbers, { concurrency: 8, retryDelayMs: 0 });
  assert.ok(peak <= 8, `pico ${peak}`);
  assert.deepEqual(chapters.map(c => c.chapter), numbers);
});
