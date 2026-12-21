import { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  normalizeBookSlug,
  bookCacheKey,
  countSavedChapters,
  verifyTranslationIntegrity,
  runWithConcurrency,
  fetchWithRetry,
  missingChapterNumbers,
  mergeBookChapters,
  downloadStateFromIntegrity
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
import Icon from '../components/UI/Icon';
import {
  AnnotationsSheet, CompareSheet, NoteSheet, ReadingSettingsSheet, ReadingSheet
} from '../components/Bible/ReadingSheets';
import BookSelector from '../components/Bible/BookSelector';
import {
  HIGHLIGHT_COLORS, adjacentChapter, annotationsForChapter, highlightForVerse,
  mergeAnnotations, normalizeReadingPrefs, parseBibleReference, pickPortugueseVoice,
  canonicalTranslationName, licensedTranslations, getTranslation, booksForTranslation, isBookCovered,
  expectedChaptersFor, translationCoverageNote, selectionReference, selectionShareText, selectionVerses, speechQueue,
  splitRedLetter, translationShortLabel,
  toggleVerseSelection
} from '../utils/readingExperience';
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
const ANNOTATIONS_KEY = 'meucaminho_bible_annotations';
const READING_PREFS_KEY = 'meucaminho_reading_prefs';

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
    // Sem onblocked, abrir o banco com outra aba/versão segurando a
    // conexão deixava a promessa pendurada para sempre (download
    // "travado" sem erro). Agora falha visível e tentável de novo.
    request.onblocked = () => reject(new Error('Banco offline ocupado por outra aba do app. Feche as outras abas e tente de novo.'));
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
      transaction.onabort = () => reject(transaction.error || new Error('Gravação offline interrompida'));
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
      transaction.onabort = () => reject(transaction.error || new Error('Gravação offline interrompida'));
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
  // `books` aqui já vem filtrado pela cobertura da tradução; usar uma
  // variável de outro escopo lançava ReferenceError e o estado
  // "baixada offline" nunca era calculado.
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
      transaction.onabort = () => reject(transaction.error || new Error('Gravação offline interrompida'));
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
      transaction.onabort = () => reject(transaction.error || new Error('Gravação offline interrompida'));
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

function getLocalAnnotations() {
  try { return JSON.parse(localStorage.getItem(ANNOTATIONS_KEY) || '[]'); } catch { return []; }
}
function saveLocalAnnotations(items) {
  localStorage.setItem(ANNOTATIONS_KEY, JSON.stringify(items));
}
function getLocalReadingPrefs() {
  try { return normalizeReadingPrefs(JSON.parse(localStorage.getItem(READING_PREFS_KEY) || '{}')); }
  catch { return normalizeReadingPrefs(); }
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
    translationName: canonicalTranslationName(translation),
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
  const [coverageNotice, setCoverageNotice] = useState('');
  const [versionOfflineSaved, setVersionOfflineSaved] = useState(false);
  const [savingVersion, setSavingVersion] = useState(false);
  const [downloadedInfo, setDownloadedInfo] = useState({});
  const [history, setHistory] = useState(() => getLocalHistory());
  const [showFavorites, setShowFavorites] = useState(false);
  const [selectedVerse, setSelectedVerse] = useState(null);
  const [crossRefs, setCrossRefs] = useState(null); // { verse, loading, data, error }
  const [crossRefOriginStack, setCrossRefOriginStack] = useState([]);
  const [favorites, setFavorites] = useState(() => getFavorites());
  const [selection, setSelection] = useState(null);
  const [annotations, setAnnotations] = useState(() => getLocalAnnotations());
  const [readingPrefs, setReadingPrefs] = useState(() => getLocalReadingPrefs());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [structure, setStructure] = useState(null); // títulos/paralelas/vermelho da ONBV (CC BY-SA)
  const [annotationsOpen, setAnnotationsOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareItems, setCompareItems] = useState([]);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareError, setCompareError] = useState('');
  const [showHighlightColors, setShowHighlightColors] = useState(false);
  const [speechState, setSpeechState] = useState('idle'); // idle | playing | paused
  const [speakingVerse, setSpeakingVerse] = useState(null);
  const speechQueueRef = useRef([]);
  const speechIndexRef = useRef(0);
  const touchStartRef = useRef(null);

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
  const [searchNotice, setSearchNotice] = useState('');
  const searchTimerRef = useRef(null);

  // Verifica se há download parcial salvo ao mudar tradução
  useEffect(() => {
    checkPartialDownload();
  }, [translation]);

  async function checkPartialDownload() {
    const progress = await getDownloadProgress(translation);
    setHasPartialDownload(!!(progress?.completedChapters?.length));
  }

  async function performSearch(query, filter = searchFilter) {
    if (!query.trim() || query.length < 2) {
      setSearchResults([]);
      return;
    }

    setSearchLoading(true);
    setMessage('');
    setSearchNotice('');
    const reference = parseBibleReference(query, books);
    if (reference && !isBookCovered(books, translation, reference.bookId)) {
      setSearchNotice(`${translationCoverageNote(translation)} ${reference.bookName} não está nesta versão; troque a tradução para abrir esta passagem.`);
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }
    if (reference) {
      setSearchResults([{
        bookId: reference.bookId, bookName: reference.bookName,
        chapter: reference.chapter, verse: reference.verse || 1,
        verseEnd: reference.verseEnd || reference.verse || 1,
        text: 'Abrir esta passagem na leitura.',
        testament: getTestament(reference.bookId),
        reference: reference.verse
          ? `${reference.bookName} ${reference.chapter}:${reference.verse}${reference.verseEnd > reference.verse ? `-${reference.verseEnd}` : ''}`
          : `${reference.bookName} ${reference.chapter}`
      }]);
      setSearchLoading(false);
      return;
    }
    const foldText = (value) => String(value || '').normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const foldedQuery = foldText(query);

    try {
      const downloadedBooks = await listDownloadedBooks(translation);

      let results = [];

      if (downloadedBooks.length) {
        // Search in offline cache, livro por livro (sem carregar a Bíblia toda)
        for (const bookId of downloadedBooks) {
          const record = await getBookCache(translation, bookId);
          const chapters = record?.chapters || {};
          const testament = getTestament(bookId);
          if (filter !== 'all' && filter !== testament) continue;

          const book = books.find(b => b.id === normalizeBookSlug(bookId));
          if (!book) continue;

          for (const [chapterNum, chapterData] of Object.entries(chapters)) {
            if (!chapterData.verses) continue;

            for (const verse of chapterData.verses) {
              if (verse.text && foldText(verse.text).includes(foldedQuery)) {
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
        setSearchNotice('Busca por palavra usa a tradução baixada neste aparelho. Baixe a tradução para buscar; referência como “João 3:16” funciona sem download.');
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

      if (results.length > 100) setSearchNotice(`Mostrando os primeiros 100 de ${results.length} resultados na tradução baixada.`);
      else if (downloadedBooks.length && downloadedBooks.length < booksForTranslation(books, translation).length) setSearchNotice('Busca no download parcial salvo neste aparelho.');
      setSearchResults(results.slice(0, 100));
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
    window.clearTimeout(searchTimerRef.current);
    if (value.length >= 2) {
      searchTimerRef.current = window.setTimeout(() => performSearch(value), 250);
    } else {
      setSearchResults([]);
    }
  }

  function handleSearchFilterChange(filter) {
    setSearchFilter(filter);
    if (searchQuery.length >= 2) {
      performSearch(searchQuery, filter);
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
    const fallbackList = licensedTranslations([
      { id: 'onbv', name: 'Open Nova Bíblia Viva', language: 'pt-BR' }
    ]);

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
          return licensedTranslations(unique);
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
    setSelection(null);
    setShowHighlightColors(false);
    stopSpeech();
  }, [translation, bookId, chapter]);

  // Ao voltar de uma referência cruzada, reseleciona o versículo de origem.
  useEffect(() => {
    if (!pendingVerseRef.current || !reading?.verses) return;
    const pending = typeof pendingVerseRef.current === 'object'
      ? pendingVerseRef.current
      : { start: pendingVerseRef.current, end: pendingVerseRef.current };
    const verse = reading.verses.find((item) => item.verse === pending.start);
    if (verse && isReadingForPosition(reading, { translation, bookId, chapter })) {
      const end = Math.max(pending.start, Math.min(pending.end || pending.start,
        reading.verses[reading.verses.length - 1]?.verse || pending.start));
      setSelectedVerse(verse);
      setSelection({ anchor: pending.start, start: pending.start, end });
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
        setTranslations(licensedTranslations(versionData));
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

  // Versão só-NT aberta num livro do AT: estado honesto e vai para
  // Mateus 1, sem mostrar texto de outra versão disfarçado.
  useEffect(() => {
    if (!books.length || !bookId) return;
    if (!isBookCovered(books, translation, bookId)) {
      setCoverageNotice(`${translationCoverageNote(translation)} Abri Mateus 1.`);
      setBookId('matthew');
      setChapter(1);
    }
  }, [books.length, translation, bookId]);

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
      try {
        const info = await getDownloadedInfo();
        if (!active) return;
        setDownloadedInfo(info);
        if (books.length) {
          const integrity = await countSavedChaptersFor(translation, booksForTranslation(books, translation));
          if (!active) return;
          // Estado vem da integridade real do cache, por cobertura:
          // 1.189 capítulos (AT+NT) ou 260 (só NT).
          const state = downloadStateFromIntegrity(integrity);
          setVersionOfflineSaved(state.complete);
          setHasPartialDownload(state.partial);
          setDownloadProgress(state.percent);
        }
      } catch {
        // Cache ilegível não pode derrubar a leitura; o botão de
        // download continua disponível para refazer.
        if (active) { setVersionOfflineSaved(false); setHasPartialDownload(false); }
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


  useEffect(() => {
    let active = true;
    async function loadAnnotationsAndPrefs() {
      try {
        const [{ data: remoteAnnotations }, { data: remotePrefs }] = await Promise.all([
          api.get('/bible/annotations', { params: { limit: 100 } }),
          api.get('/bible/reading-preferences')
        ]);
        if (!active) return;
        const local = getLocalAnnotations();
        const merged = mergeAnnotations(remoteAnnotations.annotations || remoteAnnotations, local);
        persistAnnotations(merged);
        for (const item of local.filter((entry) => entry.pending)) {
          // Fila offline: tenta sincronizar sem apagar a cópia local.
          // eslint-disable-next-line no-await-in-loop
          await syncAnnotation(item);
        }
        if (remotePrefs?.preferences && !remotePrefs.isDefault) {
          const normalized = normalizeReadingPrefs(remotePrefs.preferences);
          setReadingPrefs(normalized);
          localStorage.setItem(READING_PREFS_KEY, JSON.stringify(normalized));
        }
      } catch {
        // Offline: destaques, notas e ajustes locais continuam valendo.
      }
    }
    loadAnnotationsAndPrefs();
    const onOnline = () => loadAnnotationsAndPrefs();
    window.addEventListener('online', onOnline);
    return () => { active = false; window.removeEventListener('online', onOnline); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Estrutura editorial (títulos de seção, paralelas, palavras de Jesus)
  // da ONBV via backend; sem fonte, a leitura segue sem esses itens.
  useEffect(() => {
    if (!bookId || !chapter) return undefined;
    let active = true;
    setStructure(null);
    api.get(`/bible/structure/${bookId}/${chapter}`)
      .then(({ data }) => { if (active && data?.status === 'ok') setStructure(data); })
      .catch(() => {});
    return () => { active = false; };
  }, [bookId, chapter]);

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
        translation,
        translationName: canonicalTranslationName(data.servedTranslation || translation, data.translationName)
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



  const chapterAnnotations = annotationsForChapter(annotations, bookId, chapter);
  const selectedText = selectionShareText({
    bookName: selectedBook?.name || bookId, chapter, selection,
    verses: reading?.verses || [], translationName: reading?.translationName
  });
  const selectedReference = selectionReference(selectedBook?.name || bookId, chapter, selection);
  const existingAnnotation = selection
    ? chapterAnnotations.find((item) => item.verseStart === selection.start && item.verseEnd === selection.end)
    : null;
  const existingNote = existingAnnotation?.note ? existingAnnotation : null;
  const existingHighlight = existingAnnotation?.color ? existingAnnotation : null;

  function persistAnnotations(next) {
    setAnnotations(next);
    saveLocalAnnotations(next);
  }

  async function syncAnnotation(item) {
    try {
      if (item.deleted) {
        if (item.id) await api.delete(`/bible/annotations/${item.id}`);
        // Sem id, nunca chegou ao servidor: basta purgar a cópia local.
        persistAnnotations(getLocalAnnotations().filter((entry) =>
          !(entry.bookId === item.bookId
            && entry.chapter === item.chapter && entry.verseStart === item.verseStart
            && entry.verseEnd === item.verseEnd)));
        return true;
      }
      const { data } = await api.post('/bible/annotations', item);
      const saved = data.annotation || data;
      persistAnnotations(mergeAnnotations([saved], getLocalAnnotations().map((entry) =>
        entry.bookId === item.bookId && entry.chapter === item.chapter
          && entry.verseStart === item.verseStart && entry.verseEnd === item.verseEnd
          ? { ...entry, ...saved, pending: false } : entry)));
      return true;
    } catch {
      return false;
    }
  }

  async function saveAnnotation(kind, extra = {}) {
    if (!selection || !selectedBook || !reading) return;
    if (!isReadingForPosition(reading, { translation, bookId, chapter })) {
      setMessage('Aguarde o capítulo carregar para anotar.');
      return;
    }
    const item = {
      id: existingAnnotation?.id,
      translation, bookId, bookName: selectedBook.name, chapter,
      verseStart: selection.start, verseEnd: selection.end,
      text: selectionVerses(selection, reading.verses).map((verse) => verse.text).join(' ').slice(0, 2000),
      color: kind === 'highlight' ? extra.color : (existingAnnotation?.color || null),
      note: kind === 'note' ? extra.note : (existingAnnotation?.note || ''),
      pending: true,
      updatedAt: new Date().toISOString()
    };
    const withoutSame = annotations.filter((entry) => !(
      entry.bookId === bookId && entry.chapter === chapter
      && entry.verseStart === selection.start && entry.verseEnd === selection.end));
    persistAnnotations([item, ...withoutSame]);
    const synced = await syncAnnotation(item);
    setMessage(synced
      ? (kind === 'note' ? 'Nota salva.' : 'Destaque salvo.')
      : 'Salvo neste aparelho. Sincroniza quando houver conexão.');
  }

  async function deleteAnnotation(item, part) {
    const remaining = {
      ...item,
      color: part === 'highlight' ? null : item.color,
      note: part === 'note' ? '' : item.note,
      pending: true,
      updatedAt: new Date().toISOString()
    };
    if (remaining.color || remaining.note) {
      persistAnnotations([remaining, ...annotations.filter((entry) => entry !== item)]);
      const synced = await syncAnnotation(remaining);
      setMessage(synced ? 'Anotação atualizada.' : 'Atualizada neste aparelho. Sincroniza quando houver conexão.');
      return;
    }
    const pendingDelete = { ...item, deleted: true, pending: true, updatedAt: new Date().toISOString() };
    persistAnnotations([pendingDelete, ...annotations.filter((entry) => entry !== item)]);
    const synced = await syncAnnotation(pendingDelete);
    setMessage(synced ? 'Anotação removida.' : 'Removida neste aparelho. Sincroniza quando houver conexão.');
  }

  async function updateReadingPrefs(nextPrefs) {
    const normalized = normalizeReadingPrefs(nextPrefs);
    setReadingPrefs(normalized);
    localStorage.setItem(READING_PREFS_KEY, JSON.stringify(normalized));
    try { await api.put('/bible/reading-preferences', { ...normalized, theme: normalized.theme === 'auto' ? 'system' : normalized.theme }); } catch { /* aparelho guarda */ }
  }

  function handleVerseTap(verse) {
    const next = toggleVerseSelection(selection, verse.verse);
    setSelection(next);
    setSelectedVerse(next ? verse : null);
    setShowHighlightColors(false);
    if (!next) setCrossRefs(null);
  }

  async function copySelection() {
    try {
      await navigator.clipboard.writeText(selectedText);
      setMessage('Seleção copiada.');
    } catch { setMessage('Não foi possível copiar neste aparelho.'); }
  }

  async function shareSelection() {
    try {
      if (navigator.share) await navigator.share({ title: selectedReference, text: selectedText });
      else await copySelection();
    } catch { /* cancelado */ }
  }

  async function favoriteSelection() {
    const verses = selectionVerses(selection, reading?.verses || []);
    // Favoritar a seleção nunca desfavorita quem já era favorito.
    const missing = verses.filter((verse) => !favorites.some((item) =>
      item.key === makeFavoriteKey({ translation, bookId, chapter, verse: verse.verse })));
    if (!missing.length) {
      setMessage(verses.length === 1 ? 'Versículo já é favorito.' : 'Seleção já está nos favoritos.');
      return;
    }
    for (const verse of missing) {
      // eslint-disable-next-line no-await-in-loop
      await toggleFavorite(verse);
    }
  }

  async function compareSelection() {
    if (!selection || !selectedBook) return;
    setCompareOpen(true);
    setCompareLoading(true);
    setCompareError('');
    const others = translations.filter((item) => item.id !== translation && isBookCovered(books, item.id, bookId)).slice(0, 6);
    const current = {
      translation, translationName: canonicalTranslationName(reading?.servedTranslation || translation, reading?.translationName),
      verses: selectionVerses(selection, reading?.verses || [])
    };
    try {
      const loaded = await Promise.all(others.map(async (version) => {
        try {
          const cache = await getBookCache(version.id, bookId);
          const cached = cache?.chapters?.[chapter];
          if (cached?.verses?.length) {
            return {
              translation: version.id,
              translationName: canonicalTranslationName(version.id, cached.translationName || version.name),
              verses: cached.verses.filter((verse) => verse.verse >= selection.start && verse.verse <= selection.end)
            };
          }
          const { data } = await api.get(`/bible/${bookId}/${chapter}`, { params: { translation: version.id } });
          return {
            translation: version.id,
            translationName: canonicalTranslationName(data.servedTranslation || version.id, data.translationName || version.name),
            verses: (data.verses || []).filter((verse) => verse.verse >= selection.start && verse.verse <= selection.end)
          };
        } catch {
          return { translation: version.id, translationName: canonicalTranslationName(version.id, version.name), verses: [] };
        }
      }));
      setCompareItems([current, ...loaded]);
      if (!loaded.some((item) => item.verses.length)) {
        setCompareError('As outras traduções do catálogo não responderam agora. A tradução atual continua exibida.');
      }
    } finally {
      setCompareLoading(false);
    }
  }

  function stopSpeech() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    speechQueueRef.current = [];
    speechIndexRef.current = 0;
    setSpeechState('idle');
    setSpeakingVerse(null);
  }

  function speakNext() {
    const queue = speechQueueRef.current;
    const item = queue[speechIndexRef.current];
    if (!item) { stopSpeech(); return; }
    const utterance = new SpeechSynthesisUtterance(item.text);
    const voice = pickPortugueseVoice(window.speechSynthesis.getVoices());
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || 'pt-BR';
    utterance.rate = 0.95;
    utterance.onstart = () => setSpeakingVerse(item.verse);
    utterance.onend = () => { speechIndexRef.current += 1; speakNext(); };
    utterance.onerror = () => { speechIndexRef.current += 1; speakNext(); };
    window.speechSynthesis.speak(utterance);
  }

  function toggleSpeech() {
    if (!('speechSynthesis' in window)) {
      setMessage('Este aparelho não oferece leitura em voz alta no navegador.');
      return;
    }
    if (speechState === 'playing') {
      window.speechSynthesis.pause();
      setSpeechState('paused');
      return;
    }
    if (speechState === 'paused') {
      window.speechSynthesis.resume();
      setSpeechState('playing');
      return;
    }
    const voice = pickPortugueseVoice(window.speechSynthesis.getVoices());
    if (!voice) {
      setMessage('Nenhuma voz em português foi encontrada neste aparelho. A leitura em voz alta não foi iniciada.');
      return;
    }
    speechQueueRef.current = speechQueue(reading?.verses || [], reading?.reference || '');
    speechIndexRef.current = 0;
    setSpeechState('playing');
    speakNext();
  }

  useEffect(() => () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);

  function goToAdjacent(direction) {
    const target = adjacentChapter(books, bookId, chapter, direction);
    if (!target) return;
    setBookId(target.bookId);
    setChapter(target.chapter);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    setSelection(null);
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

    const coveredBooks = booksForTranslation(books, translation);
    const totalChapters = coveredBooks.reduce((sum, book) => sum + book.chapters, 0);
    const savedByBook = {};
    // Progresso conta SÓ o que está de fato no cache. Antes ele nascia
    // do registro de progresso antigo: capítulo que o registro dizia
    // ter, mas o cache não tinha, era pulado na retomada para sempre.
    const completedChapters = new Set();
    const refreshProgress = () => {
      setDownloadProgress(totalChapters > 0
        ? Math.min(100, Math.round((completedChapters.size / totalChapters) * 100)) : 0);
    };

    try {
      const downloadedBooks = new Set(await listDownloadedBooks(translation));
      for (const bookId of downloadedBooks) {
        const record = await getBookCache(translation, bookId);
        if (record) savedByBook[normalizeBookSlug(bookId)] = record;
      }
      for (const book of coveredBooks) {
        const bookId = normalizeBookSlug(book.id);
        for (const n of Object.keys(savedByBook[bookId]?.chapters || {})) {
          completedChapters.add(`${bookId}:${n}`);
        }
      }
      refreshProgress();

      // 3 livros por vez: 5 livros × capítulos em paralelo saturava o
      // backend gratuito e os timeouts viravam "download travado".
      await runWithConcurrency(coveredBooks, 3, async (book) => {
        const bookId = normalizeBookSlug(book.id);
        const existing = savedByBook[bookId];
        if (existing && !missingChapterNumbers(book, existing.chapters).length) {
          refreshProgress();
          return;
        }

        // Começa do que já está salvo e mescla o que baixar: retomar
        // nunca apaga capítulo já gravado.
        let chapters = { ...(existing?.chapters || {}) };
        try {
          const { data } = await api.get(`/bible/${translation}/${bookId}`, { timeout: 120000 });
          const fetched = {};
          for (const ch of data.chapters || []) {
            if (Array.isArray(ch.verses) && ch.verses.length) {
              fetched[ch.chapter] = {
                book: book.name, bookId, chapter: ch.chapter,
                reference: `${book.name} ${ch.chapter}`,
                verses: ch.verses, translation,
                translationName: canonicalTranslationName(data.servedTranslation || translation, data.translationName),
                servedTranslation: data.servedTranslation,
                completed: false, xpReward: 10,
                storedAt: new Date().toISOString()
              };
            }
          }
          chapters = mergeBookChapters(chapters, fetched);
        } catch {
          // Livro inteiro falhou: o fallback por capítulo abaixo cobre.
        }
        for (const n of Object.keys(chapters)) completedChapters.add(`${bookId}:${n}`);
        refreshProgress();

        // Fallback só dos capítulos que faltam (livro parcial da rota
        // inteira, capítulo vazio ou falha total), com progresso vivo.
        const missing = missingChapterNumbers(book, chapters);
        if (missing.length) {
          await runWithConcurrency(missing, 4, async (chapterNumber) => {
            try {
              const chapterData = await fetchWithRetry(async () => {
                const response = await api.get(`/bible/${bookId}/${chapterNumber}`, { params: { translation }, timeout: 20000 });
                if (!Array.isArray(response.data?.verses) || !response.data.verses.length) {
                  throw new Error('Capítulo vazio');
                }
                return response.data;
              }, 3, 600);
              chapters[chapterNumber] = { ...chapterData, storedAt: new Date().toISOString() };
              completedChapters.add(`${bookId}:${chapterNumber}`);
              refreshProgress();
            } catch {
              // Fica faltando; a integridade final nomeia o livro.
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

      // Integridade pela COBERTURA da tradução: versão só-NT fecha em
      // 260 capítulos. Antes comparava com os 66 livros (1.189) e o
      // download de BLPT/TFT nunca era marcado concluído.
      const integrity = verifyTranslationIntegrity(savedByBook, coveredBooks);
      setDownloadedInfo(await getDownloadedInfo());

      if (integrity.complete) {
        await clearDownloadProgress(translation);
        setVersionOfflineSaved(true);
        setHasPartialDownload(false);
        setDownloadProgress(100);
        setMessage(`Tradução salva para acesso offline (${formatChapters(integrity.totalSaved)} capítulos).`);
      } else if (integrity.totalSaved > 0) {
        setVersionOfflineSaved(false);
        setHasPartialDownload(true);
        setDownloadProgress(downloadStateFromIntegrity(integrity).percent);
        const missingNames = integrity.missingBooks
          .map(id => coveredBooks.find(book => normalizeBookSlug(book.id) === normalizeBookSlug(id))?.name || id)
          .slice(0, 4)
          .join(', ');
        setMessage(`Download incompleto: ${formatChapters(integrity.totalSaved)} de ${formatChapters(integrity.totalExpected)} capítulos. Faltam capítulos de: ${missingNames}${integrity.missingBooks.length > 4 ? '…' : ''}. Toque em "Continuar download" para retomar de onde parou.`);
      } else {
        throw new Error('Nenhum capítulo foi baixado');
      }
    } catch (error) {
      const quota = error?.name === 'QuotaExceededError'
        || /quota/i.test(String(error?.message || ''));
      setMessage(quota
        ? 'O aparelho ficou sem espaço para salvar esta tradução. Libere espaço ou remova outra tradução baixada e tente de novo.'
        : 'Não foi possível baixar esta tradução. Verifique a conexão e tente novamente — o que já baixou fica salvo e a retomada continua de onde parou.');
      setHasPartialDownload(completedChapters.size > 0);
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
    <main
      className="reading-surface reading-page"
      data-reading-theme={readingPrefs.theme === 'auto' ? undefined : readingPrefs.theme}
      style={{ paddingBottom: selection ? 320 : 190 }}
    >
      <div className="reading-topbar" aria-label="Ferramentas de leitura">
        <button
          type="button" className="reading-icon-button" onClick={toggleSpeech}
          aria-pressed={speechState !== 'idle'}
          aria-label={speechState === 'playing' ? 'Pausar áudio' : speechState === 'paused' ? 'Continuar áudio' : 'Ouvir capítulo'}
        >
          <Icon name={speechState === 'playing' ? 'pause' : 'volume'} size={23} />
        </button>
        {speechState !== 'idle' && (
          <button type="button" className="reading-icon-button" onClick={stopSpeech} aria-label="Parar áudio">
            <Icon name="x" size={20} />
          </button>
        )}
        <button
          type="button" className="reading-icon-button"
          onClick={() => setShowSearch((value) => !value)}
          aria-expanded={showSearch} aria-label="Buscar na Bíblia"
        >
          <Icon name="search" size={23} />
        </button>
        <button
          type="button" className="reading-icon-button"
          onClick={() => setLibraryOpen(true)}
          aria-label="Menu da leitura: biblioteca, destaques, planos e ajustes"
        >
          <Icon name="menu" size={23} />
        </button>
        <button
          type="button" className="reading-translation-pill"
          onClick={() => setLibraryOpen(true)}
          aria-label={`Tradução atual: ${canonicalTranslationName(translation)}. Toque para trocar`}
        >
          {translationShortLabel(translation)}
        </button>
      </div>
      {coverageNotice && (
        <div role="status" style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 12px', margin: "12px 0 0" }}>
          <span style={{ fontSize: 13, lineHeight: 1.5 }}>{coverageNotice}</span>
          <button type="button" className="reading-tool-button" aria-label="Dispensar aviso de cobertura" onClick={() => setCoverageNotice('')}>Entendi</button>
        </div>
      )}

        {showSearch && (
          <div style={{ marginTop: 12, display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                placeholder="Palavra ou referência, ex.: João 3:16"
                value={searchQuery}
                onChange={handleSearchChange}
                style={{
                  flex: 1,
                  padding: '12px 14px',
                  border: '1px solid var(--reading-border)',
                  borderRadius: 10,
                  background: 'var(--reading-chip)',
                  color: 'inherit',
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

            {searchNotice && <p role="status" style={{ color: 'var(--muted)', fontSize: 13, lineHeight: 1.6, margin: 0 }}>{searchNotice}</p>}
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
                      pendingVerseRef.current = { start: result.verse, end: result.verseEnd || result.verse };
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
                      color: 'var(--text)',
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

      {loadingChapter ? (
        <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>Carregando capítulo...</div>
      ) : reading && (
        <>
          <section
            aria-label={`${reading.reference}, ${reading.translationName}`}
            onTouchStart={(event) => { touchStartRef.current = event.touches[0]?.clientX ?? null; }}
            onTouchEnd={(event) => {
              const start = touchStartRef.current;
              const end = event.changedTouches[0]?.clientX;
              touchStartRef.current = null;
              if (start == null || end == null || Math.abs(end - start) < 70) return;
              goToAdjacent(end < start ? 1 : -1);
            }}
          >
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, marginBottom: 6 }}>
              <h2 className="sr-only">{reading.reference}</h2>
              <span style={{ color: 'var(--reading-muted)', fontSize: 12 }}>
                {selectedBook ? `${selectedBook.completedChapters || 0} de ${selectedBook.chapters} capítulos de ${selectedBook.name} concluídos` : reading.translationName}
              </span>
              <span style={{ color: reading.completed ? 'var(--success-text)' : 'var(--reading-accent2)', fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>
                {reading.completed ? 'CONCLUÍDO' : `+${reading.xpReward} XP`}
              </span>
            </div>
            {selectedBook && (
              <div aria-hidden="true" style={{ height: 3, borderRadius: 999, background: 'var(--reading-border)', overflow: 'hidden', marginBottom: 18 }}>
                <div style={{
                  height: '100%', borderRadius: 999, background: 'var(--reading-accent)',
                  width: `${Math.min(100, Math.round(((selectedBook.completedChapters || 0) / selectedBook.chapters) * 100))}%`
                }} />
              </div>
            )}
            <div
              className="reading-flow"
              style={{
                fontFamily: readingPrefs.fontFamily === 'serif' ? "Georgia, 'Times New Roman', serif" : "'IBM Plex Sans', sans-serif",
                fontSize: Math.max(readingPrefs.fontSize, 19),
                lineHeight: readingPrefs.lineHeight
              }}
              aria-label={`${reading.reference}, ${reading.translationName}. Toque num versículo para selecionar; toque em outro para selecionar o intervalo.`}
            >
              {reading.verses.map(verse => {
                const isFavorite = favorites.some(item => item.key === makeFavoriteKey({ translation, bookId, chapter, verse: verse.verse }));
                const isSelected = selection && verse.verse >= selection.start && verse.verse <= selection.end;
                const highlight = highlightForVerse(chapterAnnotations, verse.verse);
                const hasNote = chapterAnnotations.some((item) => item.note
                  && verse.verse >= item.verseStart && verse.verse <= item.verseEnd);
                const highlightColor = HIGHLIGHT_COLORS.find((color) => color.id === highlight?.color);

                const headings = (structure?.headings || []).filter((item) => item.verse === verse.verse);
                const redSpans = (structure?.redLetter || [])
                  .filter((item) => item.verse === verse.verse);
                return (
                  <span key={verse.verse}>
                    {headings.map((heading, headingIndex) => (
                      <span key={headingIndex} style={{ display: 'block' }}>
                        <span className="reading-chapter-heading" style={{ display: 'block' }}>{heading.title}</span>
                        {heading.parallels && (
                          <span className="reading-parallels" style={{ display: 'block' }}>{heading.parallels}</span>
                        )}
                      </span>
                    ))}
                    {verse.verse === reading.verses[0]?.verse && (
                      <span className="reading-dropcap" aria-hidden="true">{chapter}</span>
                    )}
                    <span
                      role="button"
                      tabIndex={0}
                      className="reading-verse"
                      data-selected={isSelected ? 'true' : 'false'}
                      data-speaking={speakingVerse === verse.verse ? 'true' : 'false'}
                      aria-pressed={Boolean(isSelected)}
                      aria-label={`${selectedBook?.name || ''} ${chapter}:${verse.verse}. ${verse.text}`}
                      onClick={() => handleVerseTap(verse)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          handleVerseTap(verse);
                        }
                      }}
                    >
                      {verse.verse !== reading.verses[0]?.verse && (
                        <span className="reading-verse-number" aria-hidden="true">{verse.verse}</span>
                      )}
                      <span>
                        <span
                          className="reading-verse-text"
                          style={highlightColor ? { background: highlightColor.background } : undefined}
                        >
                          {splitRedLetter(verse.text, redSpans).map((segment, segmentIndex) => (
                            <span key={segmentIndex} className={segment.red ? 'reading-red-letter' : undefined}>
                              {segment.text}
                            </span>
                          ))}
                        </span>
                        {(isFavorite || hasNote) && (
                          <span className="reading-verse-marks" aria-hidden="true">
                            {isFavorite && <Icon name="star" size={15} />}
                            {hasNote && <Icon name="note" size={15} />}
                          </span>
                        )}
                      </span>
                    </span>{' '}
                      {crossRefs?.verse === verse.verse && (
                        <div style={{
                          clear: 'both', fontSize: 14, lineHeight: 1.5,
                          margin: '14px 0', border: '1px solid var(--reading-border)', borderRadius: 14,
                          padding: 12, background: 'var(--reading-chip)'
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
                  </span>
                );
              })}
            </div>
            {getTranslation(reading?.servedTranslation || translation)?.attribution && (
              <p className="reading-attribution">{getTranslation(reading?.servedTranslation || translation).attribution}</p>
            )}
            {structure?.attribution
              && ((structure.headings || []).length > 0 || (structure.redLetter || []).length > 0) && (
              <p className="reading-attribution">{structure.attribution}</p>
            )}
            {findVideoForReading(bookId, chapter) && (
              <div style={{ marginTop: 20, clear: 'both' }}>
                <BibleProjectVideo
                  video={findVideoForReading(bookId, chapter)}
                  watched={watchedVideos.has(findVideoForReading(bookId, chapter).videoId)}
                  onWatched={(videoId) => setWatchedVideos((prev) => new Set(prev).add(videoId))}
                />
              </div>
            )}
          </section>
          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <button type="button" onClick={completeReading} disabled={reading.completed} style={{ ...buttonStyle, flex: 1, opacity: reading.completed ? .6 : 1 }}>
              {reading.completed ? 'Leitura concluída' : 'Concluir leitura e ganhar XP'}
            </button>
            <button type="button" onClick={() => goToAdjacent(1)} disabled={!adjacentChapter(books, bookId, chapter, 1)} style={{ ...buttonStyle, flex: 1, background: 'var(--accent2-text)' }}>
              Próximo capítulo
            </button>
          </div>
        </>
      )}


      {reading && (
        <div
          className="reading-bottombar reading-surface"
          data-reading-theme={readingPrefs.theme === 'auto' ? undefined : readingPrefs.theme}
          aria-label="Navegação do capítulo"
        >
          <button
            type="button" className="reading-play-button" onClick={toggleSpeech}
            aria-pressed={speechState !== 'idle'}
            aria-label={speechState === 'playing' ? 'Pausar áudio' : speechState === 'paused' ? 'Continuar áudio' : 'Ouvir capítulo'}
          >
            <Icon name={speechState === 'playing' ? 'pause' : 'play'} size={22} />
          </button>
          <button
            type="button" className="reading-icon-button" onClick={() => goToAdjacent(-1)}
            disabled={!adjacentChapter(books, bookId, chapter, -1)} aria-label="Capítulo anterior"
          >
            <Icon name="chevronLeft" size={24} />
          </button>
          <button
            type="button" className="reading-bottombar-pill" onClick={() => setPickerOpen(true)}
            aria-label={`Abrir seletor de livros. Atual: ${selectedBook?.name || ''} ${chapter}`}
          >
            {selectedBook?.name || 'Livro'} {chapter}
          </button>
          <button
            type="button" className="reading-icon-button" onClick={() => goToAdjacent(1)}
            disabled={!adjacentChapter(books, bookId, chapter, 1)} aria-label="Próximo capítulo"
          >
            <Icon name="chevronRight" size={24} />
          </button>
        </div>
      )}

      {selection && reading && (
        <div className="verse-action-bar" role="toolbar" aria-label={`Ações para ${selectedReference}`}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <strong style={{ fontSize: 14 }}>{selectedReference}</strong>
            <button type="button" className="reading-tool-button" onClick={() => { setSelection(null); setSelectedVerse(null); setCrossRefs(null); }} aria-label="Limpar seleção">
              <Icon name="x" size={17} /> Limpar
            </button>
          </div>
          {showHighlightColors && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }} aria-label="Cores do destaque">
              {HIGHLIGHT_COLORS.map((color) => (
                <button
                  key={color.id} type="button" className="highlight-swatch"
                  aria-label={`Destacar em ${color.label}`}
                  aria-pressed={existingHighlight?.color === color.id}
                  style={{ background: color.background }}
                  onClick={() => saveAnnotation('highlight', { color: color.id })}
                />
              ))}
              {existingHighlight && (
                <button type="button" className="reading-tool-button" onClick={() => deleteAnnotation(existingHighlight, 'highlight')}>
                  Remover destaque
                </button>
              )}
            </div>
          )}
          <div className="verse-action-grid">
            <button type="button" className="verse-action-button" aria-expanded={showHighlightColors} onClick={() => setShowHighlightColors((value) => !value)}>
              <Icon name="highlight" size={21} /> Destacar
            </button>
            <button type="button" className="verse-action-button" onClick={favoriteSelection}>
              <Icon name="star" size={21} /> Favoritar
            </button>
            <button type="button" className="verse-action-button" onClick={() => setNoteOpen(true)}>
              <Icon name="note" size={21} /> {existingNote ? 'Editar nota' : 'Nota'}
            </button>
            <button type="button" className="verse-action-button" onClick={copySelection}>
              <Icon name="copy" size={21} /> Copiar
            </button>
            <button type="button" className="verse-action-button" onClick={shareSelection}>
              <Icon name="share" size={21} /> Compartilhar
            </button>
            <button type="button" className="verse-action-button" onClick={compareSelection}>
              <Icon name="columns" size={21} /> Comparar
            </button>
            <button
              type="button" className="verse-action-button"
              aria-expanded={crossRefs?.verse === selection.start}
              onClick={() => toggleCrossReferences(reading.verses.find((verse) => verse.verse === selection.start) || { verse: selection.start })}
            >
              <Icon name="link" size={21} /> Relacionadas
            </button>
            <button type="button" className="verse-action-button" onClick={() => setAnnotationsOpen(true)}>
              <Icon name="scroll" size={21} /> Meus itens
            </button>
          </div>
        </div>
      )}

      <ReadingSheet
        open={libraryOpen} title="Biblioteca"
        subtitle="Tradução, offline, favoritos, destaques, planos e ajustes."
        onClose={() => setLibraryOpen(false)}
      >
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }} aria-label="Atalhos da leitura">
          <button type="button" className="reading-tool-button" onClick={() => { setLibraryOpen(false); setAnnotationsOpen(true); }}>
            <Icon name="highlight" size={18} /> Destaques e notas
          </button>
          <Link to="/planos" className="reading-tool-button" onClick={() => setLibraryOpen(false)}>
            <Icon name="calendar" size={18} /> Planos
          </Link>
          <button type="button" className="reading-tool-button" onClick={() => { setLibraryOpen(false); setSettingsOpen(true); }}>
            <Icon name="sliders" size={18} /> Ajustes de leitura
          </button>
        </div>
      {/* Traduções já baixadas neste aparelho (visível ao entrar) */}
      <section style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 14, padding: 14, marginBottom: 14 }}>
        <h2 style={{ fontSize: 15, margin: '0 0 8px' }}>⬇ Baixadas neste aparelho</h2>
        {Object.keys(downloadedInfo).length === 0 ? (
          <p style={{ color: 'var(--muted)', fontSize: 13, margin: 0 }}>
            Nenhuma tradução baixada ainda. Baixe uma abaixo para ler sem internet
            ({estimateDownloadSize(expectedChaptersFor(translation, books)).label}).
          </p>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {Object.entries(downloadedInfo).map(([id, info]) => {
              const version = translations.find(item => item.id === id);
              const expected = expectedChaptersFor(id, books);
              const complete = info.savedChapters >= expected;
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
                  <strong style={{ fontSize: 14 }}>{version?.name || canonicalTranslationName(id)}</strong>
                  {getTranslation(id)?.license && (
                    <span style={{ display: 'block', fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                      {getTranslation(id).license}{getTranslation(id).note ? ` · ${getTranslation(id).note}` : ''}
                    </span>
                  )}
                  <span style={{ display: 'block', fontSize: 12, color: complete ? 'var(--success-text)' : 'var(--accent2-text)', fontWeight: 700, marginTop: 2 }}>
                    {complete
                      ? `✓ Baixada offline · ${formatChapters(info.savedChapters)} capítulos`
                      : `Download parcial · ${formatChapters(info.savedChapters)} de ${formatChapters(expected)} capítulos — toque para continuar`}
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
                  {translations.find(item => item.id === entry.translation)?.name || canonicalTranslationName(entry.translation)}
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

      <label style={{ display: 'grid', gap: 6, marginBottom: 16, fontSize: 13, fontWeight: 800 }}>
        Tradução
        <select value={translation} onChange={event => setTranslation(event.target.value)} style={fieldStyle} aria-label="Tradução da Bíblia">
          {translations.map(version => {
            const suffix = translationOfflineSuffix(downloadedInfo[version.id], expectedChaptersFor(version.id, books));
            return (
              <option key={version.id} value={version.id}>
                {version.name} ({version.language}){version.note ? ` · ${version.note}` : ''}{suffix}
              </option>
            );
          })}
        </select>
      </label>
      {(translationCoverageNote(translation) || getTranslation(translation)?.attribution) && (
        <p style={{ fontSize: 11, color: 'var(--muted)', lineHeight: 1.5, margin: '-8px 0 16px' }}>
          {translationCoverageNote(translation)} {getTranslation(translation)?.attribution || ''}
        </p>
      )}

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
          ✓ Baixada offline · {formatChapters(downloadedInfo[translation]?.savedChapters || expectedChaptersFor(translation, books))} capítulos neste aparelho.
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
            Continuar download · {formatChapters(downloadedInfo[translation]?.savedChapters || 0)} de {formatChapters(expectedChaptersFor(translation, books))} capítulos ({downloadProgress}%)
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
            `✓ Disponível Offline · ${formatChapters(downloadedInfo[translation]?.savedChapters || expectedChaptersFor(translation, books))} capítulos`
          ) : hasPartialDownload ? (
            'Retomar download'
          ) : (
            `⬇ Baixar para ler offline (${estimateDownloadSize(expectedChaptersFor(translation, books)).label})`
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

      </ReadingSheet>

      <ReadingSettingsSheet
        open={settingsOpen} prefs={readingPrefs}
        onChange={updateReadingPrefs} onClose={() => setSettingsOpen(false)}
      />
      <BookSelector
        open={pickerOpen} books={booksForTranslation(books, translation)} bookId={bookId} chapter={chapter}
        history={history} theme={readingPrefs.theme}
        onSelect={(nextBookId, nextChapter) => { setBookId(nextBookId); setChapter(nextChapter); window.scrollTo({ top: 0 }); }}
        onOpenRecent={(entry) => openBibleRef(entry)}
        onClose={() => setPickerOpen(false)}
      />
      <NoteSheet
        open={noteOpen} reference={selectedReference} initialText={existingNote?.note || ''}
        onSave={async (note) => { await saveAnnotation('note', { note }); setNoteOpen(false); }}
        onDelete={async () => { if (existingNote) await deleteAnnotation(existingNote, 'note'); setNoteOpen(false); }}
        onClose={() => setNoteOpen(false)}
      />
      <CompareSheet
        open={compareOpen} reference={selectedReference} items={compareItems}
        loading={compareLoading} error={compareError} onClose={() => setCompareOpen(false)}
      />
      <AnnotationsSheet
        open={annotationsOpen} favorites={favorites}
        annotations={annotations.filter((item) => !item.deleted)}
        onOpen={(item) => {
          pendingVerseRef.current = { start: item.verse || item.verseStart, end: item.verseEnd || item.verse || item.verseStart };
          openBibleRef({ translation: item.translation, bookId: item.bookId, chapter: item.chapter });
        }}
        onRemoveFavorite={removeFavorite}
        onDeleteAnnotation={deleteAnnotation}
        onClose={() => setAnnotationsOpen(false)}
      />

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