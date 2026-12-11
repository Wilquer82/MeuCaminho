import test from 'node:test';
import assert from 'node:assert/strict';
import {
  biblePercentValue,
  bibleProgressWidth,
  dailyMissionState,
  formatBiblePercent,
  formatDayCount,
  streakNotice
} from '../src/utils/format.js';

test('plural de dias: 1 dia, demais dias', () => {
  assert.equal(formatDayCount(0), '0 dias');
  assert.equal(formatDayCount(1), '1 dia');
  assert.equal(formatDayCount(2), '2 dias');
  assert.equal(formatDayCount(undefined), '0 dias');
});

test('percentual da Bíblia não esconde leitura menor que 1%', () => {
  assert.equal(formatBiblePercent(0, 1189), '0%');
  assert.equal(formatBiblePercent(3, 1189), '0,3%');
  assert.equal(formatBiblePercent(119, 1189), '10%');
  assert.equal(formatBiblePercent(1189, 1189), '100%');
  assert.ok(biblePercentValue(3, 1189) > 0);
});

test('largura da barra é CSS válido e proporcional, sem vírgula decimal', () => {
  // Regressão: width "0,3%" é inválido e a barra aparecia cheia.
  assert.equal(bibleProgressWidth(0, 1189), '0%');
  assert.match(bibleProgressWidth(3, 1189), /^0\.25\d*%$/);
  assert.ok(!bibleProgressWidth(3, 1189).includes(','));
  assert.equal(bibleProgressWidth(1189, 1189), '100%');
});

test('aviso de ofensiva é coerente com o que já foi concluído', () => {
  assert.match(
    streakNotice({ streak: 1, devotionalCompleted: true, lessonCompleted: true }),
    /1 dia protegida hoje/
  );
  assert.match(
    streakNotice({ streak: 1, devotionalCompleted: true, lessonCompleted: false }),
    /falta a lição do dia/
  );
  assert.match(
    streakNotice({ streak: 2, devotionalCompleted: false, lessonCompleted: false }),
    /complete o devocional e a lição/
  );
});

test('estado inicial das missões é loading, sem zeros nem pendências falsas', () => {
  assert.deepEqual(dailyMissionState(null), { status: 'loading' });
  assert.deepEqual(dailyMissionState(undefined), { status: 'loading' });
  assert.equal(dailyMissionState({ xpToday: 0 }).status, 'ready');
});
