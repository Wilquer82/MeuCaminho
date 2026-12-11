#!/usr/bin/env node
// Backup manual do MongoDB via mongodump (Ponto 3 — conta e segurança).
//
// Uso (onde MONGO_URI já existe no ambiente, ex.: shell do Render ou
// máquina do Wilquer com a URI exportada — nunca commitar a URI):
//   node scripts/backup-mongo.js --dry-run   # mostra o comando, URI mascarada
//   node scripts/backup-mongo.js             # gera backups/<timestamp>/
//   node scripts/backup-mongo.js --out /caminho/seguro
//
// Requer MongoDB Database Tools (mongodump) instalado:
// https://www.mongodb.com/try/download/database-tools
//
// Restauração (testar antes num banco descartável, nunca direto em produção):
//   mongorestore --uri "$MONGO_URI" --drop backups/<timestamp>/<banco>
// O --drop apaga as coleções de destino antes de restaurar: só com certeza
// absoluta do destino e com um backup fresco em mãos.
//
// Este script não prova que existe backup automático: no MongoDB Atlas,
// backup contínuo/automático depende do plano do cluster (M0 gratuito não
// tem). Wilquer precisa confirmar o plano e o estado do backup no Atlas.

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

function redactUri(uri) {
  return String(uri || '').replace(/\/\/([^:@/]+):([^@/]+)@/, '//$1:***@');
}

function timestamp(date = new Date()) {
  return date.toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

function parseArgs(argv) {
  const args = { dryRun: false, out: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--dry-run') args.dryRun = true;
    else if (argv[i] === '--out') args.out = argv[i + 1] || null;
  }
  return args;
}

function buildBackupPlan({ env = process.env, argv = process.argv.slice(2), now = new Date() } = {}) {
  const uri = env.MONGO_URI;
  if (!uri) {
    return { error: 'MONGO_URI não definida no ambiente. Exporte a URI (sem commitar) e tente de novo.' };
  }
  const args = parseArgs(argv);
  const outDir = args.out
    ? path.resolve(args.out)
    : path.join(__dirname, '..', 'backups', timestamp(now));
  return {
    dryRun: args.dryRun,
    outDir,
    command: 'mongodump',
    commandArgs: [`--uri=${uri}`, `--out=${outDir}`],
    displayCommand: `mongodump --uri=${redactUri(uri)} --out=${outDir}`
  };
}

function main() {
  const plan = buildBackupPlan();
  if (plan.error) {
    console.error(`❌ ${plan.error}`);
    process.exit(1);
  }

  console.log(`Comando: ${plan.displayCommand}`);
  if (plan.dryRun) {
    console.log('Dry-run: nada foi executado.');
    return;
  }

  fs.mkdirSync(plan.outDir, { recursive: true });
  const result = spawnSync(plan.command, plan.commandArgs, { stdio: 'inherit' });
  if (result.error && result.error.code === 'ENOENT') {
    console.error('❌ mongodump não encontrado. Instale o MongoDB Database Tools: https://www.mongodb.com/try/download/database-tools');
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`❌ mongodump saiu com código ${result.status}. Backup NÃO concluído.`);
    process.exit(result.status || 1);
  }
  console.log(`✅ Backup concluído em ${plan.outDir}`);
  console.log('Guarde uma cópia fora do servidor e teste a restauração num banco descartável.');
}

if (require.main === module) main();

module.exports = { buildBackupPlan, redactUri, parseArgs };
