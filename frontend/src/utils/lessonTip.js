// Dica de hebraico/grego da lição do dia.
//
// Causa do "Hebraico — / —" visto ao vivo: lições do catálogo extra
// (backend/data/lessons.js) não têm dica, mas o documento no Mongo pode
// trazer o subdocumento vazio (hebrewTip: {}), que é truthy. O cartão
// renderizava os campos vazios. Aqui a dica só existe se termo,
// transliteração e significado estiverem preenchidos — sem inventar
// termo nem significado fora do catálogo do repo.

function completeTip(tip) {
  if (!tip || typeof tip !== 'object') return null;
  const word = typeof tip.word === 'string' ? tip.word.trim() : '';
  const transliteration = typeof tip.transliteration === 'string' ? tip.transliteration.trim() : '';
  const meaning = typeof tip.meaning === 'string' ? tip.meaning.trim() : '';
  if (!word || !transliteration || !meaning) return null;
  return { word, transliteration, meaning };
}

// Devolve uma única dica completa (hebraico primeiro, como o cartão
// já priorizava) ou null quando a lição não tem dica completa.
export function getLessonTip(lesson) {
  if (!lesson) return null;
  const hebrew = completeTip(lesson.hebrewTip);
  if (hebrew) return { language: 'hebrew', ...hebrew };
  const greek = completeTip(lesson.greekTip);
  if (greek) return { language: 'greek', ...greek };
  return null;
}
