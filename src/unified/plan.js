// The plan a person lives by: their habits, the daily rhythm, the pillars and
// the goals. It started as fixed lists in the code and a definition loaded
// once into the account. Here it becomes something the account owns and can
// change: `planOf` reads it, and the first change writes it into the saved
// state as `plan`. Until then the built-in plan below is used, which
// reproduces exactly what the fixed lists did.
import { dayname } from "./domain.js";

// The six painted scenes a pillar can wear.
export const SCENES = [
  ["faith", "Chapel"],
  ["wealth", "Coins"],
  ["health", "Runner"],
  ["career", "Desk"],
  ["family", "Home"],
  ["travel", "Journey"],
];
// Where a pillar's main button leads.
export const LINKS = [
  ["goals", "Its goals"],
  ["reading", "Daily reading"],
  ["money", "Savings & forecast"],
  ["train", "Training progress"],
  ["atlas", "Atlas"],
];
// How a goal is measured. The last three read what the app already records.
export const MEASURES = [
  ["progress", "Actions and logged time"],
  ["count", "A number to reach"],
  ["aspiration", "Ongoing, not measured"],
  ["reading", "Days read"],
  ["training", "Workouts logged"],
  ["countries", "Countries visited"],
];
export const PILLARS_MIN = 3,
  PILLARS_MAX = 8;

