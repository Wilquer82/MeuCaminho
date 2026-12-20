// Lógica pura da experiência de leitura (seleção, conforto, busca por
// referência, áudio e anotações locais). Testável em node.
export const HIGHLIGHT_COLORS = [
  { id: 'yellow', label: 'Amarelo', background: 'rgba(250, 204, 21, .42)' },
  { id: 'green', label: 'Verde', background: 'rgba(74, 222, 128, .38)' },
  { id: 'blue', label: 'Azul', background: 'rgba(96, 165, 250, .38)' },
  { id: 'pink', label: 'Rosa', background: 'rgba(244, 114, 182, .36)' },
  { id: 'purple', label: 'Roxo', background: 'rgba(192, 132, 252, .38)' }
];

export const DEFAULT_READING_PREFS = {
  fontSize: 18,
  lineHeight: 1.75,
  fontFamily: 'serif',
  theme: 'dark'
};

export function normalizeReadingPrefs(value = {}) {
  const fontSize = Math.min(26, Math.max(15, Number(value.fontSize) || DEFAULT_READING_PREFS.fontSize));
  const lineHeight = Math.min(2.1, Math.max(1.45, Number(value.lineHeight) || DEFAULT_READING_PREFS.lineHeight));
  return {
    fontSize,
    lineHeight: Math.round(lineHeight * 100) / 100,
    fontFamily: value.fontFamily === 'sans' ? 'sans' : 'serif',
    theme: ['auto', 'system', 'light', 'dark', 'sepia'].includes(value.theme) ? (value.theme === 'system' ? 'auto' : value.theme) : 'dark'
  };
}

// Seleção sempre contígua: tocar num versículo começa; tocar em outro
// expande/reduz o intervalo entre a âncora e ele; tocar de novo no único
// selecionado limpa. Nunca gera seleção furada.
export function toggleVerseSelection(selection, verse) {
  const value = Math.floor(Number(verse));
  if (!Number.isInteger(value) || value < 1) return null;
  if (!selection) return { anchor: value, start: value, end: value };
  if (selection.start === value && selection.end === value) return null;
  const anchor = selection.anchor || selection.start;
  return {
    anchor,
    start: Math.min(anchor, value),
    end: Math.max(anchor, value)
  };
}

export function selectionVerses(selection, verses = []) {
  if (!selection) return [];
  return verses.filter((item) => item.verse >= selection.start && item.verse <= selection.end);
}

export function selectionReference(bookName, chapter, selection) {
  if (!selection) return `${bookName} ${chapter}`;
  return selection.start === selection.end
    ? `${bookName} ${chapter}:${selection.start}`
    : `${bookName} ${chapter}:${selection.start}-${selection.end}`;
}

export function selectionShareText({ bookName, chapter, selection, verses = [], translationName }) {
  const text = selectionVerses(selection, verses).map((item) => item.text).join(' ');
  const ref = selectionReference(bookName, chapter, selection);
  return translationName ? `"${text}"\n— ${ref} (${translationName})` : `"${text}"\n— ${ref}`;
}

