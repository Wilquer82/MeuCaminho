// Catálogo dos 66 livros: slug do app, nome em português, capítulos,
// código OSIS (dataset OpenBible de referências cruzadas) e código USFM
// (API parametrizada da bible-api.com). Fonte única para referências
// cruzadas e textos ARC 1911 — sem chute de livro fora do mapa.
const BOOKS = [
  { slug: 'genesis', name: 'Gênesis', chapters: 50, osis: 'Gen', usfm: 'GEN' },
  { slug: 'exodus', name: 'Êxodo', chapters: 40, osis: 'Exod', usfm: 'EXO' },
  { slug: 'leviticus', name: 'Levítico', chapters: 27, osis: 'Lev', usfm: 'LEV' },
  { slug: 'numbers', name: 'Números', chapters: 36, osis: 'Num', usfm: 'NUM' },
  { slug: 'deuteronomy', name: 'Deuteronômio', chapters: 34, osis: 'Deut', usfm: 'DEU' },
  { slug: 'joshua', name: 'Josué', chapters: 24, osis: 'Josh', usfm: 'JOS' },
  { slug: 'judges', name: 'Juízes', chapters: 21, osis: 'Judg', usfm: 'JDG' },
  { slug: 'ruth', name: 'Rute', chapters: 4, osis: 'Ruth', usfm: 'RUT' },
  { slug: '1samuel', name: '1 Samuel', chapters: 31, osis: '1Sam', usfm: '1SA' },
  { slug: '2samuel', name: '2 Samuel', chapters: 24, osis: '2Sam', usfm: '2SA' },
  { slug: '1kings', name: '1 Reis', chapters: 22, osis: '1Kgs', usfm: '1KI' },
  { slug: '2kings', name: '2 Reis', chapters: 25, osis: '2Kgs', usfm: '2KI' },
  { slug: '1chronicles', name: '1 Crônicas', chapters: 29, osis: '1Chr', usfm: '1CH' },
  { slug: '2chronicles', name: '2 Crônicas', chapters: 36, osis: '2Chr', usfm: '2CH' },
  { slug: 'ezra', name: 'Esdras', chapters: 10, osis: 'Ezra', usfm: 'EZR' },
  { slug: 'nehemiah', name: 'Neemias', chapters: 13, osis: 'Neh', usfm: 'NEH' },
  { slug: 'esther', name: 'Ester', chapters: 10, osis: 'Esth', usfm: 'EST' },
  { slug: 'job', name: 'Jó', chapters: 42, osis: 'Job', usfm: 'JOB' },
  { slug: 'psalms', name: 'Salmos', chapters: 150, osis: 'Ps', usfm: 'PSA' },
  { slug: 'proverbs', name: 'Provérbios', chapters: 31, osis: 'Prov', usfm: 'PRO' },
  { slug: 'ecclesiastes', name: 'Eclesiastes', chapters: 12, osis: 'Eccl', usfm: 'ECC' },
  { slug: 'songofsolomon', name: 'Cânticos', chapters: 8, osis: 'Song', usfm: 'SNG' },
  { slug: 'isaiah', name: 'Isaías', chapters: 66, osis: 'Isa', usfm: 'ISA' },
  { slug: 'jeremiah', name: 'Jeremias', chapters: 52, osis: 'Jer', usfm: 'JER' },
  { slug: 'lamentations', name: 'Lamentações', chapters: 5, osis: 'Lam', usfm: 'LAM' },
  { slug: 'ezekiel', name: 'Ezequiel', chapters: 48, osis: 'Ezek', usfm: 'EZK' },
  { slug: 'daniel', name: 'Daniel', chapters: 12, osis: 'Dan', usfm: 'DAN' },
  { slug: 'hosea', name: 'Oseias', chapters: 14, osis: 'Hos', usfm: 'HOS' },
  { slug: 'joel', name: 'Joel', chapters: 3, osis: 'Joel', usfm: 'JOL' },
  { slug: 'amos', name: 'Amós', chapters: 9, osis: 'Amos', usfm: 'AMO' },
  { slug: 'obadiah', name: 'Obadias', chapters: 1, osis: 'Obad', usfm: 'OBA' },
  { slug: 'jonah', name: 'Jonas', chapters: 4, osis: 'Jonah', usfm: 'JON' },
  { slug: 'micah', name: 'Miqueias', chapters: 7, osis: 'Mic', usfm: 'MIC' },
  { slug: 'nahum', name: 'Naum', chapters: 3, osis: 'Nah', usfm: 'NAM' },
  { slug: 'habakkuk', name: 'Habacuque', chapters: 3, osis: 'Hab', usfm: 'HAB' },
  { slug: 'zephaniah', name: 'Sofonias', chapters: 3, osis: 'Zeph', usfm: 'ZEP' },
  { slug: 'haggai', name: 'Ageu', chapters: 2, osis: 'Hag', usfm: 'HAG' },
  { slug: 'zechariah', name: 'Zacarias', chapters: 14, osis: 'Zech', usfm: 'ZEC' },
  { slug: 'malachi', name: 'Malaquias', chapters: 4, osis: 'Mal', usfm: 'MAL' },
  { slug: 'matthew', name: 'Mateus', chapters: 28, osis: 'Matt', usfm: 'MAT' },
  { slug: 'mark', name: 'Marcos', chapters: 16, osis: 'Mark', usfm: 'MRK' },
  { slug: 'luke', name: 'Lucas', chapters: 24, osis: 'Luke', usfm: 'LUK' },
  { slug: 'john', name: 'João', chapters: 21, osis: 'John', usfm: 'JHN' },
  { slug: 'acts', name: 'Atos', chapters: 28, osis: 'Acts', usfm: 'ACT' },
  { slug: 'romans', name: 'Romanos', chapters: 16, osis: 'Rom', usfm: 'ROM' },
  { slug: '1corinthians', name: '1 Coríntios', chapters: 16, osis: '1Cor', usfm: '1CO' },
  { slug: '2corinthians', name: '2 Coríntios', chapters: 13, osis: '2Cor', usfm: '2CO' },
  { slug: 'galatians', name: 'Gálatas', chapters: 6, osis: 'Gal', usfm: 'GAL' },
  { slug: 'ephesians', name: 'Efésios', chapters: 6, osis: 'Eph', usfm: 'EPH' },
  { slug: 'philippians', name: 'Filipenses', chapters: 4, osis: 'Phil', usfm: 'PHP' },
  { slug: 'colossians', name: 'Colossenses', chapters: 4, osis: 'Col', usfm: 'COL' },
  { slug: '1thessalonians', name: '1 Tessalonicenses', chapters: 5, osis: '1Thess', usfm: '1TH' },
  { slug: '2thessalonians', name: '2 Tessalonicenses', chapters: 3, osis: '2Thess', usfm: '2TH' },
  { slug: '1timothy', name: '1 Timóteo', chapters: 6, osis: '1Tim', usfm: '1TI' },
  { slug: '2timothy', name: '2 Timóteo', chapters: 4, osis: '2Tim', usfm: '2TI' },
  { slug: 'titus', name: 'Tito', chapters: 3, osis: 'Titus', usfm: 'TIT' },
  { slug: 'philemon', name: 'Filemom', chapters: 1, osis: 'Phlm', usfm: 'PHM' },
  { slug: 'hebrews', name: 'Hebreus', chapters: 13, osis: 'Heb', usfm: 'HEB' },
  { slug: 'james', name: 'Tiago', chapters: 5, osis: 'Jas', usfm: 'JAS' },
  { slug: '1peter', name: '1 Pedro', chapters: 5, osis: '1Pet', usfm: '1PE' },
  { slug: '2peter', name: '2 Pedro', chapters: 3, osis: '2Pet', usfm: '2PE' },
  { slug: '1john', name: '1 João', chapters: 5, osis: '1John', usfm: '1JN' },
  { slug: '2john', name: '2 João', chapters: 1, osis: '2John', usfm: '2JN' },
  { slug: '3john', name: '3 João', chapters: 1, osis: '3John', usfm: '3JN' },
  { slug: 'jude', name: 'Judas', chapters: 1, osis: 'Jude', usfm: 'JUD' },
  { slug: 'revelation', name: 'Apocalipse', chapters: 22, osis: 'Rev', usfm: 'REV' },
];

const bySlug = new Map(BOOKS.map((b) => [b.slug, b]));
const byOsis = new Map(BOOKS.map((b) => [b.osis, b]));

function bookBySlug(slug) { return bySlug.get(String(slug || '').toLowerCase()) || null; }
function bookByOsis(osis) { return byOsis.get(String(osis || '')) || null; }

// "Salmos 23:1" | "1 Coríntios 13:4-7" | "João 3" (capítulo inteiro)
function formatReference(book, chapter, verse, verseEnd) {
  const name = book.name === 'Salmos' && verse ? 'Salmo' : book.name;
  if (!verse) return `${name} ${chapter}`;
  return verseEnd && verseEnd !== verse
    ? `${name} ${chapter}:${verse}-${verseEnd}`
    : `${name} ${chapter}:${verse}`;
}

module.exports = { BOOKS, bookBySlug, bookByOsis, formatReference };
