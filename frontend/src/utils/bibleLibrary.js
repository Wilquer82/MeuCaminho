// Lógica pura da biblioteca da Bíblia (offline, favoritos, histórico).
// Testável em node: `node --test frontend/tests/bibleLibrary.test.js`.
import { TOTAL_CHAPTERS, normalizeBookSlug } from './offlineBible.js';

// Tamanho aproximado do texto completo em JSON no IndexedDB.
// É estimativa para a interface, nunca um número exato prometido.
export const ESTIMATED_BYTES_PER_CHAPTER = 4700;

export function estimateDownloadSize(totalChapters = TOTAL_CHAPTERS) {
  const bytes = totalChapters * ESTIMATED_BYTES_PER_CHAPTER;
  const mb = bytes / (1024 * 1024);
  return { bytes, label: `~${mb.toFixed(1).replace('.', ',')} MB (estimativa)` };
}

export function formatChapters(count) {
  return Number(count || 0).toLocaleString('pt-BR');
}

// Estado de download de uma tradução a partir dos capítulos salvos.
export function downloadState(savedChapters, totalChapters = TOTAL_CHAPTERS) {
  const saved = Math.max(0, Number(savedChapters) || 0);
  if (saved >= totalChapters && totalChapters > 0) return 'complete';
  if (saved > 0) return 'partial';
  return 'none';
}

// Rótulo do seletor de tradução — nunca "Não salva offline" para uma
// tradução baixável (era o rótulo contraditório visto no teste ao vivo).
export function translationOfflineSuffix(info, totalChapters = TOTAL_CHAPTERS) {
  const state = downloadState(info?.savedChapters, totalChapters);
  if (state === 'complete') return ` • Baixada offline · ${formatChapters(totalChapters)} capítulos`;
  if (state === 'partial') {
    return ` • Download parcial · ${formatChapters(info.savedChapters)} de ${formatChapters(totalChapters)} capítulos`;
  }
  return ' • Disponível para baixar offline';
}

export function favoriteKey({ translation, bookId, chapter, verse }) {
  return `${translation}:${bookId}:${chapter}:${verse}`;
}

export function historyKey({ translation, bookId, chapter }) {
  return `${translation}:${bookId}:${chapter}`;
}

