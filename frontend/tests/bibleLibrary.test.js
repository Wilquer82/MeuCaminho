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
  verseShareText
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

test('downloadState cobre completo, parcial (retomada) e nenhum', () => {
  assert.equal(downloadState(1189), 'complete');
  assert.equal(downloadState(1), 'partial');
  assert.equal(downloadState(0), 'none');
});

test('estimativa de tamanho é rotulada como estimativa', () => {
  const estimate = estimateDownloadSize(1189);
  assert.ok(estimate.bytes > 0);
  assert.match(estimate.label, /estimativa/);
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

test('verseShareText monta referência com tradução', () => {
  assert.equal(
    verseShareText({ bookName: 'Salmos', chapter: 23, verse: 1, text: 'O Senhor é meu pastor', translationName: 'ONBV' }),
    '"O Senhor é meu pastor"\n— Salmos 23:1 (ONBV)'
  );
});
