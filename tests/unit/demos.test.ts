// The exercise demos: which demo an exercise gets, and that everything the
// list names is really in the build.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
// @ts-expect-error plain module
import { DEMOS, demoFor, demoName, plain } from '../../src/unified/demo/demos.js';

const details = JSON.parse(readFileSync('src/unified/demo/details.json', 'utf8'));
const ids: string[] = DEMOS.map((d: [string]) => d[0]);

test('an exercise gets the demo its name points to, however the name is written', () => {
  const pick = (name: string) => demoFor({ name });
  expect(pick('Lat Pulldown')).toBe('lat-pulldown');
  expect(pick('lat pull-down')).toBe('lat-pulldown');
  expect(pick('Pull-Up')).toBe('pull-ups');
  expect(pick('  PULL UPS ')).toBe('pull-ups');
  expect(pick('Face Pull')).toBe('cable-rope-face-pulls');
  expect(pick('45° Back Extension')).toBe('machine-45-degree-back-extension');
  expect(pick('Hanging Knee / Leg Raise')).toBe('hanging-knee-raises');
  expect(pick('Farmer’s Carry')).toBe('dumbbell-farmer-carry');
  // No demo is better than the wrong one.
  expect(pick('Goblet Squat')).toBeNull();
  expect(pick('Trap-Bar Deadlift')).toBeNull();
  expect(pick('Seated Cable Row')).toBeNull();
  expect(pick('')).toBeNull();
  expect(demoFor(null)).toBeNull();
});

test('a demo chosen for an exercise wins over its name, and it can be switched off', () => {
  expect(demoFor({ name: 'Goblet Squat', demo: 'barbell-squat' })).toBe('barbell-squat');
  expect(demoFor({ name: 'Lat Pulldown', demo: 'none' })).toBeNull();
  // A choice this build no longer has falls back to the name.
  expect(demoFor({ name: 'Lat Pulldown', demo: 'gone-from-the-build' })).toBe('lat-pulldown');
  expect(demoFor({ name: 'Goblet Squat', demo: 'gone-from-the-build' })).toBeNull();
  expect(demoName('lat-pulldown')).toBe('Lat Pulldown');
  expect(demoName('nothing')).toBe('');
});

test('no two demos claim the same name', () => {
  const owner = new Map<string, string>();
  for (const [id, name, also] of DEMOS as [string, string, string[]][]) {
    for (const n of [name, ...also]) {
      const key = plain(n);
      expect(key, `"${n}" of ${id}`).not.toBe('');
      expect(owner.get(key) ?? id, `"${n}" is claimed by two demos`).toBe(id);
      owner.set(key, id);
    }
  }
  expect(new Set(ids).size).toBe(ids.length);
});

test('every listed demo has its details and its files in the build, and nothing else is shipped', () => {
  expect(Object.keys(details).sort()).toEqual([...ids].sort());
  for (const id of ids) {
    expect(details[id].shares.length, id).toBe(details[id].muscles.length);
    expect(details[id].shares.length, id).toBeGreaterThan(0);
    for (const sex of ['male', 'female']) expect(existsSync(`public/demos/clips/${id}-${sex}.bin`), `${id} ${sex}`).toBe(true);
  }
  const clips = readdirSync('public/demos/clips').map((f) => f.replace(/-(male|female)\.bin$/, ''));
  expect([...new Set(clips)].sort()).toEqual([...ids].sort());
  for (const sex of ['male', 'female']) expect(existsSync(`public/demos/skins/${sex}.jpg`)).toBe(true);
  expect(readFileSync('public/demos/LICENSE.txt', 'utf8')).toContain('MIT License');
});

test('every clip names a body and equipment that were copied with it', () => {
  for (const file of readdirSync('public/demos/clips')) {
    const bytes = readFileSync('public/demos/clips/' + file);
    const h = JSON.parse(bytes.toString('utf8', 8, bytes.readUInt32LE(4)));
    const gear = [h.prop, h.stationary, ...(h.pieces ?? []).map((p: [string]) => p[0]), ...(h.rigid ?? [])].filter(Boolean);
    for (const pair of [`rigs/${h.rig}`, ...gear.map((g: string) => `equipment/${g}`)]) {
      expect(existsSync(`public/demos/${pair}.json`), `${file} needs ${pair}.json`).toBe(true);
      expect(existsSync(`public/demos/${pair}.bin`), `${file} needs ${pair}.bin`).toBe(true);
    }
  }
});
