// Teste de ponta a ponta do Review (estudo aprofundado do Conteúdo
// Adicional) contra MongoDB em memória. NÃO usa banco remoto nem rede real:
// o fetch das fontes bíblicas (bible-api.com / Midvash) é substituído por
// stub em cada teste — a rota é testada, não a internet.
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'review-test-secret';

const User = require('../models/User');
const ReviewCompletion = require('../models/ReviewCompletion');
const XpEvent = require('../models/XpEvent');

let mongod;
let server;
let base;
let token;
let userId;
const realFetch = global.fetch;

const bibleApiPayload = {
  reference: 'João 3:16',
  verses: [{ book_id: 'JHN', book_name: 'João', chapter: 3, verse: 16, text: 'Porque Deus amou o mundo de tal maneira...' }],
  text: 'Porque Deus amou o mundo de tal maneira...',
  translation_id: 'arc1911',
  translation_name: 'Almeida Revista e Corrigida (Lisbon, 1911)',
  translation_note: 'Public Domain'
};

const midvashPayload = {
  data: {
    verse: 16,
    verses: ['Porque Deus amou o mundo de tal maneira, que deu o seu Filho unigênito...']
  },
  versionNotice: 'Version "nvi" is not available in this API. Served "onbv"'
};

function stubFetch(handler) {
  // O stub substitui o fetch global — mas o próprio teste usa fetch para
  // chamar o servidor local; essas chamadas passam para o fetch real.
  global.fetch = (url, options) => {
    if (String(url).startsWith('http://127.0.0.1')) return realFetch(url, options);
    return handler(url, options);
  };
}

function okJson(payload) {
  return Promise.resolve({ ok: true, json: async () => payload });
}

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  const user = await User.create({ name: 'Review Test', email: 'review@teste.com', password: '123456' });
  userId = user._id;
  token = jwt.sign({ _id: user._id, email: user.email }, process.env.JWT_SECRET);

  const app = express();
  app.use(express.json());
  app.use('/api/auth', require('../routes/auth'));
  app.use('/api/review', require('../routes/review'));
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  global.fetch = realFetch;
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

test.afterEach(() => {
  global.fetch = realFetch;
});

const authHeaders = () => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });

test('GET /review/studies lista os estudos com completed=false', async () => {
  const res = await fetch(`${base}/api/review/studies`, { headers: authHeaders() });
  assert.equal(res.status, 200);
  const studies = await res.json();
  assert.equal(studies.length, 8);
  assert.deepEqual(studies.map(s => s.id), ['salmo-23', 'joao-3-16', 'genesis-1-1-5', 'romanos-8-28', 'isaias-40-31', 'mateus-5-3-10', 'filipenses-4-6-7', 'hebreus-11-1']);
  assert.ok(studies.every(s => s.completed === false));
  assert.ok(studies.every(s => s.xpReward === 30));
});

test('GET /review/studies/joao-3-16 traz texto da bible-api.com (ARC 1911)', async () => {
  stubFetch((url) => {
    assert.match(String(url), /bible-api\.com/);
    assert.equal(String(url), 'https://bible-api.com/data/arc1911/JHN/3');
    return okJson(bibleApiPayload);
  });
  const res = await fetch(`${base}/api/review/studies/joao-3-16`, { headers: authHeaders() });
  assert.equal(res.status, 200);
  const study = await res.json();
  assert.equal(study.id, 'joao-3-16');
  assert.equal(study.passage.status, 'ok');
  assert.equal(study.passage.source, 'bible-api.com');
  assert.match(study.passage.translationName, /Almeida Revista e Corrigida/);
  assert.equal(study.passage.verses[0].verse, 16);
  assert.match(study.passage.verses[0].text, /Porque Deus amou o mundo/);
  assert.equal(study.context.length, 3);
  assert.equal(study.lexicon.length, 3);
  assert.equal(study.reflections.length, 3);
  assert.equal(study.completed, false);
});