// A goal that names a number, such as "Read six books", can be counted
// toward it. This reads the number and what is being counted from the
// title: { target: 6, unit: "books" }, or null when the title names none.
const WORDS = [
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
];
export function numberIn(title) {
  // Word by word, so "150,000", "Q2" and a year are not taken for a count.
  const words = String(title || "")
      .split(/\s+/)
      .map((w) => w.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, "")),
    at = words.findIndex(
      (w) => /^\d{1,3}$/.test(w) || WORDS.includes(w.toLowerCase()),
    );
  if (at < 0) return null;
  const w = words[at],
    target = /\d/.test(w) ? Number(w) : WORDS.indexOf(w.toLowerCase()) + 2;
  const unit = words
    .slice(at + 1)
    .filter((v) => /^[\p{L}'-]+$/u.test(v))
    .pop();
  // A number with nothing after it ("Phase 2") is a label, not a count.
  if (target < 2 || !unit) return null;
  return { target, unit: unit.toLowerCase().slice(0, 24) };
}

const HABITS = [
  ["am", "Morning prayer", { essential: true }],
  ["read", "Read the Bible", { essential: true }],
  ["work", "Workout", { essential: true, days: [0, 2, 3, 4, 5, 6] }],
  ["pm", "Evening prayer", { essential: true }],
  ["sleep", "Asleep before 10", { essential: true }],
  ["breakfast", "Cook breakfast", { days: [1, 2, 3, 4, 5] }],
  ["sugar", "No added sugar", { target: 5, floor: 4 }],
  ["meal", "Sunday meal prep", { days: [0] }],
  ["german", "German", { kind: "minutes", target: 210, session: 30 }],
  ["study", "Career study", { kind: "minutes", target: 180 }],
  ["build", "Build the app", { kind: "minutes", target: 180 }],
];
// The rhythm's blocks were tied to habits by their titles.
const BLOCK_HABIT = {
  "Morning prayer": "am",
  "Morning movement": "work",
  "Cook breakfast": "breakfast",
  "Bible reading": "read",
  "Wind down": "pm",
  "Lights out": "sleep",
  German: "german",
  "Build the app": "build",
  "Career study": "study",
};
const SHORTS = ["Faith", "Finance", "Health", "Career", "Family", "Travel"],
  PILLAR_LINK = ["reading", "money", "train", "goals", "goals", "atlas"],
  PILLAR_CTA = [
    "Daily reading",
    "Savings & forecast",
    "Training progress",
    "Career goals",
    "Family plans",
    "Open Atlas",
  ],
  // Which goals sat under which pillar, and which habit fed which goal, by
  // their position in the original lists.
  PILLAR_GOALS = [[0], [], [1], [2, 3, 4, 5, 6], [8, 9], [7]],
  GOAL_HABIT = [null, null, "german", "study", "study", "build"],
  GOAL_KIND = { 0: "reading", 1: "training", 4: "aspiration", 7: "countries" };

const of = (bundle, kind) => bundle.plans.filter((p) => p.kind === kind);
export function builtIn(bundle) {
  const pillars = of(bundle, "pillar").map((p, i) => ({
    id: p.id,
    title: p.title,
    short: SHORTS[i] ?? p.title,
    subtitle: p.data?.subtitle || "",
    art: SCENES[i % SCENES.length][0],
    link: PILLAR_LINK[i] ?? "goals",
    cta: PILLAR_CTA[i],
    milestones: (p.data?.milestones || []).map((m) => ({ ...m })),
  }));
  return {
    v: 1,
    habits: HABITS.map(([id, title, more]) => ({
      id,
      title,
      kind: "check",
      ...more,
    })),
    rhythm: of(bundle, "rhythm")
      .slice()
      .sort((a, b) => a.data.time.localeCompare(b.data.time))
      .map((p) => {
        const habit = BLOCK_HABIT[p.title] || null;
        return {
          id: p.id,
          title: p.title,
          time: p.data.time,
          note: p.data.note || "",
          days: p.data.days || null,
          habit,
          // Only one block ever showed its note in the day's list.
          quiet: !habit && p.title !== "Work & commute",
        };
      }),
    pillars,
    goals: of(bundle, "progress").map((g, j) => ({
      id: g.id,
      // Progress and highlights were saved under the goal's position, so an
      // original goal keeps that as its key. A goal added later uses its id.
      key: j,
      title: g.title,
      area: g.data?.area || "",
      quarter: g.data?.quarter || "",
      note: g.data?.note || "",
      pillar: pillars[PILLAR_GOALS.findIndex((l) => l.includes(j))]?.id ?? null,
      habit: GOAL_HABIT[j] ?? null,
      // A goal whose title names a number is counted toward it.
      ...(GOAL_KIND[j]
        ? { kind: GOAL_KIND[j] }
        : numberIn(g.title)
          ? { kind: "count", ...numberIn(g.title) }
          : { kind: "progress" }),
    })),
  };
}

const text = (v) => typeof v === "string";
export function validPlan(p) {
  return (
    !!p &&
    Array.isArray(p.habits) &&
    Array.isArray(p.rhythm) &&
    Array.isArray(p.pillars) &&
    Array.isArray(p.goals) &&
    p.pillars.length >= 1 &&
    p.habits.every((h) => h && text(h.id) && text(h.title)) &&
    p.rhythm.every((b) => b && text(b.id) && text(b.title) && text(b.time)) &&
    p.pillars.every(
      (x) => x && text(x.id) && text(x.title) && Array.isArray(x.milestones),
    ) &&
    p.goals.every((g) => g && text(g.id) && text(g.title) && g.key != null)
  );
}
const cache = new WeakMap();
// The plan in force: the saved one once anything has been changed, else the
// built-in one for this account's definition.
export function planOf(s, bundle) {
  if (validPlan(s?.plan)) return s.plan;
  if (!cache.has(bundle)) cache.set(bundle, builtIn(bundle));
  return cache.get(bundle);
}
// For a change: the saved plan, written in full the first time.
export function ownPlan(x, bundle) {
  if (!validPlan(x.plan)) x.plan = structuredClone(builtIn(bundle));
  return x.plan;
}

// ---- Habits over time ----

// Whether a habit counts toward the day, and on which weekdays, can change.
// Each change keeps what applied before it, so an earlier day is still
// judged by the rules of that day.
export function settingsOn(h, d) {
  return (h.was || []).find((w) => d < w.until) || h;
}
// A habit exists from the day it was added until the day it was retired,
// less any stretch it spent retired before being brought back.
export const living = (h, d) =>
  (!h.from || d >= h.from) &&
  (!h.until || d < h.until) &&
  !(h.gaps || []).some(([a, b]) => d >= a && d < b);
export function applies(h, d) {
  if (!h || !living(h, d)) return false;
  const days = settingsOn(h, d).days;
  return !days || days.includes(dayname(d));
}
export const essentialOn = (h, d) =>
  applies(h, d) && !!settingsOn(h, d).essential;
export const essentialsOn = (plan, d) =>
  plan.habits.filter((h) => essentialOn(h, d)).map((h) => h.id);
export const minutes = (h) => h?.kind === "minutes";
// Habits that existed on any of the given days, for a week or a review.
export const habitsIn = (plan, days) =>
  plan.habits.filter((h) => days.some((d) => living(h, d)));

// The rhythm for one day, in time order. A block keeps its place when its
// habit is retired or does not apply that day; it just stops being tickable.
// A busy day drops the timed study blocks.
// A day off that falls on a weekday (a public holiday, or one the person
// added) follows Saturday's blocks, so work is not on the list. Habits keep
// their own days, so a weekday block whose habit is still due that day, and
// has no Saturday block of its own, keeps its place and can be ticked.
export const dayOffShape = (d, off) =>
  off && dayname(d) >= 1 && dayname(d) <= 5 ? 6 : dayname(d);
export function routineOn(plan, d, busy, off) {
  const by = new Map(plan.habits.map((h) => [h.id, h])),
    shape = dayOffShape(d, off),
    blocks = plan.rhythm.filter((b) => !b.days || b.days.includes(shape));
  if (shape !== dayname(d)) {
    const held = new Set(blocks.map((b) => b.habit).filter(Boolean));
    for (const b of plan.rhythm)
      if (
        b.habit &&
        !held.has(b.habit) &&
        b.days?.includes(dayname(d)) &&
        applies(by.get(b.habit), d)
      ) {
        blocks.push(b);
        held.add(b.habit);
      }
  }
  return blocks
    .filter((b) => !busy || !minutes(by.get(b.habit)))
    .slice()
    .sort((a, b) => a.time.localeCompare(b.time))
    .map((b) => ({
      id: b.id,
      title: b.title,
      k: applies(by.get(b.habit), d) ? b.habit : undefined,
      time: b.time,
      detail: b.note,
      quiet: !!b.quiet,
    }));
}

// ---- Changes ----

const tidy = (v, max, what) => {
  const t = String(v ?? "").trim();
  if (!t) throw Error("Give " + what + " a name.");
  if (t.length > max)
    throw Error("Keep the name to " + max + " characters or fewer.");
  return t;
};
const fresh = (prefix) => prefix + crypto.randomUUID().slice(0, 8);
const sameDays = (a, b) => (a || []).join() === (b || []).join();
// Seven days is the same as no restriction.
export function weekdays(list) {
  const days = [...new Set((list || []).map(Number))]
    .filter((n) => n >= 0 && n <= 6)
    .sort((a, b) => a - b);
  if (!days.length) throw Error("Choose at least one day.");
  return days.length === 7 ? null : days;
}
function habitFields(plan, f, self) {
  const title = tidy(f.title, 40, "the habit");
  if (
    plan.habits.some(
      (h) =>
        h !== self && !h.until && h.title.toLowerCase() === title.toLowerCase(),
    )
  )
    throw Error("You already have a habit with that name.");
  const kind = f.kind === "minutes" ? "minutes" : "check",
    days = weekdays(f.days ?? [0, 1, 2, 3, 4, 5, 6]),
    target = f.target === "" || f.target == null ? null : Number(f.target);
  if (kind === "minutes") {
    if (!Number.isInteger(target) || target < 1 || target > 10080)
      throw Error("Set the minutes you aim for each week.");
  } else if (
    target != null &&
    (!Number.isInteger(target) || target < 1 || target > 7)
  )
    throw Error("A weekly target is between 1 and 7 days.");
  const out = { title, kind, days };
  if (target != null) out.target = target;
  if (kind === "check" && f.essential) out.essential = true;
  return out;
}
export function addHabit(plan, f, today) {
  const h = { id: fresh("h_"), ...habitFields(plan, f), from: today };
  plan.habits.push(h);
  return h;
}
export function changeHabit(plan, hid, f, today) {
  const h = plan.habits.find((v) => v.id === hid);
  if (!h) throw Error("That habit is no longer in your plan.");
  // The kind is fixed once there may be history recorded in it.
  const next = habitFields(plan, { ...f, kind: h.kind }, h),
    dated = !!next.essential !== !!h.essential || !sameDays(next.days, h.days);
  if (dated && (!h.from || h.from < today)) {
    const was = (h.was ??= []);
    // Several changes on one day keep the rules that held before that day.
    if (!was.length || was.at(-1).until < today)
      was.push({
        until: today,
        essential: !!h.essential,
        days: h.days || null,
      });
  }
  h.title = next.title;
  h.days = next.days;
  if (next.essential) h.essential = true;
  else delete h.essential;
  if (next.target != null) {
    // The lower bound only made sense beside the target it was set with.
    if (next.target !== h.target) delete h.floor;
    h.target = next.target;
  } else {
    delete h.target;
    delete h.floor;
  }
  return h;
}
const recorded = (x, hid) =>
  Object.values(x.checks || {}).some(
    (day) => day && typeof day === "object" && day[hid],
  ) ||
  (hid === "work" && (x.sessions || []).length > 0);
// A habit with history is retired: it leaves today and the days after, and
// its past stays. One that was never used is simply removed.
export function retireHabit(x, plan, hid, today) {
  const h = plan.habits.find((v) => v.id === hid);
  if (!h || h.until) return "none";
  // The original habits carry behaviour of their own (the workout, the
  // reading plan), so they are always kept where they can be restored.
  if (recorded(x, hid) || !h.from) {
    h.until = today;
    if (x.timer?.k === hid) delete x.timer;
    return "retired";
  }
  plan.habits = plan.habits.filter((v) => v !== h);
  for (const b of plan.rhythm) if (b.habit === hid) b.habit = null;
  for (const g of plan.goals) if (g.habit === hid) g.habit = null;
  return "removed";
}
export function restoreHabit(plan, hid, today) {
  const h = plan.habits.find((v) => v.id === hid);
  if (!h?.until) return;
  if (h.until < today) (h.gaps ??= []).push([h.until, today]);
  delete h.until;
}

const clock = (t) => {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(t || ""))
    throw Error("Set a time for this block.");
  return t;
};
export function saveBlock(plan, f) {
  const old = plan.rhythm.find((b) => b.id === f.id),
    note = String(f.note ?? "").trim(),
    habit =
      f.habit && plan.habits.some((h) => h.id === f.habit && !h.until)
        ? f.habit
        : null,
    next = {
      id: old?.id || fresh("b_"),
      title: tidy(f.title, 40, "the block"),
      time: clock(f.time),
      note,
      days: weekdays(f.days ?? [0, 1, 2, 3, 4, 5, 6]),
      habit,
    };
  // A note that was hidden stays hidden until it is rewritten.
  if (old?.quiet && old.note === note && !habit) next.quiet = true;
  if (old) plan.rhythm[plan.rhythm.indexOf(old)] = next;
  else plan.rhythm.push(next);
  plan.rhythm.sort((a, b) => a.time.localeCompare(b.time));
  return next;
}
export function removeBlock(plan, bid) {
  plan.rhythm = plan.rhythm.filter((b) => b.id !== bid);
}

