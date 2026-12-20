# Almanac: 2027 life app design

Dec 20, 2026 · Yaba Mekdim

> Approved by Yaba on 2026-12-20. Live version, with the architecture and release-plan diagrams: https://claude.ai/artifact/XAzK6AopLd6WQ9RV87Xx9x

## Why and what

Almanac is a personal, iPhone-first app that keeps 2027 on course day to day and leaves a record of the year worth opening on December 31. Its owner and only user is Yaba.

- **One timeline.** Everything logged (a habit tick, a moment, a commitment, a trip, a place) is an entry pinned to one day. The screens are views on that timeline, not separate trackers.
- **The Year is the signature screen.** 365 tiles fill in as the days are lived, and any tile zooms down to its day.
- **December pays it back.** A year book and a printable poster are generated from the year’s own data.

Yaba wants one place for habits, commitments, goals, memories and travels in 2027, as beautiful and interactive as it is functional and lightweight. His existing apps each cover one area (Wealth OS for money, Strength OS for training, PulseHabit for habits, the travel planner for trips), and none holds the year as a whole.

Proposed measures of success: Almanac is still opened daily in December 2027; a full day’s logging takes under a minute; on December 31 the year book has real content for most days. The data model is by day, not by year, so 2028 continues in the same app.

## Goals, non-goals, anti-goals

Almanac succeeds by being fast to feed and good to look at; it fails the moment logging feels like work.

**Goals**

1. Capture anything in under 5 seconds; a habit in one tap.
2. See the whole year at a glance and zoom to any day.
3. Track habits, commitments and goal progress, with progress computed from what was logged.
4. Keep moments (text, photos, place, people) and trips, and show them on a map.
5. Open instantly and work fully offline as a Home Screen app, without ever losing data.
6. Produce a year book and poster in December 2027.

**Non-goals**

- Work tasks and team projects. Those belong in the separate team-lead tool.
- Photo backup. Originals stay in Photos; Almanac keeps compressed copies of the photos chosen for a moment.
- Money and training detail. Wealth OS and Strength OS stay as they are and appear here only as habits Yaba ticks.
- Trip planning (the travel planner keeps that), replacing the calendar, and importing history from PulseHabit or any other app.
- Other users, sharing or social features in 2027. Every row still carries a user id, so a multi-user version stays possible later.

**Anti-goals** (a failure even if everything technically works)

- Logging that takes more than a few seconds. Gram-level food logging in Strength OS was dropped for exactly this reason.
- Numbers the data does not support: typed-in progress percentages, invented zeros, scores with no explanation.
- Guilt mechanics. Streaks are shown, but a missed day is a quiet empty tile, never a red one or a nagging alert.
- A heavy or slow app: splash screens, animation for show, chart libraries.
- Data locked inside one browser on one phone.

## Constraints

The hard limits come from iPhone web apps, a shared GitHub Pages address and Yaba’s evening build time.

- **Platform.** An installable PWA, tested first as an iPhone Home Screen app (WebKit), and usable in desktop browsers on the MacBook.
- **Hosting.** GitHub Pages, repo `YabaCodes/almanac`, served at `yabacodes.github.io/almanac/`. Wealth OS, Strength OS and CareerProof OS live on the same address, so Almanac must keep its storage, caches and service worker strictly to itself (see the reliability contract).
- **iPhone web limits that shape the design:**
  - A Home Screen app keeps its storage apart from Safari, and removing the app from the Home Screen removes its local data. Sync is therefore required for durability, not a nice extra.
  - Links opened from Shortcuts, Mail or Messages open in Safari, not in the installed app. Sign-in must not rely on email magic links, and Siri capture must not rely on opening a URL.
  - No vibration API, so feedback is visual.
  - Push notifications reach Home Screen web apps only when a server sends them.
- **Size and speed.** At most about 150 KB of compressed script on first load, excluding the map, which loads only on the Atlas screen. A warm launch from the Home Screen is usable in under a second.
- **Build time.** Evenings and weekends, with Claude Code doing most of the building.
- **Cost and privacy.** Free tiers only (GitHub Pages, Supabase). No analytics or third-party trackers; personal data goes only to Yaba’s own Supabase project.

## Approaches considered

Almanac is built as a new app that sits beside Yaba’s other apps (approach A); Yaba went ahead with this default on 2026-12-20.

