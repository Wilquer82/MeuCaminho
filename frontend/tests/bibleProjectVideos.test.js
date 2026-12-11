import test from 'node:test';
import assert from 'node:assert';
import {
  bibleProjectVideos,
  reviewVideoByStudy,
  findVideoForReading,
  findVideoById,
  embedUrl
} from '../src/data/bibleProjectVideos.js';

test('catálogo só tem IDs de vídeo válidos e únicos', () => {
  const ids = bibleProjectVideos.map((video) => video.videoId);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[A-Za-z0-9_-]{11}$/);
  for (const video of bibleProjectVideos) {
    assert.match(video.title, /Bible Project/);
    assert.ok(video.fromChapter <= video.toChapter);
  }
});

test('mapeamento leitura -> vídeo respeita livro e faixa de capítulos', () => {
  assert.equal(findVideoForReading('genesis', 1).videoId, 'syzvUKr4f44');
  assert.equal(findVideoForReading('genesis', 23).videoId, 'VaZdOfekgo8');
  assert.equal(findVideoForReading('psalms', 23).videoId, 'fOPF8khGeII');
  assert.equal(findVideoForReading('john', 3).videoId, 'x2Q23ddS1TM');
  assert.equal(findVideoForReading('john', 14).videoId, 'bKIiCTvr8CA');
  assert.equal(findVideoForReading('romans', 8).videoId, 'w5rkwQb3cFM');
  assert.equal(findVideoForReading('romans', 2), null);
  assert.equal(findVideoForReading('exodus', 1), null);
  assert.equal(findVideoForReading(null, 1), null);
});

test('estudos do Review apontam para vídeos do catálogo', () => {
  for (const [studyId, videoId] of Object.entries(reviewVideoByStudy)) {
    assert.ok(findVideoById(videoId), `${studyId} -> ${videoId} fora do catálogo`);
  }
});

test('embed usa player incorporado oficial com privacidade aprimorada', () => {
  assert.equal(
    embedUrl('syzvUKr4f44'),
    'https://www.youtube-nocookie.com/embed/syzvUKr4f44?rel=0&playsinline=1'
  );
});