export function savePillar(x, plan, f) {
  const old = plan.pillars.find((p) => p.id === f.id);
  if (!old && plan.pillars.length >= PILLARS_MAX)
    throw Error("The focus map holds up to " + PILLARS_MAX + " pillars.");
  const title = tidy(f.title, 48, "the pillar"),
    short = tidy(f.short || title.split(/\s+/)[0], 12, "the short label"),
    milestones = (f.milestones || [])
      .map((m) => ({
        id: m.id || fresh("ms_"),
        title: String(m.title ?? "").trim(),
        done: !!m.done,
      }))
      .filter((m) => m.title);
  if (milestones.some((m) => m.title.length > 80))
    throw Error("Keep each milestone to 80 characters or fewer.");
  const next = {
    id: old?.id || fresh("p_"),
    title,
    short,
    subtitle: String(f.subtitle ?? "").trim(),
    art: SCENES.some(([k]) => k === f.art) ? f.art : SCENES[0][0],
    link: LINKS.some(([k]) => k === f.link) ? f.link : "goals",
    milestones,
  };
  // The button's own wording goes with the label it was written for.
  if (old?.cta && old.short === short && old.link === next.link)
    next.cta = old.cta;
  if (old) {
    for (const m of old.milestones)
      if (!milestones.some((n) => n.id === m.id)) delete x.milestones?.[m.id];
    plan.pillars[plan.pillars.indexOf(old)] = next;
  } else plan.pillars.push(next);
  return next;
}
export function removePillar(x, plan, pid) {
  const p = plan.pillars.find((v) => v.id === pid);
  if (!p) return;
  if (plan.pillars.length <= PILLARS_MIN)
    throw Error("Keep at least " + PILLARS_MIN + " pillars on the map.");
  for (const m of p.milestones) delete x.milestones?.[m.id];
  for (const g of plan.goals) if (g.pillar === pid) g.pillar = null;
  plan.pillars = plan.pillars.filter((v) => v !== p);
}

