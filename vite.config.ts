/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  base: '/almanac/',
  plugins: [preact()],
  test: {
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setup.ts'],
    // Run dexie-react-hooks through Vite so its `react` import gets the preact/compat alias, as in the app build.
    server: { deps: { inline: ['dexie-react-hooks'] } },
  },
});
