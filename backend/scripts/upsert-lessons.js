// Carga SEGURA de lições em produção: upsert idempotente do catálogo
// (backend/data/lessons.js) por chave estável category+unit+order.
// NÃO apaga usuários, progresso nem completedBy — diferente do
// seed.js, que apaga coleções e continua PROIBIDO em produção.
//
// Uso:
//   node scripts/upsert-lessons.js           # dry-run (padrão, não grava)
//   node scripts/upsert-lessons.js --apply   # grava de verdade
// Requer MONGO_URI no ambiente (no Render, já existe no serviço do back).

const { lessons, countLessonsByCategory } = require('../data/lessons');

const CATALOG_FIELDS = [
  'title', 'reference', 'text', 'hebrewTip', 'greekTip',
  'category', 'unit', 'order', 'xpReward', 'isFree'
];

function lessonKey(lesson) {
  return `${lesson.category}:${lesson.unit || 1}:${lesson.order}`;
}

function catalogFields(lesson) {
  const fields = {};
  for (const field of CATALOG_FIELDS) {
    if (lesson[field] !== undefined) fields[field] = lesson[field];
  }
  return fields;
}

function sameCatalogFields(existing, fields) {
  return CATALOG_FIELDS.every(field => {
    if (fields[field] === undefined) return true;
    return JSON.stringify(existing[field] ?? null) === JSON.stringify(fields[field] ?? null);
  });
}

// dryRun=true (padrão): só relata o que faria. Nunca deleta nada e
// nunca toca em completedBy/usuários/progresso.
async function upsertLessons({ dryRun = true, LessonModel, catalog = lessons } = {}) {
  const Lesson = LessonModel || require('../models/Lesson');
  const report = { dryRun, total: catalog.length, inserted: [], updated: [], unchanged: [] };

  for (const lesson of catalog) {
    const fields = catalogFields(lesson);
    const existing = await Lesson.findOne({
      category: fields.category,
      unit: fields.unit || 1,
      order: fields.order
    });

    if (!existing) {
      report.inserted.push(lessonKey(lesson));
      if (!dryRun) await Lesson.create({ ...fields, completedBy: [] });
    } else if (!sameCatalogFields(existing.toObject ? existing.toObject() : existing, fields)) {
      report.updated.push(lessonKey(lesson));
      if (!dryRun) {
        // $set só nos campos do catálogo: completedBy é preservado.
        await Lesson.updateOne({ _id: existing._id }, { $set: fields });
      }
    } else {
      report.unchanged.push(lessonKey(lesson));
    }
  }

  return report;
}

async function main() {
  require('dotenv').config();
  const apply = process.argv.includes('--apply');
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.error('MONGO_URI não definida. Defina a variável e rode de novo.');
    process.exit(1);
  }

  const mongoose = require('mongoose');
  await mongoose.connect(mongoUri);
  try {
    console.log('Catálogo por categoria:', countLessonsByCategory());
    const report = await upsertLessons({ dryRun: !apply });
    console.log(apply ? 'APLICADO:' : 'DRY-RUN (nada gravado; use --apply para gravar):');
    console.log(`  total=${report.total} inserir=${report.inserted.length} ` +
      `atualizar=${report.updated.length} iguais=${report.unchanged.length}`);
    if (report.inserted.length) console.log('  inserir:', report.inserted.join(', '));
    if (report.updated.length) console.log('  atualizar:', report.updated.join(', '));
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  main().catch(err => {
    console.error('ERR:', err.message);
    process.exit(1);
  });
}

module.exports = { upsertLessons, lessonKey, catalogFields };
