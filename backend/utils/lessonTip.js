// Normaliza as dicas de hebraico/grego de uma lição antes de responder.
//
// Lições do catálogo extra (data/lessons.js) não têm dica, mas o
// documento no Mongo pode trazer o subdocumento vazio (hebrewTip: {}),
// que o frontend tratava como dica presente e renderizava
// "Hebraico — / —". Dica incompleta (sem termo, transliteração ou
// significado) sai da resposta; dica completa passa intacta.

function isCompleteTip(tip) {
  if (!tip || typeof tip !== 'object') return false;
  return ['word', 'transliteration', 'meaning'].every(
    field => typeof tip[field] === 'string' && tip[field].trim().length > 0
  );
}

function normalizeLessonTips(lesson) {
  if (!lesson || typeof lesson !== 'object') return lesson;
  const normalized = { ...lesson };
  if (!isCompleteTip(normalized.hebrewTip)) delete normalized.hebrewTip;
  if (!isCompleteTip(normalized.greekTip)) delete normalized.greekTip;
  return normalized;
}

module.exports = { isCompleteTip, normalizeLessonTips };