| Approach | What it means | Trade-off | Verdict |
| --- | --- | --- | --- |
| A. Beside the other apps | A new standalone app. It takes over PulseHabit’s job; Strength OS and Wealth OS stay unchanged and show up here as habits Yaba ticks. | Small scope that can start logging on January 1. Costs a little double entry, such as ticking “trained” after logging a workout. | Picked |
| B. One home for everything | Strength, Wealth and CareerProof become sections of one app on one database. | The cleanest end state, but a migration that fills Q1 before a single memory is logged, and it puts Wealth OS’s tested financial rules at risk. | Later, if ever |
| C. Notion or Obsidian as the app | Databases and templates, no code. | Available today, but too slow for 5-second capture on a phone, and neither can deliver the Year canvas or its motion. | Rejected |
| D. A hub that reads the other apps’ data | Almanac reads Strength OS and Wealth OS storage directly. | Unreliable on iPhone, where each Home Screen app keeps its storage apart. Would require adding sync to every other app first. | Rejected |

To keep B possible later, Almanac uses a generic entry model and the same design tokens and component style as Wealth OS.

## Core model

Everything Yaba logs is an entry on a local day; every screen is a query over entries, never a separate store.

**Fields every entry has:** `id` (ULID), `type`, `day` (`YYYY-MM-DD` in the place it was lived), `time` (optional), `tz` (IANA zone), `text`, `tags[]`, `people[]`, `place` (optional: name, lat, lng, country code), `photoIds[]`, `goalIds[]`, `createdAt`, `updatedAt`, `deletedAt` (soft delete), `userId`.

| Entry type | What it is | Extra fields | Example |
| --- | --- | --- | --- |
| `habit_check` | One habit done on one day | `habitId`, `value` (done, a count or minutes) | Train, done |
| `moment` | A memory worth keeping | up to 4 photos, place, people | Dinner with Sam by the river |
| `commitment` | A promise with a person and a due day | `to` (a person or “self”), `dueDay`, `status`: open, kept or released | Send the trip photos to Sam by Sunday |
| `milestone` | A dated achievement that counts toward a goal | `goalId` | First full conversation in German |
| `trip` | A span of days away | `startDay`, `endDay`, `countries[]` | Tokyo, 3 to 8 April |
| `note` | The evening line, or any free text | none | Slow day, good walk |
| `review` | A weekly, monthly or quarterly reflection | `period`, `answers`, gate decisions | Week 2 review |

**Definitions that are not entries:**

- **Habit:** name, icon, colour, kind (done, count or minutes), schedule (daily, chosen weekdays, or N times a week). Schedules are versioned with an `effectiveFrom` day, so changing a schedule never rescores past days.
- **Goal:** sits in a three-level tree taken from Yaba’s goal pages in Notion: theme (the higher-order goal), goal, then the habits and milestones that move it. Each goal has a measure rule: habit days toward a target (“150 German practice days”), share of scheduled days done, or milestones done out of those planned.
- **Person:** a name and an optional colour. **Place:** a cached name, coordinates and country, reused across entries.

**Day tile.** A day’s colour is the share of its scheduled habits done, in five steps (none, up to 25%, 50%, 75%, all). A day with a moment carries a small dot, a trip day takes the travel tint, and a milestone day carries a small diamond. Unscheduled days with no data stay empty, never red.

## Screens

Five tabs sit along the bottom: Today, Year, a centre + button, Atlas and Goals. Reviews open from Today and Goals rather than having a tab of their own.

**Today: the daily cockpit**

- Header: the date in the display serif, with the weekday and “Day 3 of 365” under it, today’s tile beside it (it fills as habits are ticked), and a hairline showing how far through the year it is.
- Habit rings in a row, up to six: tap to complete (the ring fills on a spring), tap again to undo, long-press to enter a count or minutes.
- Commitments due today or overdue: swipe right to mark kept, swipe left to move to another day.
- “One line about today”, which becomes a gentle prompt after 18:00 local time.
- Today’s moments as photo cards, then one resurfaced card: a moment from one week or one month ago.
- On Sundays a Weekly review card sits at the top until the review is done.

**Year: the canvas**

