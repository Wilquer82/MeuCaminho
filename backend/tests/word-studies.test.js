// Estudo de palavra original + vídeo BibleProject: XP idempotente, quiz,
// fallback de fonte e parsing do dicionário Strong — sem rede real (stub).
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test-secret';

const User = require('../models/User');
const XpEvent = require('../models/XpEvent');
const { parseStrongsDictionary, normalizeStrongsEntry, clearWordStudyCaches } = require('../utils/wordStudySource');

let mongod;
let server;
let base;
let token;
let userId;
const realFetch = global.fetch;

const strongsFixture = {
  H2617: {
    lemma: 'חֶסֶד',
    xlit: 'cheçed',
    pron: 'kheh-sed',
    derivation: 'from H2616;',
    strongs_def: 'kindness; by implication (towards God) piety;',
    kjv_def: 'favour, good deed, kindly, lovingkindness, merciful kindness, mercy, pity'
  }
};

function stubFetch(handler) {
  global.fetch = (url, options) => {
    if (String(url).startsWith('http://127.0.0.1')) return realFetch(url, options);
    return handler(url, options);
  };
}

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  const user = await User.create({ name: 'Word Test', email: 'word@teste.com', password: '123456' });
  userId = user._id;
  token = jwt.sign({ _id: user._id, email: user.email }, process.env.JWT_SECRET);
  const app = express();
  app.use(express.json());
  app.use('/api/word-studies', require('../routes/wordStudies'));
  app.use('/api/videos', require('../routes/videos'));
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  global.fetch = realFetch;
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

test.afterEach(() => {
  global.fetch = realFetch;
  clearWordStudyCaches();
});

const authHeaders = () => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });

test('parseStrongsDictionary aceita JSON puro e JS com var', () => {
  assert.deepEqual(parseStrongsDictionary(JSON.stringify(strongsFixture)), strongsFixture);
  const asJs = `var strongsHebrewDictionary = ${JSON.stringify(strongsFixture)};`;
  assert.deepEqual(parseStrongsDictionary(asJs), strongsFixture);
  assert.throws(() => parseStrongsDictionary('sem objeto'));
});

test('normalizeStrongsEntry mapeia campos e rejeita vazio', () => {
  const entry = normalizeStrongsEntry(strongsFixture.H2617);
  assert.match(entry.definition, /kindness/);
  assert.match(entry.kjvRenderings, /lovingkindness/);
  assert.equal(normalizeStrongsEntry({}), null);
  assert.equal(normalizeStrongsEntry(null), null);
});

test('GET /word-studies lista e busca por Strong/transliteração', async () => {
  const res = await fetch(`${base}/api/word-studies`, { headers: authHeaders() });
  assert.equal(res.status, 200);
  const words = await res.json();
  assert.equal(words.length, 18);
  assert.ok(words.every((w) => w.xpReward === 15));

  const search = await fetch(`${base}/api/word-studies?q=H2617`, { headers: authHeaders() });
  const found = await search.json();
  assert.equal(found.length, 1);
  assert.equal(found[0].id, 'chesed');
});

test('GET detalhe traz Strong (Open Scriptures) e versículo ARC 1911', async () => {
  stubFetch((url) => {
    const u = String(url);
    if (u.includes('raw.githubusercontent.com/openscriptures/strongs')) {
      // Regressão 11/12/2026: o arquivo real é .js, não .json (404).
      assert.match(u, /strongs-hebrew-dictionary\.js$/);
      return Promise.resolve({ ok: true, text: async () => JSON.stringify(strongsFixture) });
    }
    if (u.includes('bible-api.com')) {
      // API parametrizada; a User Input API dá 404 na ARC 1911.
      assert.equal(u, 'https://bible-api.com/data/arc1911/PSA/136');
      return Promise.resolve({
        ok: true,
        json: async () => ({ verses: [
          { verse: 1, text: 'Louvai ao Senhor, porque ele é bom;' },
          { verse: 2, text: 'Louvai ao Deus dos deuses;' }
        ] })
      });
    }
    throw new Error(`URL inesperada: ${u}`);
  });
  const res = await fetch(`${base}/api/word-studies/chesed`, { headers: authHeaders() });
  assert.equal(res.status, 200);
  const word = await res.json();
  assert.equal(word.strongs.status, 'ok');
  assert.match(word.strongs.entry.definition, /kindness/);
  assert.match(word.strongs.attribution, /Open Scriptures/);
  assert.equal(word.example.status, 'ok');
  assert.equal(word.example.verses.length, 1);
  assert.match(word.example.verses[0].text, /Louvai ao Senhor/);
  assert.equal(word.quiz.options.length, 3);
  assert.equal(word.quiz.correctIndex, undefined);
});

test('GET detalhe degrada com honestidade quando as fontes caem', async () => {
  stubFetch(() => Promise.reject(new Error('rede fora')));
  const res = await fetch(`${base}/api/word-studies/agape`, { headers: authHeaders() });
  assert.equal(res.status, 200);
  const word = await res.json();
  assert.equal(word.strongs.status, 'unavailable');
  assert.equal(word.strongs.entry, null);
  assert.equal(word.example.status, 'unavailable');
  assert.ok(word.meaning.length > 0);
  assert.ok(word.note.length > 0);
});

test('quiz errado não conclui; certo dá +15 XP uma única vez', async () => {
  const wrong = await fetch(`${base}/api/word-studies/chesed/complete`, {
    method: 'POST', headers: authHeaders(), body: JSON.stringify({ answerIndex: 0 })
  });
  assert.equal(wrong.status, 400, await wrong.clone().text());

  const before = await User.findById(userId);
  const ok = await fetch(`${base}/api/word-studies/chesed/complete`, {
    method: 'POST', headers: authHeaders(), body: JSON.stringify({ answerIndex: 1 })
  });
  assert.equal(ok.status, 200);
  const okData = await ok.json();
  assert.equal(okData.xpEarned, 15);
  assert.equal(okData.newXp, before.xp + 15);

  const again = await fetch(`${base}/api/word-studies/chesed/complete`, {
    method: 'POST', headers: authHeaders(), body: JSON.stringify({ answerIndex: 1 })
  });
  const againData = await again.json();
  assert.equal(againData.alreadyCompleted, true);
  assert.equal(againData.xpEarned, 0);

  const events = await XpEvent.find({ user: userId, source: 'word-study' });
  assert.equal(events.length, 1);
  assert.equal(events[0].refId, 'chesed');
});

test('vídeo BibleProject: +10 XP idempotente e ID fora do catálogo recusado', async () => {
  const bad = await fetch(`${base}/api/videos/naoexiste123/watched`, { method: 'POST', headers: authHeaders() });
  assert.equal(bad.status, 404);

  const before = await User.findById(userId);
  const ok = await fetch(`${base}/api/videos/syzvUKr4f44/watched`, { method: 'POST', headers: authHeaders() });
  assert.equal(ok.status, 200);
  const okData = await ok.json();
  assert.equal(okData.xpEarned, 10);
  assert.equal(okData.newXp, before.xp + 10);

  const again = await fetch(`${base}/api/videos/syzvUKr4f44/watched`, { method: 'POST', headers: authHeaders() });
  const againData = await again.json();
  assert.equal(againData.alreadyCompleted, true);
  assert.equal(againData.xpEarned, 0);

  const watched = await fetch(`${base}/api/videos/watched`, { headers: authHeaders() });
  const list = await watched.json();
  assert.deepEqual(list.map((item) => item.videoId), ['syzvUKr4f44']);
});
