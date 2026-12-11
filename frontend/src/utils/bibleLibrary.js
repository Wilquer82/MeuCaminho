// Lógica pura da biblioteca da Bíblia (offline, favoritos, histórico).
// Testável em node: `node --test frontend/tests/bibleLibrary.test.js`.
import { TOTAL_CHAPTERS } from './offlineBible.js';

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
