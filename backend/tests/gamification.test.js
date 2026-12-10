// Liga semanal + minutos de leitura — MongoDB em memória.
// NÃO usa banco remoto nem seed de produção.
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'teste-segredo-longo-suficiente-123456';

const User = require('../models/User');
const XpEvent = require('../models/XpEvent');
const { tierForXpWeek } = require('../utils/league');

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

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  const app = express();
  app.use(express.json());
  app.use('/api/community', require('../routes/community'));
  app.use('/api/progress', require('../routes/progress'));
  app.use('/api/bible', require('../routes/bible'));
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

// --- Tiers da liga semanal ---
test('tierForXpWeek: Bronze <100, Prata 100–299, Ouro 300+', () => {
  assert.equal(tierForXpWeek(0), 'Bronze');
  assert.equal(tierForXpWeek(99), 'Bronze');
  assert.equal(tierForXpWeek(100), 'Prata');
  assert.equal(tierForXpWeek(299), 'Prata');
  assert.equal(tierForXpWeek(300), 'Ouro');
  assert.equal(tierForXpWeek(1500), 'Ouro');
});

// --- Liga semanal: ranking por XP da semana, com vizinhos ---
test('GET /community/league devolve posição, tier e vizinhos', async () => {
  const ana = await makeUser('Ana Liga', 'ana@liga.com');
  const bruno = await makeUser('Bruno Liga', 'bruno@liga.com');
  const caio = await makeUser('Caio Liga', 'caio@liga.com');
  const dora = await makeUser('Dora Liga', 'dora@liga.com');

  const now = new Date();
  await XpEvent.insertMany([
    { user: ana._id, amount: 350, source: 'lesson', createdAt: now },
    { user: bruno._id, amount: 150, source: 'bible', createdAt: now },
    { user: caio._id, amount: 20, source: 'quiz', createdAt: now },
    // XP de 10 dias atrás NÃO conta na semana.
    { user: caio._id, amount: 9999, source: 'lesson', createdAt: new Date(now.getTime() - 10 * 86400000) }
  ]);

  // Bruno: 2º lugar, Prata, vizinhos Ana (acima) e Caio (abaixo).
  let res = await fetch(`${base}/api/community/league`, { headers: authHeaders('bruno@liga.com') });
  assert.equal(res.status, 200);
  let league = await res.json();
  assert.equal(league.position, 2);
  assert.equal(league.tier, 'Prata');
  assert.equal(league.xpWeek, 150);
  assert.equal(league.totalRanked, 3);
  assert.deepEqual(league.neighbors.map(n => n.name), ['Ana Liga', 'Bruno Liga', 'Caio Liga']);
  assert.deepEqual(league.neighbors.map(n => n.rank), [1, 2, 3]);
  assert.equal(league.neighbors.find(n => n.isMe).name, 'Bruno Liga');

  // Ana: 1º lugar, Ouro, sem ninguém acima.
  res = await fetch(`${base}/api/community/league`, { headers: authHeaders('ana@liga.com') });
  league = await res.json();
  assert.equal(league.position, 1);
  assert.equal(league.tier, 'Ouro');
  assert.equal(league.xpWeek, 350);
  assert.equal(league.neighbors[0].isMe, true);

  // Dora: sem XP na semana — última posição, Bronze, vizinha de Caio.
  res = await fetch(`${base}/api/community/league`, { headers: authHeaders('dora@liga.com') });
  league = await res.json();
  assert.equal(league.position, 4);
  assert.equal(league.tier, 'Bronze');
  assert.equal(league.xpWeek, 0);
  assert.equal(league.neighbors.at(-1).isMe, true);
  assert.equal(league.neighbors.at(-2).name, 'Caio Liga');
});

test('GET /community/league exige autenticação', async () => {
  const res = await fetch(`${base}/api/community/league`);
  assert.equal(res.status, 401);
});

// --- Minutos de leitura ---
test('POST /bible/:book/:chapter/reading-time registra segundos e stats soma minutos', async () => {
  const user = await makeUser('Leitor', 'leitor@liga.com');

  let res = await fetch(`${base}/api/bible/genesis/1/reading-time`, {
    method: 'POST',
    headers: authHeaders('leitor@liga.com'),
    body: JSON.stringify({ seconds: 300 })
  });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).secondsRecorded, 300);

  // Segundos inválidos e livro inválido são rejeitados, sem registrar nada.
  for (const body of [{ seconds: 0 }, { seconds: -5 }, { seconds: 3601 }, { seconds: 'abc' }, {}]) {
    res = await fetch(`${base}/api/bible/genesis/1/reading-time`, {
      method: 'POST',
      headers: authHeaders('leitor@liga.com'),
      body: JSON.stringify(body)
    });
    assert.equal(res.status, 400, JSON.stringify(body));
  }
  res = await fetch(`${base}/api/bible/livro-invalido/1/reading-time`, {
    method: 'POST',
    headers: authHeaders('leitor@liga.com'),
    body: JSON.stringify({ seconds: 60 })
  });
  assert.equal(res.status, 400);

  // Complete com readingSeconds soma ao tempo já registrado (5 + 2 = 7 min).
  res = await fetch(`${base}/api/bible/genesis/1/complete`, {
    method: 'POST',
    headers: authHeaders('leitor@liga.com'),
    body: JSON.stringify({ readingSeconds: 120 })
  });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).secondsRecorded, 120);

  res = await fetch(`${base}/api/progress/stats`, { headers: authHeaders('leitor@liga.com') });
  assert.equal(res.status, 200);
  const stats = await res.json();
  assert.equal(stats.readingMinutes, 7);
  assert.equal(stats.readingMinutesWeek, 7);
  assert.equal(stats.chaptersRead, 1);

  // readingSeconds inválido no complete é ignorado (não quebra o registro).
  res = await fetch(`${base}/api/bible/genesis/2/complete`, {
    method: 'POST',
    headers: authHeaders('leitor@liga.com'),
    body: JSON.stringify({ readingSeconds: 99999 })
  });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).secondsRecorded, null);
  assert.ok(user);
});
