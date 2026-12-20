// Writes dist/sw.js from src/pwa/sw-template.js, after `vite build`.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const BASE = '/almanac/';
const version = /APP_VERSION\s*=\s*'([^']+)'/.exec(readFileSync('src/version.ts', 'utf8'))?.[1];
if (!version) throw new Error('APP_VERSION not found in src/version.ts');
const cache = `almanac-v${version.replace(/\./g, '-')}`; // same rule as src/pwa/cacheNames.ts

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const files = walk('dist')
  .map((p) => relative('dist', p).split(sep).join('/'))
  .filter((f) => f !== 'sw.js')
  .sort();
const precache = files.map((f) => BASE + f);

const out = readFileSync('src/pwa/sw-template.js', 'utf8')
  .replace('__CACHE__', cache)
  .replace('__PRECACHE__', JSON.stringify(precache, null, 2));
writeFileSync('dist/sw.js', out);
console.log(`sw.js: ${cache}, ${precache.length} files precached`);
