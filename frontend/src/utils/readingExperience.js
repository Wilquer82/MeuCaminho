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
// Portuguesa Mundial (USFM \wj, domínio público), com ratio = onde a
// fala começa dentro do versículo da BPM (0..1).
// Regras de confiança (reteste 20/12/2026: Mt 27:11 pintou Pilatos
// junto e Mt 27:46 pintou só o fim da fala):
// - Trecho que casa exato pinta a fala entre aspas inteira que o
//   contém (fala longa com tradução dentro das aspas pinta toda).
// - Sem casamento exato, escolhe UMA fala entre aspas por posição
//   (ratio) + palavras em comum; interlocutor não é pintado.
// - Versículo com uma única fala entre aspas: ela é a de Jesus.
// - Ambiguidade sem posição confiável: não pinta nada neste
//   versículo. Pintar errado é pior que não pintar.
function redLetterTokens(value) {
  return String(value || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/).filter((word) => word.length > 2);
}

export function splitRedLetter(text, spans = []) {
  const source = String(text || '');
  if (!source || !Array.isArray(spans) || !spans.length) {
    return [{ text: source, red: false }];
  }
  const normalized = spans
    .map((span) => (typeof span === 'string'
      ? { text: span, ratio: null }
      : { text: String(span?.text || ''), ratio: typeof span?.ratio === 'number' ? span.ratio : null }))
    .filter((span) => span.text.trim().length >= 2);
  if (!normalized.length) return [{ text: source, red: false }];

  const quotes = [];
  const quotePattern = /“[^”]+”|"[^"]+"/g;
  let quoteMatch;
  while ((quoteMatch = quotePattern.exec(source)) !== null) {
    quotes.push({ start: quoteMatch.index, end: quoteMatch.index + quoteMatch[0].length, text: quoteMatch[0] });
  }
  const enclosingQuote = (start, end) => quotes.find((q) => start >= q.start && end <= q.end) || null;

  const ranges = [];
  const unmatched = [];
  for (const span of normalized) {
    const wanted = span.text.trim();
    const at = source.indexOf(wanted);
    if (at >= 0) {
      const whole = enclosingQuote(at, at + wanted.length);
      ranges.push(whole ? [whole.start, whole.end] : [at, at + wanted.length]);
    } else {
      unmatched.push(span);
    }
  }

  for (const span of unmatched) {
    if (!quotes.length) continue;
    // Fala já pintada por outro trecho não compete de novo.
    const free = quotes.filter((q) => !ranges.some(([a, b]) => q.start >= a && q.end <= b));
    if (!free.length) continue;
    if (free.length === 1 && quotes.length === 1) {
      ranges.push([free[0].start, free[0].end]);
      continue;
    }
    const spanTokens = new Set(redLetterTokens(span.text));
    const scored = free.map((q) => {
      const qTokens = redLetterTokens(q.text);
      const common = qTokens.filter((word) => spanTokens.has(word)
        || [...spanTokens].some((other) => other.length >= 3 && word.startsWith(other.slice(0, 3)))).length;
      const overlap = spanTokens.size ? common / spanTokens.size : 0;
      const position = span.ratio === null
        ? null
        : 1 - Math.abs((q.start / Math.max(source.length, 1)) - span.ratio);
      return { q, overlap, position, score: overlap * 0.25 + (position === null ? 0 : position * 0.75) };
    }).sort((a, b) => b.score - a.score);
    const [best, second] = scored;
    // Sem posição (ratio) e com mais de uma fala, só pinta se o texto
    // decidir sozinho com folga; senão, silêncio neste versículo.
    const confident = span.ratio !== null
      ? best.position >= 0.55 && (!second || best.score - second.score >= 0.08)
      : best.overlap >= 0.5 && (!second || best.overlap - second.overlap >= 0.25);
    if (confident) ranges.push([best.q.start, best.q.end]);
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
