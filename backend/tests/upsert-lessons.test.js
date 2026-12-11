// Upsert seguro de lições: dry-run não grava, apply insere o catálogo,
// reaplicar é idempotente e completedBy/usuários são preservados.
const test = require('node:test');
const assert = require('node:assert');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const User = require('../models/User');
const Lesson = require('../models/Lesson');
const { lessons, countLessonsByCategory } = require('../data/lessons');
const { upsertLessons } = require('../scripts/upsert-lessons');

let mongod;

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

test.after(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

test('catálogo tem 16 lições com contagem por categoria conhecida', () => {
  assert.equal(lessons.length, 16);
  assert.deepEqual(countLessonsByCategory(), {
    pentateuco: 3,
    poeticos: 2,
    evangelhos: 2,
    juizes: 2,
    profetas: 2,
    cartas: 2,
    apocalipse: 2,
    teologia: 1
  });
});

test('dry-run relata inserções sem gravar nada', async () => {
  const report = await upsertLessons({ dryRun: true });
  assert.equal(report.dryRun, true);
  assert.equal(report.inserted.length, 16);
  assert.equal(await Lesson.countDocuments(), 0);
});

test('apply insere o catálogo e reaplicar é idempotente', async () => {
  const first = await upsertLessons({ dryRun: false });
  assert.equal(first.inserted.length, 16);
  assert.equal(await Lesson.countDocuments(), 16);

  const second = await upsertLessons({ dryRun: false });
  assert.equal(second.inserted.length, 0);
  assert.equal(second.updated.length, 0);
  assert.equal(second.unchanged.length, 16);
  assert.equal(await Lesson.countDocuments(), 16);
});

test('upsert preserva completedBy e usuários, atualiza só o catálogo', async () => {
  const user = await User.create({
    name: 'Preserva', email: 'preserva@teste.com', password: '123456', xp: 195
  });
  const existing = await Lesson.findOne({ category: 'poeticos', unit: 1, order: 1 });
  existing.completedBy.push(user._id);
  existing.title = 'Título antigo divergente';
  await existing.save();

  const report = await upsertLessons({ dryRun: false });
  assert.deepEqual(report.updated, ['poeticos:1:1']);
  assert.equal(report.inserted.length, 0);

  const after = await Lesson.findById(existing._id);
  assert.equal(after.title, 'O coração de Davi');
  assert.ok(after.completedBy.some(id => id.toString() === user._id.toString()));

  const freshUser = await User.findById(user._id);
  assert.equal(freshUser.xp, 195);
  assert.equal(await User.countDocuments(), 1);
});
