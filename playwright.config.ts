import { defineConfig, devices } from '@playwright/test';

// Local runs use ALMANAC_E2E=chromium (WebKit is not installable in the workspace);
// CI runs the real iPhone WebKit profile.
const local = process.env.ALMANAC_E2E === 'chromium';

const phone = local ? 'mobile' : 'webkit';
const phoneUse = local ? { ...devices['iPhone 13'], browserName: 'chromium' as const } : { ...devices['iPhone 13'] };
const demos = /workspace-demo\.spec\.ts$/;

// Tests tagged @desktop run on desktop Chromium only, in both: they check how the workspace's storage behaves, which does not depend on the browser.
export default defineConfig({
  testDir: 'tests/e2e',
  // One retry in CI: the publish runs this suite first, and a single timing miss in WebKit should not hold it back.
  // A test that only passes on its retry is still reported as flaky.
  retries: process.env.CI ? 1 : 0,
  use: {
    // Original suite checks the supported Classic layout. The five-page spec starts with clean defaults.
    storageState: { cookies: [], origins: [{origin:'http://localhost:4173',localStorage:[{name:'almanac-layout',value:'classic'}]}] },
    baseURL: 'http://localhost:4173',
    timezoneId: 'Asia/Taipei',
    locale: 'en-GB',
  },
  // The 3D demo tests draw their scenes without a graphics chip on a CI machine and take most of a processor
  // while they do. Beside them, other tests ran out of time waiting for a frame. So they are a project of their
  // own that starts once the others have finished. To run them alone: --project=<phone>-demos --no-deps.
  projects: [
    { name: phone, use: phoneUse, grepInvert: /@sw|@desktop/, testIgnore: demos },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, grep: /@sw|@desktop|All five pages save/ },
    { name: phone + '-demos', use: phoneUse, grepInvert: /@sw|@desktop/, testMatch: demos, dependencies: [phone, 'chromium'] },
  ],
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4173/almanac/',
    reuseExistingServer: !process.env.CI,
  },
});
