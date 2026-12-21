// Coleta os capítulos de um livro inteiro para o download offline.
//
// Antes, a rota do livro inteiro descartava em silêncio todo capítulo
// cuja busca falhava (Promise.allSettled sem retry): o front recebia um
// livro parcial sem saber quais capítulos faltavam, gravava parcial e a
// integridade nunca fechava — o download "travava" retomando para
// sempre. Agora: retry por capítulo e lista explícita de faltantes.

async function collectBookChapters(fetchChapter, chapterNumbers, {
  concurrency = 8,
  attempts = 3,
  retryDelayMs = 400
} = {}) {
  const chapters = [];
  const missing = [];
  let next = 0;

  async function fetchWithRetry(chapter) {
    let lastError;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        const result = await fetchChapter(chapter);
        if (!result || !Array.isArray(result.verses) || !result.verses.length) {
          throw new Error('Capítulo vazio');
        }
        return result;
      } catch (err) {
        lastError = err;
        if (attempt < attempts && retryDelayMs > 0) {
          await new Promise(resolve => setTimeout(resolve, retryDelayMs * attempt));
        }
      }
    }
    throw lastError;
  }

  async function worker() {
    while (next < chapterNumbers.length) {
      const chapter = chapterNumbers[next++];
      try {
        chapters.push(await fetchWithRetry(chapter));
      } catch {
        missing.push(chapter);
      }
    }
  }

  const workers = Array.from(
    { length: Math.max(1, Math.min(concurrency, chapterNumbers.length)) },
    worker
  );
  await Promise.all(workers);

  chapters.sort((a, b) => a.chapter - b.chapter);
  missing.sort((a, b) => a - b);
  return { chapters, missingChapters: missing };
}

module.exports = { collectBookChapters };
