import { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  normalizeBookSlug,
  bookCacheKey,
  countSavedChapters,
  verifyTranslationIntegrity,
  runWithConcurrency,
  fetchWithRetry
} from '../utils/offlineBible';
import {
  estimateDownloadSize,
  translationOfflineSuffix,
  formatChapters,
  favoriteKey as makeFavoriteKey,
  mergeFavorites,
  localFavoritesToMigrate,
  recordHistoryEntry,
  mergeHistory,
  pickInitialTranslation,
  verseShareText,
  resolveBiblePosition,
  isReadingForPosition,
  HISTORY_DWELL_MS
} from '../utils/bibleLibrary';
import BibleProjectVideo from '../components/UI/BibleProjectVideo';
import { findVideoForReading } from '../data/bibleProjectVideos';
import {
  pushCrossReferenceOrigin,
  popCrossReferenceOrigin,
  crossReferenceOriginLabel
} from '../utils/extrasNavigation';

const VERSION_CACHE_KEY = 'meucaminho_bible_version_cache';
const FAVORITES_KEY = 'meucaminho_bible_favorites';
const HISTORY_KEY = 'meucaminho_bible_history';
const LAST_POSITION_KEY = 'meucaminho_bible_last_position';
const OFFLINE_MODE_KEY = 'offlineMode';
const VERSION_DB_NAME = 'meucaminho_bible_offline';
const VERSION_DB_STORE = 'translations';
const DOWNLOAD_PROGRESS_STORE = 'downloadProgress';
const DOWNLOAD_PROGRESS_KEY = 'bible_download_progress';

const OLD_TESTAMENT_BOOKS = new Set([
  'genesis', 'exodus', 'leviticus', 'numbers', 'deuteronomy',
  'joshua', 'judges', 'ruth', '1samuel', '2samuel', '1kings', '2kings',
  '1chronicles', '2chronicles', 'ezra', 'nehemiah', 'esther', 'job',
  'psalms', 'proverbs', 'ecclesiastes', 'songofsolomon', 'isaiah',
  'jeremiah', 'lamentations', 'ezekiel', 'daniel', 'hosea', 'joel',
  'amos', 'obadiah', 'jonah', 'micah', 'nahum', 'habakkuk', 'zephaniah',
  'haggai', 'zechariah', 'malachi'
]);

const NEW_TESTAMENT_BOOKS = new Set([
  'matthew', 'mark', 'luke', 'john', 'acts', 'romans', '1corinthians',
  '2corinthians', 'galatians', 'ephesians', 'philippians', 'colossians',
  '1thessalonians', '2thessalonians', '1timothy', '2timothy', 'titus',
  'philemon', 'hebrews', 'james', '1peter', '2peter', '1john',
  '2john', '3john', 'jude', 'revelation'
]);

function getTestament(bookId) {
  const id = normalizeBookSlug(bookId);
  if (OLD_TESTAMENT_BOOKS.has(id)) return 'VT';
  if (NEW_TESTAMENT_BOOKS.has(id)) return 'NT';
  return 'VT';
}