- One column per month and one row per day of the month (1 to 31), so the year reads as a single printed sheet that fits a phone held upright. Month initials in the serif across the top; future days show as faint outlines; today has a ring.
- Filter chips above the grid: All, each habit, Moments, Travel, Milestones. Choosing a habit recolours the grid to that habit alone, so streaks and gaps show as a pattern.
- A stats line under the year title, for example “212 days logged · 48 moments · 6 countries”.
- Tap a month once to select it and show its summary card (share of habits done, moments, days away); tap it again to zoom into the Month view: a calendar with photo thumbnails and small habit rings per day. Tap a day to open the Day view: everything logged that day in time order, editable. Zooming uses a shared-element transition from tile to day.

**Atlas: where the year happened**

- A muted map with a pin for every place, trips drawn as arcs, and a country and city count. Tap a pin for its moments; tap a trip for its days. Loaded only when opened.

**Goals: themes, goals and their evidence**

- Themes as sections; each goal as a card with its computed progress, a small weekly-activity strip, the next milestone and this quarter’s gate decision. A goal with no data yet says so instead of showing 0%.
- At the end of each quarter, a gate review asks for one decision per goal: continue, adjust or stop, with an optional line of why.

**Review and the year book**

- Weekly (Sunday, about 5 minutes): the week’s seven tiles, auto-picked highlights (moments with photos), three prompts (what went well, what I learned, one thing for next week), and open commitments to carry forward or release.
- Monthly: an automatic month card (tiles, best photos, counts) with one optional reflection line.
- December: the year book, a scrolling story with one spread per month, the Atlas summary and goal results, plus a poster of the 365 tiles exported as a print-ready PNG or PDF.

## Capture

One + button opens a sheet with a single text line, a camera button and a location button; anything typed is saved even if nothing in it is recognised.

**Quick-add rules**

| Typed | Becomes | Example |
| --- | --- | --- |
| Plain text | A note on today | `slow day, good walk` |
| Text with a photo attached | A moment | photo + `sunset from the bike path` |
| `#moment`, `#note` or `#milestone` | That entry type | `#moment first snow` |
| `#word` (other) | A tag | `#family` |
| `!` at the start | A commitment, due day parsed from the end | `!send trip photos to @Sam sun` |
| `@Name` | A person | `lunch with @Sam` |
| `today`, `yesterday`, `tomorrow`, a weekday, `3 jan` | The entry’s day, or a commitment’s due day | `#moment hike with @Sam yesterday` |

The sheet shows a live preview of how the line will be filed (type, day, people) before saving. Places come from the location button: “Here” (the phone’s location, with permission) or a search.

**Habits** are ticked from Today in one tap, or from the Day view for any past day.

**Photos** come from the camera or library. Each is resized on the phone to 1600 px on the long edge plus a 320 px thumbnail, at most 4 per moment. If the photo carries a capture date, the sheet offers that day.

**Siri and Shortcuts (Q2).** A “Log moment” Shortcut takes dictated text and sends it to a Supabase function with Yaba’s personal capture token; it appears in the app at the next sync, without the app ever opening. A “Tick habit” Shortcut works the same way.

**Evening reminder (Q2).** One optional push notification at a time Yaba sets (default 21:00): “How was today?”. It is sent by Supabase only on days with nothing logged after 18:00.

## Look and feel

Almanac looks like a sibling of Wealth OS with a character of its own: Wealth OS’s cards, radius, spacing and system font, plus warm paper, ink-blue tiles and a serif for dates.

- **Structure from Wealth OS.** White cards with a 20 px radius and a soft shadow (`0 6px 22px rgba(15,23,42,0.055)`), the system sans for all interface text, light and dark themes that follow the phone’s setting.
- **Feel from PulseHabit.** Direct manipulation: rings that fill under the thumb, swipes on cards, zooms that keep their place.
- **Type.** Interface text in the system sans at 15 / 13 / 11 px. Dates, month names, day counts and large numbers in `ui-serif`, which is New York on Apple devices and costs no download (Georgia elsewhere). Numbers use tabular figures.
- **Icons.** One line-icon set at a 1.75 px stroke, imported icon by icon.

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `bg` | #F5F3EE | #0E1014 | Page background (warm paper) |
| `panel` | #FFFFFF | #171A21 | Cards and sheets |
| `text` | #17191E | #ECEDEF | Primary text |
| `muted` | #6B6F76 | #9AA0A9 | Secondary text, labels |
| `line` | #E6E2DA | #272B34 | Dividers, ring tracks |
| `tile-0` | #E8E4DC | #1D2129 | Empty day |
| `ink-1` to `ink-4` | #CBD5EA, #94A9D6, #5876B8, #23408C | #24324F, #31508F, #4C75CB, #93B2F6 | Day tiles from a quarter to all habits done; primary accent is `ink-4` |
| `travel` | #D27C45 | #E39360 | Trip days, trip arcs |
| `milestone` | #D9A23A | #E8B455 | Milestone markers |
| `good` | #0F766E | #4FD1A5 | Kept commitments (same as Wealth OS) |

