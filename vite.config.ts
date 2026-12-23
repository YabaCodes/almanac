/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { execSync } from 'node:child_process';

// Which build this is, shown in Preferences so it is clear which version is running.
function commit(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}

export default defineConfig({
  base: '/almanac/',
  plugins: [preact()],
  define: { __BUILD__: JSON.stringify({ sha: commit().slice(0, 7), at: new Date().toISOString() }) },
  test: {
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setup.ts'],
    // Run dexie-react-hooks through Vite so its `react` import gets the preact/compat alias, as in the app build.
    server: { deps: { inline: ['dexie-react-hooks'] } },
  },
});
