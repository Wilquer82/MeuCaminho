// Destaques/notas por versículo + preferências de leitura contra
// MongoDB em memória, incluindo isolamento entre usuários e a
// exclusão de conta apagando anotações/preferências.
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'bible-annotations-test-secret';

const User = require('../models/User');
const VerseAnnotation = require('../models/VerseAnnotation');
const ReadingPreference = require('../models/ReadingPreference');

let mongod;
let server;
let base;
let token;
let otherToken;
let userId;
let otherId;

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Promise.all([VerseAnnotation.init(), ReadingPreference.init()]);
  const user = await User.create({ name: 'Leitor', email: 'leitor@teste.com', password: '123456' });
  const other = await User.create({ name: 'Outro', email: 'outro@teste.com', password: '123456' });
  userId = user._id;
  otherId = other._id;
  token = jwt.sign({ _id: user._id }, process.env.JWT_SECRET);
  otherToken = jwt.sign({ _id: other._id }, process.env.JWT_SECRET);
  const app = express();
  app.use(express.json());
  app.use('/api/bible', require('../routes/bible'));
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

const headers = (t = token) => ({ Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' });
const call = (method, path, body, t = token) => fetch(`${base}${path}`, {
  method,
  headers: headers(t),
  body: body === undefined ? undefined : JSON.stringify(body)
});

const rangeBody = {
  bookId: 'psalms', chapter: 23, verseStart: 1, verseEnd: 3,
  color: 'yellow', note: 'Confiança', translation: 'onbv',
  text: 'O Senhor é meu pastor'
};

test('cria destaque+nota em seleção contígua e upsert no mesmo intervalo não duplica', async () => {
  const created = await call('POST', '/api/bible/annotations', rangeBody);
  assert.equal(created.status, 200);
  const createdBody = await created.json();
  assert.equal(createdBody.created, true);
  assert.equal(createdBody.annotation.bookId, 'psalms');
  assert.equal(createdBody.annotation.bookName, 'Salmos');
  assert.equal(createdBody.annotation.reference, 'Salmos 23:1-3');
  assert.equal(createdBody.annotation.color, 'yellow');
  assert.equal(createdBody.annotation.note, 'Confiança');

  // Repetir o mesmo intervalo (sem nota no corpo) só troca a cor.
  const again = await (await call('POST', '/api/bible/annotations', {
    bookId: 'salmos', chapter: 23, verseStart: 1, verseEnd: 3, color: 'green'
  })).json();
  assert.equal(again.created, false);
  assert.equal(again.annotation.id, createdBody.annotation.id);
  assert.equal(again.annotation.color, 'green');
  assert.equal(again.annotation.note, 'Confiança');
  assert.equal(await VerseAnnotation.countDocuments({ user: userId }), 1);
});

test('versículo único aceita verse e verseEnd assume o mesmo', async () => {
  const res = await call('POST', '/api/bible/annotations', {
    bookId: 'john', chapter: 3, verse: 16, note: 'Só nota, sem cor'
  });
  assert.equal(res.status, 200);
  const { annotation } = await res.json();
  assert.equal(annotation.verseStart, 16);
  assert.equal(annotation.verseEnd, 16);
  assert.equal(annotation.color, null);
  assert.equal(annotation.reference, 'João 3:16');
});

test('validação recusa referência, cor, nota e tradução inválidas', async () => {
  const invalidBodies = [
    { ...rangeBody, bookId: 'livro-que-nao-existe' },
    { ...rangeBody, chapter: 151 }, // Salmos tem 150 capítulos
    { ...rangeBody, chapter: 0 },
    { ...rangeBody, verseStart: 0 },
    { ...rangeBody, verseStart: 3, verseEnd: 2 },
    { ...rangeBody, verseStart: 1, verseEnd: 51 }, // seleção > 50
    { ...rangeBody, verseStart: 190, verseEnd: 201 },
    { ...rangeBody, verseStart: 1.5 },
    { ...rangeBody, color: 'vermelho-neon' },
    { ...rangeBody, note: 'x'.repeat(2001) },
    { ...rangeBody, note: 42 },
    { ...rangeBody, translation: 'tradução inválida!' },
    { bookId: 'psalms', chapter: 23, verseStart: 5 }, // sem cor e sem nota
    { bookId: 'psalms', chapter: 23, verseStart: 5, color: null, note: '' }
  ];
  for (const body of invalidBodies) {
    const res = await call('POST', '/api/bible/annotations', body);
    assert.equal(res.status, 400, JSON.stringify(body).slice(0, 80));
  }
  // Nenhuma tentativa inválida gravou nada.
  assert.equal(await VerseAnnotation.countDocuments({ user: userId }), 2);
});

test('lista por capítulo ordena por versículo e lista geral pagina', async () => {
  await call('POST', '/api/bible/annotations', {
    bookId: 'psalms', chapter: 23, verseStart: 6, color: 'blue'
  });
  await call('POST', '/api/bible/annotations', {
    bookId: 'psalms', chapter: 24, verseStart: 1, color: 'pink'
  });

  const chapter = await (await call(
    'GET', '/api/bible/annotations?bookId=psalms&chapter=23'
  )).json();
  assert.equal(chapter.total, 2);
  assert.deepEqual(chapter.annotations.map(a => a.verseStart), [1, 6]);

  const badChapter = await call('GET', '/api/bible/annotations?bookId=psalms&chapter=999');
  assert.equal(badChapter.status, 400);

  const page1 = await (await call('GET', '/api/bible/annotations?limit=2&offset=0')).json();
  assert.equal(page1.total, 4);
  assert.equal(page1.annotations.length, 2);
  assert.equal(page1.limit, 2);
  const page2 = await (await call('GET', '/api/bible/annotations?limit=2&offset=2')).json();
  assert.equal(page2.annotations.length, 2);
  const ids = new Set([...page1.annotations, ...page2.annotations].map(a => a.id));
  assert.equal(ids.size, 4);

  // Limite acima do teto é cortado, não quebra.
  const capped = await (await call('GET', '/api/bible/annotations?limit=9999')).json();
  assert.equal(capped.limit, 100);

  const onlyNotes = await (await call('GET', '/api/bible/annotations?hasNote=true')).json();
  assert.equal(onlyNotes.total, 2);
  const byColor = await (await call('GET', '/api/bible/annotations?color=blue')).json();
  assert.equal(byColor.total, 1);
  assert.equal(byColor.annotations[0].verseStart, 6);
});

test('isolamento: outro usuário não vê, não edita e não apaga anotação alheia', async () => {
  const mine = await (await call('GET', '/api/bible/annotations?bookId=psalms&chapter=23')).json();
  const targetId = mine.annotations[0].id;

  const othersList = await (await call('GET', '/api/bible/annotations', undefined, otherToken)).json();
  assert.equal(othersList.total, 0);

  const getOther = await call('GET', `/api/bible/annotations/${targetId}`, undefined, otherToken);
  assert.equal(getOther.status, 404);

  const patchOther = await call(
    'PATCH', `/api/bible/annotations/${targetId}`, { color: 'purple' }, otherToken
  );
  assert.equal(patchOther.status, 404);

  const deleteOther = await (await call(
    'DELETE', `/api/bible/annotations/${targetId}`, undefined, otherToken
  )).json();
  assert.equal(deleteOther.removed, false);

  // A anotação original continua intacta.
  const stillMine = await (await call('GET', `/api/bible/annotations/${targetId}`)).json();
  assert.equal(stillMine.annotation.color, 'green');
  assert.equal(stillMine.annotation.note, 'Confiança');

  // Mesmo intervalo na conta do outro é documento separado.
  const otherCreated = await (await call('POST', '/api/bible/annotations', {
    bookId: 'psalms', chapter: 23, verseStart: 1, verseEnd: 3, color: 'orange'
  }, otherToken)).json();
  assert.notEqual(otherCreated.annotation.id, targetId);
  assert.equal(await VerseAnnotation.countDocuments({ book: 'psalms', chapter: 23, verseStart: 1 }), 2);
});

test('PATCH atualiza, limpar nota mantém cor e limpar os dois remove', async () => {
  const created = await (await call('POST', '/api/bible/annotations', {
    bookId: 'genesis', chapter: 1, verseStart: 1, color: 'yellow', note: 'Início'
  })).json();
  const id = created.annotation.id;

  const patched = await (await call('PATCH', `/api/bible/annotations/${id}`, {
    note: 'No princípio'
  })).json();
  assert.equal(patched.annotation.note, 'No princípio');
  assert.equal(patched.annotation.color, 'yellow');

  const noteCleared = await (await call('PATCH', `/api/bible/annotations/${id}`, {
    note: ''
  })).json();
  assert.equal(noteCleared.annotation.note, '');
  assert.equal(noteCleared.annotation.color, 'yellow');

  const badPatch = await call('PATCH', `/api/bible/annotations/${id}`, { color: 'dourado' });
  assert.equal(badPatch.status, 400);
  const emptyPatch = await call('PATCH', `/api/bible/annotations/${id}`, {});
  assert.equal(emptyPatch.status, 400);

  const removed = await (await call('PATCH', `/api/bible/annotations/${id}`, {
    color: null
  })).json();
  assert.equal(removed.removed, true);
  assert.equal(removed.annotation, null);
  const gone = await call('GET', `/api/bible/annotations/${id}`);
  assert.equal(gone.status, 404);
});

test('DELETE próprio remove e repetir devolve removed false', async () => {
  const created = await (await call('POST', '/api/bible/annotations', {
    bookId: 'genesis', chapter: 1, verseStart: 2, color: 'pink'
  })).json();
  const first = await (await call('DELETE', `/api/bible/annotations/${created.annotation.id}`)).json();
  assert.equal(first.removed, true);
  const second = await (await call('DELETE', `/api/bible/annotations/${created.annotation.id}`)).json();
  assert.equal(second.removed, false);
  const malformed = await (await call('DELETE', '/api/bible/annotations/nao-e-id')).json();
  assert.equal(malformed.removed, false);
});

test('preferências: padrão sem gravar, PUT parcial persiste e valida', async () => {
  const defaults = await (await call('GET', '/api/bible/reading-preferences')).json();
  assert.equal(defaults.isDefault, true);
  assert.deepEqual(
    {
      fontSize: defaults.preferences.fontSize,
      lineHeight: defaults.preferences.lineHeight,
      fontFamily: defaults.preferences.fontFamily,
      theme: defaults.preferences.theme
    },
    { fontSize: 18, lineHeight: 1.7, fontFamily: 'serif', theme: 'system' }
  );
  assert.equal(await ReadingPreference.countDocuments({ user: userId }), 0);

  const saved = await (await call('PUT', '/api/bible/reading-preferences', {
    fontSize: 20, theme: 'sepia'
  })).json();
  assert.equal(saved.isDefault, false);
  assert.equal(saved.preferences.fontSize, 20);
  assert.equal(saved.preferences.theme, 'sepia');
  assert.equal(saved.preferences.fontFamily, 'serif'); // padrão mantido

  const patched = await (await call('PATCH', '/api/bible/reading-preferences', {
    fontFamily: 'sans', lineHeight: 1.9
  })).json();
  assert.equal(patched.preferences.fontSize, 20); // parcial não reseta o resto
  assert.equal(patched.preferences.fontFamily, 'sans');
  assert.equal(patched.preferences.lineHeight, 1.9);
  assert.equal(await ReadingPreference.countDocuments({ user: userId }), 1);

  const invalid = [
    { fontSize: 11 }, { fontSize: 33 }, { fontSize: 18.5 },
    { lineHeight: 1.1 }, { lineHeight: 2.5 }, { lineHeight: 'alto' },
    { fontFamily: 'mono' }, { theme: 'neon' }, {}
  ];
  for (const body of invalid) {
    const res = await call('PUT', '/api/bible/reading-preferences', body);
    assert.equal(res.status, 400, JSON.stringify(body));
  }

  // Preferência é da conta: o outro usuário segue no padrão.
  const otherDefaults = await (await call(
    'GET', '/api/bible/reading-preferences', undefined, otherToken
  )).json();
  assert.equal(otherDefaults.isDefault, true);
});

test('sem autenticação devolve 401 nas rotas novas', async () => {
  for (const [method, path] of [
    ['GET', '/api/bible/annotations'],
    ['POST', '/api/bible/annotations'],
    ['GET', '/api/bible/reading-preferences'],
    ['PUT', '/api/bible/reading-preferences']
  ]) {
    const res = await fetch(`${base}${path}`, { method });
    assert.equal(res.status, 401, `${method} ${path}`);
  }
});

test('exclusão de conta apaga anotações e preferências só do dono', async () => {
  const doomed = await User.create({
    name: 'Apagar', email: 'apagar@teste.com', password: 'senha-certa-1'
  });
  const doomedToken = jwt.sign({ _id: doomed._id }, process.env.JWT_SECRET);
  await call('POST', '/api/bible/annotations', {
    bookId: 'psalms', chapter: 1, verseStart: 1, color: 'yellow', note: 'some'
  }, doomedToken);
  await call('PUT', '/api/bible/reading-preferences', { fontSize: 22 }, doomedToken);
  assert.equal(await VerseAnnotation.countDocuments({ user: doomed._id }), 1);
  assert.equal(await ReadingPreference.countDocuments({ user: doomed._id }), 1);

  const res = await call('DELETE', '/api/auth/me', {
    password: 'senha-certa-1', confirmText: 'EXCLUIR'
  }, doomedToken);
  assert.equal(res.status, 200);

  assert.equal(await VerseAnnotation.countDocuments({ user: doomed._id }), 0);
  assert.equal(await ReadingPreference.countDocuments({ user: doomed._id }), 0);
  // Os demais usuários e suas anotações continuam.
  assert.ok(await User.findById(userId));
  assert.ok(await VerseAnnotation.countDocuments({ user: userId }) > 0);
  assert.ok(await VerseAnnotation.countDocuments({ user: otherId }) > 0);
  assert.equal(await ReadingPreference.countDocuments({ user: userId }), 1);
});
