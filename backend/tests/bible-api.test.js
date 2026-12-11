// bible-api.com parametrizada: parsing da referência e filtro de versículos.
// Regressão de 11/12/2026: a User Input API dava 404 na ARC 1911 para a
// maioria dos livros; a URL certa é /data/arc1911/LIVRO/CAP.
const test = require('node:test');
const assert = require('node:assert');
const { parseReferenceQuery, fetchArc1911Passage, BOOK_IDS } = require('../utils/bibleApi');
const { wordStudies } = require('../data/wordStudies');
const { reviewStudies } = require('../data/reviewStudies');

const realFetch = global.fetch;
test.afterEach(() => { global.fetch = realFetch; });

test('parseReferenceQuery entende versículo, intervalo e capítulo inteiro', () => {
  assert.deepEqual(parseReferenceQuery('numbers 6:26'), { bookId: 'NUM', chapter: 6, from: 26, to: 26 });
  assert.deepEqual(parseReferenceQuery('genesis 1:1-5'), { bookId: 'GEN', chapter: 1, from: 1, to: 5 });
  assert.deepEqual(parseReferenceQuery('psalms 23'), { bookId: 'PSA', chapter: 23, from: null, to: null });
  assert.deepEqual(parseReferenceQuery('1 corinthians 13:13'), { bookId: '1CO', chapter: 13, from: 13, to: 13 });
  assert.equal(parseReferenceQuery('livro inventado 1:1'), null);
  assert.equal(parseReferenceQuery(''), null);
});

test('todo o catálogo (palavras + Review) resolve no mapa de livros', () => {
  for (const word of wordStudies) {
    assert.ok(parseReferenceQuery(word.example.bibleApiQuery), word.id);
  }
  for (const study of reviewStudies) {
    assert.ok(parseReferenceQuery(study.passage.bibleApiQuery), study.id);
  }
  assert.ok(Object.keys(BOOK_IDS).length >= 14);
});

test('fetchArc1911Passage usa /data/arc1911 e filtra os versículos pedidos', async () => {
  let requestedUrl = null;
  global.fetch = (url) => {
    requestedUrl = String(url);
    return Promise.resolve({
      ok: true,
      json: async () => ({
        verses: [
          { verse: 24, text: 'O Senhor te abençoe e te guarde;' },
          { verse: 25, text: 'O Senhor faça resplandecer o seu rosto sobre ti;' },
          { verse: 26, text: 'O Senhor sobre ti levante o seu rosto, e te dê a paz.' }
        ]
      })
    });
  };
  const verses = await fetchArc1911Passage('numbers 6:26');
  assert.equal(requestedUrl, 'https://bible-api.com/data/arc1911/NUM/6');
  assert.deepEqual(verses, [{ verse: 26, text: 'O Senhor sobre ti levante o seu rosto, e te dê a paz.' }]);
});

test('fetchArc1911Passage propaga falha da fonte (fallback é de quem chama)', async () => {
  global.fetch = () => Promise.resolve({ ok: false, status: 404 });
  await assert.rejects(() => fetchArc1911Passage('genesis 1:1'), /404/);
  await assert.rejects(() => fetchArc1911Passage('livro inventado 1:1'), /fora do mapa/);
});
