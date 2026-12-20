// Isolated, single-file sample build. Never load .env.production or register a service worker.
import { build } from 'vite';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const result = await build({
  mode: 'showcase',
  envDir: false,
  publicDir: false,
  define: { 'import.meta.env.VITE_SUPABASE_URL': 'undefined', 'import.meta.env.VITE_SUPABASE_KEY': 'undefined' },
  build: {
    write: false,
    cssCodeSplit: false,
    modulePreload: false,
    rolldownOptions: { input: 'src/showcase/main.tsx', output: { codeSplitting: false } },
  },
});
const assets = (Array.isArray(result) ? result[0] : result).output;
const css = assets.find((f) => f.fileName.endsWith('.css')).source;
const chunks = assets.filter((f) => f.type === 'chunk');
if (chunks.length !== 1 || !css) throw Error('Expected one JS and one CSS bundle');
const license =
  (await readFile('src/showcase/OFL.txt', 'utf8')) +
  (await readFile('src/showcase/world-atlas-LICENSE.txt', 'utf8'));
const html = `<!doctype html>
<html lang="en-GB" data-theme="obsidian-dark"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#101216">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src 'none'; frame-src 'self' file:">
<title>Almanac · 2027 preview</title><style>/* ${license} */\n${css}</style></head>
<body><div id="app"><p style="margin:12vh auto; text-align:center; color:#bfb196">Opening Almanac…</p></div><script type="module">${chunks[0].code.replaceAll('</script', '<\\/script')}</script></body></html>`;
await mkdir('dist-preview', { recursive: true });
await writeFile('dist-preview/index.html', html);