test('GET detalhe usa Midvash (ONBV) quando a bible-api.com falha', async () => {
  stubFetch((url) => {
    if (String(url).includes('bible-api.com')) return Promise.resolve({ ok: false, status: 404 });
    if (String(url).includes('api.midvash.com')) return okJson(midvashPayload);
    throw new Error(`URL inesperada: ${url}`);
  });
  const res = await fetch(`${base}/api/review/studies/joao-3-16`, { headers: authHeaders() });
  assert.equal(res.status, 200);
  const study = await res.json();
  assert.equal(study.passage.status, 'ok');
  assert.equal(study.passage.source, 'Midvash');
  assert.match(study.passage.translationName, /ONBV/);
  assert.equal(study.passage.verses[0].verse, 16);
});

test('GET detalhe sem texto quando as duas fontes falham, mas com o estudo', async () => {
  stubFetch(() => Promise.reject(new Error('sem rede')));
  const res = await fetch(`${base}/api/review/studies/salmo-23`, { headers: authHeaders() });
  assert.equal(res.status, 200);
  const study = await res.json();
  assert.equal(study.passage.status, 'unavailable');
  assert.deepEqual(study.passage.verses, []);
  assert.ok(study.context.length > 0);
  assert.ok(study.lexicon.length > 0);
});

test('GET detalhe de estudo inexistente dá 404', async () => {
  const res = await fetch(`${base}/api/review/studies/nao-existe`, { headers: authHeaders() });
  assert.equal(res.status, 404);
});

test('POST complete exige reflexão e dá 30 XP uma única vez', async () => {
  const short = await fetch(`${base}/api/review/studies/joao-3-16/complete`, {
    method: 'POST', headers: authHeaders(),
    body: JSON.stringify({ reflection: 'curto' })
  });
  assert.equal(short.status, 400);

  const missing = await fetch(`${base}/api/review/studies/joao-3-16/complete`, {
    method: 'POST', headers: authHeaders(), body: JSON.stringify({})
  });
  assert.equal(missing.status, 400);

  const unknown = await fetch(`${base}/api/review/studies/nao-existe/complete`, {
    method: 'POST', headers: authHeaders(),
    body: JSON.stringify({ reflection: 'uma reflexão válida aqui' })
  });
  assert.equal(unknown.status, 404);

  const done = await fetch(`${base}/api/review/studies/joao-3-16/complete`, {
    method: 'POST', headers: authHeaders(),
    body: JSON.stringify({ reflection: 'O amor de Deus não depende do meu desempenho; ele deu primeiro.' })
  });
  assert.equal(done.status, 200);
  const result = await done.json();
  assert.equal(result.success, true);
  assert.equal(result.alreadyCompleted, false);
  assert.equal(result.xpEarned, 30);
  assert.equal(result.newXp, 30);
  assert.equal(result.newStreak, 1);

  const user = await User.findById(userId);
  assert.equal(user.xp, 30);
  const events = await XpEvent.find({ user: userId, source: 'review' });
  assert.equal(events.length, 1);
  assert.equal(events[0].amount, 30);

  // Segunda conclusão do mesmo estudo: sucesso, mas 0 XP.
  const again = await fetch(`${base}/api/review/studies/joao-3-16/complete`, {
    method: 'POST', headers: authHeaders(),
    body: JSON.stringify({ reflection: 'outra reflexão válida aqui mesmo' })
  });
  assert.equal(again.status, 200);
  const againResult = await again.json();
  assert.equal(againResult.alreadyCompleted, true);
  assert.equal(againResult.xpEarned, 0);
  const userAfter = await User.findById(userId);
  assert.equal(userAfter.xp, 30);
  assert.equal(await ReviewCompletion.countDocuments({ user: userId }), 1);
});

test('GET /review/studies reflete o estudo concluído', async () => {
  const res = await fetch(`${base}/api/review/studies`, { headers: authHeaders() });
  assert.equal(res.status, 200);
  const studies = await res.json();
  const done = studies.find(s => s.id === 'joao-3-16');
  assert.equal(done.completed, true);
  assert.ok(done.completedAt);
});

test('rotas do Review exigem autenticação', async () => {
  const res = await fetch(`${base}/api/review/studies`);
  assert.equal(res.status, 401);
});
