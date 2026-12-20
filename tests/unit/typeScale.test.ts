import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('plain font sizes stay on the 15 / 13 / 11 px scale (16 px only on fields, where iOS would zoom in)', () => {
  const css = readFileSync('src/styles/base.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const off: string[] = [];
  let seen = 0;
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const [, px] of body.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)) {
      seen++;
      const field = /\b(input|textarea|select)\b/.test(selector);
      if (!['15', '13', '11'].includes(px) && !(px === '16' && field)) off.push(`${selector.trim()}: ${px}px`);
    }
  }
  expect(seen).toBeGreaterThan(20);
  expect(off).toEqual([]);
});
