import { DestinationMap, fixedPins } from "./DestinationMap.jsx";
import {
  groups,
  groupItems,
  parent,
  utility,
  annual,
  events,
  planned,
  shares,
  ruled,
  own,
  changeCategory,
} from "./groups.js";
import { annualSpent, annualBudget, suggest, surplus } from "./domain.js";
import {
  Emblem,
  GoalEmblem,
  EmblemTheme,
  PillarOrb,
  NavGlyph,
} from "./emblems.jsx";
import { render, createContext, Fragment } from "preact";
import {
  useState as useS,
  useContext,
  useRef,
  useEffect,
  useLayoutEffect,
} from "preact/hooks";

import {
  Sun,
  Wallet,
  Map as MapIcon,
  Dumbbell,
  Target,
  CalendarDays,
  Settings,
  UserRound,
  ChevronRight,
  ChevronLeft,
  Plus,
  Minus,
  Check,
  BookOpen,
  Leaf,
  Eye,
  EyeOff,
  ArrowRight,
  Clock3,
  CookingPot,
  ArrowRightLeft,
  ArrowDownLeft,
  Calendar,
  House,
  Users,
  ShoppingBasket,
  Droplet,
  Headphones,
  Sunrise,
  HeartPulse,
  GraduationCap,
  Compass,
  ChartColumn,
  Landmark,
  History,
  Globe,
  Notebook,
  Plane,
  X,
  BriefcaseBusiness,
  Layers,
  Trash2,
  Pencil,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  Bookmark,
  FileDown,
  RotateCcw,
  TriangleAlert,
  Moon,
  Camera,
  Ticket,
  Luggage,
} from "lucide-preact";
import { scenery, anatomy, heat, glass, figure, anchors } from "./art.js";
import { UpdateToast, useUpdate } from "../ui/common/UpdateToast";
import { checkForUpdate } from "../pwa/register";
import { APP_VERSION, BUILD } from "../version";
import { land } from "./land.ts";
import {
  holiday,
  holidaysIn,
  holidaysListed,
  addDayOff,
  removeDayOff,
} from "./holidays.js";
import {
  auditLedger,
  paidSummary,
  recentProgress,
  contributions,
  sum,
  id,
  iso,
  shift,
  pad,
  monday,
  ordinal,
  month,
  budgetMonth,
  salaryMonth,
  salaryDue,
  monthName,
  PAY_WINDOW,
  dayname,
  realday,
  YEAR,
  START,
  END,
  LEAD,
  enterYear,
  holdYear,
  runIn,
  yearOf,
  pastYears,
  daysInYear,
  homeDay,
  inRange,
  fy,
  pinOf,
  visitedCount,
  tripRelease,
  removeTrip,
  countryNames,
  countryIn,
  resolveCountry,
  tripSpot,
  setOpening,
  actual,
  stamp,
  balances,
  calc,
  outlook,
  post,
  pending,
  carriedClaims,
  openingOf,
  definitions,
  trained,
  trainingSession,
  sessionForPlan,
  trainingWeek,
  value,
  weekSum,
  currentBlock,
  stillOpen,
  lineOver,
  groupSummary,
  leftAfter,
  lineToday,
  yearly,
  setsOf,
  liftTrends,
  goalProgress,
  goalLine,
  goalLog,
  reachedOn,
  countLine,
  countPace,
  muscleVolume,
  expBudget,
  liftedKg,
  heatLevel,
  nextLoad,
  tripFor,
  openDay,
  earnType,
} from "./domain.js";
import {
  businessTripCategoryRules,
  elapsedAllowanceDays,
} from "./wealth/special-budgets.js";
import {
  pastState,
  yearOver,
  yearSummary,
  handoverPlan,
  startYear,
  canUndo,
  undoYear,
} from "./handover.js";
import { stored, awaited, READ_ONLY } from "./archive.js";
import {
  habitSeries,
  strengthSeries,
  essentialSeries,
  bodySeries,
  trendScale,
  firstEntry,
  since,
} from "./trends.js";
import { manual } from "./manual.js";
import { PROJECT_CATEGORIES } from "./wealth/projects.js";
import { DEMOS, demoFor, demoName } from "./demo/demos.js";
import { INCOME_TYPES } from "./wealth/defaults.js";
import { capPace } from "./wealth/pacing.js";
import {
  SCENES,
  LINKS,
  MEASURES,
  PILLARS_MIN,
  PILLARS_MAX,
  planOf,
  ownPlan,
  applies,
  living,
  essentialOn,
  essentialsOn,
  minutes,
  habitsIn,
  routineOn,
  addHabit,
  changeHabit,
  retireHabit,
  restoreHabit,
  saveBlock,
  removeBlock,
  savePillar,
  removePillar,
  saveGoal,
  removeGoal,
  numberIn,
  GOAL_ICONS,
  goalIcon,
  placesTarget,
  logCount,
  unlogCount,
  markAchieved,
} from "./plan.js";
import {
  BOOKING_TYPES,
  PACK_GROUPS,
  BASICS,
  tripDays,
  planOn,
  strayPlan,
  addPlan,
  savePlan,
  togglePlan,
  removePlan,
  shiftPlan,
  addBooking,
  saveBooking,
  removeBooking,
  bookingsOf,
  bookingPaid,
  addPack,
  savePack,
  togglePack,
  removePack,
  unpackAll,
  copyPacking,
  packingOf,
  readiness,
} from "./tripplan.js";
import "./font.css";
import "./base.css";
import "./ui.css";
import "./glass.css";
import "./instrument.css";
import "./almanac.css";
import "./session.css";
import "./pearl.css";
import "./progress.css";
import { Pearl } from "./Matrix.jsx";
import { VolumeMap, Measurements } from "./Progress.jsx";
import {
  SessionHeader,
  ExerciseList,
  SetCount,
  Segments,
} from "./SessionHeader.jsx";
import { usePresentation, useSheetDismiss } from "./presentation.jsx";
import { weeklyPlan, modeAt, presets } from "./week.js";
import { Workspace, EditionPage } from "./edition.jsx";
import { WaterLog } from "./WaterLog.jsx";
import { Choice, More, Transaction } from "./Transaction.jsx";
import { Glyph } from "./Glyph.jsx";
import { Planner } from "./Planner.jsx";
import { planDraft } from "./planner.js";
// `plan` is the plan in force for the state on screen: habits, rhythm,
// pillars and goals. App sets it on every render, so the helpers below and
// every component read the same one.
let workspace, bundle, guide, plan;
const plans = (k) => bundle.plans.filter((p) => p.kind === k);
const habitOf = (k) => plan.habits.find((h) => h.id === k),
  hname = (k) => habitOf(k)?.title || "Habit",
  // Weekly minutes for a timed habit; zero for one that is ticked.
  mins = (k) => (minutes(habitOf(k)) ? habitOf(k).target : 0),
  goalOf = (key) => plan.goals.find((g) => String(g.key) === String(key)),
  waterGoal = (s) => s.prefs.waterGoal || 2500,
  litres = (ml) => ml / 1000 + " L";
export function mount(connection, root) {
  workspace = connection;
  bundle = connection.blueprint;

  guide = plans("intention")[0].data.companion;
  if (!guide?.reading?.days?.length || plans("pillar").length !== 6)
    throw Error("Plan unavailable");
  plan = planOf(connection.first, bundle);
  enterYear(connection.first);
  auditLedger(connection.first);
  calc(connection.first, START);
  render(
    <>
      <div id="almanac27" data-export>
        <App first={connection.first} />
      </div>
      <UpdateToast />
    </>,
    root,
  );
}
const ctx = createContext(),
  use = () => useContext(ctx),
  clone = structuredClone;
const titles = ["Train", "Money", "Today", "Goals", "Life"],
  icons = [Dumbbell, Wallet, Sun, Target, MapIcon],
  sections = {
    Train: ["Workout", "Progress", "Library"],
    Money: ["Overview", "Budgets", "Activity", "Wealth"],
    Goals: ["Focus", "Habits", "Goals"],
    Life: ["Year", "Atlas", "Calendar", "Reviews"],
  },
  // The first page of Life is the year itself, so its tab reads as the year.
  subName = (n) => (n === "Year" ? String(YEAR) : n),
  longDay = { day: "numeric", month: "short", year: "numeric" };
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
// The days a habit or block applies to, in a few words.
const daysLabel = (list, long) =>
  !list
    ? "Every day"
    : list.join() === "1,2,3,4,5"
      ? long
        ? "Monday to Friday"
        : "Weekdays"
      : list.join() === "0,6"
        ? "Weekends"
        : list
            .map((d) =>
              long || list.length === 1
                ? [
                    "Sunday",
                    "Monday",
                    "Tuesday",
                    "Wednesday",
                    "Thursday",
                    "Friday",
                    "Saturday",
                  ][d]
                : days[d],
            )
            .join(", ");
// Kept on the device, not in the account: whether amounts stay visible is a
// choice about this screen, and a shared tablet should not inherit a phone's.
const KEEP_MONEY = "tessera-keep-amounts";
// The clock as "HH:MM" for comparing with the rhythm. The small hours belong
// to the day that is ending, so they read as later than every block.
const hhmm = (ms) => {
  let d = new Date(ms),
    h = d.getHours();
  return pad(h < 4 ? h + 24 : h) + ":" + pad(d.getMinutes());
};
const N = (n) =>
    Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 }),
  nt = (n) => (n < 0 ? "−" : "") + "NT$" + N(Math.abs(n));
function savefile(name, x, type = "application/json") {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(new Blob([x], { type }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
// Press feedback. A control gives cleanly as the finger lands and springs back
// on release without forcing synchronous layout, interfering with scroll drags,
// scaling SVG map elements around their viewBox origin, or leaving buttons
// stuck shrunken after rapid double-taps or focus loss.
const held = new WeakMap();
const SMALL_TAP =
  ".circle, .inc, nav button, .dots button, .pixels button, .exacts button";
function press(e) {
  let el = e.target.closest?.("button, summary, [role=button]");
  if (
    !el ||
    el instanceof SVGElement ||
    el.disabled ||
    !el.animate ||
    (e.pointerType === "mouse" && e.button) ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  // Cancel any prior press or release animation on this element first so rapid
  // double-taps never leave an orphaned fill:"forwards" animation stuck.
  const prev = held.get(el);
  if (prev) {
    prev.cleanup();
    prev.down?.cancel();
    prev.up?.cancel();
  }
  const low = el.matches(SMALL_TAP)
    ? 0.93
    : el.matches(".item, .parentRow, .story, .dial, .extile, .budgetrow")
      ? 0.985
      : 0.968;
  const startX = e.clientX,
    startY = e.clientY;
  const down = el.animate(
    { scale: [1, low] },
    { duration: 95, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "forwards" },
  );
  let state;
  const cleanup = () => {
    removeEventListener("pointerup", release);
    removeEventListener("pointercancel", abort);
    removeEventListener("pointermove", moved);
    removeEventListener("blur", abort);
    removeEventListener("contextmenu", abort);
  };
  const abort = () => {
    cleanup();
    if (held.get(el) !== state) return;
    held.delete(el);
    down.cancel();
  };
  const moved = (ev) => {
    if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 9) abort();
  };
  const release = () => {
    cleanup();
    if (held.get(el) !== state) return;
    down.finished
      .catch(() => {})
      .then(() => {
        if (held.get(el) !== state) return;
        down.cancel();
        if (!el.isConnected) {
          held.delete(el);
          return;
        }
        state.up = el.animate(
          { scale: [low, 1 + (1 - low) * 0.35, 1] },
          { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
        );
        state.up.finished
          .catch(() => {})
          .finally(() => {
            if (held.get(el) === state) held.delete(el);
          });
      });
  };
  state = { down, up: null, cleanup };
  held.set(el, state);
  addEventListener("pointerup", release);
  addEventListener("pointercancel", abort);
  addEventListener("pointermove", moved, { passive: true });
  addEventListener("blur", abort);
  addEventListener("contextmenu", abort);
}
function Art({ kind = "day", night = false }) {
  let r = useRef();
  useLayoutEffect(() => {
    let e = r.current,
      paint = () => scenery(e, kind, night),
      o = new ResizeObserver(paint);
    o.observe(e);
    return () => o.disconnect();
  }, [kind, night]);
  return <canvas ref={r} aria-hidden="true" />;
}
// The water glass. Its level is a CSS variable, so it glides; each change
// also sends the surface sloshing for a moment, then it lies still.
function Cup({ water, goal = 2500 }) {
  let r = useRef(),
    seen = useRef(water);
  useEffect(() => {
    if (seen.current === water) return;
    seen.current = water;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    r.current
      .querySelectorAll(".wave")
      .forEach((el, j) =>
        el.animate?.(
          { translate: ["0", (j ? -120 : 120) + "px"] },
          { duration: 2600, easing: "cubic-bezier(.15,.6,.3,1)" },
        ),
      );
  }, [water]);
  return (
    <span
      ref={r}
      class="cup"
      style={{ "--fill": Math.min(1, water / goal) }}
      dangerouslySetInnerHTML={{ __html: glass }}
    />
  );
}
function Btn({ children, onClick, cls = "", title, submit = false, ...p }) {
  return (
    <button
      type={submit ? "submit" : "button"}
      aria-label={title}
      class={cls}
      onClick={onClick}
      {...p}
    >
      {children}
    </button>
  );
}
const Big = (p) => <Btn cls="solid" {...p} />;
// Every secondary action is a pill of one size, so the finger always has the
// same target. `add` leads with a plus; `danger` marks a removal.
const B = ({ onClick, children, add, danger, cls = "", ...p }) => (
  <Btn cls={"pill " + (danger ? "danger " : "") + cls} onClick={onClick} {...p}>
    {add && <Plus size={16} />}
    {children}
  </Btn>
);
const Circle = ({ icon: I = Plus, ...p }) => (
  <Btn cls="circle" {...p}>
    <I size={19} />
  </Btn>
);
function Heading({ title, action, label, children }) {
  return (
    <div class="spread headrow">
      <h3>{title}</h3>
      {action ? (
        /^Add\b/.test(label) ? (
          <B add onClick={action}>
            {label
              .replace(/^Add (an? )?/, "")
              .replace(/^./, (c) => c.toUpperCase()) || "Add"}
          </B>
        ) : (
          <B onClick={action}>
            {label}
            <ChevronRight size={14} />
          </B>
        )
      ) : (
        children
      )}
    </div>
  );
}
function Box({ children, cls = "" }) {
  return <section class={"box " + cls}>{children}</section>;
}
function Row({ title, sub, end, icon: I, lead, click, cls = "" }) {
  const C = click ? "button" : "div";
  return (
    <C
      type={click ? "button" : undefined}
      class={"item " + cls}
      onClick={click}
    >
      {lead}
      {I && (
        <span class="coin">
          <I size={18} />
        </span>
      )}
      <span class="grow">
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
      {end ?? (click ? <ChevronRight size={16} /> : null)}
    </C>
  );
}
// One way to confirm anything that removes data: the button asks in place,
// and only the second tap acts. No browser pop-ups, no instant deletions.
function Sure({
  label,
  ask,
  yes = "Remove",
  act,
  icon: I = Trash2,
  disabled = false,
}) {
  let [open, O] = useS(false);
  if (!open)
    return (
      <B danger cls="wide" disabled={disabled} onClick={() => O(true)}>
        <I size={16} />
        {label}
      </B>
    );
  return (
    <div class="sure" role="alertdialog" aria-label={ask}>
      <b>{ask}</b>
      <div class="pills">
        <B disabled={disabled} onClick={() => O(false)}>
          Keep
        </B>
        <B
          danger
          disabled={disabled}
          onClick={() => {
            O(false);
            act();
          }}
        >
          {yes}
        </B>
      </div>
    </div>
  );
}
function Mark({ on }) {
  // Presentation only: a mark that turns on while on screen gets "pop", so
  // it animates once and settles after committing.
  const prev = useRef(on);
  const pop = on && !prev.current;
  useEffect(() => {
    prev.current = on;
  }, [on]);
  return (
    <span class={"check " + (on ? "yes" : "") + (pop ? " pop" : "")}>
      {on ? <Check size={14} /> : null}
    </span>
  );
}
function Meter({ v, t = 100 }) {
  const over = v > t,
    pct = Math.max(0, Math.min(100, (100 * v) / (t || 1)));
  return (
    <div
      class={"meter" + (over ? " over" : "") + (pct <= 0 ? " unfilled" : "")}
    >
      <div
        class={over ? "over" : ""}
        style={{
          width: pct + "%",
          background: over ? "#c26b46" : "var(--sea)",
        }}
      />
    </div>
  );
}
let svgSeq = 0;
function useUid(prefix) {
  const ref = useRef(null);
  if (!ref.current) ref.current = prefix + ++svgSeq;
  return ref.current;
}
function BloomDef({ id, tight = 1.3, wide = 4.6, alpha = 0.56 }) {
  return (
    <filter
      id={id}
      x="-45%"
      y="-45%"
      width="190%"
      height="190%"
      color-interpolation-filters="sRGB"
    >
      <feGaussianBlur in="SourceGraphic" stdDeviation={wide} result="wide" />
      <feColorMatrix
        in="wide"
        type="matrix"
        values={"1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 " + alpha + " 0"}
        result="aura"
      />
      <feGaussianBlur in="SourceGraphic" stdDeviation={tight} result="core" />
      <feMerge>
        <feMergeNode in="aura" />
        <feMergeNode in="core" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  );
}
function Ring({ n, t }) {
  const count = Math.max(1, t),
    dash = Math.max(2, 119.38 / count - (count > 12 ? 3 : 7));
  return (
    <svg class="ring" viewBox="0 0 48 48" aria-hidden="true">
      {Array.from({ length: t }, (_, j) => (
        <circle
          key={j}
          r="19"
          cx="24"
          cy="24"
          fill="none"
          stroke={j < n ? "currentColor" : "#6c847448"}
          stroke-width="4.5"
          stroke-linecap="round"
          stroke-dasharray={dash + " 140"}
          transform={"rotate(" + (-80 + (j * 360) / count) + " 24 24)"}
        />
      ))}
      <text
        x="24"
        y="29"
        font-size="14"
        fill="currentColor"
        text-anchor="middle"
      >
        {n}
      </text>
    </svg>
  );
}
// A number field that rests on an initial numeric 0 is shown empty over a
// grey 0, so the first digit typed is the number's first digit (45000 never
// becomes 450000). Typed string inputs ("0", "0.", "0.25") are preserved as-is
// so decimals < 1 work cleanly, and clearing a min="0" field stays submittable.
const zeroField = (v, required, min, placeholder) => {
  const allowZero = min !== undefined && +min <= 0;
  if (typeof v === "number" && v === 0)
    return {
      value: "",
      placeholder: placeholder ?? "0",
      required: !!required && !allowZero,
    };
  const s = v ?? "";
  return {
    value: s,
    ...(placeholder !== undefined
      ? { placeholder }
      : allowZero && s === ""
        ? { placeholder: "0" }
        : {}),
    required: !!required && (!allowZero || s !== ""),
  };
};
function Field({ label, v, set, type = "text", ...p }) {
  return (
    <label>
      {label}
      <input
        type={type}
        onInput={(e) => set(e.target.value)}
        {...p}
        {...(type === "number"
          ? zeroField(v, p.required, p.min, p.placeholder)
          : { value: v ?? "" })}
      />
    </label>
  );
}
function Chips({ v, set, opts, cls = "" }) {
  return (
    <div class={"chips " + cls}>
      {opts.map((x) => {
        let [k, t] = Array.isArray(x) ? x : [x, x];
        return (
          <Btn
            key={String(k)}
            aria-pressed={v === k}
            cls={v === k ? "solid" : ""}
            onClick={() => set(k)}
          >
            {t}
          </Btn>
        );
      })}
    </div>
  );
}
function Form({ submit, label = "Save", children, disabled = false }) {
  let [err, set] = useS("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        set("");
        try {
          await submit();
        } catch (e) {
          set(e.message);
        }
      }}
    >
      {children}
      {err && (
        <p role="alert" class="warning">
          {err}
        </p>
      )}
      <Big submit disabled={disabled}>
        {label}
      </Big>
    </form>
  );
}
// These sheets keep their controls outside the scrolling content.
const sheetLayouts = new Map([
  [Session, "work"],
  [MuscleMap, "volume"],
  [BodyCard, "measurements"],
  [TripPacking, "pack"],
  [RhythmList, "rhythm"],
  [Quick, "quick"],
  [BlockForm, "editor"],
  [PackItem, "editor"],
  [Task, "editor"],
  [Moment, "editor"],
]);
function Dialog({ dialog, msg, closing, onClosed }) {
  let { close: shutIt, early, inner, redesign, s, edit } = use(),
    scroll = useRef(null),
    ref = useRef(),
    settled = useRef(false),
    leaving = useRef(false);
  // Read by the closing timer below: a sheet opened while this one was on its
  // way out takes its place, and must not be closed by that timer.
  leaving.current = !!closing;
  // Closing leaves a view opened inside the sheet before it leaves the
  // sheet: X or Esc on an exercise's demo goes back to the exercise.
  const [dismiss, gestures] = useSheetDismiss(
    dialog.uid,
    redesign,
    shutIt,
    inner,
  );
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) {
      delete el.dataset.dragging;
      el.style.removeProperty("--pull");
    }
  }, [dialog.uid]);
  const close = (e) => {
    e?.preventDefault?.();
    dismiss(e);
  };
  useLayoutEffect(() => {
    let r = ref.current;
    if (!r) return;
    if (!r.open) r.showModal();
    // Respect explicit [autofocus] inputs inside forms; otherwise focus the
    // dialog itself so the Close circle doesn't get a focus ring on open.
    if (!r.querySelector("[autofocus]")) r.focus({ preventScroll: true });
    return () => {
      inner.current = null;
      if (r.open) r.close();
    };
  }, []);
  // Smooth exit animation (with reliable fallback for Safari/Firefox and
  // reduced-motion users) before unmounting the dialog.
  useEffect(() => {
    if (!closing) {
      settled.current = false;
      return;
    }
    let r = ref.current;
    if (!r) return void onClosed?.();
    // A sheet opened again before this one has finished leaving must not be
    // closed by the leaving one's timer.
    let done = false,
      called = false;
    const finish = () => {
      if (called || done || settled.current || !leaving.current) return;
      done = true;
      settled.current = true;
      if (r.open) r.close();
      onClosed?.();
    };
    const off = () => (called = true);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches)
      return void finish();
    const anims = r.getAnimations?.() || [];
    if (!anims.length) {
      const t = setTimeout(finish, 230);
      return () => {
        off();
        clearTimeout(t);
      };
    }
    Promise.race([
      Promise.allSettled(anims.map((a) => a.finished)),
      new Promise((res) => setTimeout(res, 280)),
    ]).then(finish);
    return off;
  }, [closing]);
  const C = dialog.C;
  const layout = redesign ? sheetLayouts.get(C) : undefined;
  const workout = layout === "work";

  return (
    <dialog
      class="sheet"
      data-layout={layout}
      ref={ref}
      tabIndex={-1}
      data-closing={closing ? "" : undefined}
      {...gestures}
      onCancel={close}
      onClose={() => {
        if (!closing && !settled.current) onClosed?.();
      }}
      aria-label={dialog.title}
    >
      <div class={"sheetstage " + (dialog.dir || "")} key={dialog.uid}>
        {workout ? (
          <SessionHeader
            session={s.active}
            edit={edit}
            restEnabled={s.prefs.rest}
            close={close}
            scroll={scroll}
          />
        ) : dialog.back ? (
          <div class="spread nested sheethead">
            <Circle
              icon={ChevronLeft}
              title={"Back to " + dialog.back.title}
              onClick={close}
            />
            <h2>{dialog.title}</h2>
          </div>
        ) : (
          <div class="spread sheethead">
            <h2>{dialog.title}</h2>
            <Circle icon={X} title="Close" onClick={close} />
          </div>
        )}
        {early && datedSheets.has(C) && (
          <p class="runin">
            The {YEAR} budget starts on January 1, so this is recorded on Jan 1
            and counts toward January.
          </p>
        )}
        {layout ? (
          <div
            ref={scroll}
            class={workout ? "flow" : "otherBody"}
            onScroll={
              workout
                ? (e) =>
                    e.currentTarget.classList.toggle(
                      "lower",
                      e.currentTarget.scrollTop > 80,
                    )
                : undefined
            }
          >
            <C {...dialog.args} scroll={scroll} />
          </div>
        ) : (
          <C {...dialog.args} />
        )}
      </div>
      {msg && (
        <div class="formmsg" role="status">
          {msg}
        </div>
      )}
    </dialog>
  );
}
function selectedDay() {
  return homeDay(YEAR, realday(), LEAD !== START);
}
// Sheets that belong to Money, and the ones among them that record a dated
// entry. Function declarations are hoisted, so they can be listed here.
const ledgerSheets = new Set([
    Budget,
    Activity,
    Accounts,
    Giving,
    Projection,
    Expense,
    Income,
    Move,
    BudgetEditor,
    MonthlyPlanner,
    Rules,
    AccountForm,
    Entry,
    Reconcile,
    Asset,
    Reopen,
    Cycles,
    CategorySettings,
    Opening,
  ]),
  datedSheets = new Set([Expense, Income, Move]),
  // Sheets that lead on to others. One opened from here returns here when
  // it is closed or saved, instead of dropping back to the page.
  hubSheets = new Set([
    Accounts,
    Activity,
    Budget,
    MapYear,
    Atlas,
    WeekSettings,
    YearCalendar,
    SettingsView,
    Trip,
    HabitList,
    RhythmList,
    PillarList,
    TripPlan,
    TripBookings,
    TripPacking,
    BookingForm,
  ]);
function Appearance({ pearl, emblems, children }) {
  return (
    <EmblemTheme.Provider value={emblems}>
      <Pearl.Provider value={pearl}>{children}</Pearl.Provider>
    </EmblemTheme.Provider>
  );
}
function App({ first }) {
  const [display, customize] = usePresentation(workspace.owner);
  const redesign =
    display.v42 ?? new URLSearchParams(location.search).has("v42");
  let [s, setS] = useS(first),
    // A finished year being looked at; null while on the current one.
    [seen, see] = useS(null),
    live = s,
    viewing =
      seen && pastYears(live).includes(seen) && !stored(live.past[seen])
        ? seen
        : null,
    // A finished year is shown as it ended, in the look chosen now, with
    // nothing left running.
    _s =
      viewing &&
      (s = {
        ...pastState(live, viewing),
        prefs: { ...live.past[viewing].prefs, theme: live.prefs.theme },
      }),
    _y = enterYear(live, viewing || yearOf(live)),
    _ = (plan = planOf(s, bundle)),
    reading = useRef(null),
    latest = useRef(first),
    [date, dateTo] = useS(selectedDay),
    [tab, T] = useS("Today"),
    [sub, U] = useS(""),
    [navDir, setNavDir] = useS(""),
    [dlg, show] = useS(null),
    [closingDlg, setClosingDlg] = useS(false),
    [msg, M] = useS(""),
    [sysDark, setSysDark] = useS(
      () => matchMedia("(prefers-color-scheme: dark)").matches,
    ),
    [keepMoney, K] = useS(() => {
      try {
        return localStorage.getItem(KEEP_MONEY) === "1";
      } catch {
        return false;
      }
    }),
    [showMoney, R] = useS(keepMoney),
    [busy, S] = useS(false),
    [clock, C] = useS(Date.now()),
    [status, setStatus] = useS("Connecting…"),
    timer = useRef(),
    // A sheet showing a view inside itself (a demo, a picker) sets this to
    // the way back, so that its close button leaves that view first.
    inner = useRef(null),
    waterHistory = useRef(new Map()),
    queue = useRef(Promise.resolve()),
    posting = useRef(false);
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e) => setSysDark(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);
  useEffect(
    () =>
      workspace.listen(setStatus, (remote, own) => {
        // Another device may have moved the account on to a new year.
        if (yearOf(remote) !== yearOf(latest.current)) {
          see(null);
          dateTo(homeDay(yearOf(remote), realday(), runIn(remote)));
        }
        latest.current = remote;
        setS(remote);
        // This device's own housekeeping (a finished year put away or
        // brought back on) changes nothing the person can see being edited.
        if (own) return;
        setClosingDlg(false);
        show(null);
        tell("Updated from another device");
      }),
    [],
  );
  const open = (title, C, args = {}) => {
      M("");
      setClosingDlg(false);
      show((cur) => {
        const nested = cur && !closingDlg && hubSheets.has(cur.C);
        return {
          title,
          C,
          args,
          uid: id(),
          dir: nested ? "push" : "",
          back: nested ? cur : null,
        };
      });
    },
    close = () => {
      if (dlg?.back) {
        M("");
        show((cur) => (cur?.back ? { ...cur.back, dir: "pop" } : null));
      } else if (dlg) {
        setClosingDlg(true);
      }
    },
    shut = () => {
      if (dlg) setClosingDlg(true);
    },
    finishClose = () => {
      setClosingDlg(false);
      show(null);
    },
    tell = (m) => {
      M(m);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => M(""), 3500);
    };
  const keeping = useRef(keepMoney);
  keeping.current = keepMoney;
  const setKeep = (v) => {
    try {
      localStorage.setItem(KEEP_MONEY, v ? "1" : "0");
    } catch {
      /* Private browsing: the choice lasts for this visit only. */
    }
    K(v);
    R(v);
  };
  // Moving to another page, section or day: the new one is shown at once and
  // slides in from the side it lies on. The change itself never waits for an
  // animation, so a tap answers on the next frame.
  const runNav = (dir, fn) => {
    setNavDir(dir || "fade");
    fn();
  };
  const go = (n, b) => {
    const nextSub = b || sections[n]?.[0] || "";
    if (n === tab && nextSub === sub) {
      if (dlg) shut();
      window.scrollTo(0, 0);
      return;
    }
    let dir = "fade";
    if (n !== tab) {
      const from = titles.indexOf(tab),
        to = titles.indexOf(n);
      dir = to > from ? "forward" : "backward";
    } else if (sections[n]) {
      const from = sections[n].indexOf(sub),
        to = sections[n].indexOf(nextSub);
      dir = to > from ? "forward" : "backward";
    }
    if (dlg) {
      setClosingDlg(false);
      show(null);
    }
    runNav(dir, () => {
      if (!redesign && n !== "Money" && !keeping.current) R(false);
      T(n);
      U(nextSub);
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  };
  const jump = (v) => {
    if (inRange(v)) {
      const dir = v > date ? "forward" : v < date ? "backward" : "fade";
      if (dlg) {
        setClosingDlg(false);
        show(null);
      }
      runNav(dir, () => {
        dateTo(v);
        window.scrollTo({ top: 0, behavior: "instant" });
      });
    } else
      tell(
        "Choose a day from " +
          stamp(LEAD, longDay) +
          " to " +
          stamp(END, longDay) +
          ".",
      );
  };
  useEffect(() => {
    let h = setInterval(() => C(Date.now()), 15000);
    let hide = (e) => {
      if ((document.hidden || e.type === "pagehide") && !keeping.current)
        R(false);
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", hide);
    return () => {
      clearInterval(h);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", hide);
    };
  }, []);
  useEffect(() => {
    if (!redesign && showMoney && !keepMoney) {
      let t = setTimeout(() => R(false), 60000);
      return () => clearTimeout(t);
    }
  }, [showMoney, keepMoney, redesign]);
  const lastDay = useRef(realday());
  useEffect(() => {
    let now = realday();
    if (dlg || now === lastDay.current) return;
    if ((date === lastDay.current || !inRange(lastDay.current)) && inRange(now))
      dateTo(now);
    lastDay.current = now;
  }, [clock, dlg, date]);
  reading.current = viewing;
  // Open a finished year to read, or return to the current one.
  const lookAt = (y) => {
    if (y && stored(latest.current.past?.[y])) {
      // Its records are kept in the account and not yet on this device.
      workspace.sync();
      return tell(
        navigator.onLine
          ? "Loading " + y + "…"
          : y + " will load when you are back online.",
      );
    }
    const to = y || yearOf(latest.current);
    see(y || null);
    dateTo(homeDay(to, realday(), runIn(latest.current, to)));
    shut();
    T("Today");
    U("");
    window.scrollTo(0, 0);
  };
  const edit = (fn, m = "", leave = false) => {
    if (reading.current) {
      tell(reading.current + " is finished and can only be read.");
      return Promise.resolve(false);
    }
    if (leave && posting.current) return Promise.resolve(false);
    if (leave) posting.current = true;
    return (queue.current = queue.current.then(async () => {
      try {
        let base = latest.current,
          next = workspace.fork(base);
        fn(next);
        // A restored backup can be of another year: check it as that year.
        const back = holdYear(),
          moved = yearOf(next) !== yearOf(base);
        try {
          enterYear(next);
          if (next.rows.length !== base.rows.length || leave || moved)
            auditLedger(next);
        } finally {
          back();
        }
        next.rev = base.rev + 1;
        // What comes back is the account as saved, with its stored years.
        next = (await workspace.edit(next)) || next;
        latest.current = next;
        if (moved) dateTo(homeDay(yearOf(next), realday(), runIn(next)));
        setS(next);
        if (leave) close();
        if (m) tell(typeof m === "function" ? m(next) : m);
        return true;
      } catch (e) {
        // The records of a stored year are frozen; an attempt to change
        // one surfaces here.
        tell(
          e instanceof TypeError && /read.?only|not extensible/i.test(e.message)
            ? READ_ONLY
            : e.message,
        );
        return false;
      } finally {
        if (leave) posting.current = false;
      }
    }));
  };
  const commit = (fn, m = "Saved") => edit(fn, m, true);
  const setVal = (k, v, d = date) =>
    edit((x) => {
      (x.checks[d] ??= {})[k] = Math.max(0, v);
    }, "");
  const toggle = (k, d = date) => {
    if (k === "work") {
      const item =
        s.sessions.find((t) => trainingSession(t, d)) ||
        (redesign && sessionForPlan(s, d));
      if (item) {
        if (redesign) open(item.title, WorkoutDetail, { item });
        return;
      }
    }
    return edit((x) => {
      if (k === "work" && trained(x, d)) return;
      (x.checks[d] ??= {})[k] = value(x, d, k) ? 0 : 1;
    });
  };
  // V4.2 shares the night layout in both palettes. Keep Original's
  // independent, synced theme preference out of this device choice.
  const pearl =
    redesign &&
    (display.palette === "pearl" || (display.palette === "system" && !sysDark));
  let dark =
    redesign ||
    s.prefs.theme === "Dark" ||
    (s.prefs.theme === "Auto" && sysDark);
  // Match the page and status bar to the active palette before paint.
  useLayoutEffect(() => {
    if (!dark) return;
    const root = document.documentElement,
      meta = document.querySelector('meta[name="theme-color"]'),
      was = [
        root.style.colorScheme,
        document.body.style.background,
        meta?.getAttribute("content"),
      ];
    if (pearl) root.dataset.appearance = "pearl";
    root.style.colorScheme = pearl ? "light" : "dark";
    const ground = pearl ? "#d4d7d8" : redesign ? "#0b1523" : "#03070a";
    document.body.style.background = ground;
    meta?.setAttribute("content", ground);
    return () => {
      if (pearl) delete root.dataset.appearance;
      root.style.colorScheme = was[0];
      document.body.style.background = was[1];
      if (meta && was[2] != null) meta.setAttribute("content", was[2]);
    };
  }, [dark, redesign, pearl]);
  const env = {
    s,
    display,
    pearl,
    customize,
    redesign,
    owner: workspace.owner,
    dark,
    date,
    status,
    day: dayname(date),
    clock,
    tab,
    sub,
    go,
    jump,
    edit,
    commit,
    open,
    close,
    shut,
    tell,
    showMoney,
    keepMoney,
    setKeep,
    reveal: () => R(!showMoney),
    mask: (n) => (showMoney ? nt(n) : "••••"),
    toggle,
    setVal,
    waterHistory: waterHistory.current,
    val: (k) => value(s, date, k),
    viewing,
    lookAt,
    inner,
    whole: live,
    // The year has ended and the next one has not been started.
    over: !viewing && yearOver(live, realday()),
    thisYear: yearOf(live),
    years: pastYears(live),
  };
  // Money screens and sheets see the budget date: the day itself within the
  // year, and January 1 during the run-in.
  const budget = { ...env, date: fy(date), early: date < START };
  const nav = (n) => {
    let I = icons[titles.indexOf(n)];
    return (
      <Btn
        cls={n === tab ? "on" : ""}
        aria-current={n === tab ? "page" : undefined}
        onClick={() => go(n)}
      >
        {redesign ? (
          <Glyph name={n} size={22} />
        ) : dark ? (
          <NavGlyph name={n} />
        ) : (
          <I size={22} />
        )}
        <span>{n}</span>
      </Btn>
    );
  };
  const brand = (
      <div class="word">
        <img
          class="elio-dawn"
          src="/almanac/icons/elio-180.png"
          alt=""
          width="34"
          height="34"
        />
        ELIO
      </div>
    ),
    Page = redesign ? EditionPage : { Today, Train, Money, Goals, Life }[tab],
    Surface = redesign ? Workspace : Fragment,
    settings = () => open("Preferences", SettingsView);
  return (
    <Appearance pearl={pearl} emblems={redesign ? "glass" : dark}>
      <ctx.Provider value={env}>
        <div
          class="aview"
          data-design={redesign ? "almanac" : undefined}
          data-page={tab}
          data-theme={dark ? "night" : "day"}
          onPointerDown={press}
        >
          <div class="controlbar">
            <div class="demo">
              <b>ELIO</b>
              <Btn title="Sync status" onClick={settings}>
                {status}
              </Btn>
            </div>
            <div class="ctrls">
              <Btn
                title="Choose day"
                onClick={() => open("Choose day", ChooseDay)}
              >
                <Calendar size={15} />
                {stamp(date, {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </Btn>
            </div>
          </div>
          <div class="stage">
            <div class="device">
              <div class={"product " + (dark ? "night" : "")}>
                <aside>
                  {brand}
                  <div class="snav">
                    {["Today", "Train", "Money", "Goals", "Life"].map(nav)}
                  </div>
                  <div class="foot">
                    <Btn onClick={settings}>
                      <Settings size={20} />
                      Settings
                    </Btn>
                    <div class="person">
                      <span>{bundle.initials}</span>
                      <div>
                        {bundle.name}
                        <small>ELIO {YEAR}</small>
                        {workspace.account && (
                          <small class="account" title={workspace.account}>
                            {workspace.account}
                          </small>
                        )}
                      </div>
                    </div>
                  </div>
                </aside>
                <main>
                  <Surface
                    {...(redesign
                      ? {
                          env: tab === "Money" ? budget : env,
                          views: editionViews(),
                          bundle,
                          plan,
                        }
                      : {})}
                  >
                    {!redesign && (
                      <div class="pagehead spread">
                        <div>
                          {tab === "Today" ? (
                            <>
                              {brand}
                              <div class="morndate">
                                <CalendarDays size={18} />
                                {stamp(date, {
                                  weekday: "long",
                                  month: "long",
                                  day: "numeric",
                                  year: "numeric",
                                })}
                              </div>
                            </>
                          ) : (
                            <h1>{tab}</h1>
                          )}
                        </div>
                        <div class="hacts">
                          {tab === "Money" && (
                            <Circle
                              icon={showMoney ? Eye : EyeOff}
                              title={
                                showMoney ? "Hide balances" : "Show balances"
                              }
                              onClick={env.reveal}
                            />
                          )}
                          {!viewing && (
                            <Circle
                              title="Quick add"
                              onClick={() => open("Quick add", Quick)}
                            />
                          )}
                          <Circle
                            title="Preferences"
                            icon={Settings}
                            onClick={settings}
                          />
                        </div>
                      </div>
                    )}
                    {tab !== "Today" && (
                      <div
                        class="switches"
                        // One switcher per page: the highlight glides between
                        // a page's own sections, and does not sweep across
                        // (and past the edge of) the screen on a page change.
                        key={tab}
                        style={{
                          "--n": sections[tab].length,
                          "--i": Math.max(0, sections[tab].indexOf(sub)),
                        }}
                      >
                        {sections[tab].map((n) => (
                          <Btn
                            key={n}
                            aria-pressed={sub === n}
                            cls={sub === n ? "chosen" : ""}
                            onClick={() => go(tab, n)}
                          >
                            {redesign ? n : subName(n)}
                          </Btn>
                        ))}
                      </div>
                    )}
                    {env.over && (
                      <div class="daybanner yearbanner" role="status">
                        <span>
                          <Sunrise size={17} />
                          {yearOf(live)} has ended
                        </span>
                        <B
                          onClick={() =>
                            open("Start " + (yearOf(live) + 1), Handover)
                          }
                        >
                          Start {yearOf(live) + 1}
                        </B>
                      </div>
                    )}
                    {viewing && (
                      <div class="daybanner yearbanner" role="status">
                        <span>
                          <History size={17} />
                          {viewing} · finished year, read only
                        </span>
                        <B onClick={() => lookAt(null)}>
                          Back to {yearOf(live)}
                        </B>
                      </div>
                    )}
                    {date !== realday() && inRange(realday()) && (
                      <div class="daybanner" role="status">
                        <span>
                          <CalendarDays size={17} />
                          Viewing{" "}
                          {stamp(date, {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                          })}
                          {date < realday()
                            ? " · a past day"
                            : " · a day ahead"}
                        </span>
                        <B onClick={() => jump(realday())}>Back to today</B>
                      </div>
                    )}
                    {s.active && tab !== "Train" && (
                      <Big
                        onClick={() => {
                          go("Train");
                          open("Workout", Session);
                        }}
                      >
                        Resume · {s.active.title}
                      </Big>
                    )}
                    {s.timer && <FocusBar />}
                    <div
                      class={"pageview " + (navDir || "fade")}
                      key={tab + ":" + sub + ":" + date}
                    >
                      {tab === "Money" ? (
                        <ctx.Provider value={budget}>
                          <Page />
                        </ctx.Provider>
                      ) : (
                        <Page />
                      )}
                    </div>
                  </Surface>
                </main>
                <nav style={{ "--i": Math.max(0, titles.indexOf(tab)) }}>
                  <i class="dockglow" aria-hidden="true" />
                  {titles.map(nav)}
                </nav>
                {dlg && (
                  <ctx.Provider value={ledgerSheets.has(dlg.C) ? budget : env}>
                    <Dialog
                      dialog={dlg}
                      msg={msg}
                      closing={closingDlg}
                      onClosed={finishClose}
                    />
                  </ctx.Provider>
                )}
                {msg && !dlg && (
                  <div class="notice" role="status">
                    {msg}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </ctx.Provider>
    </Appearance>
  );
}
function ChooseDay() {
  let { jump, date, open, years } = use(),
    now = realday();
  return (
    <>
      <Field type="date" label="Day" v={date} set={jump} min={LEAD} max={END} />
      <div class="pills">
        <B onClick={() => jump(shift(date, -1))}>
          <ChevronLeft size={16} />
          Previous
        </B>
        {date !== now && inRange(now) && <B onClick={() => jump(now)}>Today</B>}
        <B onClick={() => jump(shift(date, 1))}>
          Next
          <ChevronRight size={16} />
        </B>
      </div>
      {date < START && (
        <p>
          The {YEAR} plan starts on January 1. Until then your habits, water,
          tasks and training are recorded on the real day, and Money shows
          January.
        </p>
      )}
      {years.length > 0 && (
        <Row
          icon={History}
          title="Other years"
          sub={"Showing " + YEAR}
          click={() => open("Years", Years)}
        />
      )}
      <p>
        Changes sync to your account for the selected date. Your day starts at
        04:00.
      </p>
    </>
  );
}
function Quick() {
  let env = use(),
    { s, date, open, go, edit } = env,
    p = openDay(s, date),
    step = s.prefs.step;
  const items = [
    [Wallet, "Expense", "", () => open("Add expense", Expense)],
    [
      Droplet,
      "Water",
      (env.redesign ? "" : "Add " + step + " ml · ") +
        value(s, date, "water") / 1000 +
        " of " +
        litres(waterGoal(s)) +
        " so far",
      () =>
        env.redesign
          ? open("Hydration", Hydration)
          : edit((x) => {
              (x.checks[date] ??= {}).water = value(x, date, "water") + step;
            }, step + " ml added"),
    ],
    [Notebook, "Task", "", () => open("Task", Task)],
    [
      Dumbbell,
      s.active ? "Resume workout" : "Workout",
      s.active
        ? s.active.title
        : p && !s.exceptions[date] && !trained(s, date)
          ? p.name
          : "Open Train",
      () => {
        if (s.active) {
          go("Train");
          open("Workout", Session);
        } else if (p && !s.exceptions[date] && !trained(s, date))
          begin(env, p, date);
        else go("Train");
      },
    ],
    [
      HeartPulse,
      "Body check-in",
      "Weight, waist, body fat",
      () => go("Train", "Progress"),
    ],
    [ArrowDownLeft, "Income", "", () => open("Record income", Income)],
    ...(env.redesign
      ? [
          [ArrowRightLeft, "Transfer", "", () => open("Move money", Move)],
          [Notebook, "Note", "", () => open("Moment", Moment)],
          ...["Study", "German", "Books", "Plan"]
            .filter((k) => shortcutAvailable(k, true))
            .map((k) => [actions[k][0], k, "", () => actions[k][1](env)]),
          [
            Calendar,
            "Edit Today shortcuts",
            "",
            () => open("Today’s shortcuts", Shortcuts),
          ],
        ]
      : []),
    [
      Target,
      "Goal progress",
      "Count one, or log what you did",
      () => open("Goal progress", GoalPick),
    ],
    [Calendar, "Change day", "", () => open("Choose day", ChooseDay)],
  ];
  const row = ([icon, title, sub, click]) => (
    <Row key={title} {...{ icon, title, sub, click }} />
  );
  if (!env.redesign) return <>{items.map(row)}</>;
  const groups = { Money: [], Today: [], Goals: [], Organize: [] };
  const icons = {
    German: Globe,
    Books: BookOpen,
    Study: GraduationCap,
    Note: Pencil,
    Task: Check,
  };
  for (const [icon, title, sub, click] of items) {
    const group = ["Expense", "Income", "Transfer"].includes(title)
      ? "Money"
      : ["Edit Today shortcuts", "Change day"].includes(title)
        ? "Organize"
        : ["Study", "German", "Books", "Goal progress"].includes(title)
          ? "Goals"
          : "Today";
    groups[group].push([icons[title] || icon, title, sub, click]);
  }
  return (
    <>
      {Object.entries(groups).map(([name, rows]) => (
        <section class="quickGroup" key={name}>
          <h4>{name}</h4>
          <div class="sheetGroup">{rows.map(row)}</div>
        </section>
      ))}
    </>
  );
}
function Amount({ label = "Amount · NT$", ...p }) {
  return (
    <Field
      label={label}
      type="number"
      inputMode="numeric"
      required
      min="1"
      max="999999999"
      step="1"
      {...p}
    />
  );
}
function Pay({ v, set, card = false }) {
  let { s } = use();
  return (
    <>
      <small>Account</small>
      <Chips
        {...{ v, set }}
        opts={s.accounts
          .map((a) => [a.id, a.name])
          .concat(card ? [["card", "Credit card"]] : [])}
      />
    </>
  );
}
function TripItems({ v, set, opts }) {
  const section = (name) =>
    /hotel|city tax|sim/i.test(name)
      ? "home"
      : /car rental|train|uber|gas|transport|parking/i.test(name)
        ? "travel"
        : /fee|business/i.test(name)
          ? "other"
          : "care";
  const [key, pick] = useS(section(v));
  return (
    <>
      <div class="tripSections">
        {[
          ["home", "Stay"],
          ["travel", "Transit"],
          ["other", "Fees"],
          ["care", "Daily"],
        ].map(
          ([id, title]) =>
            opts.some((x) => section(x) === id) && (
              <Btn aria-pressed={key === id} onClick={() => pick(id)}>
                <Emblem kind={id} />
                {title}
              </Btn>
            ),
        )}
      </div>
      <Chips v={v} set={set} opts={opts.filter((x) => section(x) === key)} />
    </>
  );
}
// `seed` starts a new expense from a trip booking: its cost and name, and
// the booking to mark as paid once the expense is saved.
function recentCats(s, lines) {
  const eligible = lines.filter(
    (c) =>
      c.active &&
      !c.hiddenFromManualEntry &&
      ["fixed", "cap", "expense_only"].includes(c.ruleType),
  );
  return [
    ...new Set([
      ...s.rows
        .filter((r) => r.type === "expense")
        .reverse()
        .map((r) => r.cat),
      "food",
      "grocery",
      "dining",
      "transport",
    ]),
  ]
    .map((k) => eligible.find((l) => l.id === k))
    .filter(Boolean)
    .slice(0, 4);
}
function Expense({ cat = "", trip = "", old, seed }) {
  let { s, date, commit, open, tell, redesign } = use(),
    fixedLine = calc(s, date).lines.find(
      (x) => x.id === cat && x.ruleType === "fixed",
    ),
    [amount, A] = useS(
      old?.original ||
        old?.amount ||
        seed?.amount ||
        (fixedLine?.remaining > 0 && fixedLine.remaining) ||
        "",
    ),
    [pick, K] = useS(
      () =>
        old?.cat ||
        cat ||
        (redesign && !seed ? recentCats(s, calc(s, date).lines)[0]?.id : "") ||
        "",
    ),
    [showTrips, toggleTrips] = useS(false),
    [acc, P] = useS(old?.from || s.prefs.pay || "cash"),
    [note, V] = useS(old?.note || seed?.note || ""),
    [when, D] = useS(old?.date || date),
    // A new expense defaults to the trip under way, except a fixed bill:
    // rent paid while travelling is still rent, in NT$, from the budget.
    [tid, T] = useS(
      old?.trip ||
        trip ||
        (!old && !fixedLine ? tripFor(s, date)?.id : "") ||
        "",
    ),
    [fund, F] = useS(
      old?.fund ||
        (s.trips.find((t) => t.id === tid)?.business
          ? "Allowance"
          : "Personal"),
    ),
    [cc, C] = useS(
      old?.currency || s.trips.find((t) => t.id === tid)?.currency || "TWD",
    ),
    [fx, R] = useS(old?.rate || s.fx?.[cc] || ""),
    [projectcat, H] = useS(old?.detail || "Food"),
    [split, L] = useS(!!old?.split),
    [second, Z] = useS(old?.split?.cat || ""),
    [part, J] = useS(old?.split?.amount || "");
  let tripInfo = s.trips.find((t) => t.id === tid),
    val = cc === "TWD" ? +amount : Math.round(amount * fx),
    expenseMonth = calc(s, when || date),
    cats = expenseMonth.lines.filter(
      (x) =>
        x.active &&
        !x.hiddenFromManualEntry &&
        ["fixed", "cap", "expense_only"].includes(x.ruleType),
    ),
    rules = businessTripCategoryRules();
  const chooseTrip = (t) => {
    const selected = t;
    T(t);
    let cur = s.trips.find((x) => x.id === t)?.currency || "TWD";
    C(cur);
    R(s.fx?.[cur] || "");
    F(
      s.trips.find((t) => t.id === selected)?.business
        ? "Allowance"
        : "Personal",
    );
    H("Food");
    if (!selected) toggleTrips(false);
    L(false);
  };
  const submit = () =>
    commit(
      (x) => {
        if (old) {
          removeRow(x, old, true);
          if (old.parent) throw Error("Edit the parent expense instead.");
        }
        if (
          split &&
          (!cats.some((c) => c.id === second) ||
            +part <= 0 ||
            +part >= val ||
            second === pick)
        )
          throw Error(
            "Choose a different category and a smaller split amount.",
          );
        if (!cats.find((c) => c.id === pick))
          throw Error("Select an active category.");
        const bucket =
          pick === "travel-expense"
            ? "travel"
            : pick === "equipment-purchase"
              ? "equipment"
              : null;
        let available = bucket ? balances(x, month(when)).buckets[bucket] : 0;
        let r = {
          bucket:
            bucket && !split && fund === "Personal" && available >= val
              ? bucket
              : null,
          id: old?.id || id(),
          date: when,
          type: "expense",
          cat: pick,
          amount: val,
          from: acc,
          note,
          trip: tid,
          detail: tid ? projectcat : "",
          fund: tid ? fund : "Personal",
          original: +amount,
          currency: cc,
          rate: cc === "TWD" ? 1 : +fx,
          split: split ? { cat: second, amount: +part } : null,
        };
        if (old?.legacyReserve) r.legacyReserve = old.legacyReserve;
        post(x, r);
        if (seed?.booking) {
          const paid = x.trips
            .find((v) => v.id === seed.trip)
            ?.bookings?.find((b) => b.id === seed.booking);
          if (paid) {
            paid.row = r.id;
            paid.paidOn = r.date;
            paid.booked = true;
          }
        }
        if (old) covered(x);
        x.prefs.pay = acc;
        if (cc !== "TWD") (x.fx ??= {})[cc] = +fx;
      },
      (x) => {
        let left = split ? "" : leftAfter(x, when, pick);
        return nt(val) + " recorded" + (left ? " · " + left : "");
      },
    );
  const choose = (key) => {
    K(key);
    if (key === second) Z("");
  };
  const details = (
    <>
      {" "}
      <div class="formpair">
        <Field
          label="When"
          v={when}
          type="date"
          min={START}
          max={END}
          required
          set={D}
        />
        <Field label="Note" v={note} set={V} placeholder="Optional" />
      </div>
      {!tid && !showTrips ? (
        <B onClick={() => toggleTrips(true)}>Link a trip or project</B>
      ) : (
        <>
          <small>Trip or project</small>
          <Chips
            opts={[["", "Everyday"], ...s.trips.map((t) => [t.id, t.name])]}
            v={tid}
            set={chooseTrip}
          />
        </>
      )}
      {tid ? (
        <>
          <small>Funding</small>
          <Chips
            opts={[
              "Personal",
              "Allowance",
              "Reimbursable",
              "Company",
              "Deposit",
            ]}
            v={fund}
            set={F}
          />
          <small>Trip category · {projectcat}</small>
          <TripItems
            key={tid}
            v={projectcat}
            set={(v) => {
              H(v);
              if (tripInfo.business)
                F(
                  rules.find((r) => r.name === v)?.treatment === "exact"
                    ? "Reimbursable"
                    : "Allowance",
                );
            }}
            opts={
              tripInfo.business ? rules.map((r) => r.name) : PROJECT_CATEGORIES
            }
          />
          <small>Currency</small>
          <Chips
            v={cc}
            opts={["TWD", "EUR", "USD", "ETB", "GBP", "CHF", "JPY"]}
            set={(v) => {
              C(v);
              R(s.fx?.[v] || "");
            }}
          />
          {cc !== "TWD" && (
            <>
              <Amount
                label={"NT$ per " + cc}
                min=".000001"
                step="any"
                inputMode="decimal"
                v={fx}
                set={R}
              />
              <b>{nt(val)} · confirm against your payment</b>
            </>
          )}
        </>
      ) : (
        <>
          <B onClick={() => L(!split)}>
            {split ? "Remove split" : "+ Split between categories"}
          </B>
          {split && (
            <>
              <Picker
                m={expenseMonth}
                label="Second category"
                items={cats.filter(
                  (c) => c.id !== pick && c.ruleType === "cap",
                )}
                chosen={second}
                set={Z}
              />
              <Amount v={part} set={J} label="Amount for second category" />
            </>
          )}
        </>
      )}
    </>
  );
  return (
    <Form
      label={old ? "Save changes" : "Save expense"}
      disabled={!pick || (split && !second)}
      submit={submit}
    >
      {redesign && cc === "TWD" ? (
        <Transaction kind="expense" value={amount} set={A}>
          <Picker items={cats} m={expenseMonth} chosen={pick} set={choose} />
          <div class="txnRecent">
            {[
              ...new Set([
                cats.find((c) => c.id === pick),
                ...recentCats(s, cats),
              ]),
            ]
              .filter(Boolean)
              .slice(0, 4)
              .map((c) => (
                <button
                  type="button"
                  aria-pressed={pick === c.id}
                  onClick={() => choose(c.id)}
                >
                  {c.name}
                </button>
              ))}
          </div>
          <div class="txnOptions">
            <Choice
              label="Payment account"
              value={acc}
              set={P}
              options={[
                ...s.accounts.map((v) => [v.id, v.name]),
                ["card", "Credit card"],
              ]}
            />
            <More
              label={
                tid ? "Trip details" : note ? "Edit note" : "Add note & details"
              }
              open={!!tid || !!old}
            >
              {details}
            </More>
          </div>
        </Transaction>
      ) : (
        <>
          {" "}
          <Picker
            items={cats}
            m={expenseMonth}
            chosen={pick}
            set={(key) => {
              K(key);
              if (key === second) Z("");
            }}
          />
          <Amount
            v={amount}
            set={A}
            label={"Amount · " + (cc === "TWD" ? "NT$" : cc)}
            min={cc === "TWD" ? 1 : 0.01}
            step={cc === "TWD" ? 1 : 0.01}
            inputMode="decimal"
          />
          <Pay v={acc} set={P} card />
          {details}
        </>
      )}
    </Form>
  );
}
function CategorySettings() {
  let { s, edit, commit, tell } = use(),
    [name, Nm] = useS(""),
    [type, T] = useS("cap"),
    [list, I] = useS(null),
    [group, change] = useS("other"),
    // The item being edited, and the edits not yet saved.
    [sel, Sel] = useS(null),
    [draft, Draft] = useS({});
  const typeName = {
    cap: "Flexible",
    fixed: "Fixed bill",
    expense_only: "Expense only",
  };
  const archive = (c) =>
    edit(
      (x) => {
        if (
          c.active &&
          (Object.values(shares).includes(c.id) ||
            c.id in events ||
            c.id in annual ||
            c.id in utility)
        )
          throw Error("This item supports a shared or scheduled budget.");
        if (
          c.active &&
          x.rows.some((r) => r.cat === c.id || r.split?.cat === c.id)
        )
          throw Error("Keep categories used by existing entries.");
        x.cats.find((a) => a.id === c.id).active = !c.active;
      },
      c.active ? c.name + " archived" : c.name + " restored",
    );
  return (
    <>
      <Form
        label="Add item"
        submit={() => {
          let n = name.trim();
          if (
            !n ||
            s.cats.some((c) => c.name.toLowerCase() === n.toLowerCase())
          )
            throw Error("Choose a unique name.");
          return commit((x) =>
            x.cats.push({
              id: id(),
              name: n,
              ruleType: type,
              parent: group,
              defaultAmount: 0,
              active: true,
              sort: x.cats.length + 200,
            }),
          );
        }}
      >
        <small>Choose a category to add or organize items</small>
        <div class="pickGrid">
          {groups.map((g) => (
            <Btn
              cls="pickGroup"
              aria-pressed={group === g.id}
              onClick={() => change(g.id)}
            >
              <Emblem kind={g.id} />
              {g.title}
            </Btn>
          ))}
        </div>
        <Field label="New item" v={name} set={Nm} required />
        <Chips
          opts={[
            ["cap", "Flexible"],
            ["fixed", "Fixed bill"],
            ["expense_only", "Expense only"],
          ]}
          v={type}
          set={T}
        />
      </Form>
      <label>
        Copy categories from a Wealth OS backup
        <input
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            try {
              let f = e.target.files[0];
              if (f) I(definitions(JSON.parse(await f.text()), s.cats));
            } catch (e) {
              tell(e.message);
            }
          }}
        />
      </label>
      <small>
        Only new names, types and status. No balances, amounts or entries.
      </small>
      {list && (
        <>
          <p>
            {list.length} additions · {list.map((x) => x.name).join(", ")}
          </p>
          {!!list.length && (
            <Big
              onClick={() =>
                commit((x) =>
                  x.cats.push(...list.map((c) => ({ ...c, parent: group }))),
                )
              }
            >
              Add categories
            </Big>
          )}
        </>
      )}
      <h3 class="listhead">
        Items in {groups.find((g) => g.id === group).title}
      </h3>
      <small>Tap an item to rename it, change its type or archive it.</small>
      {s.cats
        .filter((c) => parent(c).id === group)
        .filter(
          (c) =>
            !c.hiddenFromManualEntry &&
            ["fixed", "cap", "expense_only"].includes(c.ruleType),
        )
        .map((c) => (
          <Fragment key={c.id}>
            <Row
              cls={sel === c.id ? "chosen" : ""}
              title={c.name}
              sub={typeName[c.ruleType] + (c.active ? "" : " · Archived")}
              end={
                sel === c.id ? <ChevronDown size={16} /> : <Pencil size={15} />
              }
              click={() => {
                Sel(sel === c.id ? null : c.id);
                Draft({
                  name: c.name,
                  ruleType: c.ruleType,
                  parent: parent(c).id,
                });
              }}
            />
            {sel === c.id && (
              <div class="catedit">
                <Field
                  label="Name"
                  v={draft.name}
                  set={(v) => Draft({ ...draft, name: v })}
                />
                {ruled(c.id) ? (
                  <small>
                    {typeName[c.ruleType]} · its type stays, because its budget
                    follows a shared or scheduled rule.
                  </small>
                ) : (
                  <>
                    <small>Type</small>
                    <Chips
                      opts={Object.entries(typeName)}
                      v={draft.ruleType}
                      set={(v) => Draft({ ...draft, ruleType: v })}
                    />
                  </>
                )}
                {own(c.id) && (
                  <label>
                    Group
                    <select
                      value={draft.parent}
                      onChange={(e) =>
                        Draft({ ...draft, parent: e.target.value })
                      }
                    >
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.title}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <small>
                  A change applies to this month and every month not yet closed.
                  Amounts are set in Money → Budgets.
                </small>
                <div class="pills">
                  <B
                    cls="solid"
                    disabled={
                      draft.name?.trim() === c.name &&
                      draft.ruleType === c.ruleType &&
                      draft.parent === parent(c).id
                    }
                    onClick={() => {
                      edit(
                        (x) =>
                          void changeCategory(x, c.id, {
                            name: draft.name,
                            ruleType: draft.ruleType,
                            ...(own(c.id) ? { parent: draft.parent } : {}),
                          }),
                        "Item saved",
                      );
                      if (own(c.id) && draft.parent !== group)
                        change(draft.parent);
                    }}
                  >
                    Save changes
                  </B>
                  <B onClick={() => archive(c)}>
                    {c.active ? "Archive" : "Restore"}
                  </B>
                </div>
              </div>
            )}
          </Fragment>
        ))}
    </>
  );
}
// "Other income" is one choice with a switch. It is stored under the name it
// always had, earned or not, so earlier entries and the tithe rule are
// unchanged.
const OTHER_INCOME = ["Other earned income", "Other Income"];
// The prompt for a salary that is due: next month's in the closing days of a
// month, this month's otherwise. It opens the income sheet on that month.
function PayDue({ today = false }) {
  const { s, date, open, viewing } = use(),
    day = fy(date),
    p = viewing ? null : salaryDue(s, day);
  if (!p) return null;
  const ahead = p !== month(day),
    go = () => open(monthName(p) + " salary", Income, { per: p }),
    sub = ahead
      ? "Paid in the last " +
        PAY_WINDOW +
        " days of " +
        monthName(month(day)) +
        ", it counts toward " +
        monthName(p)
      : monthName(p) + " is running on your expected salary until you do";
  return today ? (
    <Box cls="paynow">
      <Row
        title={"Enter " + monthName(p) + " salary"}
        icon={Wallet}
        sub={sub}
        click={go}
      />
    </Box>
  ) : (
    <p class="runin paydue">
      {ahead
        ? monthName(p) + " salary. " + sub + "."
        : monthName(p) + " salary is not recorded yet."}
      <B onClick={go}>Enter {monthName(p)} salary</B>
    </p>
  );
}
function Income({ per }) {
  const { s, date, commit, redesign } = use(),
    m = calc(s, date),
    // What the day says a salary is for, and whether that is another month.
    rule = salaryMonth(date),
    here = month(date);
  let [cat, K] = useS("Salary"),
    [forM, F] = useS([here, rule].includes(per) ? per : rule),
    [a, A] = useS(s.prefs.salary),
    [from, P] = useS("salary"),
    // null follows the suggestion; once typed in, the field is the user's,
    // and an emptied field means nothing to savings.
    [save, S] = useS(null),
    [note, Y] = useS("");
  // Only a salary follows the pay-day rule; anything else is for the month
  // it arrives in.
  const period = cat === "Salary" && forM !== here ? forM : undefined,
    // A salary for next January, before that year is started: its savings
    // are for that year's goal, which is not set yet.
    nextYear = !!period && +period.slice(0, 4) !== YEAR,
    // The day the suggestion is worked out for: within the month it funds.
    at = period && !nextYear ? period + "-01" : date,
    est = nextYear ? 0 : suggest(s, at, cat, +a);
  let t = earnType(cat) ? Math.round(a * 0.1) : 0,
    w = cat === "Salary",
    n = save == null ? est : +save,
    hasSalaryForM =
      w &&
      s.rows.some(
        (r) =>
          r.type === "income" && r.cat === "Salary" && budgetMonth(r) === forM,
      );
  const incomePeriod = (
      <>
        {" "}
        {OTHER_INCOME.includes(cat) && (
          <Row
            title="Earned income"
            sub="On for money you earned, which sets a tenth aside as tithe. Off for anything else."
            click={() => K(OTHER_INCOME[earnType(cat) ? 1 : 0])}
            end={<Mark on={earnType(cat)} />}
          />
        )}
        {w && rule !== here && (
          <div class="payfor">
            <small>Received {stamp(date)} · counts toward</small>
            <Chips
              v={forM}
              set={(v) => {
                F(v);
                S(null);
              }}
              opts={[
                [rule, monthName(rule)],
                [here, monthName(here)],
              ]}
            />
            <small>
              A salary paid in the last {PAY_WINDOW} days of a month is for the
              month ahead. The money is in your account from today
              {nextYear
                ? "; its tithe and savings count once " +
                  period.slice(0, 4) +
                  " is started."
                : "; its tithe, savings and budget belong to " +
                  monthName(forM) +
                  "."}
            </small>
          </div>
        )}
      </>
    ),
    allocationFields = (
      <>
        {" "}
        <Row
          title={earnType(cat) ? "Tithe · 10%" : "Not earned income"}
          end={nt(t)}
        />
        <Amount min="0" v={save ?? n} set={S} label="To savings" />
        {earnType(cat) && (
          <small>
            Dynamic estimate · {nt(est)} after bills, spending limits and the
            operating buffer.
          </small>
        )}
        <small>
          Allocations protect money inside your accounts. Move money only when
          your bank transfer happens.
        </small>
        <Row title="Left after allocation" end={nt(a - n - t)} />
        {hasSalaryForM && (
          <p>
            A salary is already recorded for {monthName(forM)}. Confirm only a
            new deposit.
          </p>
        )}
        <Field label="Note" v={note} set={Y} />
      </>
    );
  return (
    <Form
      label={redesign ? "Save income" : "Confirm receipt & allocation"}
      submit={() =>
        commit(
          (x) =>
            post(x, {
              id: id(),
              type: "income",
              date,
              cat,
              from,
              amount: +a,
              save: n,
              ...(period ? { period } : {}),
              note,
            }),
          period ? monthName(period) + " salary recorded" : "Income posted",
        )
      }
    >
      {redesign ? (
        <Transaction kind="income" label="Received · NT$" value={a} set={A}>
          <div class="spread">
            Income source{" "}
            <Choice
              icon="income"
              label="Income source"
              value={OTHER_INCOME.includes(cat) ? "other" : cat}
              set={(v) => {
                K(v === "other" ? OTHER_INCOME[0] : v);
                A(
                  v === "Salary"
                    ? s.prefs.salary
                    : v === "Bonus"
                      ? s.bonus[m.p] || ""
                      : "",
                );
                S(null);
              }}
              options={[
                "Salary",
                "Bonus",
                ...INCOME_TYPES.slice(2)
                  .map((p) => p[1])
                  .filter((n) => !OTHER_INCOME.includes(n)),
                ["other", "Other income"],
              ].map((o) => (Array.isArray(o) ? o : [o, o]))}
            />
          </div>
          {incomePeriod}
          <div class="txnForecast" data-long={a >= 10000000}>
            {earnType(cat) && (
              <span>
                <small>Tithe</small>
                {nt(t)}
              </span>
            )}
            <span>
              <small>Savings</small>
              {nt(n)}
            </span>
            <span>
              <small>Left</small>
              {nt(a - n - t)}
            </span>
          </div>
          {hasSalaryForM && (
            <p>
              A salary is already recorded for {monthName(forM)}. Confirm only a
              new deposit.
            </p>
          )}
          <div class="txnOptions">
            <Choice
              label="Deposit account"
              value={from}
              set={P}
              options={s.accounts.map((c) => [c.id, c.name])}
            />
            <More label="Savings & note">{allocationFields}</More>
          </div>
        </Transaction>
      ) : (
        <>
          <Chips
            v={OTHER_INCOME.includes(cat) ? "other" : cat}
            set={(v) => {
              K(v === "other" ? OTHER_INCOME[0] : v);
              A(
                v === "Salary"
                  ? s.prefs.salary
                  : v === "Bonus"
                    ? s.bonus[m.p] || ""
                    : "",
              );
              S(null);
            }}
            opts={[
              "Salary",
              "Bonus",
              ...INCOME_TYPES.slice(2)
                .map((p) => p[1])
                .filter((n) => !OTHER_INCOME.includes(n)),
              ["other", "Other income"],
            ]}
          />
          {incomePeriod}
          <Amount label="Received · NT$" v={a} set={A} />
          <Pay v={from} set={P} />
          {allocationFields}
        </>
      )}
    </Form>
  );
}
const pots = [
  ["saving", "Annual savings"],

  ["travel", "Travel"],
  ["equipment", "Equipment"],
];
function Move({ mode = "Transfer", parent }) {
  let { s, date, commit, redesign, showMoney } = use(),
    b = balances(s, month(date)),
    [way, W] = useS(mode),
    [from, F] = useS("salary"),
    [to, T] = useS("saving"),
    [a, A] = useS(
      parent
        ? pending(s, parent)
        : mode === "Tithe"
          ? b.tithe
          : mode === "Card"
            ? b.unpaid
            : "",
    ),
    [note, Bn] = useS("");
  const virt = ["Reserve", "Release"].includes(way);
  const direct = redesign && !parent && way === "Transfer";
  const accounts = s.accounts.map((c) => [c.id, c.name]);
  const other = (v) => accounts.filter(([id]) => id !== v);
  const changeWay = (v) => {
    W(v);
    A(v === "Tithe" ? b.tithe : v === "Card" ? b.unpaid : "");
    T(v === "Transfer" ? other(from)[0]?.[0] || "" : "saving");
  };

  return (
    <Form
      label={
        direct
          ? to === "cash"
            ? "Save withdrawal"
            : "Save transfer"
          : parent
            ? "Record settlement"
            : "Confirm · " + moveNames[way]
      }
      submit={() =>
        commit((x) => {
          let type = parent
            ? "recover"
            : way === "Tithe"
              ? "tithe"
              : virt
                ? "allocate"
                : "transfer";
          post(x, {
            type,
            id: id(),
            date,
            from,
            to: way === "Card" ? "card" : to,
            amount: way === "Release" ? -a : +a,
            note,
            parent,
            cat: way,
          });
        })
      }
    >
      {direct ? (
        <Transaction
          kind="move"
          source={from}
          destination={to}
          value={a}
          set={A}
        >
          <div class="txnTransfer">
            <div>
              <small>From</small>
              <Choice
                label="Transfer from"
                value={from}
                set={(id) => {
                  if (to === id) T(from);
                  F(id);
                }}
                options={accounts}
              />
              {showMoney && <small>{nt(b.a[from])}</small>}
            </div>
            <button
              type="button"
              aria-label="Swap accounts"
              onClick={() => {
                F(to);
                T(from);
              }}
            >
              <Glyph name="transfer" size={18} />
            </button>
            <div>
              <small>To</small>
              <Choice
                label="Transfer to"
                value={to}
                set={T}
                options={other(from)}
              />
              {showMoney && <small>{nt(b.a[to])}</small>}
            </div>
          </div>
          <div class="txnOptions">
            {accounts.some(([k]) => k === "cash") && (
              <button
                type="button"
                disabled={from === "cash" && accounts.length < 2}
                onClick={() => {
                  if (from === "cash") F(to);
                  T("cash");
                }}
              >
                <Glyph name="Money" size={17} />
                {to === "cash" ? "Cash withdrawal" : "Withdraw cash"}
              </button>
            )}
            <More label="Note & options">
              <Chips v={way} set={changeWay} opts={Object.entries(moveNames)} />
              <Field label="Note" v={note} set={Bn} />
            </More>
          </div>
        </Transaction>
      ) : (
        <>
          {" "}
          {!parent && (
            <Chips
              v={way}
              set={(v) => {
                W(v);
                A(v === "Tithe" ? b.tithe : v === "Card" ? b.unpaid : "");
                T("saving");
              }}
              opts={Object.entries(moveNames)}
            />
          )}
          <p>
            {parent
              ? "Money returned for a pending expense"
              : {
                  Transfer:
                    "Move money from one account to another. Savings do not change.",
                  Reserve:
                    "Set free cash aside for a purpose, such as savings.",
                  Release: "Take money back out of a purpose into free cash.",
                  Tithe: "Held for church · " + nt(b.tithe),
                  Card: "Owed on the card · " + nt(b.unpaid),
                }[way]}
          </p>
          <Amount v={a} set={A} />
          {virt ? (
            <Chips
              opts={
                way === "Release" && b.reserve > 0
                  ? [...pots, ["reserve", "Past utility balance"]]
                  : pots
              }
              v={to}
              set={T}
            />
          ) : (
            <Pay v={from} set={F} />
          )}
          {way === "Transfer" && !parent && (
            <>
              <small>Destination</small>
              <Chips
                v={to}
                set={T}
                opts={s.accounts
                  .filter((c) => c.id !== from)
                  .map((c) => [c.id, c.name])}
              />
            </>
          )}
          <Field label="Note" v={note} set={Bn} />
        </>
      )}
    </Form>
  );
}
function itemTitle(c) {
  return c.id === "dining" ? "Dining with friends" : c.name;
}
function detail(s, m, c, hide = false) {
  const showN = (v) => (hide ? "••••" : N(v)),
    showNt = (v) => (hide ? "NT$••••" : nt(v));
  if (c.id in events || c.id in annual)
    return (
      showN(annualSpent(s, c.id, m.p)) +
      " / " +
      showN(annualBudget(s, c.id)) +
      " this year"
    );
  if (c.id in shares) {
    const pool = m.lines.find((x) => x.id === shares[c.id]);
    return pool
      ? pool.name +
          " · " +
          showNt(Math.abs(pool.remaining)) +
          (pool.remaining < 0 ? " over" : " left")
      : "Shared budget";
  }
  if (c.id in utility && !c.budgetAmount)
    return c.actual ? showNt(c.actual) + " paid" : "No bill planned";
  if (c.ruleType === "percentage") return "10% of earned income";
  if (c.ruleType === "buffer") return "Held until month close";
  if (c.ruleType === "expense_only") return "As needed";
  return c.budgetAmount
    ? showNt(Math.abs(c.remaining)) + (c.remaining < 0 ? " over" : " left")
    : "No limit set";
}
function Picker({ m, items, chosen, set, label = "Category" }) {
  const { s, redesign } = use(),
    [page, to] = useS(chosen ? "selected" : ""),
    picked = items.find((c) => c.id === chosen),
    box = useRef();
  const menu = page === "selected" && picked,
    active = groups.find((g) => g.id === page);
  function turn(next) {
    to(next);
    requestAnimationFrame(() => {
      const el = box.current;
      if (!el) return;
      const wrap = el.closest("dialog");
      if (
        wrap &&
        el.getBoundingClientRect().top < wrap.getBoundingClientRect().top + 72
      )
        wrap.scrollTop +=
          el.getBoundingClientRect().top -
          wrap.getBoundingClientRect().top -
          84;
      if (next === "selected" && label === "Category") {
        const input = wrap?.querySelector("input[type=number]");
        if (input && !input.value) {
          input.focus({ preventScroll: true });
          return;
        }
      }
      el.querySelector("button")?.focus({ preventScroll: true });
    });
  }
  if (menu)
    return (
      <div ref={box}>
        <Btn
          cls="receipt"
          title={"Change " + label.toLowerCase()}
          onClick={() => turn(redesign ? "" : parent(picked).id)}
        >
          <Emblem kind={parent(picked).id} />
          <span>
            <small>{parent(picked).title}</small>
            <b>{itemTitle(picked)}</b>
          </span>
          {redesign ? (
            <>
              <small>{detail(s, m, picked)}</small>
              <Glyph name="grid" size={17} />
            </>
          ) : (
            <strong>Change</strong>
          )}
        </Btn>
      </div>
    );
  return (
    <div class={label === "Category" ? "picker choosing" : "picker"} ref={box}>
      {active ? (
        <div class="openGroup" key={active.id}>
          <div class="groupHead">
            <B onClick={() => turn("")}>
              <ChevronLeft size={16} />
              All categories
            </B>
            <b>{active.title}</b>
            <Emblem kind={active.id} />
          </div>
          {nested(groupItems(active, items)).map(({ c, pool }) => (
            <Btn
              title={itemTitle(c)}
              key={c.id}
              cls={"leaf " + (pool ? "under" : "")}
              aria-pressed={c.id === chosen}
              onClick={() => {
                set(c.id);
                turn("selected");
              }}
            >
              <span>{itemTitle(c)}</span>
              <small>{pool ? "from " + pool.name : detail(s, m, c)}</small>
              {c.id === chosen ? (
                <Check size={17} />
              ) : (
                <ChevronRight size={15} />
              )}
            </Btn>
          ))}
        </div>
      ) : (
        <>
          <div class="spread">
            <b>{label}</b>
            {picked && (
              <B onClick={() => turn("selected")}>Keep {picked.name}</B>
            )}
          </div>
          <div class="pickGrid" key="all">
            {groups
              .filter((g) => groupItems(g, items).length)
              .map((g) => (
                <Btn
                  title={g.title}
                  key={g.id}
                  cls="pickGroup"
                  onClick={() => turn(g.id)}
                >
                  <Emblem kind={g.id} />
                  <span>{g.title}</span>
                </Btn>
              ))}
          </div>
        </>
      )}
    </div>
  );
}
// A group's lines with each shared item straight after the line whose budget
// it draws on, so the list reads as budgets with their items beneath.
function nested(lines) {
  const under = (c) => lines.find((l) => l.id === shares[c.id]);
  return lines
    .filter((c) => !under(c))
    .flatMap((c) => [
      { c, pool: null },
      ...lines
        .filter((x) => shares[x.id] === c.id)
        .map((x) => ({ c: x, pool: c })),
    ]);
}
// The category list. On Overview it answers "what have I spent, what is
// left": tap a group for its items and to record an expense. With `plan` it
// is the Budgets page: what each group is planned at, tap to change it.
function MonthlyPlanner() {
  return (
    <Planner
      env={use()}
      Form={Form}
      Chips={Chips}
      itemTitle={itemTitle}
      nt={nt}
    />
  );
}
function Budget({ plan = false, group = "" }) {
  const { s, date, open, edit, showMoney, dark, redesign } = use(),
    m = calc(s, date),
    [active, to] = useS(group),
    locked = s.closed[m.p];
  const editable = (lines) =>
    lines.some(
      (l) =>
        (l.ruleType !== "percentage" &&
          l.ruleType !== "expense_only" &&
          !shares[l.id]) ||
        l.id in events,
    );
  return (
    <Box cls={"groupBudget " + (plan ? "planning" : "")}>
      <Heading title={plan ? "Planned by category" : "Monthly budget"}>
        {!plan && (
          <B onClick={() => open("Manage categories", CategorySettings)}>
            Manage
          </B>
        )}
      </Heading>
      {redesign && plan && !locked && (
        <Big onClick={() => open("Monthly planner", MonthlyPlanner)}>
          Monthly planner <ArrowRight size={17} />
        </Big>
      )}
      {plan && (
        <div class="pills planacts">
          <B onClick={() => open("Manage categories", CategorySettings)}>
            Manage categories
          </B>
          {!locked && (
            <B onClick={() => open("Billing months", Cycles)}>Billing months</B>
          )}
        </div>
      )}
      <div class="ledgerTitle">
        <span>Categories</span>
        <span>{plan ? "Planned · NT$" : "Spent / planned · NT$"}</span>
      </div>
      {groups
        .filter((g) => !group || g.id === group)
        .map((g) => {
          const lines = groupItems(g, m.lines).filter(
            (l) => !l.hiddenFromManualEntry,
          );
          if (!lines.length) return null;
          const visible = active === g.id,
            sumup = groupSummary(s, m, lines),
            count = lines.length + (lines.length === 1 ? " item" : " items"),
            hide = g.id === "faith" && !showMoney;
          const money = (n) => (hide ? "••••" : N(n)),
            moneyNt = (n) => (hide ? "NT$••••" : nt(n));
          if (plan) {
            const can = !locked && editable(lines),
              Tap = can ? Btn : "div",
              yearlyPlan = sum(lines.filter(yearly), (l) =>
                annualBudget(s, l.id),
              );
            return (
              <div class="ledgerGroup" key={g.id}>
                <Tap
                  {...(can
                    ? {
                        cls: "parentRow",
                        title: "Edit " + g.title + " budget",
                        onClick: () =>
                          open(g.title, BudgetEditor, { group: g }),
                      }
                    : { class: "parentRow" })}
                >
                  <Emblem kind={g.id} />
                  <span class="ledgerName">
                    <b>{g.title}</b>
                    <small>
                      {count}
                      {yearlyPlan > 0
                        ? " · " + money(yearlyPlan) + " yearly"
                        : ""}
                      {!can && !locked ? " · set by income" : ""}
                    </small>
                  </span>
                  <span class="ledgerNumbers">
                    <b>{money(sumup.limit)}</b>
                  </span>
                  {can ? <Pencil size={15} /> : <span class="nochev" />}
                </Tap>
              </div>
            );
          }
          return (
            <div
              class={"ledgerGroup " + (visible ? "expanded" : "")}
              key={g.id}
            >
              <Btn
                cls="parentRow"
                title={g.title}
                aria-expanded={visible}
                onClick={(event) => {
                  const el = event.currentTarget;
                  to(visible ? "" : g.id);
                  if (!visible)
                    requestAnimationFrame(() => {
                      // Under the top bar, which is taller on a notched phone.
                      const bar =
                        document
                          .querySelector("#almanac27 .controlbar")
                          ?.getBoundingClientRect().bottom ?? 46;
                      if (
                        el.getBoundingClientRect().top < bar + 10 ||
                        el.getBoundingClientRect().bottom > innerHeight - 215
                      )
                        el.scrollIntoView({
                          block: "start",
                          behavior: matchMedia(
                            "(prefers-reduced-motion: reduce)",
                          ).matches
                            ? "instant"
                            : "smooth",
                        });
                    });
                }}
              >
                <Emblem kind={g.id} />
                <span class="ledgerName">
                  <b>{g.title}</b>
                  <small class={sumup.over > 0 ? "overnote" : ""}>
                    {sumup.over > 0
                      ? "Over by " + money(Math.round(sumup.over))
                      : count}
                    {sumup.extra > 0
                      ? " · +" + money(sumup.extra) + " yearly"
                      : ""}
                  </small>
                </span>
                <span class={"ledgerNumbers " + (sumup.over > 0 ? "over" : "")}>
                  <b>{money(sumup.paid)}</b> / {money(sumup.limit)}
                </span>
                <ChevronRight class="chev" size={16} />
                {dark && !hide && sumup.limit > 0 && (
                  <i
                    class={"rowmeter" + (sumup.over > 0 ? " over" : "")}
                    style={{
                      "--p":
                        Math.min(100, (100 * sumup.paid) / sumup.limit) + "%",
                    }}
                  />
                )}
              </Btn>
              {visible && (
                <div class="openGroup">
                  {/* The actions lead the group: at its foot they sat below
                    the fold, behind the tab bar, and went unnoticed. */}
                  {!locked && editable(lines) && (
                    <div class="groupFoot lead">
                      <B
                        onClick={() =>
                          open(g.title, BudgetEditor, { group: g })
                        }
                      >
                        <Pencil size={14} />
                        Edit budget amounts
                      </B>
                    </div>
                  )}
                  {nested(lines).map(({ c, pool }) => {
                    const manual =
                        !redesign &&
                        ["fixed", "cap", "expense_only"].includes(c.ruleType),
                      v = c.ruleType === "percentage" ? m.paid : c.actual;
                    const key = shares[c.id],
                      target = key ? m.lines.find((l) => l.id === key) : c;
                    const amt = key
                      ? pool
                        ? ""
                        : "of " + moneyNt(target?.budgetAmount || 0)
                      : yearly(c)
                        ? v
                          ? moneyNt(v)
                          : ""
                        : c.ruleType === "expense_only"
                          ? moneyNt(v)
                          : money(v) + " / " + money(c.budgetAmount);
                    const over =
                      lineOver(s, m, c) > 0 || (key && target?.remaining < 0);
                    const Tap = manual && !locked ? Btn : "div";
                    const kind =
                      "itemBudget " +
                      (pool ? "under " : "") +
                      (over ? "over" : "");
                    const row = (
                      <Tap
                        key={c.id}
                        {...(manual && !locked
                          ? {
                              cls: kind,
                              title: "Record " + itemTitle(c),
                              onClick: () =>
                                open("Add expense", Expense, { cat: c.id }),
                            }
                          : { class: kind })}
                      >
                        <span>
                          <b>{itemTitle(c)}</b>
                          <small>
                            {pool ? "From " + pool.name : detail(s, m, c, hide)}
                          </small>
                        </span>
                        <span>{amt}</span>
                        {manual && !locked && <Plus size={15} />}
                      </Tap>
                    );
                    // A bill paid for less than planned would otherwise keep
                    // the difference waiting all month.
                    const under =
                      !locked &&
                      c.ruleType === "fixed" &&
                      c.actual > 0 &&
                      c.remaining > 0;
                    return under ? (
                      <Fragment key={c.id}>
                        {row}
                        <div class="groupFoot settle">
                          <small>
                            {moneyNt(c.remaining)} of this bill is still
                            planned.
                          </small>
                          <B
                            onClick={() =>
                              edit(
                                (x) =>
                                  void ((x.budgets[m.p] ??= {})[c.id] =
                                    c.actual),
                                hide
                                  ? itemTitle(c) + " settled"
                                  : itemTitle(c) +
                                      " settled at " +
                                      nt(c.actual),
                              )
                            }
                          >
                            <Check size={14} />
                            Paid in full
                          </B>
                        </div>
                      </Fragment>
                    ) : (
                      row
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
    </Box>
  );
}
function Cycles() {
  const { s, commit } = use(),
    [cycles, set] = useS(s.prefs.cycle || {});
  return (
    <Form
      label="Save billing months"
      submit={() =>
        commit((x) => {
          x.prefs.cycle = cycles;
        })
      }
    >
      <p>
        Choose the months you pay each bill. January starts the default cycle.
        Edited amounts override the schedule.
      </p>
      {Object.keys(utility).map((k) => (
        <>
          <b>
            {s.cats.find((c) => c.id === k).name} ·{" "}
            {nt(s.prefs.rates.utility[k])}
          </b>
          <Chips
            v={cycles[k] ?? 1}
            set={(n) => set({ ...cycles, [k]: n })}
            opts={[
              [1, "Jan · Mar · May · Jul · Sep · Nov"],
              [0, "Feb · Apr · Jun · Aug · Oct · Dec"],
            ]}
          />
        </>
      ))}
      <p>
        Electricity rises to {nt(s.prefs.rates.summer)} in{" "}
        {cycles["electricity-bill"] === 0
          ? "June and August"
          : "July and September"}
        .
      </p>
    </Form>
  );
}
function BudgetEditor({ group }) {
  const { s, date, commit, redesign } = use(),
    m = calc(s, date);
  const cats = groupItems(group, m.lines).filter(
    (l) =>
      !shares[l.id] &&
      l.ruleType !== "percentage" &&
      (l.ruleType !== "expense_only" || l.id in events),
  );
  const original = Object.fromEntries(
    cats.map((c) => [c.id, c.id in events ? planned(s, c.id) : c.budgetAmount]),
  );
  const [v, V] = useS(original),
    [all, A] = useS(false);
  return (
    <Form
      label="Save budget"
      submit={() =>
        commit((x) => {
          if (x.closed[m.p]) throw Error("Reopen the month before editing.");
          if (redesign) {
            const changes = Object.fromEntries(
              cats
                .filter((c) => !(c.id in events) && +v[c.id] !== original[c.id])
                .map((c) => [c.id, v[c.id]]),
            );
            if (Object.keys(changes).length) {
              const next = planDraft(x, date, changes, undefined, all);
              if (next.error) throw Error(next.error);
              x.budgets = next.budgets;
            }
          }
          for (let c of cats) {
            const k = c.id;
            if (+v[k] === original[k]) continue;
            if (k in events) {
              (x.prefs.special ??= {})[k] = +v[k];
              continue;
            }
            if (redesign) continue;
            for (
              let j = +m.p.slice(5);
              j <= (all && !(k in utility) ? 12 : +m.p.slice(5));
              j++
            ) {
              const p = month(dFrom(j));
              if (!x.closed[p]) (x.budgets[p] ??= {})[k] = +v[k];
            }
          }
        })
      }
    >
      <Chips
        v={all}
        set={A}
        opts={[
          [false, "This month"],
          [true, "Through December"],
        ]}
      />
      <small>
        Only edited amounts change. Utility overrides apply to this bill only.
        Annual limits apply to {YEAR}.
      </small>
      {cats.map((c) => (
        <label class="spread">
          {itemTitle(c)}
          {c.id in events ? " · annual" : ""}
          <input
            type="number"
            required
            min="0"
            {...zeroField(v[c.id], true, 0)}
            onInput={(e) => V({ ...v, [c.id]: e.target.value })}
          />
        </label>
      ))}
    </Form>
  );
}

const dFrom = (j) => YEAR + "-" + pad(j) + "-01";
function Rules() {
  const { s, commit, date } = use(),
    [a, A] = useS(s.prefs.salary),
    [t, T] = useS(s.prefs.target),
    [bs, Bs] = useS(s.bonus);
  return (
    <Form
      label="Save forecast"
      submit={() =>
        commit((x) => {
          Object.assign(x.prefs, { salary: +a, target: +t });
          x.bonus = bs;
        })
      }
    >
      <Amount label="Monthly take-home salary" v={a} set={A} min="0" />
      <small>
        Payday savings are calculated from your income and obligations each
        month.
      </small>
      <Amount label="Annual savings goal" v={t} set={T} />
      <h3>Expected bonuses</h3>
      <p>Change any estimate. These values never post to your accounts.</p>
      {Array.from({ length: 12 }, (_, i) => month(dFrom(i + 1))).map((k) => (
        <label class="spread">
          {stamp(k + "-01", { month: "long" })}
          <input
            type="number"
            min={0}
            {...zeroField(bs[k] ?? 0, false, 0)}
            onInput={(e) => Bs({ ...bs, [k]: +e.target.value })}
          />
        </label>
      ))}
    </Form>
  );
}
// Where the year starts from: every account's balance on January 1, and how
// much of it is already annual savings or tithe still to be given.
function Opening() {
  const { s, commit } = use(),
    locked = Object.keys(s.closed).length > 0,
    [v, V] = useS(Object.fromEntries(s.accounts.map((a) => [a.id, a.value]))),
    [saved, S] = useS(s.openSaved || 0),
    [tithe, T] = useS(s.openTithe || 0),
    o = openingOf(s),
    // A year that follows another starts from that year's closing amounts.
    carried = !runIn(s),
    [kept, K] = useS(o.kept || 0),
    // Carried over and not edited here: owed on the card, and money in pots.
    other =
      (o.unpaid || 0) +
      (o.reserve || 0) +
      (o.held || 0) +
      sum(Object.values(o.buckets || {}));
  const total = sum(Object.values(v), (n) => +n || 0),
    free = total - (+saved || 0) - (+tithe || 0) - (+kept || 0) - other;
  const line = (label, value, set) => (
    <label class="spread">
      {label}
      <input
        type="number"
        inputMode="numeric"
        required
        min="0"
        step="1"
        disabled={locked}
        {...zeroField(value, true, 0)}
        onInput={(e) => set(e.target.value)}
      />
    </label>
  );
  return (
    <Form
      label="Save starting balances"
      disabled={locked}
      submit={() =>
        commit(
          (x) => setOpening(x, { values: v, saved, tithe, kept }),
          "Starting balances saved",
        )
      }
    >
      <p>
        What you hold on January 1, {YEAR}, before any {YEAR} income or
        spending.
        {carried
          ? " These were carried over from where " +
            (YEAR - 1) +
            " ended; change them only to correct a mistake."
          : ""}
      </p>
      <h3>In each account · NT$</h3>
      {s.accounts.map((a) =>
        line(a.name, v[a.id], (n) => V({ ...v, [a.id]: n })),
      )}
      <h3>Already set aside</h3>
      {line(
        carried
          ? "Savings counted toward the " + YEAR + " goal"
          : "Annual savings carried over",
        saved,
        S,
      )}
      {(carried || o.kept > 0) && line("Savings from earlier years", kept, K)}
      {line("Tithe still to give", tithe, T)}
      {other !== 0 && (
        <Row
          title="Also carried over"
          sub="Owed on the card and money in pots"
          end={nt(other)}
        />
      )}
      <Row title="Free to spend or assign" end={nt(free)} />
      <small>
        Savings and tithe are part of the balances above, not money on top of
        them. Nothing here is counted as {YEAR} income.
      </small>
      {locked && (
        <small role="alert" class="hint">
          Starting balances are locked once a month is closed. Reopen the closed
          months to change them.
        </small>
      )}
    </Form>
  );
}
// Nothing may be left paid, given or saved beyond what the ledger holds.
function covered(x) {
  let a = balances(x);
  if (a.unpaid < 0 || a.tithe < 0 || a.saving < 0)
    throw Error("Reverse the dependent payment first.");
}
// replacing: the row is about to be posted again in its edited form, so the
// caller checks the ledger once the new row is in, not while it is missing.
function removeRow(x, r, replacing) {
  if (Object.keys(x.closed).some((k) => k >= month(r.date)))
    throw Error("Reopen affected months first.");
  if (x.rows.some((v) => v.parent === r.id) || r.close)
    throw Error("Undo linked settlements or reopen the month first.");
  x.rows = x.rows.filter((y) => y.id !== r.id);
  if (!replacing) covered(x);
}
function AccountForm({ acc }) {
  let { s, commit, date } = use(),
    [name, X] = useS(acc?.name || ""),
    [a, A] = useS(acc?.value ?? 0),
    [save, S] = useS(s.openSaved || 0);
  return (
    <Form
      label="Save account"
      submit={() =>
        commit((x) => {
          // A closed month fixes the opening amounts, not the list of
          // accounts: a rename or a new empty account is still allowed.
          if (
            Object.keys(x.closed).length &&
            (acc
              ? +a !== +acc.value ||
                (acc.id === "saving" && +save !== +(s.openSaved || 0))
              : +a !== 0)
          )
            throw Error("Opening amounts are locked after closing a month.");
          if (
            !name.trim() ||
            s.accounts.some(
              (o) =>
                o.id !== acc?.id &&
                o.name.toLowerCase() === name.trim().toLowerCase(),
            )
          )
            throw Error("Use a unique account name.");
          if (acc) {
            Object.assign(
              x.accounts.find((t) => t.id === acc.id),
              { name: name.trim(), value: +a },
            );
            if (acc.id === "saving") {
              if (+save > +a)
                throw Error("Reserved savings cannot exceed opening cash.");
              x.openSaved = +save;
            }
          } else x.accounts.push({ name: name.trim(), value: +a, id: id() });
        })
      }
    >
      <Field label="Account name" required v={name} set={X} />
      <Amount label="Opening balance" v={a} set={A} min="0" />
      {acc?.id === "saving" && (
        <Amount
          label="Opening amount assigned to annual savings"
          v={save}
          set={S}
          min="0"
        />
      )}
      <p>
        Starting wealth only. No income or tithe is created. The earlier savings
        estimate stays outside the ledger.
      </p>
    </Form>
  );
}
function Entry({ r }) {
  const { s, open, commit } = use(),
    waiting =
      ["Reimbursable", "Deposit"].includes(r.fund) && pending(s, r.id) > 0;
  return (
    <>
      <h3>{nt(r.amount)}</h3>
      <p>
        {stamp(r.received || r.date)} ·{" "}
        {s.accounts.find((a) => a.id === r.from)?.name || r.from} · {r.note}
      </p>
      {(r.period || r.received) && (
        <p>
          Counts toward {monthName(r.period || month(r.date))}: its tithe,
          savings and budget belong to that month.
        </p>
      )}
      {r.trip && (
        <p>
          {r.detail} · {r.fund} · {r.original} {r.currency}
        </p>
      )}
      {waiting && (
        <Big onClick={() => open("Settlement", Move, { parent: r.id })}>
          Settle {nt(pending(s, r.id))}
        </Big>
      )}
      {r.type === "expense" && (
        <Big onClick={() => open("Edit expense", Expense, { old: r })}>
          Edit expense
        </Big>
      )}
      <Sure
        label="Undo this entry"
        ask="Reverse this entry? Balances and budgets are recalculated."
        yes="Undo entry"
        icon={RotateCcw}
        act={() => commit((x) => removeRow(x, r), "Entry reversed")}
      />
    </>
  );
}
// Plain words for the five ways to move money. The stored value keeps its
// original name, so earlier entries still read correctly.
const moveNames = {
    Transfer: "Between accounts",
    Reserve: "Set aside",
    Release: "Take back",
    Tithe: "Send tithe",
    Card: "Pay card",
  },
  entryNames = {
    income: "Income",
    transfer: "Transfer",
    allocate: "Set aside",
    tithe: "Tithe",
    recover: "Settlement",
    adjust: "Adjustment",
  },
  entryIcons = {
    income: ArrowDownLeft,
    transfer: ArrowRightLeft,
    allocate: Landmark,
    tithe: Landmark,
    recover: RotateCcw,
  };
function Activity({ short = false }) {
  let { s, date, open, go, mask } = use(),
    [q, Q] = useS(""),
    rows = calc(s, date)
      .rows.slice()
      .reverse()
      .sort((a, b) => b.date.localeCompare(a.date));
  if (!short)
    rows = rows.filter((r) =>
      [
        r.type,
        r.cat,
        r.note,
        r.date,
        r.detail,
        r.amount,
        r.from,
        s.cats.find((c) => c.id === r.cat)?.name,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
    );
  return (
    <Box>
      <Heading
        title={short ? "Recent activity" : "Activity"}
        action={
          short
            ? () => go("Money", "Activity")
            : () => savefile("activity.csv", csv(rows), "text/csv")
        }
        label={short ? "All entries" : "Export CSV"}
      />
      {!short && (
        <Field
          label="Search this month"
          v={q}
          set={Q}
          placeholder="Category, note, date, account…"
        />
      )}
      {!rows.length && (
        <p>{q ? "No matches." : "No entries for this month."}</p>
      )}
      {rows.slice(0, short ? 4 : undefined).map((r) => {
        let cat = s.cats.find((c) => c.id === r.cat),
          t =
            r.type === "recover"
              ? "Settlement"
              : cat?.name ||
                moveNames[r.cat] ||
                r.cat ||
                entryNames[r.type] ||
                r.type,
          spend = r.type === "expense" && cat,
          from = s.accounts.find((a) => a.id === r.from)?.name;
        return (
          <Row
            title={t}
            lead={spend ? <Emblem kind={parent(cat).id} /> : null}
            icon={spend ? undefined : entryIcons[r.type] || Wallet}
            cls="entry"
            sub={[
              stamp(r.received || r.date),
              r.period && "for " + monthName(r.period),
              r.received && "for " + monthName(month(r.date)),
              r.note,
              r.fund && r.fund !== "Personal"
                ? r.fund
                : r.type !== "expense"
                  ? entryNames[r.type] || r.type
                  : "",
              from || (r.from === "card" ? "Credit card" : ""),
            ]
              .filter((x, j, all) => x && x !== t && all.indexOf(x) === j)
              .join(" · ")}
            end={r.type === "expense" ? nt(r.amount) : mask(r.amount)}
            click={() => open(t, Entry, { r })}
          />
        );
      })}
    </Box>
  );
}
function csv(rows) {
  return [
    "date,type,category,TWD,note",
    ...rows.map((r) =>
      [r.date, r.type, r.cat, r.amount, r.note]
        .map(
          (v) =>
            '"' +
            String(v ?? "")
              .replace(/^[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    ),
  ].join("\n");
}

function Projection({ full = false }) {
  let { s, date, open, mask, showMoney, reveal, edit, dark } = use(),
    [extra, E] = useS(""),
    q = outlook(s, date, +extra),
    m = calc(s, date),
    a = m.plan,
    p = s.prefs;
  return (
    <Box>
      <Heading
        title="Savings outlook"
        label="Edit plan"
        action={() => open("Savings & income", Rules)}
      />
      <div class="summaryline">
        <span>Saved to date</span>
        <b>{mask(m.bal.saving)}</b>
      </div>
      {showMoney &&
        (dark ? (
          <Gauge
            share={p.target > 0 ? m.bal.saving / p.target : 0}
            sub="of the year's goal"
          />
        ) : (
          <Meter t={p.target} v={m.bal.saving} />
        ))}
      <Row
        title="December prediction"
        sub="After included annual costs"
        end={mask(q.expected)}
      />
      <Row
        title="Monthly capacity"
        sub="After budget and tithe"
        end={mask(a.immediateWealth)}
      />

      {!showMoney && (
        <B cls="wide" onClick={reveal}>
          <Eye size={17} />
          Show amounts
        </B>
      )}
      {full && (
        <>
          <Row title="Goal" end={mask(p.target)} />
          <Row title="Without the family visit or shop" end={mask(q.max)} />
          <h4>Annual commitments</h4>
          <small>
            Tap to include a cost in the forecast. Recorded costs always count.
          </small>
          {Object.keys(events).map((k) => (
            <Row
              title={s.cats.find((c) => c.id === k).name}
              sub={
                mask(planned(s, k)) +
                " · " +
                (s.prefs.included?.[k] === false ? "Excluded" : "Included")
              }
              click={() =>
                edit((x) => {
                  (x.prefs.included ??= {})[k] =
                    x.prefs.included?.[k] === false;
                })
              }
              end={<Mark on={s.prefs.included?.[k] !== false} />}
            />
          ))}
          <Amount
            label="Simulate a withdrawal · NT$"
            min={0}
            required={false}
            v={extra}
            set={E}
          />
          <Row title="After withdrawal" end={mask(q.after)} />
          <Row
            title="Gap to target"
            end={mask(Math.max(0, p.target - q.after))}
          />
          <small>
            Includes saved funds, open budgets, estimated bonuses and 10% tithe.
            The year-end estimate assumes full use of the operating buffer. Any
            unused amount is reviewed at month close.
          </small>
          {showMoney && (
            <div class="forecast">
              {q.forecast.map((f) => (
                <div>
                  <small>{stamp(f.key + "-01", { month: "short" })}</small>
                  <Meter v={f.expected} t={p.target} />
                  <small>{N(f.expected)}</small>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Box>
  );
}
function Giving() {
  let { date, open, mask } = use(),
    { paid, plan, bal } = calc(use().s, date);
  return (
    <Box>
      <Heading
        title="Tithe · 10%"
        action={() => open("Send tithe", Move, { mode: "Tithe" })}
        label="Pay"
      />
      <Row
        title="Reserved this month"
        sub="Earned income only"
        end={mask(paid)}
      />
      <Row title="Planned on salary" end={mask(plan.tithe)} />
      {use().s.openTithe > 0 && (
        <Row
          title={"Carried over from " + (YEAR - 1)}
          sub="Starting balance"
          end={mask(use().s.openTithe)}
        />
      )}
      {contributions(use().s, date)
        .filter((c) => c.tithe > 0)
        .map((c) => (
          <Row title={c.label} sub={stamp(c.posted)} end={mask(c.tithe)} />
        ))}
      <Row
        title="Held for church"
        sub={
          "Next cycle · " +
          stamp(dFrom(Math.ceil(+date.slice(5, 7) / 2) * 2), { month: "long" })
        }
        end={mask(bal.tithe)}
      />
    </Box>
  );
}
function Reconcile() {
  let { s, date, commit } = use(),
    m = calc(s, date),
    [vs, V] = useS({}),
    [save, S] = useS(false),
    [ok, K] = useS(false);
  let diff = sum(s.accounts, (a) =>
    vs[a.id] === undefined ? 0 : +vs[a.id] - m.bal.a[a.id],
  );
  const sweep = surplus(s, date, diff);
  return (
    <Form
      label="Verify & close month"
      submit={() =>
        commit((x) => {
          if (!ok) throw Error("Verify your account totals before closing.");
          if (Object.keys(x.closed).some((n) => n >= m.p))
            throw Error("Reopen later periods first.");
          for (let a of s.accounts) {
            let v = +vs[a.id] - m.bal.a[a.id];
            if (v)
              post(x, {
                id: id(),
                type: "adjust",
                amount: v,
                from: a.id,
                cat: "Reconciliation",
                date,
                close: m.p,
              });
          }
          if (save && sweep)
            post(x, {
              id: id(),
              type: "allocate",
              to: "saving",
              amount: sweep,
              date,
              close: m.p,
              cat: "Surplus to savings",
            });
          x.closed[m.p] = {
            balances: balances(x, m.p),
            verified: vs,
            categories: m.cats,
            plan: m.plan,
            sweep: save ? sweep : 0,
            rows: m.rows.map((r) => r.id),
          };
        }, "Month closed")
      }
    >
      <p>
        Enter verified balances. Each difference will be recorded as an explicit
        adjustment.
      </p>
      {salaryMonth(date) !== m.p && salaryDue(s, date) && (
        <p role="note" class="warning">
          If {monthName(salaryMonth(date))}'s salary has already arrived, record
          it before closing {monthName(m.p)}: the balances you verify here
          include it.
        </p>
      )}
      {s.accounts.map((a) => (
        <>
          <Amount
            label={a.name + " · expected " + nt(m.bal.a[a.id])}
            min={-999999999}
            v={vs[a.id]}
            set={(n) => V({ ...vs, [a.id]: n })}
          />
          <small>
            {vs[a.id] !== undefined
              ? "Difference " + nt(+vs[a.id] - m.bal.a[a.id])
              : "Awaiting verification"}
          </small>
        </>
      ))}
      <Row title="Unpaid fixed budget" end={nt(m.fixedDue)} />
      <Row title="Card outstanding" end={nt(m.bal.unpaid)} />
      <Row title="Eligible surplus" end={nt(sweep)} />
      <Row
        title="Assign surplus to savings"
        click={() => S(!save)}
        end={<Mark on={save} />}
      />
      <Row
        title="Confirm balances and adjustments"
        click={() => K(!ok)}
        end={<Mark on={ok} />}
      />
    </Form>
  );
}
function Accounts() {
  let { s, date, open, mask, commit } = use(),
    m = calc(s, date),
    b = m.bal;
  return (
    <Box>
      <Heading
        title="Accounts"
        label="Add"
        action={() => open("New account", AccountForm)}
      />
      <Row
        title="Starting balances"
        sub="What you hold on Jan 1, with savings and tithe carried over"
        icon={Landmark}
        click={() => open("Starting balances", Opening)}
      />
      {s.accounts.map((a) => (
        <Row
          title={a.name}
          end={mask(b.a[a.id])}
          click={() => open("Opening balance", AccountForm, { acc: a })}
        />
      ))}
      <Row
        title="Credit card"
        sub="Unsettled purchases"
        end={mask(b.unpaid)}
        click={() => open("Repayment", Move, { mode: "Card" })}
      />
      <Row
        title="Investments & assets"
        sub="Current value in NT$"
        end={mask(s.asset)}
        click={() => open("Asset valuation", Asset)}
      />
      <Row
        title="Net worth"
        sub="Cash + assets + claims − cards − tithe"
        end={mask(b.net)}
      />
      <Row
        title="Free after allocations"
        sub="Before unpaid commitments"
        end={mask(b.free)}
      />
      <h4>Reserved purposes</h4>
      {b.reserve !== 0 && (
        <Row title="Past utility balance" end={mask(b.reserve)} />
      )}
      {b.kept > 0 && (
        <Row
          title="Savings from earlier years"
          sub={"Set aside · not part of the " + YEAR + " goal"}
          end={mask(b.kept)}
        />
      )}
      {pots.map(([k, t]) => (
        <Row title={t} end={mask(b[k] ?? b.buckets[k])} />
      ))}
      <Big onClick={() => open("Move money", Move)}>Move or reallocate</Big>
    </Box>
  );
}
function Asset() {
  let { s, commit, date } = use(),
    [v, V] = useS(s.asset);
  return (
    <Form
      submit={() =>
        commit((x) => {
          x.asset = +v;
          x.events.push({ date, label: "Asset update", amount: +v });
        })
      }
    >
      <Amount min="0" v={v} set={V} />
    </Form>
  );
}
function Money() {
  let { s, date, sub, open, go, mask, jump, early, dark, redesign } = use(),
    m = calc(s, date),
    a = m.plan,
    c = m.closed || s.closed[m.p],
    pendingRows = [
      // Claims still open when last year ended come first.
      ...carriedClaims(s).map((c) => ({
        ...c,
        detail: c.title,
        carried: true,
      })),
      ...s.rows,
    ].filter(
      (r) =>
        ["Reimbursable", "Deposit"].includes(r.fund) && pending(s, r.id) > 0,
    ),
    // Lines past their limit, named on the hero so "on pace" for the total
    // cannot hide an overrun in one category.
    overs = m.lines.filter(
      (l) => !l.hiddenFromManualEntry && lineOver(s, m, l) > 0,
    );
  const changeMonth = (delta) => {
    const y = +date.slice(0, 4),
      idx = +date.slice(5, 7) - 1 + delta;
    const day = Math.min(+date.slice(-2), new Date(y, idx + 1, 0).getDate());
    jump(iso(new Date(y, idx, day, 12)));
  };
  const inc = () => open("Record income", Income),
    exp = () => open("Add expense", Expense);
  if (redesign)
    return (
      <div class="stack">
        <PayDue />
        {pendingRows.length > 0 && (
          <Box>
            <Heading title="Awaiting settlement" />
            {pendingRows.map((r) => (
              <Row
                title={r.detail || r.fund}
                sub={
                  r.carried
                    ? "Carried over · " + stamp(r.date, longDay)
                    : stamp(r.date)
                }
                end={nt(pending(s, r.id))}
                click={() => open("Settle", Move, { parent: r.id })}
              />
            ))}
          </Box>
        )}
      </div>
    );
  const transactions = !c && (
    <div class="quick">
      <Big onClick={exp}>
        <Plus size={17} />
        Expense
      </Big>
      <Btn onClick={inc}>
        <ArrowDownLeft size={16} />
        Income
      </Btn>
      <Btn onClick={() => open("Move money", Move)}>
        <ArrowRightLeft size={16} />
        {redesign ? "Transfer" : "Move"}
      </Btn>
    </div>
  );
  return (
    <>
      <div class="spread period">
        <Circle
          icon={ChevronLeft}
          title="Previous month"
          disabled={m.p === month(START)}
          onClick={() => changeMonth(-1)}
        />
        <b>
          {stamp(date, { month: "long", year: "numeric" })}
          {c ? " · Closed" : ""}
        </b>
        <Circle
          icon={ChevronRight}
          title="Next month"
          disabled={m.p === month(END)}
          onClick={() => changeMonth(1)}
        />
      </div>
      {early && (
        <p class="runin">
          The {YEAR} budget starts on January 1. Until then Money shows January,
          and anything you record here counts toward it.
          {sum(s.accounts, (a) => a.value) !== 0 &&
            " Your starting balances are saved."}
          <B onClick={() => open("Starting balances", Opening)}>
            {sum(s.accounts, (a) => a.value) !== 0
              ? "Edit starting balances"
              : "Set starting balances"}
          </B>
        </p>
      )}

      {sub === "Overview" && <PayDue />}
      {c && (
        <Box>
          <Heading title="Verified month" />
          <p>Balances and budget preserved. Reopen to make corrections.</p>
          {Object.keys(s.closed).sort().at(-1) === m.p && (
            <Big onClick={() => open("Reopen month", Reopen)}>Reopen {m.p}</Big>
          )}
        </Box>
      )}
      {sub === "Overview" && (
        <div class="cols">
          <div class="stack">
            <section class="darkpanel cash">
              <div class="kicker">Flexible budget left</div>
              <h2>{nt(m.remaining)}</h2>
              <p>
                {nt(m.daily)} per day · {m.days} days left
              </p>
              {dark ? (
                <SpendLine m={m} budget={a.caps} />
              ) : (
                <div class="spendbar">
                  <div style={{ width: m.pace.fillPct + "%" }} />
                  <i style={{ left: m.pace.markPct + "%" }} />
                </div>
              )}
              <div class="spread">
                <span>Spent {nt(m.pace.capsSpent)}</span>
                <span>Budget {nt(a.caps)}</span>
              </div>
              <small>
                {!m.earned
                  ? "Planned budget · Income not recorded yet"
                  : m.pace.tone === "good"
                    ? overs.length
                      ? "On pace overall"
                      : "On pace"
                    : "Check spending pace"}
              </small>
              {overs.length > 0 && (
                <small class="overflag">
                  <TriangleAlert size={15} />
                  {overs.length === 1
                    ? overs[0].name + " is over its limit"
                    : overs.length + " items are over their limit"}
                </small>
              )}
            </section>
            {transactions}
            <Budget />
          </div>
          <div class="stack">
            <Box>
              <Heading title="This month" />
              <Row title="Confirmed earnings" end={mask(m.earned)} />
              <Row title="Fixed bills still to pay" end={nt(m.fixedDue)} />
              <Row title="Saved this month" end={mask(m.actualSaved)} />
              <Row
                title="Accounts, savings and tithe"
                sub="In Wealth"
                icon={Landmark}
                click={() => go("Money", "Wealth")}
              />
              {!c && (
                <B cls="wide" onClick={() => open("Review & close", Reconcile)}>
                  <Check size={16} />
                  Review & close {stamp(date, { month: "long" })}
                </B>
              )}
            </Box>
            {pendingRows.length > 0 && (
              <Box>
                <Heading title="Awaiting settlement" />
                {pendingRows.map((r) => (
                  <Row
                    title={r.detail || r.fund}
                    sub={
                      r.carried
                        ? "Carried over · " + stamp(r.date, longDay)
                        : stamp(r.date)
                    }
                    end={nt(pending(s, r.id))}
                    click={() => open("Settle", Move, { parent: r.id })}
                  />
                ))}
              </Box>
            )}
            <Activity short />
          </div>
        </div>
      )}
      {sub === "Budgets" && (
        <div class="cols">
          <Budget plan />
          <div class="stack">
            <Box>
              <Heading
                title="Planned allocation"
                action={() => open("Savings & income", Rules)}
                label="Change"
              />
              {[
                [
                  "Salary",
                  a.salary,
                  c
                    ? "As closed"
                    : m.salary > 0
                      ? "Recorded this month"
                      : "Expected · updates when you record it",
                ],
                ["Tithe", a.tithe, "10% of salary"],
                ["Fixed", a.fixed, "Bills with a set amount"],
                ["Flexible", a.caps, "Spending limits"],

                ["Buffer", a.buffer],
                ["Dynamic savings", a.immediateWealth, "What is left to save"],
              ].map(([k, v, note]) => (
                <Row title={k} sub={note} end={mask(v)} />
              ))}
            </Box>
          </div>
        </div>
      )}
      {sub === "Wealth" && (
        <div class="cols">
          <div class="stack">
            <Accounts />
            <Giving />
          </div>
          <div class="stack">
            <Projection full />
            {!c && (
              <B cls="wide" onClick={() => open("Review & close", Reconcile)}>
                <Check size={16} />
                Review & close {stamp(date, { month: "long" })}
              </B>
            )}
          </div>
        </div>
      )}
      {sub === "Activity" && (
        <>
          <div class="quick">
            <Big onClick={exp}>
              <Plus size={17} />
              Expense
            </Big>
            <Btn onClick={inc}>
              <ArrowDownLeft size={16} />
              Income
            </Btn>
            <Btn onClick={() => open("Move money", Move)}>
              <ArrowRightLeft size={16} />
              Move
            </Btn>
          </div>
          <Activity />
        </>
      )}
    </>
  );
}
function Reopen() {
  let { date, commit } = use(),
    p = month(date);
  return (
    <>
      <p>
        Undo closing adjustments and surplus, then recalculate the open period.
      </p>
      <Big
        onClick={() =>
          commit((x) => {
            delete x.closed[p];
            x.rows = x.rows.filter((r) => r.close !== p);
          })
        }
      >
        Reopen {p}
      </Big>
    </>
  );
}

const logging = (item) => ({
  kind: "normal",
  weight: "",
  reps: "",
  rir: "",
  flag: false,
  done: false,
});
function buildItem(s, item) {
  let ex = s.ex.find((a) => a.id === item.exerciseId),
    old = s.sessions
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .flatMap((a) => a.items)
      .find((x) => x.ex.id === ex.id && x.logs.some((l) => l.done));
  return {
    ...item,
    ex: clone(ex),
    suggest: old ? nextLoad(ex, old.logs, item) : null,
    logs: Array.from({ length: item.sets }, (_, j) => {
      let p = old?.logs.filter((t) => t.done && t.kind !== "warmup")[j];
      return { ...logging(), weight: p?.weight ?? "", reps: p?.reps ?? "" };
    }),
  };
}
function MissedWorkout({ day, plannedDate }) {
  const env = use();
  return (
    <>
      <p>
        {day.name} · Planned for {stamp(plannedDate, longDay)}
      </p>
      <Big onClick={() => begin(env, day, realday(), plannedDate)}>
        Start today
      </Big>
      <B cls="wide" onClick={() => begin(env, day, plannedDate, plannedDate)}>
        Log for {stamp(plannedDate)}
      </B>
    </>
  );
}
function begin(env, day, date, plannedDate) {
  let { s, edit, open } = env;
  if (!inRange(date)) return env.tell("Select a day in the plan.");
  if (s.active) return open("Workout", Session);
  const slot = plannedDate ?? date;
  const saved = sessionForPlan(s, slot);
  if (saved) return open(saved.title, WorkoutDetail, { item: saved });
  if (env.redesign && !plannedDate && date < realday() && inRange(realday()))
    return open("Missed workout", MissedWorkout, { day, plannedDate: date });
  return edit((x) => {
    if (x.active || sessionForPlan(x, slot))
      throw Error("This workout has already started.");
    x.active = {
      date,
      ...(slot !== date ? { plannedDate: slot } : {}),
      title: day.name,
      id: id(),
      at: Date.now(),
      items: day.items.map((it) => buildItem(x, it)),
      index: 0,
    };
  }).then((ok) => {
    if (!ok) return;
    if (slot !== date && env.date !== date) env.jump(date);
    open("Workout", Session);
  });
}
function historySummary(a) {
  let sets = setsOf(a);
  return (
    sets.length +
    (sets.length === 1 ? " set · " : " sets · ") +
    N(liftedKg(sets)) +
    " kg · " +
    Math.ceil((a.finished - a.at) / 60000) +
    " min"
  );
}
function WorkoutDetail({ item }) {
  let { commit } = use(),
    // A workout from a year that has been stored can only be read.
    locked = Object.isFrozen(item);
  return (
    <>
      {recentProgress(use().s, item).map((label) => (
        <p>{label}</p>
      ))}
      <p>
        {item.date} · {item.status} · {historySummary(item)}
        {item.plannedDate && (
          <small class="hint">
            Rescheduled from {stamp(item.plannedDate, longDay)}
          </small>
        )}
      </p>
      {item.items.map((i) => (
        <Row
          title={i.ex.name}
          sub={
            i.logs
              .filter((l) => l.done)
              .map(
                (l) =>
                  (l.weight || 0) +
                  " kg × " +
                  l.reps +
                  (l.kind !== "normal" ? " · " + l.kind : ""),
              )
              .join(" / ") || "Skipped"
          }
        />
      ))}
      {locked ? (
        <small class="hint">
          This workout belongs to a finished year and can only be read.
        </small>
      ) : (
        <Sure
          label="Delete session"
          ask="Remove this session and recalculate progress?"
          yes="Delete"
          act={() =>
            commit((x) => {
              x.sessions = x.sessions.filter((v) => v.id !== item.id);
            }, "Session removed")
          }
        />
      )}
    </>
  );
}
function Counter({ end }) {
  let [time, T] = useS(Date.now());
  useEffect(() => {
    let n = setInterval(() => T(Date.now()), 500);
    return () => clearInterval(n);
  }, []);
  let n = Math.ceil((end - time) / 1000);
  return (
    <b>
      {n > 0
        ? "Rest " + Math.floor(n / 60) + ":" + pad(n % 60)
        : "Ready · +" + -n + " s"}
    </b>
  );
}
// A list that takes over a sheet starts at its top, wherever the sheet was.
// Kept outside the component so it runs once, when the list appears, and not
// again on every keystroke in its search box.
const toTop = (el) => {
  if (!el) return;
  for (let n = el; n; n = n.parentElement) if (n.scrollTop > 0) n.scrollTop = 0;
};
function Session({ scroll }) {
  let { s, edit, close, commit, inner, redesign } = use(),
    w = s.active,
    [more, Z] = useS(-1),
    [swap, W] = useS(false),
    [demo, DM] = useS(false),
    [adding, AD] = useS(false),
    [q, Q] = useS(""),
    [summary, H] = useS(false);
  // Reset only on navigation, never when editing a weight or ticking a set.
  useLayoutEffect(() => {
    if (scroll?.current) scroll.current.scrollTop = 0;
  }, [w?.index, w?.items[w.index]?.ex.id, adding, swap, summary, demo]);
  // With a demo or a picker open, the sheet's close button returns to the
  // sets instead of closing the workout.
  inner.current =
    w && (demo || swap || adding || summary)
      ? () => {
          H(false);
          DM(false);
          W(false);
          AD(false);
          Q("");
        }
      : null;
  useEffect(() => () => (inner.current = null), []);
  if (!w) return null;
  let idx = w.index,
    it = w.items[idx],
    e = it.ex,
    logs = it.logs,
    all = setsOf(w),
    rest = w.rest,
    any = all.length,
    remaining = sum(w.items, (i) => i.logs.filter((l) => !l.done).length);
  // The demo of the exercise in hand, by the choice kept in the library.
  const demoId = demoFor(s.ex.find((z) => z.id === e.id) || e);
  const apply = (fn) =>
    edit((x) => fn(x.active, x.active.items[x.active.index], x));
  const upd = (j, k, v) =>
    apply((a, i) => {
      i.logs[j][k] = v;
    });
  function check(j) {
    apply((a, i) => {
      let l = i.logs[j];
      if (
        !l.done &&
        (!Number.isInteger(+l.reps) ||
          +l.reps < 1 ||
          l.reps > 50000 ||
          +l.weight < 0 ||
          +l.weight > 2000 ||
          (String(i.ex.trackingType).includes("weight_reps") &&
            l.weight === ""))
      )
        throw Error("Enter weight and reps before logging.");
      l.done = !l.done;
      if (l.done && l.kind !== "warmup") {
        let other =
          i.supersetGroup &&
          a.items.findIndex(
            (z) =>
              z !== i &&
              z.supersetGroup === i.supersetGroup &&
              z.logs[j] &&
              !z.logs[j].done,
          );
        if (typeof other === "number" && other >= 0) {
          a.index = other;
          a.rest = 0;
        } else {
          // When advancing, the deadline belongs to the exercise just logged.
          if (redesign && s.prefs.rest) a.restDuration = i.rest;
          a.rest = s.prefs.rest ? Date.now() + 1000 * i.rest : 0;
          if (i.logs.every((l) => l.done)) {
            let next = a.items.findIndex((z) => z.logs.some((l) => !l.done));
            if (next > -1) a.index = next;
          }
        }
      } else a.rest = 0;
    });
    Z(-1);
  }
  if (summary)
    return (
      <>
        {redesign ? (
          <section class="entryPanel reviewSession">
            <h3>Session summary</h3>
            <p>
              {remaining
                ? remaining + " sets left. Save what you’ve logged so far?"
                : "All exercises complete."}
            </p>
            <div class="results">
              <div>
                <strong>{any}</strong>Working sets
              </div>
              <div>
                <strong>{N(liftedKg(all))}</strong>Volume (kg)
              </div>
            </div>
            {w.items
              .filter((z) => z.logs.some((l) => l.done))
              .map((z) => (
                <div class="recap">
                  <span>{z.ex.name}</span>
                  <SetCount item={z} />
                </div>
              ))}
          </section>
        ) : (
          <p>
            {w.title} · {any} working sets · {N(liftedKg(all))} kg
          </p>
        )}
        <Big
          disabled={!any}
          onClick={() =>
            commit((x) => {
              delete x.active.restDuration;
              x.sessions.push({
                ...x.active,
                status: remaining ? "Shortened" : "Complete",
                finished: Date.now(),
              });
              delete x.active;
            }, "Workout saved · Today updated")
          }
        >
          {remaining ? "Save shortened session" : "Save workout"}
        </Big>
        <B onClick={() => H(false)}>Keep training</B>
      </>
    );
  if (adding)
    return (
      <>
        <span ref={toTop} />
        <Field label="Add to this session" v={q} set={Q} />
        <B
          onClick={() => {
            AD(false);
            Q("");
          }}
        >
          Back to workout
        </B>
        {s.ex
          .filter(
            (z) =>
              !w.items.some((i) => i.ex.id === z.id) &&
              [z.name, z.primaryMuscle, z.equipment]
                .join(" ")
                .toLowerCase()
                .includes(q.toLowerCase()),
          )
          .map((z) => (
            <Row
              title={z.name}
              sub={muscleName(z.primaryMuscle) + " · " + z.equipment}
              click={() => {
                // An extra for this session only; the program is unchanged.
                apply((a, i, x) => {
                  a.items.push(
                    buildItem(x, {
                      exerciseId: z.id,
                      sets: 3,
                      rest: z.defaultRest,
                      min: z.defaultMin,
                      max: z.defaultMax,
                      added: true,
                    }),
                  );
                  a.index = a.items.length - 1;
                });
                Z(-1);
                AD(false);
                Q("");
              }}
            />
          ))}
      </>
    );
  if (demo && demoId)
    return (
      <>
        <span ref={toTop} />
        <h3>{e.name}</h3>
        <Demo id={demoId} />
        <Big onClick={() => DM(false)}>Back to the workout</Big>
      </>
    );
  if (swap)
    return (
      <>
        <span ref={toTop} />
        <Field label="Substitute for this session" v={q} set={Q} />
        <B onClick={() => W(false)}>Keep {e.name}</B>
        {s.ex
          .filter(
            (z) =>
              z.id !== e.id && z.name.toLowerCase().includes(q.toLowerCase()),
          )
          .sort(
            (a, b) =>
              Number(b.primaryMuscle === e.primaryMuscle) -
              Number(a.primaryMuscle === e.primaryMuscle),
          )
          .map((z) => (
            <Row
              title={z.name}
              sub={z.primaryMuscle + " · " + z.equipment}
              click={() => {
                apply((a, i, x) => {
                  a.items[idx] = buildItem(x, {
                    ...i,
                    exerciseId: z.id,
                    rest: z.defaultRest,
                    min: z.defaultMin,
                    max: z.defaultMax,
                  });
                });
                W(false);
              }}
            />
          ))}
      </>
    );
  const target = (
    <small>
      {it.min}–{it.max}{" "}
      {e.trackingType.includes("duration") ? "seconds" : "reps"} · {it.rest}s
      rest {it.supersetGroup && " · Superset " + it.supersetGroup}
    </small>
  );
  const fields = (
    <>
      {it.suggest != null && (
        <B
          onClick={() =>
            apply((a, i) =>
              i.logs.forEach((l) => {
                if (!l.done) l.weight = it.suggest;
              }),
            )
          }
        >
          Apply suggestion · {it.suggest} kg
        </B>
      )}
      <div class="logrow columnTitles">
        <small>Set</small>
        <small>
          {e.trackingType === "assisted_bodyweight"
            ? "Assist kg"
            : redesign
              ? "Weight (kg)"
              : "kg"}
        </small>
        <small>
          {e.trackingType.includes("duration") ? "Seconds" : "Reps"}
        </small>
        <small>Log</small>
      </div>
      {logs.map((l, j) => (
        <div key={e.id + j}>
          <div class="logrow">
            <B
              cls="setno"
              title={"Set " + (j + 1) + " options"}
              aria-expanded={more === j}
              onClick={() => Z(more === j ? -1 : j)}
            >
              {l.kind === "normal" ? j + 1 : l.kind[0].toUpperCase()}
            </B>
            {["weight", "reps"].map((name) => (
              <input
                aria-label={name + " " + (j + 1)}
                type="number"
                step="any"
                inputMode="decimal"
                disabled={l.done}
                {...zeroField(l[name])}
                onInput={(evt) => upd(j, name, evt.currentTarget.value)}
              />
            ))}
            <Btn title={"Log set " + (j + 1)} onClick={() => check(j)}>
              <Mark on={l.done} />
            </Btn>
          </div>
          {more === j && (
            <>
              <Chips
                v={l.kind}
                opts={["normal", "warmup", "failure", "amrap", "drop"]}
                set={(v) => upd(j, "kind", v)}
              />
              <Amount
                label="Reps in reserve"
                min="0"
                max="10"
                v={l.rir}
                set={(v) => upd(j, "rir", v)}
              />
              <Row
                title="Technique or discomfort flag"
                end={<Mark on={l.flag} />}
                click={() => upd(j, "flag", !l.flag)}
              />
            </>
          )}
        </div>
      ))}
      <div class="pills setacts">
        <B add onClick={() => apply((a, i) => i.logs.push(logging()))}>
          {redesign && !demoId && logs.some((l) => l.done) ? "Add set" : "Set"}
        </B>
        {demoId && (
          <B onClick={() => DM(true)}>
            <Play size={15} />
            Demo
          </B>
        )}
        {!logs.some((l) => l.done) && (
          <B onClick={() => W(true)}>
            <ArrowRightLeft size={15} />
            Replace
          </B>
        )}
        {it.added && !logs.some((l) => l.done) && (
          <B
            danger
            onClick={() => {
              Z(-1);
              apply((a) => {
                a.items.splice(a.index, 1);
                a.index = Math.max(0, a.index - 1);
              });
            }}
          >
            Remove
          </B>
        )}
      </div>
    </>
  );
  return (
    <div class="live">
      {redesign ? (
        <>
          <section class="entryPanel" key={e.id}>
            <div class="exerciseHead">
              <span class="indexBubble">{idx + 1}</span>
              <div>
                <h3>{e.name}</h3>
                {target}
              </div>
              <SetCount item={it} />
            </div>
            {fields}
          </section>
          <ExerciseList
            session={w}
            select={(k) => {
              Z(-1);
              if (k !== idx) apply((a) => (a.index = k));
              scroll.current.scrollTop = 0;
            }}
          />
        </>
      ) : (
        <>
          <div class="spread">
            <b>{w.title}</b>
            <small>{any} logged</small>
          </div>
          {rest > 0 && (
            <div class="rest spread">
              <Counter end={rest} />
              <B onClick={() => apply((a) => (a.rest = 0))}>Skip rest</B>
            </div>
          )}
          {w.items.map((item, k) =>
            k !== idx ? (
              // A closed exercise is a tile of its own, numbered in the order of
              // the session and ticked once every set is logged, so it cannot be
              // read as the heading of the one that is open.
              (() => {
                const done = sum(item.logs, (l) => +l.done),
                  all = item.logs.length,
                  fin = all > 0 && done === all;
                return (
                  <Row
                    cls={"extile" + (fin ? " fin" : done ? " part" : "")}
                    lead={
                      <i class="exmark" aria-hidden="true">
                        {fin ? <Check size={16} /> : k + 1}
                      </i>
                    }
                    title={item.ex.name}
                    sub={
                      fin
                        ? "Done"
                        : done
                          ? "In progress"
                          : item.min + "–" + item.max + " reps"
                    }
                    end={<span class="excount">{done + " / " + all}</span>}
                    click={() => {
                      Z(-1);
                      apply((a) => (a.index = k));
                    }}
                  />
                );
              })()
            ) : (
              <Box cls="current">
                <h3>{e.name}</h3>
                {target}
                {fields}
              </Box>
            ),
          )}
        </>
      )}
      <B add cls="wide addex" onClick={() => AD(true)}>
        Add exercise
      </B>
      <Big disabled={!any} onClick={() => H(true)}>
        Finish workout
      </Big>
      <B cls="wide" onClick={close}>
        <Pause size={16} />
        Save & resume later
      </B>
      <Sure
        label="Discard workout"
        ask="Discard this unfinished session?"
        yes="Discard"
        act={() => commit((x) => delete x.active, "Draft cleared")}
      />
    </div>
  );
}
// What a check-in may hold, and the range each value must sit in.
const bodyFields = [
  ["kg", "Weight", "kg", 20, 400],
  ["waist", "Waist", "cm", 30, 250],
  ["fat", "Body fat", "%", 2, 70],
];
const bodyText = (m) =>
  bodyFields
    .filter(([k]) => m[k] !== "" && m[k] != null)
    .map(([k, , unit]) => m[k] + (unit === "%" ? "%" : " " + unit))
    .join(" · ");
// Body progress with its entry boxes on the card: the selected day's
// check-in, the change since the one before, and the history.
function BodyCard({ scroll }) {
  const { s, date: current, edit, redesign } = use(),
    [selected, selectDate] = useS(current),
    date = redesign ? selected : current,
    list = s.measures.slice().sort((a, b) => a.date.localeCompare(b.date)),
    mine = list.find((m) => m.date === date),
    before = (k) =>
      list.filter((m) => m.date < date && m[k] !== "" && m[k] != null).pop(),
    blank = () => ({
      kg: mine?.kg ?? "",
      waist: mine?.waist ?? "",
      fat: mine?.fat ?? "",
    }),
    [v, V] = useS(blank),
    [all, A] = useS(false),
    [metric, Metric] = useS("kg"),
    [msg, M] = useS("");
  const [, mname, munit] = bodyFields.find(([k]) => k === metric),
    trend = bodySeries(list, metric),
    unit = (n) => N(n) + (munit === "%" ? "%" : " " + munit),
    moved = trend.length > 1 ? trend.at(-1).v - trend[0].v : 0;
  // Another day, or a check-in arriving from another device, shows its own.
  // Reset before paint so a late effect cannot erase a quick first entry.
  useLayoutEffect(() => {
    V(blank());
    M("");
  }, [date, mine?.kg, mine?.waist, mine?.fat]);
  const changed = bodyFields.some(
    ([k]) => String(v[k] ?? "") !== String(mine?.[k] ?? ""),
  );
  const save = (e) => {
    e.preventDefault();
    const next = {};
    for (const [k, name, , min, max] of bodyFields) {
      const text = String(v[k] ?? "").trim();
      if (text === "") {
        next[k] = "";
        continue;
      }
      const n = +text;
      if (!Number.isFinite(n) || n < min || n > max)
        return M(name + " should be between " + min + " and " + max + ".");
      next[k] = String(Math.round(n * 10) / 10);
    }
    if (!bodyFields.some(([k]) => next[k] !== ""))
      return M("Enter at least one measurement.");
    M("");
    return edit((x) => {
      x.measures = x.measures
        .filter((m) => m.date !== date)
        .concat({ date, ...next });
    }, "Check-in saved");
  };
  const shown = list.slice().reverse();
  if (redesign)
    return (
      <Measurements
        {...{
          scroll,
          date,
          changed,
          metric,
          trend,
          before,
          mine,
          save,
          shown,
          all,
          unit,
          bodyText,
        }}
        fields={bodyFields}
        values={v}
        setValues={V}
        error={msg}
        setAll={A}
        setMetric={Metric}
        selectDate={selectDate}
      />
    );
  return (
    <Box cls="body">
      <Heading title="Body progress" />
      <small>
        {mine ? "Check-in on " : "New check-in for "}
        {stamp(date, { weekday: "short", month: "short", day: "numeric" })}
      </small>
      <form onSubmit={save} noValidate>
        <div class="bodygrid">
          {bodyFields.map(([k, name, unit]) => {
            const last = before(k),
              now = v[k] === "" ? NaN : +v[k],
              d = last && Number.isFinite(now) ? now - +last[k] : null;
            return (
              <label>
                <span>
                  {name} <i>{unit}</i>
                </span>
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  aria-label={name + " in " + unit}
                  {...zeroField(v[k], false, undefined, "–")}
                  onInput={(e) => V({ ...v, [k]: e.currentTarget.value })}
                />
                <small>
                  {!last
                    ? "First entry"
                    : d == null
                      ? "Last " + last[k]
                      : d === 0
                        ? "No change"
                        : (d > 0 ? "+" : "−") +
                          Math.abs(Math.round(d * 10) / 10) +
                          " since " +
                          stamp(last.date)}
                </small>
              </label>
            );
          })}
        </div>
        {msg && (
          <p class="err" role="alert">
            {msg}
          </p>
        )}
        <Btn submit cls="solid" disabled={!changed}>
          {mine ? (changed ? "Update check-in" : "Saved") : "Save check-in"}
        </Btn>
      </form>
      {!shown.length && (
        <small>
          Save two check-ins and a trend line appears here for weight, waist and
          body fat.
        </small>
      )}
      {shown.length > 0 && (
        <>
          <Chips
            v={metric}
            set={Metric}
            opts={bodyFields.map(([k, name]) => [k, name])}
          />
          {trend.length > 1 ? (
            <>
              <Trend
                key={metric}
                label={mname + " over time"}
                scale={trendScale(trend.map((p) => p.v))}
                points={trend.map((p) => ({
                  v: p.v,
                  t: Date.parse(p.date),
                  x: stamp(p.date),
                  text: unit(p.v),
                  when: stamp(p.date, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  }),
                }))}
              />
              <small>
                {Math.abs(moved) < 0.05
                  ? "Level"
                  : (moved > 0 ? "Up " : "Down ") +
                    unit(Math.round(Math.abs(moved) * 10) / 10)}{" "}
                since {stamp(trend[0].date)} · {trend.length} check-ins
              </small>
            </>
          ) : (
            <small>
              {trend.length
                ? "One " +
                  mname.toLowerCase() +
                  " entry so far. The line appears with the second."
                : "No " + mname.toLowerCase() + " entries yet."}
            </small>
          )}
          <small>History</small>
          {shown.slice(0, all ? undefined : 4).map((m) => (
            <Row
              cls={m.date === date ? "chosen" : ""}
              title={stamp(m.date, {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
              end={bodyText(m)}
            />
          ))}
          {shown.length > 4 && (
            <B onClick={() => A(!all)}>
              {all ? "Show fewer" : "Show all " + shown.length}
            </B>
          )}
        </>
      )}
    </Box>
  );
}
// An exercise shown in 3D: the movement, turnable, with its common mistakes.
// The player and its files load when a demo is first opened (demo/stage.js);
// each file is kept by the service worker from then on, so a demo seen once
// also plays without a connection.
function Demo({ id }) {
  const { s } = use(),
    sex = s.prefs.demoBody === "female" ? "female" : "male",
    canvas = useRef(null),
    player = useRef(null),
    [state, S] = useS("loading"),
    [info, I] = useS(null),
    [playing, P] = useS(true),
    [slow, W] = useS(false),
    [fault, F] = useS(""),
    [wrong, X] = useS(true),
    [tries, T] = useS(0);
  useEffect(() => {
    let gone = false;
    S("loading");
    (async () => {
      try {
        const stage = await import("./demo/stage.js");
        if (gone) return;
        const d = stage.detailsOf(id);
        if (!d) throw Error("No such demo");
        // The working muscles take the page's accent where it is a plain colour.
        const acc = getComputedStyle(canvas.current)
          .getPropertyValue("--acc")
          .trim();
        player.current ||= stage.createDemo(
          canvas.current,
          /^#[0-9a-f]{6}$/i.test(acc) ? acc : null,
        );
        if (!(await player.current.load(id, sex, d.shares)) || gone) return;
        const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (still) player.current.pause();
        else player.current.play();
        player.current.speed = 1;
        I(d);
        P(!still);
        W(false);
        F("");
        X(true);
        S("ready");
      } catch {
        // A file that did not arrive, or a device that cannot draw it.
        if (!gone) S("failed");
      }
    })();
    return () => {
      gone = true;
    };
  }, [id, sex, tries]);
  useEffect(
    () => () => {
      player.current?.dispose();
      player.current = null;
    },
    [],
  );
  const ready = state === "ready",
    mistake = info?.mistakes.find((m) => m.id === fault) || null,
    show = (m, bad) => {
      F(m?.id || "");
      X(bad);
      player.current?.compare(m ? { id: m.id, region: m.region } : null, bad);
    };
  return (
    <div class="demo" data-state={state}>
      <div class="demostage">
        <canvas ref={canvas} aria-label="3D demo of the movement" />
        {!ready && (
          <div class="demonote" role="status">
            {state === "loading" ? (
              <small>Loading the demo…</small>
            ) : (
              <>
                <small>
                  The demo could not load. It needs a connection the first time
                  it is opened.
                </small>
                <B onClick={() => T(tries + 1)}>
                  <RotateCcw size={15} />
                  Try again
                </B>
              </>
            )}
          </div>
        )}
      </div>
      {ready && (
        <>
          <small class="democap">
            Works {info.muscles.join(" · ")}. Drag to turn it.
          </small>
          <div class="pills">
            <B
              onClick={() => {
                if (playing) player.current.pause();
                else player.current.play();
                P(!playing);
              }}
            >
              {playing ? <Pause size={15} /> : <Play size={15} />}
              {playing ? "Pause" : "Play"}
            </B>
            <B
              aria-pressed={slow}
              cls={slow ? "solid" : ""}
              onClick={() => {
                player.current.speed = slow ? 1 : 0.5;
                W(!slow);
              }}
            >
              Half speed
            </B>
          </div>
          {info.mistakes.length > 0 && (
            <>
              <small>Common mistakes</small>
              <Chips
                v={fault}
                opts={[
                  ["", "None"],
                  ...info.mistakes.map((m) => [m.id, m.label]),
                ]}
                set={(k) =>
                  show(info.mistakes.find((m) => m.id === k) || null, true)
                }
              />
              {mistake && (
                <Chips
                  v={wrong ? "wrong" : "right"}
                  opts={[
                    ["wrong", "The mistake"],
                    ["right", "Correct form"],
                  ]}
                  set={(k) => show(mistake, k === "wrong")}
                />
              )}
            </>
          )}
          <small class="demofine">
            A reference for the movement, not coaching.
          </small>
        </>
      )}
    </div>
  );
}
function Exercise({ item }) {
  const { s, edit, inner } = use(),
    live = s.ex.find((i) => i.id === item.id) || item,
    demo = demoFor(live),
    [pick, K] = useS(false),
    [q, Q] = useS(""),
    h = s.sessions
      .filter((a) => setsOf(a).some((l) => l.ex.id === item.id))
      .sort((a, b) => a.date.localeCompare(b.date)),
    logs = h.flatMap(setsOf).filter((l) => l.ex.id === item.id),
    best = Math.max(
      0,
      ...logs.map((l) => (l.reps <= 20 ? l.weight * (1 + l.reps / 30) : 0)),
    );
  inner.current = pick
    ? () => {
        K(false);
        Q("");
      }
    : null;
  useEffect(() => () => (inner.current = null), []);
  const choose = (v) => {
    edit((x) => {
      let a = x.ex.find((i) => i.id === item.id);
      if (v) a.demo = v;
      else delete a.demo;
    });
    K(false);
    Q("");
  };
  if (pick)
    return (
      <>
        <B
          onClick={() => {
            K(false);
            Q("");
          }}
        >
          Back to {live.name}
        </B>
        <small>Body shown in every demo</small>
        <Chips
          v={s.prefs.demoBody === "female" ? "female" : "male"}
          opts={[
            ["male", "Male"],
            ["female", "Female"],
          ]}
          set={(k) =>
            edit((x) => {
              x.prefs.demoBody = k;
            })
          }
        />
        <Field label="Search the demos" v={q} set={Q} />
        <Row
          title="Match by name"
          sub="The demo whose name fits this exercise, if there is one"
          click={() => choose("")}
          end={<Mark on={!live.demo} />}
        />
        <Row
          title="No demo"
          click={() => choose("none")}
          end={<Mark on={live.demo === "none"} />}
        />
        {DEMOS.filter((d) =>
          d[1].toLowerCase().includes(q.trim().toLowerCase()),
        ).map((d) => (
          <Row
            key={d[0]}
            title={d[1]}
            click={() => choose(d[0])}
            end={<Mark on={live.demo === d[0]} />}
          />
        ))}
      </>
    );
  return (
    <>
      {demo && <Demo id={demo} />}
      <p>
        {item.focus} · {item.equipment}
      </p>
      <Row
        title="3D demo"
        sub={
          demo
            ? demoName(demo)
            : live.demo === "none"
              ? "Switched off"
              : "None fits this name · pick one"
        }
        click={() => K(true)}
      />
      <Row
        title="Favorite"
        click={() =>
          edit((x) => {
            let a = x.ex.find((i) => i.id === item.id);
            a.favorite = !a.favorite;
          })
        }
        end={<Mark on={s.ex.find((i) => i.id === item.id)?.favorite} />}
      />
      <Row title="Working sets" end={logs.length} />
      {best > 0 && item.trackingType === "weight_reps" && (
        <Row title="Best estimated 1RM" end={N(best) + " kg"} />
      )}
      {h.reverse().map((w) => (
        <Row
          title={stamp(w.date)}
          sub={setsOf(w)
            .filter((l) => l.ex.id === item.id)
            .map((l) => l.weight + " kg × " + l.reps)
            .join(" · ")}
        />
      ))}
    </>
  );
}
// k: which program to edit. Train passes the one it is showing, which during
// a trip can differ from the default. Exercises can be added to a day, taken
// off it and reordered; nothing is saved until "Save program". A workout
// already started keeps the exercises it began with.
function PlanEdit({ k }) {
  let { s, commit, inner } = use(),
    at = k ?? s.program,
    [p, P] = useS(clone(s.programs[at])),
    [copy, K] = useS(false),
    [adding, A] = useS(-1),
    [q, Q] = useS(""),
    seek = useRef(null);
  // Back from the chooser: show the day that was being edited, and the new
  // exercise if one was added, not the top of the program.
  useEffect(() => {
    if (adding > -1 || !seek.current) return;
    document
      .querySelector('#almanac27 dialog[open] [data-at="' + seek.current + '"]')
      ?.scrollIntoView({ block: "center" });
    seek.current = null;
  }, [adding]);
  const nameOf = (i) =>
      s.ex.find((e) => e.id === i.exerciseId)?.name || "Exercise",
    change = (fn) => {
      fn();
      P({ ...p });
    },
    back = (to) => {
      seek.current = to || "day" + adding;
      A(-1);
      Q("");
    };
  inner.current = adding > -1 ? () => back() : null;
  useEffect(() => () => (inner.current = null), []);
  if (adding > -1) {
    let d = p.days[adding],
      found = s.ex.filter(
        (z) =>
          !d.items.some((i) => i.exerciseId === z.id) &&
          [z.name, z.primaryMuscle, muscleName(z.primaryMuscle), z.equipment]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase()),
      );
    return (
      <>
        <span ref={toTop} />
        <Field
          label={"Add to " + days[d.weekday] + " · " + d.name}
          v={q}
          set={Q}
        />
        <B onClick={() => back()}>Back to program</B>
        {found.map((z) => (
          <Row
            key={z.id}
            title={z.name}
            sub={muscleName(z.primaryMuscle) + " · " + z.equipment}
            click={() => {
              let made = id();
              change(() =>
                d.items.push({
                  id: made,
                  exerciseId: z.id,
                  sets: 3,
                  min: z.defaultMin,
                  max: z.defaultMax,
                  rest: z.defaultRest,
                  notes: "",
                  supersetGroup: "",
                }),
              );
              back(made);
            }}
          />
        ))}
        {!found.length && (
          <p class="quiet">
            {q
              ? "No exercise matches. Add your own in Train → Library."
              : "Every exercise is already in this day."}
          </p>
        )}
      </>
    );
  }
  return (
    <Form
      label="Save program"
      submit={() => {
        let empty = p.days.find((d) => !d.items.length);
        if (empty)
          throw Error(
            days[empty.weekday] +
              " has no exercises. Add at least one before saving.",
          );
        return commit((x) => {
          if (copy) {
            p.id = id();
            x.programs.push(p);
            x.program = x.programs.length - 1;
          } else x.programs[at] = p;
        });
      }}
    >
      <Field
        label="Name"
        v={p.name}
        set={(name) => P({ ...p, name })}
        required
      />
      <Row
        title="Save as new program"
        end={<Mark on={copy} />}
        click={() => K(!copy)}
      />
      {p.days.map((d, n) => (
        <div class="planday" key={d.weekday} data-at={"day" + n}>
          <h4>
            {days[d.weekday]} · {d.name}
          </h4>
          {d.items.map((i, j) => (
            <div
              class="planitem"
              key={i.id ?? i.exerciseId + ":" + j}
              data-at={i.id}
            >
              <div class="spread">
                <b>{nameOf(i)}</b>
                <div class="exacts">
                  <Circle
                    icon={ChevronUp}
                    title={"Move " + nameOf(i) + " up"}
                    disabled={!j}
                    onClick={() =>
                      change(() =>
                        d.items.splice(j - 1, 2, d.items[j], d.items[j - 1]),
                      )
                    }
                  />
                  <Circle
                    icon={ChevronDown}
                    title={"Move " + nameOf(i) + " down"}
                    disabled={j === d.items.length - 1}
                    onClick={() =>
                      change(() =>
                        d.items.splice(j, 2, d.items[j + 1], d.items[j]),
                      )
                    }
                  />
                  <Circle
                    icon={Trash2}
                    cls="circle danger"
                    title={"Remove " + nameOf(i) + " from " + days[d.weekday]}
                    onClick={() => change(() => d.items.splice(j, 1))}
                  />
                </div>
              </div>
              <div class="fields4">
                {["sets", "min", "max", "rest"].map((k) => (
                  <Amount
                    v={i[k]}
                    max={k === "sets" ? 20 : 900}
                    label={k}
                    set={(v) => {
                      i[k] = +v;
                      P({ ...p });
                    }}
                  />
                ))}
              </div>
            </div>
          ))}
          {!d.items.length && <p class="quiet">No exercises in this day.</p>}
          <B add onClick={() => A(n)}>
            Exercise
          </B>
        </div>
      ))}
    </Form>
  );
}
// Training volume drawn on the body: each muscle is shaded by its working
// sets in the chosen period, against the most-worked muscle of that period.
function MuscleMap() {
  const { s, date, redesign } = use(),
    [weeks, W] = useS(1),
    first = monday(date),
    to = shift(first, 6),
    from = weeks ? shift(first, -7 * (weeks - 1)) : "0000-00-00",
    vol = muscleVolume(s.sessions, bundle.muscles, from, to, s.prefs.secondary),
    max = Math.max(0, ...vol.map((v) => v.count)),
    levels = Object.fromEntries(
      vol.map((v) => [v.id, heatLevel(v.count, max)]),
    ),
    trained = vol.filter((v) => v.count > 0).sort((a, b) => b.count - a.count),
    rest = vol.filter((v) => !(v.count > 0)),
    sets = sum(
      s.sessions.filter((t) => t.date >= from && t.date <= to),
      (t) => setsOf(t).length,
    ),
    tidy = (x) => Math.round(x * 10) / 10;
  if (redesign)
    return (
      <VolumeMap
        {...{ vol, weeks, sets, levels }}
        setPeriod={W}
        range={weeks ? stamp(from) + " – " + stamp(to) : "All time"}
        secondary={s.prefs.secondary}
      />
    );
  return (
    <section class="darkpanel musclemap">
      <div class="maphead">
        <div class="kicker">
          Muscle map · {weeks ? stamp(from) + " – " + stamp(to) : "All time"}
        </div>
        <h2>
          {sets} working {sets === 1 ? "set" : "sets"}
        </h2>
        <p>
          {trained.length} of {vol.length} muscle groups trained
        </p>
        <Chips
          v={weeks}
          set={W}
          opts={[
            [1, "This week"],
            [4, "4 weeks"],
            [0, "All time"],
          ]}
        />
      </div>
      <div class="mapfig">
        <div dangerouslySetInnerHTML={{ __html: anatomy([], levels) }} />
        <div class="heatkey" aria-hidden="true">
          Fewer sets
          {heat.slice(1).map((c) => (
            <i style={{ background: c }} />
          ))}
          More
        </div>
      </div>
      <div class="maplist">
        {trained.length ? (
          <div class="musclerows">
            {trained.map((v) => (
              <div key={v.id}>
                <span>{v.name}</span>
                <u>
                  <i
                    style={{
                      width: (v.count / max) * 100 + "%",
                      background: heat[levels[v.id]],
                    }}
                  />
                </u>
                <b>{tidy(v.count)}</b>
              </div>
            ))}
          </div>
        ) : (
          <p class="quiet">No working sets logged in this period.</p>
        )}
        {trained.length > 0 && rest.length > 0 && (
          <p class="quiet">Not trained: {rest.map((v) => v.name).join(", ")}</p>
        )}
        {trained.length > 0 && s.prefs.secondary !== 1 && (
          <small>
            A set counts once for its main muscle and {s.prefs.secondary} for
            each supporting muscle.
          </small>
        )}
      </div>
    </section>
  );
}
// The dark theme's drawing on the flexible-budget card: spending so far this
// month as a rising line, against an even pace to the month's budget. It
// shows no amounts; the figures stand beside it.
function SpendLine({ m, budget }) {
  const uid = useUid("sl"),
    n = m.pace.ctx.days,
    upto = Math.max(1, m.pace.ctx.elapsed),
    lastDay = Math.max(
      upto,
      ...Object.keys(m.flexDays)
        .filter((d) => m.flexDays[d] > 0)
        .map((d) => +d.slice(-2) || 1),
    ),
    endDay = Math.min(n, lastDay),
    W = 300,
    H = 88,
    T = 10,
    B = 18;
  let run = 0;
  const pts = Array.from({ length: endDay }, (_, j) => {
      run += m.flexDays[m.p + "-" + pad(j + 1)] || 0;
      return run;
    }),
    hi = Math.max(budget, run, 1),
    X = (d) => 6 + ((d - 1) / Math.max(1, n - 1)) * (W - 12),
    Y = (v) => H - B - (v / hi) * (H - T - B),
    over = run > budget + 0.5,
    polyPts =
      X(1) +
      "," +
      Y(0) +
      " " +
      pts.map((v, j) => X(j + 1) + "," + Y(v)).join(" "),
    areaPts =
      X(1) + "," + (H - B) + " " + polyPts + " " + X(endDay) + "," + (H - B);
  return (
    <svg
      class={"spendline" + (over ? " over" : "")}
      viewBox={"0 0 " + W + " " + H}
      role="img"
      aria-label={
        "Flexible spending through day " +
        endDay +
        " of " +
        n +
        ", against an even pace"
      }
    >
      <defs>
        <BloomDef id={uid + "b"} tight={1.2} wide={4.2} alpha={0.5} />
        <linearGradient id={uid + "g"} x1="0" y1="0" x2="0" y2="1">
          <stop
            offset="0%"
            stop-color={over ? "#ff8b78" : "#6ef2b2"}
            stop-opacity="0.22"
          />
          <stop
            offset="100%"
            stop-color={over ? "#ff8b78" : "#6ef2b2"}
            stop-opacity="0"
          />
        </linearGradient>
      </defs>
      <line class="base" x1="6" x2={W - 6} y1={H - B} y2={H - B} />
      {budget > 0 && (
        <line
          class="pace"
          x1={X(1)}
          y1={Y(budget / n)}
          x2={X(n)}
          y2={Y(budget)}
        />
      )}
      {run > 0 && (
        <polygon class="area" points={areaPts} fill={"url(#" + uid + "g)"} />
      )}
      <polyline points={polyPts} filter={"url(#" + uid + "b)"} />
      <circle
        cx={X(endDay)}
        cy={Y(run)}
        r="3.8"
        filter={"url(#" + uid + "b)"}
      />
      <text x="6" y={H - 4}>
        1
      </text>
      <text x={X(endDay)} y={H - 4} text-anchor="middle" class="now">
        {endDay > 2 && endDay < n - 1 ? endDay : ""}
      </text>
      <text x={W - 6} y={H - 4} text-anchor="end">
        {n}
      </text>
    </svg>
  );
}
// The dark theme's count of a few things: a row of dots, lit for each done.
function Dots({ n, of }) {
  return (
    <div class="dotgrid line" role="img" aria-label={n + " of " + of}>
      {Array.from({ length: of }, (_, j) => (
        <i key={j} class={j < n ? "on lit" : ""} />
      ))}
    </div>
  );
}
// The dark theme's mark on a focus goal: a full 360° micro-dot ring with a
// crisp glowing progress arc sweeping clockwise from 12 o'clock.
// A goal's figure with the week's pace after it: "19 h logged · 120 of 210
// min this week". Before anything counts toward the goal, the pace alone.
const focusLine = (status, pace) =>
  !pace?.note || / of /.test(status)
    ? status
    : /^No actions yet/.test(status)
      ? pace.note
      : status + " · " + pace.note;
function StatusRing({ line, share: given }) {
  const uid = useUid("sr"),
    text = String(line || ""),
    achieved = /^Achieved\b/i.test(text),
    pctM = /^([\d.,]+)%/.exec(text),
    fracM = !pctM && /^([\d.,]+)(?:\s+of\s+([\d.,]+))?/.exec(text),
    num = (x) => Number(String(x).replace(/,/g, "")),
    share = achieved
      ? 1
      : pctM
        ? Math.max(0, Math.min(1, num(pctM[1]) / 100))
        : fracM?.[2]
          ? Math.max(0, Math.min(1, num(fracM[1]) / (num(fracM[2]) || 1)))
          : given || 0,
    // An open-ended figure shows the share it was given as a percentage.
    paced = !achieved && !pctM && !fracM?.[2] && given != null,
    C = 2 * Math.PI * 43,
    tone = share >= 1 ? " best" : share > 0 && share < 0.35 ? " warm" : "";
  return (
    <div class="focusring" aria-hidden="true">
      <svg viewBox="0 0 100 100">
        <defs>
          <BloomDef id={uid} tight={1.2} wide={4.2} alpha={0.55} />
        </defs>
        <circle class="track" cx="50" cy="50" r="43" />
        {share > 0.001 && (
          <circle
            class={"arc" + tone}
            cx="50"
            cy="50"
            r="43"
            stroke-dasharray={C * Math.min(1, share) + " " + C}
            transform="rotate(-90 50 50)"
            filter={"url(#" + uid + ")"}
          />
        )}
      </svg>
      <b>
        {achieved ? (
          <Check size={20} strokeWidth={2.2} />
        ) : paced ? (
          <>
            {Math.round(share * 100)}
            <i>%</i>
          </>
        ) : pctM ? (
          <>
            {pctM[1]}
            <i>%</i>
          </>
        ) : fracM ? (
          <>
            {fracM[1]}
            {fracM[2] && <i>/{fracM[2]}</i>}
          </>
        ) : (
          "–"
        )}
      </b>
    </div>
  );
}
// The dark theme's ring gauge: a full micro-dot ring with a luminous arc
// sweeping clockwise from 12 o'clock and the percentage inside.
function Gauge({ share, sub }) {
  const uid = useUid("gg"),
    C = 2 * Math.PI * 43,
    v = Math.max(0, Math.min(1, share || 0));
  return (
    <div class="ringgauge">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <BloomDef id={uid} tight={1.3} wide={4.8} alpha={0.56} />
        </defs>
        <circle class="track" cx="50" cy="50" r="43" />
        {v > 0.001 && (
          <circle
            class={"arc" + (v >= 1 ? " best" : "")}
            cx="50"
            cy="50"
            r="43"
            stroke-dasharray={C * v + " " + C}
            transform="rotate(-90 50 50)"
            filter={"url(#" + uid + ")"}
          />
        )}
      </svg>
      <p>
        <b>
          {Math.round((share || 0) * 100)}
          <i>%</i>
        </b>
        <small>{sub}</small>
      </p>
    </div>
  );
}
// The dark theme's water reading: the amount in millilitres over a grid of
// jewel-like glowing dots, one for each serving of the day's goal.
function WaterDots({ water, goal }) {
  const { s } = use(),
    n = Math.max(1, Math.min(12, Math.ceil(goal / (s.prefs.step || 250)))),
    full = Math.min(n, Math.floor(water / (goal / n) + 1e-6)),
    over = water > goal;
  return (
    <div class="read">
      <strong>{N(water)}</strong>
      <small>
        {over
          ? "+" + N(water - goal) + " ml over goal"
          : "of " + N(goal) + " ml"}
      </small>
      <div
        class={"dotgrid" + (over ? " over" : "")}
        role="img"
        aria-label={full + " of " + n + " servings"}
      >
        {Array.from({ length: n }, (_, j) => (
          <i key={j} class={j < full ? "on" : ""} />
        ))}
      </div>
    </div>
  );
}
// The dark theme's spending drawing: everyday spending recorded on each day
// of the week on screen, as fading luminous stems topped with glowing dots.
function SpendDays({ line }) {
  const { s, date } = use(),
    uid = useUid("sd"),
    first = monday(date),
    days = Array.from({ length: 7 }, (_, j) => shift(first, j)),
    // The same flexible spending the figure above it counts, month by month
    // where a week runs across two.
    by = Object.fromEntries(
      [...new Set(days.map(month))].flatMap((p) =>
        Object.entries(
          line
            ? calc(s, fy(p + "-15")).lineDays[line] || {}
            : calc(s, fy(p + "-15")).flexDays,
        ),
      ),
    ),
    spent = days.map((d) => by[d] || 0),
    top = Math.max(...spent, 1),
    X = (j) => 11 + j * 23,
    Y = (v) => 40 - (v / top) * 31;
  return (
    <svg
      class="spenddays"
      viewBox="0 0 160 58"
      role="img"
      aria-label={
        (line ? "Food" : "Everyday") +
        " spending by day this week: " +
        spent.filter((v) => v > 0).length +
        " days with spending"
      }
    >
      <defs>
        <BloomDef id={uid + "b"} tight={1.1} wide={3.4} alpha={0.58} />
        <linearGradient
          id={uid + "c"}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="8"
          x2="0"
          y2="40"
        >
          <stop offset="0%" stop-color="#60def5" stop-opacity="0.95" />
          <stop offset="100%" stop-color="#60def5" stop-opacity="0.14" />
        </linearGradient>
        <linearGradient
          id={uid + "w"}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="8"
          x2="0"
          y2="40"
        >
          <stop offset="0%" stop-color="#f5b562" stop-opacity="0.95" />
          <stop offset="100%" stop-color="#f5b562" stop-opacity="0.14" />
        </linearGradient>
      </defs>
      {days.map((d, j) => {
        const y = d <= date ? Y(spent[j]) : 40,
          active = d <= date && spent[j] > 0,
          isNow = d === date;
        return (
          <Fragment key={d}>
            {active && (
              <line
                class={isNow ? "now" : ""}
                x1={X(j)}
                x2={X(j)}
                y1={y}
                y2="40"
                stroke={"url(#" + uid + (isNow ? "w" : "c") + ")"}
              />
            )}
            <circle
              class={d > date ? "open" : isNow ? "now" : spent[j] ? "" : "none"}
              cx={X(j)}
              cy={y}
              r={active || isNow ? 2.8 : 2.2}
              filter={active || isNow ? "url(#" + uid + "b)" : undefined}
            />
            <text
              class={isNow ? "now" : ""}
              x={X(j)}
              y="55"
              text-anchor="middle"
            >
              {"MTWTFSS"[j]}
            </text>
          </Fragment>
        );
      })}
    </svg>
  );
}
// The dark theme's opening of Today. The greeting runs into the count of
// essentials kept, and round it stands a half-ring with one tile for each
// essential, lit as they are kept with crisp multi-layer bloom.
function DayGauge({ part, date, ess, kept, rows, now, onOpen }) {
  const uid = useUid("dg");
  let n = ess.length,
    done = ess.filter(kept).length,
    R = 150,
    gap = n > 9 ? 1.8 : 3.2,
    at = (deg) => [
      171 - R * Math.cos((deg * Math.PI) / 180),
      206 - R * Math.sin((deg * Math.PI) / 180),
    ],
    xy = (p) => p[0].toFixed(1) + " " + p[1].toFixed(1),
    arc = (j) =>
      "M" +
      xy(at((j * 180) / n + gap)) +
      "A" +
      R +
      " " +
      R +
      " 0 0 1 " +
      xy(at(((j + 1) * 180) / n - gap)),
    mid = (j) => at(((j + 0.5) * 180) / n),
    today = date === realday(),
    // Include essentials that have no rhythm row so callouts stay accurate.
    scheduled = rows.filter((r) => ess.includes(r.k)),
    extra = ess
      .filter((k) => !scheduled.some((r) => r.k === k))
      .map((k) => ({ k, title: hname(k), time: "" })),
    mine = [...scheduled, ...extra],
    last = mine.filter((r) => kept(r.k)).pop(),
    open = mine.filter((r) => !kept(r.k)),
    // What comes next today, or, with nothing left ahead, what is still open.
    next = done < n && (open.find((r) => r.time >= now) || open[0]),
    left = n - done;
  return (
    <div class="gauge">
      <h1>
        {today
          ? "Good " + part + ", " + bundle.name + "."
          : stamp(date, { weekday: "long", month: "short", day: "numeric" }) +
            "."}{" "}
        <span>
          {today
            ? "Today you’ve kept"
            : date < realday()
              ? "You kept"
              : "Kept so far"}
        </span>
      </h1>
      <button
        type="button"
        class="dial"
        onClick={onOpen}
        aria-label={done + " of " + n + " essentials kept. Show the day"}
      >
        <svg viewBox="0 0 342 214" aria-hidden="true">
          <defs>
            <BloomDef id={uid + "b"} tight={1.4} wide={5.5} alpha={0.6} />
            <radialGradient id={uid + "a"} cx="50%" cy="94%" r="62%">
              <stop offset="0%" stop-color="#6ef2b2" stop-opacity="0.16" />
              <stop offset="55%" stop-color="#60def5" stop-opacity="0.06" />
              <stop offset="100%" stop-color="#60def5" stop-opacity="0" />
            </radialGradient>
          </defs>
          {done > 0 && (
            <ellipse
              class="aura"
              cx="171"
              cy="196"
              rx="145"
              ry="118"
              fill={"url(#" + uid + "a)"}
            />
          )}
          <path
            class="ringrail"
            d={"M" + xy(at(0)) + "A" + R + " " + R + " 0 0 1 " + xy(at(180))}
          />
          {ess.map((k, j) => (
            <path
              key={k || j}
              class={j < done ? "lit" : "unlit"}
              d={arc(j)}
              filter={j < done ? "url(#" + uid + "b)" : undefined}
            />
          ))}
          {last && n > 0 && (
            <>
              <path class="lead" d={"M34 38L" + xy(mid(0))} />
              <circle class="end" cx={mid(0)[0]} cy={mid(0)[1]} r="3.2" />
            </>
          )}
          {next && n > 0 && (
            <>
              <path class="lead" d={"M308 38L" + xy(mid(n - 1))} />
              <circle
                class="end open"
                cx={mid(n - 1)[0]}
                cy={mid(n - 1)[1]}
                r="3.2"
              />
            </>
          )}
          <path class="floor" d="M6 206H336" />
        </svg>
        <span class="count">
          <b>{done}</b>
          <i>/{n}</i>
        </span>
        {last && (
          <span class="callout l">
            <u class="on" />
            <b>{last.title}</b>
            <em>Kept</em>
          </span>
        )}
        {next && (
          <span class="callout r">
            <u />
            <b>{next.title}</b>
            {next.time && <em>{next.time}</em>}
          </span>
        )}
      </button>
      <p class="gaugenote">
        {!n
          ? "No essentials are set for this day"
          : !left
            ? "Every essential kept"
            : today
              ? "essentials, with " + left + " still ahead"
              : "essentials"}
      </p>
    </div>
  );
}
// The dark theme's opening of Train, Progress: the week's training days over
// a translucent Fresnel-lit body. One callout names the muscle with the most
// working sets this week, the other a large muscle with none yet.
function BodyGauge() {
  const { s, date } = use(),
    first = monday(date),
    to = shift(first, 6),
    target = plan.habits.find((h) => h.id === "work")?.target || 5,
    week = s.sessions.filter((t) => t.date >= first && t.date <= to),
    days = new Set(week.map((w) => w.date)).size,
    sets = sum(week, (t) => setsOf(t).length),
    every = muscleVolume(
      s.sessions,
      bundle.muscles,
      first,
      to,
      s.prefs.secondary,
    ),
    // Callouts point at the front view, so they name muscles drawn on it.
    vol = every.filter((v) => anchors[v.id]),
    top = vol.filter((v) => v.count > 0).sort((a, b) => b.count - a.count)[0],
    none = ["quads", "chest", "abs", "calves", "biceps"]
      .map((k) => vol.find((v) => v.id === k))
      .find(
        (v) =>
          v &&
          !(v.count > 0) &&
          (!top || Math.abs(anchors[v.id][1] - anchors[top.id][1]) > 44),
      ),
    tidy = (x) => Math.round(x * 10) / 10,
    groups = every.filter((v) => v.count > 0).length,
    // The figure stands in the middle: a box 38 units wide, 31 from the left
    // and 44 from the top, in hundredths of the hero's width.
    call = (v, text, open) => {
      let [x, y] = anchors[v.id],
        topVal = 44 + ((y - 1) / 440) * 108.5,
        topStr = topVal.toFixed(1),
        gap = (31 + ((x - 23) / 154) * 38).toFixed(1);
      return (
        <>
          <i
            class={"lead " + (open ? "open r" : "l")}
            style={{ top: topStr + "cqw", width: "calc(" + gap + "cqw - 8px)" }}
          />
          <span
            class={"callout " + (open ? "r" : "l")}
            style={{ top: "calc(" + topStr + "cqw - 22px)" }}
          >
            <b>
              <u class={open ? "" : "on"} />
              {v.name}
            </b>
            <span>{text}</span>
          </span>
        </>
      );
    };
  return (
    <div class="gauge body">
      <h1>
        {first === monday(realday())
          ? "This week, " + bundle.name + ","
          : "Week of " + stamp(first) + ","}{" "}
        <span>you trained</span>
      </h1>
      <div class="bodydial">
        <p class="count">
          <b>{days}</b>
          <i>/{target}</i>
        </p>
        <p class="unit">training days</p>
        <div
          class="figure"
          dangerouslySetInnerHTML={{ __html: figure(top ? [top.id] : []) }}
        />
        {top &&
          call(top, tidy(top.count) + (top.count === 1 ? " set" : " sets"))}
        {none && call(none, "none yet", true)}
      </div>
      <div class="bodystats">
        <p class="sets">
          Working sets
          <b>{sets}</b>
        </p>
        <p class="sets r">
          Muscle groups
          <b>
            {groups}
            <i>/{bundle.muscles.length}</i>
          </b>
        </p>
      </div>
    </div>
  );
}
// A muscle's display name: "front_delts" is stored, "Front Delts" is shown.
const muscleName = (k) =>
  bundle.muscles.find((m) => m.id === k)?.name ||
  String(k || "").replace(/_/g, " ");
const kg = (v) => N(Math.round(v * 10) / 10);
// One lift's strength over time, as a line with its latest point marked. The
// figures are in the row beside it and, session by session, one tap away.
function Spark({ points, label }) {
  const W = 84,
    H = 34,
    pad = 6,
    vs = points.map((p) => p.v),
    lo = Math.min(...vs),
    hi = Math.max(...vs),
    x = (j) => pad + (j * (W - 2 * pad)) / (points.length - 1),
    y = (v) =>
      hi === lo ? H / 2 : H - pad - ((v - lo) * (H - 2 * pad)) / (hi - lo);
  return (
    <svg
      class="spark"
      viewBox={"0 0 " + W + " " + H}
      width={W}
      height={H}
      role="img"
      aria-label={label}
    >
      <title>{label}</title>
      <polyline
        points={points.map((p, j) => x(j) + "," + y(p.v)).join(" ")}
        fill="none"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle cx={x(points.length - 1)} cy={y(vs.at(-1))} r="4.5" />
    </svg>
  );
}
// A trend over time: a line through its points on a value axis of round
// numbers. The line of text above names one point, the latest until a
// finger, the pointer or the arrow keys pick another.
function Trend({ points, scale, tick = (v) => N(v), label, stems }) {
  const [at, At] = useS(null),
    { dark } = use(),
    uid = useUid("tr"),
    W = 320,
    H = 150,
    L = 38,
    R = 12,
    T = 12,
    B = 26,
    n = points.length,
    k = at == null || at >= n ? n - 1 : at,
    // Points sit by their own time when they carry one, so uneven gaps
    // between check-ins show as uneven; otherwise they are evenly spaced.
    timed =
      n > 1 &&
      points.every((p) => p.t != null) &&
      points[n - 1].t > points[0].t,
    f = (j) =>
      timed
        ? (points[j].t - points[0].t) / (points[n - 1].t - points[0].t)
        : j / (n - 1),
    x = (j) => (n === 1 ? (L + W - R) / 2 : L + f(j) * (W - L - R)),
    y = (v) =>
      H - B - ((v - scale.lo) * (H - T - B)) / (scale.hi - scale.lo || 1),
    pick = (e) => {
      const box = e.currentTarget.getBoundingClientRect(),
        px = ((e.clientX - box.left) / box.width) * W;
      let near = 0;
      points.forEach((_, j) => {
        if (Math.abs(x(j) - px) < Math.abs(x(near) - px)) near = j;
      });
      At(near);
    },
    ends =
      n >= 5 ? [0, Math.floor((n - 1) / 2), n - 1] : n > 1 ? [0, n - 1] : [0],
    path = points.map((p, j) => x(j) + "," + y(p.v)).join(" "),
    // The figure, then the rest of the line: the dark theme sets them apart.
    cut = points[k].text.indexOf(" · "),
    lead = cut < 0 ? points[k].text : points[k].text.slice(0, cut),
    rest = cut < 0 ? "" : points[k].text.slice(cut);
  return (
    <div class={"trend" + (stems ? " stems" : "")}>
      <p class="trendread" aria-live="polite">
        {dark ? (
          <b>
            {lead}
            {rest && <i>{rest.slice(3)}</i>}
          </b>
        ) : (
          <b>{points[k].text}</b>
        )}
        <small>{points[k].when}</small>
      </p>
      <svg
        viewBox={"0 0 " + W + " " + H}
        role="img"
        tabindex={n > 1 ? 0 : undefined}
        aria-label={label + ". " + points[k].when + ": " + points[k].text}
        onPointerDown={pick}
        onPointerMove={pick}
        onPointerLeave={(e) => e.pointerType === "mouse" && At(null)}
        onKeyDown={(e) => {
          const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (!step) return;
          e.preventDefault();
          At(Math.max(0, Math.min(n - 1, k + step)));
        }}
      >
        {dark && (
          <defs>
            <BloomDef id={uid + "b"} tight={1.2} wide={3.8} alpha={0.55} />
            <linearGradient
              id={uid + "c"}
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1={T}
              x2="0"
              y2={H - B}
            >
              <stop offset="0%" stop-color="#60def5" stop-opacity="0.95" />
              <stop offset="100%" stop-color="#60def5" stop-opacity="0.16" />
            </linearGradient>
            <linearGradient
              id={uid + "w"}
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1={T}
              x2="0"
              y2={H - B}
            >
              <stop offset="0%" stop-color="#f5b562" stop-opacity="0.95" />
              <stop offset="100%" stop-color="#f5b562" stop-opacity="0.16" />
            </linearGradient>
          </defs>
        )}
        {scale.ticks.map((v) => (
          <Fragment key={v}>
            <line class="grid" x1={L} x2={W - R} y1={y(v)} y2={y(v)} />
            <text class="axis" x={L - 7} y={y(v) + 3.5} text-anchor="end">
              {tick(v)}
            </text>
          </Fragment>
        ))}
        {ends.map((j) => (
          <text
            key={j}
            class="axis"
            x={x(j)}
            y={H - 7}
            text-anchor={
              n === 1 || (j && j < n - 1) ? "middle" : j ? "end" : "start"
            }
          >
            {points[j].x}
          </text>
        ))}
        {stems &&
          points.map((p, j) => (
            <line
              key={j}
              class={"stem" + (p.open ? " open" : "")}
              x1={x(j)}
              x2={x(j)}
              y1={y(p.v)}
              y2={y(scale.lo)}
              stroke={
                dark ? "url(#" + uid + (p.open ? "w" : "c") + ")" : undefined
              }
            />
          ))}
        {n > 1 && !stems && (
          <>
            <polygon
              class="area"
              points={
                x(0) +
                "," +
                y(scale.lo) +
                " " +
                path +
                " " +
                x(n - 1) +
                "," +
                y(scale.lo)
              }
            />
            <line class="cross" x1={x(k)} x2={x(k)} y1={T} y2={H - B} />
            <polyline
              class="line"
              points={path}
              filter={dark ? "url(#" + uid + "b)" : undefined}
            />
          </>
        )}
        {n <= 16 &&
          points.map((p, j) => (
            <circle
              key={j}
              class={"dot" + (p.open ? " open" : "")}
              cx={x(j)}
              cy={y(p.v)}
              r={stems ? 3.2 : 2.6}
              filter={dark && stems ? "url(#" + uid + "b)" : undefined}
            />
          ))}
        <circle
          class={"mark" + (points[k].open ? " open" : "")}
          cx={x(k)}
          cy={y(points[k].v)}
          r="4.8"
          filter={dark ? "url(#" + uid + "b)" : undefined}
        />
      </svg>
    </div>
  );
}
const PCT = { lo: 0, hi: 100, ticks: [0, 50, 100] };
// A weekly series (done against asked) as a percentage line.
function RateTrend({ series, unit, label }) {
  // The dark theme draws a week as a stem with a dot; a week still under way
  // is marked apart.
  const { dark } = use();
  return (
    <Trend
      stems={dark}
      label={label}
      scale={PCT}
      tick={(v) => v + "%"}
      points={series.map((w) => ({
        v: Math.round(w.rate * 100),
        open: w.partial && w.to < shift(w.from, 6),
        x: stamp(w.from),
        text:
          Math.round(w.rate * 100) +
          "% · " +
          N(w.n) +
          " of " +
          N(w.of) +
          " " +
          unit,
        when:
          w.partial && w.to < shift(w.from, 6)
            ? stamp(w.from) + " – " + stamp(w.to) + " · week so far"
            : "Week of " + stamp(w.from),
      }))}
    />
  );
}
// Training week by week: sessions done out of the training days the plan
// set. A new account has one point, and the line starts in its second week.
function TrainTrend() {
  const { s, date, redesign } = use(),
    h = plan.habits.find((x) => x.id === "work"),
    series = redesign
      ? since(strengthSeries(s, h?.target, date), firstEntry(s))
      : h
        ? since(habitSeries(s, h, date, 12), firstEntry(s))
        : [],
    done = sum(series, (w) => w.n);
  return (
    <Box cls="trendbox">
      <Heading title="Consistency" />
      {series.length && done ? (
        <>
          <small>
            Training days kept out of the days your plan set, week by week.
          </small>
          <RateTrend
            series={series}
            unit="training days"
            label="Training days kept each week, as a share of the days planned"
          />
          {series.length === 1 && (
            <small>The line starts once a second week is recorded.</small>
          )}
        </>
      ) : (
        <p>
          Finish your first workout and this chart starts: one point a week,
          showing the share of your planned training days you kept.
        </p>
      )}
    </Box>
  );
}
function MainLifts() {
  const { s, open, dark } = use(),
    uid = useUid("ml"),
    [all, A] = useS(false),
    every = liftTrends(s.sessions, s.ex, 99),
    // The dark theme shows the first three as connected rings and lists the
    // rest on request; the light theme lists four.
    lead = dark ? every.slice(0, 3) : [],
    shown = dark ? 3 : 4,
    list = dark ? (all ? every.slice(3) : []) : all ? every : every.slice(0, 4),
    C = 2 * Math.PI * 43;
  return (
    <Box cls="lifts">
      <Heading title="Main lifts" />
      {every.length ? (
        <small>
          {dark
            ? "Estimated one-rep max. Each ring is the latest session against your best; mint marks a new best."
            : "Estimated one-rep max from your best set in each session. Favourites come first."}
        </small>
      ) : (
        <p>
          Log the same lift in two sessions and its strength trend appears here.
        </p>
      )}
      {lead.length > 0 && (
        <div class="liftrings" style={{ "--n": lead.length }}>
          {lead.map((t, idx) => {
            let best = Math.max(...t.points.map((p) => p.v)),
              top = t.points.length > 1 && t.last >= best,
              pct = t.first ? Math.round((100 * t.change) / t.first) : 0,
              ratio = Math.max(0, Math.min(1, t.last / (best || 1))),
              tone = top ? "best" : idx === 1 ? "warm" : "cool",
              fid = uid + "f" + idx;
            return (
              <Fragment key={t.ex.id}>
                {idx > 0 && (
                  <div class="liftconn" aria-hidden="true">
                    <i />
                    <span />
                    <i />
                  </div>
                )}
                <Btn
                  cls={"liftring " + tone}
                  title={t.ex.name}
                  onClick={() => open(t.ex.name, Exercise, { item: t.ex })}
                >
                  <div class="ringbox">
                    <svg viewBox="0 0 100 100" aria-hidden="true">
                      <defs>
                        <BloomDef
                          id={fid}
                          tight={1.3}
                          wide={4.6}
                          alpha={0.58}
                        />
                      </defs>
                      <circle class="track" cx="50" cy="50" r="43" />
                      {ratio > 0.001 && (
                        <circle
                          class={"arc " + tone}
                          cx="50"
                          cy="50"
                          r="43"
                          stroke-dasharray={C * ratio + " " + C}
                          transform="rotate(-90 50 50)"
                          filter={"url(#" + fid + ")"}
                        />
                      )}
                    </svg>
                    <span class="val">
                      <b>{kg(t.last)}</b>
                      <i>kg</i>
                    </span>
                    <small>
                      {!pct
                        ? "level"
                        : (pct > 0 ? "+" : "−") + Math.abs(pct) + "%"}
                    </small>
                  </div>
                  <u class={tone}>
                    <span>{t.ex.name}</span>
                  </u>
                </Btn>
              </Fragment>
            );
          })}
        </div>
      )}
      {list.map((t) => {
        let up = t.change >= 0,
          line =
            kg(t.last) +
            " kg · " +
            (Math.abs(t.change) < 0.05
              ? "level"
              : (up ? "up " : "down ") + kg(Math.abs(t.change)) + " kg") +
            " since " +
            stamp(t.points[0].date);
        return (
          <Btn
            cls="item lift"
            onClick={() => open(t.ex.name, Exercise, { item: t.ex })}
          >
            <span class="grow">
              <b>{t.ex.name}</b>
              <small>{line}</small>
            </span>
            <Spark
              points={t.points}
              label={
                t.ex.name +
                ": " +
                kg(t.first) +
                " to " +
                kg(t.last) +
                " kg over " +
                t.points.length +
                " sessions"
              }
            />
            <ChevronRight size={16} />
          </Btn>
        );
      })}
      {every.length > shown && (
        <B cls="wide more" onClick={() => A(!all)}>
          {all ? "Show fewer" : "All " + every.length + " lifts"}
        </B>
      )}
    </Box>
  );
}
// An exercise of your own, added to the library. It starts with sensible
// ranges; the program editor and the session set the rest.
function NewExercise() {
  let { commit } = use(),
    [name, L] = useS(""),
    [muscle, M] = useS(bundle.muscles[0]?.id || ""),
    [gear, G] = useS("Dumbbell"),
    [kind, K] = useS("weight_reps");
  return (
    <Form
      label="Add to library"
      submit={() =>
        commit((x) => {
          let title = name.trim();
          if (!title) throw Error("Give the exercise a name.");
          if (x.ex.some((e) => e.name.toLowerCase() === title.toLowerCase()))
            throw Error("That exercise is already in your library.");
          let timed = kind === "duration";
          x.ex.push({
            id: id(),
            name: title,
            focus: "Controlled tempo, full range",
            notes: "",
            builtIn: false,
            archived: false,
            createdAt: Date.now(),
            equipment: gear,
            defaultMin: timed ? 30 : 8,
            defaultMax: timed ? 60 : 12,
            defaultRest: 90,
            incrementKg: /weight/.test(kind) ? 2.5 : 0,
            trackingType: kind,
            primaryMuscle: muscle,
            secondaryMuscles: [],
          });
        }, "Exercise added")
      }
    >
      <Field label="Exercise name" v={name} set={L} required autoFocus />
      <label>
        Main muscle
        <select value={muscle} onChange={(e) => M(e.target.value)}>
          {bundle.muscles.map((m) => (
            <option value={m.id}>{m.name}</option>
          ))}
        </select>
      </label>
      <small>Equipment</small>
      <Chips
        v={gear}
        set={G}
        opts={["Barbell", "Dumbbell", "Machine", "Cable", "Bodyweight"]}
      />
      <small>How it is logged</small>
      <Chips
        v={kind}
        set={K}
        opts={[
          ["weight_reps", "Weight × reps"],
          ["bodyweight_added", "Bodyweight + load"],
          ["reps_only", "Reps only"],
          ["duration", "Timed"],
        ]}
      />
    </Form>
  );
}
function Train() {
  let env = use(),
    { s, date, sub, open, go, edit } = env,
    [q, Q] = useS(""),
    [d, D] = useS(date),
    [more, X] = useS(false),
    first = monday(date),
    p = openDay(s, d),
    hist = s.sessions.slice().sort((a, b) => b.date.localeCompare(a.date)),
    week = hist.filter((t) => t.date >= first && t.date <= shift(first, 6)),
    all = week.flatMap(setsOf),
    finished = hist.find((a) => a.date === d),
    list = p?.items.map((i) => s.ex.find((e) => e.id === i.exerciseId)) || [];
  let workTarget = plan.habits.find((h) => h.id === "work")?.target || 5,
    weekDone = new Set(week.map((w) => w.date)).size;
  let trainStats = (
    <Box>
      <Heading title="This week" />
      <div class="trainingtotal row">
        <Ring n={Math.min(workTarget, weekDone)} t={workTarget} />
        <div>
          <h2>
            {weekDone} of {workTarget}
          </h2>
          <small>{all.length} working sets</small>
        </div>
      </div>
      <B cls="wide" onClick={() => go("Train", "Progress")}>
        History & progress <ArrowRight size={15} />
      </B>
    </Box>
  );
  let history = (
    <Box>
      <Heading title="Workout history" />
      {hist.length ? (
        hist
          .slice(0, more ? undefined : 6)
          .map((w) => (
            <Row
              title={w.title}
              icon={History}
              sub={stamp(w.date) + " · " + historySummary(w)}
              click={() => open(w.title, WorkoutDetail, { item: w })}
            />
          ))
      ) : (
        <p>
          No sessions yet. Each finished workout is listed here with its date,
          sets, total weight lifted and length. Tap one to see every set.
        </p>
      )}
      {hist.length > 6 && (
        <B cls="wide more" onClick={() => X(!more)}>
          {more ? "Show fewer" : "All " + hist.length + " sessions"}
        </B>
      )}
    </Box>
  );
  if (sub === "Progress")
    return (
      <>
        {env.dark && <BodyGauge />}
        <MuscleMap />
        <div class="cols">
          <div class="stack">
            <MainLifts />
            <BodyCard />
          </div>
          <div class="stack">
            <TrainTrend />
            {history}
          </div>
        </div>
      </>
    );
  if (sub === "Library")
    return (
      <Box>
        <Heading
          title={s.ex.length + " exercises"}
          label="Add exercise"
          action={() => open("New exercise", NewExercise)}
        />
        <Field label="Find by exercise, muscle or equipment" v={q} set={Q} />
        {s.ex
          .filter((e) =>
            [e.name, e.primaryMuscle, muscleName(e.primaryMuscle), e.equipment]
              .join(" ")
              .toLowerCase()
              .includes(q.toLowerCase()),
          )
          .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite))
          .map((e) => (
            <Row
              title={e.name}
              sub={muscleName(e.primaryMuscle) + " · " + e.equipment}
              icon={e.favorite ? Bookmark : Dumbbell}
              click={() => open(e.name, Exercise, { item: e })}
            />
          ))}
      </Box>
    );
  return (
    <>
      <div class="week">
        {Array.from({ length: 7 }, (_, j) => shift(first, j)).map((t) => (
          <Btn cls={d === t ? "sel" : ""} onClick={() => D(t)}>
            {days[dayname(t)]}
            <b>{+t.slice(-2)}</b>
            {value(s, t, "work") ? (
              <Check size={15} aria-label="Done" />
            ) : openDay(s, t) ? (
              <u aria-label="Strength session" />
            ) : dayname(t) === 1 ? (
              <Moon size={15} aria-label="Rest day" />
            ) : (
              <u class="light" aria-label="Light day" />
            )}
          </Btn>
        ))}
      </div>
      <div class="weekkey" aria-hidden="true">
        <span>
          <u /> Strength
        </span>
        <span>
          <u class="light" /> Light
        </span>
        <span>
          <Moon size={13} /> Rest
        </span>
        <span>
          <Check size={13} /> Done
        </span>
      </div>
      <div class="cols">
        <div class="stack">
          <section class="darkpanel training">
            <div class="kicker">
              {stamp(d)} · {p ? "Strength" : "Recovery"}
            </div>
            <h2>
              {p?.name || (dayname(d) === 1 ? "Rest day" : "Light cardio")}
            </h2>
            <p>
              {p
                ? list.length +
                  " exercises · " +
                  sum(p.items, (i) => i.sets) +
                  " sets"
                : "Keep the day flexible."}
            </p>
            {s.active || p ? (
              <Big
                onClick={() =>
                  finished && !s.active
                    ? open("Workout summary", WorkoutDetail, { item: finished })
                    : begin(env, p, d)
                }
              >
                {s.active ? "Resume" : finished ? "Summary" : "Start workout"}
                <ArrowRight size={16} />
              </Big>
            ) : (
              dayname(d) !== 1 && (
                <Big onClick={() => env.toggle("work", d)}>
                  {value(s, d, "work") ? "Recovery logged" : "Log recovery"}
                </Big>
              )
            )}
            {p && (
              <div
                dangerouslySetInnerHTML={{
                  __html: anatomy(
                    list.flatMap((e) => [
                      e.primaryMuscle,
                      ...e.secondaryMuscles,
                    ]),
                  ),
                }}
              />
            )}
          </section>
          {p && (
            <Box>
              <Heading
                title="Exercises"
                label="Edit program"
                action={() =>
                  open("Program", PlanEdit, {
                    k: tripFor(s, d)?.program ?? s.program,
                  })
                }
              />
              {p.items.map((it, j) => (
                <Row
                  icon={Dumbbell}
                  title={list[j].name}
                  sub={
                    it.sets +
                    " × " +
                    it.min +
                    "–" +
                    it.max +
                    " · " +
                    it.rest +
                    "s rest"
                  }
                  click={() => open(list[j].name, Exercise, { item: list[j] })}
                />
              ))}
            </Box>
          )}
        </div>
        <div class="stack">
          {trainStats}
          <Box>
            <Heading title="Training plan" />
            {s.programs.map((x, k) => (
              <Row
                title={x.name}
                click={() => edit((a) => (a.program = k))}
                end={<Mark on={k === s.program} />}
              />
            ))}
            <small>
              Tick a plan to follow it. Edit or copy it from “Edit program”
              above the exercises.
            </small>
          </Box>
        </div>
      </div>
    </>
  );
}

// Month-end housekeeping surfaces here when it is due, so closing a month
// does not depend on remembering where the link is.
function Commitments() {
  const { s, date: day, open, go, jump } = use(),
    date = fy(day),
    m = calc(s, date),
    bills = paidSummary(s, date).open.filter((x) =>
      ["sister", "holder"].includes(x.id),
    );
  const due = Number(date.slice(5, 7)) % 2 === 0 && m.bal.tithe > 0,
    closed = !!s.closed[m.p],
    dom = +date.slice(8),
    last = new Date(+date.slice(0, 4), +date.slice(5, 7), 0).getDate(),
    // The last three days of a month, and the first week of the next one
    // while the month before is still open.
    closeNow = !closed && day >= START && dom >= last - 2,
    prev = dom <= 7 && date.slice(0, 7) > month(START) ? shift(date, -dom) : "",
    closePrev = prev && !s.closed[prev.slice(0, 7)] ? prev : "";
  const rows = !closed && (bills.length > 0 || due);
  if (!rows && !closeNow && !closePrev) return null;
  return (
    <Box>
      <Heading title="This month" label="Money" action={() => go("Money")} />
      {closePrev && (
        <Row
          title={"Close " + stamp(closePrev, { month: "long" })}
          sub="Still open · check balances and close it"
          icon={Check}
          click={() => {
            jump(closePrev);
            go("Money", "Overview");
          }}
        />
      )}
      {closeNow && (
        <Row
          title={"Review & close " + stamp(date, { month: "long" })}
          sub="Check balances against your bank"
          icon={Check}
          click={() => open("Review & close", Reconcile)}
        />
      )}
      {!closed &&
        bills.map((l) => (
          <Row
            key={l.id}
            title={l.name}
            sub="Record payment"
            click={() => open("Pay " + l.name, Expense, { cat: l.id })}
          />
        ))}
      {!closed && due && (
        <Row
          title="Send tithe to church"
          sub="Two-month cycle"
          click={() => open("Send tithe", Move, { mode: "Tithe" })}
        />
      )}
    </Box>
  );
}
const allowed = (d, k) => applies(habitOf(k), d),
  // The name of the day off a weekday is given over to, if any: a public
  // holiday or a day off the person added. A weekend is already a day off.
  dayOff = (s, d) =>
    dayname(d) >= 1 && dayname(d) <= 5 ? holiday(d, s.daysOff) : undefined,
  routine = (s, d) => routineOn(plan, d, !!s.exceptions[d], !!dayOff(s, d));
function FocusBar() {
  let { s, edit } = use(),
    a = s.timer,
    [now, T] = useS(Date.now());
  useEffect(() => {
    let h = setInterval(() => T(Date.now()), 500);
    return () => clearInterval(h);
  }, []);
  let used = Math.max(
    0,
    Math.floor((a.elapsed + (a.at ? now - a.at : 0)) / 1000),
  );
  return (
    <div class="rest spread">
      <div>
        {hname(a.k)} · {Math.floor(used / 60)}:{pad(used % 60)}
      </div>
      <Btn
        onClick={() =>
          edit((x) => {
            x.timer = { ...a, at: a.at ? 0 : Date.now(), elapsed: used * 1000 };
          })
        }
      >
        {a.at ? "Pause" : "Resume"}
      </Btn>
      <Btn
        onClick={() =>
          edit(
            (x) => {
              let n = Math.floor(used / 60);
              (x.checks[a.date] ??= {})[a.k] = value(x, a.date, a.k) + n;
              delete x.timer;
            },
            "Logged " + Math.floor(used / 60) + " min",
          )
        }
      >
        Finish
      </Btn>
    </div>
  );
}
function Focus({ k }) {
  let { s, date, commit, redesign } = use();
  const schedule =
    redesign && modeAt(s, date) ? weeklyPlan(s, plan, date) : null;
  const session = schedule?.rows[(dayname(date) + 6) % 7].find(
    (r) => r.k === k,
  )?.minutes;
  const target = schedule?.time.find((h) => h.id === k)?.target ?? mins(k);
  const [m, M] = useS(session || habitOf(k)?.session || 60);
  return (
    <>
      <p>
        {weekSum(s, date, k)} / {target} min this week
      </p>
      {!s.timer && (
        <Big
          onClick={() =>
            commit(
              (x) => (x.timer = { k, date, at: Date.now(), elapsed: 0 }),
              "Focus timer started",
            )
          }
        >
          Start timer
        </Big>
      )}
      <Form
        submit={() =>
          commit((x) => {
            (x.checks[date] ??= {})[k] = value(x, date, k) + Number(m);
          })
        }
        label="Log minutes"
      >
        <Amount v={m} set={M} label="Add minutes manually" max="1440" />
      </Form>
    </>
  );
}
// The day's passage. The plan has one for each day of an ordinary year, so
// the last day of a leap year is left for catching up.
const passage = (d) =>
  guide.reading.days[ordinal(d) - 1] || "A day to catch up on any passage";
function Reading() {
  let { s, date, toggle, val, edit } = use(),
    n = ordinal(date),
    all = guide.reading.days.length;
  let past = guide.reading.days
    .map((a, j) => j + 1)
    .filter(
      (x) =>
        x < n &&
        !value(s, shift(START, x - 1), "read") &&
        !s.checks["passage" + x],
    );
  if (date < START)
    return (
      <>
        <div class="kicker">Plan starts Jan 1, {YEAR}</div>
        <p>
          Your {all}-day reading plan begins on January 1. Until then, mark the
          days you read.
        </p>
        <Big onClick={() => toggle("read")}>
          {val("read") ? "Read today · Undo" : "Mark as read"}
        </Big>
      </>
    );
  return (
    <>
      <div class="kicker">
        {n > all ? "Plan complete" : "Day " + n + " of " + all}
      </div>
      <p>{passage(date)}</p>
      <Big onClick={() => toggle("read")}>
        {val("read") ? "Read today · Undo" : "Mark as read"}
      </Big>
      <h4>Catch up · {past.length} remaining</h4>
      {past.slice(0, 5).map((k) => (
        <Row
          title={guide.reading.days[k - 1]}
          sub={"Day " + k + " · Mark passage covered"}
          click={() => edit((x) => (x.checks["passage" + k] = true))}
        />
      ))}
      <small>Catch-up changes passage coverage only.</small>
    </>
  );
}
function perform(env, k) {
  const { date, s, open, toggle } = env;
  if (k === "work" && openDay(s, date) && !s.exceptions[date]) {
    if (!trained(s, date)) begin(env, openDay(s, date), date);
    else env.go("Train");
  } else if (k === "read") open("Today’s reading", Reading);
  else if (mins(k)) open(hname(k), Focus, { k });
  else toggle(k);
}
function Task({ old, goal, template }) {
  let { s, commit, date } = use(),
    [title, V] = useS(old?.title || ""),
    [due, D] = useS(old?.date ?? date),
    [repeat, R] = useS(old?.repeat || "Once"),
    [text, T] = useS(
      old?.lines?.map((x) => x.name).join("\n") || template || "",
    );
  return (
    <Form
      submit={() =>
        commit((x) => {
          if (!title.trim()) throw Error("Enter a task.");
          let lines = text
            .split("\n")
            .map((t) => t.trim())
            .filter(Boolean)
            .map((name) => ({
              name,
              done: old?.lines?.find((l) => l.name === name)?.done || false,
            }));
          let a = {
            ...old,
            id: old?.id || id(),
            goal: old?.goal || goal,
            date: due,
            title,
            repeat,
            lines,
          };
          if (old) x.tasks[x.tasks.findIndex((t) => t.id === a.id)] = a;
          else x.tasks.push(a);
        })
      }
    >
      <Field
        label="What do you need to do?"
        v={title}
        set={V}
        required
        autoFocus
      />
      <Field label="Due date · clear for inbox" type="date" v={due} set={D} />
      <Chips
        v={repeat}
        set={R}
        opts={["Once", "Daily", "Weekly", "Every 3 weeks", "Monthly"]}
      />
      <label>
        Checklist · one item per line
        <textarea value={text} onInput={(e) => T(e.target.value)} />
      </label>
      {old && (
        <Sure
          label="Delete task"
          ask="Delete this task?"
          yes="Delete"
          act={() =>
            commit(
              (x) => (x.tasks = x.tasks.filter((t) => t.id !== old.id)),
              "Task deleted",
            )
          }
        />
      )}
    </Form>
  );
}
function Tasks({ all = false, goal }) {
  let { s, open, date, edit } = use(),
    [older, O] = useS(false);
  let items = s.tasks
    .filter((t) => !t.meal)
    .filter((t) =>
      goal ? t.goal === goal : all || (!t.done && (!t.date || t.date <= date)),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  function finish(t) {
    edit((x) => {
      let i = x.tasks.find((z) => z.id === t.id);
      i.done = !i.done;
      if (
        i.done &&
        i.repeat !== "Once" &&
        !x.tasks.some((z) => z.parent === i.id)
      ) {
        let a = i.date || date,
          d = shift(
            a,
            i.repeat === "Daily" ? 1 : i.repeat === "Every 3 weeks" ? 21 : 7,
          );
        if (i.repeat === "Monthly") {
          let first = shift(month(a) + "-01", 32).slice(0, 7) + "-01";
          d = shift(
            first,
            Math.min(
              +a.slice(8),
              +shift(shift(first, 32).slice(0, 7) + "-01", -1).slice(8),
            ) - 1,
          );
        }
        if (inRange(d))
          x.tasks.push({
            ...i,
            date: d,
            parent: i.id,
            id: id(),
            done: false,
            lines: i.lines.map((l) => ({ ...l, done: false })),
          });
      }
    });
  }
  if (!items.length && !all && !goal) return null;
  // On Today the list leads with what is due now. Tasks from earlier days
  // fold into one line, so a backlog cannot push the day off the screen.
  const overdue = (t) => !t.done && t.date && t.date < date;
  let fold = !all && !goal,
    late = fold ? items.filter(overdue) : [],
    shown = fold && !older ? items.filter((t) => !overdue(t)) : items;
  return (
    <Box>
      <Heading
        title={goal ? "Next actions" : "Tasks"}
        label="Add task"
        action={() => open("Task", Task, { goal })}
      />
      {shown.map((t) => (
        <Fragment key={t.id}>
          <div class={"spread " + (overdue(t) ? "late" : "")}>
            <Row
              title={t.title}
              sub={
                t.date
                  ? (overdue(t) ? "Overdue · " : "") + stamp(t.date)
                  : "Inbox"
              }
              end={<Mark on={t.done} />}
              click={() => finish(t)}
            />
            <Circle
              title="Edit task"
              icon={Pencil}
              onClick={() => open("Task", Task, { old: t })}
            />
          </div>
          {!t.done &&
            t.lines.map((l, j) => (
              <Row
                key={l.name + ":" + j}
                title={l.name}
                end={<Mark on={l.done} />}
                click={() =>
                  edit((x) => {
                    x.tasks.find((a) => a.id === t.id).lines[j].done = !l.done;
                  })
                }
              />
            ))}
        </Fragment>
      ))}
      {!shown.length && !late.length && <small>No open tasks.</small>}
      {fold && !shown.length && late.length > 0 && (
        <small>Nothing due today.</small>
      )}
      {late.length > 0 && (
        <B cls="wide more" onClick={() => O(!older)}>
          {older
            ? "Hide earlier tasks"
            : late.length + " earlier " + (late.length > 1 ? "tasks" : "task")}
          <ChevronRight size={14} />
        </B>
      )}
    </Box>
  );
}
// The day in one list: the rhythm in time order, every habit tickable where
// it stands, the block in progress marked. An essential with no block of its
// own is listed at the end, so all of them can always be ticked here.
function DayPlan() {
  let env = use(),
    { s, date, clock, val, edit, toggle } = env,
    rows = routine(s, date),
    ess = essentialsOn(plan, date),
    p = openDay(s, date),
    live = date === realday(),
    cur = live ? currentBlock(rows, hhmm(clock)) : -1,
    done = sum(ess, (k) => Number(!!val(k)));
  let extra = ess
    .filter((k) => !rows.some((r) => r.k === k))
    .map((k) => ({ k, title: hname(k), time: "" }));
  const note = (k, detail, quiet) =>
    k === "work"
      ? trained(s, date)
        ? "Logged in Train"
        : p && !s.exceptions[date]
          ? p.name + " · " + p.items.length + " exercises"
          : "Active recovery"
      : k === "read"
        ? date < START
          ? "Reading plan starts Jan 1"
          : passage(date)
        : mins(k)
          ? weekSum(s, date, k) + " / " + mins(k) + " min this week"
          : k && !ess.includes(k) && habitOf(k)?.days
            ? weekSum(s, date, k) +
              " of " +
              habitOf(k).days.length +
              (habitOf(k).days.join() === "1,2,3,4,5" ? " weekdays" : " days")
            : !k && !quiet
              ? detail
              : "";
  return (
    <Box cls="time dayplan">
      <Heading title="Your day">
        <div class="pills">
          <B
            title="Edit your daily rhythm"
            onClick={() => env.open("Daily rhythm", RhythmList)}
          >
            <Pencil size={16} />
            Edit
          </B>
          <B
            onClick={() =>
              edit((x) => (x.exceptions[date] = !s.exceptions[date]))
            }
          >
            {s.exceptions[date] ? "Restore day" : "Busy day"}
          </B>
        </div>
      </Heading>
      <small class="tally">
        {done} of {ess.length} essentials done
      </small>
      {dayOff(s, date) && (
        <small class="hint dayoff">
          {dayOff(s, date)} · a day off, so today follows your Saturday rhythm.
        </small>
      )}
      <div class="timeline">
        {[...rows, ...extra].map(({ k, title, time, detail, quiet }, j) => {
          let on = k ? val(k) > 0 : false,
            core = ess.includes(k),
            // The workout and the reading open their own screen, so their
            // tick is a second target; the rest tick from anywhere on the row.
            own =
              (k === "work" && p && !s.exceptions[date] && !trained(s, date)) ||
              k === "read",
            locked = k === "work" && trained(s, date),
            sub = note(k, detail, quiet),
            text = (
              <span class="what">
                <b>{title}</b>
                {core && <i class="tag">Essential</i>}
                {sub && <small>{sub}</small>}
              </span>
            );
          return (
            <div
              key={k || time + ":" + title + ":" + j}
              class={
                "trow " +
                (k ? "keyed " : "") +
                (core ? "core " : "") +
                (on ? "done " : "") +
                (j === cur ? "cur" : "")
              }
            >
              <span class="when">
                {time || "Any"}
                {j === cur && <i>Now</i>}
              </span>
              <em />
              {!k ? (
                <div class="act">{text}</div>
              ) : own ? (
                <>
                  <Btn cls="act" onClick={() => perform(env, k)}>
                    {text}
                    <ChevronRight size={16} />
                  </Btn>
                  <Btn
                    cls="tick"
                    title={(on ? "Untick " : "Tick ") + title}
                    aria-pressed={on}
                    onClick={() => toggle(k)}
                  >
                    <Mark on={on} />
                  </Btn>
                </>
              ) : (
                <Btn
                  cls="act wide"
                  aria-pressed={mins(k) ? undefined : on}
                  disabled={locked}
                  onClick={() => perform(env, k)}
                >
                  {text}
                  {mins(k) ? (
                    <span class="mins">{val(k) ? val(k) + " min" : "Log"}</span>
                  ) : (
                    <Mark on={on} />
                  )}
                </Btn>
              )}
            </div>
          );
        })}
      </div>
      <small>
        Supporting habits are tracked separately and never count against the
        day.
      </small>
    </Box>
  );
}
const bookGoal = () =>
  plan.goals.find(
    (g) => g.kind === "count" && /book|novel/i.test(g.unit + " " + g.title),
  );
function shortcutAvailable(name, redesign) {
  if (name === "Books") return redesign && !!bookGoal();
  if (name === "Plan") return redesign;
  if (name === "Study" || name === "German")
    return redesign && mins(name.toLowerCase()) > 0;
  return true;
}
function TodayPlan() {
  const { s, date } = use();
  const rows = weeklyPlan(s, plan, date).rows[(dayname(date) + 6) % 7].filter(
    (r) => !s.exceptions[date] || essentialsOn(plan, date).includes(r.k),
  );
  return (
    <>
      {rows.map((r) => (
        <Row title={r.title} sub={r.detail} end={r.time} />
      ))}
      {!rows.length && <p>No blocks scheduled.</p>}
    </>
  );
}
const actions = {
  Note: [Notebook, (e) => e.open("Moment", Moment)],
  Expense: [Wallet, (e) => e.open("Add expense", Expense)],
  Water: [
    Droplet,
    (e) =>
      e.redesign
        ? e.open("Hydration", Hydration)
        : e.edit((x) => {
            (x.checks[e.date] ??= {}).water =
              value(x, e.date, "water") + x.prefs.step;
          }, e.s.prefs.step + " ml added"),
  ],
  Study: [Notebook, (e) => perform(e, "study")],
  German: [Notebook, (e) => perform(e, "german")],
  Books: [
    Notebook,
    (e) => {
      const g = bookGoal();
      if (!g) return e.open("Goal progress", GoalPick);
      e.open(g.title, GoalDetail, { k: g.key, add: !reachedOn(e.s, g) });
    },
  ],
  Plan: [Calendar, (e) => e.open("Today’s plan", TodayPlan)],
  Task: [Notebook, (e) => e.open("Task", Task)],
  Income: [ArrowDownLeft, (e) => e.open("Record income", Income)],
  Transfer: [ArrowRightLeft, (e) => e.open("Move money", Move)],
  Workout: [Dumbbell, (e) => e.go("Train")],
  Habits: [Check, (e) => e.go("Goals", "Habits")],
  Calendar: [Calendar, (e) => e.go("Life", "Calendar")],
};
const shortcuts = (display) =>
  display.shortcuts || ["Expense", "Water", "Note"];
function Shortcuts() {
  const { display, customize, close, redesign } = use();
  const [items, change] = useS(
    redesign
      ? ["Expense", ...shortcuts(display).filter((n) => n !== "Expense")].slice(
          0,
          3,
        )
      : shortcuts(display),
  );
  return (
    <>
      <p>
        {redesign
          ? "Expense stays pinned. Pick two more shortcuts. A new choice replaces the last one."
          : "Choose three shortcuts for this device."}
      </p>
      {Object.keys(actions).map((name) => {
        const on = items.includes(name);
        if (!on && !shortcutAvailable(name, redesign)) return null;
        return (
          <Row
            key={name}
            icon={actions[name][0]}
            title={name}
            end={<Mark on={on} />}
            click={
              redesign && name === "Expense"
                ? undefined
                : () =>
                    change(
                      on
                        ? items.filter((n) => n !== name)
                        : items.length < 3
                          ? [...items, name]
                          : redesign
                            ? [...items.slice(0, 2), name]
                            : items,
                    )
            }
          />
        );
      })}
      <Big
        disabled={items.length !== 3}
        onClick={() => {
          customize({ shortcuts: items });
          close();
        }}
      >
        Save shortcuts
      </Big>
    </>
  );
}
function PickToday() {
  const { customize, close, date } = use();
  return (
    <>
      <p>
        Pick a goal to show today on this device. Your yearly focus stays the
        same.
      </p>
      <Row
        icon={Sunrise}
        title="Daily essentials"
        click={() => {
          customize({ today: { date } });
          close();
        }}
      />
      {plan.goals.map((g) => (
        <Row
          key={g.id}
          title={g.title}
          lead={<GoalEmblem kind={goalIcon(g)} />}
          click={() => {
            customize({ today: { date, key: g.key } });
            close();
          }}
        />
      ))}
    </>
  );
}
function Today() {
  let env = use(),
    { s, date, day, clock, val, toggle, open, edit, setVal, go } = env;
  let h = date === realday() ? new Date(clock).getHours() : (s.prefs.hour ?? 6),
    // The greeting and its scene speak to the person now, whichever day is on
    // screen: morning from 04:00, afternoon from noon, evening from 18:00.
    now = new Date(clock).getHours(),
    part =
      now >= 18 || now < 4 ? "evening" : now >= 12 ? "afternoon" : "morning",
    // Before the 04:00 rollover the day shown is still the one that is ending.
    late = h < 4 ? 23 : h,
    active = tripFor(s, date),
    // A trip leaving within a week that still has something open.
    soon = s.trips
      .filter(
        (t) =>
          t.start > date &&
          t.start <= shift(date, 7) &&
          readiness(t, date)?.open.length,
      )
      .sort((a, b) => a.start.localeCompare(b.start))[0],
    soonIn = soon ? tripDays({ start: date, end: soon.start }).length - 1 : 0,
    p = openDay(s, date),
    water = val("water"),
    m = calc(s, fy(date)),
    // The card beside Hydration follows the food budget where there is one:
    // what is left of today's share, or how far over, and over the month
    // once that is spent.
    food = lineToday(s, fy(date), "food"),
    foodOver = !!food && (food.monthLeft < 0 || food.left < 0),
    foodLeft = !food ? 0 : food.monthLeft < 0 ? food.monthLeft : food.left,
    ess = essentialsOn(plan, date),
    done = sum(ess, (k) => Number(!!val(k))),
    a = routine(s, date).find(
      (a) =>
        a.k &&
        !val(a.k) &&
        (+a.time.slice(0, 2) >= late - 1 || late <= 6) &&
        !(h >= 9 && h < 18 && day > 0 && day < 6 && +a.time.slice(0, 2) < 18),
    ),
    // Supporting habits for the day. One with a block of its own is ticked in
    // the day's list, so it is not repeated here.
    supporting = plan.habits.filter(
      (x) =>
        !minutes(x) &&
        applies(x, date) &&
        !essentialOn(x, date) &&
        ((!env.redesign && x.target) ||
          !routine(s, date).some((r) => r.k === x.id)),
    ),
    // Essentials whose time went by unticked stay on show under "Up next".
    missed =
      date === realday()
        ? stillOpen(routine(s, date), ess, (k) => !!val(k), hhmm(clock), a?.k)
        : [];
  let t =
      a?.k === "work" && !s.exceptions[date]
        ? p?.name || "Active recovery"
        : a?.title || "Day complete",
    sub =
      a?.k === "work" && p
        ? p.items.length +
          " exercises · " +
          sum(p.items, (z) => z.sets) +
          " sets"
        : a?.k === "read"
          ? date < START
            ? "Reading plan starts Jan 1"
            : passage(date)
          : a?.detail;
  let yesterday = shift(date, -1);
  if (env.redesign)
    return (
      <div class="stack">
        <NewYear />
        {date === realday() && <PayDue today />}
        {active && (
          <Box cls="tripnow">
            <Row
              title={active.name}
              icon={Plane}
              sub={
                "Trip in progress" +
                (readiness(active, date)?.open.length
                  ? " · " + readiness(active, date).line
                  : "")
              }
              click={() => open(active.name, Trip, { tid: active.id })}
            />
            {planOn(active, date).map((p) => (
              <Row
                title={p.title}
                sub={p.time || "Any time"}
                end={<Mark on={p.done} />}
                click={() =>
                  edit((x) => togglePlan(tripIn(x, active.id), p.id))
                }
              />
            ))}
            {(active.plan?.length > 0 || planOn(active, date).length > 0) && (
              <B
                cls="wide"
                onClick={() => open("Day plan", TripPlan, { tid: active.id })}
              >
                Whole plan <ArrowRight size={15} />
              </B>
            )}
          </Box>
        )}
        {!active && soon && (
          <Box cls="tripnow">
            <Row
              title={soon.name}
              icon={Plane}
              sub={
                (soonIn === 1 ? "Tomorrow" : "In " + soonIn + " days") +
                " · " +
                readiness(soon, date).line
              }
              click={() => open(soon.name, Trip, { tid: soon.id })}
            />
          </Box>
        )}
        {!s.exceptions[date] && (
          <Box>
            <Heading
              title="Supporting habits"
              label="Week"
              action={() => go("Goals", "Habits")}
            />
            {supporting.length === 0 && (
              <p class="quiet">
                Nothing extra today. Habits with a time of their own are in Your
                day.
              </p>
            )}
            {supporting.map((h) => (
              <Fragment key={h.id}>
                <Row
                  title={h.title}
                  icon={
                    { breakfast: CookingPot, meal: CookingPot }[h.id] || Leaf
                  }
                  sub={
                    h.id === "meal"
                      ? s.tasks.find((t) => t.meal)?.title
                      : h.target
                        ? ofTarget(weekSum(s, date, h.id), h.target) +
                          (h.floor ? " · " + h.floor + " minimum" : "")
                        : h.days
                          ? daysLabel(h.days)
                          : ""
                  }
                  click={() => toggle(h.id)}
                  end={<Mark on={val(h.id)} />}
                />
                {h.target && !h.days && (
                  <div class="dots">
                    {Array.from({ length: 7 }, (_, j) =>
                      shift(monday(date), j),
                    ).map((d) => (
                      <Btn
                        key={d}
                        disabled={d > date || !inRange(d) || !living(h, d)}
                        title={h.title + " · " + d}
                        cls={value(s, d, h.id) ? "met" : ""}
                        onClick={() => toggle(h.id, d)}
                      >
                        {days[dayname(d)][0]}
                        <i>{+d.slice(8)}</i>
                      </Btn>
                    ))}
                  </div>
                )}
              </Fragment>
            ))}
            {h < 12 &&
              inRange(yesterday) &&
              applies(habitOf("sleep"), yesterday) &&
              s.checks[yesterday]?.sleep === undefined && (
                <div class="spread ask">
                  <b>{hname("sleep")} last night?</b>
                  <div class="pills">
                    <B onClick={() => setVal("sleep", 1, yesterday)}>Yes</B>
                    <B onClick={() => setVal("sleep", 0, yesterday)}>No</B>
                  </div>
                </div>
              )}
          </Box>
        )}
        <Tasks />
        <Commitments />
      </div>
    );
  return (
    <>
      {env.dark ? (
        <DayGauge
          part={part}
          date={date}
          ess={ess}
          kept={(k) => !!val(k)}
          rows={routine(s, date)}
          now={date === realday() ? hhmm(clock) : ""}
          onOpen={() =>
            document.querySelector("#almanac27 .dayplan")?.scrollIntoView({
              behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                ? "instant"
                : "smooth",
              block: "start",
            })
          }
        />
      ) : (
        <div class={"hero " + (part === "evening" ? "dusk" : "")}>
          <Art night={part} />
          <div class="heroText">
            <div class="kicker">
              <Sunrise size={17} />
              <span>
                {stamp(date, {
                  month: "long",
                  day: "numeric",
                  weekday: "long",
                })}
              </span>
            </div>
            <h1>
              Good {part},
              <br />
              {bundle.name}
            </h1>
            <Btn
              cls="ess"
              onClick={() =>
                document.querySelector("#almanac27 .dayplan")?.scrollIntoView({
                  behavior: matchMedia("(prefers-reduced-motion: reduce)")
                    .matches
                    ? "instant"
                    : "smooth",
                  block: "start",
                })
              }
            >
              <Ring n={done} t={ess.length} />
              {done} of {ess.length} essentials <ChevronRight size={16} />
            </Btn>
          </div>
        </div>
      )}
      <div class="cols today">
        <div class="stack">
          <NewYear />
          {(a || missed.length > 0) && (
            <Box cls="up">
              {a && (
                <>
                  <div class="kicker">
                    <Clock3 size={16} />
                    Up next · {a.time}
                  </div>
                  <div class="spread next">
                    <div>
                      <h2>{t}</h2>
                      <small>{sub}</small>
                    </div>
                    <Big onClick={() => perform(env, a.k)}>
                      {a.k === "work" && p && !s.exceptions[date]
                        ? "Start workout"
                        : a.k === "read"
                          ? "Read"
                          : mins(a.k)
                            ? "Focus"
                            : "Mark done"}
                      <ArrowRight size={15} />
                    </Big>
                  </div>
                </>
              )}
              {missed.length > 0 && (
                <div class={"stillopen " + (a ? "" : "alone")}>
                  <div class="kicker">Still open today</div>
                  <div class="pills">
                    {missed.map((k) => (
                      <B onClick={() => perform(env, k)}>
                        <Mark on={false} />
                        {hname(k)}
                      </B>
                    ))}
                  </div>
                </div>
              )}
            </Box>
          )}
          <div class="pair">
            <section class="metric aqua">
              <div class="row">
                <Droplet size={17} />
                Hydration
              </div>
              {env.dark ? (
                <WaterDots water={water} goal={waterGoal(s)} />
              ) : (
                <div class="level">
                  <Cup water={water} goal={waterGoal(s)} />
                  <div>
                    <strong>
                      {water / 1000}
                      <em> L</em>
                    </strong>
                    <small>of {litres(waterGoal(s))}</small>
                  </div>
                </div>
              )}
              <div class="steps">
                <Btn
                  cls="inc"
                  title={"Add " + s.prefs.step + " ml"}
                  onClick={() =>
                    edit((x) => {
                      (x.checks[date] ??= {}).water =
                        value(x, date, "water") + x.prefs.step;
                    })
                  }
                >
                  <Plus />
                </Btn>
                <Btn
                  cls="inc"
                  title={"Take off " + s.prefs.step + " ml"}
                  disabled={water <= 0}
                  onClick={() =>
                    edit((x) => {
                      (x.checks[date] ??= {}).water = Math.max(
                        0,
                        value(x, date, "water") - x.prefs.step,
                      );
                    })
                  }
                >
                  <Minus />
                </Btn>
              </div>
            </section>
            <section class="metric mint">
              <Btn cls="row" onClick={() => go("Money")}>
                <Wallet size={17} />
                {food ? "Food" : "Spending"}
              </Btn>
              {env.dark && <i class="unit">NT$</i>}
              {food ? (
                <>
                  <strong class={foodOver ? "over" : ""}>
                    {env.dark
                      ? nt(Math.abs(foodLeft)).replace("NT$", "")
                      : nt(Math.abs(foodLeft))}
                  </strong>
                  <small class={foodOver ? "over" : ""}>
                    {food.monthLeft < 0
                      ? "over this month"
                      : foodOver
                        ? "over today"
                        : "left today"}
                  </small>
                  <small class="perday">
                    {food.monthLeft < 0
                      ? "the month’s food budget is used up"
                      : "of " +
                        nt(food.allowance).replace("NT$", "") +
                        " a day"}
                  </small>
                  {env.dark ? (
                    <SpendDays line="food" />
                  ) : (
                    <Meter v={food.share} />
                  )}
                </>
              ) : (
                <>
                  <strong>
                    {env.dark ? nt(m.daily).replace("NT$", "") : nt(m.daily)}
                  </strong>
                  <small>left per day</small>
                  {env.dark ? <SpendDays /> : <Meter v={m.pace.fillPct} />}
                </>
              )}
              <div class="steps">
                <Btn
                  cls="inc"
                  title="Add expense"
                  onClick={() => open("Add expense", Expense)}
                >
                  <Plus />
                </Btn>
              </div>
            </section>
          </div>
          {date === realday() && <PayDue today />}
          {active && (
            <Box cls="tripnow">
              <Row
                title={active.name}
                icon={Plane}
                sub={
                  "Trip in progress" +
                  (readiness(active, date)?.open.length
                    ? " · " + readiness(active, date).line
                    : "")
                }
                click={() => open(active.name, Trip, { tid: active.id })}
              />
              {planOn(active, date).map((p) => (
                <Row
                  title={p.title}
                  sub={p.time || "Any time"}
                  end={<Mark on={p.done} />}
                  click={() =>
                    edit((x) => togglePlan(tripIn(x, active.id), p.id))
                  }
                />
              ))}
              {(active.plan?.length > 0 || planOn(active, date).length > 0) && (
                <B
                  cls="wide"
                  onClick={() => open("Day plan", TripPlan, { tid: active.id })}
                >
                  Whole plan <ArrowRight size={15} />
                </B>
              )}
            </Box>
          )}
          {!active && soon && (
            <Box cls="tripnow">
              <Row
                title={soon.name}
                icon={Plane}
                sub={
                  (soonIn === 1 ? "Tomorrow" : "In " + soonIn + " days") +
                  " · " +
                  readiness(soon, date).line
                }
                click={() => open(soon.name, Trip, { tid: soon.id })}
              />
            </Box>
          )}
          <Box>
            <Heading
              title="Supporting habits"
              label="Week"
              action={() => go("Goals", "Habits")}
            />
            {supporting.length === 0 && (
              <p class="quiet">
                Nothing extra today. Habits with a time of their own are in Your
                day.
              </p>
            )}
            {supporting.map((h) => (
              <Fragment key={h.id}>
                <Row
                  title={h.title}
                  icon={
                    { breakfast: CookingPot, meal: CookingPot }[h.id] || Leaf
                  }
                  sub={
                    h.id === "meal"
                      ? s.tasks.find((t) => t.meal)?.title
                      : h.target
                        ? ofTarget(weekSum(s, date, h.id), h.target) +
                          (h.floor ? " · " + h.floor + " minimum" : "")
                        : h.days
                          ? daysLabel(h.days)
                          : ""
                  }
                  click={() => toggle(h.id)}
                  end={<Mark on={val(h.id)} />}
                />
                {h.target && !h.days && (
                  <div class="dots">
                    {Array.from({ length: 7 }, (_, j) =>
                      shift(monday(date), j),
                    ).map((d) => (
                      <Btn
                        key={d}
                        disabled={d > date || !inRange(d) || !living(h, d)}
                        title={h.title + " · " + d}
                        cls={value(s, d, h.id) ? "met" : ""}
                        onClick={() => toggle(h.id, d)}
                      >
                        {days[dayname(d)][0]}
                        <i>{+d.slice(8)}</i>
                      </Btn>
                    ))}
                  </div>
                )}
              </Fragment>
            ))}
            {h < 12 &&
              inRange(yesterday) &&
              applies(habitOf("sleep"), yesterday) &&
              s.checks[yesterday]?.sleep === undefined && (
                <div class="spread ask">
                  <b>{hname("sleep")} last night?</b>
                  <div class="pills">
                    <B onClick={() => setVal("sleep", 1, yesterday)}>Yes</B>
                    <B onClick={() => setVal("sleep", 0, yesterday)}>No</B>
                  </div>
                </div>
              )}
          </Box>
          <Tasks />
          <Commitments />
        </div>
        <div class="stack">
          <DayPlan />
        </div>
      </div>
    </>
  );
}

// Each scene brings its icon and its colour on the focus map.
const sceneIcon = {
    faith: Sunrise,
    wealth: Wallet,
    health: HeartPulse,
    career: GraduationCap,
    family: Users,
    travel: Globe,
  },
  sceneHue = {
    faith: "#ffe1ae",
    wealth: "#cbebbc",
    health: "#9cdbdd",
    career: "#d1c9ef",
    family: "#f0b5a6",
    travel: "#a9cdee",
  },
  linkLabel = Object.fromEntries(LINKS);
function Pillar({ j }) {
  let { s, edit, open, go, dark, redesign } = use(),
    p = plan.pillars[j],
    I = sceneIcon[p.art] || Sunrise;
  const visit = () => {
    if (p.link === "money") go("Money", "Wealth");
    else if (p.link === "atlas") go("Life", "Atlas");
    else if (p.link === "train") go("Train", "Progress");
    else if (p.link === "reading") open("Today’s reading", Reading);
    else go("Goals", "Goals");
  };
  let count = sum(p.milestones, (m) => +(s.milestones[m.id] ?? m.done));
  return (
    <Box cls="selectedpillar">
      <div class="pillarart">
        {redesign ? (
          <Landscape
            tile={Math.max(0, Object.keys(sceneIcon).indexOf(p.art))}
          />
        ) : (
          <Art kind={p.art} />
        )}
      </div>
      <div class="inset">
        <div class="kicker">
          <I size={17} />
          Pillar {j + 1} of {plan.pillars.length}
        </div>
        <h2>{p.title}</h2>
        <p>{p.subtitle}</p>
        <small>
          {count} of {p.milestones.length} milestones
        </small>
        {dark && p.milestones.length > 0 && p.milestones.length <= 12 ? (
          <Dots n={count} of={p.milestones.length} />
        ) : (
          <Meter v={count} t={p.milestones.length || 1} />
        )}
        {p.milestones.map((m) => (
          <Row
            key={m.id}
            title={m.title}
            end={<Mark on={s.milestones[m.id] ?? m.done} />}
            click={() =>
              edit(
                (x) => (x.milestones[m.id] = !(x.milestones[m.id] ?? m.done)),
              )
            }
          />
        ))}
        <Big onClick={visit}>
          {p.cta ||
            (p.link === "goals"
              ? p.short + " goals"
              : p.link === "atlas"
                ? "Open Atlas"
                : linkLabel[p.link])}{" "}
          <ArrowRight size={16} />
        </Big>
        {plan.goals
          .filter((g) => g.pillar === p.id)
          .map((g) => (
            <Row
              lead={<GoalEmblem kind={goalIcon(g)} />}
              title={g.title}
              sub={goalStatus(s, g)}
              click={() => open(g.title, GoalDetail, { k: g.key })}
            />
          ))}
        <B
          cls="wide"
          onClick={() => open("Edit pillar", PillarForm, { pid: p.id })}
        >
          <Pencil size={16} />
          Edit this pillar
        </B>
      </div>
    </Box>
  );
}
function MapYear({ initial = 0 } = {}) {
  let { s, date, go, open, dark, redesign } = use(),
    [at, J] = useS(Math.max(0, initial)),
    count = plan.pillars.length,
    // A pillar removed while it was selected leaves the last one in view.
    j = Math.min(at, count - 1),
    toGo = daysInYear(YEAR - 1) - ordinal(date) + 1;
  let points = plan.pillars.map((p, i) => [
    50 + 34 * Math.sin((i * 2 * Math.PI) / count),
    50 - 34 * Math.cos((i * 2 * Math.PI) / count),
  ]);
  return (
    <>
      <div class="spread mapslogan">
        <div>
          <h2>{plans("intention")[0].title}</h2>
          <small>
            {date < START
              ? toGo + (toGo === 1 ? " day to " : " days to ") + YEAR
              : "Day " +
                ordinal(date) +
                " of " +
                daysInYear() +
                " · Quarter " +
                Math.ceil(+date.slice(5, 7) / 3)}
          </small>
        </div>
        <B onClick={() => open("Pillars", PillarList)}>
          <Pencil size={16} />
          Pillars
        </B>
      </div>
      <div class="cosmos">
        <section class="universe">
          {redesign && (
            <Landscape
              tile={Math.max(
                0,
                Object.keys(sceneIcon).indexOf(plan.pillars[j]?.art),
              )}
            />
          )}
          <div class="orbit">
            <svg viewBox="0 0 100 100" aria-hidden="true">
              {Array.from({ length: 165 }, (_, i) => (
                <circle
                  key={i}
                  cx={50 + 49 * Math.sin(i * 9.34)}
                  cy={50 + 48 * Math.cos(i * i * 2)}
                  r={0.06 + (i % 5) * 0.028}
                  fill="#fff9cf"
                  opacity={0.35 + (i % 6) * 0.1}
                />
              ))}
              {[15, 21, 27, 34, 41, 47].map((r) => (
                <circle
                  key={r}
                  cx="50"
                  cy="50"
                  r={r}
                  fill="none"
                  stroke="#e0efc9"
                  stroke-width=".19"
                  opacity=".32"
                  stroke-dasharray={r === 34 ? "none" : "0.45 1.2"}
                />
              ))}
              {points.map(([x, y], i) => (
                <line
                  key={i}
                  class={i === j ? "spoke active" : "spoke"}
                  // In the dark theme the centre is glass, so a line starts
                  // at its edge and does not show through it.
                  x1={dark ? 50 + ((x - 50) * 15) / 34 : 50}
                  y1={dark ? 50 + ((y - 50) * 15) / 34 : 50}
                  x2={x}
                  y2={y}
                  stroke={i === j ? "#e2f399" : "#c2dcd757"}
                  stroke-width={i === j ? 0.48 : 0.17}
                />
              ))}
              <circle
                cx="50"
                cy="50"
                r="18.5"
                stroke="#c2dcd730"
                stroke-width=".32"
                fill="none"
                stroke-dasharray=".14 1.04"
              />
              <circle
                class="yeararc"
                cx="50"
                cy="50"
                r="18.5"
                stroke="#ffe1a5"
                stroke-width=".65"
                stroke-linecap="round"
                stroke-dasharray={
                  (date < START ? 0 : (116 * ordinal(date)) / daysInYear()) +
                  " 116"
                }
                fill="none"
                transform="rotate(-90 50 50)"
              />
            </svg>
            <div class="nucleus">
              <span>{YEAR}</span>
              <small>Focus map</small>
            </div>
            {points.map(([x, y], i) => {
              let I = sceneIcon[plan.pillars[i].art] || Sunrise;
              return (
                <Btn
                  key={plan.pillars[i].id}
                  cls="orb"
                  title={plan.pillars[i].title}
                  aria-pressed={j === i}
                  style={{
                    left: x + "%",
                    top: y + "%",
                    "--hue": sceneHue[plan.pillars[i].art],
                  }}
                  onClick={() => J(i)}
                >
                  <span>
                    {dark && !redesign ? (
                      <PillarOrb kind={plan.pillars[i].art} />
                    ) : (
                      <I size={22} />
                    )}
                  </span>
                  <b>{plan.pillars[i].short}</b>
                </Btn>
              );
            })}
          </div>
        </section>
        <Pillar j={j} key={plan.pillars[j].id} />
      </div>
      <Box>
        <Heading
          title="Year ahead"
          label="Trip plans"
          action={() => go("Life", "Atlas")}
        />
        {plans("destination").map((t) => (
          <Row
            icon={Plane}
            title={t.title}
            sub={t.data.window}
            click={() => go("Life", "Atlas")}
          />
        ))}
      </Box>
    </>
  );
}
// How far a goal has come, in a few words, by the way it is measured.
function goalStatus(s, g) {
  if (g.kind === "count") {
    const n = goalLog(s, g).length;
    return countLine(n, g) + (n >= g.target ? " · reached" : "");
  }
  if (g.kind === "progress" && reachedOn(s, g))
    return "Achieved · " + stamp(reachedOn(s, g));
  return g.kind === "training"
    ? s.sessions.filter((t) => t.date >= START && t.date <= END).length +
        " sessions"
    : g.kind === "reading"
      ? sum(Object.entries(s.checks), ([d, x]) => +(d >= START && !!x.read)) +
        " days read"
      : g.kind === "aspiration"
        ? "Ongoing aspiration"
        : g.kind === "countries"
          ? Math.min(placesTarget(g), visitedCount(s)) +
            " of " +
            placesTarget(g) +
            " visited"
          : goalLine(goalProgress(s, g, g.habit), s.goals[g.key] || 0);
}
// What a focus card's ring fills toward when the goal's own figure is
// open-ended ("19 h logged", "14 sessions"): this week against the weekly
// target of the habit behind it, or, for the reading plan, the days read out
// of the plan's days. Null when the goal's figure already has a total.
function focusPace(s, g, date) {
  const week = (k) => {
    const h = habitOf(k),
      t = h?.target || 0,
      n = t ? weekSum(s, date, k) : 0;
    return t
      ? {
          share: Math.min(1, n / t),
          note: n + " of " + t + (minutes(h) ? " min" : "") + " this week",
        }
      : null;
  };
  if (g.kind === "reading") {
    const all = guide.reading?.days?.length || daysInYear(),
      n = sum(Object.entries(s.checks), ([d, x]) => +(d >= START && !!x.read));
    return { share: Math.min(1, n / all), note: "" };
  }
  if (g.kind === "training") {
    // Training days this week against the week's target, as on Train.
    const { strengthDays: n, target: t } = trainingWeek(
      s,
      date,
      habitOf("work")?.target,
    );
    return { share: Math.min(1, n / t), note: n + " of " + t + " this week" };
  }
  if (g.kind === "progress" && g.habit && !reachedOn(s, g))
    return week(g.habit);
  return null;
}
// Recording something done toward a goal. For a counted goal it is one more
// toward the number, named if you like ("which book"). For any other it is
// an action already done, kept with the goal's next actions.
function Did({ goal: g, old, back }) {
  let { s, edit, date, redesign } = use(),
    count = g.kind === "count",
    [title, T] = useS(old?.title || ""),
    [when, W] = useS(
      old?.date || (date < START ? START : date > END ? END : date),
    );
  return (
    <>
      <Form
        label={old ? "Save" : count ? "Count it" : "Log it"}
        submit={() =>
          edit(
            (x) => {
              if (count)
                return void logCount(x, g, { id: old?.id, title, date: when });
              if (!title.trim()) throw Error("Say what you did.");
              x.tasks.push({
                id: id(),
                goal: g.id,
                date: when,
                title: title.trim().slice(0, 120),
                repeat: "Once",
                lines: [],
                done: true,
              });
            },
            count
              ? (x) => countLine(goalLog(x, g).length, g)
              : "Logged · counted toward this goal",
          ).then((ok) => ok && back())
        }
      >
        <Field
          label={
            count
              ? redesign
                ? /book|novel/i.test(g.unit + " " + g.title)
                  ? "Book title and author"
                  : /certif|credential/i.test(g.unit + " " + g.title)
                    ? "Certificate and issuer"
                    : "Name or details"
                : "What was it? · optional"
              : "What did you do toward this goal?"
          }
          v={title}
          set={T}
          maxlength={count ? 80 : 120}
          required={!count || (redesign && !old)}
          placeholder={count ? "A title or a short note" : ""}
          autoFocus
        />
        <Field
          label="When"
          type="date"
          v={when}
          set={W}
          min={START}
          max={END}
          required
        />
      </Form>
      <B cls="wide" onClick={back}>
        Back to the goal
      </B>
      {old && (
        <Sure
          label="Remove this entry"
          ask={"Remove “" + (old.title || "this entry") + "” from the count?"}
          act={() =>
            edit((x) => unlogCount(x, g, old.id), "Entry removed").then(
              (ok) => ok && back(),
            )
          }
        />
      )}
    </>
  );
}
// Quick add: which goal did you move forward? Counted goals lead.
function GoalPick() {
  let { s, open } = use(),
    goals = plan.goals
      .filter(
        (g) =>
          (g.kind === "count" || g.kind === "progress") && !reachedOn(s, g),
      )
      .sort((a, b) => (b.kind === "count") - (a.kind === "count"));
  return (
    <>
      {goals.map((g) => (
        <Row
          lead={<GoalEmblem kind={goalIcon(g)} />}
          title={g.title}
          sub={goalStatus(s, g)}
          click={() => open(g.title, GoalDetail, { k: g.key, add: true })}
        />
      ))}
      {!goals.length && (
        <p class="quiet">
          No goal is waiting for an entry. Add one in Goals → Goals.
        </p>
      )}
    </>
  );
}
// add: open straight on the form that records something done.
function GoalDetail({ k, add = false }) {
  let { s, date, edit, commit, open, go } = use(),
    g = goalOf(k),
    [form, F] = useS(add ? {} : null);
  if (!g) return <p>This goal is no longer in your plan.</p>;
  if (form && (g.kind === "count" || g.kind === "progress"))
    return <Did goal={g} old={form.id ? form : null} back={() => F(null)} />;
  let track = applies(habitOf(g.habit), date) ? g.habit : null,
    made = goalProgress(s, g, g.habit),
    focus = s.focus.some((f) => String(f) === String(g.key)),
    log = g.kind === "count" ? goalLog(s, g) : [],
    reached = reachedOn(s, g),
    stored = s.goals[g.key] || 0,
    // A goal that names a number and has nothing else measuring it.
    hint =
      g.kind === "progress" && !reached && made.hand ? numberIn(g.title) : null;
  return (
    <>
      <div class="goalhead">
        <GoalEmblem kind={goalIcon(g)} />
        <p>
          <small>
            {[g.area, g.kind === "aspiration" ? "Aspiration" : g.quarter]
              .filter(Boolean)
              .join(" · ")}
          </small>
          {g.note}
        </p>
      </div>
      {g.kind === "reading" ? (
        <Reading />
      ) : g.kind === "training" ? (
        <>
          <p>
            {s.sessions.filter((t) => t.date >= START && t.date <= END).length}{" "}
            sessions logged
          </p>
          {["breakfast", "sugar", "meal"]
            .map(habitOf)
            .filter((h) => h && living(h, date))
            .map((h) => (
              <Row
                title={
                  // The day is said once, in the line beneath.
                  h.days?.length === 1
                    ? h.title
                        .replace(
                          new RegExp("^" + dayNames[h.days[0]] + " ", "i"),
                          "",
                        )
                        .replace(/^./, (c) => c.toUpperCase())
                    : h.title
                }
                sub={
                  h.floor
                    ? h.floor + " days minimum"
                    : h.days
                      ? daysLabel(h.days, true)
                      : ""
                }
                end={
                  h.target || h.days?.length > 1 ? (
                    weekSum(s, date, h.id) + " / " + (h.target || h.days.length)
                  ) : (
                    <Mark on={weekSum(s, date, h.id) > 0} />
                  )
                }
              />
            ))}
        </>
      ) : g.kind === "countries" ? (
        <div
          class={
            "tallycard " + (visitedCount(s) >= placesTarget(g) ? "reached" : "")
          }
        >
          <div class="tallynum">
            <b>{Math.min(placesTarget(g), visitedCount(s))}</b>
            <span>of {placesTarget(g)} countries visited</span>
          </div>
          <Meter
            v={Math.min(placesTarget(g), visitedCount(s))}
            t={placesTarget(g)}
          />
          <small>
            Counted from the Atlas: a trip abroad counts once you switch on
            Visited in its sheet. Each country counts once.
          </small>
          <B onClick={() => go("Life", "Atlas")}>
            <MapIcon size={15} />
            Open the Atlas
          </B>
        </div>
      ) : g.kind === "count" ? (
        <>
          <div class={"tallycard " + (reached ? "reached" : "")}>
            <div class="spread">
              <div class="tallynum">
                <b>{log.length}</b>
                <span>
                  of {g.target}
                  {g.unit ? " " + g.unit : ""}
                </span>
              </div>
              <Circle
                cls="circle countone"
                title={"Count one toward " + g.title}
                onClick={() => F({})}
              />
            </div>
            <Meter v={Math.min(log.length, g.target)} t={g.target} />
            <small>
              {reached
                ? "Reached on " + stamp(reached) + "."
                : countPace(log.length, g, date) +
                  " to finish in " +
                  YEAR +
                  "."}
            </small>
            {made.minutes > 0 && (
              <small>
                {Math.round(made.minutes / 6) / 10} h logged on {hname(g.habit)}
                .
              </small>
            )}
          </div>
          {log.length > 0 && (
            <div class="tallylog">
              <h4>Counted so far</h4>
              {log.map((e, j) => (
                <div class="spread">
                  <Row
                    title={j + 1 + ". " + (e.title || "Not named")}
                    sub={stamp(e.date)}
                  />
                  <Circle
                    title={"Edit entry " + (j + 1)}
                    icon={Pencil}
                    onClick={() => F(e)}
                  />
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        g.kind !== "aspiration" && (
          <>
            {reached ? (
              <div class="made reached">
                <b>
                  <Check size={17} />
                  Achieved · {stamp(reached)}
                </b>
                {!made.hand && <small>{goalLine(made)}</small>}
              </div>
            ) : made.hand && stored ? (
              <>
                <label>
                  Progress · {stored}%
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={stored}
                    onChange={(e) => {
                      let v = +e.target.value;
                      edit((x) => (x.goals[g.key] = v));
                    }}
                  />
                </label>
                <small>
                  Set by hand for now. Log what you do below and progress is
                  counted from that.
                </small>
              </>
            ) : made.hand ? (
              <div class="made">
                <b>No actions yet</b>
                <small>
                  Add the next action that moves this forward, or log something
                  you have already done. Progress is counted from those, and the
                  goal is done when you mark it achieved.
                </small>
              </div>
            ) : (
              <div class="made">
                <b>{goalLine(made)}</b>
                {made.pct != null && <Meter v={made.pct} />}
                <small>
                  {made.pct === 100
                    ? "Every next action is done. If that completes the goal, mark it achieved."
                    : "Counted from your next actions and logged time. The goal is done when you mark it achieved."}
                </small>
              </div>
            )}
            {g.habit && realday() < START && (
              <small class="hint">
                This goal counts from January 1, {YEAR}. Time you log on{" "}
                {habitOf(g.habit)?.title || "its habit"} before then still shows
                in Today’s weekly total, but is not added here.
              </small>
            )}
            {hint && (
              <div class="made hintcard">
                <small>
                  This goal names a number. Count toward it, one tap at a time?
                </small>
                <B
                  cls="wide"
                  onClick={() =>
                    edit(
                      (x) =>
                        void saveGoal(ownPlan(x, bundle), {
                          ...g,
                          kind: "count",
                          target: hint.target,
                          unit: hint.unit,
                        }),
                      "Now counted toward " + hint.target,
                    )
                  }
                >
                  Count toward {hint.target}
                  {hint.unit ? " " + hint.unit : ""}
                </B>
              </div>
            )}
            <div class="pills goalacts">
              {reached ? (
                <B onClick={() => edit((x) => markAchieved(x, g, null))}>
                  Reopen
                </B>
              ) : (
                <>
                  <B add onClick={() => F({})}>
                    Log what I did
                  </B>
                  <B
                    onClick={() =>
                      edit((x) => markAchieved(x, g, date), "Goal achieved")
                    }
                  >
                    <Check size={15} />
                    Mark achieved
                  </B>
                </>
              )}
            </div>
          </>
        )
      )}
      {track && (
        <Big onClick={() => open(hname(track), Focus, { k: track })}>
          Log {hname(track)}
        </Big>
      )}
      <Row
        title={focus ? "Remove from current focus" : "Highlight this goal"}
        sub="Up to three"
        click={() =>
          edit((x) => {
            if (!focus && s.focus.length >= 3)
              throw Error("Remove one of your three highlights first.");
            x.focus = focus
              ? x.focus.filter((a) => String(a) !== String(g.key))
              : [...x.focus, g.key];
          })
        }
      />
      <Row
        title="Edit this goal"
        sub="Name, pillar and how it is measured"
        icon={Pencil}
        click={() => open("Edit goal", GoalForm, { k: g.key })}
      />
      <Tasks goal={g.id} />
    </>
  );
}
function HabitGrid() {
  let { s, date, toggle, open } = use(),
    [d, D] = useS(monday(date)),
    week = Array.from({ length: 7 }, (_, i) => shift(d, i));
  return (
    <Box>
      <div class="spread">
        <Circle
          icon={ChevronLeft}
          title="Previous week"
          disabled={d <= LEAD}
          onClick={() => D(shift(d, -7))}
        />
        <h3>
          {stamp(d)} – {stamp(shift(d, 6))}
        </h3>
        <Circle
          icon={ChevronRight}
          title="Next week"
          disabled={shift(d, 7) > END}
          onClick={() => D(shift(d, 7))}
        />
      </div>
      <div class="habitgrid">
        <b class="lead">Week</b>
        {Array.from("MTWTFSS", (x, i) => (
          <small class={"daycol " + (shift(d, i) === date ? "now" : "")}>
            {x}
            <b>{+shift(d, i).slice(8)}</b>
          </small>
        ))}
        {habitsIn(plan, week)
          .filter((h) => !minutes(h))
          .map((h) => (
            <Fragment key={h.id}>
              <b>{h.title}</b>
              {week.map((day) =>
                !applies(h, day) || !inRange(day) ? (
                  <span key={day}>–</span>
                ) : (
                  <Btn
                    key={day}
                    disabled={h.id === "work" && trained(s, day)}
                    title={h.title + " " + day}
                    onClick={() => toggle(h.id, day)}
                  >
                    <Mark on={value(s, day, h.id)} />
                  </Btn>
                ),
              )}
            </Fragment>
          ))}
      </div>
      <small>
        Tap a circle to update that day. A logged workout is managed in Train.
      </small>
      <B cls="wide" onClick={() => open("Habits", HabitList)}>
        <Pencil size={16} />
        Edit habits
      </B>
    </Box>
  );
}
// Habits week by week: every essential together, or one habit on its own.
function HabitTrend() {
  const { s, date } = use(),
    [k, K] = useS(""),
    days = Array.from({ length: 84 }, (_, j) => shift(date, -j)),
    list = habitsIn(plan, days),
    h = list.find((x) => x.id === k),
    series = since(
      h ? habitSeries(s, h, date, 12) : essentialSeries(s, plan, date, 12),
      firstEntry(s),
    );
  return (
    <Box cls="trendbox">
      <Heading title="Consistency" />
      <label>
        Show
        <select value={h ? k : ""} onChange={(e) => K(e.target.value)}>
          <option value="">All essentials</option>
          {list.map((x) => (
            <option value={x.id}>{x.title}</option>
          ))}
        </select>
      </label>
      {series.length ? (
        <>
          <RateTrend
            key={h ? k : "all"}
            series={series}
            unit={h ? (minutes(h) ? "min" : "days") : "essentials"}
            label={
              (h ? h.title : "All essentials") +
              ", week by week, as a share of what the week asked for"
            }
          />
          <small>
            {series.length === 1
              ? "The line starts once a second week is recorded."
              : h?.target
                ? "Each week is measured against the weekly target of " +
                  h.target +
                  (minutes(h) ? " minutes." : " days.")
                : "Each week is measured against the days it applied."}
          </small>
        </>
      ) : (
        <p>
          {firstEntry(s)
            ? "Nothing was due in these weeks."
            : "Tick your first habit and this chart starts: one point a week, showing the share of what the week asked for that you kept."}
        </p>
      )}
    </Box>
  );
}
function Goals() {
  let { s, sub, open, go, date, dark } = use(),
    studyHabits = plan.habits.filter((h) => minutes(h) && living(h, date)),
    focusGoals = s.focus.map(goalOf).filter(Boolean);
  let study = studyHabits.length > 0 && (
    <Box>
      <Heading title="Learning this week" />
      {studyHabits.map((h) => (
        <Fragment key={h.id}>
          <Row
            icon={BookOpen}
            title={h.title}
            sub={weekSum(s, date, h.id) + " / " + h.target + " minutes"}
            click={() => open(h.title, Focus, { k: h.id })}
          />
          <Meter v={weekSum(s, date, h.id)} t={h.target} />
        </Fragment>
      ))}
    </Box>
  );
  // Goals counted toward a number: tap the plus, name it, done.
  let countable = plan.goals.filter((g) => g.kind === "count"),
    counting = countable.length > 0 && (
      <Box>
        <Heading title={"Counting in " + YEAR} />
        {countable.map((g) => {
          let n = goalLog(s, g).length;
          return (
            <Fragment key={g.key}>
              <div class="spread tallyrow">
                <Row
                  lead={<GoalEmblem kind={goalIcon(g)} />}
                  title={g.title}
                  sub={goalStatus(s, g)}
                  click={() => open(g.title, GoalDetail, { k: g.key })}
                />
                <Circle
                  cls="circle countone"
                  title={"Count one toward " + g.title}
                  onClick={() =>
                    open(g.title, GoalDetail, { k: g.key, add: true })
                  }
                />
              </div>
              {dark && g.target <= 12 ? (
                <Dots n={Math.min(n, g.target)} of={g.target} />
              ) : (
                <Meter v={Math.min(n, g.target)} t={g.target} />
              )}
            </Fragment>
          );
        })}
      </Box>
    );
  let list = (
    <Box>
      <Heading
        title={YEAR + " goals"}
        label="Add goal"
        action={() => open("New goal", GoalForm)}
      />
      {plan.goals.map((g) => (
        <Row
          lead={<GoalEmblem kind={goalIcon(g)} />}
          title={g.title}
          sub={[
            g.area,
            g.kind === "aspiration" ? "Aspiration" : g.quarter,
            // An aspiration has no figure; its label already says so.
            g.kind === "aspiration" ? "" : goalStatus(s, g),
          ]
            .filter(Boolean)
            .join(" · ")}
          click={() => open(g.title, GoalDetail, { k: g.key })}
        />
      ))}
      <Row
        title="Cash reserve"
        icon={Wallet}
        sub="View funded savings"
        click={() => go("Money", "Wealth")}
      />
    </Box>
  );
  if (sub === "Habits")
    return (
      <>
        <HabitGrid />
        <HabitTrend />
      </>
    );
  if (sub === "Goals")
    return (
      <div class="cols">
        {list}
        <Tasks all />
      </div>
    );
  return (
    <>
      <Heading
        title="Current focus"
        label="All goals"
        action={() => go("Goals", "Goals")}
      />
      {focusGoals.length > 0 ? (
        <div class="cards">
          {focusGoals.map((g) => (
            <Btn
              key={g.key}
              cls="story"
              onClick={() => open(g.title, GoalDetail, { k: g.key })}
            >
              {dark ? (
                <StatusRing
                  line={goalStatus(s, g)}
                  share={focusPace(s, g, date)?.share}
                />
              ) : (
                <div class="art">
                  <Art
                    kind={
                      ["day", "peak", "pages", "steps", "city", "blue"][
                        (typeof g.key === "number"
                          ? g.key
                          : plan.goals.indexOf(g)) % 6
                      ]
                    }
                  />
                </div>
              )}
              <div class="legendary">
                <div class="kicker">{g.area}</div>
                <h3>{g.title}</h3>
                <small>
                  {dark
                    ? focusLine(goalStatus(s, g), focusPace(s, g, date))
                    : goalStatus(s, g)}
                </small>
              </div>
            </Btn>
          ))}
        </div>
      ) : (
        <Box>
          <p class="quiet">
            Highlight up to three goals from your list to keep them here.
          </p>
          <B cls="wide" onClick={() => go("Goals", "Goals")}>
            Choose focus goals <ArrowRight size={15} />
          </B>
        </Box>
      )}
      {counting}
      {study}
    </>
  );
}
// A country typed with suggestions. It is what puts a trip on the map.
function CountryField({ v, set }) {
  return (
    <label>
      Country · places it on the map
      <input
        type="text"
        list="countries27"
        autocomplete="off"
        placeholder="Optional"
        value={v ?? ""}
        onInput={(e) => set(e.target.value)}
      />
      <datalist id="countries27">
        {countryNames.map((n) => (
          <option value={n} />
        ))}
      </datalist>
    </label>
  );
}
function Wishlist({ tid }) {
  const { s, commit } = use(),
    trip = s.trips.find((v) => v.id === tid);
  if (!trip) return null;
  return (
    <>
      <p>
        Clear visit status and dates for {trip.name}? Expenses, bookings,
        packing and day plans stay with the trip.
      </p>
      <Big
        onClick={() =>
          commit((x) => {
            const t = x.trips.find((v) => v.id === tid);
            Object.assign(t, {
              visited: false,
              window: "Wishlist",
              start: "",
              end: "",
            });
          }, "Moved to wishlist")
        }
      >
        Move to wishlist
      </Big>
    </>
  );
}
function RemoveDestination({ tid }) {
  const { s, commit } = use(),
    trip = s.trips.find((v) => v.id === tid);
  if (!trip) return null;
  const release = tripRelease(s, trip),
    spent = trip.purpose ? planned(s, trip.purpose) - release : 0,
    rows = s.rows.filter((r) => r.trip === tid);
  return (
    <>
      {rows.length > 0 ? (
        // Its expenses would be left pointing at nothing, so say what to do
        // before offering a button that would only refuse.
        <small class="cannot">
          <Trash2 size={15} />
          To remove this trip, first undo its {rows.length}{" "}
          {rows.length === 1 ? "expense" : "expenses"} or change{" "}
          {rows.length === 1 ? "it" : "them"} to “Everyday” in Money → Activity.
        </small>
      ) : (
        <Sure
          label="Remove trip"
          ask={
            "Remove “" +
            trip.name +
            "” from your atlas?" +
            (release > 0
              ? " Its unspent budget of " +
                nt(release) +
                " goes back into your savings forecast." +
                (spent > 0 ? " The " + nt(spent) + " already spent stays." : "")
              : "")
          }
          act={() =>
            commit(
              (x) => removeTrip(x, tid),
              release > 0 ? "Trip removed · budget released" : "Trip removed",
            )
          }
        />
      )}
    </>
  );
}
function Trip({ tid }) {
  let { s, open, edit, date, commit, redesign } = use(),
    trip = s.trips.find((t) => t.id === tid),
    [t, T] = useS(
      trip?.purpose ? { ...trip, budget: planned(s, trip.purpose) } : trip,
    ),
    [place, P] = useS(""),
    [country, C] = useS(trip ? (tripSpot(trip)?.name ?? "") : "");
  if (!trip) return null;
  // The original trips hold the map's fixed places; a trip added later is
  // placed by its country, so only those are asked for one.
  const added = pinOf(s, trip) == null,
    release = tripRelease(s, trip),
    spent = trip.purpose ? planned(s, trip.purpose) - release : 0;
  const rows = s.rows.filter((r) => r.trip === t.id),
    paid = (f) =>
      sum(
        rows.filter((r) => r.fund === f),
        (v) => v.amount,
      );
  const count =
    t.start && t.end
      ? elapsedAllowanceDays({ startDate: t.start, endDate: t.end }, date)
      : 0;
  return (
    <>
      {redesign && (
        <div class="tripCover">
          <DestinationMap s={s} trip={trip} />
        </div>
      )}
      <p>{trip.detail}</p>
      <small>
        {trip.window} · {trip.start ? "Confirmed" : "Tentative"}
      </small>
      <Row title="Personal spending" end={nt(paid("Personal"))} />
      <Row
        title="Pending reimbursement"
        end={nt(
          sum(
            rows.filter((r) => ["Reimbursable", "Deposit"].includes(r.fund)),
            (r) => pending(s, r.id),
          ),
        )}
      />
      {t.business && (
        <Row
          title="Allowance left"
          sub={count + (count === 1 ? " accrued day" : " accrued days")}
          end={nt(count * (t.allowance || 0) - paid("Allowance"))}
        />
      )}
      <Big
        onClick={() =>
          open("Trip expense", Expense, { trip: tid, cat: "travel-expense" })
        }
      >
        + Trip expense
      </Big>
      <TripPlanner trip={trip} />
      <Form
        label="Save trip"
        submit={() =>
          commit((x) => {
            if (!!t.start !== !!t.end || t.start > t.end)
              throw Error("Enter both dates in order or clear both.");
            if (t.purpose && t.budget != null)
              (x.prefs.special ??= {})[t.purpose] = t.budget;
            const at = x.trips.findIndex((v) => v.id === tid),
              live = x.trips[at],
              next = {
                ...t,
                // The atlas's own trips keep their fixed pins.
                ...(added ? { country: resolveCountry(country) } : {}),
                places: place.trim() ? t.places.concat(place) : t.places,
              };
            // The planner is edited in its own sheets, so this form's copy
            // of it may be old: keep what the account holds now.
            for (const k of ["plan", "bookings", "packing"])
              if (live[k]) next[k] = live[k];
              else delete next[k];
            // Day 1 stays day 1 when the trip moves.
            if (live.start && next.start)
              shiftPlan(next, live.start, next.start);
            x.trips[at] = next;
          })
        }
      >
        <div class="formpair">
          {["start", "end"].map((k) => (
            <Field
              label={k === "start" ? "Start" : "End"}
              type="date"
              v={t[k]}
              set={(v) => T({ ...t, [k]: v })}
            />
          ))}
        </div>
        {added && <CountryField v={country} set={C} />}
        {t.business && (
          <Amount
            label="Daily allowance · NT$ equivalent"
            min="0"
            v={t.allowance ?? 0}
            set={(v) => T({ ...t, allowance: +v })}
          />
        )}
        <Amount
          label="Personal budget · NT$"
          min="0"
          v={t.budget ?? planned(s, t.purpose)}
          set={(v) => T({ ...t, budget: +v })}
        />
        {s.programs.length > 1 && (
          // Only a choice when there is more than one program: the one
          // picked here replaces the usual plan on the days of this trip.
          <>
            <small>Training plan during this trip</small>
            <Chips
              opts={s.programs.map((a, j) => [j, a.name])}
              v={t.program ?? s.program}
              set={(v) => T({ ...t, program: v })}
            />
          </>
        )}
        <Row
          title="Visited"
          click={() => T({ ...t, visited: !t.visited })}
          end={<Mark on={t.visited} />}
        />
        {t.places.map((k) => (
          <Row title={k} icon={Bookmark} />
        ))}
        <Field label="Save a place" v={place} set={P} />
      </Form>
      <RemoveDestination tid={tid} />
    </>
  );
}
// --- Trip planner: the day plan, bookings and packing of one trip. Each is
// a sheet of its own, opened from the trip and returning to it.
const tripIn = (x, tid) => x.trips.find((v) => v.id === tid);
// A booking's cost is in the trip's own currency, as its expenses are.
const tripMoney = (trip, v) =>
  !trip.currency || trip.currency === "TWD"
    ? nt(v)
    : Number(v).toLocaleString("en-US") + " " + trip.currency;
const dayLabel = (d) => days[dayname(d)] + ", " + stamp(d);
function TripPlanner({ trip }) {
  const { open } = use(),
    tid = trip.id,
    ready = readiness(trip, realday()),
    all = tripDays(trip),
    plan = trip.plan || [],
    bookings = trip.bookings || [],
    packing = trip.packing || [],
    toBook = bookings.filter((b) => !b.booked).length;
  return (
    <div class="tripplanner">
      <h4>Plan this trip</h4>
      {ready && (
        <small class={"tripready" + (ready.open.length ? " open" : "")}>
          {ready.line}
        </small>
      )}
      <Row
        icon={CalendarDays}
        title="Day plan"
        sub={
          plan.length
            ? plan.filter((p) => p.done).length + " of " + plan.length + " done"
            : all.length
              ? howMany(all.length, "day") + " · nothing planned yet"
              : "Set the dates below to plan each day"
        }
        click={() => open("Day plan", TripPlan, { tid })}
      />
      <Row
        icon={Ticket}
        title="Bookings"
        sub={
          bookings.length
            ? toBook
              ? toBook + " of " + bookings.length + " still to book"
              : "All " + bookings.length + " booked"
            : "Flights, stays and tickets"
        }
        click={() => open("Bookings", TripBookings, { tid })}
      />
      <Row
        icon={Luggage}
        title="Packing"
        sub={
          packing.length
            ? packing.filter((k) => k.packed).length +
              " of " +
              packing.length +
              " packed"
            : "A list to tick off"
        }
        click={() => open("Packing", TripPacking, { tid })}
      />
    </div>
  );
}
function PlanRow({ tid, p, when }) {
  const { open, edit } = use();
  return (
    <div class="spread">
      <Row
        title={p.title}
        sub={[when, p.time || "Any time"].filter(Boolean).join(" · ")}
        end={<Mark on={p.done} />}
        click={() => edit((x) => togglePlan(tripIn(x, tid), p.id))}
      />
      <Circle
        title="Edit plan"
        icon={Pencil}
        onClick={() => open("Plan", PlanItem, { tid, pid: p.id })}
      />
    </div>
  );
}
function TripPlan({ tid }) {
  const { s, open } = use(),
    trip = s.trips.find((v) => v.id === tid);
  if (!trip) return null;
  const all = tripDays(trip),
    stray = strayPlan(trip),
    today = realday();
  return (
    <>
      {!all.length && (
        <p class="quiet">
          Set the trip’s start and end dates, and each day appears here to plan.
        </p>
      )}
      {all.map((d, j) => {
        const items = planOn(trip, d);
        return (
          <section class="tripday" data-day={d}>
            <Heading
              title={dayLabel(d) + (d === today ? " · Today" : "")}
              label="Add plan"
              action={() => open("Plan", PlanItem, { tid, date: d })}
            />
            <small>Day {j + 1}</small>
            {!items.length && <small class="quiet">Nothing planned.</small>}
            {items.map((p) => (
              <PlanRow tid={tid} p={p} />
            ))}
          </section>
        );
      })}
      {stray.length > 0 && (
        <section class="tripday">
          <h3>Not on a trip day</h3>
          <small>
            The trip’s dates changed. Give each of these a day again, or remove
            it.
          </small>
          {stray.map((p) => (
            <PlanRow tid={tid} p={p} when={stamp(p.date)} />
          ))}
        </section>
      )}
    </>
  );
}
function PlanItem({ tid, pid, date }) {
  const { s, commit } = use(),
    trip = s.trips.find((v) => v.id === tid),
    old = trip?.plan?.find((p) => p.id === pid),
    all = tripDays(trip),
    [title, N] = useS(old?.title || ""),
    [day, D] = useS(
      all.includes(old?.date) ? old.date : (date ?? all[0] ?? ""),
    ),
    [time, C] = useS(old?.time || "");
  if (!trip) return null;
  return (
    <>
      <Form
        label={old ? "Save plan" : "Add to the day"}
        submit={() =>
          commit(
            (x) => {
              const t = tripIn(x, tid),
                f = { title, date: day, time };
              if (old) savePlan(t, pid, f);
              else addPlan(t, f);
            },
            old ? "Plan saved" : "Added to " + stamp(day),
          )
        }
      >
        <Field label="What" v={title} set={N} required maxLength={80} />
        {!old && trip.places?.length > 0 && (
          <>
            <small>From your saved places</small>
            <Chips opts={trip.places.slice(0, 8)} v={title} set={N} />
          </>
        )}
        <div class="formpair">
          <label>
            Day
            <select value={day} onChange={(e) => D(e.target.value)}>
              {all.map((d, j) => (
                <option value={d}>{dayLabel(d) + " · Day " + (j + 1)}</option>
              ))}
            </select>
          </label>
          <Field label="Time · optional" type="time" v={time} set={C} />
        </div>
      </Form>
      {old && (
        <Sure
          label="Remove from the plan"
          ask={"Remove “" + old.title + "” from the plan?"}
          act={() =>
            commit((x) => removePlan(tripIn(x, tid), pid), "Plan removed")
          }
        />
      )}
    </>
  );
}
const bookingKind = (b) =>
  BOOKING_TYPES.find(([k]) => k === b.type)?.[1] || "Other";
function TripBookings({ tid }) {
  const { s, open, edit } = use(),
    trip = s.trips.find((v) => v.id === tid);
  if (!trip) return null;
  const list = bookingsOf(trip),
    total = sum(list, (b) => b.cost),
    booked = sum(
      list.filter((b) => b.booked),
      (b) => b.cost,
    );
  return (
    <>
      <Heading
        title={list.length ? howMany(list.length, "booking") : "Bookings"}
        label="Add booking"
        action={() => open("Booking", BookingForm, { tid })}
      />
      {!list.length && (
        <small class="quiet">
          Keep flights, stays and tickets here with their confirmation numbers.
          Tick each once it is booked.
        </small>
      )}
      {total > 0 && (
        <small>
          {tripMoney(trip, booked)} booked of {tripMoney(trip, total)}
        </small>
      )}
      {list.map((b) => (
        <div class="spread">
          <Row
            title={b.title}
            sub={[
              bookingKind(b),
              b.date && stamp(b.date),
              b.ref && "Ref " + b.ref,
              b.cost > 0 && tripMoney(trip, b.cost),
              bookingPaid(s, b, YEAR) && "Paid",
            ]
              .filter(Boolean)
              .join(" · ")}
            end={<Mark on={b.booked} />}
            click={() =>
              edit((x) => {
                const k = tripIn(x, tid).bookings.find((v) => v.id === b.id);
                k.booked = !k.booked;
              })
            }
          />
          <Circle
            title="Edit booking"
            icon={Pencil}
            onClick={() => open("Booking", BookingForm, { tid, bid: b.id })}
          />
        </div>
      ))}
      {list.length > 0 && <small>The tick means booked.</small>}
    </>
  );
}
function BookingForm({ tid, bid }) {
  const { s, commit, open, viewing } = use(),
    trip = s.trips.find((v) => v.id === tid),
    old = trip?.bookings?.find((b) => b.id === bid),
    [type, K] = useS(old?.type || "flight"),
    [title, N] = useS(old?.title || ""),
    [ref, R] = useS(old?.ref || ""),
    [date, D] = useS(old?.date || ""),
    [cost, C] = useS(old?.cost || ""),
    [booked, B2] = useS(!!old?.booked),
    [note, O] = useS(old?.note || "");
  if (!trip) return null;
  const paid = old && bookingPaid(s, old, YEAR);
  return (
    <>
      <Form
        label={old ? "Save booking" : "Add booking"}
        submit={() =>
          commit(
            (x) => {
              const t = tripIn(x, tid),
                f = { type, title, ref, date, cost, booked, note };
              if (old) saveBooking(t, bid, f);
              else addBooking(t, f);
            },
            old ? "Booking saved" : "Booking added",
          )
        }
      >
        <Chips opts={BOOKING_TYPES} v={type} set={K} />
        <Field
          label="What"
          v={title}
          set={N}
          required
          maxLength={60}
          placeholder={
            type === "flight"
              ? "Airline and route"
              : type === "stay"
                ? "Where you are staying"
                : ""
          }
        />
        <Field
          label="Confirmation number · optional"
          v={ref}
          set={R}
          maxLength={40}
          autocapitalize="characters"
          autocomplete="off"
        />
        <div class="formpair">
          <Field label="Date · optional" type="date" v={date} set={D} />
          <Amount
            label={"Cost · " + (trip.currency || "TWD")}
            min="0"
            v={cost}
            set={C}
          />
        </div>
        <Field label="Note · optional" v={note} set={O} maxLength={200} />
        <Row
          title="Booked"
          sub={booked ? "Done" : "Still to book"}
          click={() => B2(!booked)}
          end={<Mark on={booked} />}
        />
      </Form>
      {old &&
        !viewing &&
        (paid ? (
          <small class="tripnote">
            Its cost is recorded in your trip expenses.
          </small>
        ) : (
          old.cost > 0 && (
            <B
              cls="wide"
              onClick={() =>
                open("Trip expense", Expense, {
                  trip: tid,
                  cat: "travel-expense",
                  seed: {
                    trip: tid,
                    booking: bid,
                    amount: old.cost,
                    note: old.title,
                  },
                })
              }
            >
              Record {tripMoney(trip, old.cost)} as a trip expense
            </B>
          )
        ))}
      {old && (
        <Sure
          label="Remove booking"
          ask={
            "Remove “" +
            old.title +
            "”?" +
            (paid ? " The expense recorded for it stays in Money." : "")
          }
          act={() =>
            commit((x) => removeBooking(tripIn(x, tid), bid), "Booking removed")
          }
        />
      )}
    </>
  );
}
function TripPacking({ tid }) {
  const [adding, setAdding] = useS(false);
  const { s, open, edit, redesign } = use(),
    trip = s.trips.find((v) => v.id === tid),
    [name, N] = useS(""),
    [group, G] = useS("Other");
  if (!trip) return null;
  const list = trip.packing || [],
    packed = list.filter((k) => k.packed).length,
    // Lists worth copying: other trips that have one.
    others = s.trips.filter((v) => v.id !== tid && v.packing?.length);
  const copy = (items, from) =>
    edit((x) => {
      const n = copyPacking(tripIn(x, tid), items);
      if (!n) throw Error("Everything on that list is already here.");
    }, "Added from " + from);
  return (
    <>
      {list.length > 0 &&
        (redesign ? (
          <>
            <div class="tripStatus">
              <DestinationMap s={s} trip={trip} />
              <h3>{trip.name}</h3>
              <span>
                {packed} of {list.length} packed
              </span>
              <Segments done={packed} total={list.length} />
            </div>
            <B
              cls="wide packingAdd"
              add={!adding}
              aria-expanded={adding}
              onClick={() => {
                if (adding) N("");
                setAdding(!adding);
              }}
            >
              {adding ? "Cancel" : "Add item"}
            </B>
          </>
        ) : (
          <>
            <h3>
              {packed} of {list.length} packed
            </h3>
            <Meter v={packed} t={list.length} />
          </>
        ))}
      {(!redesign || !list.length || adding) && (
        <Form
          label="Add to the list"
          submit={async () => {
            // The sheet stays open for the next item; the field clears.
            if (
              await edit((x) => void addPack(tripIn(x, tid), { name, group }))
            ) {
              N("");
              if (redesign) setAdding(true);
            }
          }}
        >
          <Field label="Item" v={name} set={N} required maxLength={40} />
          <Chips opts={PACK_GROUPS} v={group} set={G} />
        </Form>
      )}
      {(!list.length || others.length > 0) && (
        <section class="tripday packfrom">
          <small>
            {list.length ? "Add from another list" : "Or start from a list"}
          </small>
          <div class="pills">
            {!list.length && (
              <B onClick={() => copy(BASICS, "the basics")}>The basics</B>
            )}
            {others.slice(0, 4).map((o) => (
              <B
                onClick={() =>
                  copy(
                    o.packing.map((k) => [k.name, k.group]),
                    o.name,
                  )
                }
              >
                {o.name}
              </B>
            ))}
          </div>
        </section>
      )}
      {packingOf(trip).map(([g, items]) => (
        <section class="tripday">
          <h4>{g}</h4>
          {items.map((k) => (
            <div class="spread">
              <Row
                title={k.name}
                end={<Mark on={k.packed} />}
                click={() => edit((x) => togglePack(tripIn(x, tid), k.id))}
              />
              <Circle
                title="Edit item"
                icon={Pencil}
                onClick={() =>
                  open("Packing item", PackItem, { tid, kid: k.id })
                }
              />
            </div>
          ))}
        </section>
      ))}
      {packed > 0 && (
        <Sure
          label="Untick everything"
          icon={RotateCcw}
          ask="Untick every item, to pack again?"
          yes="Untick"
          act={() => edit((x) => unpackAll(tripIn(x, tid)), "List reset")}
        />
      )}
    </>
  );
}
function PackItem({ tid, kid }) {
  const { s, commit } = use(),
    trip = s.trips.find((v) => v.id === tid),
    old = trip?.packing?.find((k) => k.id === kid),
    [name, N] = useS(old?.name || ""),
    [group, G] = useS(old?.group || "Other");
  if (!old) return null;
  return (
    <>
      <Form
        label="Save item"
        submit={() =>
          commit(
            (x) => void savePack(tripIn(x, tid), kid, { name, group }),
            "Item saved",
          )
        }
      >
        <Field label="Item" v={name} set={N} required maxLength={40} />
        <Chips opts={PACK_GROUPS} v={group} set={G} />
      </Form>
      <Sure
        label="Remove from the list"
        ask={"Remove “" + old.name + "” from the list?"}
        act={() =>
          commit((x) => removePack(tripIn(x, tid), kid), "Item removed")
        }
      />
    </>
  );
}
function NewTrip() {
  let { commit } = use(),
    [name, L] = useS(""),
    // null follows the destination: a country named in it is filled in until
    // the field is typed into.
    [typed, C] = useS(null),
    [business, B] = useS(false);
  const country = typed ?? countryIn(name)?.[0] ?? "";
  return (
    <Form
      submit={() =>
        commit((x) =>
          x.trips.push({
            id: id(),
            name,
            country: resolveCountry(country),
            currency: "TWD",
            kind: "day",
            places: [],
            business,
            window: "Wishlist",
            pin: false,
          }),
        )
      }
    >
      <Field label="Destination or project" required v={name} set={L} />
      <CountryField v={country} set={C} />
      <Row
        title="Business trip"
        end={<Mark on={business} />}
        click={() => B(!business)}
      />
    </Form>
  );
}
function Landscape({ tile }) {
  return (
    <div
      class="landscape"
      key={tile}
      aria-hidden="true"
      style={{
        backgroundPosition:
          1 + (tile % 3) * 49 + "% " + (1 + Math.floor(tile / 3) * 49) + "%",
      }}
    />
  );
}
function Atlas() {
  let { s, open, dark, redesign } = use();

  return (
    <>
      <Box cls="world">
        <Heading
          title="Your travel atlas"
          action={() => open("New trip", NewTrip)}
          label="Add a trip"
        />
        {dark &&
          (() => {
            // The same count as the line under the map, as a figure.
            const g = plan.goals.find((v) => v.kind === "countries"),
              n = visitedCount(s);
            return (
              <p class="atlasfig">
                <b>{g ? Math.min(placesTarget(g), n) : n}</b>
                {g && <i>/{placesTarget(g)}</i>}
                <small>
                  {g || n !== 1 ? "countries visited" : "country visited"}
                </small>
              </p>
            );
          })()}
        <>
          <svg viewBox="0 0 360 145" class="globe">
            <path fill="var(--land)" d={land} />
            {s.trips.map((trip) => {
              // The original trips sit on the map's four fixed places.
              const i = pinOf(s, trip);
              if (i == null) return null;
              const [x, y] = fixedPins[i];
              const openTrip = () => open(trip.name, Trip, { tid: trip.id }),
                onKey = (e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openTrip();
                  }
                };
              return (
                <g key={trip.id}>
                  <path
                    d={
                      "M301 60Q" +
                      (301 + x) / 2 +
                      " " +
                      [10, 38, -20, 60][i] +
                      " " +
                      x +
                      " " +
                      y
                    }
                    fill="none"
                    stroke="var(--sea)"
                    stroke-dasharray="2 2"
                    stroke-width=".65"
                  />
                  <circle
                    class="hit"
                    role="button"
                    tabIndex={0}
                    aria-label={trip.name}
                    onClick={openTrip}
                    onKeyDown={onKey}
                    cx={x}
                    cy={y}
                    r="11"
                    fill="transparent"
                    stroke="none"
                  >
                    <title>{trip.name}</title>
                  </circle>
                  <circle
                    class="pin"
                    cx={x}
                    cy={y}
                    r="3.6"
                    stroke="#fff"
                    fill={trip.visited ? "#095a50" : "#b96235"}
                    pointer-events="none"
                  />
                </g>
              );
            })}
            {s.trips
              .filter((trip) => pinOf(s, trip) == null)
              .map((trip) => {
                // Trips added later are placed by their country.
                const at = tripSpot(trip);
                if (!at) return null;
                const far = Math.hypot(at.x - 301, at.y - 60),
                  openTrip = () => open(trip.name, Trip, { tid: trip.id }),
                  onKey = (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openTrip();
                    }
                  };
                return (
                  <g key={trip.id}>
                    {far > 6 && (
                      <path
                        d={
                          "M301 60Q" +
                          (301 + at.x) / 2 +
                          " " +
                          (Math.min(60, at.y) - far * 0.22) +
                          " " +
                          at.x +
                          " " +
                          at.y
                        }
                        fill="none"
                        stroke="var(--sea)"
                        stroke-dasharray="2 2"
                        stroke-width=".65"
                      />
                    )}
                    <circle
                      class="hit"
                      role="button"
                      tabIndex={0}
                      aria-label={trip.name + " · " + at.name}
                      onClick={openTrip}
                      onKeyDown={onKey}
                      cx={at.x}
                      cy={at.y}
                      r="11"
                      fill="transparent"
                      stroke="none"
                    >
                      <title>{trip.name}</title>
                    </circle>
                    <circle
                      class="pin"
                      cx={at.x}
                      cy={at.y}
                      r="3.6"
                      stroke="#fff"
                      fill={trip.visited ? "#095a50" : "#b96235"}
                      pointer-events="none"
                    />
                  </g>
                );
              })}
          </svg>
          <small class="atlaskey">
            <i style="background:#095a50" />
            Visited
            <i style="background:#b96235" />
            Planned
            <span>
              {(() => {
                // Measured against the countries goal, where the plan has one.
                const g = plan.goals.find((v) => v.kind === "countries"),
                  n = visitedCount(s);
                return g
                  ? Math.min(placesTarget(g), n) +
                      " of " +
                      placesTarget(g) +
                      " countries visited"
                  : n + (n === 1 ? " country" : " countries") + " visited";
              })()}
            </span>
          </small>
        </>
      </Box>
      <Heading title="Journeys & plans" />
      <div class="cards">
        {s.trips.map((t) => (
          <Btn cls="story" onClick={() => open(t.name, Trip, { tid: t.id })}>
            <div class="art">
              {redesign ? (
                <DestinationMap s={s} trip={t} />
              ) : (
                <Art kind={t.kind} />
              )}
            </div>
            <div class="legendary">
              <div class="kicker">
                {t.start ? stamp(t.start) + " – " + stamp(t.end) : t.window}
              </div>
              <h3>{t.name}</h3>
              <small>
                {t.visited
                  ? "Visited"
                  : (readiness(t, realday())?.line ??
                    (t.start ? "Confirmed" : "Dates to confirm"))}
              </small>
            </div>
          </Btn>
        ))}
      </div>
    </>
  );
}
// The year as a calendar. It opens on the month in view, laid out Monday to
// Sunday, with a switch to the whole year for comparing months.
function YearCalendar() {
  let { s, date, jump, go, open, viewing, dark } = use(),
    own = s.daysOff,
    [view, V] = useS("Month"),
    [mon, M] = useS(month(date)),
    lo = month(LEAD),
    hi = month(END);
  const fill = (d) =>
      // A public holiday is drawn in red; how full the colour is still shows
      // the day's essentials.
      // The dark theme keeps its two data colours: bio-mint for kept, warm
      // amber for the day off, and a lower ceiling so the number stays clear.
      (holiday(d, own)
        ? dark
          ? "rgba(245,181,98,"
          : "rgba(200,72,63,"
        : dark
          ? "rgba(110,242,178,"
          : "rgba(68,158,131,") +
      ((dark ? 0.05 : 0.1) +
        ((dark ? 0.45 : 0.89) *
          sum(essentialsOn(plan, d), (k) => +!!value(s, d, k))) /
          (essentialsOn(plan, d).length || 1)) +
      ")",
    due = (d) => s.tasks.some((t) => !t.done && t.date === d),
    cell = (d, big) => (
      <Btn
        cls={
          (date === d ? "highlight " : "") +
          (holiday(d, own) ? "holiday " : "") +
          (d === realday() ? "today" : "")
        }
        disabled={!inRange(d)}
        title={
          stamp(d) +
          (holiday(d, own) ? " · " + holiday(d, own) : "") +
          (due(d) ? " · task due" : "")
        }
        style={{ background: fill(d) }}
        onClick={() => {
          jump(d);
          go("Today");
        }}
      >
        {+d.slice(8)}
        {big && due(d) && <i class="due" />}
      </Btn>
    ),
    daysOf = (m) =>
      Array.from({ length: 31 }, (_, n) => shift(m + "-01", n)).filter(
        (d) => month(d) === m,
      ),
    step = (n) => {
      let d = new Date(+mon.slice(0, 4), +mon.slice(5) - 1 + n, 1, 12);
      M(month(iso(d)));
    },
    here = holidaysIn(mon + "-01", mon + "-31", own),
    list = view === "Month" ? here : holidaysIn(LEAD, END, own);
  return (
    <>
      <Box cls="calendar">
        <Heading title={view === "Month" ? "Calendar" : YEAR + " in pixels"}>
          <Chips v={view} set={V} opts={["Month", "Year"]} />
        </Heading>
        {view === "Month" ? (
          <>
            <div class="spread period">
              <Circle
                icon={ChevronLeft}
                title="Previous month"
                disabled={mon <= lo}
                onClick={() => step(-1)}
              />
              <b>{stamp(mon + "-01", { month: "long", year: "numeric" })}</b>
              <Circle
                icon={ChevronRight}
                title="Next month"
                disabled={mon >= hi}
                onClick={() => step(1)}
              />
            </div>
            <div class="monthgrid">
              {Array.from("MTWTFSS", (x) => (
                <small>{x}</small>
              ))}
              {Array.from({ length: (dayname(mon + "-01") + 6) % 7 }, () => (
                <span />
              ))}
              {daysOf(mon).map((d) => cell(d, true))}
            </div>
            {mon !== month(realday()) && inRange(realday()) && (
              <B cls="wide" onClick={() => M(month(realday()))}>
                Back to this month
              </B>
            )}
          </>
        ) : (
          <div class="pixels">
            {Array.from({ length: 12 }, (_, j) => (
              <div>
                <b>{stamp(dFrom(j + 1), { month: "short" })}</b>
                <div>{daysOf(month(dFrom(j + 1))).map((d) => cell(d))}</div>
              </div>
            ))}
          </div>
        )}
        <small class="atlaskey pixelkey">
          <i style={"background:" + (dark ? "#6ef2b2" : "rgb(68,158,131)")} />
          Essentials done
          <i style={"background:" + (dark ? "#f5b562" : "rgb(200,72,63)")} />
          Public holiday
          {view === "Month" && (
            <>
              <i class="duekey" />
              Task due
            </>
          )}
        </small>
      </Box>
      <Box>
        <Heading
          title={view === "Month" ? "Holidays this month" : "Holidays"}
          {...(viewing
            ? {}
            : { label: "Edit", action: () => open("Holidays", Holidays) })}
        />
        <small>
          {holidaysListed(YEAR)
            ? "Taiwan · including days off in lieu"
            : "Days off you have added"}
        </small>
        {!holidaysListed(YEAR) && !own?.length && (
          <p>
            The {YEAR} public holiday calendar is not built in yet, so its days
            off are not marked. Add your own with Edit.
          </p>
        )}
        {(holidaysListed(YEAR) || own?.length > 0) && !list.length && (
          <p>No holidays this month.</p>
        )}
        {list.map(([from, to, name]) => (
          <Row
            cls={to < date ? "past" : ""}
            title={name}
            sub={stamp(from, { weekday: "short" })}
            end={
              from === to
                ? stamp(from)
                : stamp(from) +
                  " – " +
                  (month(from) === month(to) ? +to.slice(8) : stamp(to))
            }
            click={() => {
              jump(from);
              go("Today");
            }}
          />
        ))}
      </Box>
    </>
  );
}
function Life() {
  let { s, sub, date, go } = use(),
    [scope, S] = useS("Week");
  if (sub === "Year") return <MapYear />;
  if (sub === "Atlas") return <Atlas />;
  if (sub === "Calendar") return <YearCalendar />;
  let first = {
      Week: monday(date),
      Month: month(date) + "-01",
      Quarter:
        date.slice(0, 5) +
        pad(1 + 3 * Math.floor((+date.slice(5, 7) - 1) / 3)) +
        "-01",
      Year: date.slice(0, 4) + "-01-01",
    }[scope],
    period = Array.from({ length: 366 }, (_, j) => shift(first, j)).filter(
      (d) => d <= date && inRange(d),
    );
  return (
    <div class="cols">
      <Box>
        <Heading title="Your review" />
        <Chips v={scope} set={S} opts={["Week", "Month", "Quarter", "Year"]} />
        <p>
          {stamp(period[0])} – {stamp(date)}
        </p>
        {habitsIn(plan, period).map((h) => {
          // Each count is shown against what the period asked for: the days
          // the habit applies to, or its weekly target scaled to the days it
          // was part of the plan.
          const k = h.id,
            n = sum(period, (d) => +value(s, d, k)),
            lived = period.filter((d) => living(h, d)).length,
            of = h.target
              ? Math.round((h.target * lived) / 7)
              : period.filter((d) => applies(h, d)).length;
          return (
            <Fragment key={k}>
              <Row
                title={h.title}
                sub={
                  h.target && !minutes(h)
                    ? "Target " +
                      h.target +
                      " days a week" +
                      (h.floor ? " · " + h.floor + " minimum" : "")
                    : ""
                }
                end={
                  minutes(h)
                    ? n + " of " + of + " min"
                    : h.target
                      ? ofTarget(n, of)
                      : n + " of " + of + (of === 1 ? " day" : " days")
                }
              />
              <Meter v={n} t={of || 1} />
            </Fragment>
          );
        })}
      </Box>
      <div class="stack">
        <Box>
          <Heading title="This month" />
          <Row
            title="Flexible spending"
            end={nt(calc(s, fy(date)).pace.capsSpent)}
          />
          <Row title="Monthly wealth review" click={() => go("Money")} />
        </Box>
        <Box>
          <Heading title="Open tasks" />
          <Row
            title={
              s.tasks.filter((t) => !t.done && !t.meal).length + " still open"
            }
            sub="All tasks are in Goals → Goals"
            icon={Notebook}
            click={() => go("Goals", "Goals")}
          />
        </Box>
      </div>
    </div>
  );
}

// Preferences, in the order they are reached for: who is signed in, how the
// app looks, the daily settings, money set-up, backups, and the version.
// ---- The plan's editors: habits, the daily rhythm, pillars and goals ----

const everyDay = [0, 1, 2, 3, 4, 5, 6],
  dayNames = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
// Weekdays to switch on and off, Monday first.
function DayPick({ v, set }) {
  return (
    <div class="chips daypick" role="group" aria-label="Days">
      {[1, 2, 3, 4, 5, 6, 0].map((d) => {
        const on = v.includes(d);
        return (
          <Btn
            aria-pressed={on}
            title={dayNames[d]}
            cls={on ? "solid" : ""}
            onClick={() => set(on ? v.filter((x) => x !== d) : [...v, d])}
          >
            {days[d].slice(0, 2)}
          </Btn>
        );
      })}
    </div>
  );
}
// A count against a weekly target. Past the target it stops reading as a
// fraction: "7 days · target 5", never "7 of 5 days".
const ofTarget = (n, t) =>
  n > t
    ? n + (n === 1 ? " day" : " days") + " · target " + t
    : n + " of " + t + (t === 1 ? " day" : " days");
const howMany = (n, word) => n + " " + word + (n === 1 ? "" : "s"),
  habitLine = (h) =>
    [
      // A weekly target with no set days says it all on its own.
      h.days || !h.target || minutes(h) ? daysLabel(h.days) : "",
      minutes(h)
        ? h.target + " min a week"
        : h.target
          ? h.target + " days a week"
          : "",
    ]
      .filter(Boolean)
      .join(" · ");
function HabitList() {
  let { open, edit } = use(),
    today = realday(),
    active = plan.habits.filter((h) => !h.until),
    groups = [
      ["Essentials", active.filter((h) => h.essential)],
      ["Supporting", active.filter((h) => !h.essential && !minutes(h))],
      ["Timed", active.filter(minutes)],
    ];
  return (
    <div class="planlist">
      <p>
        Essentials make up each day’s score. A change applies from today, and
        earlier days keep the rules they had.
      </p>
      {groups.map(
        ([name, list]) =>
          list.length > 0 && (
            <>
              <h4>{name}</h4>
              {list.map((h) => (
                <Row
                  title={h.title}
                  sub={habitLine(h)}
                  click={() => open("Edit habit", HabitForm, { hid: h.id })}
                />
              ))}
            </>
          ),
      )}
      <B add cls="wide" onClick={() => open("New habit", HabitForm)}>
        Add a habit
      </B>
      {plan.habits.some((h) => h.until) && (
        <>
          <h4>Retired</h4>
          {plan.habits
            .filter((h) => h.until)
            .map((h) => (
              <Row
                title={h.title}
                sub={"Retired " + stamp(h.until) + " · history kept"}
                end={
                  <B
                    onClick={() =>
                      edit(
                        (x) => restoreHabit(ownPlan(x, bundle), h.id, today),
                        "Habit restored",
                      )
                    }
                  >
                    Restore
                  </B>
                }
              />
            ))}
        </>
      )}
    </div>
  );
}
function HabitForm({ hid }) {
  let { commit } = use(),
    today = realday(),
    old = habitOf(hid),
    [title, T] = useS(old?.title || ""),
    [kind, K] = useS(old?.kind || "check"),
    [essential, E] = useS(!!old?.essential),
    [on, D] = useS(old?.days || everyDay),
    [target, G] = useS(old?.target ?? "");
  const own = {
    work: "Ticked for you when you log a workout in Train.",
    read: "Opens your reading plan.",
    sleep: "Asked the next morning.",
    meal: "Shows this week’s meal-prep task.",
  }[hid];
  return (
    <Form
      submit={() =>
        commit(
          (x) => {
            const f = { title, kind, essential, days: on, target },
              pl = ownPlan(x, bundle);
            if (old) changeHabit(pl, hid, f, today);
            else addHabit(pl, f, today);
          },
          old ? "Habit saved" : "Habit added",
        )
      }
    >
      <Field label="Name" v={title} set={T} maxlength="40" required />
      {!old && (
        <>
          <small>How you record it</small>
          <Chips
            v={kind}
            set={K}
            opts={[
              ["check", "Tick it off"],
              ["minutes", "Log minutes"],
            ]}
          />
        </>
      )}
      {own && <small class="hint">{own}</small>}
      <small>Days it applies</small>
      <DayPick v={on} set={D} />
      {kind === "minutes" ? (
        <Amount
          label="Minutes to aim for each week"
          v={target}
          set={G}
          max="10080"
        />
      ) : (
        <>
          <Field
            label="Days a week to aim for · optional"
            type="number"
            inputmode="numeric"
            min="1"
            max="7"
            v={target}
            set={G}
          />
          <Row
            title="Essential"
            sub="Counts toward the day’s score"
            click={() => E(!essential)}
            end={<Mark on={essential} />}
          />
        </>
      )}
      {old && !old.until && (
        <Sure
          label="Retire habit"
          yes="Retire"
          ask={
            "Retire “" +
            old.title +
            "”? It leaves today and the days ahead. What you already recorded stays in your history."
          }
          act={() =>
            commit(
              (x) => retireHabit(x, ownPlan(x, bundle), hid, today),
              (next) =>
                planOf(next, bundle).habits.some((h) => h.id === hid)
                  ? "Habit retired"
                  : "Habit removed",
            )
          }
        />
      )}
    </Form>
  );
}
function RhythmList() {
  const { open, redesign } = use();
  const blocks = plan.rhythm.map((b) => (
    <Row
      lead={<span class="clock">{b.time}</span>}
      title={b.title}
      sub={[
        daysLabel(b.days),
        b.habit && habitOf(b.habit) && !habitOf(b.habit).until
          ? "Ticks " + hname(b.habit)
          : "",
      ]
        .filter(Boolean)
        .join(" · ")}
      click={() => open("Edit block", BlockForm, { bid: b.id })}
    />
  ));
  return (
    <div class="planlist">
      {redesign ? (
        <>
          <p>Days off and public holidays follow Saturday’s rhythm.</p>
          <div class="sheetGroup">{blocks}</div>
        </>
      ) : (
        <>
          {" "}
          <p>
            The blocks of your day, in order. A block linked to a habit can be
            ticked from Today. A public holiday or a day off on a weekday
            follows Saturday’s blocks.
          </p>
          {blocks}
        </>
      )}
      <B add cls="wide" onClick={() => open("New block", BlockForm)}>
        Add a block
      </B>
    </div>
  );
}
function BlockForm({ bid }) {
  let { commit } = use(),
    old = plan.rhythm.find((b) => b.id === bid),
    [title, T] = useS(old?.title || ""),
    [time, C] = useS(old?.time || "07:00"),
    [on, D] = useS(old?.days || everyDay),
    [habit, H] = useS(old?.habit || ""),
    [note, N] = useS(old?.note || "");
  return (
    <Form
      submit={() =>
        commit(
          (x) =>
            saveBlock(ownPlan(x, bundle), {
              id: bid,
              title,
              time,
              days: on,
              habit,
              note,
            }),
          old ? "Block saved" : "Block added",
        )
      }
    >
      <div class="formpair">
        <Field label="Name" v={title} set={T} maxlength="40" required />
        <Field label="Starts" type="time" v={time} set={C} required />
      </div>
      <small>Days it applies</small>
      <DayPick v={on} set={D} />
      <label>
        Habit it ticks
        <select value={habit} onChange={(e) => H(e.target.value)}>
          <option value="">None · just a time in the day</option>
          {plan.habits
            .filter((h) => !h.until)
            .map((h) => (
              <option value={h.id}>{h.title}</option>
            ))}
        </select>
      </label>
      <label>
        Note · optional
        <textarea
          maxlength="140"
          value={note}
          onInput={(e) => N(e.target.value)}
        />
      </label>
      {old && (
        <Sure
          label="Remove block"
          ask={"Remove “" + old.title + "” from your day?"}
          act={() =>
            commit((x) => removeBlock(ownPlan(x, bundle), bid), "Block removed")
          }
        />
      )}
    </Form>
  );
}
function PillarList() {
  let { open, redesign } = use();
  return (
    <div class="planlist">
      <p>
        {redesign
          ? "Choose a pillar to edit its name, scene and milestones."
          : "The areas your year stands on. Each appears on the focus map with its milestones and goals."}
      </p>
      {plan.pillars.map((p) => (
        <Row
          icon={sceneIcon[p.art] || Sunrise}
          title={p.title}
          sub={
            howMany(p.milestones.length, "milestone") +
            " · " +
            howMany(plan.goals.filter((g) => g.pillar === p.id).length, "goal")
          }
          click={() => open("Edit pillar", PillarForm, { pid: p.id })}
        />
      ))}
      {plan.pillars.length < PILLARS_MAX && (
        <B add cls="wide" onClick={() => open("New pillar", PillarForm)}>
          Add a pillar
        </B>
      )}
    </div>
  );
}
function PillarForm({ pid }) {
  let { commit } = use(),
    old = plan.pillars.find((p) => p.id === pid),
    [title, T] = useS(old?.title || ""),
    [short, S] = useS(old?.short || ""),
    [subtitle, U] = useS(old?.subtitle || ""),
    [art, A] = useS(old?.art || SCENES[0][0]),
    [link, L] = useS(old?.link || "goals"),
    [lines, M] = useS((old?.milestones || []).map((m) => m.title).join("\n"));
  // A line that still reads the same keeps its tick. When only the wording
  // changed, the lines keep their places and so their ticks.
  const milestones = () => {
    const was = old?.milestones || [],
      now = lines
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean),
      left = was.filter((m) => !now.includes(m.title));
    return now.map((line) => {
      const same = was.find((m) => m.title === line),
        renamed = now.length === was.length ? left.shift() : null;
      return same || { ...(renamed || {}), title: line };
    });
  };
  return (
    <Form
      submit={() =>
        commit(
          (x) =>
            savePillar(x, ownPlan(x, bundle), {
              id: pid,
              title,
              short,
              subtitle,
              art,
              link,
              milestones: milestones(),
            }),
          old ? "Pillar saved" : "Pillar added",
        )
      }
    >
      <Field label="Name" v={title} set={T} maxlength="48" required />
      <Field
        label="Short label on the map"
        v={short}
        set={S}
        maxlength="12"
        placeholder={title.split(/\s+/)[0] || "One word"}
      />
      <label>
        What it means to you
        <textarea
          maxlength="160"
          value={subtitle}
          onInput={(e) => U(e.target.value)}
        />
      </label>
      <small>Scene</small>
      <Chips v={art} set={A} opts={SCENES} />
      <small>Its main button opens</small>
      <Chips v={link} set={L} opts={LINKS} />
      <label>
        Milestones · one per line
        <textarea
          class="tall"
          value={lines}
          onInput={(e) => M(e.target.value)}
        />
      </label>
      {old &&
        (plan.pillars.length > PILLARS_MIN ? (
          <Sure
            label="Remove pillar"
            ask={
              "Remove “" +
              old.title +
              "” and its milestones? Its goals stay in your goals list."
            }
            act={() =>
              commit(
                (x) => removePillar(x, ownPlan(x, bundle), pid),
                "Pillar removed",
              )
            }
          />
        ) : (
          <small class="hint">
            The focus map keeps at least {PILLARS_MIN} pillars, so this one can
            be changed but not removed.
          </small>
        ))}
    </Form>
  );
}
function GoalForm({ k }) {
  let { commit } = use(),
    old = goalOf(k),
    [title, T] = useS(old?.title || ""),
    [pillar, P] = useS(old?.pillar || ""),
    [area, A] = useS(old?.area || ""),
    [quarter, Q] = useS(old?.quarter || ""),
    [kind, K] = useS(old?.kind || "progress"),
    [habit, H] = useS(old?.habit || ""),
    [target, G] = useS(old?.target || ""),
    [unit, U] = useS(old?.unit || ""),
    // Empty until one is chosen: the emblem then follows the goal's words.
    [icon, I] = useS(old?.icon || ""),
    [note, N] = useS(old?.note || "");
  const timed = plan.habits.filter((h) => minutes(h) && !h.until),
    counted = kind === "count" || kind === "progress",
    // Choosing "a number to reach" fills in the number the title names.
    measure = (v) => {
      K(v);
      let n = v === "count" && !target && numberIn(title);
      if (n) {
        G(n.target);
        if (!unit) U(n.unit);
      }
    };
  return (
    <Form
      submit={() =>
        commit(
          (x) =>
            saveGoal(ownPlan(x, bundle), {
              key: k,
              title,
              pillar,
              // An empty label takes the pillar's.
              area:
                area.trim() ||
                plan.pillars.find((p) => p.id === pillar)?.short ||
                "",
              quarter,
              kind,
              habit: counted ? habit : "",
              target,
              unit,
              icon,
              note,
            }),
          old ? "Goal saved" : "Goal added",
        )
      }
    >
      <Field label="Goal" v={title} set={T} maxlength="60" required />
      <small>Pillar</small>
      <Chips
        v={pillar}
        set={P}
        opts={[...plan.pillars.map((p) => [p.id, p.short]), ["", "None"]]}
      />
      <div class="formpair">
        <Field
          label="Label"
          v={area}
          set={A}
          maxlength="24"
          placeholder={
            plan.pillars.find((p) => p.id === pillar)?.short || "Optional"
          }
        />
        <Field
          label="When"
          v={quarter}
          set={Q}
          maxlength="16"
          placeholder={"Q2, " + YEAR + "…"}
        />
      </div>
      <label>
        Measured by
        <select value={kind} onChange={(e) => measure(e.target.value)}>
          {MEASURES.map(([v, name]) => (
            <option value={v}>{name}</option>
          ))}
        </select>
      </label>
      {kind === "count" && (
        <>
          <div class="formpair">
            <Amount label="Number to reach" v={target} set={G} max="9999" />
            <Field
              label="Counting"
              v={unit}
              set={U}
              maxlength="24"
              placeholder="books, trips…"
            />
          </div>
          <small>
            Each tap counts one, with a name and a date if you want them. What
            is already counted stays when you change the number.
          </small>
          {numberIn(title) &&
            +target > 0 &&
            numberIn(title).target !== +target && (
              <small>
                The goal's name still says {numberIn(title).target}. Change it
                above if you want the two to match.
              </small>
            )}
        </>
      )}
      {kind === "countries" && (
        <>
          <Amount
            label="Countries to visit"
            v={target}
            set={G}
            max="250"
            required={false}
            placeholder={placesTarget({ title })}
          />
          <small>
            Counted from trips marked Visited in the Atlas. Left empty, the
            number is read from the goal's name.
          </small>
        </>
      )}
      {kind === "progress" && (
        <small>
          Progress is the next actions you complete. The goal is done when you
          mark it achieved.
        </small>
      )}
      {counted && timed.length > 0 && (
        <label>
          {kind === "count" ? "Also shows" : "Counts"} the minutes logged on
          <select value={habit} onChange={(e) => H(e.target.value)}>
            <option value="">Nothing · actions only</option>
            {timed.map((h) => (
              <option value={h.id}>{h.title}</option>
            ))}
          </select>
        </label>
      )}
      <small class="picklabel">Emblem</small>
      <div class="emblempick">
        {GOAL_ICONS.map(([v, name]) => (
          <Btn
            title={name}
            aria-pressed={goalIcon({ title, kind, icon }) === v}
            onClick={() => I(v)}
          >
            <GoalEmblem kind={v} />
          </Btn>
        ))}
      </div>
      <small>
        {icon
          ? "Chosen by you."
          : "Picked from the goal's name. Tap another to change it."}
      </small>
      {icon && <B onClick={() => I("")}>Pick from the name again</B>}
      <label>
        Why it matters · optional
        <textarea value={note} onInput={(e) => N(e.target.value)} />
      </label>
      {old && (
        <Sure
          label="Remove goal"
          ask={
            "Remove “" +
            old.title +
            "”? Its next actions stay as ordinary tasks."
          }
          act={() =>
            commit(
              (x) => removeGoal(x, ownPlan(x, bundle), old.key),
              "Goal removed",
            )
          }
        />
      )}
    </Form>
  );
}
// The account's years: the current one, and the finished ones kept to read.
// ---- Starting a new year ----

// A goal that has nothing left to do, so it is not carried over unasked.
function finishedGoal(s, g) {
  if (g.kind === "countries") return visitedCount(s) >= placesTarget(g);
  if (g.kind === "count") return goalLog(s, g).length >= g.target;
  if (g.kind !== "progress") return false;
  if (reachedOn(s, g)) return true;
  const p = goalProgress(s, g, g.habit);
  return p.hand ? (s.goals[g.key] || 0) >= 100 : p.pct === 100;
}
// The year behind and the year ahead on one sheet: a look back, the few
// choices only the person can make, and what carries over untouched. Before
// the year has ended it is a preview with nothing to confirm.
function Handover() {
  const { s, commit, go, shut, over } = use(),
    y = YEAR,
    ny = y + 1,
    wanted = Object.keys(events).filter((k) => s.cats.some((c) => c.id === k)),
    [keep, K] = useS(() =>
      plan.goals.filter((g) => !finishedGoal(s, g)).map((g) => String(g.key)),
    ),
    [salary, A] = useS(s.prefs.salary),
    [target, T] = useS(s.prefs.target),
    [count, C] = useS(0),
    [special, P] = useS(() =>
      Object.fromEntries(wanted.map((k) => [k, planned(s, k)])),
    ),
    [sure, S] = useS(false),
    h = handoverPlan(s, bundle, keep),
    c = h.closing,
    back = yearSummary(s, plan, realday()),
    pots = Object.entries(c.buckets).filter(([, v]) => v),
    start = () =>
      commit(
        (x) =>
          startYear(
            x,
            bundle,
            { goals: keep, count, salary, target, special },
            realday(),
          ),
        ny + " has started",
      ).then((ok) => {
        if (!ok) return S(false);
        shut();
        go("Today");
      });
  return (
    <div class="handover">
      <p>
        {over
          ? y +
            " is finished. Starting " +
            ny +
            " puts it away as it ended, to read whenever you like, and opens a new year with everything that continues."
          : ny +
            " can be started from January 1. This is what starting it will do."}
      </p>
      <h3>{y} in review</h3>
      <Row
        title="Days with every essential done"
        end={back.kept + " of " + back.days}
      />
      <Row title="Workouts finished" end={String(back.sessions)} />
      <Row
        title="Saved toward the goal"
        end={nt(back.saved) + " of " + nt(back.target)}
      />
      <Row title="Tithe given" end={nt(back.given)} />
      <Row title="Tasks completed" end={String(back.tasks)} />
      <div class="pills">
        <B
          onClick={() => {
            shut();
            go("Life", "Reviews");
          }}
        >
          Full review
          <ChevronRight size={14} />
        </B>
      </div>

      <h3>Goals to carry into {ny}</h3>
      {plan.goals.length === 0 && <small>No goals in the plan.</small>}
      {plan.goals.map((g) => {
        const k = String(g.key),
          on = keep.includes(k);
        return (
          <Row
            lead={<GoalEmblem kind={goalIcon(g)} />}
            title={g.title}
            sub={goalStatus(s, g) + (finishedGoal(s, g) ? " · finished" : "")}
            end={<Mark on={on} />}
            click={() => K(on ? keep.filter((v) => v !== k) : [...keep, k])}
          />
        );
      })}
      <small class="hint">
        A goal you leave stays in {y}, with its open next actions. New goals can
        be added at any time.
      </small>

      <h3>Money carried over</h3>
      {s.accounts.map((a) => (
        <Row title={a.name} end={nt(c.accounts[a.id])} />
      ))}
      {c.ahead > 0 && (
        <Row
          title="January salary, already received"
          sub="Part of the balances above. It becomes January's first entry."
          end={nt(c.ahead)}
        />
      )}
      {c.tithe > 0 && <Row title="Tithe still to give" end={nt(c.tithe)} />}
      {c.unpaid > 0 && <Row title="Owed on the card" end={nt(c.unpaid)} />}
      {c.claims.length > 0 && (
        <Row
          title="Awaiting settlement"
          sub={howMany(c.claims.length, "claim")}
          end={nt(sum(c.claims, (v) => v.amount))}
        />
      )}
      {c.reserve !== 0 && (
        <Row title="Past utility balance" end={nt(c.reserve)} />
      )}
      {pots.map(([k, v]) => (
        <Row
          title={"Set aside · " + k.replace(/^./, (l) => l.toUpperCase())}
          end={nt(v)}
        />
      ))}
      <Row
        title="Savings set aside so far"
        sub="Stays set aside"
        end={nt(c.saving + c.kept)}
      />
      <small class="hint">
        Every balance starts {ny} exactly where {y} ends.
      </small>

      <h3>Plan for {ny}</h3>
      <Amount label="Monthly take-home salary" v={salary} set={A} min="0" />
      <Amount label={"Savings goal for " + ny} v={target} set={T} min="0" />
      <Amount
        label={"Savings to count toward the " + ny + " goal"}
        v={count}
        set={C}
        min="0"
        max={c.saving}
      />
      <small class="hint">
        Leave at 0 to start the goal fresh; up to {nt(c.saving)} can count. Your
        savings stay set aside either way.
      </small>
      {wanted.length > 0 && (
        <>
          <h3>Annual commitments</h3>
          <small>
            Planned totals for {ny}. Set to 0 anything that is not happening.
          </small>
          {wanted.map((k) => (
            <label class="spread">
              {itemTitle(s.cats.find((v) => v.id === k))}
              <input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                {...zeroField(special[k])}
                onInput={(e) => P({ ...special, [k]: e.target.value })}
              />
            </label>
          ))}
        </>
      )}

      <h3>Also continues</h3>
      <p>
        {howMany(h.habits.length, "habit")}, your daily rhythm and{" "}
        {howMany(plan.pillars.length, "pillar")} ·{" "}
        {howMany(h.tasks.length, "open task")} ·{" "}
        {howMany(h.trips.length, "trip")} not yet taken · all training history
        and body progress.
      </p>
      <h3>Starts empty</h3>
      <p>
        Daily ticks, water and reading days, the money entries, budget amounts
        changed for single months, and closed months.
      </p>
      {!over ? (
        <small class="hint">
          Nothing changes until you start {ny} yourself, on or after January 1.
        </small>
      ) : sure ? (
        <div
          class="sure go"
          role="alertdialog"
          aria-label={"Start " + ny + "?"}
        >
          <b>
            Start {ny}? {y} can then only be read.
          </b>
          <div class="pills">
            <B onClick={() => S(false)}>Not yet</B>
            <B onClick={start}>Start {ny}</B>
          </div>
        </div>
      ) : (
        <>
          <small class="hint">
            A backup first is worth a moment: Preferences → Backup.
          </small>
          <Big onClick={() => S(true)}>
            Start {ny}
            <ArrowRight size={15} />
          </Big>
        </>
      )}
    </div>
  );
}
// After a new year starts: the parts of the plan worth a look, each ticked
// off once opened. It stays on Today until dismissed.
function NewYear() {
  const { s, open, go, edit, viewing } = use(),
    st = s.setup;
  if (viewing || !st || st.year !== YEAR || st.done) return null;
  const seen = st.seen || [],
    items = [
      [
        "habits",
        "Habits & essentials",
        "Add, change or retire",
        () => open("Habits", HabitList),
      ],
      [
        "rhythm",
        "Daily rhythm",
        "The times and blocks of your day",
        () => open("Daily rhythm", RhythmList),
      ],
      [
        "pillars",
        "Pillars & milestones",
        "What each pillar aims at this year",
        () => open("Pillars", PillarList),
      ],
      [
        "goals",
        "Goals",
        howMany(plan.goals.length, "goal") + " so far · add new ones",
        () => go("Goals", "Goals"),
      ],
      [
        "money",
        "Income, savings goal & bonuses",
        "What you expect in " + YEAR,
        () => open("Savings & income", Rules),
      ],
      [
        "budget",
        "Budget amounts",
        "Monthly limits and bills",
        () => go("Money", "Budgets"),
      ],
      [
        "days",
        "Holidays",
        "Days off in " + YEAR,
        () => open("Holidays", Holidays),
      ],
    ];
  return (
    <Box cls="newyear">
      <Heading title={"Set up " + YEAR}>
        <B onClick={() => edit((x) => void (x.setup.done = true))}>Done</B>
      </Heading>
      <small>
        {YEAR - 1} is put away; it can be read in Preferences → Years. These are
        worth a look now.
      </small>
      {items.map(([k, title, sub, act]) => (
        <Row
          title={title}
          sub={sub}
          end={<Mark on={seen.includes(k)} />}
          click={() => {
            if (!seen.includes(k))
              edit((x) => void (x.setup.seen = [...(x.setup.seen || []), k]));
            act();
          }}
        />
      ))}
    </Box>
  );
}
// Days off a person adds for the year, beside the public holidays.
function Holidays() {
  const { s, edit } = use(),
    own = (s.daysOff || []).slice().sort((a, b) => a[0].localeCompare(b[0])),
    [name, N] = useS(""),
    [from, F] = useS(""),
    [to, T] = useS("");
  return (
    <div class="planlist">
      <p>
        {holidaysListed(YEAR)
          ? "Taiwan’s public holidays for " +
            YEAR +
            " are already marked. Add any other days off of your own."
          : "The public holiday calendar for " +
            YEAR +
            " is not built in yet. Add your days off here and they are marked in the calendar."}
      </p>
      {own.length === 0 && <small>None added yet.</small>}
      {own.map((e) => (
        <Row
          title={e[2]}
          sub={
            e[0] === e[1]
              ? stamp(e[0], {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })
              : stamp(e[0]) + " – " + stamp(e[1])
          }
          end={
            <B
              danger
              aria-label={"Remove " + e[2]}
              onClick={() => edit((x) => removeDayOff(x, e), "Removed")}
            >
              Remove
            </B>
          }
        />
      ))}
      <Form
        label="Add day off"
        submit={async () => {
          const ok = await edit(
            (x) => addDayOff(x, { name, from, to }, START, END),
            "Added",
          );
          if (ok) {
            N("");
            F("");
            T("");
          }
        }}
      >
        <Field label="Name" v={name} set={N} required maxLength={60} />
        <div class="formpair">
          <Field
            label="First day"
            type="date"
            v={from}
            set={F}
            required
            min={START}
            max={END}
          />
          <Field
            label="Last day · optional"
            type="date"
            v={to}
            set={T}
            min={from || START}
            max={END}
          />
        </div>
      </Form>
    </div>
  );
}
function Years() {
  let { years, thisYear, viewing, lookAt, whole, edit, shut } = use();
  return (
    <div class="planlist">
      <p>
        A finished year is kept as it ended. You can open it to read, but
        nothing in it can be changed.
      </p>
      <Row
        title={String(thisYear)}
        sub="Current year"
        end={<Mark on={!viewing} />}
        click={() => lookAt(null)}
      />
      {years.map((y) => (
        <Row
          title={String(y)}
          sub={
            stored(whole.past[y])
              ? "Finished · loads when you are online"
              : "Finished · read only"
          }
          end={<Mark on={viewing === y} />}
          click={() => lookAt(y)}
        />
      ))}
      {years.some((y) => Object.isFrozen(whole.past[y])) && (
        <small class="hint">
          Finished years are stored apart from the current one, so everyday
          saving stays quick. Workouts and check-ins from those years can be
          read but not changed.
        </small>
      )}
      {!viewing && canUndo(whole) && (
        <>
          <small class="hint">
            {thisYear} was started by mistake? You can go back while nothing is
            recorded in it yet.
          </small>
          <Sure
            icon={History}
            label={"Go back to " + (thisYear - 1)}
            ask={
              "Reopen " +
              (thisYear - 1) +
              "? Changes made to the " +
              thisYear +
              " plan are discarded."
            }
            yes="Go back"
            act={() =>
              edit(
                (x) => void undoYear(x),
                thisYear - 1 + " is open again",
              ).then((ok) => ok && shut())
            }
          />
        </>
      )}
    </div>
  );
}
// The usage guide, read inside the app. One section at a time, with buttons
// that open the page a step is about.
function GuideView() {
  const { go } = use(),
    all = manual(YEAR),
    top = useRef(null);
  let [at, At] = useS(all[0].id);
  const i = all.findIndex((x) => x.id === at),
    sec = all[i],
    turn = (id) => {
      At(id);
      // Back to the top of the sheet, whichever element scrolls it.
      for (let e = top.current; e; e = e.parentElement)
        if (e.scrollTop > 0) e.scrollTop = 0;
    },
    // Page buttons that follow one another share a row.
    blocks = sec.blocks.reduce((out, b) => {
      const last = out.at(-1);
      if (b.go && last?.gos) last.gos.push(b.go);
      else out.push(b.go ? { gos: [b.go] } : b);
      return out;
    }, []),
    named = ([name, text]) => (
      <li>
        <b>{name}</b> {text}
      </li>
    );
  return (
    <div class="guide" ref={top}>
      <Chips v={at} set={turn} opts={all.map((x) => [x.id, x.chip])} />
      <h3>{sec.title}</h3>
      <p class="lead">{sec.lead}</p>
      {blocks.map((b) =>
        b.h ? (
          <h4>{b.h}</h4>
        ) : b.p ? (
          <p>{b.p}</p>
        ) : b.steps ? (
          <ol>{b.steps.map(named)}</ol>
        ) : b.points ? (
          <ul>{b.points.map(named)}</ul>
        ) : b.rows ? (
          <dl>
            {b.rows.map(([title, text, note]) => (
              <div>
                <dt>{title}</dt>
                <dd>
                  {text}
                  {note && <small>{note}</small>}
                </dd>
              </div>
            ))}
          </dl>
        ) : b.cases ? (
          <dl class="cases">
            {b.cases.map(([title, where, what, effect]) => (
              <div>
                <dt>{title}</dt>
                <dd>
                  <small>{where}</small>
                  {what}
                  <i>{effect}</i>
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <div class="pills">
            {b.gos.map(([page, section, label]) => (
              <B onClick={() => go(page, section || undefined)}>
                {label}
                <ChevronRight size={15} />
              </B>
            ))}
          </div>
        ),
      )}
      <div class="pills turn">
        {i > 0 && (
          <B onClick={() => turn(all[i - 1].id)}>
            <ChevronLeft size={15} />
            {all[i - 1].chip}
          </B>
        )}
        {i < all.length - 1 && (
          <B cls="solid" onClick={() => turn(all[i + 1].id)}>
            Next: {all[i + 1].title}
            <ChevronRight size={15} />
          </B>
        )}
      </div>
    </div>
  );
}
function SettingsView() {
  let {
      display,
      redesign,
      customize,
      s,
      date,
      edit,
      commit,
      tell,
      open,
      go,
      status,
      keepMoney,
      setKeep,
      years,
      thisYear,
      whole,
      over,
      viewing,
    } = use(),
    p = s.prefs,
    [backup, setBackup] = useS(null),
    change = (k, v) => edit((x) => (x.prefs[k] = v));
  return (
    <div class="prefs">
      <h4>ELIO · Everyday Life In Order</h4>
      <small>Design on this device</small>
      <Chips
        v={redesign}
        set={(v42) => customize({ v42 })}
        opts={[
          [false, "Original"],
          [true, "V4.2"],
        ]}
      />
      {redesign ? (
        <>
          <small>Appearance on this device</small>
          <Chips
            cls="appearance"
            v={display.palette ?? "obsidian"}
            set={(palette) => customize({ palette })}
            opts={[
              ["pearl", "Pearl Matrix"],
              ["obsidian", "Obsidian Glass"],
              ["system", "Follow system"],
            ]}
          />
        </>
      ) : (
        <small>Your account and records stay the same.</small>
      )}
      <Row
        cls="guiderow"
        icon={BookOpen}
        title="How to use ELIO"
        sub="A day, a week, a month and a year, step by step"
        click={() => open("How to use ELIO", GuideView)}
      />
      <h4>Account</h4>
      <Row
        cls="signedin"
        icon={UserRound}
        title="Signed in"
        sub={workspace.account || "Your ELIO account"}
        end={<Mark on />}
      />
      <Row
        title={status}
        sub="Tap to sync now"
        icon={RotateCcw}
        click={() => workspace.sync()}
      />
      {workspace.conflict && (
        <>
          <p>
            Another device saved changes before this one. Your edits are still
            on this device. Export a backup before loading the other version.
          </p>
          <Sure
            label="Load account version"
            ask="Replace this device’s pending edits with the version in your account?"
            yes="Replace"
            icon={RotateCcw}
            act={() =>
              workspace
                .useRemote()
                .catch(() => tell("Reconnect and try again."))
            }
          />
        </>
      )}

      {(!redesign || date !== realday()) && <h4>Display</h4>}
      {!redesign && (
        <>
          <small>Appearance</small>
          <Chips
            opts={["Light", "Dark", "Auto"]}
            v={p.theme}
            set={(v) => change("theme", v)}
          />
        </>
      )}
      {date !== realday() && (
        <>
          <small>Time on selected day</small>
          <Chips
            v={p.hour ?? 6}
            set={(v) => change("hour", v)}
            opts={[
              [6, "Morning"],
              [12, "Workday"],
              [19, "Evening"],
              [21, "Night"],
            ]}
          />
        </>
      )}

      <h4>Your plan</h4>
      {years.length > 0 ? (
        <Row
          title="Years"
          sub={
            thisYear +
            " is current · " +
            howMany(years.length, "finished year") +
            " to read"
          }
          end={String(YEAR)}
          click={() => open("Years", Years)}
        />
      ) : (
        <Row
          title="Planning year"
          sub="The year this plan, its budget and goals cover"
          end={String(YEAR)}
        />
      )}
      {!viewing && (
        <Row
          title={over ? "Start " + (thisYear + 1) : "Next year"}
          sub={
            over
              ? thisYear + " has ended · review it and carry on"
              : "What starting " + (thisYear + 1) + " will carry over"
          }
          click={() =>
            open(over ? "Start " + (thisYear + 1) : "Next year", Handover)
          }
        />
      )}
      <Row
        title="Habits & essentials"
        sub={
          plan.habits.filter((h) => !h.until && h.essential).length +
          " essentials · " +
          plan.habits.filter((h) => !h.until && !h.essential).length +
          " more"
        }
        click={() => open("Habits", HabitList)}
      />
      <Row
        title="Daily rhythm"
        sub={howMany(plan.rhythm.length, "block") + " in your day"}
        click={() => open("Daily rhythm", RhythmList)}
      />
      <Row
        title="Pillars"
        sub={plan.pillars.length + " on the focus map"}
        click={() => open("Pillars", PillarList)}
      />
      <Row
        title="Goals"
        sub={howMany(plan.goals.length, "goal") + " · opens Goals"}
        click={() => go("Goals", "Goals")}
      />

      <h4>Daily</h4>
      <small>Daily water goal</small>
      <Chips
        v={waterGoal(s)}
        set={(v) => change("waterGoal", v)}
        opts={[1500, 2000, 2500, 3000, 3500].map((v) => [v, litres(v)])}
      />
      <small>Hydration serving</small>
      <Chips
        v={p.step}
        set={(v) => change("step", v)}
        opts={[150, 200, 250, 350, 500].map((v) => [v, v + " ml"])}
      />
      <Row
        title="Automatic rest timer"
        sub="Starts after each logged set"
        click={() => change("rest", !p.rest)}
        end={<Mark on={p.rest} />}
      />

      <h4>Money</h4>
      <Row
        title="Keep amounts visible"
        sub={
          keepMoney
            ? "On this device, balances stay on show"
            : redesign
              ? "Off · amounts hide when the app goes into the background"
              : "Off · balances hide after a minute and when you leave"
        }
        icon={keepMoney ? Eye : EyeOff}
        click={() => setKeep(!keepMoney)}
        end={<Mark on={keepMoney} />}
      />
      <Row
        title="Expense categories"
        click={() => open("Categories", CategorySettings)}
      />
      <Row
        title="Expected income & savings"
        click={() => open("Forecast settings", Rules)}
      />
      <Row
        title="Starting balances"
        click={() => open("Starting balances", Opening)}
      />

      <h4>Backup</h4>
      <B
        cls="wide"
        onClick={() => {
          // A finished year stored on its own must be on this device, or
          // the file would not hold the whole account.
          if (awaited(whole).length) {
            workspace.sync();
            return tell(
              awaited(whole).join(" and ") +
                " is not on this device yet. Go online, then back up again.",
            );
          }
          savefile(
            "ELIO-" + date + ".json",
            JSON.stringify({
              format: "almanac-unified-1",
              owner: workspace.owner,
              bundle,
              // The whole account, also while a finished year is on screen.
              state: whole,
            }),
          );
        }}
      >
        <FileDown size={16} />
        Export private backup
      </B>
      <Row
        title="Automatic copies"
        sub="One a week, kept in your account"
        click={() => open("Automatic copies", Copies)}
      />
      <label>
        Restore your backup
        <input
          type="file"
          accept=".json"
          onChange={async (evt) => {
            try {
              let b = JSON.parse(await evt.target.files[0].text());
              if (
                b.format !== "almanac-unified-1" ||
                b.owner !== workspace.owner
              )
                throw Error("Choose your unified ELIO backup.");
              vetBackup(b.state);
              setBackup(b.state);
            } catch {
              setBackup(null);
              tell("Backup unreadable or incompatible.");
            }
          }}
        />
      </label>
      {backup && (
        <div class="sure" role="alertdialog">
          <b>
            Replace your current workspace on all synced devices with this
            backup?
          </b>
          <div class="pills">
            <B onClick={() => setBackup(null)}>Keep current</B>
            <B
              danger
              onClick={() =>
                commit((x) => {
                  for (const key of Object.keys(x)) delete x[key];
                  Object.assign(x, backup);
                })
              }
            >
              Replace
            </B>
          </div>
        </div>
      )}

      <About />
      <B
        cls="wide"
        onClick={() => workspace.signOut().catch((e) => tell(e.message))}
      >
        Sign out
      </B>
    </div>
  );
}
// Whether an account from a backup file or a kept copy can replace the one
// in use: complete, with every finished year in it, and its ledger sound.
function vetBackup(state) {
  if (
    state?.version !== 1 ||
    // Every finished year must be in the backup itself.
    awaited(state).length ||
    Object.keys(workspace.first).some(
      (k) =>
        !(k in state) &&
        ![
          "active",
          "timer",
          "openSaved",
          "openTithe",
          "fx",
          // Older backups record neither the year nor past ones.
          "year",
          "past",
          // Set by starting a new year.
          "opening",
          "setup",
          "daysOff",
          // A backup from before the plan was edited has none.
          "plan",
          // Written the first time something is counted toward a goal.
          "tally",
        ].includes(k),
    )
  )
    throw Error("Choose your unified ELIO backup.");
  // Checked as the year the backup is of, which may not be the one on
  // screen.
  const back = holdYear();
  try {
    enterYear(state);
    auditLedger(state);
    calc(state, START);
  } finally {
    back();
  }
}
// Copies of the account the server keeps: one a week, made on its own once
// everything is saved. Any of them can be put back.
const COPY_REASON = {
  weekly: "Weekly copy",
  manual: "Copy you made",
  "before-restore": "Before a restore",
};
function copyLine(c) {
  const n = c.summary || {},
    count = (v, one) => v + " " + one + (v === 1 ? "" : "s");
  return [
    COPY_REASON[c.reason] || "Copy",
    n.year,
    count(n.workouts || 0, "workout"),
    count(n.entries || 0, "money entry").replace("entrys", "entries"),
  ]
    .filter(Boolean)
    .join(" · ");
}
const copyTime = (at) =>
  new Date(at).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
function Copies() {
  const { commit, tell, viewing } = use(),
    [list, setList] = useS(undefined),
    [busy, setBusy] = useS(""),
    load = () =>
      workspace.copies
        .list()
        .then(setList)
        .catch(() => setList(false));
  useEffect(() => {
    load();
  }, []);
  const take = async () => {
    setBusy("take");
    try {
      await workspace.copies.take("manual");
      await load();
      tell("Copy saved");
    } catch (e) {
      tell(e.message || "The copy could not be saved.");
    }
    setBusy("");
  };
  const restore = async (c) => {
    setBusy(c.id);
    try {
      const state = await workspace.copies.read(c.id);
      vetBackup(state);
      // What is in use now is kept too, so a restore can itself be undone.
      await workspace.copies.take("before-restore");
      const done = await commit(
        (x) => {
          for (const key of Object.keys(x)) delete x[key];
          Object.assign(x, state);
        },
        "Restored the copy from " + copyTime(c.taken_at),
      );
      if (!done) setBusy("");
    } catch (e) {
      tell(
        navigator.onLine
          ? e.message || "That copy could not be restored."
          : "Go online to restore a copy.",
      );
      setBusy("");
    }
  };
  return (
    <div class="planlist copies">
      <p>
        ELIO keeps a copy of your whole account about once a week, on its own,
        after everything is saved. The newest eight are kept. Putting one back
        replaces what is on all your devices; what you have now is copied first,
        so you can return to it.
      </p>
      {list === undefined && <small class="hint">Loading…</small>}
      {list === false && (
        <small class="hint">
          The copies could not be loaded. Check your connection and open this
          again.
        </small>
      )}
      {list === null && (
        <small class="hint">
          Automatic copies are not switched on for this account yet. Until they
          are, use “Export private backup” in Preferences.
        </small>
      )}
      {list && !list.length && (
        <small class="hint">
          No copies yet. The first is taken on its own the next time everything
          is saved.
        </small>
      )}
      {list &&
        list.map((c) => (
          <div class="copy" key={c.id}>
            <Row title={copyTime(c.taken_at)} sub={copyLine(c)} />
            {!viewing && (
              <Sure
                icon={History}
                disabled={!!busy}
                label={busy === c.id ? "Restoring…" : "Restore this copy"}
                ask={
                  "Replace your account on all synced devices with the copy from " +
                  copyTime(c.taken_at) +
                  "?"
                }
                yes="Restore"
                act={() => restore(c)}
              />
            )}
          </div>
        ))}
      {list && !viewing && (
        <B cls="wide" disabled={!!busy} onClick={take}>
          <Plus size={16} />
          {busy === "take" ? "Saving a copy…" : "Make a copy now"}
        </B>
      )}
    </div>
  );
}
// Which copy of the app is running, and a way to fetch a newer one.
function About() {
  const { tell } = use(),
    apply = useUpdate(),
    [busy, B_] = useS(false);
  const built =
    BUILD &&
    new Date(BUILD.at).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  return (
    <>
      <h4>About</h4>
      <Row
        cls="about"
        title={"ELIO " + APP_VERSION}
        sub={
          (built
            ? "Built " + built + (BUILD.sha ? " · " + BUILD.sha : "")
            : "Development copy") + " · weeks start Monday, days at 04:00"
        }
      />
      <Row
        cls="about"
        title="Exercise demos"
        sub="From TalktoFit 3D Exercises by Mustafa Cihat Aykaş, with gym machines from gym3d by devteamdrew. Both under the MIT License."
      />
      {apply ? (
        <Big onClick={apply}>Update ready · Install now</Big>
      ) : (
        <B
          cls="wide"
          disabled={busy}
          onClick={() => {
            B_(true);
            checkForUpdate()
              .then((found) =>
                tell(
                  found
                    ? "New version found. It will be ready in a moment."
                    : "You have the latest version.",
                ),
              )
              .catch(() => tell("Couldn’t check. Are you online?"))
              .finally(() => B_(false));
          }}
        >
          {busy ? "Checking…" : "Check for update"}
        </B>
      )}
    </>
  );
}

function editionViews() {
  return {
    TodayTools: Today,
    MoneyTools: Money,
    Opening,
    Wishlist,
    AccountForm,
    Accounts,
    Activity,
    Atlas,
    BodyCard,
    Budget,
    CategorySettings,
    ChooseDay,
    Cycles,
    Discard,
    Entry,
    Exercise,
    Expense,
    Focus,
    Giving,
    GoalDetail,
    GoalForm,
    GoalPick,
    HabitHistory,
    HabitList,
    HabitTrend,
    Holidays,
    Hydration,
    Income,
    Life,
    MainLifts,
    MapYear,
    Moment,
    MonthlyPlanner,
    Move,
    MuscleMap,
    NewExercise,
    NewTrip,
    PickToday,
    PillarList,
    PlanEdit,
    Projection,
    Quick,
    Reconcile,
    RemoveDestination,
    Reopen,
    RhythmList,
    Rules,
    SettingsView,
    Shortcuts,
    Task,
    Tasks,
    TrainTrend,
    Trip,
    TripBookings,
    TripPacking,
    TripPlan,
    WeekSettings,
    StudyDay,
    Reflection,
    Highlights,
    WorkoutDetail,
    YearCalendar,
    actions,
    begin,
    entryNames,
    goalOf,
    goalStatus,
    historySummary,
    mins,
    moveNames,
    muscleName,
    perform,
    pinOf,
    routine,
    shortcuts,
    tripSpot,
    visitedCount,
    waterGoal,
  };
}

function Discard() {
  const { commit } = use();
  return (
    <Sure
      label="Discard workout"
      ask="Delete this unfinished workout and its sets?"
      yes="Discard"
      act={() => commit((x) => delete x.active, "Workout discarded")}
    />
  );
}
function Moment({ entry }) {
  const { date, commit } = use();
  const [text, T] = useS(entry?.text || "");
  return (
    <>
      <Form
        label="Save moment"
        disabled={!text.trim()}
        submit={() =>
          commit((x) => {
            if (entry)
              x.notes.find((n) => n.id === entry.id).text = text.trim();
            else
              (x.notes ??= []).push({
                id: id(),
                date,
                type: "moment",
                text: text.trim(),
              });
          })
        }
      >
        <Field
          label={stamp(entry?.date || date)}
          v={text}
          set={T}
          required
          maxLength={600}
        />
      </Form>
      {entry && (
        <Sure
          label="Remove moment"
          ask="Remove this moment?"
          act={() =>
            commit((x) => (x.notes = x.notes.filter((n) => n.id !== entry.id)))
          }
        />
      )}
    </>
  );
}
function Hydration() {
  const { s, val, edit, date, waterHistory, redesign } = use(),
    v = val("water"),
    step = s.prefs.step;
  if (redesign) {
    return (
      <WaterLog
        key={date}
        total={v}
        goal={waterGoal(s)}
        date={date}
        step={step}
        history={waterHistory}
        edit={edit}
      />
    );
  }
  const change = (delta) =>
    edit((x) => {
      (x.checks[date] ??= {}).water = Math.max(
        0,
        value(x, date, "water") + delta,
      );
    });
  return (
    <>
      <h2>
        {v} / {waterGoal(s)} ml
      </h2>
      <Meter v={v} t={waterGoal(s)} />
      <div class="pills">
        <B disabled={!v} onClick={() => change(-step)}>
          − {step} ml
        </B>
        <B onClick={() => change(step)}>+ {step} ml</B>
      </div>
    </>
  );
}
function WeekSettings({ weekOf }) {
  const { s, edit, date, open } = use(),
    busy = s.exceptions[date];
  const start = monday(weekOf || date);
  const mode = modeAt(s, start);
  return (
    <>
      <p>
        {stamp(start)} – {stamp(shift(start, 6))} · Choose a schedule for this
        week. Your usual routine and logged time stay saved.
      </p>
      {["", ...presets].map((name) => {
        const { time } = weeklyPlan(s, plan, start, name);
        return (
          <Row
            key={name}
            title={
              (name || "My routine") +
              " · " +
              sum(time, (h) => h.target) +
              " min"
            }
            sub={
              name
                ? time
                    .filter((h) => h.target)
                    .map((h) => h.title + " " + h.target + "m")
                    .join(" · ") || "No study blocks"
                : "Use saved targets and times"
            }
            lead={
              <Glyph
                name={
                  name === "Exam"
                    ? "award"
                    : name === "Busy"
                      ? "leaf"
                      : "calendar"
                }
                size={19}
              />
            }
            end={<Mark on={name === mode} />}
            click={() =>
              edit((x) => {
                if (name) (x.prefs.weekPlans ??= {})[start] = name;
                else if (x.prefs.weekPlans) delete x.prefs.weekPlans[start];
              })
            }
          />
        );
      })}
      <h4>Daily settings</h4>
      <Row
        title="Busy day"
        sub={stamp(date) + " · Show only the essentials"}
        end={<Mark on={busy} />}
        click={() => edit((x) => (x.exceptions[date] = !busy))}
      />
      <Row
        title="Daily rhythm"
        click={() => open("Daily rhythm", RhythmList)}
      />
      <Row title="Habits" click={() => open("Habits", HabitList)} />
    </>
  );
}
function HabitHistory({ h, start }) {
  const { s, open, toggle } = use();
  return (
    <>
      {Array.from({ length: 28 }, (_, i) => shift(start, 6 - i))
        .filter((d) => inRange(d) && applies(h, d))
        .map((d) => (
          <Row
            title={stamp(d, longDay)}
            end={<Mark on={!!value(s, d, h.id)} />}
            click={() =>
              minutes(h) ? open("Choose day", ChooseDay) : toggle(h.id, d)
            }
          />
        ))}
    </>
  );
}

// Separate weekly answers from free-form moments while retaining the existing
// notes collection and the same year, backup and sync lifecycle.
function Reflection({ start, question, index }) {
  const { s, commit, date } = use();
  const matches = (n) =>
    n?.type === "reflection" && n.week === start && n.prompt === index;
  const old = s.notes?.find(matches);
  const [answer, set] = useS(old?.text || "");
  return (
    <Form
      label="Save reflection"
      disabled={!answer.trim()}
      submit={() =>
        commit((x) => {
          const existing = x.notes?.find(matches);
          if (existing) existing.text = answer.trim();
          else
            (x.notes ??= []).push({
              id: id(),
              type: "reflection",
              week: start,
              date,
              prompt: index,
              text: answer.trim(),
            });
        })
      }
    >
      <label>
        {question}
        <textarea
          value={answer}
          required
          maxLength={600}
          onInput={(e) => set(e.target.value)}
        />
      </label>
      {old && (
        <Sure
          label="Remove answer"
          ask="Remove this answer?"
          act={() =>
            commit((x) => {
              x.notes = x.notes.filter((n) => !matches(n));
            })
          }
        />
      )}
    </Form>
  );
}
function Highlights() {
  const { s, edit } = use();
  const has = (x, k) => x.focus.some((v) => String(v) === String(k));
  return (
    <>
      <p>Choose up to three goals for your current focus.</p>
      {plan.goals.map((g) => (
        <Row
          key={g.key}
          title={g.title}
          lead={<GoalEmblem kind={goalIcon(g)} />}
          end={<Mark on={has(s, g.key)} />}
          click={() =>
            edit((x) => {
              if (has(x, g.key))
                x.focus = x.focus.filter((k) => String(k) !== String(g.key));
              else if (x.focus.length < 3) x.focus.push(g.key);
              else throw Error("Remove one of your three highlights first.");
            })
          }
        />
      ))}
    </>
  );
}

function StudyDay({ day, logged = false }) {
  const { s, jump, go } = use();
  const { time, rows, totals } = weeklyPlan(s, plan, day);
  const index = (dayname(day) + 6) % 7;
  const sessions = time
    .map((h, i) => ({
      ...h,
      minutes: logged ? value(s, day, h.id) : Math.round(totals[index][i]),
      start: rows[index].find((r) => r.k === h.id)?.time,
    }))
    .filter((h) => h.minutes > 0);
  return (
    <>
      <h4>{logged ? "Logged time" : "Planned time"}</h4>
      {sessions.map((h) => (
        <Row
          key={h.id}
          title={h.title}
          lead={<Glyph name="clock" size={19} />}
          sub={logged ? undefined : h.start}
          end={h.minutes + " min"}
        />
      ))}
      {!sessions.length && (
        <p>
          {logged
            ? "No time logged for this day."
            : "No study or project time planned."}
        </p>
      )}
      <Big
        onClick={() => {
          jump(day);
          go("Today");
        }}
      >
        View day
      </Big>
    </>
  );
}