export function saveGoal(plan, f) {
  const old = plan.goals.find((g) => String(g.key) === String(f.key)),
    gid = old?.id || fresh("goal_"),
    habit =
      f.habit && plan.habits.some((h) => h.id === f.habit && minutes(h))
        ? f.habit
        : null,
    next = {
      id: gid,
      key: old ? old.key : gid,
      title: tidy(f.title, 60, "the goal"),
      area: String(f.area ?? "")
        .trim()
        .slice(0, 24),
      quarter: String(f.quarter ?? "")
        .trim()
        .slice(0, 16),
      note: String(f.note ?? "").trim(),
      pillar: plan.pillars.some((p) => p.id === f.pillar) ? f.pillar : null,
      habit,
      kind: MEASURES.some(([k]) => k === f.kind) ? f.kind : "progress",
    };
  // Only an emblem chosen by hand is kept; otherwise it follows the title.
  if (GOAL_ICONS.some(([k]) => k === f.icon)) next.icon = f.icon;
  else delete next.icon;
  // The countries goal reads its number from its name unless one is given.
  if (next.kind === "countries") {
    if (f.target === "" || f.target == null) delete next.target;
    else {
      const n = Number(f.target);
      if (!Number.isInteger(n) || n < 1 || n > 250)
        throw Error("Enter how many countries, from 1 to 250.");
      next.target = n;
    }
    delete next.unit;
  }
  if (next.kind === "count") {
    const n = Number(f.target);
    if (!Number.isInteger(n) || n < 1 || n > 9999)
      throw Error("Enter the number to reach, from 1 to 9999.");
    next.target = n;
    next.unit = String(f.unit ?? "")
      .trim()
      .slice(0, 24);
  }
  if (old) plan.goals[plan.goals.indexOf(old)] = next;
  else plan.goals.push(next);
  return next;
}
// Removing a goal keeps its next actions as ordinary tasks.
export function removeGoal(x, plan, key) {
  const g = plan.goals.find((v) => String(v.key) === String(key));
  if (!g) return;
  plan.goals = plan.goals.filter((v) => v !== g);
  x.focus = (x.focus || []).filter((k) => String(k) !== String(key));
  if (x.goals) delete x.goals[key];
  if (x.tally) delete x.tally[key];
  for (const t of x.tasks || []) if (t.goal === g.id) delete t.goal;
}

