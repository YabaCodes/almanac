// Writes dist/sw.js from src/pwa/sw-template.js, after `vite build`.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const BASE = '/almanac/';
const version = /APP_VERSION\s*=\s*'([^']+)'/.exec(readFileSync('src/version.ts', 'utf8'))?.[1];
if (!version) throw new Error('APP_VERSION not found in src/version.ts');

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const files = walk('dist')
  .map((p) => relative('dist', p).split(sep).join('/'))
  // The 3D demo files are not precached: the worker keeps each the first time it is asked for.
  .filter((f) => f !== 'sw.js' && !f.startsWith('demos/'))
  .sort();
const precache = files.map((f) => BASE + f);

// One cache per build (same rule as cacheNameFor in src/pwa/cacheNames.ts): the hashed asset names in
// the precache list and the bytes of index.html change whenever the build does.
const buildHash = createHash('sha256')
  .update(JSON.stringify(precache))
  .update(readFileSync('dist/index.html'))
  .digest('hex')
  .slice(0, 8);
const cache = `almanac-v${version.replace(/\./g, '-')}-${buildHash}`;

const out = readFileSync('src/pwa/sw-template.js', 'utf8')
  .replace('__CACHE__', cache)
  .replace('__PRECACHE__', JSON.stringify(precache, null, 2));
writeFileSync('dist/sw.js', out);
console.log(`sw.js: ${cache}, ${precache.length} files precached`);
