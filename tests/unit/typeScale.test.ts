import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const read = (file: string) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

test.each([['src/styles/base.css', 20], ['src/styles/today.css', 10]])(
  '%s: plain font sizes stay on the 15 / 13 / 11 px scale (16 px only on fields, where iOS would zoom in)',
  (file, least) => {
    const css = read(file);
    const off: string[] = [];
    let seen = 0;
    for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      for (const [, px] of body.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)) {
        seen++;
        const field = /\b(input|textarea|select)\b/.test(selector);
        if (!['15', '13', '11'].includes(px) && !(px === '16' && field)) off.push(`${selector.trim()}: ${px}px`);
      }
    }
    expect(seen).toBeGreaterThan(least);
    expect(off).toEqual([]);
  },
);

test("Today's styles set nothing below 11 px, shorthand included (headlines and big numbers may be larger)", () => {
  const small: string[] = [];
  for (const [, selector, body] of read('src/styles/today.css').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const [, px] of body.matchAll(/font(?:-size)?:[^;]*?(\d+(?:\.\d+)?)px/g)) {
      if (Number(px) < 11) small.push(`${selector.trim()}: ${px}px`);
    }
  }
  expect(small).toEqual([]);
});
