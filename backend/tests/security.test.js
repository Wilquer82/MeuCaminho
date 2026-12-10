// Testes de segurança da auditoria de 27 pontos (Marcos Kalango).
// Contra MongoDB em memória. NÃO usa banco remoto, seed de produção nem
// contas reais. Cobre os itens 9, 10, 15 e a trava do PATCH /auth/me.
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = require('crypto').randomBytes(32).toString('hex'); // segredo efêmero, só para este processo de teste
process.env.ADMIN_EMAIL = 'admin@teste.com';

const User = require('../models/User');
const { __resetLoginAttempts } = require('../middleware/rateLimit');

let mongod;
let server;
let base;

test.beforeEach(() => __resetLoginAttempts());

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  const app = express();
  app.use(express.json());
  app.use('/api/auth', require('../routes/auth'));
  app.use('/api/achievements', require('../routes/achievements'));
  app.use('/api/feedback', require('../routes/feedback'));
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

const post = (path, body, token) => fetch(`${base}${path}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  body: JSON.stringify(body || {})
});

const get = (path, token) => fetch(`${base}${path}`, {
  headers: token ? { Authorization: `Bearer ${token}` } : {}
});

async function register(email, password = 'senhaForte123') {
  const res = await post('/api/auth/register', { name: 'Teste', email, password });
  const data = await res.json();
  return { res, data };
}

test('PATCH /auth/me não deixa virar Premium nem mudar XP', async () => {
  const { res, data } = await register('user1@teste.com');
  assert.equal(res.status, 201);
  const token = data.token;

  // Todos os campos proibidos são descartados; um campo válido junto prova
  // que a rota processou sem aplicar os proibidos.
  const patch = await fetch(`${base}/api/auth/me`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ name: 'Teste Novo', plan: 'premium', xp: 9999, level: 99, streak: 365 })
  });
  const patched = await patch.json();
  assert.equal(patch.status, 200);
  assert.equal(patched.user.name, 'Teste Novo');
  assert.equal(patched.user.plan, 'free');
  assert.equal(patched.user.xp, 0);
  assert.equal(patched.user.level, 1);
});

test('rotas admin rejeitam usuário comum (403) e aceitam admin', async () => {
  const { data: userData } = await register('user2@teste.com');
  const { data: adminData } = await register('admin@teste.com');

  const seedAsUser = await post('/api/achievements/seed', {}, userData.token);
  assert.equal(seedAsUser.status, 403);

  const statsAsUser = await get('/api/feedback/stats', userData.token);
  assert.equal(statsAsUser.status, 403);

  const seedAsAdmin = await post('/api/achievements/seed', {}, adminData.token);
  assert.equal(seedAsAdmin.status, 200);
  const seedBody = await seedAsAdmin.json();
  assert.ok(seedBody.count > 0);
});

test('login tem limite de tentativas (429 após 10 em 15 min por IP)', async () => {
  await register('user3@teste.com');
  const statuses = [];
  for (let i = 0; i < 12; i++) {
    const res = await post('/api/auth/login', { email: 'user3@teste.com', password: 'errada123' });
    statuses.push(res.status);
    if (res.status === 429) break;
  }
  assert.ok(statuses.includes(401), 'esperava 401 antes do bloqueio');
  assert.equal(statuses[statuses.length - 1], 429);
  const blocked = await post('/api/auth/login', { email: 'user3@teste.com', password: 'errada123' });
  assert.equal(blocked.status, 429);
  assert.ok(blocked.headers.get('retry-after'));
});

test('cadastro rejeita senha curta e e-mail inválido', async () => {
  const short = await post('/api/auth/register', { name: 'T', email: 'curto@teste.com', password: '1234567' });
  assert.equal(short.status, 400);

  const badEmail = await post('/api/auth/register', { name: 'T', email: 'nao-e-email', password: 'senhaForte123' });
  assert.equal(badEmail.status, 400);
});

test('esqueci a senha não revela se o e-mail existe; token inválido é rejeitado', async () => {
  // Sem SMTP configurado no teste, o fluxo devolve 503 (padrão do projeto).
  const unknown = await post('/api/auth/forgot-password', { email: 'ninguem@teste.com' });
  assert.equal(unknown.status, 503);

  const badToken = await post('/api/auth/reset-password', { token: 'token-invalido', password: 'novaSenha123' });
  assert.equal(badToken.status, 400);
});

test('reset de senha com token válido troca a senha e o token é de uso único', async () => {
  const { data } = await register('user4@teste.com', 'senhaAntiga123');
  const user = await User.findOne({ email: 'user4@teste.com' });
  const rawToken = crypto.randomBytes(32).toString('hex');
  user.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
  user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();

  const reset = await post('/api/auth/reset-password', { token: rawToken, password: 'senhaNova123' });
  assert.equal(reset.status, 200);

  const login = await post('/api/auth/login', { email: 'user4@teste.com', password: 'senhaNova123' });
  assert.equal(login.status, 200);
  assert.ok(!login.headers.get('retry-after'));

  const reuse = await post('/api/auth/reset-password', { token: rawToken, password: 'outraSenha123' });
  assert.equal(reuse.status, 400);
});

test('reset de senha com token expirado é rejeitado (400)', async () => {
  await register('user5@teste.com', 'senhaAntiga123');
  const user = await User.findOne({ email: 'user5@teste.com' });
  const rawToken = crypto.randomBytes(32).toString('hex');
  user.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
  user.resetPasswordExpires = new Date(Date.now() - 60 * 1000); // expirou há 1 min
  await user.save();

  const reset = await post('/api/auth/reset-password', { token: rawToken, password: 'senhaNova123' });
  assert.equal(reset.status, 400);
  const body = await reset.json();
  assert.match(body.message, /inválido ou expirado/i);

  // A senha antiga continua valendo.
  const login = await post('/api/auth/login', { email: 'user5@teste.com', password: 'senhaAntiga123' });
  assert.equal(login.status, 200);
});

test('rotas protegidas sem token devolvem 401', async () => {
  assert.equal((await get('/api/auth/me')).status, 401);
  assert.equal((await post('/api/achievements/seed', {})).status, 401);
  assert.equal((await get('/api/feedback/stats')).status, 401);
});