// How many countries the countries goal is after: the number given to it,
// or the one its name states ("Visit four countries"), or three.
export const placesTarget = (goal) =>
  (goal?.kind === "countries" &&
  Number.isInteger(goal.target) &&
  goal.target > 0
    ? goal.target
    : numberIn(goal?.title)?.target) || 3;

// ---- A goal's emblem ----

// The emblems a goal can carry, by the name the plan stores.
export const GOAL_ICONS = [
  ["scripture", "Scripture"],
  ["books", "Books"],
  ["strength", "Strength"],
  ["run", "Running"],
  ["language", "Language"],
  ["certificate", "Certificate"],
  ["summit", "Summit"],
  ["rocket", "Launch"],
  ["globe", "World"],
  ["family", "Family"],
  ["shop", "Shop"],
  ["savings", "Savings"],
  ["sprout", "Growth"],
  ["target", "Target"],
];
// What a goal's own words suggest, first match first.
const SUGGEST = [
  ["scripture", /bible|scripture|pray|devotion|faith|church|psalm/],
  ["books", /book|novel|\bread/],
  [
    "strength",
    /strong|strength|\bcore\b|\blift|muscle|\bgym|lean|deadlift|squat|press\b/,
  ],
  ["run", /\brun|marathon|\brace|\bkm\b|\bwalk|steps\b|cycle|swim/],
  [
    "language",
    /german|spanish|french|chinese|mandarin|japanese|english|amharic|language|\bspeak|conversation/,
  ],
  ["certificate", /certif|course|degree|exam|diploma|\bstudy|licen[cs]e/],
  ["summit", /\blead|promot|career|manager|senior|mentor/],
  [
    "rocket",
    /launch|\bapp\b|\bship\b|publish|product|startup|release|\btool\b/,
  ],
  ["globe", /countr|travel|\bvisit|\btrip|abroad|world/],
  [
    "family",
    /parent|family|mother|father|\bmom\b|\bdad\b|kids|children|wife|husband|\bhost\b|wedding|friend/,
  ],
  ["shop", /shop|store|business|stall|caf[eé]|restaurant|market/],
  ["savings", /\bsav(e|ing)|fund|invest|debt|money|income|budget|reserve/],
  ["sprout", /garden|plant|\bgrow|habit/],
];
const MEASURED = {
  reading: "scripture",
  training: "strength",
  countries: "globe",
};
// The emblem a goal shows: the one chosen for it, or else the one its
// words and its measure suggest.
export function goalIcon(goal) {
  if (GOAL_ICONS.some(([k]) => k === goal?.icon)) return goal.icon;
  const title = String(goal?.title || "").toLowerCase();
  return (
    SUGGEST.find(([, re]) => re.test(title))?.[0] ||
    MEASURED[goal?.kind] ||
    "target"
  );
}

