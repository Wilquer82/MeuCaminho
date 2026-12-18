import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adjacentChapter,
  annotationsForChapter,
  highlightForVerse,
  licensedTranslations,
  mergeAnnotations,
  normalizeReadingPrefs,
  parseBibleReference,
  pickPortugueseVoice,
  selectionReference,
  selectionShareText,
  speechQueue,
  toggleVerseSelection
} from '../src/utils/readingExperience.js';

const books = [
  { id: 'genesis', name: 'Gênesis', chapters: 50 },
  { id: 'psalms', name: 'Salmos', chapters: 150 },
  { id: 'john', name: 'João', chapters: 21 },
  { id: '1corinthians', name: '1 Coríntios', chapters: 16 }
];

test('seleção é contígua, expande a partir da âncora e limpa ao retocar', () => {
  let selection = toggleVerseSelection(null, 16);
  assert.deepEqual(selection, { anchor: 16, start: 16, end: 16 });
  selection = toggleVerseSelection(selection, 18);
  assert.deepEqual(selection, { anchor: 16, start: 16, end: 18 });
  selection = toggleVerseSelection(selection, 14);
  assert.deepEqual(selection, { anchor: 16, start: 14, end: 16 });
  assert.equal(toggleVerseSelection({ anchor: 3, start: 3, end: 3 }, 3), null);
  assert.equal(selectionReference('João', 3, { start: 16, end: 18 }), 'João 3:16-18');
});

test('texto de compartilhar junta só os versículos selecionados', () => {
  const text = selectionShareText({
    bookName: 'João', chapter: 3, selection: { start: 16, end: 17 },
    verses: [{ verse: 15, text: 'a' }, { verse: 16, text: 'b' }, { verse: 17, text: 'c' }],
    translationName: 'ONBV'
  });
  assert.equal(text, '"b c"\n— João 3:16-17 (ONBV)');
});

test('preferências de leitura são limitadas a valores seguros', () => {
  assert.deepEqual(normalizeReadingPrefs({ fontSize: 99, lineHeight: 9, fontFamily: 'x', theme: 'sepia' }), {
    fontSize: 26, lineHeight: 2.1, fontFamily: 'serif', theme: 'sepia'
  });
  assert.equal(normalizeReadingPrefs({ theme: 'neon' }).theme, 'auto');
});

test('busca entende referência com ou sem acento e intervalo', () => {
  assert.deepEqual(parseBibleReference('joao 3:16', books), {
    bookId: 'john', bookName: 'João', chapter: 3, verse: 16, verseEnd: 16
  });
  assert.equal(parseBibleReference('Salmo 23:1-6', books).bookId, 'psalms');
  assert.equal(parseBibleReference('1 Corintios 13', books).chapter, 13);
  assert.equal(parseBibleReference('João 99:1', books), null);
  assert.equal(parseBibleReference('amor', books), null);
});

test('anotações locais pendentes vencem e exclusão pendente some da lista', () => {
  const remote = [
    { bookId: 'john', chapter: 3, verseStart: 16, verseEnd: 16, color: 'yellow', note: 'antiga', updatedAt: '2026-12-01' },
  ];
  const local = [
    { bookId: 'john', chapter: 3, verseStart: 16, verseEnd: 16, color: 'green', note: 'antiga', pending: true, updatedAt: '2026-12-02' },
  ];
  const merged = mergeAnnotations(remote, local);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].color, 'green');
  assert.equal(annotationsForChapter(merged, 'john', 3).length, 1);
  assert.equal(highlightForVerse(merged, 16).color, 'green');
});

test('áudio escolhe voz PT-BR e fila por versículo', () => {
  const voices = [{ lang: 'en-US' }, { lang: 'pt-PT' }, { lang: 'pt-BR' }];
  assert.equal(pickPortugueseVoice(voices).lang, 'pt-BR');
  assert.equal(pickPortugueseVoice([{ lang: 'en-US' }]), null);
  assert.deepEqual(speechQueue([{ verse: 1, text: 'a' }, { verse: 2, text: ' ' }], 'João 3'), [
    { verse: null, text: 'João 3' }, { verse: 1, text: 'a' }
  ]);
});

test('capítulo anterior/próximo atravessa livros sem sair da Bíblia', () => {
  assert.deepEqual(adjacentChapter(books, 'genesis', 50, 1), { bookId: 'psalms', chapter: 1 });
  assert.deepEqual(adjacentChapter(books, 'psalms', 1, -1), { bookId: 'genesis', chapter: 50 });
  assert.equal(adjacentChapter(books, 'genesis', 1, -1), null);
});

test('catálogo de leitura só expõe traduções licenciadas/documentadas', () => {
  const list = licensedTranslations([
    { id: 'acf', name: 'Almeida Corrigida Fiel' },
    { id: 'nvt', name: 'Nova Versão Transformadora' },
    { id: 'onbv', name: 'Open Nova Bíblia Viva' }
  ]);
  assert.deepEqual(list.map((item) => item.id), ['onbv', 'arc1911']);
});
