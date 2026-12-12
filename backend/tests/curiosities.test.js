const test = require('node:test');
const assert = require('node:assert/strict');
const { CURIOSITY_XP, curiosities, findCuriosity } = require('../data/curiosities');
const { findWordStudy } = require('../data/wordStudies');
const { parseReferenceQuery } = require('../utils/bibleApi');

test('catálogo de curiosidades: fonte, passagem e quiz válidos', () => {
  assert.equal(CURIOSITY_XP, 10);
  assert.ok(curiosities.length >= 8);
  assert.equal(new Set(curiosities.map((c) => c.id)).size, curiosities.length);
  for (const item of curiosities) {
    assert.ok(item.title && item.summary && item.body.length >= 2, item.id);
    assert.match(item.source, /domínio público|CC-BY-SA/, item.id);
    assert.ok(parseReferenceQuery(item.passage.query), item.id);
    assert.ok(findWordStudy(item.wordStudyId), item.id);
    assert.ok(item.quiz.options.length >= 3, item.id);
    assert.ok(item.quiz.correctIndex >= 0 && item.quiz.correctIndex < item.quiz.options.length, item.id);
  }
  assert.equal(findCuriosity('nao-existe'), null);
});
