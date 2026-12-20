# Almanac — v0.1.1

A personal offline-first iPhone PWA for habits, days and moments.

Live at https://yabacodes.github.io/almanac/ (deployed from `main` by GitHub Actions).

```
npm ci
npm run dev      # local dev server
npm run check    # type check, unit tests, build, e2e, release check
```

Local e2e without WebKit: `ALMANAC_E2E=chromium npm run check`.

## v0.1.1

- The Settings gear is on Today, Year and Habits.
- A first install is never announced as an update.

## v0.1.0 release notes

- **Today**: tick, hold or count each habit due today; one line about the day; the day ends at 04:00 by default (Settings › Day ends at, on this device).
- **Capture**: one sheet for notes, moments and tagged entries, with a quick-add line (`#moment`, `#tag`, day words like "yesterday").
- **Year**: 365 tiles, one column per month, shaded by how much of the day's habits were done. A past day keeps the goal it was logged against, even if a habit's target changes later.
- **Habits**: daily, chosen weekdays or times per week; archive keeps the past.
- **Works offline**: everything is stored on the device first. The app repairs its own offline copy if another app on this site clears it, and offers "Update ready, tap to refresh" when a new version is out.
- **Backup**: export a file from Settings; restore replaces this device's data (when signed in, anything saved to the account after the backup comes back on the next sync).
- **Account (optional)**: email and password; syncs the iPhone and the Mac through Supabase. Each row keeps its latest edit.
- Not in v0.1: Day view (ticking a habit for an earlier day), photos, places, goals, Atlas and reviews.
