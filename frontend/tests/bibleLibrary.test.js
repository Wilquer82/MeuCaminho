import test from 'node:test';
import assert from 'node:assert';
import {
  estimateDownloadSize,
  downloadState,
  translationOfflineSuffix,
  mergeFavorites,
  localFavoritesToMigrate,
  recordHistoryEntry,
  mergeHistory,
  pickInitialTranslation,
  verseShareText,
  resolveBiblePosition,
  isReadingForPosition,
  HISTORY_DWELL_MS
} from '../src/utils/bibleLibrary.js';

test('rótulos offline: baixada mostra contagem, parcial mostra progresso, nenhuma diz "Não salva"', () => {
  assert.equal(
    translationOfflineSuffix({ savedChapters: 1189 }),
    ' • Baixada offline · 1.189 capítulos'
  );
  assert.equal(
    translationOfflineSuffix({ savedChapters: 300 }),
    ' • Download parcial · 300 de 1.189 capítulos'
  );
  assert.equal(
    translationOfflineSuffix({ savedChapters: 0 }),
    ' • Disponível para baixar offline'
  );
  assert.equal(translationOfflineSuffix(undefined), ' • Disponível para baixar offline');
});

test('rótulo do seletor usa a cobertura da versão (só-NT 260, AT+NT 1.189)', () => {
  // Regressão do reteste 21/12/2026: BLPT/TFT completas com 260
  // apareciam "Download parcial · 260 de 1.189" no seletor.
  assert.equal(
    translationOfflineSuffix({ savedChapters: 260 }, 260),
    ' • Baixada offline · 260 capítulos'
  );
  assert.equal(
    translationOfflineSuffix({ savedChapters: 130 }, 260),
    ' • Download parcial · 130 de 260 capítulos'
  );
  assert.equal(
    translationOfflineSuffix({ savedChapters: 1189 }, 1189),
    ' • Baixada offline · 1.189 capítulos'
  );
  assert.equal(
    translationOfflineSuffix({ savedChapters: 300 }, 1189),
    ' • Download parcial · 300 de 1.189 capítulos'
  );
  assert.equal(downloadState(260, 260), 'complete');
  assert.equal(downloadState(259, 260), 'partial');
});

test('downloadState cobre completo, parcial (retomada) e nenhum', () => {
  assert.equal(downloadState(1189), 'complete');
  assert.equal(downloadState(1), 'partial');
  assert.equal(downloadState(0), 'none');
});

test('estimativa de tamanho é rotulada como estimativa', () => {
  const estimate = estimateDownloadSize(1189);
  assert.ok(estimate.bytes > 0);
  assert.match(estimate.label, /estimativa/);
  // Quem exibe já envolve em parênteses: nada de "(~5,3 MB (estimativa))".
  assert.doesNotMatch(estimate.label, /[()]/);
});

test('mergeFavorites mantém locais antigos e backend vence em conflito', () => {
  const local = [
    { key: 'onbv:psalms:23:1', text: 'local', createdAt: '2026-12-01' },
    { key: 'onbv:john:3:16', text: 'só local', createdAt: '2026-12-02' }
  ];
  const remote = [
    { key: 'onbv:psalms:23:1', text: 'backend', createdAt: '2026-12-03' }
  ];
  const merged = mergeFavorites(remote, local);
  assert.equal(merged.length, 2);
  assert.equal(merged.find(f => f.key === 'onbv:psalms:23:1').text, 'backend');
  assert.deepEqual(localFavoritesToMigrate(remote, local).map(f => f.key), ['onbv:john:3:16']);
});

test('histórico deduplica, conta revisitas e ordena por recente', () => {
  let history = [];
  history = recordHistoryEntry(history, { translation: 'onbv', bookId: 'genesis', bookName: 'Gênesis', chapter: 1, lastViewedAt: '2026-12-11T10:00:00Z' });
  history = recordHistoryEntry(history, { translation: 'onbv', bookId: 'john', bookName: 'João', chapter: 3, lastViewedAt: '2026-12-11T11:00:00Z' });
  history = recordHistoryEntry(history, { translation: 'onbv', bookId: 'genesis', bookName: 'Gênesis', chapter: 1, lastViewedAt: '2026-12-11T12:00:00Z' });
  assert.equal(history.length, 2);
  assert.equal(history[0].bookId, 'genesis');
  assert.equal(history[0].viewCount, 2);
});

