// Conclusão de lição compartilhada entre Home (lição do dia) e
// Categorias (nó da trilha). Antes cada clique tratava erro do seu
// jeito — na Home, qualquer erro que não fosse 402 era engolido em
// silêncio e o usuário clicava sem nada acontecer.

export function getLessonId(lesson) {
  return lesson?._id || lesson?.id || null;
}

export function getLessonErrorMessage(err) {
  if (err?.userMessage) return err.userMessage;

  const status = err?.response?.status;
  const serverMessage = err?.response?.data?.message;

  if (status === 402) {
    return 'Esta lição faz parte do Premium.';
  }
  if (status === 401) {
    return 'Sua sessão expirou. Entre de novo para concluir a lição.';
  }
  if (status === 429) {
    return 'Muitas tentativas em pouco tempo. Aguarde um minuto e tente de novo.';
  }
  if (serverMessage) return serverMessage;
  if (err?.code === 'ECONNABORTED' || /timeout/i.test(err?.message || '')) {
    return 'A conexão demorou demais. Verifique sua internet e tente de novo.';
  }
  if (!err?.response) {
    return 'Sem conexão com o servidor. Verifique sua internet e tente de novo.';
  }
  return 'Não foi possível concluir a lição agora. Tente de novo.';
}

export async function completeLesson(apiClient, lesson) {
  const lessonId = getLessonId(lesson);
  if (!lessonId) {
    const err = new Error('Lição sem identificador');
    err.userMessage = 'Não consegui identificar esta lição. Atualize a tela e tente de novo.';
    throw err;
  }

  const { data } = await apiClient.post(`/lessons/${lessonId}/complete`);
  return data;
}

export function appendCompletedLessonId(completedIds, lessonId) {
  const ids = Array.isArray(completedIds) ? completedIds.map(String) : [];
  if (lessonId && !ids.includes(String(lessonId))) {
    ids.push(String(lessonId));
  }
  return ids;
}

// Estado exibível da lição do dia a partir da resposta de
// GET /lessons/today (completed/completedToday/repairAvailable).
// Concluída hoje sem reparo pendente não mostra botão Concluir ativo;
// com XP faltante de gravação parcial, oferece concluir/reparar.
//
// Semântica do backend: /lessons/today devolve a primeira lição ainda
// NÃO concluída da trilha. Se a missão do dia já foi cumprida com outra
// lição (dailyGoalDone), a exibida é a PRÓXIMA da trilha — o texto não
// pode chamá-la de "lição de hoje" pendente, senão contradiz o quadro
// de missões ("1 concluída hoje").
export function getLessonStatus(lesson, { dailyGoalDone = false } = {}) {
  const completedToday = Boolean(lesson?.completedToday);
  const repairAvailable = Boolean(lesson?.repairAvailable);
  const canComplete = !completedToday || repairAvailable;
  const isNextLesson = Boolean(dailyGoalDone) && canComplete && !repairAvailable && !completedToday;
  const statusText = repairAvailable
    ? `Toque para estudar e receber +${lesson?.xpReward ?? 20} XP ao concluir`
    : completedToday
      ? '✓ Lição de hoje concluída'
      : isNextLesson
        ? `✓ Missão de hoje cumprida · Próxima lição da trilha — toque para estudar · +${lesson?.xpReward ?? 20} XP`
        : `Toque para estudar · +${lesson?.xpReward ?? 20} XP ao concluir`;
  return { completedToday, repairAvailable, canComplete, isNextLesson, statusText };
}
