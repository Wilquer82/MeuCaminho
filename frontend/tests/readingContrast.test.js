import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');

function themeVars(theme) {
  const vars = {};
  const pattern = new RegExp(`\\.reading-surface\\[data-reading-theme='${theme}'\\]\\s*\\{([^}]*)\\}`, 'g');
  for (const match of css.matchAll(pattern)) {
    for (const decl of match[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      vars[decl[1]] = decl[2].trim();
    }
  }
  return vars;
}

function parseColor(value) {
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16));
  const rgba = value.match(/^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/);
  if (rgba) return { rgb: [Number(rgba[1]), Number(rgba[2]), Number(rgba[3])], alpha: Number(rgba[4]) };
  throw new Error(`cor não suportada no teste: ${value}`);
}

function composite(fg, bg) {
  return fg.rgb.map((channel, i) => Math.round(channel * fg.alpha + bg[i] * (1 - fg.alpha)));
}

function luminance([r, g, b]) {
  const channel = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('avisos da leitura remapeiam variáveis do app para as do tema de leitura', () => {
  const rule = css.match(/\.reading-surface\[data-reading-theme\]\s*\{([^}]*)\}/);
  assert.ok(rule, 'regra de remapeamento ausente');
  for (const pair of [
    '--card: var(--reading-chip)',
    '--text: var(--reading-text)',
    '--muted: var(--reading-muted)',
    '--border: var(--reading-border)',
  ]) {
    assert.ok(rule[1].includes(pair), `remapeamento sem ${pair}`);
  }
});

for (const theme of ['light', 'sepia', 'dark']) {
  test(`contraste AA no tema de leitura ${theme} (banner, avisos e cartões)`, () => {
    const vars = themeVars(theme);
    const bg = parseColor(vars['--reading-bg']);
    const chip = composite(parseColor(vars['--reading-chip']), bg);
    const pairs = [
      ['texto sobre fundo', vars['--reading-text'], bg],
      ['texto sobre cartão (banner)', vars['--reading-text'], chip],
      ['secundário sobre fundo', vars['--reading-muted'], bg],
      ['secundário sobre cartão', vars['--reading-muted'], chip],
    ];
    for (const [label, fg, background] of pairs) {
      const ratio = contrast(parseColor(fg), background);
      assert.ok(ratio >= 4.5, `${theme}: ${label} com ${ratio.toFixed(2)}:1 (< 4.5:1)`);
    }
  });
}
