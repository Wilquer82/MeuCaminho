// Funções puras do download offline da Bíblia (sem window/IndexedDB).
// Testáveis em node: `node --test frontend/tests/offline.test.js`.
export const TOTAL_CHAPTERS = 1189;

// Normaliza slugs vindos de fontes externas para o formato do backend
// (ex.: '1-samuel' -> '1samuel', 'salmos' -> 'psalms').
const SLUG_ALIASES = {
  salmos: 'psalms',
  'song-of-solomon': 'songofsolomon',
  cantares: 'songofsolomon'
};

export function normalizeBookSlug(slug) {
  if (!slug) return slug;
  const cleaned = String(slug).trim().toLowerCase().replace(/-/g, '');
  return SLUG_ALIASES[cleaned] || SLUG_ALIASES[String(slug).trim().toLowerCase()] || cleaned;
}

// Chave por livro no IndexedDB: um put por livro, nunca um put único
// com a Bíblia inteira (o bug da Dor 3).
export function bookCacheKey(translation, bookId) {
  return `${translation}:${normalizeBookSlug(bookId)}`;
}

export function countSavedChapters(bookCache) {
  if (!bookCache || !bookCache.chapters) return 0;
  return Object.keys(bookCache.chapters).length;
}

export function isBookComplete(bookCache, expectedChapters) {
  return countSavedChapters(bookCache) >= expectedChapters;
}

// Verifica a integridade do download: soma capítulos salvos por livro
// e compara com o total esperado (1189). Só marca "Disponível Offline"
// quando bate.
export function verifyTranslationIntegrity(savedByBook, books) {
  const totalExpected = books.reduce((sum, book) => sum + (book.chapters || 0), 0);
  const totalSaved = books.reduce(
    (sum, book) => sum + countSavedChapters(savedByBook[normalizeBookSlug(book.id)]),
    0
  );
  const missingBooks = books
    .filter(book => !isBookComplete(savedByBook[normalizeBookSlug(book.id)], book.chapters))
    .map(book => book.id);
  return {
    totalExpected,
    totalSaved,
    complete: totalSaved >= totalExpected && totalExpected > 0,
    missingBooks
  };
}

// Capítulos que faltam num livro dado o que já está salvo (retomada):
// o fallback baixa só estes, nunca pula capítulo que o progresso antigo
// dizia ter mas o cache não tem.
export function missingChapterNumbers(book, chaptersByNumber = {}) {
  const missing = [];
  for (let n = 1; n <= (book?.chapters || 0); n++) {
    const saved = chaptersByNumber[n] || chaptersByNumber[String(n)];
    if (!saved || !Array.isArray(saved.verses) || !saved.verses.length) missing.push(n);
  }
  return missing;
}

// Mescla capítulos já salvos com os recém-baixados sem perder nenhum:
// antes, retomar um livro parcial sobrescrevia o registro só com os
// capítulos novos e o download nunca completava.
export function mergeBookChapters(existingChapters = {}, fetchedChapters = {}) {
  return { ...(existingChapters || {}), ...(fetchedChapters || {}) };
}

// Estado de download a partir da integridade real do cache (não do
// registro de progresso, que pode estar velho).
export function downloadStateFromIntegrity(integrity) {
  if (!integrity || !integrity.totalExpected) {
    return { complete: false, partial: false, percent: 0 };
  }
  const percent = Math.min(100, Math.round((integrity.totalSaved / integrity.totalExpected) * 100));
  return {
    complete: Boolean(integrity.complete),
    partial: !integrity.complete && integrity.totalSaved > 0,
    percent
  };
}

// Executa tarefas em paralelo com concorrência limitada.
export async function runWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function runOne() {
    while (next < items.length) {
      const index = next++;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, runOne));
  return results;
}

// Retry simples com backoff para um capítulo que falhou na rede.
export async function fetchWithRetry(fn, attempts = 3, delayMs = 500) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < attempts) await new Promise(r => setTimeout(r, delayMs * attempt));
    }
  }
  throw lastError;
}
