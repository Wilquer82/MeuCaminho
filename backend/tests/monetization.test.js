// Ponto 5 — monetização: interesse idempotente, ativação manual admin
// e funil, contra MongoDB em memória. Nenhum checkout é exercitado.
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test-secret-monetization-0123456789';
process.env.ADMIN_EMAIL = 'admin@teste.com';
delete process.env.FOUNDER_CHECKOUT_URL;

const User = require('../models/User');
const CampaignInterest = require('../models/CampaignInterest');
const PlanActivation = require('../models/PlanActivation');

let mongod;
let server;
let base;
let adminToken;
let userToken;

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  const admin = await User.create({ name: 'Admin', email: 'admin@teste.com', password: '12345678', role: 'admin' });
  const user = await User.create({ name: 'Leitora', email: 'leitora@teste.com', password: '12345678' });
  adminToken = jwt.sign({ _id: admin._id }, process.env.JWT_SECRET);
  userToken = jwt.sign({ _id: user._id }, process.env.JWT_SECRET);
  const app = express();
  app.use(express.json());
  app.use('/api/monetization', require('../routes/monetization'));
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

const post = (path, body, token) => fetch(`${base}${path}`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  },
  body: JSON.stringify(body)
});

test('config pública: vendas fechadas sem link de checkout', async () => {
  const body = await (await fetch(`${base}/api/monetization/config`)).json();
  assert.equal(body.challengeOpen, true);
  assert.equal(body.founderSalesOpen, false);
  assert.equal(body.checkoutUrl, null);
});

test('interesse exige consentimento e e-mail válido', async () => {
  const noConsent = await post('/api/monetization/interest', {
    list: 'challenge7', email: 'a@teste.com'
  });
  assert.equal(noConsent.status, 400);
  const badEmail = await post('/api/monetization/interest', {
    list: 'challenge7', email: 'invalido', consent: true
  });
  assert.equal(badEmail.status, 400);
  const badList = await post('/api/monetization/interest', {
    list: 'outra', email: 'a@teste.com', consent: true
  });
  assert.equal(badList.status, 400);
});

test('interesse é idempotente por lista+e-mail', async () => {
  const first = await post('/api/monetization/interest', {
    list: 'challenge7', email: 'Leitora@Teste.com', name: 'Leitora', consent: true, source: 'desafio'
  }, userToken);
  assert.equal(first.status, 201);
  assert.equal((await first.json()).alreadyRegistered, false);

  const again = await post('/api/monetization/interest', {
    list: 'challenge7', email: 'leitora@teste.com', consent: true
  });
  assert.equal(again.status, 200);
  assert.equal((await again.json()).alreadyRegistered, true);
  assert.equal(await CampaignInterest.countDocuments({ list: 'challenge7' }), 1);

  // Outra lista, mesmo e-mail: registro separado.
  const founder = await post('/api/monetization/interest', {
    list: 'founder', email: 'leitora@teste.com', consent: true
  });
  assert.equal(founder.status, 201);
  assert.equal(await CampaignInterest.countDocuments(), 2);
});

test('ativação manual só para admin e com auditoria', async () => {
  const forbidden = await post('/api/monetization/admin/activate', {
    email: 'leitora@teste.com', plan: 'lifetime', founder: true, source: 'pix'
  }, userToken);
  assert.equal(forbidden.status, 403);

  const noAuth = await post('/api/monetization/admin/activate', {
    email: 'leitora@teste.com', plan: 'lifetime', founder: true
  });
  assert.equal(noAuth.status, 401);

  const missing = await post('/api/monetization/admin/activate', {
    email: 'ninguem@teste.com', plan: 'lifetime', founder: true
  }, adminToken);
  assert.equal(missing.status, 404);

  const ok = await post('/api/monetization/admin/activate', {
    email: 'leitora@teste.com', plan: 'lifetime', founder: true, source: 'pix'
  }, adminToken);
  assert.equal(ok.status, 200);
  const body = await ok.json();
  assert.equal(body.user.plan, 'lifetime');
  assert.equal(body.user.founder, true);

  const user = await User.findOne({ email: 'leitora@teste.com' });
  assert.equal(user.isPremium(), true);
  assert.equal(user.planSource, 'pix');
  const audit = await PlanActivation.findOne({ email: 'leitora@teste.com' });
  assert.equal(audit.action, 'activate');
  assert.equal(audit.activatedBy, 'admin@teste.com');
  assert.equal(audit.source, 'pix');
});

test('funil conta interessados e ativados, só admin', async () => {
  const forbidden = await fetch(`${base}/api/monetization/admin/funnel`, {
    headers: { Authorization: `Bearer ${userToken}` }
  });
  assert.equal(forbidden.status, 403);

  const funnel = await (await fetch(`${base}/api/monetization/admin/funnel`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  })).json();
  assert.equal(funnel.challengeInterests, 1);
  assert.equal(funnel.founderInterests, 1);
  assert.equal(funnel.foundersActivated, 1);
  assert.equal(funnel.lifetimeUsers, 1);
  assert.equal(funnel.recentActivations.length, 1);
});

test('desativar volta para free e registra auditoria', async () => {
  const res = await post('/api/monetization/admin/activate', {
    email: 'leitora@teste.com', plan: 'free', source: 'manual'
  }, adminToken);
  assert.equal(res.status, 200);
  const user = await User.findOne({ email: 'leitora@teste.com' });
  assert.equal(user.plan, 'free');
  assert.equal(user.founder, false);
  assert.equal(await PlanActivation.countDocuments({ action: 'deactivate' }), 1);
});