function fold(value) {
  return String(value || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

const BOOK_ALIASES = {
  salmo: 'psalms', salmos: 'psalms', canticos: 'songofsolomon',
  cantares: 'songofsolomon', atos: 'acts', apocalipse: 'revelation'
};

// "João 3:16", "joao 3 16", "1 Coríntios 13", "Salmos 23:1-6".
export function parseBibleReference(query, books = []) {
  const raw = String(query || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9:\-\s]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!raw) return null;
  const match = raw.match(/^(.*?)\s+(\d{1,3})(?:\s*:\s*(\d{1,3})(?:\s*-\s*(\d{1,3}))?|\s+(\d{1,3}))?$/);
  if (!match) return null;
  const [, namePart, chapterRaw, verseRaw, verseEndRaw, spacedVerseRaw] = match;
  const wanted = fold(namePart);
  const aliasId = BOOK_ALIASES[wanted];
  const book = books.find((item) => item.id === aliasId)
    || books.find((item) => fold(item.name) === wanted)
    || books.find((item) => fold(item.name).startsWith(wanted) && wanted.length >= 3);
  if (!book) return null;
  const chapter = Number(chapterRaw);
  if (chapter < 1 || chapter > book.chapters) return null;
  const verse = Number(verseRaw || spacedVerseRaw || 0) || null;
  const verseEnd = Number(verseEndRaw || 0) || verse;
  if (verse && (verse < 1 || verse > 200 || verseEnd < verse || verseEnd > 200)) return null;
  return { bookId: book.id, bookName: book.name, chapter, verse, verseEnd };
}

export function annotationKey(item) {
  return [item.bookId, item.chapter, item.verseStart, item.verseEnd].join(':');
}

// Une anotações da conta com a cópia local. A local pendente (criada
// offline) vence até sincronizar; exclusões locais pendentes somem da
// lista mas continuam na fila até o servidor confirmar.
export function mergeAnnotations(remote = [], local = []) {
  const byKey = new Map();
  for (const item of remote) {
    if (item?.bookId) byKey.set(annotationKey(item), { ...item, pending: false });
  }
  for (const item of local) {
    if (!item?.bookId) continue;
    const key = annotationKey(item);
    if (item.deleted && item.pending) byKey.delete(key);
    else if (!item.deleted) byKey.set(key, item);
  }
  return [...byKey.values()].sort((a, b) =>
    String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
}

export function annotationsForChapter(annotations = [], bookId, chapter) {
  return annotations.filter((item) =>
    item.bookId === bookId && Number(item.chapter) === Number(chapter) && !item.deleted);
}

export function highlightForVerse(annotations = [], verse) {
  return annotations.find((item) =>
    item.color && verse >= item.verseStart && verse <= item.verseEnd) || null;
}

export function pickPortugueseVoice(voices = []) {
  return voices.find((voice) => /^pt[-_]BR/i.test(voice.lang || ''))
    || voices.find((voice) => /^pt/i.test(voice.lang || ''))
    || null;
}

// Um utterance por versículo: permite pausar/retomar e destacar o atual
// sem depender de boundary events (frágeis entre navegadores).
export function speechQueue(verses = [], reference = '') {
  const queue = verses
    .filter((item) => String(item.text || '').trim())
    .map((item) => ({ verse: item.verse, text: String(item.text).trim() }));
  if (reference && queue.length) queue.unshift({ verse: null, text: reference });
  return queue;
}

export function adjacentChapter(books = [], bookId, chapter, direction) {
  const index = books.findIndex((book) => book.id === bookId);
  if (index < 0) return null;
  const book = books[index];
  const nextChapter = Number(chapter) + direction;
  if (nextChapter >= 1 && nextChapter <= book.chapters) {
    return { bookId: book.id, chapter: nextChapter };
  }
  const adjacent = books[index + direction];
  if (!adjacent) return null;
  return {
    bookId: adjacent.id,
    chapter: direction > 0 ? 1 : adjacent.chapters
  };
}

// Catálogo honesto da leitura: allowlist explícita por id, com nome
// canônico — nunca regex por ano. Verificado na Midvash em 20/12/2026
// (copyright por versão + capítulo real): onbv CC BY-SA 4.0; arc1911
// domínio público; almeida-livre CC BY 4.0 Brasil; bpm domínio público
// (rascunho em revisão); nva CC BY-SA 4.0; blpt/tft CC BY-SA 4.0 só
// Novo Testamento. ACF/NVI/ARA/NAA/NTLH/NVT de editora: fora, sempre.
export const ARC1911_TRANSLATION = {
  id: 'arc1911', name: 'Almeida Revista e Corrigida (Lisboa, 1911)', shortName: 'ARC 1911',
  language: 'pt-BR', coverage: 'full', totalBooks: 66, totalChapters: 1189,
  license: 'Domínio público',
  attribution: 'Almeida Revista e Corrigida (Lisboa, 1911) — domínio público.'
};

const TRANSLATION_CATALOG = [
  { id: 'onbv', name: 'Open Nova Bíblia Viva', shortName: 'ONBV', language: 'pt-BR', coverage: 'full', totalBooks: 66, totalChapters: 1189, license: 'CC BY-SA 4.0', attribution: 'Biblica® Open Nova Bíblia Viva™ (ONBV), © 2007, 2010 Biblica, Inc. Licença CC BY-SA 4.0.' },
  ARC1911_TRANSLATION,
  { id: 'almeida-livre', name: 'Bíblia Livre (Almeida 1819)', shortName: 'Bíblia Livre', language: 'pt-BR', coverage: 'full', totalBooks: 66, totalChapters: 1189, license: 'CC BY 4.0 Brasil', attribution: 'Bíblia Livre (BLIVRE), © 2018 Diego Santos, Mario Sérgio e Marco Teles. Licença CC BY 4.0 Brasil, com menção obrigatória da obra.' },
  { id: 'bpm', name: 'Bíblia Portuguesa Mundial', shortName: 'BPM', language: 'pt-BR', coverage: 'full', totalBooks: 66, totalChapters: 1189, license: 'Domínio público', note: 'Rascunho em revisão', attribution: 'Bíblia Portuguesa Mundial (BPM) — domínio público, via eBible.org. Tradução ainda em revisão.' },
  { id: 'nva', name: 'Bíblia Nova Versão de Acesso Livre', shortName: 'NVA', language: 'pt-BR', coverage: 'full', totalBooks: 66, totalChapters: 1189, license: 'CC BY-SA 4.0', attribution: 'Bíblia Nova Versão de Acesso Livre (NVA). Licença CC BY-SA 4.0. Baseada na Unlocked Literal Bible (biblianva.com.br).' },
  { id: 'blpt', name: 'Bíblia Livre Para Todos', shortName: 'BLPT', language: 'pt-BR', coverage: 'nt', totalBooks: 27, totalChapters: 260, license: 'CC BY-SA 4.0', note: 'Só o Novo Testamento', attribution: 'Bíblia Livre Para Todos (BLPT), © 2022 Free Bible Ministry, Inc. Licença CC BY-SA 4.0, via eBible.org.' },
  { id: 'tft', name: 'Tradução para Tradutores', shortName: 'TFT', language: 'pt-BR', coverage: 'nt', totalBooks: 27, totalChapters: 260, license: 'CC BY-SA 4.0', note: 'Só o Novo Testamento', attribution: 'Tradução para Tradutores (TFT), © 2018 Ellis W. Deibler, Jr. Licença CC BY-SA 4.0, via eBible.org.' }
];
const ALWAYS_SERVED = new Set(['onbv', 'arc1911']);

export function licensedTranslations(translations = []) {
  const present = new Set(
    translations.map((version) => String(version.id || version.slug || '').toLowerCase())
  );
  return TRANSLATION_CATALOG
    .filter((version) => ALWAYS_SERVED.has(version.id) || present.has(version.id))
    .map((version) => ({ ...version }));
}

export function getTranslation(id) {
  const key = String(id || '').trim().toLowerCase();
  return TRANSLATION_CATALOG.find((version) => version.id === (TRANSLATION_ID_ALIASES[key] || key)) || null;
}

// Cobertura: livros vêm em ordem canônica (39 AT + 27 NT). Versão
// só-NT não finge Antigo Testamento em seletor, download nem comparar.
export function booksForTranslation(books = [], translationId) {
  const version = getTranslation(translationId);
  if (!version || version.coverage !== 'nt') return books;
  return books.slice(39);
}

export function isBookCovered(books = [], translationId, bookId) {
  return booksForTranslation(books, translationId).some((book) => book.id === bookId);
}

export function expectedChaptersFor(translationId, books = []) {
  const covered = booksForTranslation(books, translationId);
  if (covered.length) return covered.reduce((sum, book) => sum + (book.chapters || 0), 0);
  return getTranslation(translationId)?.totalChapters || 1189;
}

export function translationCoverageNote(translationId) {
  const version = getTranslation(translationId);
  if (!version) return '';
  if (version.coverage === 'nt') return `A ${version.shortName} tem só o Novo Testamento.`;
  return version.note ? `${version.shortName}: ${version.note.toLowerCase()}.` : '';
}

// Nome de exibição canônico por id do catálogo. O rótulo que vem da
// API ou do cache offline NÃO manda; id conhecido sempre resolve para
// o nome canônico e id desconhecido nunca vira nome para o usuário.
const TRANSLATION_DISPLAY_NAMES = {
  onbv: 'ONBV — Open Nova Bíblia Viva',
  arc1911: 'Almeida Revista e Corrigida (Lisboa, 1911) — domínio público',
  'almeida-livre': 'Bíblia Livre (Almeida 1819)',
  bpm: 'BPM — Bíblia Portuguesa Mundial (rascunho em revisão)',
  nva: 'NVA — Bíblia Nova Versão de Acesso Livre',
  blpt: 'BLPT — Bíblia Livre Para Todos (só Novo Testamento)',
  tft: 'TFT — Tradução para Tradutores (só Novo Testamento)'
};
const TRANSLATION_ID_ALIASES = {
  nvi: 'onbv',
  alm1911: 'arc1911',
  almeida1911: 'arc1911',
  almeida1819: 'almeida-livre'
};

export function canonicalTranslationName(id, fallbackName = '') {
  const key = String(id || '').trim().toLowerCase();
  const canonical = TRANSLATION_DISPLAY_NAMES[TRANSLATION_ID_ALIASES[key] || key];
  if (canonical) return canonical;
  const fallback = String(fallbackName || '').trim();
  if (fallback && fallback.toLowerCase() !== key) return fallback;
  return 'Tradução da Bíblia';
}

// Contagem das abas de "Meus itens": uma anotação com cor E nota é um
// registro só, mas aparece como dois cartões na aba Tudo (destaque +
// nota). A contagem tem que bater com os cartões exibidos, não com o
// número de registros.
export function annotationTabCounts(favorites = [], annotations = []) {
  const highlights = annotations.filter((item) => item.color).length;
  const notes = annotations.filter((item) => item.note).length;
  return {
    all: favorites.length + highlights + notes,
    favorites: favorites.length,
    highlights,
    notes
  };
}

// Sigla curta e honesta da tradução para a pílula do topo da leitura:
// sempre a edição realmente servida, nunca sigla de outra tradução.
export function translationShortLabel(id) {
  return getTranslation(id)?.shortName || canonicalTranslationName(id);
}

// Palavras de Jesus em vermelho: o versículo e o trecho vêm da Bíblia
// Portuguesa Mundial (USFM \wj, domínio público). Se o trecho casa com
// o texto exibido, pinta o trecho. Se a tradução exibida difere (ONBV,
// ARC 1911), pinta a fala entre aspas daquele versículo já identificado
// como fala de Jesus — a narração fora das aspas nunca é pintada.
// Versículo sem aspas e sem casamento fica sem pintura.
export function splitRedLetter(text, spans = []) {
  const source = String(text || '');
  if (!source || !Array.isArray(spans) || !spans.length) {
    return [{ text: source, red: false }];
  }
  const ranges = [];
  for (const span of spans) {
    const wanted = String(span || '').trim();
    if (wanted.length < 2) continue;
    const at = source.indexOf(wanted);
    if (at >= 0) ranges.push([at, at + wanted.length]);
  }
  if (!ranges.length) {
    const quotePattern = /“[^”]+”|"[^"]+"/g;
    let quote;
    while ((quote = quotePattern.exec(source)) !== null) {
      ranges.push([quote.index, quote.index + quote[0].length]);
    }
  }
  if (!ranges.length) return [{ text: source, red: false }];
  ranges.sort((a, b) => a[0] - b[0]);
  const segments = [];
  let cursor = 0;
  for (const [start, end] of ranges) {
    if (start < cursor) continue;
    if (start > cursor) segments.push({ text: source.slice(cursor, start), red: false });
    segments.push({ text: source.slice(start, end), red: true });
    cursor = end;
  }
  if (cursor < source.length) segments.push({ text: source.slice(cursor), red: false });
  return segments.filter((segment) => segment.text.length > 0);
}
