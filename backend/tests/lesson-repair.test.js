// Reparo de conclusão parcial da lição do dia: XP uma única vez,
// Home/missões coerentes e contador diário respeitando a data.
// Mongo em memória; nenhum banco remoto.
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'lesson-repair-test-secret';

const User = require('../models/User');
const Lesson = require('../models/Lesson');
const Progress = require('../models/Progress');
const XpEvent = require('../models/XpEvent');

let mongod;
let server;
let base;
let seq = 0;

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  const app = express();
  app.use(express.json());
  app.use('/api/lessons', require('../routes/lessons'));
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

async function makeUser(extra = {}) {
  seq += 1;
  const user = await User.create({
    name: `Repair ${seq}`,
    email: `repair${seq}@teste.com`,
    password: '123456',
    ...extra
  });
  const token = jwt.sign({ _id: user._id, email: user.email }, process.env.JWT_SECRET);
  return { user, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } };
}

async function makeLesson(extra = {}) {
  seq += 1;
  return Lesson.create({
    title: `Lição repair ${seq}`,
    reference: 'Salmo 23:1-6',
    text: 'O Senhor é o meu pastor...',
    category: 'poeticos',
    unit: 1,
    order: seq,
    xpReward: 20,
    isFree: true,
    ...extra
  });
}

async function complete(headers, lessonId) {
  const res = await fetch(`${base}/api/lessons/${lessonId}/complete`, { method: 'POST', headers });
  assert.equal(res.status, 200);
  return res.json();
}

test('(a) conclusão normal concede XP com referência e (b) repetição concede 0', async () => {
  const { user, headers } = await makeUser();
  const lesson = await makeLesson();

  const done = await complete(headers, lesson._id);
  assert.equal(done.xpEarned, 20);
  assert.equal(done.alreadyCompleted, false);
  assert.equal(done.repaired, false);
  assert.equal(done.newXp, 20);

  const refEvent = await XpEvent.findOne({ user: user._id, refType: 'lesson', refId: lesson._id });
  assert.ok(refEvent, 'XpEvent com refId da lição deve existir');

  const again = await complete(headers, lesson._id);
  assert.equal(again.alreadyCompleted, true);
  assert.equal(again.xpEarned, 0);
  assert.equal(again.newXp, 20);
});

test('(c) parcial só em completedBy repara e credita XP uma única vez', async () => {
  const { user, headers } = await makeUser({ xp: 195 });
  const lesson = await makeLesson({ completedBy: [] });
  lesson.completedBy.push(user._id);
  await lesson.save();

  const done = await complete(headers, lesson._id);
  assert.equal(done.alreadyCompleted, true);
  assert.equal(done.repaired, true);
  assert.equal(done.xpEarned, 20);
  assert.equal(done.newXp, 215);

  const fresh = await User.findById(user._id);
  assert.ok(fresh.lessonsCompleted.some(id => id.toString() === lesson._id.toString()));
  assert.equal(fresh.dailyLessonsCompleted.count, 1);
  assert.equal(fresh.streak, 1);

  const again = await complete(headers, lesson._id);
  assert.equal(again.xpEarned, 0);
  assert.equal(again.newXp, 215);
});

test('(d) parcial só em user.lessonsCompleted repara e credita XP uma única vez', async () => {
  const { user, headers } = await makeUser();
  const lesson = await makeLesson();
  user.lessonsCompleted.push(lesson._id);
  await user.save();

  const done = await complete(headers, lesson._id);
  assert.equal(done.repaired, true);
  assert.equal(done.xpEarned, 20);
  assert.equal(done.newXp, 20);

  const freshLesson = await Lesson.findById(lesson._id);
  assert.ok(freshLesson.completedBy.some(id => id.toString() === user._id.toString()));

  const again = await complete(headers, lesson._id);
  assert.equal(again.xpEarned, 0);
  assert.equal(again.newXp, 20);
});

