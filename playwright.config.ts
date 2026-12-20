import { defineConfig, devices } from '@playwright/test';

// Local runs use ALMANAC_E2E=chromium (WebKit is not installable in the workspace);
// CI runs the real iPhone WebKit profile.
const local = process.env.ALMANAC_E2E === 'chromium';

export default defineConfig({
  testDir: 'tests/e2e',
  use: {
    baseURL: 'http://localhost:4173',
    timezoneId: 'Asia/Taipei',
    locale: 'en-GB',
  },
  projects: local
    ? [
        { name: 'mobile', use: { ...devices['iPhone 13'], browserName: 'chromium' }, grepInvert: /@sw/ },
        { name: 'chromium', use: { ...devices['Desktop Chrome'] }, grep: /@sw/ },
      ]
    : [
        { name: 'webkit', use: { ...devices['iPhone 13'] }, grepInvert: /@sw/ },
        { name: 'chromium', use: { ...devices['Desktop Chrome'] }, grep: /@sw/ },
      ],
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4173/almanac/',
    reuseExistingServer: !process.env.CI,
  },
});
