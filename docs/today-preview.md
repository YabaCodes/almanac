# Almanac 2027 preview

This standalone sample is separate from the deployed app. Build with Node 24 using the locked dependencies.

```sh
npm ci
npm run showcase
```

Open `dist-preview/index.html` in a browser. The phone icon opens the narrow layout on desktop. A new browser profile starts with fictional entries for 14 May 2027. All preview writes use the separate `almanac-five-preview` IndexedDB database. Sync credentials, network access and service-worker registration are disabled. Keep personal backups out of the sample build.

For the full suite and the standalone interaction checks, install WebKit and Chromium through the existing Playwright dependency.

```sh
npx playwright install webkit chromium
npm run check
node scripts/test-showcase.mjs
node scripts/check-pages.mjs
SCALE=2 node scripts/pages.mjs
```

The last command captures nine views for desktop and mobile in `dist-preview/screens/`. The preview includes Today, Habits, Goals, Atlas and 2027. Money uses TWD, trip pins are manual, and sample entries stay on the device. The regular build uses these same pages with live dates and the signed-in account. Classic remains available in Settings. The preview registers its header and pages in `src/showcase/main.tsx`. Keep seeding and the phone simulator out of production.

The regular build includes the route listener, editor timing and day-line error changes. The download test simulates a browser without native file sharing. Test system sharing and two-device offline edits on actual devices before rollout.