test('(e) completa dos dois lados sem XpEvent antigo não recebe retroativo', async () => {
  // Legado: XP já pago antes de existir XpEvent com referência,
  // Progress antigo. Revisitar não pode creditar de novo.
  const { user, headers } = await makeUser({ xp: 20 });
  const lesson = await makeLesson();
  lesson.completedBy.push(user._id);
  await lesson.save();
  user.lessonsCompleted.push(lesson._id);
  await user.save();
  await Progress.create({
    user: user._id,
    category: 'poeticos',
    completedLessons: [lesson._id],
    percentage: 100,
    lastAccessed: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  });

  const done = await complete(headers, lesson._id);
  assert.equal(done.alreadyCompleted, true);
  assert.equal(done.repaired, false);
  assert.equal(done.xpEarned, 0);
  assert.equal(done.newXp, 20);

  const again = await complete(headers, lesson._id);
  assert.equal(again.xpEarned, 0);
  assert.equal(again.newXp, 20);
});

test('(f) reparo do PR #9: dois lados completos, XP faltante, Progress recente credita uma vez', async () => {
  // Caso Wilquer: clique antigo registrou completedBy; PR #9 completou
  // user.lessonsCompleted e tocou o Progress, mas XP ficou faltando.
  const { user, headers } = await makeUser({ xp: 195 });
  const lesson = await makeLesson();
  lesson.completedBy.push(user._id);
  await lesson.save();
  user.lessonsCompleted.push(lesson._id);
  await user.save();
  await Progress.create({
    user: user._id,
    category: 'poeticos',
    completedLessons: [lesson._id],
    percentage: 100,
    lastAccessed: new Date()
  });

  // Home: lição de hoje aparece concluída, mas com reparo disponível.
  const todayRes = await fetch(`${base}/api/lessons/today`, { headers });
  assert.equal(todayRes.status, 200);
  const today = await todayRes.json();
  // Pode vir outra lição não concluída da categoria; só valida os campos.
  assert.equal(typeof today.completed, 'boolean');
  assert.equal(typeof today.completedToday, 'boolean');
  assert.equal(typeof today.repairAvailable, 'boolean');

  const done = await complete(headers, lesson._id);
  assert.equal(done.repaired, true);
  assert.equal(done.xpEarned, 20);
  assert.equal(done.newXp, 215);
  assert.equal(done.completedToday, true);

  const again = await complete(headers, lesson._id);
  assert.equal(again.xpEarned, 0);
  assert.equal(again.newXp, 215);
});

test('GET /lessons/today marca completed/completedToday quando só há a lição concluída', async () => {
  const { user, headers } = await makeUser({ activeCategory: 'teologia' });
  const lesson = await makeLesson({ category: 'teologia', order: 1 });
  await complete(headers, lesson._id);

  const res = await fetch(`${base}/api/lessons/today`, { headers });
  assert.equal(res.status, 200);
  const today = await res.json();
  assert.equal(today._id, lesson._id.toString());
  assert.equal(today.completed, true);
  assert.equal(today.completedToday, true);
  assert.equal(today.repairAvailable, false);
  assert.equal(today.isReview, true);
  assert.ok(user);
});

test('missões: contador de ontem não conta hoje; contador de hoje conta', async () => {
  const ontem = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const { headers } = await makeUser({
    dailyLessonsCompleted: { count: 3, date: ontem }
  });
  let res = await fetch(`${base}/api/missions/me/today`, { headers });
  let body = await res.json();
  assert.equal(body.lessonsCompletedToday, 0);
  assert.equal(body.lessonCompletedToday, false);

  const { headers: headers2 } = await makeUser({
    dailyLessonsCompleted: { count: 1, date: new Date() }
  });
  res = await fetch(`${base}/api/missions/me/today`, { headers: headers2 });
  body = await res.json();
  assert.equal(body.lessonsCompletedToday, 1);
  assert.equal(body.lessonCompletedToday, true);
});

test('missões: Progress tocado hoje com lição concluída marca lição do dia', async () => {
  const { user, headers } = await makeUser({
    dailyLessonsCompleted: { count: 0, date: new Date(Date.now() - 24 * 60 * 60 * 1000) }
  });
  const lesson = await makeLesson();
  await Progress.create({
    user: user._id,
    category: 'poeticos',
    completedLessons: [lesson._id],
    percentage: 50,
    lastAccessed: new Date()
  });

  const res = await fetch(`${base}/api/missions/me/today`, { headers });
  const body = await res.json();
  assert.equal(body.lessonCompletedToday, true);
  assert.equal(body.lessonsCompletedToday, 1);
});
