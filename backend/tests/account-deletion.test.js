// Exclusão de conta (LGPD) contra MongoDB em memória.
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test-secret';

const User = require('../models/User');
const Progress = require('../models/Progress');
const XpEvent = require('../models/XpEvent');
const VerseFavorite = require('../models/VerseFavorite');
const BibleHistory = require('../models/BibleHistory');
const Lesson = require('../models/Lesson');

let mongod;
let server;
let base;
let token;
let userId;
let otherId;

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  const user = await User.create({ name: 'Apagar', email: 'apagar@teste.com', password: 'senha-certa-1' });
  const other = await User.create({ name: 'Fica', email: 'fica@teste.com', password: 'senha-certa-2', friends: [user._id] });
  userId = user._id;
  otherId = other._id;
  token = jwt.sign({ _id: user._id }, process.env.JWT_SECRET);

  await Progress.create({ user: userId, category: 'poeticos', completedLessons: [] });
  await XpEvent.create({ user: userId, amount: 20, source: 'lesson' });
  await VerseFavorite.create({
    user: userId, translation: 'onbv', book: 'psalms', bookName: 'Salmos',
    chapter: 23, verse: 1, text: 'O Senhor é o meu pastor'
  });
  await BibleHistory.create({
    user: userId, translation: 'onbv', book: 'psalms', bookName: 'Salmos', chapter: 23
  });
  await Lesson.create({
    title: 'Lição', reference: 'Salmo 23:1', text: '...', category: 'poeticos',
    unit: 1, order: 1, completedBy: [userId, otherId]
  });

  const app = express();
  app.use(express.json());
  app.use('/api/auth', require('../routes/auth'));
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

const deleteMe = (body, authToken = token) => fetch(`${base}/api/auth/me`, {
  method: 'DELETE',
  headers: { Authorization: `Bearer ${authToken}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body)
});

test('exclusão sem confirmação textual é recusada e não apaga nada', async () => {
  const res = await deleteMe({ password: 'senha-certa-1' });
  assert.equal(res.status, 400);
  assert.ok(await User.findById(userId));
});

test('exclusão com senha errada é recusada e não apaga nada', async () => {
  const res = await deleteMe({ password: 'errada', confirmText: 'EXCLUIR' });
  assert.equal(res.status, 401);
  assert.ok(await User.findById(userId));
  assert.equal(await XpEvent.countDocuments({ user: userId }), 1);
});

test('exclusão sem autenticação é recusada', async () => {
  const res = await fetch(`${base}/api/auth/me`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'senha-certa-1', confirmText: 'EXCLUIR' })
  });
  assert.equal(res.status, 401);
  assert.ok(await User.findById(userId));
});

test('exclusão correta apaga usuário e dados, preserva os outros', async () => {
  const res = await deleteMe({ password: 'senha-certa-1', confirmText: 'EXCLUIR' });
  assert.equal(res.status, 200);

  assert.equal(await User.findById(userId), null);
  assert.equal(await Progress.countDocuments({ user: userId }), 0);
  assert.equal(await XpEvent.countDocuments({ user: userId }), 0);
  assert.equal(await VerseFavorite.countDocuments({ user: userId }), 0);
  assert.equal(await BibleHistory.countDocuments({ user: userId }), 0);

  const lesson = await Lesson.findOne({ title: 'Lição' });
  assert.deepEqual(lesson.completedBy.map(String), [String(otherId)]);

  const other = await User.findById(otherId);
  assert.ok(other);
  assert.deepEqual(other.friends.map(String), []);
});
