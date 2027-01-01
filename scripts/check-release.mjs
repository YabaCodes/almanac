// Release gate: version agreement, service-worker precache, script size budget, lazy sync.
// Run after `npm run build` (needs dist/).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const BASE = '/almanac/';
const BUDGET = 153_600; // 150 KB gzip of script loaded by index.html
const problems = [];

const pkg = JSON.parse(readFileSync('package.json', 'utf8')).version;
const src = /APP_VERSION\s*=\s*'([^']+)'/.exec(readFileSync('src/version.ts', 'utf8'))?.[1];
const readme = readFileSync('README.md', 'utf8').split('\n')[0];
if (src !== pkg) problems.push(`src/version.ts says ${src}, package.json says ${pkg}`);
if (readme !== `# ELIO — v${pkg}`) problems.push(`README line 1 is "${readme}", expected "# ELIO — v${pkg}"`);

let sizeLine = '';
if (!existsSync('dist/sw.js') || !existsSync('dist/index.html')) {
  problems.push('dist/ is missing index.html or sw.js: run `npm run build` first');
} else {
  const sw = readFileSync('dist/sw.js', 'utf8');
  // One cache per build: version, then a hash of the build, so a deploy without a version bump
  // still gets a cache of its own instead of overwriting the one the running worker serves.
  const cache = /const CACHE = '([^']+)'/.exec(sw)?.[1] ?? '';
  const prefix = `almanac-v${pkg.replace(/\./g, '-')}-`;
  if (!cache.startsWith(prefix) || !/^[0-9a-f]{8}$/.test(cache.slice(prefix.length))) {
    problems.push(`dist/sw.js CACHE is "${cache}", expected "${prefix}" and 8 hex digits of the build hash`);
  }

  let precache = [];
  try {
    precache = JSON.parse(/const PRECACHE = (\[[\s\S]*?\]);/.exec(sw)?.[1] ?? 'null') ?? [];
  } catch { /* handled below */ }
  if (!precache.length) problems.push('dist/sw.js has no PRECACHE list');
  for (const p of precache) {
    if (!p.startsWith(BASE) || !existsSync(join('dist', p.slice(BASE.length)))) {
      problems.push(`precached path ${p} does not exist in dist/`);
    }
  }
  // The 3D demo files are tens of megabytes: fetched one at a time on first use, never at install.
  if (precache.some((p) => p.startsWith(BASE + 'demos/'))) {
    problems.push('dist/sw.js PRECACHE lists demo files, which would all download at install');
  }
  if (!existsSync('dist/demos/LICENSE.txt')) problems.push('dist/demos/LICENSE.txt is missing: the demo files need their licence beside them');
  if (!precache.some((p) => /\/engine-[^/]*\.js$/.test(p))) {
    problems.push('dist/sw.js PRECACHE has no engine-* chunk, so sync could not start offline');
  }

  // Scripts the first page load pulls in: <script src> and <link rel="modulepreload">.
  const html = readFileSync('dist/index.html', 'utf8');
  const manifest = JSON.parse(readFileSync('dist/manifest.webmanifest', 'utf8'));
  if (manifest.name !== 'ELIO' || manifest.short_name !== 'ELIO' || !html.includes('<title>ELIO</title>')) {
    problems.push('The installed app and page title must agree on ELIO');
  }
  for (const size of [32, 180, 192, 512]) {
    const path = `icons/elio-${size}.png`;
    const linked = size < 192 ? html.includes(BASE + path) : manifest.icons.some(i => i.src === path);
    if (!linked || !precache.includes(BASE + path)) problems.push(`Missing ELIO icon link or offline copy for ${path}`);
  }
  const urls = new Set();
  for (const tag of html.match(/<(script|link)\b[^>]*>/g) ?? []) {
    const isScript = tag.startsWith('<script');
    if (!isScript && !/rel=["']?modulepreload/.test(tag)) continue;
    const url = /(?:src|href)=["']?([^"'\s>]+)/.exec(tag)?.[1];
    if (url) urls.add(url);
  }
  let total = 0;
  for (const url of urls) {
    const rel = url.startsWith(BASE) ? url.slice(BASE.length) : url.replace(/^\.?\//, '');
    const file = join('dist', rel);
    if (!existsSync(file)) { problems.push(`index.html loads ${url}, which is not in dist/`); continue; }
    const buf = readFileSync(file);
    total += gzipSync(buf).length;
    if (buf.toString('utf8').includes('supabase')) problems.push(`${url} loads on first paint but contains "supabase"`);
  }
  if (!urls.size) problems.push('dist/index.html loads no scripts');
  sizeLine = `First-load script: ${total.toLocaleString('en-GB')} bytes gzip of ${BUDGET.toLocaleString('en-GB')} allowed (${(total / 1024).toFixed(1)} KB, ${urls.size} files)`;
  if (total > BUDGET) problems.push(`${sizeLine} — over budget`);
}

if (problems.length) {
  console.error('Release check failed:\n- ' + problems.join('\n- '));
  process.exit(1);
}
console.log(sizeLine);
console.log(`Release check passed (v${pkg}).`);
