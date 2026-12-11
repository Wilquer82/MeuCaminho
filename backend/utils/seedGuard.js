// Trava do seed destrutivo (Ponto 3 — conta e segurança).
//
// backend/seed.js apaga coleções inteiras, incluindo usuários. Ele nunca
// pode rodar em produção e, fora dela, só com confirmação explícita em
// duas chaves: flag na linha de comando + variável de confirmação.
// A guarda roda ANTES de qualquer conexão com o Mongo.

const CONFIRM_VALUE = 'APAGAR-TUDO';
const FORCE_FLAG = '--force-destructive';

function seedRefusalReason({ env = process.env, argv = process.argv.slice(2) } = {}) {
  if (String(env.NODE_ENV || '').trim().toLowerCase() === 'production') {
    return [
      '❌ Seed recusado: NODE_ENV=production.',
      'O seed apaga coleções, incluindo usuários, e nunca roda em produção.',
      'Para popular lições em produção sem apagar nada, use:',
      '  node scripts/upsert-lessons.js --apply'
    ].join('\n');
  }

  const hasFlag = argv.includes(FORCE_FLAG);
  const confirmed = env.SEED_CONFIRM === CONFIRM_VALUE;
  if (!hasFlag || !confirmed) {
    return [
      '❌ Seed recusado: ele apaga coleções, incluindo usuários.',
      'Se você tem certeza de que este NÃO é o banco de produção, rode com as duas chaves:',
      `  SEED_CONFIRM=${CONFIRM_VALUE} node seed.js ${FORCE_FLAG}`,
      'Para popular lições sem apagar nada, use scripts/upsert-lessons.js.'
    ].join('\n');
  }

  return null;
}

function assertSeedAllowed(options) {
  const reason = seedRefusalReason(options);
  if (reason) {
    const error = new Error(reason);
    error.code = 'SEED_REFUSED';
    throw error;
  }
}

module.exports = { assertSeedAllowed, seedRefusalReason, CONFIRM_VALUE, FORCE_FLAG };