test('mergeHistory prefere a visualização mais recente', () => {
  const merged = mergeHistory(
    [{ translation: 'onbv', bookId: 'psalms', chapter: 23, lastViewedAt: '2026-12-11T09:00:00Z' }],
    [{ translation: 'onbv', bookId: 'psalms', chapter: 23, lastViewedAt: '2026-12-11T12:00:00Z' }]
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0].lastViewedAt, '2026-12-11T12:00:00Z');
});

test('pickInitialTranslation lembra a última, prefere baixada e nunca cai em Almeida por acidente', () => {
  const translations = [
    { id: 'almeida1819', name: 'Bíblia Livre (Almeida 1819)' },
    { id: 'onbv', name: 'Open Nova Bíblia Viva' },
    { id: 'acf', name: 'Almeida Corrigida Fiel' }
  ];
  assert.equal(pickInitialTranslation({ stored: 'acf', translations, downloaded: ['onbv'] }), 'acf');
  assert.equal(pickInitialTranslation({ stored: 'nvi', translations, downloaded: [] }), 'onbv');
  assert.equal(pickInitialTranslation({ stored: 'sumiu', translations, downloaded: ['acf'] }), 'acf');
  assert.equal(pickInitialTranslation({ stored: null, translations, downloaded: [] }), 'onbv');
});

test('resolveBiblePosition: recarregar em Salmos 23 continua Salmos 23, nunca Gênesis 23', () => {
  const books = [
    { id: 'genesis', name: 'Gênesis', chapters: 50 },
    { id: 'psalms', name: 'Salmos', chapters: 150 },
    { id: 'john', name: 'João', chapters: 21 }
  ];
  // Sem ?book= na URL, com última posição salva: restaura livro+capítulo.
  assert.deepEqual(
    resolveBiblePosition({ books, lastPosition: { bookId: 'psalms', chapter: 23 } }),
    { bookId: 'psalms', chapter: 23, source: 'last-position' }
  );
  // URL manda sobre a última posição, com capítulo limitado ao livro.
  assert.deepEqual(
    resolveBiblePosition({
      books, requestedBook: 'john', requestedChapter: 99,
      lastPosition: { bookId: 'psalms', chapter: 23 }
    }),
    { bookId: 'john', chapter: 21, source: 'url' }
  );
  // Slug com alias/hífen resolve para o livro certo.
  assert.equal(
    resolveBiblePosition({ books, requestedBook: 'salmos', requestedChapter: 23 }).bookId,
    'psalms'
  );
  // Última posição inválida não mantém capítulo órfão: cai no estado
  // atual válido ou no primeiro livro, capítulo 1.
  assert.deepEqual(
    resolveBiblePosition({
      books, lastPosition: { bookId: 'sumiu', chapter: 23 },
      currentBookId: 'john', currentChapter: 3
    }),
    { bookId: 'john', chapter: 3, source: 'current' }
  );
  assert.deepEqual(
    resolveBiblePosition({ books, lastPosition: { bookId: 'sumiu', chapter: 23 } }),
    { bookId: 'genesis', chapter: 1, source: 'first-book' }
  );
});

test('isReadingForPosition barra leitura obsoleta de histórico/favorito', () => {
  const position = { translation: 'onbv', bookId: 'psalms', chapter: 23 };
  assert.equal(isReadingForPosition(
    { translation: 'onbv', bookId: 'psalms', chapter: 23 }, position), true);
  // Capítulo transitório da restauração (Gênesis 23) não é a posição atual.
  assert.equal(isReadingForPosition(
    { translation: 'onbv', bookId: 'genesis', chapter: 23 }, position), false);
  assert.equal(isReadingForPosition(
    { translation: 'acf', bookId: 'psalms', chapter: 23 }, position), false);
  assert.equal(isReadingForPosition(null, position), false);
  assert.ok(HISTORY_DWELL_MS >= 1000);
});

test('verseShareText monta referência com tradução', () => {
  assert.equal(
    verseShareText({ bookName: 'Salmos', chapter: 23, verse: 1, text: 'O Senhor é meu pastor', translationName: 'ONBV' }),
    '"O Senhor é meu pastor"\n— Salmos 23:1 (ONBV)'
  );
});
