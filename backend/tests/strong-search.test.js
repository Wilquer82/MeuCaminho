const test = require('node:test');
const assert = require('node:assert/strict');
const { parseStrongCode, searchDictionary } = require('../utils/wordStudySource');

test('parseStrongCode aceita H/G e recusa o resto', () => {
  assert.deepEqual(parseStrongCode('h2617'), { code: 'H2617', language: 'Hebraico' });
  assert.deepEqual(parseStrongCode(' G26 '), { code: 'G26', language: 'Grego' });
  assert.equal(parseStrongCode('X1'), null);
  assert.equal(parseStrongCode('H0'), null);
  assert.equal(parseStrongCode('chesed'), null);
  assert.equal(parseStrongCode(''), null);
});

const hebrew = {
  H2617: { lemma: 'חֵסֵד', xlit: 'chêçêd', pron: "kheh'-sed", strongs_def: 'kindness', kjv_def: 'mercy' },
  H7965: { lemma: 'שָׁלוֹם', xlit: 'shâlôwm', strongs_def: 'peace', kjv_def: 'peace' },
  H7307: { lemma: 'רוּחַ', xlit: 'rûwach', strongs_def: 'wind, spirit', kjv_def: 'spirit' }
};
const greek = {
  G26: { lemma: 'ἀγάπη', translit: 'agápē', strongs_def: 'love', kjv_def: 'love' },
  G25: { lemma: 'ἀγαπάω', translit: 'agapáō', strongs_def: 'to love', kjv_def: 'love' }
};

test('busca por transliteração aceita a grafia comum', () => {
  assert.equal(searchDictionary(hebrew, 'Hebraico', 'chesed')[0].strong, 'H2617');
  assert.equal(searchDictionary(hebrew, 'Hebraico', 'shalom')[0].strong, 'H7965');
  assert.equal(searchDictionary(hebrew, 'Hebraico', 'ruach')[0].strong, 'H7307');
  assert.equal(searchDictionary(greek, 'Grego', 'agape')[0].strong, 'G26');
  assert.deepEqual(searchDictionary(hebrew, 'Hebraico', 'xyz'), []);
  assert.deepEqual(searchDictionary(hebrew, 'Hebraico', 'ch'), []);
});