// ---- What was done toward a goal ----

// Kept per goal, for the year: `log` holds what was counted toward a
// number, each entry dated and optionally named; `done` is the day a goal
// was marked achieved. It is written the first time anything is recorded.
const slot = (x, key) => ((x.tally ??= {})[key] ??= { log: [] });
const day = (v) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v))) throw Error("Choose a date.");
  return v;
};
// Count one toward a goal, or change an entry already there (f.id).
export function logCount(x, goal, f) {
  if (goal?.kind !== "count") throw Error("This goal is not counted.");
  const s = slot(x, goal.key),
    old = f.id && s.log.find((e) => e.id === f.id),
    entry = {
      id: old?.id || fresh("did_"),
      date: day(f.date),
      title: String(f.title ?? "")
        .trim()
        .slice(0, 80),
    };
  if (old) s.log[s.log.indexOf(old)] = entry;
  else {
    if (s.log.length >= 9999) throw Error("This goal's log is full.");
    s.log.push(entry);
  }
  return entry;
}
export function unlogCount(x, goal, eid) {
  const s = x.tally?.[goal.key];
  if (s) s.log = s.log.filter((e) => e.id !== eid);
}
// Mark a goal achieved on a day, or reopen it (no day).
export function markAchieved(x, goal, date) {
  const s = slot(x, goal.key);
  if (date) s.done = day(date);
  else delete s.done;
}
