// Progresso de plano derivado da leitura real (BibleReading): concluir
// os capítulos da referência da lição na tela de leitura marca a leitura
// do plano como concluída. Nenhum cronograma nem XP novo é inventado.
const { parseLessonReference } = require('./lessonPassage');

const PLAN_CATEGORIES = [
  'pentateuco', 'juizes', 'poeticos', 'profetas',
  'evangelhos', 'cartas', 'apocalipse', 'teologia'
];

// Planos antigos em produção foram gravados com a lição de OUTRO plano
// (seed antigo ligava por posição na lista, sem olhar a categoria:
// "7 dias com os Salmos" mostrava Gênesis 12). A categoria do plano é a
// fonte da verdade; se ela não estiver gravada, o nome do plano a
// identifica de forma determinística. Nada de cronograma inventado: as
// leituras são as lições reais do catálogo naquela categoria.
const NAME_CATEGORY_HINTS = [
  [/salmo/, 'poeticos'],
  [/evangelho/, 'evangelhos'],
  [/genesis|pentateuco/, 'pentateuco'],
  [/apocalipse/, 'apocalipse'],
  [/teologia/, 'teologia'],
  [/profeta/, 'profetas'],
  [/juizes|rute/, 'juizes'],
  [/carta|atos/, 'cartas']
];

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function planCategory(plan) {
  if (PLAN_CATEGORIES.includes(plan?.category)) return plan.category;
  const name = normalizeText(plan?.name);
  const hint = NAME_CATEGORY_HINTS.find(([pattern]) => pattern.test(name));
  return hint ? hint[1] : null;
}

function sortLessons(lessons) {
  return [...lessons].sort((a, b) => (
    (a.unit || 1) - (b.unit || 1) || (a.order || 0) - (b.order || 0)
  ));
}

// Leituras reais do plano: lições do catálogo na categoria do plano.
// Sem categoria identificável (ou catálogo vazio nela), mantém as
// lições gravadas no plano, como antes.
function resolvePlanLessons(plan, catalogLessons = []) {
  const category = planCategory(plan);
  if (category && catalogLessons.length) {
    const fromCatalog = sortLessons(
      catalogLessons.filter((lesson) => lesson.category === category)
    );
    if (fromCatalog.length) return fromCatalog;
  }
  return sortLessons(plan.lessons || []);
}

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

function derivePlanProgress(plan, completedChapterKeys = new Set(), enrolled = false, catalogLessons = []) {
  const lessons = resolvePlanLessons(plan, catalogLessons).map((lesson) => {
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
    category: planCategory(plan) || plan.category,
    enrolled: Boolean(enrolled),
    lessons,
    completedLessons,
    totalLessons: lessons.length,
    percentage: lessons.length ? Math.round((completedLessons / lessons.length) * 100) : 0,
    nextReading: nextLesson?.readingTarget || null
  };
}

module.exports = {
  lessonChapters,
  lessonReadingTarget,
  derivePlanProgress,
  planCategory,
  resolvePlanLessons
};
