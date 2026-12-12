// Passagem da lição (tela de estudo antes de concluir): parsing da
// referência em português, busca ARC 1911 parametrizada, fallback
// Midvash/ONBV e indisponibilidade honesta sem inventar texto.
const test = require('node:test');
const assert = require('node:assert');
const { parseLessonReference, fetchLessonPassage } = require('../utils/lessonPassage');
const { lessons } = require('../data/lessons');

const realFetch = global.fetch;
test.afterEach(() => { global.fetch = realFetch; });

test('parseLessonReference entende o catálogo inteiro, inclusive entre capítulos', () => {
  for (const lesson of lessons) {
    assert.ok(parseLessonReference(lesson.reference), lesson.reference);
  }
  assert.deepEqual(parseLessonReference('Gênesis 1:1-2:3'), {
    book: 'genesis', startChapter: 1, startVerse: 1, endChapter: 2, endVerse: 3
  });
  assert.deepEqual(parseLessonReference('Salmo 23:1-6'), {
    book: 'psalms', startChapter: 23, startVerse: 1, endChapter: 23, endVerse: 6
  });
  assert.equal(parseLessonReference('Livro Inventado 1:1'), null);
  assert.equal(parseLessonReference(''), null);
});

test('fetchLessonPassage busca ARC 1911 e filtra o intervalo', async () => {
  const urls = [];
  global.fetch = (url) => {
    urls.push(String(url));
    return Promise.resolve({
      ok: true,
      json: async () => ({
        verses: [
          { verse: 1, text: 'O Senhor é o meu pastor, nada me faltará.' },
          { verse: 2, text: 'Deitar-me faz em verdes pastos.' },
          { verse: 7, text: 'Fora do intervalo.' }
        ]
      })
    });
  };
  const passage = await fetchLessonPassage('Salmo 23:1-6');
  assert.deepEqual(urls, ['https://bible-api.com/data/arc1911/PSA/23']);
  assert.equal(passage.status, 'ok');
  assert.equal(passage.translation, 'arc1911');
  assert.equal(passage.book, 'psalms');
  assert.equal(passage.chapter, 23);
  assert.deepEqual(passage.verses.map((v) => v.verse), [1, 2]);
});

test('fetchLessonPassage atravessa capítulos (Gênesis 1:1-2:3)', async () => {
  global.fetch = (url) => {
    const chapter = Number(String(url).split('/').pop());
    return Promise.resolve({
      ok: true,
      json: async () => ({
        verses: chapter === 1
          ? [{ verse: 31, text: 'E viu Deus tudo quanto tinha feito.' }]
          : [
            { verse: 1, text: 'Assim os céus e a terra foram acabados.' },
            { verse: 3, text: 'E abençoou Deus o dia sétimo.' },
            { verse: 4, text: 'Fora do intervalo.' }
          ]
      })
    });
  };
  const passage = await fetchLessonPassage('Gênesis 1:1-2:3');
  assert.equal(passage.status, 'ok');
  assert.deepEqual(
    passage.verses.map((v) => `${v.chapter}:${v.verse}`),
    ['1:31', '2:1', '2:3']
  );
});

test('fonte principal fora do ar cai para Midvash/ONBV rotulado', async () => {
  global.fetch = (url) => {
    if (String(url).includes('bible-api.com')) {
      return Promise.resolve({ ok: false, status: 503 });
    }
    return Promise.resolve({
      ok: true,
      json: async () => ({ data: { verse: 1, verses: ['No princípio era o Verbo.'] } })
    });
  };
  const passage = await fetchLessonPassage('João 1:1-14');
  assert.equal(passage.status, 'ok');
  assert.equal(passage.translation, 'onbv');
  assert.match(passage.translationName, /ONBV/);
  assert.equal(passage.verses.length, 1);
});

test('sem fonte, passagem indisponível honesta (sem texto inventado)', async () => {
  global.fetch = () => Promise.resolve({ ok: false, status: 503 });
  const passage = await fetchLessonPassage('Romanos 8:35-39');
  assert.equal(passage.status, 'unavailable');
  assert.deepEqual(passage.verses, []);
  assert.equal(passage.translation, null);
});
