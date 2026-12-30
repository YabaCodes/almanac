# Almanac — v1.0.0

A personal offline-first iPhone PWA for habits, days and moments.

Live at https://yabacodes.github.io/almanac/ (deployed from `main` by GitHub Actions).

```
npm ci
npm run dev      # local dev server
npm run check    # type check, unit tests, build, e2e, release check
```

Local e2e without WebKit: `ALMANAC_E2E=chromium npm run check`.

## Unified workspace

An existing session opens the unified workspace when provisioned. Use `?unified=1` to sign in directly, or `?original=1` to open the earlier app. The earlier app and its database remain independent. The 2027 workspace covers Today, Train, Money, Goals and Life.

Private workspace definitions and account data belong in Supabase. Never commit a plan snapshot, financial amounts, local export, exercise program or production session. Only the public project settings belong in the Pages build. A server-side operation provisions a row for an existing confirmed owner. The client has no insert or delete permission. Writes use an owner-scoped IndexedDB queue, a server revision and a unique change ID. The sync indicator opens Preferences. On a conflicting update, export the pending copy before choosing the saved account version.

A finished year is stored in a document of its own (`almanac_workspace_years`) once it can no longer be reopened, and the account document keeps a marker naming that document. A stored document is written once and never changed. This keeps everyday saves small as years add up. The workspace_years migration can be applied at any time: until the table exists the app keeps every year inside the account document, exactly as before. Stored years are read-only, and each device keeps its own copy of them for offline reading. A backup always holds the whole account.

A logged workout is stored as a row of its own (`almanac_workout_sessions`), named by a fingerprint of its content, and the account document lists those names. So a tick or an expense no longer resends a year of training. A row is never changed: an edited workout is a new row, and rows the account no longer names are cleared by the server after a day. The account document is saved only after the rows it names, and it remains the one record of what the account holds. Each device still keeps the whole account, workouts included, for offline use. The workout_rows migration can be applied at any time: until the table exists the app keeps workouts inside the account document, exactly as before.

The app takes a copy of the whole account about once a week (`almanac_workspace_backups`), on its own, once everything is saved, and before any restore. The newest eight weekly copies are kept. Preferences → Backup → Automatic copies lists them and can put one back; a restore is an ordinary save on top of the account. Until the workspace_backups migration is applied the app takes no copies and says so.

A trip carries its own planner (`src/unified/tripplan.js`): a list for each day, bookings and a packing list, stored inside the trip so they sync, back up and carry into a new year with it. A booking's cost becomes an expense only when it is recorded from the booking.

Exercise demos in 3D come from [TalktoFit 3D Exercises](https://github.com/cihataykas/talktofit-3d-exercises) (MIT; licence in `public/demos/LICENSE.txt`). Only the demos listed in `src/unified/demo/demos.js` are in the build: to add one, add its line there and run `node scripts/demos.mjs <path to a checkout of that repository>`, which copies its files into `public/demos/`. The player (`src/unified/demo/player`, with `three`) loads when a demo is first opened. The demo files are not precached: the service worker keeps each on first use in `almanac-demos-1`, a cache that outlives a new build. An exercise gets the demo its name points to, or the one chosen for it in its sheet (`demo` on the exercise).

The workspace's browser tests (`tests/e2e/workspace-*.spec.ts`) run the built app as an invented account (`tests/e2e/workspace/account.ts`) against a server that lives in the test (`tests/e2e/workspace/server.ts`). Every request to a host other than the test's own is answered there or refused, so they never reach a real account. Keep that account invented: never replace it with a copy of a real one.

## v0.4.0

The five-page layout is the default on mobile and desktop. Settings → Layout can switch this device back to Classic. Both layouts share the same records, account, outbox, local backups and private photos. The offline showcase has its own database and no account.

Apply the extend_plan_types migration before deploying the new UI. It widens the plans check for expenses, destinations and annual intentions. The new app reads existing backups. Use v0.4 or later to restore backups containing the new kinds. Keep the widened check in place on a UI rollback.

## v0.3.1

- + opens a menu: Habit, Commitment, Goal, Trip, Focus pillar or Note.

## v0.3.0

- **A new look**: three themes (Horizon Light, Obsidian Dark, Solarized; pick one in Settings), a tab bar with Today, 2027, +, Atlas and Goals, and a side rail on the Mac.
- **Today**: the day card with its readiness headline, Daily Rhythm, the Consistency Curve (week or month), water in cups, steps typed in, habit trails, streak habits (Held / Slipped), your day's rhythm blocks, savings, one line about today, and a 60-second check-in (mood and energy).
- **2027**: a Focus Map of up to six pillars with milestones, and the year in pixels.
- **Atlas**: trips as a planner, with a kind (Work, Home, Trip), a note, a prep checklist and a twelve-month timeline.
- **Goals**: money (saved / target with quarter marks), progress (%), and monthly or every-two-months obligations.
- **Settings** has the rhythm editor. **Obsidian .md** gives the day as a daily note to copy, share or download. On the Mac, keys 1–4 switch tabs, K opens the add menu and Esc closes it.
- No longer on the screens (the data stays): adding photos (existing ones still show), `!` commitments, the weekly review and "a week ago" cards, and Add place.
- **Update the iPhone first.** Until it runs v0.3, v0.2 shows streak habits as never done (lowering that day's %), can't restore a backup that holds one, and counts a trip's first day as logged.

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
