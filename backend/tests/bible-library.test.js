// Favoritos + histórico da Bíblia contra MongoDB em memória.
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'bible-library-test-secret';

const User = require('../models/User');
const VerseFavorite = require('../models/VerseFavorite');
const BibleHistory = require('../models/BibleHistory');

let mongod;
let server;
let base;
let token;
let otherToken;

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  const user = await User.create({ name: 'Leitor', email: 'leitor@teste.com', password: '123456' });
  const other = await User.create({ name: 'Outro', email: 'outro@teste.com', password: '123456' });
  token = jwt.sign({ _id: user._id }, process.env.JWT_SECRET);
  otherToken = jwt.sign({ _id: other._id }, process.env.JWT_SECRET);
  const app = express();
  app.use(express.json());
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

const headers = (t = token) => ({ Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' });
const favBody = {
  translation: 'onbv', bookId: 'psalms', chapter: 23, verse: 1,
  text: 'O Senhor é meu pastor, e nada me faltará.'
};

test('favoritar é idempotente e lista só os do usuário', async () => {
  for (let i = 0; i < 2; i++) {
    const res = await fetch(`${base}/api/bible/favorites`, {
      method: 'POST', headers: headers(), body: JSON.stringify(favBody)
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.favorite.key, 'onbv:psalms:23:1');
    assert.equal(body.favorite.bookName, 'Salmos');
  }
  assert.equal(await VerseFavorite.countDocuments(), 1);

  // Repetir com o texto exibido agora atualiza o trecho salvo (sem
  // duplicar): a lista não pode mostrar texto de outra fonte/cache.
  const updated = await (await fetch(`${base}/api/bible/favorites`, {
    method: 'POST', headers: headers(),
    body: JSON.stringify({ ...favBody, text: 'O Senhor é o meu pastor; nada me faltará.' })
  })).json();
  assert.equal(updated.favorite.text, 'O Senhor é o meu pastor; nada me faltará.');
  assert.equal(await VerseFavorite.countDocuments(), 1);

  const mine = await (await fetch(`${base}/api/bible/favorites`, { headers: headers() })).json();
  assert.equal(mine.length, 1);
  assert.equal(mine[0].text, 'O Senhor é o meu pastor; nada me faltará.');
  const others = await (await fetch(`${base}/api/bible/favorites`, { headers: headers(otherToken) })).json();
  assert.equal(others.length, 0);
});

test('desfavoritar remove e repetir não quebra', async () => {
  for (let i = 0; i < 2; i++) {
    const res = await fetch(`${base}/api/bible/favorites`, {
      method: 'DELETE', headers: headers(), body: JSON.stringify(favBody)
    });
    assert.equal(res.status, 200);
  }
  assert.equal(await VerseFavorite.countDocuments(), 0);
});

test('favorito inválido devolve 400', async () => {
  const res = await fetch(`${base}/api/bible/favorites`, {
    method: 'POST', headers: headers(),
    body: JSON.stringify({ ...favBody, chapter: 999 })
  });
  assert.equal(res.status, 400);
});

test('histórico registra, revisita sem duplicar e ordena por recente', async () => {
  const post = (body) => fetch(`${base}/api/bible/history`, {
    method: 'POST', headers: headers(), body: JSON.stringify(body)
  });
  assert.equal((await post({ translation: 'onbv', bookId: 'genesis', chapter: 1 })).status, 200);
  assert.equal((await post({ translation: 'onbv', bookId: 'john', chapter: 3 })).status, 200);
  const again = await (await post({ translation: 'onbv', bookId: 'genesis', chapter: 1 })).json();
  assert.equal(again.entry.viewCount, 2);
  assert.equal(await BibleHistory.countDocuments(), 2);

  const history = await (await fetch(`${base}/api/bible/history`, { headers: headers() })).json();
  assert.equal(history.length, 2);
  assert.equal(history[0].bookId, 'genesis'); // revisitado por último
  assert.equal(history[0].bookName, 'Gênesis');
});

test('histórico inválido devolve 400 e sem auth devolve 401', async () => {
  const bad = await fetch(`${base}/api/bible/history`, {
    method: 'POST', headers: headers(),
    body: JSON.stringify({ translation: 'onbv', bookId: 'genesis', chapter: 51 })
  });
  assert.equal(bad.status, 400);
  const noAuth = await fetch(`${base}/api/bible/history`);
  assert.equal(noAuth.status, 401);
});
