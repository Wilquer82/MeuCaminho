const { getSaoPauloDateKey } = require('./dateKey');

// Estado de conclusão de uma lição para um usuário, incluindo o reparo
// de gravações parciais antigas.
//
// Regra de XP (idempotente):
// - Conclusão normal (nenhum registro): concede XP e grava XpEvent com
//   refType/refId da lição.
// - Parcial (só lesson.completedBy OU só user.lessonsCompleted): a
//   gravação morreu no meio, antes do XP — repara os dois lados e
//   concede o XP uma única vez.
// - Completa dos dois lados: em geral o XP já foi pago (inclusive antes
//   de existir XpEvent com referência), então NÃO concede retroativo.
//   Exceção: o reparo do PR #9 completou os dois lados sem creditar XP.
//   Esse caso é reconhecido por duas evidências juntas: (1) faltam
//   XpEvents de lição para o nº de lições concluídas e (2) o Progress
//   da categoria foi tocado recentemente (o reparo atualiza
//   lastAccessed). Aí concede uma vez e o XpEvent com referência
//   impede qualquer repetição.
// - Se já existe XpEvent com refId desta lição, nunca concede de novo.

const REPAIR_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

function isSaoPauloToday(date) {
  if (!date) return false;
  return getSaoPauloDateKey(date) === getSaoPauloDateKey();
}

// Contador diário só vale se a data dele é hoje (SP). Contador de ontem
// não pode marcar a missão de hoje como concluída.
function dailyLessonsToday(user) {
  const daily = user?.dailyLessonsCompleted;
  if (!daily || !isSaoPauloToday(daily.date)) return 0;
  return daily.count || 0;
}

function evaluateLessonCompletion({
  user,
  lesson,
  xpRefExists = false,
  lessonXpEventCount = 0,
  progress = null,
  now = new Date()
}) {
  const userId = user._id.toString();
  const lessonId = lesson._id.toString();
  const completedBy = Array.isArray(lesson.completedBy) ? lesson.completedBy : [];
  const lessonsCompleted = Array.isArray(user.lessonsCompleted) ? user.lessonsCompleted : [];

  const alreadyInLesson = completedBy.some(id => id?.toString() === userId);
  const alreadyInUser = lessonsCompleted.some(id => id?.toString() === lessonId);
  const completed = alreadyInLesson || alreadyInUser;
  const partial = alreadyInLesson !== alreadyInUser;
  const completeBoth = alreadyInLesson && alreadyInUser;

  const completedCountAfter = new Set([
    ...lessonsCompleted.map(id => id?.toString()).filter(Boolean),
    lessonId
  ]).size;
  const missingXpEvidence = !xpRefExists && lessonXpEventCount < completedCountAfter;
  const progressRecent = Boolean(
    progress?.lastAccessed &&
    now.getTime() - new Date(progress.lastAccessed).getTime() <= REPAIR_WINDOW_MS &&
    new Date(progress.lastAccessed).getTime() <= now.getTime()
  );

  const shouldGrantXp = !xpRefExists && (
    !completed ||
    partial ||
    (completeBoth && missingXpEvidence && progressRecent)
  );
  const repaired = shouldGrantXp && completed;
  const repairAvailable = repaired;

  return {
    alreadyInLesson,
    alreadyInUser,
    completed,
    partial,
    completeBoth,
    missingXpEvidence,
    progressRecent,
    shouldGrantXp,
    repaired,
    repairAvailable
  };
}

// A lição retornada já foi concluída hoje? Evidências: contador diário
// de hoje, XpEvent da lição hoje ou Progress tocado hoje (reparo).
function isCompletedToday({ user, completed, xpRefToday = false, progress = null }) {
  if (!completed) return false;
  return dailyLessonsToday(user) > 0 ||
    xpRefToday ||
    isSaoPauloToday(progress?.lastAccessed);
}

module.exports = {
  REPAIR_WINDOW_MS,
  isSaoPauloToday,
  dailyLessonsToday,
  evaluateLessonCompletion,
  isCompletedToday
};
