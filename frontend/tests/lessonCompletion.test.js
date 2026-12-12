import test from 'node:test';
import assert from 'node:assert';
import {
  appendCompletedLessonId,
  completeLesson,
  getLessonErrorMessage,
  getLessonId,
  getLessonStatus
} from '../src/utils/lessonCompletion.js';

test('getLessonId aceita _id do Mongo e id genérico', () => {
  assert.equal(getLessonId({ _id: 'abc' }), 'abc');
  assert.equal(getLessonId({ id: 'xyz' }), 'xyz');
  assert.equal(getLessonId(null), null);
  assert.equal(getLessonId({}), null);
});

test('completeLesson chama a rota certa e devolve os dados', async () => {
  const calls = [];
  const apiClient = {
    post: async (url) => {
      calls.push(url);
      return { data: { success: true, xpEarned: 20, newXp: 215 } };
    }
  };

  const data = await completeLesson(apiClient, { _id: 'licao-1' });
  assert.deepEqual(calls, ['/lessons/licao-1/complete']);
  assert.equal(data.xpEarned, 20);
});

test('completeLesson sem id falha com mensagem visível, sem chamar a API', async () => {
  let called = false;
  const apiClient = { post: async () => { called = true; } };

  await assert.rejects(
    completeLesson(apiClient, { title: 'Sem id' }),
    (err) => {
      assert.match(getLessonErrorMessage(err), /identificar esta lição/);
      return true;
    }
  );
  assert.equal(called, false);
});

test('getLessonErrorMessage nunca deixa o erro silencioso', () => {
  assert.match(
    getLessonErrorMessage({ response: { status: 500, data: { message: 'Erro no servidor' } } }),
    /Erro no servidor/
  );
  assert.match(
    getLessonErrorMessage({ response: { status: 429, data: {} } }),
    /Muitas tentativas/
  );
  assert.match(getLessonErrorMessage(new Error('Network Error')), /Sem conexão/);
  assert.match(
    getLessonErrorMessage({ code: 'ECONNABORTED', message: 'timeout' }),
    /demorou demais/
  );
});

test('appendCompletedLessonId não duplica a lição concluída', () => {
  assert.deepEqual(appendCompletedLessonId(['a'], 'b'), ['a', 'b']);
  assert.deepEqual(appendCompletedLessonId(['a', 'b'], 'b'), ['a', 'b']);
  assert.deepEqual(appendCompletedLessonId(null, 'a'), ['a']);
});

test('getLessonStatus: pendente pode concluir, concluída hoje não, reparo pode', () => {
  const pending = getLessonStatus({ xpReward: 20 });
  assert.equal(pending.canComplete, true);
  assert.match(pending.statusText, /Toque para estudar/);

  const done = getLessonStatus({ xpReward: 20, completedToday: true });
  assert.equal(done.canComplete, false);
  assert.match(done.statusText, /concluída/);

  const repair = getLessonStatus({ xpReward: 20, completedToday: true, repairAvailable: true });
  assert.equal(repair.canComplete, true);
  assert.match(repair.statusText, /estudar e receber \+20 XP/);
});

test('getLessonStatus: missão do dia cumprida, lição exibida é a próxima da trilha', () => {
  // /lessons/today devolve a primeira não concluída: com outra lição já
  // feita hoje, o cartão não pode parecer pendência da missão do dia.
  const next = getLessonStatus({ xpReward: 20 }, { dailyGoalDone: true });
  assert.equal(next.canComplete, true);
  assert.equal(next.isNextLesson, true);
  assert.match(next.statusText, /Missão de hoje cumprida/);
  assert.match(next.statusText, /Próxima lição da trilha/);

  const pending = getLessonStatus({ xpReward: 20 }, { dailyGoalDone: false });
  assert.equal(pending.isNextLesson, false);
  assert.match(pending.statusText, /Toque para estudar/);

  const done = getLessonStatus(
    { xpReward: 20, completedToday: true },
    { dailyGoalDone: true }
  );
  assert.equal(done.isNextLesson, false);
  assert.equal(done.canComplete, false);
  assert.match(done.statusText, /Lição de hoje concluída/);
});
