# Almanac — rebuild around Yaba's mockup (design)

Approved by Yaba on 20 December 2026 (17:16): keep the foundation that is live and accepted, and rebuild the screens to match his "Almanac 2027 — Master Upgrade" mockup (structure and theme; its entries are examples). No photos in new work, AI as a monthly read written by Claude, steps typed in.

The mockup itself is the visual spec. It is not in the repo (it holds personal examples); builders read it at `/home/claude/almanac-mockup/mobile.html` and `desktop.html` (open them in a browser; the CSS variables for the three themes are in the `<style>` block).

## Intent

A calm, beautiful year tracker: open it, see how today is going, tap in a few numbers and ticks, write one line, and see the year, the trips and the goals at a glance. Everything is typed in by Yaba; nothing depends on an outside service. It must be fast and simple to keep using every day of 2027.

## Keep (the foundation)

Offline-first storage (Dexie), the 04:00 day, JSON backup and restore, email + password account with iPhone↔Mac sync of rows, the service worker and update prompt, habits and their schedules, the Year grid data, the Day view (to fix a missed tick), the Month view, the one-line day line, quick capture (`#moment`, `@person`, `#tag`, day words), trips (span of days).

## Remove from the screens (data stays)

Add photo (existing photos still display), dated commitments (the `!` rule and the Commitments section; a line starting with `!` becomes a note), the weekly review card, the "a week ago" card, the Add place button.

## The screens (as in the mockup)

- **Bottom bar** (phone): Today · 2027 · + · Atlas · Goals. **Desktop** (≥1024 px wide): a slim left icon rail (logo, Today, 2027, Atlas, Goals, then + and the Obsidian note) and the same cards in a bento grid; keys 1–4 switch views, K opens capture, Esc closes a sheet.
- **Themes:** Horizon Light (default), Obsidian Dark, Solarized — exact palettes from the mockup; chosen in Settings.
- **Today:** the day card (date, "n/m done", a headline and a sentence about the day, a button for the next thing, % of the year); Daily Rhythm (today's % ring, mood and energy, streak / water / steps); the Consistency Curve (week or month); Water (cups with − and +1 Cup, a glass that fills); Steps (number with +1,000, +2,500, −1k and a ring); Core Habits with 7-day trails and current streaks; the streak habit card (days, best, Held / Slipped); Today's Rhythm (time blocks, ticked when their habits are done, NEXT on the first open one); the savings card with the next trip countdown; One line about today with the last two days' lines and the capture line ("Clear your head…", Sort it →); buttons for the 60-second check-in and the Obsidian note.
- **2027:** the Focus Map (your pillars as circles around "Your 2027 focus"; tap one for its milestones to tick) and the year in pixels with filters (All habits, each habit, Moments, Travel).
- **Atlas:** "Journeys & Homecoming" with the year's trips: a simple drawn timeline of the trips across the year, and a card per trip (kind, length in days, name, dates, a note, "Prep x/y", Open dossier → the prep checklist and note, editable). No map service.
- **Goals:** "2027 Goals & Commitments": money goals (saved vs target with quarter marks, − / + buttons by a set step), progress goals (area, quarter, note, % slider), and recurring obligations (monthly: twelve month chips; every two months: six pairs) to tick.
- **60-second check-in:** mood 1–5 and energy 1–5 for the day.
- **Obsidian note:** today's daily note as Markdown (front matter with mood, energy and each habit; the day line; the day's entries) with Copy, Share and Download .md.
- **Monthly read:** on the 1st of each month Claude reads the past month from the account and writes a short review (a scheduled task, set up at release); no AI key in the app.

## Data

- Additive only. One new synced table `plans` for the things Yaba defines once (rhythm blocks, focus pillars, money goals, progress goals, obligations), each with a `kind`, `title` and a JSON `data`. Habits gain the kind `streak` (held / slipped each day). The check-in is a `review` entry with `extra.period = 'day'`. Trips gain `kind`, `note` and a `prep` checklist in `extra`.
- The backup file includes `plans`; older backups without it still restore.

## Calls made (Yaba can overturn any)

- The headline wording follows simple rules from the share of today done (e.g. "Steady momentum." from 40% to 79%).
- "Readiness" is the share of today's habits done, counting partial counters; mood and energy are shown, not scored.
- Water is counted in cups; litres are not shown.
- Pillar subtitles are typed, not computed.
- The Year grid keeps the Travel chip (trips are central to the Atlas).

## Not now

Photos in new work, place search and maps, Siri, push reminders, in-app AI, the year book, automatic steps from Apple Health.
