import test from 'node:test';
import assert from 'node:assert';
import { getLessonStatus } from '../src/utils/lessonCompletion.js';
import { findVideoForReading } from '../src/data/bibleProjectVideos.js';

// Fluxo novo: tocar na lição abre o estudo; o texto do cartão convida
// a estudar, e concluir (+XP) é o botão explícito dentro do estudo.
test('cartão da lição convida a estudar, não a concluir no toque', () => {
  const pending = getLessonStatus({ xpReward: 20 });
  assert.match(pending.statusText, /Toque para estudar/);
  assert.doesNotMatch(pending.statusText, /Toque para concluir/);

  const next = getLessonStatus({ xpReward: 20 }, { dailyGoalDone: true });
  assert.match(next.statusText, /Próxima lição da trilha — toque para estudar/);

  const repair = getLessonStatus({ xpReward: 20, completedToday: true, repairAvailable: true });
  assert.equal(repair.canComplete, true);
  assert.match(repair.statusText, /Toque para estudar e receber \+20 XP/);
});

test('vídeo BibleProject contextual resolve pelas passagens das lições', () => {
  assert.equal(findVideoForReading('psalms', 23)?.book, 'psalms');
  assert.equal(findVideoForReading('genesis', 1)?.book, 'genesis');
  assert.equal(findVideoForReading('genesis', 15)?.book, 'genesis');
  assert.equal(findVideoForReading('john', 1)?.book, 'john');
  assert.equal(findVideoForReading('romans', 8)?.book, 'romans');
  assert.equal(findVideoForReading('matthew', 5)?.book, 'matthew');
  // Sem vídeo verificado para a passagem: nenhum extra é exibido.
  assert.equal(findVideoForReading('isaiah', 6), null);
  assert.equal(findVideoForReading('revelation', 21), null);
  assert.equal(findVideoForReading(null, 1), null);
});
