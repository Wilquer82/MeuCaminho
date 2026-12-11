// Ponto 3 — trava do seed destrutivo e plano de backup.
// Não toca em banco nenhum: a guarda recusa antes de conectar e o backup
// é testado só no plano/dry-run (URI mascarada).
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('child_process');
const path = require('path');

const { seedRefusalReason, assertSeedAllowed } = require('../utils/seedGuard');
const { buildBackupPlan, redactUri } = require('../scripts/backup-mongo');

const backendDir = path.join(__dirname, '..');

test('seed é recusado em produção mesmo com flag e confirmação', () => {
  const reason = seedRefusalReason({
    env: { NODE_ENV: 'production', SEED_CONFIRM: 'APAGAR-TUDO' },
    argv: ['--force-destructive']
  });
  assert.match(reason, /NODE_ENV=production/);
  assert.match(reason, /upsert-lessons/);
});

test('seed fora de produção exige flag + confirmação', () => {
  assert.match(seedRefusalReason({ env: {}, argv: [] }), /Seed recusado/);
  assert.match(
    seedRefusalReason({ env: { SEED_CONFIRM: 'APAGAR-TUDO' }, argv: [] }),
    /Seed recusado/
  );
  assert.match(
    seedRefusalReason({ env: {}, argv: ['--force-destructive'] }),
    /Seed recusado/
  );
  assert.equal(
    seedRefusalReason({
      env: { NODE_ENV: 'development', SEED_CONFIRM: 'APAGAR-TUDO' },
      argv: ['--force-destructive']
    }),
    null
  );
  assert.throws(
    () => assertSeedAllowed({ env: { NODE_ENV: 'production' }, argv: [] }),
    /Seed recusado/
  );
});

test('node seed.js em produção sai com erro sem conectar no banco', () => {
  let output = '';
  try {
    execFileSync(process.execPath, ['seed.js'], {
      cwd: backendDir,
      env: { ...process.env, NODE_ENV: 'production', MONGO_URI: 'mongodb://127.0.0.1:1/nao-conecta' },
      encoding: 'utf8',
      timeout: 15000
    });
    assert.fail('seed deveria ter sido recusado');
  } catch (err) {
    output = `${err.stdout || ''}${err.stderr || ''}`;
    assert.notEqual(err.status, 0);
  }
  assert.match(output, /Seed recusado: NODE_ENV=production/);
});

test('backup: sem MONGO_URI é erro claro; dry-run mascara a credencial', () => {
  assert.match(buildBackupPlan({ env: {}, argv: [] }).error, /MONGO_URI/);

  const plan = buildBackupPlan({
    env: { MONGO_URI: 'mongodb+srv://usuario:segredo@cluster.exemplo/meucaminho' },
    argv: ['--dry-run'],
    now: new Date('2026-12-11T14:00:00Z')
  });
  assert.equal(plan.dryRun, true);
  assert.match(plan.displayCommand, /usuario:\*\*\*@/);
  assert.doesNotMatch(plan.displayCommand, /segredo/);
  assert.match(plan.outDir, /backups/);
  assert.equal(
    redactUri('mongodb://u:p@host/db'),
    'mongodb://u:***@host/db'
  );
});