function openVersionDatabase() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('IndexedDB indisponível'));
      return;
    }

    const request = window.indexedDB.open(VERSION_DB_NAME, 2);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(VERSION_DB_STORE)) {
        db.createObjectStore(VERSION_DB_STORE);
      }
      if (!db.objectStoreNames.contains(DOWNLOAD_PROGRESS_STORE)) {
        db.createObjectStore(DOWNLOAD_PROGRESS_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// --- Cache offline POR LIVRO (sprint 1, Dor 3) ---
// Antes: um único put com a Bíblia inteira sob a chave 'all', só no final
// do download — se a aba morresse antes, o progresso dizia 80% e o
// conteúdo era zero. Agora: um registro por livro (`nvi:genesis`), gravado
// assim que o livro termina de baixar. Sem fallback para localStorage:
// a Bíblia inteira não cabe nos ~5 MB dele.

let legacyMigrated = false;

async function idbGet(store, key) {
  const database = await openVersionDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(store, 'readonly').objectStore(store).get(key);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

async function idbPut(store, key, value) {
  const database = await openVersionDatabase();
  try {
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(store, 'readwrite');
      transaction.objectStore(store).put(value, key);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

async function idbDelete(store, key) {
  const database = await openVersionDatabase();
  try {
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(store, 'readwrite');
      transaction.objectStore(store).delete(key);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

async function idbGetAllKeys(store) {
  const database = await openVersionDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(store, 'readonly').objectStore(store).getAllKeys();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

// Migra o formato antigo (chave única 'all', ou localStorage) para o
// formato por livro, uma única vez por carregamento da página.
async function migrateLegacyCache() {
  if (legacyMigrated) return;
  legacyMigrated = true;
  try {
    const legacy = await idbGet(VERSION_DB_STORE, 'all');
    const fromStorage = (() => {
      try { return JSON.parse(localStorage.getItem(VERSION_CACHE_KEY) || '{}'); } catch { return {}; }
    })();
    const merged = { ...(fromStorage || {}), ...(legacy || {}) };
    for (const [translation, version] of Object.entries(merged)) {
      if (!version?.books) continue;
      for (const [bookId, chapters] of Object.entries(version.books)) {
        const key = bookCacheKey(translation, bookId);
        const existing = await idbGet(VERSION_DB_STORE, key);
        if (!existing) {
          await idbPut(VERSION_DB_STORE, key, {
            translation, bookId: normalizeBookSlug(bookId),
            chapters, savedAt: version.savedAt || new Date().toISOString(),
            totalChapters: Object.keys(chapters).length
          });
        }
      }
    }
    if (legacy) await idbDelete(VERSION_DB_STORE, 'all');
    localStorage.removeItem(VERSION_CACHE_KEY);
  } catch {
    // Migração é melhor-esforço: o download recria o que faltar.
  }
}

async function getBookCache(translation, bookId) {
  await migrateLegacyCache();
  return idbGet(VERSION_DB_STORE, bookCacheKey(translation, bookId));
}

async function setBookCache(translation, bookId, chapters) {
  const record = {
    translation,
    bookId: normalizeBookSlug(bookId),
    chapters,
    savedAt: new Date().toISOString(),
    totalChapters: Object.keys(chapters).length
  };
  await idbPut(VERSION_DB_STORE, bookCacheKey(translation, bookId), record);
  return record;
}

async function listDownloadedBooks(translation) {
  await migrateLegacyCache();
  const keys = await idbGetAllKeys(VERSION_DB_STORE);
  return keys
    .filter(key => String(key).startsWith(`${translation}:`))
    .map(key => String(key).slice(translation.length + 1));
}

async function deleteTranslationCache(translation) {
  const books = await listDownloadedBooks(translation);
  await Promise.all(books.map(bookId => idbDelete(VERSION_DB_STORE, bookCacheKey(translation, bookId))));
}

// Quantos capítulos da tradução já estão salvos (por livro).
async function countSavedChaptersFor(translation, books) {
  const savedByBook = {};
  for (const book of books) {
    const record = await getBookCache(translation, book.id);
    savedByBook[normalizeBookSlug(book.id)] = record || { chapters: {} };
  }
  const integrity = verifyTranslationIntegrity(savedByBook, books);
  return { ...integrity, savedByBook };
}

async function getDownloadProgress(translation) {
  try {
    const database = await openVersionDatabase();
    const progress = await new Promise((resolve, reject) => {
      const request = database.transaction(DOWNLOAD_PROGRESS_STORE, 'readonly').objectStore(DOWNLOAD_PROGRESS_STORE).get(translation);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
    database.close();
    return progress;
  } catch {
    try {
      const stored = localStorage.getItem(DOWNLOAD_PROGRESS_KEY + '_' + translation);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  }
}

async function setDownloadProgress(translation, progress) {
  try {
    const database = await openVersionDatabase();
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(DOWNLOAD_PROGRESS_STORE, 'readwrite');
      transaction.objectStore(DOWNLOAD_PROGRESS_STORE).put(progress, translation);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
  } catch {
    localStorage.setItem(DOWNLOAD_PROGRESS_KEY + '_' + translation, JSON.stringify(progress));
  }
}

async function clearDownloadProgress(translation) {
  try {
    const database = await openVersionDatabase();
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(DOWNLOAD_PROGRESS_STORE, 'readwrite');
      transaction.objectStore(DOWNLOAD_PROGRESS_STORE).delete(translation);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
  } catch {
    localStorage.removeItem(DOWNLOAD_PROGRESS_KEY + '_' + translation);
  }
}

function getFavorites() {
  try {
    return JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveFavorites(favorites) {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
}

function getLocalHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveLocalHistory(history) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

function getLastPosition() {
  try {
    return JSON.parse(localStorage.getItem(LAST_POSITION_KEY) || 'null');
  } catch {
    return null;
  }
}

// Estado de download de TODAS as traduções presentes no aparelho:
// { onbv: { savedChapters: 1189, books: 66 }, ... }
async function getDownloadedInfo() {
  await migrateLegacyCache();
  const keys = await idbGetAllKeys(VERSION_DB_STORE);
  const info = {};
  for (const key of keys) {
    const [translation] = String(key).split(':');
    if (!translation) continue;
    const record = await idbGet(VERSION_DB_STORE, key);
    if (!info[translation]) info[translation] = { savedChapters: 0, books: 0 };
    info[translation].savedChapters += countSavedChapters(record);
    info[translation].books += 1;
  }
  return info;
}

function normalizeChapterData(bookName, selectedBookId, selectedChapter, translation, payload) {
  const chapterData = payload?.data || payload || {};
  const verseList = Array.isArray(chapterData.verses) ? chapterData.verses : [];
  return {
    book: bookName,
    bookId: selectedBookId,
    chapter: selectedChapter,
    reference: `${bookName} ${selectedChapter}`,
    verses: verseList.map((text, index) => ({
      verse: Number(chapterData.verse || 1) + index,
      text
    })),
    translation,
    translationName: translation.toUpperCase(),
    completed: false,
    xpReward: 10,
    storedAt: new Date().toISOString()
  };
}

// AUDITORIA 27 (item 7): destacar o termo buscado sem dangerouslySetInnerHTML.
// Antes, o texto do versículo (vindo de API externa) era injetado como HTML
// com a query dentro de <mark> — se a API devolvesse marcação, ela executava.
// Agora o destaque é feito com nós React (<mark>), e o texto é sempre texto.
function highlightSearchTerm(text, query) {
  const safeText = String(text ?? '');
  if (!query) return safeText;
  const escaped = String(query).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = safeText.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, index) => (
    part.toLowerCase() === String(query).toLowerCase()
      ? <mark key={index} style={{ background: 'rgba(245,158,11,0.3)', padding: '0 2px', borderRadius: 2 }}>{part}</mark>
      : <span key={index}>{part}</span>
  ));
}

export default function Bible() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { updateUser, requestWakeLock, releaseWakeLock } = useAuth();
  const [books, setBooks] = useState([]);
  const [translations, setTranslations] = useState([]);
  const requestedBook = searchParams.get('book');
  const requestedChapter = Number(searchParams.get('chapter')) || 1;
  const requestedTranslation = searchParams.get('translation');
  const lastPosition = useMemo(() => getLastPosition(), []);
  const [translation, setTranslation] = useState(() => {
    const stored = requestedTranslation || lastPosition?.translation
      || localStorage.getItem('bibleTranslation');
    return stored === 'nvi' ? 'onbv' : (stored || 'onbv');
  });
  const [bookId, setBookId] = useState(requestedBook || lastPosition?.bookId || '');
  const [chapter, setChapter] = useState(requestedBook ? requestedChapter : (lastPosition?.chapter || 1));
  const [reading, setReading] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingChapter, setLoadingChapter] = useState(false);
  const [message, setMessage] = useState('');
  const [versionOfflineSaved, setVersionOfflineSaved] = useState(false);
  const [savingVersion, setSavingVersion] = useState(false);
  const [downloadedInfo, setDownloadedInfo] = useState({});
  const [history, setHistory] = useState(() => getLocalHistory());
  const [showFavorites, setShowFavorites] = useState(false);
  const [selectedVerse, setSelectedVerse] = useState(null);
  const [crossRefs, setCrossRefs] = useState(null); // { verse, loading, data, error }
  const [crossRefOriginStack, setCrossRefOriginStack] = useState([]);
  const [favorites, setFavorites] = useState(() => getFavorites());

  // Minutos de leitura: marca quando o capítulo passa a ser exibido.
  // Ao concluir, os segundos vão junto no POST complete; ao trocar de
  // capítulo (ou sair da página) sem concluir, o tempo é enviado pelo
  // POST reading-time — só a partir de 30 s, e uma única vez por capítulo.
  const selectedBookNameForHistory = books.find(book => book.id === bookId)?.name || '';
  const readingStartedAt = useRef(null);
  const readingReported = useRef(false);
  const lastRecordedView = useRef('');
  const loadRequestRef = useRef(0);
  const pendingVerseRef = useRef(null);

  async function reportReadingTime() {
    if (readingReported.current || !readingStartedAt.current) return;
    const seconds = Math.floor((Date.now() - readingStartedAt.current) / 1000);
    if (seconds < 30) return;
    readingReported.current = true;
    try {
      await api.post(`/bible/${bookId}/${chapter}/reading-time`, { seconds });
    } catch {
      // Best-effort: falhar aqui não pode atrapalhar a leitura.
    }
  }
  const [offlineModeEnabled, setOfflineModeEnabled] = useState(() => localStorage.getItem(OFFLINE_MODE_KEY) === 'true');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [hasPartialDownload, setHasPartialDownload] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [watchedVideos, setWatchedVideos] = useState(() => new Set());

  useEffect(() => {
    let cancelled = false;
    api.get('/videos/watched')
      .then(({ data }) => {
        if (!cancelled && Array.isArray(data)) {
          setWatchedVideos(new Set(data.map((item) => item.videoId)));
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchFilter, setSearchFilter] = useState('all');
  const [showSearch, setShowSearch] = useState(false);

  // Verifica se há download parcial salvo ao mudar tradução
  useEffect(() => {
    checkPartialDownload();
  }, [translation]);

  async function checkPartialDownload() {
    const progress = await getDownloadProgress(translation);
    setHasPartialDownload(!!(progress?.completedChapters?.length));
  }

  async function performSearch(query) {
    if (!query.trim() || query.length < 2) {
      setSearchResults([]);
      return;
    }

    setSearchLoading(true);
    setMessage('');

    try {
      const downloadedBooks = await listDownloadedBooks(translation);

      let results = [];

      if (downloadedBooks.length) {
        // Search in offline cache, livro por livro (sem carregar a Bíblia toda)
        for (const bookId of downloadedBooks) {
          const record = await getBookCache(translation, bookId);
          const chapters = record?.chapters || {};
          const testament = getTestament(bookId);
          if (searchFilter !== 'all' && searchFilter !== testament) continue;

          const book = books.find(b => b.id === normalizeBookSlug(bookId));
          if (!book) continue;

          for (const [chapterNum, chapterData] of Object.entries(chapters)) {
            if (!chapterData.verses) continue;

            for (const verse of chapterData.verses) {
              if (verse.text && verse.text.toLowerCase().includes(query.toLowerCase())) {
                results.push({
                  bookId,
                  bookName: book.name,
                  chapter: Number(chapterNum),
                  verse: verse.verse,
                  text: verse.text,
                  testament,
                  reference: `${book.name} ${chapterNum}:${verse.verse}`
                });
              }
            }
          }
        }
      } else {
        // Fallback: search via API (limited to current book or first few books for performance)
        setMessage('Busca offline indisponível. Baixe a tradução para buscar offline.');
      }

      // Sort by book order (testament, then book index, then chapter, then verse)
      results.sort((a, b) => {
        const bookA = books.find(book => book.id === a.bookId);
        const bookB = books.find(book => book.id === b.bookId);
        const indexA = bookA ? books.indexOf(bookA) : 999;
        const indexB = bookB ? books.indexOf(bookB) : 999;
        
        if (indexA !== indexB) return indexA - indexB;
        if (a.chapter !== b.chapter) return a.chapter - b.chapter;
        return a.verse - b.verse;
      });

      setSearchResults(results.slice(0, 100)); // Limit to 100 results
    } catch (error) {
      setMessage('Erro ao realizar busca.');
      setSearchResults([]);
    } finally {
      setSearchLoading(false);
    }
  }

  function handleSearchChange(event) {
    const value = event.target.value;
    setSearchQuery(value);
    if (value.length >= 2) {
      performSearch(value);
    } else {
      setSearchResults([]);
    }
  }

  function handleSearchFilterChange(filter) {
    setSearchFilter(filter);
    if (searchQuery.length >= 2) {
      performSearch(searchQuery);
    }
  }

  function clearSearch() {
    setSearchQuery('');
    setSearchResults([]);
    setShowSearch(false);
  }

  async function loadPublicBooks() {
    const response = await fetch('https://api.midvash.com/v1/books');
    const { data } = await response.json();
    return data.map(book => ({
      id: normalizeBookSlug(book.slug?.en || book.slug),
      name: book.name?.['pt-br'] || book.name?.en || book.slug?.en,
      chapters: book.chapters,
      completedChapters: 0
    }));
  }

  async function loadPublicTranslations() {
    const fallbackList = [
      { id: 'onbv', name: 'Open Nova Bíblia Viva', language: 'pt-BR' },
      { id: 'ra', name: 'Almeida Revista e Atualizada', language: 'pt-BR' },
      { id: 'acf', name: 'Almeida Corrigida Fiel', language: 'pt-BR' },
      { id: 'ara', name: 'Almeida Revista e Atualizada (ARA)', language: 'pt-BR' },
      { id: 'tb', name: 'Tradução Brasileira', language: 'pt-BR' },
      { id: 'tbsi', name: 'Tradução Brasileira (TBSI)', language: 'pt-BR' },
      { id: 'bb', name: 'Bíblia do Brasil', language: 'pt-BR' },
      { id: 'blh', name: 'Bíblia Livre de Herança', language: 'pt-BR' },
      { id: 'nvt', name: 'Nova Versão Transformadora', language: 'pt-BR' },
      { id: 'rvr', name: 'Reina-Valera Revisada', language: 'pt-BR' },
      { id: 'rv1960', name: 'Reina-Valera 1960', language: 'pt-BR' },
      { id: 'vdl', name: 'Versão de Dom Lucas', language: 'pt-BR' },
      { id: 'tr', name: 'Tradução de João Ferreira de Almeida', language: 'pt-BR' },
      { id: 'pt', name: 'Português Tradicional', language: 'pt-BR' },
      { id: 'jfa', name: 'João Ferreira de Almeida', language: 'pt-BR' },
      { id: 'bpt', name: 'Bíblia Popular Traduzida', language: 'pt-BR' },
      { id: 'bv', name: 'Bíblia Viva', language: 'pt-BR' },
      { id: 'sbt', name: 'Sociedade Bíblica do Brasil', language: 'pt-BR' },
      { id: 'capa', name: 'Capa da Bíblia', language: 'pt-BR' },
      { id: 'gospel', name: 'Gospel Edition', language: 'pt-BR' },
      { id: 'kjv', name: 'King James Version', language: 'en' }
    ];

    const candidateUrls = [
      'https://api.midvash.com/v1/versions?language=pt-BR',
      'https://api.midvash.com/v1/versions?language=pt-br',
      'https://api.midvash.com/v1/versions?language=pt',
      'https://api.midvash.com/v1/versions'
    ];

    for (const url of candidateUrls) {
      try {
        const response = await fetch(url);
        if (!response.ok) continue;

        const payload = await response.json();
        const rawVersions = Array.isArray(payload) ? payload : payload.data || [];
        const normalized = rawVersions
          .map(version => ({
            id: version.slug || version.id || version.name,
            name: version.name || version.title || 'Versão',
            language: version.language || version.lang || 'pt-BR'
          }))
          .filter(version => version.id && version.name)
          .filter(version => /pt|portuguese/i.test(version.language) || /pt|portuguese/i.test(version.name));

        if (normalized.length) {
          const unique = Object.values(normalized.reduce((acc, item) => {
            acc[item.id] = item;
            return acc;
          }, {}));
          return unique.length ? unique : fallbackList;
        }
      } catch {
        // Continua para a próxima fonte.
      }
    }

    return fallbackList;
  }

  useEffect(() => {
    if (translations.length && !translations.some(version => version.id === translation)) {
      setTranslation(pickInitialTranslation({
        stored: translation,
        translations,
        downloaded: Object.keys(downloadedInfo)
      }));
      return;
    }

    localStorage.setItem('bibleTranslation', translation);
  }, [translation, translations]);

  useEffect(() => {
    setOfflineModeEnabled(localStorage.getItem(OFFLINE_MODE_KEY) === 'true');
    setSelectedVerse(null);
  }, [translation, bookId, chapter]);

  // Ao voltar de uma referência cruzada, reseleciona o versículo de origem.
  useEffect(() => {
    if (!pendingVerseRef.current || !reading?.verses) return;
    const verse = reading.verses.find((item) => item.verse === pendingVerseRef.current);
    if (verse && isReadingForPosition(reading, { translation, bookId, chapter })) {
      setSelectedVerse(verse);
      pendingVerseRef.current = null;
    }
  }, [reading, translation, bookId, chapter]);

  // Histórico de visualizações ("Continuar lendo"). Só registra capítulo
  // efetivamente aberto: a leitura exibida precisa ser a da posição atual
  // e permanecer HISTORY_DWELL_MS na tela. Restauração transitória,
  // capítulo de passagem e troca rápida de tradução não poluem o
  // histórico (foi assim que "Gênesis 23" entrou sem ser lido).
  // Registra local sempre (funciona offline) e na conta quando há rede.
  useEffect(() => {
    if (!bookId || !selectedBookNameForHistory) return;
    if (!isReadingForPosition(reading, { translation, bookId, chapter })) return;
    const viewKey = `${translation}:${bookId}:${chapter}`;
    if (lastRecordedView.current === viewKey) return;
    const timer = setTimeout(() => {
      lastRecordedView.current = viewKey;
      const entry = {
        translation, bookId, bookName: selectedBookNameForHistory, chapter,
        lastViewedAt: new Date().toISOString()
      };
      setHistory(previous => {
        const next = recordHistoryEntry(previous, entry);
        saveLocalHistory(next);
        return next;
      });
      api.post('/bible/history', entry).catch(() => {});
    }, HISTORY_DWELL_MS);
    return () => clearTimeout(timer);
  }, [reading, translation, bookId, chapter, selectedBookNameForHistory]);

  // Última posição + URL coerentes com o que está aberto, para recarregar
  // voltar ao mesmo livro+capítulo+tradução. Só depois que os livros
  // carregam e o livro atual existe na lista — nunca grava estado
  // transitório/inválido por cima da posição boa.
  useEffect(() => {
    if (!books.length || !bookId) return;
    if (!books.some(book => book.id === bookId)) return;
    localStorage.setItem(LAST_POSITION_KEY, JSON.stringify({ translation, bookId, chapter }));
    if (searchParams.get('book') !== bookId
      || Number(searchParams.get('chapter')) !== chapter
      || searchParams.get('translation') !== translation) {
      setSearchParams({ book: bookId, chapter: String(chapter), translation }, { replace: true });
    }
  }, [books, bookId, chapter, translation, searchParams, setSearchParams]);

  useEffect(() => {
    Promise.all([
      api.get('/bible/books').then(response => response.data).catch(loadPublicBooks),
      api.get('/bible/translations').then(response => response.data).catch(loadPublicTranslations)
    ])
      .then(([data, versionData]) => {
        setTranslations(versionData);
        setBooks(data);
        // Livro+capítulo resolvidos juntos (URL > última posição >
        // estado atual). Antes, sem ?book= válido, forçava o primeiro
        // livro mantendo o capítulo salvo: Salmos 23 recarregava como
        // "Gênesis 23" e ainda entrava no histórico.
        const position = resolveBiblePosition({
          books: data,
          requestedBook,
          requestedChapter,
          lastPosition,
          currentBookId: bookId,
          currentChapter: chapter
        });
        if (position.bookId) {
          setBookId(position.bookId);
          setChapter(position.chapter);
        }
      })
      .catch(() => setMessage('Não foi possível carregar os livros agora.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!bookId) return;
    readingStartedAt.current = Date.now();
    readingReported.current = false;
    setCrossRefs(null);
    loadChapter(bookId, chapter);
    // Ao trocar de capítulo/sair da página, registra o tempo lido aqui.
    return () => { reportReadingTime(); };
  }, [bookId, chapter, translation]);

  useEffect(() => {
    let active = true;
    (async () => {
      const info = await getDownloadedInfo();
      if (!active) return;
      setDownloadedInfo(info);
      if (books.length) {
        const integrity = await countSavedChaptersFor(translation, books);
        if (!active) return;
        // "Disponível Offline" só quando a integridade bate (1189 capítulos).
        setVersionOfflineSaved(integrity.complete);
        setDownloadProgress(integrity.totalExpected
          ? Math.round((integrity.totalSaved / integrity.totalExpected) * 100) : 0);
      }
    })();
    return () => { active = false; };
  }, [translation, bookId, chapter, books.length]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [{ data: remoteFavorites }, { data: remoteHistory }] = await Promise.all([
          api.get('/bible/favorites'),
          api.get('/bible/history')
        ]);
        if (!active) return;
        const local = getFavorites();
        const toMigrate = localFavoritesToMigrate(remoteFavorites, local);
        for (const fav of toMigrate) {
          try { await api.post('/bible/favorites', fav); } catch { /* tenta de novo depois */ }
        }
        const mergedFavorites = mergeFavorites(remoteFavorites, local);
        setFavorites(mergedFavorites);
        saveFavorites(mergedFavorites);
        const mergedHistory = mergeHistory(remoteHistory, getLocalHistory());
        setHistory(mergedHistory);
        saveLocalHistory(mergedHistory);
      } catch {
        // Offline/sem conta: favoritos e histórico locais continuam valendo.
      }
    })();
    return () => { active = false; };
  }, []);

  const selectedBook = books.find(book => book.id === bookId);
  const selectedBookIndex = books.findIndex(book => book.id === bookId);
  const currentVersionIsOffline = versionOfflineSaved;

  function goToNextChapter() {
    if (!selectedBook) return;

    if (chapter < selectedBook.chapters) {
      setChapter(chapter + 1);
      return;
    }

    const nextBookIndex = selectedBookIndex + 1;
    if (nextBookIndex < books.length) {
      setBookId(books[nextBookIndex].id);
      setChapter(1);
      return;
    }

    setChapter(selectedBook.chapters);
  }

  async function loadChapter(selectedBookId, selectedChapter) {
    // Só a requisição mais recente pode pintar a tela: resposta antiga
    // chegando depois da troca de capítulo/tradução não vira "leitura
    // atual" nem alimenta histórico/favorito com texto de outra posição.
    const requestId = ++loadRequestRef.current;
    const isCurrent = () => loadRequestRef.current === requestId;
    const paint = (data) => {
      if (!isCurrent()) return;
      setReading({
        ...data,
        bookId: selectedBookId,
        chapter: selectedChapter,
        translation
      });
    };
    try {
      setLoadingChapter(true);
      setMessage('');

      const bookCache = await getBookCache(translation, selectedBookId);
      const offlineVersionChapter = bookCache?.chapters?.[selectedChapter];
      if (offlineVersionChapter) {
        paint(offlineVersionChapter);
        return;
      }

      let data;
      try {
        ({ data } = await api.get(`/bible/${selectedBookId}/${selectedChapter}`, { params: { translation } }));
      } catch (error) {
        const response = await fetch(`https://api.midvash.com/v1/${translation}/${selectedBookId}/${selectedChapter}`);
        const payload = await response.json();
        if (!response.ok) throw error;
        data = normalizeChapterData(selectedBook?.name || selectedBookId, selectedBookId, selectedChapter, translation, payload);
      }
      paint(data);
    } catch {
      if (!isCurrent()) return;
      const bookCache = await getBookCache(translation, selectedBookId);
      const offlineFallback = bookCache?.chapters?.[selectedChapter];
      if (offlineFallback) {
        paint(offlineFallback);
        setMessage('Carregando capítulo salvo localmente.');
      } else {
        setReading(null);
        setMessage('Não foi possível carregar este capítulo.');
      }
    } finally {
      if (isCurrent()) setLoadingChapter(false);
    }
  }

  async function completeReading() {
    if (!reading || reading.completed) return;
    try {
      const seconds = readingStartedAt.current
        ? Math.floor((Date.now() - readingStartedAt.current) / 1000)
        : 0;
      const { data } = await api.post(
        `/bible/${bookId}/${chapter}/complete`,
        seconds > 0 ? { readingSeconds: seconds } : {}
      );
      readingReported.current = true;
      setReading(previous => ({ ...previous, completed: true }));
      setBooks(previous => previous.map(book => (
        book.id === bookId
          ? { ...book, completedChapters: book.completedChapters + 1 }
          : book
      )));
      updateUser({ xp: data.newXp, streak: data.newStreak });
      setMessage(data.xpEarned ? `+${data.xpEarned} XP ganhos!` : 'Capítulo já concluído.');
    } catch {
      setMessage('Não foi possível registrar a leitura.');
    }
  }


  // Referências cruzadas do versículo selecionado (OpenBible.info CC BY
  // 4.0 via backend, texto ARC 1911 rotulado): tudo dentro do app; tocar
  // numa referência abre a passagem na Bíblia daqui.
  async function toggleCrossReferences(verse) {
    if (crossRefs?.verse === verse.verse && !crossRefs.loading) {
      setCrossRefs(null);
      return;
    }
    setCrossRefs({ verse: verse.verse, loading: true, data: null, error: '' });
    try {
      const { data } = await api.get(`/bible/cross-references/${bookId}/${chapter}/${verse.verse}`);
      setCrossRefs({ verse: verse.verse, loading: false, data, error: '' });
    } catch {
      setCrossRefs({
        verse: verse.verse, loading: false, data: null,
        error: 'Não foi possível carregar as passagens relacionadas agora.'
      });
    }
  }

  function openCrossReference(ref) {
    // Guarda a passagem de origem: o "voltar" retorna a ela dentro do
    // app, não ao histórico anterior do navegador.
    setCrossRefOriginStack((stack) => pushCrossReferenceOrigin(stack, {
      bookId,
      bookName: selectedBook?.name || bookId,
      chapter,
      verse: crossRefs?.verse || selectedVerse?.verse || null
    }));
    setCrossRefs(null);
    setSelectedVerse(null);
    setBookId(ref.bookId);
    setChapter(ref.chapter);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function backToCrossReferenceOrigin() {
    const { origin, stack } = popCrossReferenceOrigin(crossRefOriginStack);
    if (!origin) return;
    setCrossRefOriginStack(stack);
    setCrossRefs(null);
    setBookId(origin.bookId);
    setChapter(origin.chapter);
    // Restaura o versículo de origem selecionado quando o capítulo voltar.
    pendingVerseRef.current = origin.verse || null;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function toggleFavorite(verse) {
    if (!selectedBook || !reading) return;
    // Salva o texto EXIBIDO da tradução atual. Se a leitura ainda é do
    // capítulo/tradução anterior (troca em andamento), não grava texto
    // de uma fonte sob a referência de outra.
    if (!isReadingForPosition(reading, { translation, bookId, chapter })) {
      setMessage('Aguarde o capítulo carregar para favoritar.');
      return;
    }

    const favoriteKey = makeFavoriteKey({ translation, bookId, chapter, verse: verse.verse });
    const existing = favorites.find(item => item.key === favoriteKey);
    const favorite = {
      key: favoriteKey,
      translation,
      bookId,
      bookName: selectedBook.name,
      chapter,
      verse: verse.verse,
      text: verse.text,
      createdAt: new Date().toISOString()
    };
    const nextFavorites = existing
      ? favorites.filter(item => item.key !== favoriteKey)
      : [favorite, ...favorites];
    setFavorites(nextFavorites);
    saveFavorites(nextFavorites);
    setMessage(existing ? 'Versículo removido dos favoritos.' : 'Versículo marcado como favorito.');

    // Persiste na conta; offline, a cópia local é migrada na próxima sync.
    try {
      if (existing) {
        await api.delete('/bible/favorites', { data: favorite });
      } else {
        await api.post('/bible/favorites', favorite);
      }
    } catch {
      setMessage(existing
        ? 'Removido neste aparelho. Sincroniza quando houver conexão.'
        : 'Favorito salvo neste aparelho. Sincroniza quando houver conexão.');
    }
  }

  async function removeFavorite(fav) {
    const nextFavorites = favorites.filter(item => item.key !== fav.key);
    setFavorites(nextFavorites);
    saveFavorites(nextFavorites);
    setMessage('Versículo removido dos favoritos.');
    try {
      await api.delete('/bible/favorites', { data: fav });
    } catch {
      setMessage('Removido neste aparelho. Sincroniza quando houver conexão.');
    }
  }

  function openBibleRef({ translation: refTranslation, bookId: refBook, chapter: refChapter }) {
    if (refTranslation) setTranslation(refTranslation);
    setBookId(refBook);
    setChapter(refChapter);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function shareVerse(verse) {
    if (!selectedBook) return;
    const text = verseShareText({
      bookName: selectedBook.name, chapter, verse: verse.verse,
      text: verse.text, translationName: reading?.translationName
    });
    try {
      if (navigator.share) {
        await navigator.share({ title: `${selectedBook.name} ${chapter}:${verse.verse}`, text });
      } else {
        await navigator.clipboard.writeText(text);
        setMessage('Versículo copiado.');
      }
    } catch {
      // Usuário cancelou o compartilhamento: sem erro na tela.
    }
  }

  async function copyVerse(verse) {
    if (!selectedBook) return;
    const text = verseShareText({
      bookName: selectedBook.name, chapter, verse: verse.verse,
      text: verse.text, translationName: reading?.translationName
    });
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Versículo copiado.');
    } catch {
      setMessage('Não foi possível copiar neste aparelho.');
    }
  }

  // Download offline POR LIVRO (sprint 1, Dor 3).
  // Antes: 1.189 requests sequenciais e um único put no final — se a aba
  // morresse antes, o progresso dizia 80% e o conteúdo era zero.
  // Agora: 1 request por livro (GET /api/bible/:translation/:book), 5 em
  // paralelo, cada livro gravado no IndexedDB assim que termina, com
  // retry por capítulo no fallback. Só marca "Disponível Offline" após
  // verificar a integridade (capítulos salvos == 1189).
  async function saveFullTranslationOffline() {
    if (!books.length || savingVersion) return;

    setSavingVersion(true);
    setHasPartialDownload(false);
    setMessage('Salvando versão da Bíblia para uso offline...');

    await requestWakeLock();

    const totalChapters = books.reduce((sum, book) => sum + book.chapters, 0);
    const savedProgress = await getDownloadProgress(translation);
    const completedChapters = new Set(savedProgress?.completedChapters || []);
    const savedByBook = {};

    const refreshProgress = () => {
      const saved = completedChapters.size;
      setDownloadProgress(totalChapters > 0 ? Math.round((saved / totalChapters) * 100) : 0);
    };
    refreshProgress();

    try {
      // Livros já completos no cache são pulados (retomada).
      const downloadedBooks = new Set(await listDownloadedBooks(translation));
      for (const bookId of downloadedBooks) {
        const record = await getBookCache(translation, bookId);
        if (record) savedByBook[normalizeBookSlug(bookId)] = record;
      }

      await runWithConcurrency(books, 5, async (book) => {
        const bookId = normalizeBookSlug(book.id);
        const existing = savedByBook[bookId];
        if (existing && countSavedChapters(existing) >= book.chapters) {
          for (let n = 1; n <= book.chapters; n++) completedChapters.add(`${bookId}:${n}`);
          refreshProgress();
          return;
        }

        const chapters = {};
        try {
          // Rota nova do backend: o livro inteiro numa requisição.
          const { data } = await api.get(`/bible/${translation}/${bookId}`, { timeout: 60000 });
          for (const ch of data.chapters || []) {
            if (Array.isArray(ch.verses) && ch.verses.length) {
              chapters[ch.chapter] = {
                book: book.name, bookId, chapter: ch.chapter,
                reference: `${book.name} ${ch.chapter}`,
                verses: ch.verses, translation,
                translationName: data.translationName || translation.toUpperCase(),
                servedTranslation: data.servedTranslation,
                completed: false, xpReward: 10,
                storedAt: new Date().toISOString()
              };
              completedChapters.add(`${bookId}:${ch.chapter}`);
            }
          }
        } catch {
          // Fallback: capítulo por capítulo, em paralelo, com retry.
          const chapterNumbers = Array.from({ length: book.chapters }, (_, i) => i + 1);
          await runWithConcurrency(chapterNumbers, 5, async (chapterNumber) => {
            const chapterKey = `${bookId}:${chapterNumber}`;
            if (completedChapters.has(chapterKey)) return;
            try {
              const chapterData = await fetchWithRetry(async () => {
                const response = await api.get(`/bible/${bookId}/${chapterNumber}`, { params: { translation }, timeout: 15000 });
                if (!Array.isArray(response.data?.verses) || !response.data.verses.length) {
                  throw new Error('Capítulo vazio');
                }
                return response.data;
              }, 3, 500);
              chapters[chapterNumber] = { ...chapterData, storedAt: new Date().toISOString() };
              completedChapters.add(chapterKey);
            } catch {
              // Capítulo indisponível: fica fora; a integridade final acusa.
            }
          });
        }

        if (Object.keys(chapters).length) {
          const record = await setBookCache(translation, bookId, chapters);
          savedByBook[bookId] = record;
        }
        await setDownloadProgress(translation, {
          completedChapters: Array.from(completedChapters),
          lastBookId: bookId,
          updatedAt: new Date().toISOString()
        });
        refreshProgress();
      });

      const integrity = verifyTranslationIntegrity(savedByBook, books);
      setDownloadedInfo(await getDownloadedInfo());

      if (integrity.complete) {
        await clearDownloadProgress(translation);
        setVersionOfflineSaved(true);
        setDownloadProgress(100);
        setMessage(`Tradução salva para acesso offline (${formatChapters(integrity.totalSaved)} capítulos).`);
      } else if (integrity.totalSaved > 0) {
        // Parcial: NÃO marca como disponível; o botão "Continuar" retoma.
        setVersionOfflineSaved(false);
        setHasPartialDownload(true);
        setMessage(`Download incompleto: ${integrity.totalSaved} de ${integrity.totalExpected} capítulos. Toque em "Continuar download" para retomar.`);
      } else {
        throw new Error('Nenhum capítulo foi baixado');
      }
    } catch (error) {
      setMessage('Não foi possível baixar esta tradução. Verifique a conexão e tente novamente.');
    } finally {
      setSavingVersion(false);
      releaseWakeLock();
    }
  }

  async function removeFullTranslationOffline() {
    await deleteTranslationCache(translation);
    await clearDownloadProgress(translation);
    setDownloadedInfo(await getDownloadedInfo());
    setVersionOfflineSaved(false);
    setHasPartialDownload(false);
    setDownloadProgress(0);
    setMessage('Tradução removida do aparelho.');
  }

  if (loading) return <div style={{ padding: 24 }}>Carregando Bíblia...</div>;

  return (
    <main style={{ padding: '16px 18px 100px' }} className="fade-in">
      <div style={{ marginBottom: 18 }}>
        <p style={{ color: 'var(--accent)', fontSize: 11, fontWeight: 700, letterSpacing: '.08em', marginBottom: 4 }}>LEITURA DIÁRIA</p>
        <h1 style={{ fontSize: 24, margin: 0 }}>Bíblia</h1>
        <p style={{ color: 'var(--muted)', fontSize: 13, marginTop: 6 }}>Leia um capítulo e ganhe XP ao concluir.</p>
      </div>

      {/* Traduções já baixadas neste aparelho (visível ao entrar) */}
      <section style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 14, padding: 14, marginBottom: 14 }}>
        <h2 style={{ fontSize: 15, margin: '0 0 8px' }}>⬇ Baixadas neste aparelho</h2>
        {Object.keys(downloadedInfo).length === 0 ? (
          <p style={{ color: 'var(--muted)', fontSize: 13, margin: 0 }}>
            Nenhuma tradução baixada ainda. Baixe uma abaixo para ler sem internet
            ({estimateDownloadSize().label}).
          </p>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {Object.entries(downloadedInfo).map(([id, info]) => {
              const version = translations.find(item => item.id === id);
              const complete = info.savedChapters >= 1189;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTranslation(id)}
                  style={{
                    textAlign: 'left', border: '1px solid var(--border)', borderRadius: 10,
                    padding: '10px 12px', cursor: 'pointer',
                    background: id === translation ? 'var(--accent-soft)' : 'var(--card)',
                    color: 'var(--text)'
                  }}
                >
                  <strong style={{ fontSize: 14 }}>{version?.name || id.toUpperCase()}</strong>
                  <span style={{ display: 'block', fontSize: 12, color: complete ? 'var(--success-text)' : 'var(--accent2-text)', fontWeight: 700, marginTop: 2 }}>
                    {complete
                      ? `✓ Baixada offline · ${formatChapters(info.savedChapters)} capítulos`
                      : `Download parcial · ${formatChapters(info.savedChapters)} de 1.189 capítulos — toque para continuar`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Continuar lendo / histórico recente */}
      {history.length > 0 && (
        <section style={{ marginBottom: 14 }}>
          <h2 style={{ fontSize: 15, margin: '0 0 8px' }}>▶ Continuar lendo</h2>
          <div className="no-scrollbar chip-row" style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
            {history.slice(0, 8).map(entry => (
              <button
                key={entry.key || `${entry.translation}:${entry.bookId}:${entry.chapter}`}
                type="button"
                onClick={() => openBibleRef(entry)}
                style={{
                  flex: '0 0 auto', textAlign: 'left', border: '1px solid var(--border)',
                  borderRadius: 10, padding: '10px 12px', background: 'var(--card)',
                  color: 'var(--text)', cursor: 'pointer'
                }}
              >
                <strong style={{ fontSize: 13 }}>{entry.bookName} {entry.chapter}</strong>
                <span style={{ display: 'block', fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                  {translations.find(item => item.id === entry.translation)?.name || entry.translation.toUpperCase()}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Versículos favoritos */}
      <section style={{ marginBottom: 14 }}>
        <button
          type="button"
          onClick={() => setShowFavorites(previous => !previous)}
          style={{
            width: '100%', border: '1px solid var(--border)', borderRadius: 10,
            padding: '12px 14px', background: 'var(--card)', color: 'var(--text)',
            fontWeight: 700, fontSize: 14, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between'
          }}
        >
          <span>★ Versículos favoritos ({favorites.length})</span>
          <span>{showFavorites ? '▲' : '▼'}</span>
        </button>
        {showFavorites && (
          favorites.length === 0 ? (
            <p style={{ color: 'var(--muted)', fontSize: 13, margin: '10px 2px 0' }}>
              Toque num versículo e marque como favorito para ele aparecer aqui.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
              {favorites.map(fav => (
                <div key={fav.key} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '10px 12px', background: 'var(--card)' }}>
                  <button
                    type="button"
                    onClick={() => openBibleRef(fav)}
                    style={{ textAlign: 'left', border: 0, background: 'transparent', color: 'var(--text)', cursor: 'pointer', padding: 0, width: '100%' }}
                  >
                    <strong style={{ fontSize: 13 }}>★ {fav.bookName} {fav.chapter}:{fav.verse}</strong>
                    <span style={{ display: 'block', fontSize: 13, lineHeight: 1.5, marginTop: 4 }}>{fav.text}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFavorite(fav)}
                    style={{ border: 0, background: 'transparent', color: 'var(--danger)', fontSize: 12, fontWeight: 700, cursor: 'pointer', padding: '6px 0 0' }}
                  >
                    Remover dos favoritos
                  </button>
                </div>
              ))}
            </div>
          )
        )}
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 100px', gap: 8, marginBottom: 16 }}>
        <select value={bookId} onChange={event => { setBookId(event.target.value); setChapter(1); }} style={fieldStyle}>
          {books.map(book => <option key={book.id} value={book.id}>{book.name}</option>)}
        </select>
        <select value={translation} onChange={event => setTranslation(event.target.value)} style={{ ...fieldStyle, gridColumn: '1 / -1' }}>
          {translations.map(version => {
            const suffix = translationOfflineSuffix(downloadedInfo[version.id]);
            return (
              <option key={version.id} value={version.id}>
                {version.name} ({version.language}){suffix}
              </option>
            );
          })}
        </select>
        <select value={chapter} onChange={event => setChapter(Number(event.target.value))} style={{ ...fieldStyle, gridColumn: '1 / -1' }}>
          {Array.from({ length: selectedBook?.chapters || 1 }, (_, index) => (
            <option key={index + 1} value={index + 1}>Cap. {index + 1}</option>
          ))}
        </select>
      </div>

      {currentVersionIsOffline && (
        <div style={{
          marginBottom: 16,
          fontSize: 12,
          color: 'var(--success-text)',
          fontWeight: 600,
          background: 'rgba(16, 185, 129, 0.08)',
          border: '1px solid rgba(16, 185, 129, 0.25)',
          borderRadius: 10,
          padding: '10px 12px'
        }}>
          ✓ Baixada offline · {formatChapters(downloadedInfo[translation]?.savedChapters || 1189)} capítulos neste aparelho.
        </div>
      )}

      {offlineModeEnabled && (
        <div style={{ background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 12, padding: '10px 12px', marginBottom: 16, color: 'var(--success-text)', fontSize: 12, fontWeight: 700 }}>
          Modo offline ativo: o app pode usar conteúdo salvo localmente.
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {hasPartialDownload && !currentVersionIsOffline && !savingVersion && (
          <button
            type="button"
            onClick={saveFullTranslationOffline}
            style={{
              ...buttonStyle,
              marginTop: 0,
              background: 'var(--accent2-text)',
              flex: 1
            }}
          >
            Continuar download · {formatChapters(downloadedInfo[translation]?.savedChapters || 0)} de 1.189 capítulos ({downloadProgress}%)
          </button>
        )}
        <button
          type="button"
          onClick={saveFullTranslationOffline}
          disabled={savingVersion || (hasPartialDownload && !currentVersionIsOffline)}
          style={{
            ...buttonStyle,
            marginTop: 0,
            opacity: savingVersion ? .6 : 1,
            position: 'relative',
            overflow: 'hidden',
            flex: hasPartialDownload && !currentVersionIsOffline ? '0 0 calc(100% - 160px)' : 1
          }}
        >
          {savingVersion ? (
            <>
              <span style={{ position: 'relative', zIndex: 1 }}>
                Baixando tradução... {downloadProgress}%
              </span>
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  height: '100%',
                  width: `${downloadProgress}%`,
                  background: 'rgba(255,255,255,0.3)',
                  transition: 'width 0.3s ease'
                }}
              />
            </>
          ) : currentVersionIsOffline ? (
            `✓ Disponível Offline · ${formatChapters(downloadedInfo[translation]?.savedChapters || 1189)} capítulos`
          ) : hasPartialDownload ? (
            'Retomar download'
          ) : (
            `⬇ Baixar para ler offline (${estimateDownloadSize().label})`
          )}
        </button>
        {currentVersionIsOffline && (
          <button type="button" onClick={removeFullTranslationOffline} disabled={savingVersion} style={{ ...buttonStyle, marginTop: 0, background: 'var(--muted)', flex: '0 0 100px' }}>
            Remover
          </button>
        )}
      </div>

      <div style={{
        background: 'var(--card)',
        border: '1px solid var(--border)',
        borderRadius: 12,
        padding: '10px 12px',
        marginBottom: 16,
        color: 'var(--muted)',
        fontSize: 11,
        lineHeight: 1.5
      }}>
        Toque num versículo para favoritar, copiar ou compartilhar. Favoritos ficam destacados com ★.
      </div>

      <div style={{ marginBottom: 16 }}>
        <button
          type="button"
          onClick={() => setShowSearch(!showSearch)}
          style={{
            width: '100%',
            border: '1px solid var(--border)',
            borderRadius: 10,
            padding: '12px 14px',
            background: 'var(--card)',
            color: 'var(--text)',
            fontWeight: 700,
            fontSize: 14,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8
          }}
        >
          <span>🔍 Buscar na Bíblia</span>
          <span style={{ fontSize: 18, transition: 'transform 0.2s', transform: showSearch ? 'rotate(180deg)' : 'rotate(0deg)' }}>▼</span>
        </button>

        {showSearch && (
          <div style={{ marginTop: 12, display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                placeholder="Digite um termo para buscar (mín. 2 caracteres)"
                value={searchQuery}
                onChange={handleSearchChange}
                style={{
                  flex: 1,
                  padding: '12px 14px',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  background: 'var(--card)',
                  color: 'var(--text)',
                  fontSize: 14
                }}
                autoFocus
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={clearSearch}
                  style={{
                    padding: '12px 14px',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    background: 'var(--card)',
                    color: 'var(--muted)',
                    fontWeight: 700,
                    fontSize: 14,
                    cursor: 'pointer'
                  }}
                >
                  Limpar
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {['all', 'VT', 'NT'].map(filter => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => handleSearchFilterChange(filter)}
                  style={{
                    padding: '8px 12px',
                    border: '1px solid var(--border)',
                    borderRadius: 999,
                    background: searchFilter === filter ? 'var(--accent)' : 'var(--card)',
                    color: searchFilter === filter ? 'var(--on-accent)' : 'var(--text)',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {filter === 'all' ? 'Toda a Bíblia' : filter === 'VT' ? 'Velho Testamento' : 'Novo Testamento'}
                </button>
              ))}
            </div>

            {searchLoading && (
              <div style={{ textAlign: 'center', color: 'var(--muted)', fontSize: 13, padding: '16px' }}>
                Buscando...
              </div>
            )}

            {searchResults.length > 0 && (
              <div style={{ display: 'grid', gap: 8, maxHeight: '400px', overflowY: 'auto' }}>
                {searchResults.map((result, index) => (
                  <button
                    key={`${result.bookId}-${result.chapter}-${result.verse}-${index}`}
                    type="button"
                    onClick={() => {
                      setBookId(result.bookId);
                      setChapter(result.chapter);
                      setShowSearch(false);
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '12px 14px',
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                      background: 'var(--card)',
                      cursor: 'pointer',
                      transition: 'background 0.15s'
                    }}
                    onMouseEnter={e => e.target.style.background = 'var(--accent-soft)'}
                    onMouseLeave={e => e.target.style.background = 'var(--card)'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{
                        fontSize: 11,
                        fontWeight: 800,
                        padding: '2px 6px',
                        borderRadius: 4,
                        background: result.testament === 'VT' ? 'rgba(139,92,246,0.15)' : 'rgba(16,185,129,0.15)',
                        color: result.testament === 'VT' ? 'var(--premium-text)' : 'var(--success-text)'
                      }}>
                        {result.testament}
                      </span>
                      <span style={{ fontWeight: 700, fontSize: 13 }}>{result.reference}</span>
                    </div>
                    <p style={{
                      margin: 0,
                      fontSize: 13,
                      color: 'var(--text)',
                      lineHeight: 1.5
                    }}
                    >
                      {highlightSearchTerm(result.text, searchQuery)}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {searchQuery.length >= 2 && !searchLoading && searchResults.length === 0 && (
              <div style={{ textAlign: 'center', color: 'var(--muted)', fontSize: 13, padding: '16px' }}>
                Nenhum resultado encontrado para "{searchQuery}".
              </div>
            )}
          </div>
        )}
      </div>

      {loadingChapter ? (
        <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>Carregando capítulo...</div>
      ) : reading && (
        <>
          <section style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 14, padding: 18 }}>
            {crossRefOriginStack.length > 0 && (
              <button
                type="button"
                onClick={backToCrossReferenceOrigin}
                aria-label={`Voltar para ${crossReferenceOriginLabel(crossRefOriginStack[crossRefOriginStack.length - 1])}`}
                style={{ ...verseActionStyle, marginBottom: 14 }}
              >
                ← Voltar para {crossReferenceOriginLabel(crossRefOriginStack[crossRefOriginStack.length - 1])}
              </button>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <div>
                <h2 style={{ fontSize: 20, margin: 0 }}>{reading.reference}</h2>
                <span style={{ color: 'var(--muted)', fontSize: 11 }}>{reading.translationName}</span>
              </div>
              <span style={{ color: reading.completed ? 'var(--success-text)' : 'var(--accent2-text)', fontSize: 12, fontWeight: 700 }}>
                {reading.completed ? 'CONCLUÍDO' : `+${reading.xpReward} XP`}
              </span>
            </div>
            {selectedBook && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--muted)', marginBottom: 4 }}>
                  <span>Progresso em {selectedBook.name}</span>
                  <span>{selectedBook.completedChapters || 0} de {selectedBook.chapters} capítulos concluídos</span>
                </div>
                <div style={{ height: 6, borderRadius: 999, background: 'var(--border)', overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', borderRadius: 999, background: 'var(--accent)',
                    width: `${Math.min(100, Math.round(((selectedBook.completedChapters || 0) / selectedBook.chapters) * 100))}%`
                  }} />
                </div>
              </div>
            )}
            {findVideoForReading(bookId, chapter) && (
              <div style={{ marginBottom: 16 }}>
                <BibleProjectVideo
                  video={findVideoForReading(bookId, chapter)}
                  watched={watchedVideos.has(findVideoForReading(bookId, chapter).videoId)}
                  onWatched={(videoId) => setWatchedVideos((prev) => new Set(prev).add(videoId))}
                />
              </div>
            )}
            <div style={{ display: 'grid', gap: 14 }}>
              {reading.verses.map(verse => {
                const isFavorite = favorites.some(item => item.key === makeFavoriteKey({ translation, bookId, chapter, verse: verse.verse }));
                const isSelected = selectedVerse?.verse === verse.verse;

                return (
                  <div key={verse.verse} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <div style={{ minWidth: 22, paddingTop: 2 }}>
                      <sup style={{ color: 'var(--accent)', fontFamily: 'IBM Plex Sans, sans-serif', fontWeight: 700 }}>{verse.verse}</sup>
                    </div>
                    <div style={{ flex: 1 }}>
                      <p
                        onClick={() => setSelectedVerse(isSelected ? null : verse)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            setSelectedVerse(isSelected ? null : verse);
                          }
                        }}
                        role="button"
                        tabIndex={0}
                        style={{
                          fontFamily: 'Georgia, serif',
                          fontSize: 16,
                          lineHeight: 1.65,
                          margin: 0,
                          background: isFavorite ? 'rgba(245, 158, 11, .22)' : isSelected ? 'var(--accent-soft)' : 'transparent',
                          borderRadius: 8,
                          padding: isFavorite || isSelected ? '4px 8px' : '0',
                          cursor: 'pointer',
                          outline: 'none'
                        }}
                      >
                        {isFavorite ? '★ ' : ''}{verse.text}
                      </p>
                      {isSelected && (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                          <button type="button" onClick={() => toggleFavorite(verse)} style={verseActionStyle}>
                            {isFavorite ? '★ Desfavoritar' : '☆ Favoritar'}
                          </button>
                          <button type="button" onClick={() => copyVerse(verse)} style={verseActionStyle}>
                            Copiar
                          </button>
                          <button type="button" onClick={() => shareVerse(verse)} style={verseActionStyle}>
                            Compartilhar
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCrossReferences(verse)}
                            aria-expanded={crossRefs?.verse === verse.verse}
                            style={verseActionStyle}
                          >
                            Passagens relacionadas
                          </button>
                        </div>
                      )}
                      {isSelected && crossRefs?.verse === verse.verse && (
                        <div style={{
                          marginTop: 10, border: '1px solid var(--border)', borderRadius: 14,
                          padding: 12, background: 'var(--bg)'
                        }}>
                          <p style={{ fontSize: 12, fontWeight: 800, margin: '0 0 8px' }}>
                            Passagens relacionadas a {selectedBook?.name} {chapter}:{verse.verse}
                          </p>
                          {crossRefs.loading && (
                            <div role="status" aria-label="Carregando passagens relacionadas" style={{ display: 'grid', gap: 8 }}>
                              {[0, 1, 2].map((item) => (
                                <div key={item} style={{ minHeight: 44, borderRadius: 10, background: 'var(--card)', opacity: 0.55 }} />
                              ))}
                            </div>
                          )}
                          {crossRefs.error && (
                            <p role="alert" style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>{crossRefs.error}</p>
                          )}
                          {crossRefs.data?.status === 'unavailable' && (
                            <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0, lineHeight: 1.6 }}>
                              A fonte de referências cruzadas está indisponível agora. Tente de novo mais tarde.
                            </p>
                          )}
                          {crossRefs.data?.status === 'ok' && crossRefs.data.references.length === 0 && (
                            <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>
                              Nenhuma passagem relacionada registrada para este versículo.
                            </p>
                          )}
                          <div style={{ display: 'grid', gap: 8 }}>
                            {(crossRefs.data?.references || []).map((ref) => (
                              <button
                                key={`${ref.bookId}-${ref.chapter}-${ref.verse}-${ref.verseEnd}`}
                                type="button"
                                onClick={() => openCrossReference(ref)}
                                aria-label={`Abrir ${ref.reference} na Bíblia do app`}
                                style={{
                                  textAlign: 'left', minHeight: 44, borderRadius: 12, padding: '10px 12px',
                                  border: '1px solid var(--border)', background: 'var(--card)',
                                  color: 'var(--text)', cursor: 'pointer', fontFamily: 'inherit'
                                }}
                              >
                                <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
                                  <span style={{ fontSize: 13, fontWeight: 900, color: 'var(--accent)' }}>
                                    {ref.reference}
                                  </span>
                                  {ref.verses?.length > 0 && (
                                    <span style={{ fontSize: 10, fontWeight: 900, color: 'var(--muted)', letterSpacing: '.04em', whiteSpace: 'nowrap' }}>
                                      ARC 1911
                                    </span>
                                  )}
                                </span>
                                {ref.verses?.length > 0 && (
                                  <>
                                    <span style={{ display: 'block', fontSize: 13, color: 'var(--muted)', lineHeight: 1.55, marginTop: 3 }}>
                                      {ref.verses.map((v) => v.text).join(' ')}
                                    </span>
                                    <span style={{ display: 'block', fontSize: 10, color: 'var(--muted)', marginTop: 4 }}>
                                      Texto: {crossRefs.data.translationName}
                                    </span>
                                  </>
                                )}
                              </button>
                            ))}
                          </div>
                          {crossRefs.data && (
                            <p style={{ fontSize: 11, color: 'var(--muted)', margin: '10px 0 0', lineHeight: 1.6 }}>
                              {crossRefs.data.attribution}. Texto: {crossRefs.data.translationName}.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <button type="button" onClick={completeReading} disabled={reading.completed} style={{ ...buttonStyle, flex: 1, opacity: reading.completed ? .6 : 1 }}>
              {reading.completed ? 'Leitura concluída' : 'Concluir leitura e ganhar XP'}
            </button>
            <button type="button" onClick={goToNextChapter} style={{ ...buttonStyle, flex: 1, background: 'var(--accent2-text)' }}>
              Próximo capítulo
            </button>
          </div>
        </>
      )}

      {message && <p style={{ color: message.startsWith('+') ? 'var(--success-text)' : 'var(--danger)', fontSize: 13, textAlign: 'center', marginTop: 14 }}>{message}</p>}
    </main>
  );
}

const fieldStyle = {
  width: '100%', padding: '12px 10px', border: '1px solid var(--border)',
  borderRadius: 10, background: 'var(--card)', color: 'var(--text)', fontSize: 13
};

const verseActionStyle = {
  border: '1px solid var(--border)', borderRadius: 999, padding: '8px 14px', minHeight: 44,
  background: 'var(--card)', color: 'var(--text)', fontWeight: 700,
  fontSize: 13, cursor: 'pointer'
};

const buttonStyle = {
  width: '100%', border: 0, borderRadius: 10, padding: 14, marginTop: 14,
  background: 'var(--accent)', color: 'var(--on-accent)', fontWeight: 700, fontSize: 14
};