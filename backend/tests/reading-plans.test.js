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
const { derivePlanProgress, lessonChapters, planCategory } = require('../utils/readingPlans');
const { licensedTranslations, canonicalTranslationName, getTranslation } = require('../utils/bibleTranslations');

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
  // Catálogo real da Midvash (18/12/2026): alm1911 duplica a ARC
  // Lisboa 1911 e sai; almeida-livre entra com o rótulo exato.
  const live = licensedTranslations([
    { id: 'almeida-livre', name: 'Bíblia Livre (Almeida 1819)' },
    { id: 'onbv', name: 'Open Nova Bíblia Viva' },
    { id: 'alm1911', name: 'Almeida 1911' }
  ]);
  assert.deepEqual(live.map((item) => item.id), ['onbv', 'arc1911', 'almeida-livre']);
  assert.equal(live[2].name, 'Bíblia Livre (Almeida 1819)');
});

test('nome de exibição da tradução é canônico, nunca id cru', () => {
  // Reteste ao vivo de 18/12/2026: comparar Salmos 23:1 mostrou o
  // cabeçalho cru "ALMEIDA-LIVRE" vindo de cache/API.
  assert.equal(canonicalTranslationName('almeida-livre', 'ALMEIDA-LIVRE'), 'Bíblia Livre (Almeida 1819)');
  assert.equal(canonicalTranslationName('onbv', 'ONBV'), 'ONBV — Open Nova Bíblia Viva');
  assert.equal(canonicalTranslationName('arc1911'), 'Almeida Revista e Corrigida (Lisboa, 1911) — domínio público');
  assert.equal(canonicalTranslationName('desconhecida', 'DESCONHECIDA'), 'Tradução da Bíblia');
});

test('plano mostra as leituras da própria categoria, não a gravada trocada', () => {
  // Reproduz o defeito ao vivo: plano de Salmos gravado com a lição de
  // Gênesis 12, plano de Evangelhos com Salmo 23, plano de Gênesis com
  // João 1. As leituras certas vêm do catálogo pela categoria/nome.
  const catalog = [
    { _id: 'g1', title: 'A criação', reference: 'Gênesis 1:1-2:3', category: 'pentateuco', unit: 1, order: 1 },
    { _id: 'g2', title: 'Abraão', reference: 'Gênesis 12:1-9', category: 'pentateuco', unit: 1, order: 2 },
    { _id: 's1', title: 'O pastor', reference: 'Salmo 23:1-6', category: 'poeticos', unit: 1, order: 1 },
    { _id: 'e1', title: 'O chamado', reference: 'Mateus 4:18-22', category: 'evangelhos', unit: 1, order: 1 },
    { _id: 't1', title: 'O Verbo', reference: 'João 1:1-14', category: 'teologia', unit: 1, order: 1 }
  ];
  const salmos = derivePlanProgress(
    { _id: 'p1', name: '7 dias com os Salmos', lessons: [catalog[1]] },
    new Set(), false, catalog
  );
  assert.deepEqual(salmos.lessons.map((lesson) => lesson.reference), ['Salmo 23:1-6']);
  assert.deepEqual(salmos.nextReading, { bookId: 'psalms', chapter: 23 });

  const evangelhos = derivePlanProgress(
    { _id: 'p2', name: 'Evangelhos em 21 dias', lessons: [catalog[2]] },
    new Set(), false, catalog
  );
  assert.deepEqual(evangelhos.lessons.map((lesson) => lesson.reference), ['Mateus 4:18-22']);

  const genesis = derivePlanProgress(
    { _id: 'p3', name: 'Gênesis — o começo', category: 'pentateuco', lessons: [catalog[4]] },
    new Set(), false, catalog
  );
  assert.deepEqual(
    genesis.lessons.map((lesson) => lesson.reference),
    ['Gênesis 1:1-2:3', 'Gênesis 12:1-9']
  );
  assert.equal(planCategory({ name: '7 dias com os Salmos' }), 'poeticos');
  // Sem categoria identificável, mantém as lições gravadas.
  const livre = derivePlanProgress(
    { _id: 'p4', name: 'Começar a caminhar', type: 'livre', lessons: [catalog[0], catalog[2]] },
    new Set(), false, catalog
  );
  assert.equal(livre.totalLessons, 2);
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


test('versões abertas novas com licença/cobertura verificadas; editora fora', () => {
  const list = licensedTranslations([
    { slug: 'almeida-livre' }, { slug: 'bpm' }, { slug: 'onbv' },
    { slug: 'nva' }, { slug: 'blpt' }, { slug: 'tft' },
    { slug: 'alm1911' }, { slug: 'nvi' }, { slug: 'ara' }
  ]);
  assert.deepEqual(list.map((item) => item.id),
    ['onbv', 'arc1911', 'almeida-livre', 'bpm', 'nva', 'blpt', 'tft']);
  assert.equal(getTranslation('bpm').license, 'Domínio público');
  assert.equal(getTranslation('bpm').note, 'Rascunho em revisão');
  assert.equal(getTranslation('blpt').coverage, 'nt');
  assert.equal(getTranslation('tft').totalChapters, 260);
  assert.equal(getTranslation('nvi').id, 'onbv'); // alias legado, nunca NVI
  assert.equal(getTranslation('ara'), null);
  assert.equal(canonicalTranslationName('nva', 'NVA'),
    'NVA — Bíblia Nova Versão de Acesso Livre');
});
