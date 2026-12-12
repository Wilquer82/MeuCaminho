// Sincronização automática de lições na inicialização (Render grátis
// sem shell): insere o catálogo, é idempotente, preserva completedBy,
// respeita LESSONS_AUTO_UPSERT=false e falha não derruba o startup.
const test = require('node:test');
const assert = require('node:assert');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const User = require('../models/User');
const Lesson = require('../models/Lesson');
const { syncLessonsOnStartup, isAutoUpsertEnabled } = require('../utils/lessonsSync');

let mongod;

function fakeLogger() {
  const lines = [];
  return {
    lines,
    log: (...args) => lines.push(args.join(' ')),
    error: (...args) => lines.push(args.join(' '))
  };
}

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

test.after(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

test('startup sync insere o catálogo completo e loga o resumo', async () => {
  const logger = fakeLogger();
  const report = await syncLessonsOnStartup({ env: {}, logger });
  assert.equal(report.inserted.length, 22);
  assert.equal(report.updated.length, 0);
  assert.equal(await Lesson.countDocuments(), 22);
  assert.equal(await Lesson.countDocuments({ category: 'poeticos' }), 2);
  assert.ok(logger.lines.some(line => line.includes('inseridas=22')));
});

test('startup sync é idempotente e preserva completedBy/progresso', async () => {
  const user = await User.create({
    name: 'Sync', email: 'sync@teste.com', password: '123456', xp: 215
  });
  const lesson = await Lesson.findOne({ category: 'poeticos', unit: 1, order: 1 });
  lesson.completedBy.push(user._id);
  await lesson.save();

  const report = await syncLessonsOnStartup({ env: {}, logger: fakeLogger() });
  assert.equal(report.inserted.length, 0);
  assert.equal(report.updated.length, 0);
  assert.equal(report.unchanged.length, 22);
  assert.equal(await Lesson.countDocuments(), 22);

  const after = await Lesson.findById(lesson._id);
  assert.ok(after.completedBy.some(id => id.toString() === user._id.toString()));
  assert.equal((await User.findById(user._id)).xp, 215);
});

test('LESSONS_AUTO_UPSERT=false desliga a sincronização', async () => {
  await Lesson.deleteMany({});
  assert.equal(isAutoUpsertEnabled({}), true);
  assert.equal(isAutoUpsertEnabled({ LESSONS_AUTO_UPSERT: 'true' }), true);
  assert.equal(isAutoUpsertEnabled({ LESSONS_AUTO_UPSERT: 'false' }), false);
  assert.equal(isAutoUpsertEnabled({ LESSONS_AUTO_UPSERT: '0' }), false);

  const report = await syncLessonsOnStartup({
    env: { LESSONS_AUTO_UPSERT: 'false' },
    logger: fakeLogger()
  });
  assert.deepEqual(report, { skipped: true });
  assert.equal(await Lesson.countDocuments(), 0);
});

test('falha na sincronização não lança: loga e devolve o erro', async () => {
  const logger = fakeLogger();
  const BrokenModel = {
    findOne: async () => { throw new Error('mongo fora do ar'); }
  };
  const report = await syncLessonsOnStartup({ env: {}, logger, LessonModel: BrokenModel });
  assert.ok(report.error instanceof Error);
  assert.match(report.error.message, /mongo fora do ar/);
  assert.ok(logger.lines.some(line => line.includes('servidor segue no ar')));
});
