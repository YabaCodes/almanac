// Release gate. For now: version agreement across package.json, src/version.ts and README line 1.
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8')).version;
const src = /APP_VERSION\s*=\s*'([^']+)'/.exec(readFileSync('src/version.ts', 'utf8'))?.[1];
const readme = readFileSync('README.md', 'utf8').split('\n')[0];

const problems = [];
if (src !== pkg) problems.push(`src/version.ts says ${src}, package.json says ${pkg}`);
if (readme !== `# Almanac — v${pkg}`) problems.push(`README line 1 is "${readme}", expected "# Almanac — v${pkg}"`);

if (problems.length) {
  console.error('Release check failed:\n- ' + problems.join('\n- '));
  process.exit(1);
}
console.log(`Release check passed (v${pkg}).`);
