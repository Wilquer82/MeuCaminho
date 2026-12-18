// Progresso de plano derivado da leitura real (BibleReading): concluir
// os capítulos da referência da lição na tela de leitura marca a leitura
// do plano como concluída. Nenhum cronograma nem XP novo é inventado.
const { parseLessonReference } = require('./lessonPassage');

function lessonChapters(lesson) {
  const parsed = parseLessonReference(lesson?.reference);
  if (!parsed) return [];
  const bookId = parsed.book.replace(/\s+/g, '');
  const chapters = [];
  for (let chapter = parsed.startChapter; chapter <= parsed.endChapter; chapter += 1) {
    chapters.push({ bookId, chapter });
  }
  return chapters;
}

function lessonReadingTarget(lesson) {
  return lessonChapters(lesson)[0] || null;
}

function derivePlanProgress(plan, completedChapterKeys = new Set(), enrolled = false) {
  const lessons = (plan.lessons || []).map((lesson) => {
    const chapters = lessonChapters(lesson);
    const completed = chapters.length > 0
      && chapters.every(({ bookId, chapter }) => completedChapterKeys.has(`${bookId}:${chapter}`));
    return {
      _id: lesson._id,
      title: lesson.title,
      reference: lesson.reference,
      order: lesson.order,
      completed,
      readingTarget: chapters[0] || null,
      chapters
    };
  });
  const completedLessons = lessons.filter((lesson) => lesson.completed).length;
  const nextLesson = lessons.find((lesson) => !lesson.completed && lesson.readingTarget);
  return {
    _id: plan._id,
    name: plan.name,
    description: plan.description,
    type: plan.type,
    category: plan.category,
    enrolled: Boolean(enrolled),
    lessons,
    completedLessons,
    totalLessons: lessons.length,
    percentage: lessons.length ? Math.round((completedLessons / lessons.length) * 100) : 0,
    nextReading: nextLesson?.readingTarget || null
  };
}

module.exports = { lessonChapters, lessonReadingTarget, derivePlanProgress };
