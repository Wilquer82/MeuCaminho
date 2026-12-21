// Notificações de verdade (Web Push) — 18/12/2026.
// Regressão: lembrete era setTimeout na página e morria ao fechar o app.
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test-secret-notifications-0123456789abcdef';

const User = require('../models/User');
const PushSubscription = require('../models/PushSubscription');
const { isReminderDue, buildReminderPayload, saoPauloClock } = require('../utils/reminders');
const { runReminderTick } = require('../utils/reminderScheduler');
const { sendToSubscription } = require('../utils/push');

let mongod;
let server;
let base;
const tokens = {};

async function makeUser(name, email) {
  const user = await User.create({ name, email, password: '123456' });
  tokens[email] = jwt.sign({ _id: user._id, email: user.email }, process.env.JWT_SECRET);
  return user;
}

const headers = (email) => ({
  Authorization: `Bearer ${tokens[email]}`,
  'Content-Type': 'application/json'
});

const fakeSubscription = (n) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/teste-${n}`,
  keys: { p256dh: `p256dh-${n}`, auth: `auth-${n}` }
});

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  const app = express();
  app.use(express.json());
  app.use('/api/notifications', require('../routes/notifications'));
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  server.close();
  await mongoose.disconnect();
  await mongod.stop();
});

test('regra de horário usa fuso America/Sao_Paulo', () => {
  // 23:30 UTC = 20:30 em São Paulo.
  const now = new Date('2026-12-18T23:30:00Z');
  assert.deepEqual(saoPauloClock(now), { hour: 20, minute: 30 });
  assert.equal(isReminderDue({ enabled: true, hour: 20, minute: 0 }, now), true);
  assert.equal(isReminderDue({ enabled: true, hour: 21, minute: 0 }, now), false);
  assert.equal(isReminderDue({ enabled: false, hour: 20, minute: 0 }, now), false);
  // Já lembrou hoje (SP): não repete.
  assert.equal(
    isReminderDue({ enabled: true, hour: 20, minute: 0, lastReminderDateKey: '2026-12-18' }, now),
    false
  );
});

test('mensagem aponta para o que falta, sem spam', () => {
  const both = buildReminderPayload({ name: 'Wilquer Figueiredo', lessonPending: true, devotionalPending: true, streak: 3 });
  assert.match(both.body, /lição e o devocional/);
  assert.match(both.body, /ofensiva é de 3 dias/);
  const devotional = buildReminderPayload({ name: 'Ana', lessonPending: false, devotionalPending: true, streak: 1 });
  assert.equal(devotional.url, '/devotional');
});

test('config entrega só a chave pública VAPID', async () => {
  await makeUser('Ana', 'ana@teste.com');
  const res = await fetch(`${base}/api/notifications/config`, { headers: headers('ana@teste.com') });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(data.publicKey);
  assert.equal(data.privateKey, undefined);
  assert.equal(data.enabled, false);
});

test('assinatura: salva, liga lembrete, isola por usuário e desliga de verdade', async () => {
  await makeUser('Bia', 'bia@teste.com');

  const sub = await fetch(`${base}/api/notifications/subscribe`, {
    method: 'POST',
    headers: headers('ana@teste.com'),
    body: JSON.stringify({ subscription: fakeSubscription(1), time: { hour: 7, minute: 0 } })
  });
  assert.equal(sub.status, 200);
  const subData = await sub.json();
  assert.equal(subData.enabled, true);
  assert.equal(subData.hour, 7);
  assert.equal(subData.subscriptionCount, 1);

  // Outro usuário não vê nem remove a assinatura da Ana.
  const biaConfig = await (await fetch(`${base}/api/notifications/config`, { headers: headers('bia@teste.com') })).json();
  assert.equal(biaConfig.subscriptionCount, 0);
  await fetch(`${base}/api/notifications/subscribe`, {
    method: 'DELETE',
    headers: headers('bia@teste.com'),
    body: JSON.stringify({ endpoint: fakeSubscription(1).endpoint })
  });
  assert.equal(await PushSubscription.countDocuments({}), 1);

  // Ligar sem aparelho é recusado (nada de estado falso).
  const fake = await fetch(`${base}/api/notifications/prefs`, {
    method: 'PUT',
    headers: headers('bia@teste.com'),
    body: JSON.stringify({ enabled: true })
  });
  assert.equal(fake.status, 409);

  // Remover o último aparelho desliga o lembrete.
  const del = await fetch(`${base}/api/notifications/subscribe`, {
    method: 'DELETE',
    headers: headers('ana@teste.com'),
    body: JSON.stringify({ endpoint: fakeSubscription(1).endpoint })
  });
  const delData = await del.json();
  assert.equal(delData.enabled, false);
  assert.equal(delData.subscriptionCount, 0);
});

test('agendador: envia 1x se pendente, silêncio se concluiu, idempotente', async () => {
  const now = new Date('2026-12-18T23:30:00Z'); // 20:30 SP
  const pendente = await makeUser('Caio', 'caio@teste.com');
  const feito = await makeUser('Dora', 'dora@teste.com');
  for (const [user, n] of [[pendente, 2], [feito, 3]]) {
    await PushSubscription.create({ user: user._id, ...fakeSubscription(n) });
    await User.updateOne({ _id: user._id }, {
      $set: { 'notificationPrefs.enabled': true, 'notificationPrefs.hour': 20, 'notificationPrefs.minute': 0 }
    });
  }
  // Dora concluiu a lição hoje; devocional de hoje não existe no banco
  // de teste, então conta como concluído (findToday null).
  await User.updateOne({ _id: feito._id }, {
    $set: { dailyLessonsCompleted: { count: 1, date: now } }
  });

  const sentTo = [];
  const fakeSender = async (target) => { sentTo.push(target.endpoint); };
  const first = await runReminderTick(now, fakeSender);
  assert.equal(first.sent, 1);
  assert.deepEqual(sentTo, [fakeSubscription(2).endpoint]);

  // Tick de novo (reinício do servidor): não duplica.
  const second = await runReminderTick(now, fakeSender);
  assert.equal(second.sent, 0);
  assert.equal(sentTo.length, 1);
});

test('assinatura morta (410) é removida no envio', async () => {
  const user = await User.findOne({ email: 'caio@teste.com' });
  const subscription = await PushSubscription.create({ user: user._id, ...fakeSubscription(9) });
  const deadSender = async () => {
    const err = new Error('gone');
    err.statusCode = 410;
    throw err;
  };
  const result = await sendToSubscription(subscription.toObject(), { title: 'x' }, deadSender);
  assert.equal(result.dead, true);
  assert.equal(await PushSubscription.findById(subscription._id), null);
});