**Motion rules**

- Springs, not fixed curves, for anything the thumb moves: rings, swipes, sheets.
- When the last scheduled habit of the day is ticked, that day’s tile fills with a short ink-bleed (about 400 ms). This is the one celebratory moment; there are no confetti or badges.
- Year to Month to Day uses a shared-element zoom (View Transitions where supported, otherwise a FLIP animation).
- Nothing moves while idle. With Reduce Motion on, every transition becomes a short cross-fade.

## Stack, data and sync

The phone’s own database is the source of truth and works alone; Supabase sits behind it so the Mac, Siri, backups and Claude can reach the same year.

*Diagram: The phone works alone; Supabase lets everything else reach the year (architecture · phone, Supabase and everything that reaches the year)*

Every arrow into Supabase is optional for daily use: with no network the phone keeps logging, and the outbox catches up later.

**Stack.** Vite, TypeScript and Preact (the React API from PulseHabit at a tenth of the size), Dexie over IndexedDB, plain CSS with the tokens above, Web Animations and View Transitions for motion, MapLibre for the Atlas (lazy-loaded), supabase-js for sync, Vitest and Playwright for tests, GitHub Pages for hosting.

**On the device**

- Every screen reads only local data, so the app is instant and fully usable offline.
- Each write is saved locally first, then queued in an outbox. The UI never waits for the network.

**Sync with Supabase**

- Postgres tables mirror the local ones (entries, habits, habit schedules, goals, people, places, photos), each row with `user_id`, guarded by row-level security (`user_id = auth.uid()`).
- Push: the outbox drains whenever the app is online and in front. Pull: rows changed since the last cursor (`updated_at`, then `id`). Conflicts: the later `updatedAt` wins per row; deletes travel as tombstones. With one user on two devices, conflicts are rare.
- Photos go to a private Storage bucket under `{userId}/{entryId}/`. The phone keeps every thumbnail and recent full-size images; older full-size images load on demand.
- Sign-in is email and password, typed into the app, never a magic link, so the session lands in the installed app rather than in Safari. Supabase "Confirm email" is off, so no email is sent at all, and the iPhone's password manager can fill the password. "Allow new users to sign up" is turned off right after Yaba's first sign-in. The session persists; each device signs in once.
- A `capture` Edge Function accepts entries from Siri Shortcuts using a long personal token, kept as a Supabase secret and revocable from Settings.

**Claude’s access.** Through the Supabase connector, Claude can read the tables when Yaba asks: monthly reviews, quarterly gate prep, questions such as “how consistent was I in Q1?”. Claude reads only; all writes come from the app or the capture function.

**Backups and the archive**

- Settings offers a full JSON backup and an atomic restore (all or nothing), like Wealth OS.
- A monthly export produces Obsidian-ready Markdown as a zip: one note per day at `2027/01/2027-01-03.md`, with frontmatter (habits done, tags, people, places) and that day’s photos beside it. Saved into the Obsidian vault, this is the copy of 2027 that outlives any app.

## Reliability contract

These rules hold in every release; a feature that breaks one is not done, however right the screen looks.

