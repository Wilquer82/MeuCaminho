import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adjacentChapter,
  annotationTabCounts,
  canonicalTranslationName,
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
  toggleVerseSelection,
  splitRedLetter, translationShortLabel, booksForTranslation, isBookCovered,
  expectedChaptersFor, translationCoverageNote, getTranslation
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
  assert.equal(normalizeReadingPrefs({ theme: 'neon' }).theme, 'dark'); // padrão escuro da leitura
  assert.equal(normalizeReadingPrefs({ theme: 'auto' }).theme, 'auto'); // salvo continua valendo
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

test('comparar não duplica Almeida 1911 nem rotula Bíblia Livre errado', () => {
  // Catálogo real da Midvash (verificado em 18/12/2026): alm1911 é a
  // mesma edição da ARC Lisboa 1911; almeida-livre é a Bíblia Livre
  // (Almeida 1819), CC BY 4.0 Brasil.
  const list = licensedTranslations([
    { id: 'almeida-livre', name: 'Bíblia Livre (Almeida 1819)' },
    { id: 'bpm', name: 'Bíblia Portuguesa Mundial' },
    { id: 'onbv', name: 'Open Nova Bíblia Viva' },
    { id: 'nva', name: 'Bíblia Nova Versão de Acesso Livre' },
    { id: 'alm1911', name: 'Almeida 1911' }
  ]);
  assert.deepEqual(list.map((item) => item.id), ['onbv', 'arc1911', 'almeida-livre', 'bpm', 'nva']);
  assert.equal(list[2].name, 'Bíblia Livre (Almeida 1819)');
});

test('comparar usa nome canônico do catálogo, nunca id cru da API/cache', () => {
  // Payload real do reteste ao vivo de 18/12/2026 (Salmos 23:1, após
  // PR #30): a terceira coluna chegou com translationName cru
  // "ALMEIDA-LIVRE" (cache/API) e vazou para o cabeçalho.
  const comparePayload = [
    { translation: 'onbv', translationName: 'ONBV — Open Nova Bíblia Viva' },
    { translation: 'arc1911', translationName: 'Almeida Revista e Corrigida (Lisboa, 1911) — domínio público' },
    { translation: 'almeida-livre', translationName: 'ALMEIDA-LIVRE' }
  ];
  const headers = comparePayload.map((item) => canonicalTranslationName(item.translation, item.translationName));
  assert.deepEqual(headers, [
    'ONBV — Open Nova Bíblia Viva',
    'Almeida Revista e Corrigida (Lisboa, 1911) — domínio público',
    'Bíblia Livre (Almeida 1819)'
  ]);
  // Qualquer fonte do rótulo: id cru em qualquer caixa não vira nome.
  assert.equal(canonicalTranslationName('almeida-livre', 'almeida-livre'), 'Bíblia Livre (Almeida 1819)');
  assert.equal(canonicalTranslationName('ONBV', 'ONBV'), 'ONBV — Open Nova Bíblia Viva');
  assert.equal(canonicalTranslationName('arc1911', ''), 'Almeida Revista e Corrigida (Lisboa, 1911) — domínio público');
  assert.equal(canonicalTranslationName('desconhecida', 'DESCONHECIDA'), 'Tradução da Bíblia');
});

test('contagem de Meus itens bate com os cartões exibidos', () => {
  const favorites = [{ key: 'f1' }];
  // Mesmo intervalo com destaque + nota: 1 registro, 2 cartões.
  const sameRange = [{ color: 'yellow', note: 'minha nota' }];
  assert.deepEqual(annotationTabCounts(favorites, sameRange), {
    all: 3, favorites: 1, highlights: 1, notes: 1
  });
  // Intervalos distintos: destaque num, nota noutro.
  const distinct = [{ color: 'green' }, { note: 'outra nota' }];
  assert.deepEqual(annotationTabCounts(favorites, distinct), {
    all: 3, favorites: 1, highlights: 1, notes: 1
  });
  assert.deepEqual(annotationTabCounts([], []), {
    all: 0, favorites: 0, highlights: 0, notes: 0
  });
});

test('sigla da pílula é a tradução realmente servida', () => {
  assert.equal(translationShortLabel('onbv'), 'ONBV');
  assert.equal(translationShortLabel('arc1911'), 'ARC 1911');
  assert.equal(translationShortLabel('almeida-livre'), 'Bíblia Livre');
  assert.equal(translationShortLabel('ara'), 'Tradução da Bíblia');
});

