// Smoke test das rotas do sprint 1 contra MongoDB em memória.
// NÃO usa banco remoto nem seed de produção.
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'smoke-test-secret';

const User = require('../models/User');
const Lesson = require('../models/Lesson');
const Devotional = require('../models/Devotional');
const { getSaoPauloDateKey } = require('../utils/dateKey');

let mongod;
let server;
let base;
let token;
let userId;
let firstLessonId;

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  const user = await User.create({ name: 'Smoke Test', email: 'smoke@teste.com', password: '123456' });
  userId = user._id;
  token = jwt.sign({ _id: user._id, email: user.email }, process.env.JWT_SECRET);

  await Lesson.insertMany([
    { title: 'Lição 1', reference: 'Salmo 1:1', text: 'Bem-aventurado o homem...', category: 'poeticos', unit: 1, order: 1 },
    { title: 'Lição 2', reference: 'Salmo 2:1', text: 'Por que se amotinam as nações?', category: 'poeticos', unit: 1, order: 2 },
    { title: 'Lição juízes', reference: 'Juízes 1:1', text: 'Depois da morte de Josué...', category: 'juizes', unit: 1, order: 1 }
  ]);

  const app = express();
  app.use(express.json());
  app.use('/api/auth', require('../routes/auth'));
  app.use('/api/lessons', require('../routes/lessons'));
  app.use('/api/progress', require('../routes/progress'));
  app.use('/api/devotional', require('../routes/devotional'));
  app.use('/api/bible', require('../routes/bible'));
  app.use('/api/missions', require('../routes/missions'));
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

const authHeaders = () => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });

test('GET /lessons/today devolve lição com dateKey de SP e progride', async () => {
  const res = await fetch(`${base}/api/lessons/today`, { headers: authHeaders() });
  assert.equal(res.status, 200);
  const lesson = await res.json();
  assert.equal(lesson.dateKey, getSaoPauloDateKey());
  assert.equal(lesson.title, 'Lição 1');
  firstLessonId = lesson._id;

  const complete = await fetch(`${base}/api/lessons/${lesson._id}/complete`, {
    method: 'POST', headers: authHeaders()
  });
  assert.equal(complete.status, 200);
  const done = await complete.json();
  assert.equal(done.xpEarned, 20);
  assert.equal(done.newLevel, 1);

  // Próxima lição do dia agora é a Lição 2 (progressão, não aleatória).
  const next = await fetch(`${base}/api/lessons/today`, { headers: authHeaders() });
  const nextLesson = await next.json();
  assert.equal(nextLesson.title, 'Lição 2');
});

test('GET /progress/stats reflete a lição concluída', async () => {
  const res = await fetch(`${base}/api/progress/stats`, { headers: authHeaders() });
  assert.equal(res.status, 200);
  const stats = await res.json();
  assert.equal(stats.lessonsCompleted, 1);
  assert.equal(stats.xpWeek, 20);
  assert.equal(stats.xpToday, 20);
  assert.equal(stats.streak, 1);
  assert.equal(stats.biblePercentage, 0);
});

test('repetir a conclusão da lição não concede XP de novo', async () => {
  const res = await fetch(`${base}/api/lessons/${firstLessonId}/complete`, {
    method: 'POST', headers: authHeaders()
  });
  assert.equal(res.status, 200);
  const done = await res.json();
  assert.equal(done.alreadyCompleted, true);
  assert.equal(done.xpEarned, 0);
  assert.equal(done.newXp, 20);
});

test('concluir lição com id inválido devolve erro claro, não 500', async () => {
  const res = await fetch(`${base}/api/lessons/undefined/complete`, {
    method: 'POST', headers: authHeaders()
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.match(body.message, /Lição inválida/);
});

test('GET /devotional/today devolve o devocional do dia em SP', async () => {
  const res = await fetch(`${base}/api/devotional/today`, { headers: authHeaders() });
  assert.equal(res.status, 200);
  const devotional = await res.json();
  assert.ok(devotional.title);
  assert.ok(devotional.bibleText);
  assert.ok(devotional.bibleReference);
});

test('PATCH /auth/me rejeita plano e XP vindos do cliente', async () => {
  const res = await fetch(`${base}/api/auth/me`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ plan: 'premium', xp: 99999 })
  });
  assert.equal(res.status, 400);
  const user = await User.findById(userId);
  assert.equal(user.plan, 'free');
  assert.notEqual(user.xp, 99999);
});

test('missão concluída conta em /progress/stats', async () => {
  const Mission = require('../models/Mission');
  const mission = await Mission.create({
    title: 'Missão smoke', description: 'teste', type: 'diária',
    requirement: { type: 'lessons', target: 1 }
  });
  const res = await fetch(`${base}/api/missions/${mission._id}/complete`, {
    method: 'POST', headers: authHeaders()
  });
  assert.equal(res.status, 200);
  const statsRes = await fetch(`${base}/api/progress/stats`, { headers: authHeaders() });
  const stats = await statsRes.json();
  assert.equal(stats.missionsCompleted, 1);
});

test('POST /auth/refresh emite novo token', async () => {
  const res = await fetch(`${base}/api/auth/refresh`, {
    method: 'POST', headers: authHeaders(), body: '{}'
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(data.token);
  assert.equal(data.user.email, 'smoke@teste.com');
});
