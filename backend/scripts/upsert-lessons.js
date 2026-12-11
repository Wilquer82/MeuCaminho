// Carga SEGURA de lições: upsert idempotente do catálogo
// (backend/data/lessons.js) por chave estável category+unit+order.
// NÃO apaga usuários, progresso nem completedBy — diferente do
// seed.js, que apaga coleções e continua PROIBIDO em produção.
//
// Em produção no Render grátis NÃO precisa rodar este script: o
// backend sincroniza o catálogo sozinho na inicialização
// (utils/lessonsSync.js; desligar com LESSONS_AUTO_UPSERT=false).
// Este CLI fica para quem tiver shell e quiser conferir/gravar na mão.
//
// Uso:
//   node scripts/upsert-lessons.js           # dry-run (padrão, não grava)
//   node scripts/upsert-lessons.js --apply   # grava de verdade
// Requer MONGO_URI no ambiente.

const { countLessonsByCategory } = require('../data/lessons');
const { upsertLessons, lessonKey, catalogFields } = require('../utils/lessonsSync');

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