test('vermelho pinta trecho que casa ou a fala entre aspas do versículo identificado', () => {
  const text = 'Jesus respondeu: “O senhor é que está dizendo”. E calou-se.';
  assert.deepEqual(splitRedLetter(text, ['“O senhor é que está dizendo”']), [
    { text: 'Jesus respondeu: ', red: false },
    { text: '“O senhor é que está dizendo”', red: true },
    { text: '. E calou-se.', red: false }
  ]);
  // Trecho de outra tradução não casa: pinta a fala entre aspas do
  // versículo identificado como fala de Jesus, sem pintar a narração.
  assert.deepEqual(splitRedLetter(text, ['“Você o diz.”']), [
    { text: 'Jesus respondeu: ', red: false },
    { text: '“O senhor é que está dizendo”', red: true },
    { text: '. E calou-se.', red: false }
  ]);
  assert.deepEqual(
    splitRedLetter('Texto sem aspas e sem casamento.', ['“Você o diz.”']),
    [{ text: 'Texto sem aspas e sem casamento.', red: false }]
  );
  assert.deepEqual(splitRedLetter(text, []), [{ text, red: false }]);
});


test('versões abertas novas entram com licença/cobertura; editora fica fora', () => {
  // Catálogo real da Midvash verificado em 20/12/2026.
  const list = licensedTranslations([
    { slug: 'almeida-livre' }, { slug: 'bpm' }, { slug: 'onbv' },
    { slug: 'nva' }, { slug: 'blpt' }, { slug: 'tft' },
    { slug: 'alm1911' }, { slug: 'nvi' }, { slug: 'ara' }, { slug: 'acf' }
  ]);
  assert.deepEqual(list.map((item) => item.id),
    ['onbv', 'arc1911', 'almeida-livre', 'bpm', 'nva', 'blpt', 'tft']);
  assert.equal(getTranslation('bpm').note, 'Rascunho em revisão');
  assert.equal(getTranslation('blpt').coverage, 'nt');
  assert.equal(canonicalTranslationName('blpt', 'BLPT'),
    'BLPT — Bíblia Livre Para Todos (só Novo Testamento)');
  assert.equal(translationShortLabel('tft'), 'TFT');
  assert.match(translationCoverageNote('tft'), /só o Novo Testamento/);
  assert.match(getTranslation('nva').attribution, /CC BY-SA 4\.0/);
});

test('cobertura NT não finge Antigo Testamento', () => {
  const canon = Array.from({ length: 66 }, (_, i) => ({
    id: i === 0 ? 'genesis' : i === 39 ? 'matthew' : `book${i}`,
    chapters: i >= 39 ? 10 : 20
  }));
  assert.equal(booksForTranslation(canon, 'blpt').length, 27);
  assert.equal(booksForTranslation(canon, 'bpm').length, 66);
  assert.equal(isBookCovered(canon, 'tft', 'genesis'), false);
  assert.equal(isBookCovered(canon, 'tft', 'matthew'), true);
  assert.equal(expectedChaptersFor('blpt', canon), 270);
  assert.equal(expectedChaptersFor('blpt', []), 260);
});

test('vermelho não pinta interlocutor nem fala parcial (Mt 27:11/46 reais)', () => {
  // Textos reais ONBV x trechos BPM conferidos em 20/12/2026.
  const v11 = 'Agora Jesus estava de pé diante de Pilatos, o governador romano. “Você é o rei dos judeus?”, perguntou-lhe o governador. Jesus respondeu: “O senhor é que está dizendo”.';
  const painted11 = splitRedLetter(v11, [{ text: '“Você o diz.”', ratio: 0.869 }]);
  assert.deepEqual(painted11.filter((s) => s.red).map((s) => s.text),
    ['“O senhor é que está dizendo”']);
  const v46 = 'Perto das três horas, Jesus clamou: “Eli, Eli, lamá sabactâni?”, que quer dizer: “Meu Deus, meu Deus, por que o Senhor me abandonou?”';
  const painted46 = splitRedLetter(v46, [
    { text: '“Eli, Eli, lima', ratio: 0.396 },
    { text: 'sabactâni?”', ratio: 0.51 },
    { text: '“Deus meu, Deus meu, por que me abandonaste?”', ratio: 0.658 }
  ]);
  assert.deepEqual(painted46.filter((s) => s.red).map((s) => s.text), [
    '“Eli, Eli, lamá sabactâni?”',
    '“Meu Deus, meu Deus, por que o Senhor me abandonou?”'
  ]);
  // Sem posição e ambíguo: não pinta nada em vez de pintar errado.
  const ambiguous = splitRedLetter(v11, ['“Você o diz.”']);
  assert.equal(ambiguous.some((s) => s.red), false);
});

test('atribuição/licença das 7 versões bate com o catálogo', () => {
  const expected = {
    onbv: /CC BY-SA 4\.0/, arc1911: /domínio público/,
    'almeida-livre': /CC BY 4\.0 Brasil/, bpm: /domínio público/,
    nva: /CC BY-SA 4\.0/, blpt: /Free Bible Ministry.*CC BY-SA 4\.0/,
    tft: /Ellis W\. Deibler.*CC BY-SA 4\.0/
  };
  for (const [id, pattern] of Object.entries(expected)) {
    assert.match(getTranslation(id).attribution, pattern, id);
  }
  assert.equal(getTranslation('blpt').license, 'CC BY-SA 4.0');
  assert.match(translationCoverageNote('blpt'), /BLPT tem só o Novo Testamento/);
});
