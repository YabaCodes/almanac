# Almanac — v0.2.0

A personal offline-first iPhone PWA for habits, days and moments.

Live at https://yabacodes.github.io/almanac/ (deployed from `main` by GitHub Actions).

```
npm ci
npm run dev      # local dev server
npm run check    # type check, unit tests, build, e2e, release check
```

Local e2e without WebKit: `ALMANAC_E2E=chromium npm run check`.

## v0.2.0

- **Day view** for any day (`#/day/2027-01-03`): tick or change habits for today and earlier days, edit that day's line and entries; future days have nothing to tick yet.
- **Month view**: tap the selected month in Year (or "Open month") for a calendar with each day's colour, a moment dot and its first photo.
- **Commitments**: a line starting with `!` (`!call mum fri`, `!send photos to @Sam 3 jan`) becomes a promise with a due day; open ones show on Today with Kept and Move (or swipe right / left); tap one to edit or delete it.
- **Photos on moments**: up to 4 from the camera or library, resized on the phone; a photo's own day is offered ("Use that day"); stored on the device and synced to a private folder in your account.
- **Weekly review** on Sunday (or Monday if missed): the week's tiles, its moments with photos, three short prompts and the week's open commitments to carry forward or release.
- **A week ago / A month ago**: one moment from then, on Today.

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