1. **No write is ever lost.** An entry is saved locally before the UI confirms it, and stays in the outbox until the server acknowledges it.
2. **Offline always works.** Opening the app, logging, and browsing the year never need the network.
3. **Numbers come from data.** Progress, streaks and counts are computed from entries. With no data, the screen says so; it never shows an invented 0% or a typed-in figure.
4. **A day stays where it was lived.** Each entry keeps the local day and timezone it was logged in; travelling never moves an entry to another day.
5. **The past is not rescored.** Changing a habit’s schedule applies from its `effectiveFrom` day onward.
6. **Deletes are soft for 30 days**, with undo. Permanent deletion happens only from Settings, after a confirmation.
7. **Restore is atomic.** A failed or invalid restore leaves the device’s data exactly as it was.
8. **Almanac stays in its lane on the shared address.** IndexedDB name `almanac`; cache names start with `almanac-`; the service worker is scoped to `/almanac/`; cache clean-up deletes only `almanac-` caches. It never touches another app’s caches or storage.
9. **Photos go nowhere but Yaba’s bucket.** No third-party image services, analytics or trackers.

**Release checklist**

- [ ] `npm run check` passes: types, unit tests, Playwright at an iPhone viewport.
- [ ] `APP_VERSION`, the service-worker cache name and the README release line agree.
- [ ] Every precached file exists.
- [ ] Any data-model change ships with a Dexie version bump, an upgrade function and a test, reviewed separately from interface changes.
- [ ] The update flow works: the new service worker waits, the app shows “Update ready, tap to refresh”, and a tap activates it and reloads. The version is visible in Settings.
- [ ] Anything touching capture, sync or storage has been checked on the physical iPhone as a Home Screen app.

## Tools and who does what

One builder owns the code; every other tool has one clear job, and a few are deliberately left out.

| Tool | Job in this project | Kept out of |
| --- | --- | --- |
| Claude Code (Claude Max) | Builds and releases: owns the repo, writes code and tests | Nothing; it is the only agent that commits |
| Claude (chat) | This design and the mockups; monthly and quarterly reviews from the data through the Supabase connector | Writing to the database |
| Antigravity with Gemini | A QA pass before each release: its agent clicks through the app in a browser and reports what breaks | Committing to the same branch as Claude Code |
| Gemini image model | App icon, splash screen and a small illustration set for empty states | Interface layout |
| Supabase | Sync, photo storage, the Siri capture function, the evening push | Being required to open or log |
| GitHub Pages | Hosting, as for the other apps |  |
| iOS Shortcuts | Siri capture and habit ticks without opening the app |  |
| Obsidian | The permanent archive, from the monthly Markdown export | Daily logging |
| Notion | Writing and revisiting goals each December and at each quarter’s gate, on the existing goal pages | Daily logging |
| ChatGPT Plus | Not used for this project |  |

## Release plan for 2027

Logging must work from January 1, because lived days cannot be filled in later; every other screen is a view on data that already exists, so it can arrive during the year.

*Diagram: Logging starts on January 1; the views catch up through the year (release plan · 5 phases, 4 gates)*

The gate criteria after v0.1 are proposals, confirmed or changed at each gate. Before v0.1 starts, Yaba’s go-ahead is needed to create the Supabase project and the `YabaCodes/almanac` repo.

## Calls made, and what is left open

The calls below were made by Claude so building can start; each is cheap to change before v0.1 and dearer after.

**Calls made (Yaba can overturn any)**

- The name: Almanac.
- A commitment is a promise with a person (or “self”) and a due day, kept apart from habits and goals.
- The quick-add rules in Capture.
- Preact instead of React, for the size budget. PulseHabit components port over through `preact/compat`.
- Supabase for sync, with email and password sign-in.
- A day rolls over at 04:00 local time (a setting), so an entry at 1 a.m. belongs to the evening before.
- Day tile colour is the share of scheduled habits done; no red days and no streak-break alerts.
- Up to 4 photos per moment, stored at 1600 px.
- Four tabs and a centre + button; reviews live inside Today and Goals.
- Goals are entered in Almanac’s own goal editor; Notion stays the place for thinking them through.

**Left to the builder**

- Dexie schema and indexes, the sync cursor, retry and back-off.
- A free vector map style and a geocoder for place search, with attribution and no paid key.
- How rings, swipes and zooms are implemented, within the motion rules.
- How count and minutes habits, and N-times-a-week habits, score a day, within rule 3 of the reliability contract.
- Poster export method and sizes (at least A3 and A2).
- Test and CI set-up, following the Wealth OS pattern.

**Decided by Yaba**

- A fresh start: no history comes over from PulseHabit, and Almanac starts empty on 1 January 2027 (decided 2026-12-20).
