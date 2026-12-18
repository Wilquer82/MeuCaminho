// Planos ligados à leitura real + catálogo honesto de traduções.
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'segredo-de-teste-planos';

const User = require('../models/User');
const Plan = require('../models/Plan');
const Lesson = require('../models/Lesson');
const Progress = require('../models/Progress');
const BibleReading = require('../models/BibleReading');
const { derivePlanProgress, lessonChapters } = require('../utils/readingPlans');
const { licensedTranslations } = require('../utils/bibleTranslations');

let mongod;
let server;
let base;
let token;
let planId;

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Progress.init();
  const user = await User.create({ name: 'Leitor', email: 'planos@teste.com', password: '123456' });
  token = jwt.sign({ _id: user._id }, process.env.JWT_SECRET);
  const genesis = await Lesson.create({
    title: 'No princípio', reference: 'Gênesis 1:1-2:3', text: 'x',
    category: 'pentateuco', order: 1
  });
  const psalm = await Lesson.create({
    title: 'O pastor', reference: 'Salmo 23:1-6', text: 'x',
    category: 'poeticos', order: 2
  });
  const plan = await Plan.create({
    name: 'Começar a caminhar', description: 'Duas leituras reais.',
    type: 'livre', lessons: [genesis._id, psalm._id]
  });
  planId = plan._id;
  await BibleReading.create({ user: user._id, book: 'genesis', chapter: 1 });
  const app = express();
  app.use(express.json());
  app.use('/api/plans', require('../routes/plans'));
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

const headers = () => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });

test('referência entre capítulos exige todos os capítulos concluídos', () => {
  assert.deepEqual(
    lessonChapters({ reference: 'Gênesis 1:1-2:3' }),
    [{ bookId: 'genesis', chapter: 1 }, { bookId: 'genesis', chapter: 2 }]
  );
  const view = derivePlanProgress(
    { _id: 'p', name: 'P', lessons: [{ _id: 'l', title: 'L', reference: 'Gênesis 1:1-2:3', order: 1 }] },
    new Set(['genesis:1']),
    true
  );
  assert.equal(view.completedLessons, 0);
  assert.equal(view.percentage, 0);
  assert.deepEqual(view.nextReading, { bookId: 'genesis', chapter: 1 });
});

test('catálogo só expõe traduções licenciadas/documentadas', () => {
  const list = licensedTranslations([
    { id: 'acf', name: 'Almeida Corrigida Fiel' },
    { id: 'nvi', name: 'Nova Versão Internacional' },
    { id: 'onbv', name: 'Open Nova Bíblia Viva' }
  ]);
  assert.deepEqual(list.map((item) => item.id), ['onbv', 'arc1911']);
});

test('progresso do plano deriva de BibleReading e enroll é idempotente', async () => {
  const before = await (await fetch(`${base}/api/plans`, { headers: headers() })).json();
  assert.equal(before.length, 1);
  assert.equal(before[0].enrolled, false);
  assert.equal(before[0].completedLessons, 0); // falta Gênesis 2
  assert.deepEqual(before[0].lessons[1].readingTarget, { bookId: 'psalms', chapter: 23 });

  const first = await fetch(`${base}/api/plans/${planId}/enroll`, { method: 'POST', headers: headers() });
  assert.equal(first.status, 201);
  assert.equal((await first.json()).enrolled, true);
  const again = await fetch(`${base}/api/plans/${planId}/enroll`, { method: 'POST', headers: headers() });
  assert.equal(again.status, 200);
  assert.equal(await Progress.countDocuments({ plan: planId }), 1);

  const missing = await fetch(`${base}/api/plans/${new mongoose.Types.ObjectId()}/enroll`, {
    method: 'POST', headers: headers()
  });
  assert.equal(missing.status, 404);
  assert.equal(await Progress.countDocuments(), 1);
});
