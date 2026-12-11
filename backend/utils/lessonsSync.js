// Sincronização SEGURA do catálogo de lições (backend/data/lessons.js)
// com o banco: upsert idempotente por chave estável
// category+unit+order. Só insere/atualiza campos do catálogo e
// preserva completedBy, usuários e progresso. Nunca deleta nada —
// diferente do seed.js, que apaga coleções e é PROIBIDO em produção.
//
// Uso:
// - Automático na inicialização do backend (server.js), para produção
//   no Render grátis, onde não há shell/CLI para rodar script manual.
//   Desligar com LESSONS_AUTO_UPSERT=false.
// - Manual pelo CLI scripts/upsert-lessons.js (dry-run padrão, --apply
//   grava), para quem tiver shell.

const { lessons } = require('../data/lessons');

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

// dryRun=true: só relata o que faria. Nunca deleta nada e nunca toca
// em completedBy/usuários/progresso.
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

function isAutoUpsertEnabled(env = process.env) {
  const raw = String(env.LESSONS_AUTO_UPSERT ?? '').trim().toLowerCase();
  return !['false', '0', 'no', 'off'].includes(raw);
}

// Chamado na inicialização, depois de conectar no Mongo. Nunca lança:
// se a sincronização falhar, loga o erro e o servidor sobe mesmo
// assim (lições antigas continuam servindo). Retorna o relatório, ou
// { skipped: true } se desligado, ou { error } se falhou.
async function syncLessonsOnStartup({ env = process.env, logger = console, LessonModel, catalog } = {}) {
  if (!isAutoUpsertEnabled(env)) {
    logger.log('ℹ️ Sincronização automática de lições desligada (LESSONS_AUTO_UPSERT=false).');
    return { skipped: true };
  }

  try {
    const report = await upsertLessons({ dryRun: false, LessonModel, catalog });
    logger.log(
      `✅ Lições sincronizadas: total=${report.total} ` +
      `inseridas=${report.inserted.length} atualizadas=${report.updated.length} ` +
      `inalteradas=${report.unchanged.length}`
    );
    if (report.inserted.length) logger.log(`   inseridas: ${report.inserted.join(', ')}`);
    if (report.updated.length) logger.log(`   atualizadas: ${report.updated.join(', ')}`);
    return report;
  } catch (err) {
    logger.error(`⚠️ Falha ao sincronizar lições na inicialização (servidor segue no ar): ${err.message}`);
    return { error: err };
  }
}

module.exports = { upsertLessons, syncLessonsOnStartup, isAutoUpsertEnabled, lessonKey, catalogFields };
