const test = require('node:test');
const assert = require('node:assert/strict');
const { parseOsisRef, parseCrossReferences } = require('../utils/crossReferences');
const { BOOKS, bookByOsis } = require('../data/books');
const { parseReferenceQuery } = require('../utils/bibleApi');

test('catálogo tem 66 livros com OSIS/USFM únicos', () => {
  assert.equal(BOOKS.length, 66);
  assert.equal(new Set(BOOKS.map((b) => b.slug)).size, 66);
  assert.equal(new Set(BOOKS.map((b) => b.osis)).size, 66);
  assert.equal(new Set(BOOKS.map((b) => b.usfm)).size, 66);
  assert.equal(bookByOsis('Ps').slug, 'psalms');
  assert.equal(bookByOsis('1Cor').name, '1 Coríntios');
});

test('bibleApi resolve todos os slugs do catálogo', () => {
  for (const book of BOOKS) {
    const parsed = parseReferenceQuery(`${book.slug} 1:1`);
    assert.equal(parsed.bookId, book.usfm, book.slug);
  }
  assert.equal(parseReferenceQuery('1 corinthians 13:13').bookId, '1CO');
  assert.equal(parseReferenceQuery('livro-inventado 1:1'), null);
});

test('parseOsisRef: simples, intervalo e inválidos', () => {
  const simple = parseOsisRef('John.3.16');
  assert.equal(simple.book.slug, 'john');
  assert.equal(simple.verseEnd, 16);
  const range = parseOsisRef('Rom.8.35-Rom.8.39');
  assert.equal(range.verse, 35);
  assert.equal(range.verseEnd, 39);
  assert.equal(parseOsisRef('Xpto.1.1'), null);
  assert.equal(parseOsisRef('Gen.99.1'), null);
  assert.equal(parseOsisRef('Rom.8.39-Rom.8.35'), null);
  assert.equal(parseOsisRef(''), null);
});

test('parseCrossReferences: ordena por votos, ignora negativos e duplicados', () => {
  const tsv = [
    'From Verse\tTo Verse\tVotes\t#www.openbible.info CC-BY 2016-02-01',
    'John.3.16\tRom.5.8\t178',
    'John.3.16\t1John.4.9-1John.4.10\t122',
    'John.3.16\tRom.5.8\t50',
    'John.3.16\tJohn.3.15\t-4',
    'John.3.16\tXpto.1.1\t99',
    'Ps.23.1\tJohn.10.11\t80'
  ].join('\n');
  const index = parseCrossReferences(tsv);
  const refs = index.get('john:3:16');
  assert.equal(refs.length, 2);
  assert.equal(refs[0].reference, 'Romanos 5:8');
  assert.equal(refs[0].votes, 178);
  assert.equal(refs[1].reference, '1 João 4:9-10');
  assert.equal(index.get('psalms:23:1')[0].reference, 'João 10:11');
});
