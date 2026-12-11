const test = require('node:test');
const assert = require('node:assert');
const { isCompleteTip, normalizeLessonTips } = require('../utils/lessonTip');

test('isCompleteTip exige termo, transliteração e significado', () => {
  assert.equal(isCompleteTip({}), false);
  assert.equal(isCompleteTip(null), false);
  assert.equal(isCompleteTip({ word: 'רחם', transliteration: 'racham' }), false);
  assert.equal(isCompleteTip({ word: ' ', transliteration: 'racham', meaning: 'compaixão' }), false);
  assert.equal(isCompleteTip({ word: 'רחם', transliteration: 'racham', meaning: 'compaixão' }), true);
});

test('normalizeLessonTips remove dica vazia/incompleta e preserva a completa', () => {
  const lesson = {
    title: 'O Senhor é meu pastor',
    hebrewTip: {},
    greekTip: { word: 'ἔλεος', transliteration: 'eleos', meaning: 'misericórdia' }
  };
  const normalized = normalizeLessonTips(lesson);
  assert.equal('hebrewTip' in normalized, false);
  assert.deepEqual(normalized.greekTip, lesson.greekTip);
  assert.equal(normalized.title, lesson.title);
  // Não muta o objeto original.
  assert.deepEqual(lesson.hebrewTip, {});
});
