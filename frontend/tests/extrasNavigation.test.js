import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  extrasItemRoute,
  requestedExtrasItem,
  theologyLessonIndexFromItemId,
  pushCrossReferenceOrigin,
  popCrossReferenceOrigin,
  crossReferenceOriginLabel
} from '../src/utils/extrasNavigation.js';

test('cartão da vitrine abre detalhe interno do módulo e do item', () => {
  assert.equal(extrasItemRoute('curiosidades', 'shalom-inteiro'), '/extras/curiosidades?item=shalom-inteiro');
  assert.equal(extrasItemRoute('teologia', 'teologia-3'), '/extras/teologia?item=teologia-3');
  assert.equal(extrasItemRoute('videos'), '/extras/videos');
  assert.equal(extrasItemRoute('desconhecido', 'x'), '/extras');
});

test('item pedido na URL é lido sem quebrar busca vazia', () => {
  assert.equal(requestedExtrasItem('?item=agape-amor-que-se-entrega'), 'agape-amor-que-se-entrega');
  assert.equal(requestedExtrasItem(''), null);
  assert.equal(requestedExtrasItem('?outro=1'), null);
});

test('id da vitrine de Teologia mapeia para a lição da trilha', () => {
  assert.equal(theologyLessonIndexFromItemId('teologia-1'), 0);
  assert.equal(theologyLessonIndexFromItemId('teologia-7'), 6);
  assert.equal(theologyLessonIndexFromItemId('outra-coisa'), -1);
  assert.equal(theologyLessonIndexFromItemId(null), -1);
});

test('voltar da referência cruzada retorna à passagem de origem', () => {
  let stack = [];
  stack = pushCrossReferenceOrigin(stack, { bookId: 'john', bookName: 'João', chapter: 3, verse: 16 });
  stack = pushCrossReferenceOrigin(stack, { bookId: 'romans', bookName: 'Romanos', chapter: 5, verse: 8 });
  const first = popCrossReferenceOrigin(stack);
  assert.equal(crossReferenceOriginLabel(first.origin), 'Romanos 5:8');
  const second = popCrossReferenceOrigin(first.stack);
  assert.equal(crossReferenceOriginLabel(second.origin), 'João 3:16');
  assert.equal(popCrossReferenceOrigin(second.stack).origin, null);
  assert.deepEqual(pushCrossReferenceOrigin([], null), []);
});

test('Extras não têm link externo nem atribuição não verificada', () => {
  const files = [
    'src/pages/AdditionalContent.jsx',
    'src/pages/AdditionalContentDetail.jsx',
    'src/data/additionalContent.js',
    'src/data/archaeologyContent.js',
    'src/data/lexiconContent.js',
    'src/data/videosContent.js'
  ];
  for (const file of files) {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /Got Questions|onlineUrl|target="_blank"|Abrir link externo|Mais em /, file);
  }
});

test('detalhe dos Extras liga Curiosidades e Teologia às telas reais', () => {
  const source = readFileSync(new URL('../src/pages/AdditionalContentDetail.jsx', import.meta.url), 'utf8');
  assert.match(source, /module === 'curiosidades'[\s\S]*<Curiosities \/>/);
  assert.match(source, /module === 'teologia'[\s\S]*<Theology \/>/);
  assert.match(source, /module === 'videos'[\s\S]*BibleProjectVideo/);
});
