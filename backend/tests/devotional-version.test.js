// Rótulo honesto da tradução do devocional enquanto a decisão
// ARC 1911 x ACF não é tomada: nunca afirmar ACF/NVI sem certeza.
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test-secret';

const User = require('../models/User');
const Devotional = require('../models/Devotional');
const { getDevotionalForDate } = require('../utils/devotionalPicker');
const { getSaoPauloDayStart } = require('../utils/dateKey');

let mongod;
let server;
let base;
let token;

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  const user = await User.create({ name: 'Leitor', email: 'dev@teste.com', password: '123456' });
  token = jwt.sign({ _id: user._id }, process.env.JWT_SECRET);

  // Documento legado rotulado ACF, como o que está em produção.
  await Devotional.create({
    date: getSaoPauloDayStart(new Date()),
    title: 'Legado',
    bibleReference: 'Romanos 8:28',
    bibleText: 'E sabemos que todas as coisas contribuem juntamente para o bem.',
    bibleVersion: 'ACF',
    reflection: 'Reflexão',
    category: 'esperança'
  });

  const app = express();
  app.use(express.json());
  app.use('/api/devotional', require('../routes/devotional'));
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

test('picker rotula o pool como Almeida, sem afirmar edição', () => {
  for (let i = 0; i < 90; i++) {
    const date = new Date(Date.now() + i * 24 * 60 * 60 * 1000);
    assert.equal(getDevotionalForDate(date).bibleVersion, 'Almeida');
  }
});

test('GET /devotional/today não exibe ACF/NVI de documento legado', async () => {
  const res = await fetch(`${base}/api/devotional/today`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.bibleVersion, 'Almeida');
});
