import test from 'node:test';
import assert from 'node:assert';
import {
  verseDayShareText,
  streakShareText,
  dayDoneShareText,
  shareOrCopy
} from '../src/utils/share.js';

test('textos de compartilhamento são honestos e sem promessa', () => {
  assert.match(verseDayShareText({ text: 'O Senhor é meu pastor', reference: 'Salmo 23:1' }), /Salmo 23:1/);
  assert.match(streakShareText({ streak: 1 }), /1 dia seguidos|1 dia/);
  assert.match(streakShareText({ streak: 7 }), /7 dias/);
  assert.match(dayDoneShareText({ xpToday: 60 }), /\+60 XP/);
  for (const text of [verseDayShareText({}), streakShareText({}), dayDoneShareText({})]) {
    assert.doesNotMatch(text, /milagre|prosperidade|garantid/i);
  }
});

test('shareOrCopy usa Web Share quando disponível', async () => {
  let payload;
  const nav = { share: async (p) => { payload = p; } };
  assert.equal(await shareOrCopy({ text: 'oi' }, nav), 'shared');
  assert.equal(payload.text, 'oi');
});

test('shareOrCopy cai para copiar e trata cancelamento', async () => {
  let copied;
  const nav = { clipboard: { writeText: async (t) => { copied = t; } } };
  assert.equal(await shareOrCopy({ text: 'oi', url: 'https://exemplo.com' }, nav), 'copied');
  assert.match(copied, /exemplo\.com/);

  const cancelling = {
    share: async () => { const e = new Error('x'); e.name = 'AbortError'; throw e; }
  };
  assert.equal(await shareOrCopy({ text: 'oi' }, cancelling), 'cancelled');
  assert.equal(await shareOrCopy({ text: 'oi' }, {}), 'failed');
});