// Une favoritos do backend com os locais antigos (migração): backend
// vence em conflito, locais que só existem no aparelho são mantidos
// para serem enviados ao backend.
export function mergeFavorites(remote = [], local = []) {
  const byKey = new Map();
  for (const fav of local) {
    if (fav?.key) byKey.set(fav.key, fav);
  }
  for (const fav of remote) {
    const key = fav.key || favoriteKey(fav);
    byKey.set(key, { ...fav, key });
  }
  return [...byKey.values()].sort(
    (a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
}

export function localFavoritesToMigrate(remote = [], local = []) {
  const remoteKeys = new Set(remote.map(fav => fav.key || favoriteKey(fav)));
  return local.filter(fav => fav?.key && !remoteKeys.has(fav.key));
}

// Registra uma visualização no histórico local (dedupe + mais recente
// primeiro), com teto para não crescer sem limite no aparelho.
export function recordHistoryEntry(history = [], entry, limit = 50) {
  const key = historyKey(entry);
  const existing = history.find(item => historyKey(item) === key);
  const next = {
    ...entry,
    key,
    viewCount: (existing?.viewCount || 0) + 1,
    lastViewedAt: entry.lastViewedAt || new Date().toISOString()
  };
  return [next, ...history.filter(item => historyKey(item) !== key)].slice(0, limit);
}

export function mergeHistory(remote = [], local = [], limit = 50) {
  const byKey = new Map();
  for (const entry of [...local, ...remote]) {
    const key = entry.key || historyKey(entry);
    const current = byKey.get(key);
    if (!current || String(entry.lastViewedAt || '') > String(current.lastViewedAt || '')) {
      byKey.set(key, { ...entry, key });
    }
  }
  return [...byKey.values()]
    .sort((a, b) => String(b.lastViewedAt || '').localeCompare(String(a.lastViewedAt || '')))
    .slice(0, limit);
}

// Qual tradução abrir: a última usada se ainda existir; senão uma já
// baixada; senão ONBV (a servida de fato pela fonte); senão a primeira.
// 'nvi' legado vira 'onbv' — a fonte não serve NVI.
export function pickInitialTranslation({ stored, translations = [], downloaded = [] }) {
  const ids = translations.map(t => t.id);
  const normalizedStored = stored === 'nvi' ? 'onbv' : stored;
  if (normalizedStored && ids.includes(normalizedStored)) return normalizedStored;
  const downloadedAvailable = downloaded.find(id => ids.includes(id));
  if (downloadedAvailable) return downloadedAvailable;
  if (ids.includes('onbv')) return 'onbv';
  return ids[0] || normalizedStored || 'onbv';
}

export function verseShareText({ bookName, chapter, verse, text, translationName }) {
  const ref = `${bookName} ${chapter}:${verse}`;
  return translationName ? `"${text}"\n— ${ref} (${translationName})` : `"${text}"\n— ${ref}`;
}

// Resolve livro+capítulo ao abrir/recarregar a Bíblia.
// Prioridade: URL (?book=&chapter=) > última posição salva > estado
// atual > primeiro livro. Livro e capítulo andam SEMPRE juntos: o bug
// ao vivo era recarregar em Salmos 23 e reabrir "Gênesis 23" — o efeito
// que carregava os livros forçava o primeiro livro sem tocar no capítulo.
export function resolveBiblePosition({
  books = [],
  requestedBook,
  requestedChapter,
  lastPosition,
  currentBookId,
  currentChapter
} = {}) {
  const findBook = (id) => {
    if (!id) return null;
    const wanted = normalizeBookSlug(id);
    return books.find(book => normalizeBookSlug(book.id) === wanted) || null;
  };
  const clamp = (book, chapter) => {
    const parsed = Math.floor(Number(chapter)) || 1;
    return Math.min(Math.max(parsed, 1), Math.max(book.chapters || 1, 1));
  };

  const fromUrl = findBook(requestedBook);
  if (fromUrl) {
    return { bookId: fromUrl.id, chapter: clamp(fromUrl, requestedChapter), source: 'url' };
  }
  const fromLast = findBook(lastPosition?.bookId);
  if (fromLast) {
    return { bookId: fromLast.id, chapter: clamp(fromLast, lastPosition.chapter), source: 'last-position' };
  }
  const fromCurrent = findBook(currentBookId);
  if (fromCurrent) {
    return { bookId: fromCurrent.id, chapter: clamp(fromCurrent, currentChapter), source: 'current' };
  }
  const first = books[0];
  return first
    ? { bookId: first.id, chapter: 1, source: 'first-book' }
    : { bookId: '', chapter: 1, source: 'empty' };
}

// A leitura exibida corresponde à posição atual? Durante troca de
// livro/capítulo/tradução, `reading` pode ser o capítulo anterior até o
// novo carregar — histórico e favorito não podem usar esse estado velho.
export function isReadingForPosition(reading, { translation, bookId, chapter } = {}) {
  if (!reading || !bookId) return false;
  if (reading.bookId && normalizeBookSlug(reading.bookId) !== normalizeBookSlug(bookId)) return false;
  if (reading.chapter != null && Number(reading.chapter) !== Number(chapter)) return false;
  if (reading.translation && translation
    && String(reading.translation).toLowerCase() !== String(translation).toLowerCase()) return false;
  return true;
}

// Tempo mínimo de permanência para um capítulo entrar no histórico.
// Capítulos de passagem (navegação rápida, restauração transitória,
// troca de tradução de teste) não poluem o "Continuar lendo".
export const HISTORY_DWELL_MS = 1500;
