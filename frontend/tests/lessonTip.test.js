import test from 'node:test';
import assert from 'node:assert';
import { getLessonTip } from '../src/utils/lessonTip.js';

test('getLessonTip: subdocumento vazio do Mongo não vira dica', () => {
  assert.equal(getLessonTip({ hebrewTip: {}, greekTip: {} }), null);
  assert.equal(getLessonTip({ hebrewTip: { word: '  ', transliteration: '', meaning: '' } }), null);
  assert.equal(getLessonTip({}), null);
  assert.equal(getLessonTip(null), null);
});

test('getLessonTip: dica incompleta é ignorada, completa do outro idioma é usada', () => {
  const tip = getLessonTip({
    hebrewTip: { word: 'רחם', transliteration: '', meaning: '' },
    greekTip: { word: 'ἔλεος', transliteration: 'eleos', meaning: 'misericórdia, compaixão' }
  });
  assert.deepEqual(tip, {
    language: 'greek',
    word: 'ἔλεος',
    transliteration: 'eleos',
    meaning: 'misericórdia, compaixão'
  });
});

test('getLessonTip: hebraico completo tem prioridade e campos são aparados', () => {
  const tip = getLessonTip({
    hebrewTip: { word: ' רחם ', transliteration: ' racham ', meaning: ' compaixão, misericórdia ' },
    greekTip: { word: 'ἔλεος', transliteration: 'eleos', meaning: 'misericórdia' }
  });
  assert.deepEqual(tip, {
    language: 'hebrew',
    word: 'רחם',
    transliteration: 'racham',
    meaning: 'compaixão, misericórdia'
  });
});
