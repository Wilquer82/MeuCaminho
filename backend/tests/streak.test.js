const test = require('node:test');
const assert = require('node:assert');
const User = require('../models/User');

test('deve incrementar a streak quando o usuário esteve ativo no dia anterior', () => {
  const user = new User({
    name: 'Test User',
    email: 'test@example.com',
    password: '123456',
    streak: 1,
    lastActive: new Date(Date.now() - 24 * 60 * 60 * 1000)
  });

  user.applyDailyStreak();

  assert.equal(user.streak, 2);
});

test('deve consumir os congeladores e manter a streak quando os dias perdidos cabem neles', () => {
  const user = new User({
    name: 'Test User',
    email: 'test2@example.com',
    password: '123456',
    streak: 3,
    streakFreezes: 2,
    lastActive: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000)
  });

  user.applyDailyStreak();

  // 3 dias de gap = 2 dias perdidos, cobertos pelos 2 congeladores.
  assert.equal(user.streak, 4);
  assert.equal(user.streakFreezes, 0);
});

test('deve resetar a streak para 1 quando os congeladores não cobrem os dias perdidos', () => {
  const user = new User({
    name: 'Test User',
    email: 'test3@example.com',
    password: '123456',
    streak: 3,
    streakFreezes: 1,
    lastActive: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000)
  });

  user.applyDailyStreak();

  // 4 dias de gap = 3 dias perdidos, só 1 congelador: zera e guarda o congelador.
  assert.equal(user.streak, 1);
  assert.equal(user.streakFreezes, 1);
});
