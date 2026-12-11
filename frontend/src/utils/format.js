// Formatação e estado exibido (auditoria das 30 leis).
// Centraliza plural, percentual e mensagens de estado para a interface
// nunca mostrar "1 dias", "0%" com capítulos lidos ou pendência falsa.

export function formatDayCount(value) {
  const days = Math.max(0, Number(value) || 0);
  return `${days} ${days === 1 ? 'dia' : 'dias'}`;
}

export function biblePercentValue(chaptersRead, totalChapters = 1189) {
  const read = Math.max(0, Number(chaptersRead) || 0);
  const total = Math.max(1, Number(totalChapters) || 1189);
  return Math.min(100, (read / total) * 100);
}

// Largura CSS da barra de progresso: número com ponto decimal.
// Nunca usar formatBiblePercent aqui — "0,3%" é CSS inválido e a
// barra cai para a largura automática (cheia) mesmo com 3/1189.
export function bibleProgressWidth(chaptersRead, totalChapters = 1189) {
  return `${biblePercentValue(chaptersRead, totalChapters)}%`;
}

export function formatBiblePercent(chaptersRead, totalChapters = 1189) {
  const read = Math.max(0, Number(chaptersRead) || 0);
  if (read === 0) return '0%';
  const percent = biblePercentValue(read, totalChapters);
  const formatted = percent < 10
    ? percent.toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1
    })
    : Math.round(percent).toLocaleString('pt-BR');
  return `${formatted}%`;
}

export function streakNotice({ streak = 0, devotionalCompleted, lessonCompleted } = {}) {
  const days = Math.max(0, Number(streak) || 0);
  const pending = [];
  if (devotionalCompleted === false) pending.push('o devocional');
  if (lessonCompleted === false) pending.push('a lição do dia');

  if (devotionalCompleted === true && lessonCompleted === true) {
    return days > 0
      ? `🔥 Ofensiva de ${formatDayCount(days)} protegida hoje — devocional e lição concluídos.`
      : '✅ Devocional e lição concluídos hoje. Sua jornada de hoje está completa.';
  }

  if (pending.length === 1) {
    return days > 0
      ? `🔥 Ofensiva de ${formatDayCount(days)} — falta ${pending[0]} para fechar o dia.`
      : `Falta ${pending[0]} para fechar o dia.`;
  }

  if (pending.length === 2) {
    return days > 0
      ? `🔥 Ofensiva de ${formatDayCount(days)} — complete o devocional e a lição para mantê-la.`
      : 'Complete o devocional e a lição para começar sua ofensiva.';
  }

  return days > 0
    ? `🔥 Ofensiva de ${formatDayCount(days)} em andamento.`
    : 'Complete as tarefas de hoje para começar sua ofensiva.';
}

export function dailyMissionState(today) {
  if (!today) return { status: 'loading' };

  const xpToday = Number(today.xpToday) || 0;
  const lessonsToday = Number(today.lessonsCompletedToday) || 0;
  return {
    status: 'ready',
    xpToday,
    devotionalCompleted: Boolean(today.devotionalCompleted),
    lessonsToday,
    lessonCompletedToday: Boolean(today.lessonCompletedToday ?? lessonsToday > 0),
    streakToday: Number(today.streakToday) || 0
  };
}
