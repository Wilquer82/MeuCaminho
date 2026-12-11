// Métricas coerentes (Perfil/Home/conquistas) — MongoDB em memória.
// Regressões de 11/12/2026: "Missões cumpridas: 0" com a missão do dia
// cumprida e "Lições concluídas" oscilando 5 → 1 sem o XP mudar.
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

const User = require('../models/User');
const Lesson = require('../models/Lesson');
const Progress = require('../models/Progress');
const Mission = require('../models/Mission');
const XpEvent = require('../models/XpEvent');

let mongod;
let server;
let base;
const tokens = {};

async function makeUser(name, email) {
  const user = await User.create({ name, email, password: '123456' });
  tokens[email] = jwt.sign({ _id: user._id, email: user.email }, process.env.JWT_SECRET);
  return user;
}

const authHeaders = (email) => ({
  Authorization: `Bearer ${tokens[email]}`,
  'Content-Type': 'application/json'
});

async function getStats(email) {
  const res = await fetch(`${base}/api/progress/stats`, { headers: authHeaders(email) });
  assert.equal(res.status, 200);
  return res.json();
}

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  const app = express();
  app.use(express.json());
  app.use('/api/progress', require('../routes/progress'));
  app.use('/api/achievements', require('../routes/achievements'));
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

test('lições: duplicados e IDs legados não contam; união dos registros conta uma vez', async () => {
  const user = await makeUser('Wilquer', 'licoes@teste.com');
  const lessonA = await Lesson.create({ title: 'A', category: 'poeticos', reference: 'Salmo 23', text: 'x', order: 1 });
  const lessonB = await Lesson.create({ title: 'B', category: 'poeticos', reference: 'Salmo 1', text: 'x', order: 1 });
  const orphanId = new mongoose.Types.ObjectId();

  // Array bruto com 5 entradas: A duplicada, 2 órfãs legadas e B.
  user.lessonsCompleted = [lessonA._id, lessonA._id, orphanId, new mongoose.Types.ObjectId(), lessonB._id];
  await user.save();
  // Progress repete A; completedBy de B nem precisa existir.
  await Progress.create({ user: user._id, category: 'poeticos', completedLessons: [lessonA._id, orphanId] });

  const stats = await getStats('licoes@teste.com');
  assert.equal(stats.lessonsCompleted, 2);
});

test('lições: gravação parcial só no completedBy da lição também conta', async () => {
  const user = await makeUser('Parcial', 'parcial@teste.com');
  await Lesson.create({
    title: 'C', category: 'evangelhos', reference: 'João 3', text: 'x', order: 1,
    completedBy: [user._id]
  });

  const stats = await getStats('parcial@teste.com');
  assert.equal(stats.lessonsCompleted, 1);
});

test('missões: dia com devocional + lição conta como missão cumprida', async () => {
  const user = await makeUser('Missao', 'missao@teste.com');
  const yesterday = new Date(Date.now() - 86400000);
  await XpEvent.create([
    { user: user._id, amount: 10, source: 'devotional' },
    { user: user._id, amount: 20, source: 'lesson' },
    // Ontem só devocional: não fecha a missão do dia.
    { user: user._id, amount: 10, source: 'devotional', createdAt: yesterday }
  ]);

  const stats = await getStats('missao@teste.com');
  assert.equal(stats.dailyMissionsCompleted, 1);
  assert.equal(stats.missionsCompleted, 1);
});

test('missões: missão de plano concluída soma sem duplicar o dia', async () => {
  const user = await makeUser('Plano', 'plano@teste.com');
  await Mission.create({
    title: 'Mensal', type: 'mensal',
    requirement: { type: 'lessons', target: 10 },
    completedBy: [{ user: user._id, completedAt: new Date() }]
  });

  const stats = await getStats('plano@teste.com');
  assert.equal(stats.planMissionsCompleted, 1);
  assert.equal(stats.missionsCompleted, 1);
});

test('missões: sem devocional+lição no mesmo dia, continua 0', async () => {
  const user = await makeUser('Zero', 'zero@teste.com');
  await XpEvent.create({ user: user._id, amount: 20, source: 'lesson' });

  const stats = await getStats('zero@teste.com');
  assert.equal(stats.missionsCompleted, 0);
});
