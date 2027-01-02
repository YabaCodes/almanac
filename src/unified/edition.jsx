import faithScene from "./scenes/Faith.jpg";
import financeScene from "./scenes/Finance.jpg";
import travelScene from "./scenes/Travel.jpg";
import healthScene from "./scenes/Health.jpg";
import careerScene from "./scenes/Career.jpg";
import familyScene from "./scenes/Family.jpg";
import { DestinationMap } from "./DestinationMap.jsx";
import { createContext } from "preact";
import { useState, useEffect, useContext, useRef } from "preact/hooks";
import {
  calc,
  monday,
  shift,
  dayname,
  stamp,
  month,
  realday,
  fy,
  inRange,
  START,
  END,
  LEAD,
  YEAR,
  value,
  weekSum,
  trained,
  trainingSession,
  sessionForPlan,
  trainingWeek,
  missedWorkouts,
  setsOf,
  liftedKg,
  muscleVolume,
  openDay,
  goalLog,
  reachedOn,
  groupSummary,
  sum,
  expBudget,
  lineToday,
  tripFor,
} from "./domain.js";
import {
  minutes,
  applies,
  living,
  habitsIn,
  essentialsOn,
  goalIcon,
  placesTarget,
} from "./plan.js";
import { groups, groupItems, parent } from "./groups.js";
import { holiday, holidaysIn } from "./holidays.js";
import { weeklyPlan, modeAt } from "./week.js";
import { allocation, budgetStatus } from "./planner.js";
import { QuickButton } from "./presentation.jsx";
import { Anatomy, CardioFigure } from "./Anatomy.jsx";
import { Glyph as I, symbol } from "./Glyph.jsx";
import "./edition.css";
import { Matrix, GridInk } from "./Matrix.jsx";

const model = createContext(null);
const use = () => useContext(model);
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const palette = [
  "var(--tag1,#91e8fa)",
  "var(--tag2,#adf3c7)",
  "var(--tag3,#ffcc8b)",
];
const week = (d) => Array.from({ length: 7 }, (_, i) => shift(monday(d), i));
const full = (d) =>
  stamp(d, { weekday: "short", month: "short", day: "numeric" });
function dates(a, b = shift(a, 6)) {
  return stamp(a) + "–" + (month(a) === month(b) ? +b.slice(-2) : stamp(b));
}
const duration = (n) =>
  [n >= 60 ? Math.floor(n / 60) + "h" : "", n % 60 ? (n % 60) + "m" : ""]
    .filter(Boolean)
    .join(" ") || "0 min";
const number = (n) =>
  Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
const spot = (i) => ({
  "--x": 1 + (i % 3) * 49 + "%",
  "--y": 1 + Math.floor(i / 3) * 49 + "%",
});
const Wide = ({ children, cls = "" }) => (
  <section class={"v-card v-wide " + cls}>{children}</section>
);
const Line = ({ children }) => <div class="v-line">{children}</div>;
const Mark = ({ on }) => (
  <span class={"v-check" + (on ? " v-yes" : "")}>
    {on ? <I name="tick" size={16} /> : null}
  </span>
);
const Round = ({ icon, title, click }) => (
  <button class="v-round" aria-label={title} onClick={click}>
    <I name={icon} size={19} />
  </button>
);
function Row({ title, sub, icon, end, click, lead }) {
  const Tag = click ? "button" : "div";
  return (
    <Tag class="v-row" onClick={click}>
      {lead || (icon && <I name={icon} size={20} />)}
      <span class="v-fill">
        {title}
        {sub && <small>{sub}</small>}
      </span>
      {end ?? (click && <I name="next" size={15} />)}
    </Tag>
  );
}
const Big = ({ value, unit }) => (
  <div class="v-big">
    {value}
    <small>{unit}</small>
  </div>
);
const Label = ({ title, icon }) => (
  <div class="v-label">
    <I name={icon} size={18} />
    {title}
    <I name="arrow" size={16} />
  </div>
);
const bar = (v, t) => (
  <div class="v-prog">
    <b
      style={{ width: Math.max(0, Math.min(100, (v * 100) / (t || 1))) + "%" }}
    />
  </div>
);

const pillarScenes = [
  faithScene,
  financeScene,
  healthScene,
  careerScene,
  familyScene,
  travelScene,
];
function Backdrop() {
  const { tab, sub, tile } = use();
  const train = tab === "Train",
    life = tab === "Life";
  const index = train
    ? 2
    : tab === "Money"
      ? 1
      : tab === "Goals"
        ? 3
        : sub === "Reviews"
          ? 4
          : sub === "Calendar"
            ? 4
            : tile;
  const theme =
    tab === "Today"
      ? "v-dawn"
      : train
        ? "v-workscene"
        : sub === "Reviews"
          ? "v-recapScene"
          : life && sub !== "Calendar"
            ? "v-pillarScene"
            : "v-soft";
  const visible = sub !== "Atlas" && (!train || sub === "Workout");
  const current = { theme, index, visible };
  const [prior, save] = useState(current);
  useEffect(() => {
    const timer = setTimeout(() => save(current), 470);
    return () => clearTimeout(timer);
  }, [theme, index, visible]);
  const changed =
    prior.theme !== theme || prior.index !== index || prior.visible !== visible;
  return (
    <div class="v-haze" aria-hidden="true">
      {(changed ? [prior, current] : [current]).map(
        (layer) =>
          layer.visible && (
            <div
              key={layer.theme + layer.index}
              class={
                "v-photo " + layer.theme + (layer === prior ? " v-away" : "")
              }
              style={
                layer.theme === "v-pillarScene"
                  ? {
                      backgroundImage: "url(" + pillarScenes[layer.index] + ")",
                    }
                  : spot(layer.index)
              }
            >
              {layer.theme !== "v-dawn" && layer.theme !== "v-pillarScene" && (
                <>
                  <div class="v-land" />
                  <div class="v-wash" />
                  <div class="v-veil" />
                </>
              )}
            </div>
          ),
      )}
    </div>
  );
}

export function Workspace({ env, views, bundle, plan, children }) {
  const { s, date, sub, tab, open, viewing, status } = env;
  const [pillar, setPillar] = useState(0),
    [selected, select] = useState();
  const current =
    s.trips.find((t) => t.id === selected) ||
    tripFor(s, date) ||
    s.trips.find((t) => !t.visited && t.start >= date) ||
    s.trips.find((t) => !t.visited) ||
    s.trips[0];
  const trip = {
    current,
    select,
  };
  const chosen = plan.pillars[pillar] || plan.pillars[0];
  const tile = Math.max(
    0,
    ["faith", "wealth", "health", "career", "family", "travel"].indexOf(
      chosen?.art,
    ),
  );
  const previousTrips = useRef(s.trips.map((v) => v.id));
  useEffect(() => {
    if (sub === "Atlas") {
      const added = s.trips.find((t) => !previousTrips.current.includes(t.id));
      if (added) {
        select(added.id);
        window.scrollTo(0, 0);
      }
    }
    previousTrips.current = s.trips.map((v) => v.id);
  }, [s.trips, sub]);
  const head = useRef();
  useEffect(() => {
    let previous = -1;
    const scroll = () => {
      const frost = Math.min(1, Math.max(0, window.scrollY / 24));
      if (frost === previous) return;
      head.current?.style.setProperty("--head-frost", String(frost));
      previous = frost;
    };
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    return () => window.removeEventListener("scroll", scroll);
  }, []);
  const planner = () =>
    open(stamp(date, { month: "long" }) + " plan", views.MonthlyPlanner);
  function primary() {
    if (tab === "Train") {
      if (sub === "Library") return open("New exercise", views.NewExercise);
      const program = openDay(s, date);
      if (s.active || program) return views.begin(env, program, date);
      return open("Quick add", views.Quick);
    }
    if (tab === "Money")
      return s.closed[month(date)]
        ? open("Reopen month", views.Reopen)
        : open("Add expense", views.Expense);
    if (tab === "Goals" || sub === "Reviews")
      return open("Goal progress", views.GoalPick);
    if (sub === "Atlas") return open("New trip", views.NewTrip);
    if (tab === "Life") return open("Moment", views.Moment);
    return open("Add expense", views.Expense);
  }
  return (
    <model.Provider
      value={{
        ...env,
        views,
        plan,
        bundle,
        chosen,
        tile,
        setPillar,
        trip,
        planner,
      }}
    >
      <div class="edition">
        <svg width="0" height="0" style={{ position: "absolute" }}>
          <defs>
            <linearGradient id="almanac-chrome" x1="0" y1="0" x2="0.3" y2="1">
              <stop stop-color="#fbffff" />
              <stop offset="1" stop-color="#acc5d8" />
            </linearGradient>
          </defs>
        </svg>
        <Backdrop />
      </div>
      <div class="edition v-header">
        <header ref={head} class="v-head">
          <button
            class="v-glyph"
            aria-label={"Sync status · " + status}
            onClick={() => open("Preferences", views.SettingsView)}
          >
            <img
              class="elio-dawn"
              src="/almanac/icons/elio-180.png"
              alt="ELIO"
              width="44"
              height="44"
            />
          </button>
          <button
            class="v-heading"
            aria-label="Choose day"
            onClick={() => open("Choose day", views.ChooseDay)}
          >
            <div>{tab}</div>
            <small>
              {full(date)} <I name="down" size={13} />
            </small>
          </button>
          {tab === "Money" && (
            <Round
              icon={env.showMoney ? "eye" : "hide"}
              title={env.showMoney ? "Hide balances" : "Show balances"}
              click={env.reveal}
            />
          )}
          {!viewing &&
            (sub === "Budgets" ? (
              s.closed[month(date)] ? null : (
                <Round title="Edit budget" icon="tune" click={planner} />
              )
            ) : (
              <QuickButton
                direct={primary}
                more={() => open("Quick add", views.Quick)}
              >
                <I name="plus" size={23} />
              </QuickButton>
            ))}
          <button
            class="v-round v-account"
            data-status={status}
            aria-label="Preferences"
            onClick={() => open("Preferences", views.SettingsView)}
          >
            {bundle.initials ||
              bundle.name
                .split(" ")
                .map((w) => w[0])
                .slice(0, 2)
                .join("")}
          </button>
        </header>
      </div>
      {children}
    </model.Provider>
  );
}
export function EditionPage() {
  const { tab, sub } = use();
  const Page =
    tab === "Today"
      ? Morning
      : tab === "Money"
        ? Finance
        : tab === "Goals"
          ? Goals
          : tab === "Train"
            ? Train
            : sub === "Atlas"
              ? Journey
              : sub === "Year"
                ? Year
                : sub === "Calendar"
                  ? Calendar
                  : Review;
  return <Page />;
}

function WeekButton({ weekOf }) {
  const { s, open, date, views } = use();
  return (
    <button
      class="v-chip v-weekBtn"
      onClick={() => open("Plan your week", views.WeekSettings, { weekOf })}
    >
      <I name="calendar" size={16} />
      {(modeAt(s, weekOf || date) || "Regular") + " week"}
      <I name="down" size={13} />
    </button>
  );
}
function Morning() {
  const env = use(),
    {
      s,
      views,
      bundle,
      date,
      plan,
      open,
      go,
      display,
      edit,
      toggle,
      clock,
      viewing,
    } = env;
  const busy = s.exceptions[date],
    off = holiday(date, s.daysOff),
    weekday = dayname(date);
  const picked = display.today?.date === date;
  const g = picked
    ? views.goalOf(display.today.key)
    : busy
      ? null
      : s.focus.map(views.goalOf).find(Boolean);
  const title = g?.title || (busy ? "Just the essentials" : "Daily essentials");
  const hour = new Date(clock).getHours(),
    part =
      hour < 4 || hour >= 18 ? "Evening" : hour < 12 ? "Morning" : "Afternoon";
  const ess = essentialsOn(plan, date),
    rows = weeklyPlan(s, plan, date).rows[(weekday + 6) % 7].filter(
      (r) => !busy || ess.includes(r.k),
    );
  for (const k of ess)
    if (!rows.some((r) => r.k === k))
      rows.push({ k, title: plan.habits.find((h) => h.id === k)?.title });
  const p = openDay(s, date),
    logged = s.sessions.find((w) => trainingSession(w, date)),
    moved = !logged && sessionForPlan(s, date)?.plannedDate,
    work = rows.find((r) => r.k === "work");
  if (logged && !work) rows.push({ k: "work", title: logged.title });
  const next =
    (p && !busy && !logged && !moved && work) ||
    rows.find((r) => r.k && !(r.k === "work" && moved) && !value(s, date, r.k));
  const water = value(s, date, "water"),
    goal = views.waterGoal(s);
  const food = lineToday(s, fy(date), "food");
  const show = (k) =>
    k === "work" && (logged || moved) ? toggle(k) : views.perform(env, k);
  const done = ess.filter((k) => value(s, date, k)).length;
  const names = {
    Expense: "expense",
    Water: "water",
    Study: "study",
    German: "speak",
    Books: "book",
    Plan: "calendar",
    Task: "calendar",
    Income: "income",
    Transfer: "transfer",
    Calendar: "calendar",
    Habits: "tick",
    Workout: "Train",
    Note: "note",
  };
  return (
    <>
      <div class="edition">
        <div class="v-scene v-horizon">
          <Line>
            <h1>
              {date === realday()
                ? part + ", " + bundle.name.split(" ")[0] + "."
                : full(date)}
            </h1>
            <WeekButton />
          </Line>
          <button
            class="v-intention"
            aria-label="Change today’s focus"
            onClick={() => open("Today’s focus", views.PickToday)}
          >
            <span class="v-focusMark">
              <I name="Goals" size={17} /> Today’s focus{" "}
              <I name="note" size={15} />
            </span>
            <strong
              style={{
                fontSize:
                  (title.length > 32 ? 10 : title.length > 24 ? 11.6 : 13.6) +
                  "cqw",
              }}
            >
              {title}
            </strong>
          </button>
          <button
            class="v-pill v-resultPill"
            onClick={() =>
              g
                ? g.kind === "training"
                  ? go("Train")
                  : g.kind === "countries"
                    ? go("Life", "Atlas")
                    : g.kind === "reading"
                      ? views.perform(env, "read")
                      : open(g.title, views.GoalDetail, {
                          k: g.key,
                          add:
                            ["count", "progress"].includes(g.kind) && !viewing,
                        })
                : document
                    .querySelector(".v-rhythm")
                    ?.scrollIntoView({ block: "start" })
            }
          >
            <I name={g ? "plus" : "calendar"} size={16} />
            {g
              ? g.kind === "count"
                ? "Log " + (g.unit || "one")
                : g.kind === "training"
                  ? "View training"
                  : g.kind === "reading"
                    ? "Log reading"
                    : "Log progress"
              : done + " / " + ess.length + " essentials"}
          </button>
        </div>
        {!viewing && (
          <div class="v-shortcuts">
            {views.shortcuts(display).map((name) => (
              <button
                key={name}
                class="v-shortcut"
                onClick={() => views.actions[name][1](env)}
              >
                <I name={names[name]} size={17} />
                {name}
              </button>
            ))}
            <button
              class="v-shortcut v-edit"
              aria-label="Customize shortcuts"
              onClick={() => open("Today’s shortcuts", views.Shortcuts)}
            >
              <I name="tune" size={18} />
            </button>
          </div>
        )}
        <div class="v-grid">
          {next && (
            <Wide>
              <div class="v-line v-up">
                <div class="v-fill">
                  <small>
                    Up next{" "}
                    {next.time && (
                      <Matrix text={next.time}>{" · " + next.time}</Matrix>
                    )}
                  </small>
                  <h2>{next === work && p && !busy ? p.name : next.title}</h2>
                </div>
                <button class="v-action v-tight" onClick={() => show(next.k)}>
                  {next === work && p && !busy ? (
                    <>
                      <I name="play" size={17} />
                      {s.active ? "Resume" : "Start workout"}
                    </>
                  ) : (
                    <>
                      <I name="tick" size={16} />
                      {next.k === "read"
                        ? "Reading"
                        : views.mins(next.k)
                          ? "Log time"
                          : "Mark done"}
                    </>
                  )}
                </button>
              </div>
            </Wide>
          )}
          <Wide cls="v-rhythm dayplan">
            <Line>
              <h2>Daily rhythm</h2>
              {env.pearl && (
                <span class="p-count" aria-label="Completed activities">
                  <Matrix
                    text={String(
                      rows.filter((r) => r.k && value(s, date, r.k)).length,
                    ).padStart(2, "0")}
                  />
                  <span>/ {rows.filter((r) => r.k).length}</span>
                </span>
              )}
              <Round
                icon="tune"
                title="Edit your daily rhythm"
                click={() => open("Daily rhythm", views.RhythmList)}
              />
            </Line>
            <div class="v-dayControl">
              <I
                name={off ? "lantern" : weekday % 6 ? "Career" : "Today"}
                size={16}
              />
              {off || (!weekday || weekday === 6 ? "Weekend" : "Workday")}
              <button
                class={"v-chip" + (busy ? " v-on" : "")}
                onClick={() => edit((x) => (x.exceptions[date] = !busy))}
              >
                <I name={busy ? "reset" : "leaf"} size={15} />
                {busy ? "Restore day" : "Busy day"}
              </button>
            </div>
            {rows.map(({ k, time, title, detail, minutes: planned }, i) => {
              const on = k && !!value(s, date, k),
                linked = k === "work" && logged;
              const label =
                k === "work"
                  ? logged?.title || (p && !busy ? p.name : title)
                  : title;
              const extra =
                k === "work"
                  ? logged
                    ? "Logged in Train"
                    : moved
                      ? "Rescheduled · View workout"
                      : p && !busy
                        ? "Start workout"
                        : "Active recovery"
                  : views.mins(k)
                    ? planned
                      ? planned + " min"
                      : "Log minutes"
                    : detail;
              const Tag = k ? "button" : "div";
              return (
                <div class="v-task41" key={i}>
                  <Tag class="v-taskTitle41" onClick={() => k && show(k)}>
                    <I name={k ? symbol(k) : "Career"} size={19} />
                    <span>
                      {label}
                      <small>{[time, extra].filter(Boolean).join(" · ")}</small>
                    </span>
                  </Tag>
                  {k && (
                    <button
                      class="v-tap41 v-current41"
                      aria-label={
                        linked
                          ? "View logged workout"
                          : label + " · " + full(date)
                      }
                      aria-pressed={on}
                      onClick={() => (views.mins(k) ? show(k) : toggle(k))}
                    >
                      {views.mins(k) ? (
                        <I name="plus" size={16} />
                      ) : (
                        <Mark on={on} />
                      )}
                    </button>
                  )}
                </div>
              );
            })}
            <Row
              icon="chart"
              title="Weekly habits"
              sub={dates(monday(date))}
              click={() => go("Goals", "Habits")}
            />
          </Wide>
          <button
            class="v-card"
            onClick={() => open("Hydration", views.Hydration)}
          >
            <Label title="Hydration" icon="water" />
            <Big
              value={number(water / 1000)}
              unit={"/ " + goal / 1000 + " L"}
            />
            <div class="v-plot">
              <div
                class="v-dots"
                style={{ gridTemplateColumns: "repeat(10,1fr)" }}
              >
                {Array.from({ length: 40 }, (_, i) => (
                  <i class={i < (water * 40) / goal ? "v-f" : ""} />
                ))}
              </div>
              <small>{water} ml so far</small>
            </div>
          </button>
          <button class="v-card v-compact" onClick={() => go("Money")}>
            <Label title={food ? "Food" : "Budget"} icon="food" />
            <Big
              value={number(
                food
                  ? Math.min(food.left, food.monthLeft)
                  : calc(s, fy(date)).daily,
              )}
              unit="NT$"
            />
            <small>Left today</small>
            {food && (
              <div class="v-plot">
                {bar(food.share, 100)}
                <small>{number(food.monthLeft)} left this month</small>
              </div>
            )}
          </button>
          <Wide>
            <Line>
              <h2>Moments</h2>
              <Round
                icon="plus"
                title="Add moment"
                click={() => open("Moment", views.Moment)}
              />
            </Line>
            {!(s.notes || []).some(
              (n) => n?.date === date && n.type === "moment",
            ) && <p class="v-description">No moments saved for this day.</p>}
            {(s.notes || [])
              .filter((n) => n?.date === date && n.type === "moment")
              .map((n) => (
                <Row
                  title={n.text}
                  click={() => open("Moment", views.Moment, { entry: n })}
                />
              ))}
            <Row
              icon="journal"
              title="Weekly review"
              sub={dates(monday(date))}
              click={() => go("Life", "Reviews")}
            />
          </Wide>
        </div>
      </div>
      <views.TodayTools />
    </>
  );
}

function CatchUp({ options }) {
  const env = use();
  const [index, select] = useState(0);
  const at = Math.min(index, options.length - 1);
  const { date, day } = options[at];
  return (
    <Wide cls="v-catchup">
      <Line>
        <small>Missed workout · {full(date)}</small>
        {options.length > 1 && (
          <div class="v-recent">
            <Round
              icon="prev42"
              title="Previous missed workout"
              click={() => select((at + 1) % options.length)}
            />
            <Round
              icon="next"
              title="Next missed workout"
              click={() => select((at + options.length - 1) % options.length)}
            />
          </div>
        )}
      </Line>
      <h2>{day.name}</h2>
      <small>
        {day.items.length} exercises · {sum(day.items, (i) => i.sets)} sets
      </small>
      <div class="v-makeUp">
        <button
          class="v-action"
          onClick={() => env.views.begin(env, day, realday(), date)}
        >
          <I name="play" size={16} /> Start today
        </button>
        <button
          class="v-action v-alt"
          onClick={() => env.views.begin(env, day, date, date)}
        >
          Log for {stamp(date)}
        </button>
      </div>
    </Wide>
  );
}

function Train() {
  const env = use(),
    { date, s, sub, views, open, bundle, plan, edit } = env;
  const [d, D] = useState(s.active?.date || date),
    [q, search] = useState(null);
  useEffect(() => D(date), [date]);
  useEffect(() => {
    if (s.active) D(s.active.date);
  }, [s.active?.date]);
  const weekDays = week(sub === "Workout" ? d : date),
    p = openDay(s, d);
  const hist = s.sessions.slice().sort((a, b) => b.date.localeCompare(a.date));
  const slot = sessionForPlan(s, d);
  const finished = slot || hist.find((w) => trainingSession(w, d));
  const success = (w) => open(w.title, views.WorkoutDetail, { item: w });
  const exercise = (e) => open(e.name, views.Exercise, { item: e });
  const history = (
    <Wide>
      <h2>Workout history</h2>
      {!hist.length && <p class="v-description">No sessions yet.</p>}
      {hist.map((w) => (
        <Row
          key={w.id}
          title={w.title}
          icon="Train"
          sub={
            stamp(w.date) +
            (w.plannedDate ? " · From " + stamp(w.plannedDate) : "") +
            " · " +
            views.historySummary(w)
          }
          click={() => success(w)}
        />
      ))}
    </Wide>
  );
  if (sub === "Library")
    return (
      <div class="edition">
        <div class="v-grid">
          <Wide>
            <Line>
              <h2>Exercise library</h2>
              <button
                class="v-text4"
                onClick={() => search(q == null ? "" : null)}
              >
                {q == null ? "Search" : "Done"}
              </button>
            </Line>
            {q !== null && (
              <input
                type="search"
                aria-label="Find by exercise, muscle or equipment"
                value={q}
                onInput={(e) => search(e.target.value)}
              />
            )}
            {s.ex
              .filter((e) =>
                [
                  e.name,
                  e.primaryMuscle,
                  views.muscleName(e.primaryMuscle),
                  e.equipment,
                ]
                  .join(" ")
                  .toLowerCase()
                  .includes((q || "").toLowerCase()),
              )
              .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite))
              .map((e) => (
                <Row
                  key={e.id}
                  title={e.name}
                  sub={views.muscleName(e.primaryMuscle)}
                  icon={e.favorite ? "wish" : "Train"}
                  click={() => exercise(e)}
                />
              ))}
            <button
              class="v-action v-alt"
              onClick={() => open("New exercise", views.NewExercise)}
            >
              Add exercise
            </button>
          </Wide>
        </div>
      </div>
    );
  if (sub === "Progress") {
    const from = weekDays[0],
      to = weekDays[6];
    const vol = muscleVolume(
      s.sessions,
      bundle.muscles,
      from,
      to,
      s.prefs.secondary,
    );
    const { sessions, strengthDays, activeDays, target } = trainingWeek(
      s,
      date,
      plan.habits.find((h) => h.id === "work")?.target,
    );
    const sets = sessions.flatMap(setsOf);
    const loads = weekDays.map((day) =>
      liftedKg(sessions.filter((w) => w.date === day).flatMap(setsOf)),
    );
    const chart = (arr, color) => (
      <div class="v-bars">
        {arr.map((v, i) => (
          <div>
            <i
              style={{
                height: Math.max(2, (v / Math.max(...arr, 1)) * 49) + "px",
                background: v ? color : "#bdd7e650",
              }}
            />
            {"MTWTFSS"[i]}
          </div>
        ))}
      </div>
    );
    const inspect = () => open("Muscle map", views.MuscleMap);
    return (
      <>
        <div class="edition">
          <Anatomy
            volume={vol}
            days={strengthDays}
            target={target}
            period={dates(from)}
            inspect={inspect}
            details={(title, ids, count) => {
              const daily = weekDays.map((day) =>
                sum(
                  muscleVolume(
                    sessions,
                    bundle.muscles,
                    day,
                    day,
                    s.prefs.secondary,
                  ).filter((m) => ids.includes(m.id)),
                  (m) => m.count,
                ),
              );
              const last = daily.findLastIndex(Boolean);
              return (
                <div class="v-grid">
                  <Wide>
                    <button class="v-full" onClick={inspect}>
                      <Label
                        title={
                          title +
                          " · " +
                          count +
                          (count === 1 ? " set" : " sets")
                        }
                        icon="pulse"
                      />
                      <div class="v-mini">
                        <span>
                          {last < 0
                            ? "No sets this week"
                            : "Last trained " + stamp(weekDays[last])}
                        </span>
                      </div>
                      <div class="v-bars">
                        {daily.map((v, i) => (
                          <div>
                            <i
                              style={{
                                height:
                                  Math.max(
                                    2,
                                    (v / Math.max(...daily, 1)) * 49,
                                  ) + "px",
                                background: v ? palette[i % 2] : "#bdd7e650",
                              }}
                            />
                            {"MTWTFSS"[i]}
                          </div>
                        ))}
                      </div>
                    </button>
                    {s.ex
                      .filter((e) => ids.includes(e.primaryMuscle))
                      .slice(0, 2)
                      .map((e) => (
                        <Row title={e.name} click={() => exercise(e)} />
                      ))}
                  </Wide>
                  <button
                    class="v-card v-compact"
                    onClick={() => open("Training", views.TrainTrend)}
                  >
                    <Label title="Strength" icon="Train" />
                    <Big
                      value={sessions.length}
                      unit={sessions.length === 1 ? "session" : "sessions"}
                    />
                    <small>
                      {activeDays} active {activeDays === 1 ? "day" : "days"}
                    </small>
                    {chart(
                      weekDays.map((day) => Number(trained(s, day))),
                      palette[0],
                    )}
                  </button>
                  <button
                    class="v-card v-compact"
                    onClick={() => open("Main lifts", views.MainLifts)}
                  >
                    <Label title="Load" icon="chart" />
                    <Big value={number(Math.round(liftedKg(sets)))} unit="kg" />
                    {chart(loads, palette[1])}
                  </button>
                </div>
              );
            }}
          />
          <div class="v-grid v-progressHistory">
            {history}
            <Wide>
              <Row
                title="Body measurements"
                icon="Health"
                click={() => open("Body measurements", views.BodyCard)}
              />
              <Row
                title="Main lifts"
                icon="Train"
                click={() => open("Main lifts", views.MainLifts)}
              />
              <Row title="Muscle volume" icon="pulse" click={inspect} />
            </Wide>
          </div>
        </div>
      </>
    );
  }
  const today = realday();
  const available = !env.viewing && inRange(today) && !s.active;
  const options = available && d === today ? missedWorkouts(s, today) : [];
  const past = available && p && d < today && !slot;
  const moved = !!slot && slot.date !== d;
  const states = ["Done", "Strength", "Optional", "Rest"];
  if (weekDays.some((t) => sessionForPlan(s, t)?.plannedDate))
    states.push("Moved");
  const mark = (k) =>
    k === 0 ? (
      <I name="tick" size={15} />
    ) : k === 4 ? (
      <I name="arrow" size={14} />
    ) : k === 3 ? (
      <I name="moon" size={13} />
    ) : (
      <i />
    );
  const active = s.active,
    current = active || finished;
  return (
    <div class="edition">
      <div class="v-wkbar" role="group" aria-label="Training week">
        {weekDays.map((t) => {
          const k = trained(s, t)
            ? 0
            : sessionForPlan(s, t)
              ? 4
              : openDay(s, t)
                ? 1
                : dayname(t) === 1
                  ? 3
                  : 2;
          return (
            <button
              key={t}
              aria-label={full(t) + ", " + states[k]}
              disabled={!inRange(t) || (!!active && t !== active.date)}
              aria-pressed={t === d}
              class={"v-wk" + k + (t === date ? " v-now" : "")}
              onClick={() => D(t)}
            >
              <small>{days[dayname(t)][0]}</small>
              <b>{+t.slice(-2)}</b>
              <span>{mark(k)}</span>
            </button>
          );
        })}
      </div>
      <div class="v-wkkey">
        {states.map((state, k) => (
          <span class={"v-wk" + k}>
            {mark(k)}
            {state}
          </span>
        ))}
      </div>
      <div class="v-workhero">
        {!current && !p && dayname(d) !== 1 && <CardioFigure />}
        <div class="v-workdate">
          {d === realday() ? "Today" : stamp(d)}{" "}
          <span>
            ·{" "}
            {active
              ? "In progress"
              : moved
                ? "Moved to " + stamp(slot.date)
                : finished
                  ? "Completed"
                  : p
                    ? "Strength"
                    : "Recovery"}
          </span>
        </div>
        <h1>
          {current?.title ||
            p?.name ||
            (dayname(d) === 1 ? "Rest day" : "Light cardio")}
        </h1>
        <div class="v-workmeta">
          {current
            ? setsOf(current).length +
              (setsOf(current).length === 1 ? " set · " : " sets · ") +
              number(liftedKg(setsOf(current))) +
              " kg lifted"
            : p
              ? p.items.length +
                " exercises · " +
                sum(p.items, (i) => i.sets) +
                " sets"
              : "No session scheduled"}
        </div>
        {current?.plannedDate && !moved && (
          <small>Rescheduled from {full(current.plannedDate)}</small>
        )}
        {past && !current ? (
          <div class="v-makeUp">
            <button
              class="v-action"
              onClick={() => views.begin(env, p, today, d)}
            >
              Start today
            </button>
            <button
              class="v-action v-alt"
              onClick={() => views.begin(env, p, d, d)}
            >
              Log for {stamp(d)}
            </button>
          </div>
        ) : p || current ? (
          <button
            class="v-action"
            onClick={() =>
              finished && !active ? success(finished) : views.begin(env, p, d)
            }
          >
            <I name={finished ? "chart" : "play"} size={18} />
            {active
              ? "Resume workout"
              : finished
                ? "View summary"
                : "Start workout"}
          </button>
        ) : null}
        {!active && !p && !moved && (
          <button
            class="v-action v-alt"
            aria-pressed={!!s.checks[d]?.work}
            onClick={() =>
              env.edit((x) => {
                // A manual recovery check is independent of the linked strength
                // record. Removing it cannot uncheck a finished workout.
                const checks = (x.checks[d] ??= {});
                checks.work = checks.work ? 0 : 1;
              })
            }
          >
            {s.checks[d]?.work && <I name="tick" size={16} />}
            {dayname(d) === 1
              ? s.checks[d]?.work
                ? "Recovery logged"
                : "Log recovery"
              : s.checks[d]?.work
                ? "Light cardio logged"
                : "Log light cardio"}
          </button>
        )}
        {active && (
          <button
            class="v-text4"
            onClick={() => open("Discard workout", views.Discard)}
          >
            Discard workout
          </button>
        )}
      </div>
      <div class="v-grid">
        {!!options.length && <CatchUp options={options} />}
        {!active && p && !slot && finished && (
          <Wide>
            <Row
              title={p.name}
              sub={"Scheduled for " + full(d)}
              icon="Train"
              click={() => views.begin(env, p, d)}
            />
          </Wide>
        )}
        {p && (!current?.plannedDate || moved) && (
          <Wide>
            <Line>
              <h2>Exercises</h2>
              <small>
                {s.programs[tripFor(s, d)?.program ?? s.program]?.name}
              </small>
            </Line>
            {p.items.map((it, j) => {
              const e = s.ex.find((ex) => ex.id === it.exerciseId);
              if (!e) return null;
              const n = current?.items
                .find((x) => x.ex.id === e.id)
                ?.logs.filter((l) => l.done && l.kind !== "warmup").length;
              return (
                <Row
                  title={e.name}
                  sub={it.sets + " × " + it.min + "–" + it.max + " reps"}
                  lead={
                    n >= it.sets ? (
                      <Mark on />
                    ) : (
                      <span class="v-ord">{j + 1}</span>
                    )
                  }
                  end={
                    <>
                      <small>{it.rest}s rest</small>
                      <I name="next" size={15} />
                    </>
                  }
                  click={() => exercise(e)}
                />
              );
            })}
            <button
              class="v-action v-alt"
              onClick={() =>
                open("Program", views.PlanEdit, {
                  k: tripFor(s, d)?.program ?? s.program,
                })
              }
            >
              Edit program
            </button>
          </Wide>
        )}
        {history}
        <Wide>
          <h2>Training plan</h2>
          {s.programs.map((x, k) => (
            <Row
              title={x.name}
              end={<Mark on={s.program === k} />}
              click={() => edit((y) => (y.program = k))}
            />
          ))}
        </Wide>
      </div>
    </div>
  );
}

function Finance() {
  const {
    s,
    date,
    sub,
    views,
    open,
    jump,
    go,
    showMoney,
    planner,
    viewing,
    early,
    plan,
  } = use();
  const { m, left, protectedAmount, excess } = allocation(s, date);
  const a = m.plan,
    closed = !!s.closed[m.p],
    name = stamp(date, { month: "long" });
  const cash = (n) => (showMoney ? number(n) : "••••"),
    nt = (n) => (showMoney ? "NT$" + number(n) : "••••");
  const shiftMonth = (k) =>
    jump(
      shift(
        m.p + "-01",
        k < 0 ? -1 : new Date(+m.p.slice(0, 4), +m.p.slice(-2), 0).getDate(),
      ),
    );
  const monthNav = (
    <div class="v-line v-months42">
      <button
        class="v-miniNav"
        aria-label="Previous month"
        disabled={m.p === month(START)}
        onClick={() => shiftMonth(-1)}
      >
        <I name="prev42" size={17} />
      </button>
      <h2>{stamp(date, { month: "long", year: "numeric" })}</h2>
      <button
        class="v-miniNav"
        aria-label="Next month"
        disabled={m.p === month(END)}
        onClick={() => shiftMonth(1)}
      >
        <I name="next" size={17} />
      </button>
    </div>
  );
  const stats = [
    ["income", m.salary ? "Salary received" : "Expected salary", a.salary],
    ["Faith", "Tithe", a.tithe],
    ["home", "Fixed bills", a.fixed],
    ["Money", "Operating buffer", a.buffer],
    ...(a.sinking ? [["Money", "Sinking funds", a.sinking]] : []),
    ["secure", "Protected savings", protectedAmount],
    ["tune", "Flexible budgets", a.caps],
    ...(excess ? [["expense", "Outside limits", excess]] : []),
  ];
  const modes = !closed && !viewing && (
    <div class="v-moneyModes">
      {[
        ["Expense", "Add expense", views.Expense],
        ["Income", "Record income", views.Income],
        ["Transfer", "Move money", views.Move],
      ].map(([title, label, component]) => (
        <button class="v-shortcut" onClick={() => open(label, component)}>
          <I name={title.toLowerCase()} size={17} />
          {title}
        </button>
      ))}
    </div>
  );
  const rows = m.rows
    .slice()
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date));
  const activity = (
    <Wide>
      <Line>
        <h2>Activity</h2>
        <small>{name}</small>
      </Line>
      {rows.slice(0, sub === "Overview" ? 4 : undefined).map((r) => {
        const c = s.cats.find((c) => c.id === r.cat),
          title =
            c?.name ||
            views.moveNames[r.cat] ||
            r.cat ||
            views.entryNames[r.type] ||
            r.type;
        const from = s.accounts.find((a) => a.id === r.from)?.name;
        return (
          <Row
            key={r.id}
            title={title}
            icon={
              c
                ? symbol(parent(c).id)
                : r.type === "income"
                  ? "income"
                  : "transfer"
            }
            sub={[
              from,
              stamp(r.received || r.date),
              r.period && "for " + stamp(r.period + "-01", { month: "long" }),
              r.note,
            ]
              .filter(Boolean)
              .join(" · ")}
            end={
              <>
                <span class="v-signed">
                  {showMoney
                    ? r.type === "expense"
                      ? "−"
                      : r.type === "income"
                        ? "+"
                        : ""
                    : ""}
                  {nt(r.amount)}
                </span>
                <I name="next" size={14} />
              </>
            }
            click={() => open(title, views.Entry, { r })}
          />
        );
      })}
      <Row
        title={sub === "Overview" ? "All activity" : "Search and export"}
        icon="chart"
        click={() =>
          sub === "Overview"
            ? go("Money", "Activity")
            : open("Activity", views.Activity)
        }
      />
    </Wide>
  );
  const food = m.lines.find((l) => l.id === "food");
  const spent = sum(
    m.lines.filter((l) =>
      ["fixed", "cap", "buffer", "sinking_contribution"].includes(l.ruleType),
    ),
    (l) => l.actual,
  );
  const planned = a.fixed + a.caps + a.buffer + a.sinking;
  const ledger = () => open("Food & social", views.Budget, { group: "food" });
  const total = m.bal.cash;
  const details = (
    <Wide>
      {sub !== "Budgets" && monthNav}
      {closed && (
        <Row
          title="Verified month"
          sub="Balances and budget preserved"
          click={
            Object.keys(s.closed).sort().at(-1) === m.p
              ? () => open("Reopen month", views.Reopen)
              : undefined
          }
        />
      )}
      {sub === "Budgets" && (
        <>
          <Row
            icon="tune"
            title="Manage categories"
            click={() => open("Manage categories", views.CategorySettings)}
          />
          {!closed && (
            <Row
              icon="calendar"
              title="Billing months"
              click={() => open("Billing months", views.Cycles)}
            />
          )}
          <Row
            icon="trend"
            title="Savings and income forecast"
            click={() => open("Savings & income", views.Rules)}
          />
        </>
      )}
      {sub === "Overview" && (
        <>
          <Row icon="income" title="Confirmed earnings" end={nt(m.earned)} />
          <Row
            icon="Money"
            title="Flexible budget left"
            sub={nt(m.daily) + " per day"}
            end={nt(m.remaining)}
          />
          <Row
            icon="home"
            title="Fixed bills still to pay"
            end={nt(m.fixedDue)}
          />
          <Row icon="secure" title="Saved this month" end={nt(m.actualSaved)} />
        </>
      )}
      {!closed && sub !== "Budgets" && (
        <Row
          icon="tick"
          title={"Review & close " + name}
          click={() => open("Review & close", views.Reconcile)}
        />
      )}
    </Wide>
  );
  return (
    <>
      <div class="edition">
        {early && (
          <p class="v-description">
            The budget starts on January 1. Entries use that date.
          </p>
        )}
        {sub === "Overview" && (
          <div class="v-summary v-moneySum">
            <p>Monthly budget {planned < spent ? "over" : "left"}</p>
            <div class="v-value">
              {cash(Math.abs(planned - spent))}
              <small>NT$</small>
            </div>
            <p>
              {name} · {m.days} days including selected day
            </p>
            <SpendChart
              m={m}
              limit={planned}
              amount={showMoney ? spent : null}
            />
            <Line>
              <small>Spent {nt(spent)}</small>
              <small>Plan {nt(planned)}</small>
            </Line>
            {modes}
          </div>
        )}
        {early && (
          <Row
            title="Starting balances"
            click={() => open("Starting balances", views.Opening)}
          />
        )}
        <div class="v-grid">
          {sub === "Overview" && (
            <>
              <button class="v-card v-compact" onClick={ledger}>
                <Label title={food?.name || "Flexible"} icon="food" />
                <Big value={cash(food?.remaining ?? m.remaining)} unit="NT$" />
                <small>Left this month</small>
              </button>
              <button
                class="v-card v-compact"
                onClick={() => go("Money", "Wealth")}
              >
                <Label title="Accounts" icon="Money" />
                <Big value={cash(total)} unit="NT$" />
                <small>Across {s.accounts.length} accounts</small>
              </button>
              <Wide>
                <Row
                  icon="tune"
                  title={name + " plan"}
                  sub={
                    closed
                      ? "Verified"
                      : m.salary
                        ? "Recorded income"
                        : "Expected income"
                  }
                  click={() => go("Money", "Budgets")}
                  end={
                    <>
                      <span>
                        {left === 0 ? (
                          <span class="v-balanced">Balanced</span>
                        ) : (
                          cash(Math.abs(left)) +
                          (left < 0 ? " over" : " unassigned")
                        )}
                      </span>
                      <I name="next" size={14} />
                    </>
                  }
                />
              </Wide>
              {activity}
            </>
          )}
          {sub === "Budgets" && (
            <>
              <Wide>
                {monthNav}
                <div class="v-hero42">
                  <Line>
                    <span class={left === 0 ? "v-balanced" : ""}>
                      {budgetStatus(left)}
                    </span>
                    <small>
                      {closed ? "Verified" : m.salary ? "Recorded" : "Forecast"}
                    </small>
                  </Line>
                  <div class={left < 0 ? "v-warn42" : ""}>
                    <Big value={cash(Math.abs(left))} unit="NT$" />
                  </div>
                  <div class="v-bar42">
                    {[
                      a.fixed + a.tithe,
                      a.buffer + a.sinking,
                      a.caps,
                      protectedAmount,
                      left,
                    ].map((v, i) => (
                      <i
                        style={{
                          flex: showMoney ? Math.max(0, v) : 1,
                          background: [
                            "#99afc3",
                            "#687f95",
                            "#88bbcc",
                            "#99d4c1",
                            "#ffffff15",
                          ][i],
                        }}
                      />
                    ))}
                  </div>
                </div>
                {stats.map(([ic, label, n]) => (
                  <div class="v-stat42">
                    <I name={ic} size={17} />
                    <span>{label}</span>
                    <span>{cash(n)}</span>
                  </div>
                ))}
                {!closed && !viewing && (
                  <button class="v-action v-alt" onClick={planner}>
                    <I name="tune" size={18} />
                    Edit monthly plan
                  </button>
                )}
              </Wide>
              <Wide>
                <Line>
                  <h2>Budget groups</h2>
                  <small>Spent / planned</small>
                </Line>
                {groups.map((g) => {
                  const lines = groupItems(g, m.lines).filter(
                    (l) => !l.hiddenFromManualEntry,
                  );
                  if (!lines.length) return null;
                  const group = groupSummary(s, m, lines);
                  return (
                    <Row
                      icon={symbol(g.id)}
                      title={g.title}
                      sub={
                        lines
                          .slice(0, 2)
                          .map((l) => l.name)
                          .join(" · ") +
                        (lines.length > 2 ? " +" + (lines.length - 2) : "")
                      }
                      click={() => open(g.title, views.Budget, { group: g.id })}
                      end={
                        <>
                          <span
                            class={
                              "v-groupAmt" + (group.over > 0 ? " v-warn42" : "")
                            }
                          >
                            {cash(group.paid)}{" "}
                            <small>/ {cash(group.limit)}</small>
                          </span>
                          <I name="next" size={14} />
                        </>
                      }
                    />
                  );
                })}
              </Wide>
            </>
          )}
          {sub === "Activity" && (
            <>
              <Wide>
                <Line>
                  <h2>{name}</h2>
                  <small>NT$</small>
                </Line>
                <Row
                  title="Income"
                  end={
                    <span style={{ color: "var(--mint)" }}>
                      {showMoney ? "+" : ""}
                      {cash(
                        sum(
                          rows.filter((r) => r.type === "income"),
                          (r) => r.amount,
                        ),
                      )}
                    </span>
                  }
                />
                <Row
                  title="Expenses"
                  end={cash(-sum(rows.filter(expBudget), (r) => r.amount) || 0)}
                />
                {modes}
              </Wide>
              {activity}
            </>
          )}
          {sub === "Wealth" && (
            <>
              <Wide>
                <div class="v-label" style={{ justifyContent: "flex-end" }}>
                  <I name="Money" size={18} />
                  Total balance
                </div>
                <Big value={cash(total)} unit="NT$" />
                {modes}
              </Wide>
              <Wide>
                <Line>
                  <h2>Accounts</h2>
                  <small>NT$</small>
                </Line>
                {s.accounts.map((acc) => (
                  <Row
                    title={acc.name}
                    icon="Money"
                    end={
                      <>
                        {cash(m.bal.a[acc.id])}
                        <I name="next" size={15} />
                      </>
                    }
                    click={() =>
                      open("Opening balance", views.AccountForm, { acc })
                    }
                  />
                ))}
              </Wide>
              <Wide>
                <div class="v-label" style={{ justifyContent: "flex-end" }}>
                  <I name="Goals" size={18} />
                  {plan.goals.find((g) => g.kind === "money")?.title ||
                    "Savings"}
                </div>
                <Big
                  value={cash(m.bal.saving)}
                  unit={"/ " + cash(s.prefs.target) + " NT$"}
                />
                {bar(showMoney ? m.bal.saving : 0, s.prefs.target)}
              </Wide>
              <Wide>
                <Row
                  title="Accounts and opening balances"
                  icon="Money"
                  click={() => open("Accounts", views.Accounts)}
                />
                <Row
                  title="Giving"
                  icon="Faith"
                  click={() => open("Giving", views.Giving)}
                />
                <Row
                  title="Annual forecast"
                  icon="trend"
                  click={() =>
                    open("Forecast", views.Projection, { full: true })
                  }
                />
              </Wide>
            </>
          )}
          {details}
        </div>
      </div>
      {sub === "Overview" && <views.MoneyTools />}
    </>
  );
}

function SpendChart({ m, limit, amount }) {
  const ids = new Set(
    m.lines
      .filter((l) =>
        ["cap", "fixed", "sinking_contribution", "buffer"].includes(l.ruleType),
      )
      .map((l) => l.id),
  );
  const { date } = use(),
    today = +date.slice(8),
    last = today + m.days - 1;
  let spent = 0;
  const levels = Array.from({ length: today }, (_, i) => {
    const day = m.p + "-" + String(i + 1).padStart(2, "0");
    spent += sum([...ids], (k) => m.lineDays[k]?.[day] || 0);
    return spent;
  });
  const x = (i) => 10 + (i * 324) / (last - 1),
    y = (n) => 91 - (77 * n) / Math.max(1, spent, limit);
  return (
    <svg
      viewBox="0 0 344 111"
      class="v-spend"
      aria-label="Monthly spending pace"
    >
      {amount != null && (
        <g transform="translate(7 2) scale(.915 .89)">
          <GridInk n={amount} max={limit} />
        </g>
      )}
      <path d="M10 91H334" stroke="#ffffff33" />
      <path
        d={"M10 91L334 " + y(limit)}
        fill="none"
        stroke="#eff9ff"
        stroke-dasharray="2 5"
      />
      <path d={"M" + x(today - 1) + " 11V94"} stroke="#fff4" />
      <polyline
        points={levels.map((n, i) => x(i) + "," + y(n)).join(" ")}
        stroke="#a4f1cf"
        stroke-width="2"
        fill="none"
      />
      <circle cx={x(today - 1)} cy={y(spent)} r="4" fill="#a4f1cf" />
      {[1, ...(today > 2 && today < last - 1 ? [today] : []), last].map((d) => (
        <text
          x={x(d - 1)}
          y="108"
          fill="#def"
          font-size="12"
          text-anchor="middle"
        >
          {d}
        </text>
      ))}
    </svg>
  );
}

function Goals() {
  const { s, plan, date, views, open, sub, go } = use();
  const focus = s.focus.map(views.goalOf).filter(Boolean);
  const [logged, showLogged] = useState(false);
  if (sub === "Habits") return <Habits />;
  const start = monday(date);
  const { time, totals: scheduled } = weeklyPlan(s, plan, date);
  const actual = week(date).map((d) =>
    time.map((h) => (inRange(d) ? value(s, d, h.id) : 0)),
  );
  const totals = logged ? actual : scheduled;
  const plannedTotal = Math.round(sum(scheduled, (a) => sum(a)));
  const unscheduled = Math.max(0, sum(time, (h) => h.target) - plannedTotal);
  const max = Math.max(60, ...[...scheduled, ...actual].map((a) => sum(a)));
  const focusTab = sub === "Focus";
  return (
    <>
      <div class="edition">
        {focusTab && (
          <div class="v-weekHero">
            <Line>
              <span>{dates(start)}</span>
              <WeekButton />
            </Line>
            <div
              class="v-weekSwitch"
              role="group"
              aria-label="Weekly focus"
              data-logged={logged ? "yes" : "no"}
            >
              {["Planned", "Logged"].map((label, i) => (
                <button
                  aria-pressed={logged === !!i}
                  onClick={() => showLogged(!!i)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div class="v-value" aria-live="polite">
              <Matrix
                text={duration(
                  logged ? sum(actual, (a) => sum(a)) : plannedTotal,
                )}
              />
              <small>{logged ? "logged" : "planned"}</small>
            </div>
            <div class="v-pulseWeek">
              {totals.map((a, j) => (
                <button
                  aria-label={
                    full(shift(start, j)) +
                    " · " +
                    (logged ? "Logged" : "Planned") +
                    " · " +
                    (a
                      .map((n, i) =>
                        n ? time[i].title + " " + duration(Math.round(n)) : "",
                      )
                      .filter(Boolean)
                      .join(", ") || "0 min")
                  }
                  class={date === shift(start, j) ? "v-here" : ""}
                  disabled={!inRange(shift(start, j))}
                  onClick={() =>
                    open(full(shift(start, j)), views.StudyDay, {
                      day: shift(start, j),
                      logged,
                    })
                  }
                >
                  <span class="v-stem4">
                    {a.map(
                      (n, i) =>
                        n > 0 && (
                          <i
                            style={{
                              "--len": (n / max) * 90 + "%",
                              "--hue": palette[i % 3],
                            }}
                          />
                        ),
                    )}
                  </span>
                  <span>{days[dayname(shift(start, j))]}</span>
                </button>
              ))}
            </div>
            {!logged && unscheduled > 0 && (
              <p class="v-unscheduled">
                {duration(unscheduled)} of weekly targets still unscheduled
              </p>
            )}
            <div class="v-legend4">
              {time.map((h, i) => (
                <span>
                  <i style={{ background: palette[i % 3] }} />
                  {h.title}
                </span>
              ))}
            </div>
          </div>
        )}
        <div class="v-grid">
          <Wide>
            <Line>
              <h2>Current focus</h2>
              {focusTab && (
                <button
                  class="v-text4"
                  onClick={() => open("Current focus", views.Highlights)}
                >
                  <I name="tune" size={17} /> Edit
                </button>
              )}
            </Line>
            {focus.map((g) => (
              <Goal key={g.key} goal={g} />
            ))}
            {!focus.length && (
              <Row
                title="Choose a focus goal"
                click={() => open("Today’s focus", views.PickToday)}
              />
            )}
            {focusTab && (
              <button
                class="v-action v-alt"
                onClick={() => open("Goal progress", views.GoalPick)}
              >
                <I name="plus" size={18} /> Log progress
              </button>
            )}
          </Wide>
          {focusTab ? (
            <>
              <Wide>
                <Line>
                  <h2>Planned time</h2>
                  <button
                    class="v-text4"
                    onClick={() => open("Plan your week", views.WeekSettings)}
                  >
                    <I name="tune" size={16} />
                    Adjust
                  </button>
                </Line>
                {time.map((h) => (
                  <Row
                    key={h.id}
                    title={h.title}
                    sub={duration(weekSum(s, date, h.id)) + " logged"}
                    icon="study"
                    end={
                      <>
                        {duration(h.target)}
                        <I name="plus" size={17} />
                      </>
                    }
                    click={() => open(h.title, views.Focus, { k: h.id })}
                  />
                ))}
              </Wide>
              <Wide>
                <Row
                  icon="Goals"
                  title="All goals"
                  click={() => go("Goals", "Goals")}
                />
                <Row
                  icon="journal"
                  title="Review the week"
                  sub={dates(start)}
                  click={() => go("Life", "Reviews")}
                />
              </Wide>
            </>
          ) : (
            <Wide>
              <h2>Other goals</h2>
              {plan.goals
                .filter((g) => !focus.includes(g))
                .map((g) => (
                  <Goal key={g.key} goal={g} />
                ))}
              <Row
                icon="plus"
                title="Add goal"
                click={() => open("New goal", views.GoalForm)}
              />
              <Row
                icon="Money"
                title="Cash reserve"
                click={() => go("Money", "Wealth")}
              />
            </Wide>
          )}
        </div>
      </div>
      {!focusTab && <views.Tasks all />}
    </>
  );
}

function Goal({ goal: g }) {
  const { s, views, open, go } = use(),
    count = g.kind === "count",
    travel = g.kind === "countries";
  const n = count ? goalLog(s, g).length : travel ? views.visitedCount(s) : 0;
  const target = travel ? placesTarget(g) : g.target;
  const detail = () => open(g.title, views.GoalDetail, { k: g.key });
  const add = () =>
    travel
      ? go("Life", "Atlas")
      : count
        ? open(g.title, views.GoalDetail, { k: g.key, add: true })
        : detail();
  return (
    <div class="v-task41 v-goalRow41">
      <button class="v-taskTitle41" onClick={detail}>
        <I name={symbol(goalIcon(g))} size={19} />
        <span>
          {g.title}
          <small>{views.goalStatus(s, g)}</small>
        </span>
      </button>
      <button
        class="v-tap41"
        onClick={add}
        aria-label={(count || travel ? "Add to " : "Open ") + g.title}
      >
        {count || travel ? (
          <span class="v-addRing41">
            <svg viewBox="0 0 30 30">
              <circle
                cx="15"
                cy="15"
                r="13"
                fill="none"
                stroke="#dcf6ff44"
                stroke-width="2"
              />
              <circle
                cx="15"
                cy="15"
                r="13"
                fill="none"
                stroke="#aff4d9"
                stroke-width="2"
                pathLength="100"
                stroke-dasharray={
                  Math.min(100, (n * 100) / (target || 1)) + " 100"
                }
                transform="rotate(-90 15 15)"
              />
            </svg>
            <I name="plus" size={15} />
          </span>
        ) : (
          <Mark on={!!reachedOn(s, g)} />
        )}
      </button>
    </div>
  );
}

function Habits() {
  const { s, views, open, date, plan, toggle, jump, go } = use();
  const [start, set] = useState(monday(date)),
    [period, choose] = useState("Week");
  const list = week(start);
  const { time } = weeklyPlan(s, plan, start);
  const busy = (h, d) =>
    s.exceptions[d] && !essentialsOn(plan, d).includes(h.id);
  const scheduled = (h, d) => inRange(d) && applies(h, d) && !busy(h, d);
  const habits = habitsIn(plan, list).filter((h) => !minutes(h));
  const selected = list.includes(date) ? date : list[3];
  const since =
    period === "Week"
      ? start
      : period === "Month"
        ? month(selected) + "-01"
        : selected.slice(0, 4) + "-01-01";
  const end =
    period === "Week"
      ? list[6]
      : period === "Month"
        ? month(selected) + "-31"
        : selected.slice(0, 4) + "-12-31";
  const span = Array.from(
    { length: period === "Week" ? 7 : period === "Month" ? 31 : 366 },
    (_, j) => shift(since, j),
  ).filter((d) => d <= end && d <= realday() && inRange(d));
  return (
    <>
      <div class="edition">
        <div class="v-grid">
          <Wide cls="v-habitCard41">
            <div class="v-gridHead41">
              <button
                class="v-miniNav"
                aria-label="Previous week"
                disabled={start <= LEAD}
                onClick={() => set(shift(start, -7))}
              >
                <I name="back" size={17} />
              </button>
              <button class="v-weekLabel41" onClick={() => set(monday(date))}>
                {dates(start)}
              </button>
              <button
                class="v-miniNav"
                aria-label="Next week"
                disabled={list[6] >= END}
                onClick={() => set(shift(start, 7))}
              >
                <I name="next" size={17} />
              </button>
              <button
                class="v-miniNav"
                aria-label="Edit habits"
                onClick={() => open("Habits", views.HabitList)}
              >
                <I name="tune" size={17} />
              </button>
            </div>
            <div
              class="v-habitGrid41"
              style={{ "--rows": Math.max(1, habits.length) }}
              aria-label="Weekly habits"
            >
              <div class="v-gridNames41">
                {habits.map((h) => (
                  <button
                    class="v-habitName41"
                    onClick={() =>
                      open(h.title, views.HabitHistory, { h, start })
                    }
                  >
                    {h.title}
                  </button>
                ))}
              </div>
              {list.map((d) => (
                <div
                  class={"v-col41" + (d === date ? " v-nowCol" : "")}
                  key={d}
                >
                  <button
                    class="v-gridDate41"
                    onClick={() => jump(d)}
                    disabled={!inRange(d)}
                  >
                    <small>{days[dayname(d)][0]}</small>
                    {+d.slice(-2)}
                  </button>
                  {habits.map((h) => {
                    const on = !!value(s, d, h.id),
                      linked = h.id === "work" && trained(s, d);
                    if (!scheduled(h, d) && !linked && !on)
                      return <span>–</span>;
                    if (d > realday() && !on)
                      return (
                        <span class="v-future41">
                          <i />
                        </span>
                      );
                    return (
                      <button
                        key={h.id}
                        class="v-tap41"
                        aria-label={h.title + " " + d}
                        aria-pressed={on}
                        onClick={() => toggle(h.id, d)}
                      >
                        <Mark on={on} />
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            <div class="v-legend41">
              <span>
                <Mark on /> Done
              </span>
              <span>
                <Mark /> Open
              </span>
              <span class="v-upDot">Upcoming</span>
              <span>– Off</span>
            </div>
          </Wide>
          {!!time.length && (
            <Wide>
              <Line>
                <h2>Weekly time</h2>
                <WeekButton weekOf={start} />
              </Line>
              <div class="v-rings">
                {time.map((h, i) => {
                  const n = weekSum(s, start, h.id);
                  return (
                    <button
                      class="v-ring"
                      onClick={() =>
                        list.includes(date)
                          ? open(h.title, views.Focus, { k: h.id })
                          : jump(list.find(inRange))
                      }
                    >
                      <svg viewBox="0 0 100 100">
                        <circle
                          cx="50"
                          cy="50"
                          r="48"
                          fill="none"
                          stroke="#c6d1d7"
                          stroke-dasharray="1.2 5"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r="48"
                          pathLength="100"
                          fill="none"
                          stroke={palette[(i + 1) % 3]}
                          stroke-width="2.7"
                          stroke-linecap="round"
                          stroke-dasharray={
                            (h.target
                              ? Math.min(100, (100 * n) / h.target)
                              : 0) + " 100"
                          }
                          transform="rotate(-90 50 50)"
                        />
                      </svg>
                      <div class="v-center">
                        {n}
                        <small>
                          {h.target ? "/ " + h.target + " min" : "Paused"}
                        </small>
                      </div>
                      <em>{h.title}</em>
                    </button>
                  );
                })}
              </div>
              <small class="v-hint41">
                {list.includes(date)
                  ? "Tap a ring to log minutes or start a timer."
                  : "Choose a date above to log time for this week."}
              </small>
            </Wide>
          )}
          <Wide>
            <h2>Consistency</h2>
            <div
              class="v-choices v-range41"
              style={{ "--pos": ["Week", "Month", "Year"].indexOf(period) }}
            >
              {["Week", "Month", "Year"].map((t) => (
                <button
                  class={period === t ? "v-on" : ""}
                  onClick={() => choose(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            {span.length > 0 && (
              <p class="v-description">{dates(since, span.at(-1))}</p>
            )}
            {habitsIn(plan, span)
              .filter((h) => !minutes(h))
              .map((h) => {
                const due = span.filter((d) => scheduled(h, d)),
                  n = due.filter((d) => value(s, d, h.id)).length,
                  pct = Math.round((n * 100) / (due.length || 1));
                return (
                  <Row
                    title={h.title}
                    icon={symbol(h.id)}
                    sub={n + " of " + due.length + " scheduled days"}
                    click={() =>
                      open(h.title, views.HabitHistory, { h, start })
                    }
                    end={
                      <>
                        <span class="v-spark41">
                          <i style={{ width: pct + "%" }} />
                        </span>
                        <span class="v-pct41">
                          {due.length ? pct + "%" : "–"}
                        </span>
                      </>
                    }
                  />
                );
              })}
            <p class="v-fine41">
              Through today. Future dates, paused habits and unscheduled days
              are excluded.
            </p>
          </Wide>
          <Wide>
            <Row
              title="Weekly review"
              icon="journal"
              click={() => go("Life", "Reviews")}
            />
            <Row
              title="Long-term trends"
              icon="chart"
              click={() => open("Consistency", views.HabitTrend)}
            />
          </Wide>
        </div>
      </div>
    </>
  );
}

import { togglePack } from "./tripplan.js";
import { holidaysListed } from "./holidays.js";
function Year() {
  const { s, chosen: p, plan, views, open, edit, go, setPillar } = use();
  const items = p?.milestones || [];
  return (
    <div class="edition">
      <div class="v-pillarTitle">
        <h1>{p?.short || "Year"}</h1>
        <p>{p?.title}</p>
        <button
          class="v-pill v-mapBtn"
          aria-label="Edit pillars"
          onClick={() => open("Pillars", views.PillarList)}
        >
          <I name="note" size={16} /> Edit
        </button>
      </div>
      <div class="v-pillars">
        {plan.pillars.map((v, i) => (
          <button
            aria-pressed={p === v}
            class={p === v ? "v-on" : ""}
            onClick={() => {
              setPillar(i);
              if (window.scrollY > 0)
                window.scrollTo({
                  top: 0,
                  behavior: matchMedia("(prefers-reduced-motion: reduce)")
                    .matches
                    ? "instant"
                    : "smooth",
                });
            }}
          >
            <span class="v-orb">
              <I
                name={
                  {
                    faith: "Faith",
                    wealth: "Finance",
                    health: "Health",
                    career: "Career",
                    family: "Family",
                    travel: "Travel",
                  }[v.art] || "flag"
                }
                size={23}
              />
            </span>
            {v.short || v.title}
          </button>
        ))}
      </div>
      <div class="v-grid">
        <Wide>
          <Line>
            <h2>Milestones</h2>
            <small>
              {items.filter((m) => s.milestones[m.id] ?? m.done).length} of{" "}
              {items.length}
            </small>
          </Line>
          <p class="v-description">{p?.subtitle}</p>
          {items.map((m) => (
            <Row
              title={m.title}
              end={<Mark on={s.milestones[m.id] ?? m.done} />}
              click={() =>
                edit(
                  (x) => (x.milestones[m.id] = !(x.milestones[m.id] ?? m.done)),
                )
              }
            />
          ))}
        </Wide>
        <Wide>
          <Row
            icon="globe"
            title="Atlas"
            sub={s.trips.length + " destinations"}
            click={() => go("Life", "Atlas")}
          />
          <Row
            icon="journal"
            title="Weekly review"
            sub="Progress and reflection"
            click={() => go("Life", "Reviews")}
          />
        </Wide>
      </div>
    </div>
  );
}
function Journey() {
  const {
    s,
    views,
    trip: { current: t, select },
    open,
    edit,
  } = use();
  const rail = useRef();
  useEffect(() => {
    const el = rail.current;
    const chip = el?.querySelector(".v-on");
    if (chip)
      el.scrollLeft = chip.offsetLeft - (el.clientWidth - chip.offsetWidth) / 2;
  }, [t?.id]);
  const add = () => open("New trip", views.NewTrip);
  const details = () => open(t.name, views.Trip, { tid: t.id });
  const city = (v) => v.name.split(",")[0];
  const info = (v) =>
    [
      views.tripSpot(v)?.name || v.name.split(",")[1]?.trim(),
      v.start && v.end
        ? dates(v.start, v.end)
        : v.visited
          ? "Visited"
          : v.window || "Wishlist",
    ]
      .filter(Boolean)
      .join(" · ");
  const checklist = [
    ...(t?.bookings || []).map((b) => ({
      title: b.title,
      on: b.booked,
      toggle: (v) => {
        const k = v.bookings.find((i) => i.id === b.id);
        k.booked = !k.booked;
      },
    })),
    ...(t?.packing || []).map((k) => ({
      title: k.name,
      on: k.packed,
      toggle: (v) => togglePack(v, k.id),
    })),
  ];
  return (
    <div class="edition">
      <div class="v-pillarTitle v-tripTitle">
        <DestinationMap s={s} trip={t} />
        <h1>{t ? city(t) : "Atlas"}</h1>
        <p>{t && info(t)}</p>
        <button
          class="v-pill v-mapBtn"
          aria-label="World map"
          onClick={() => open("World map", views.Atlas)}
        >
          <I name="globe" size={18} /> Map
        </button>
        <div class="v-triprail" ref={rail}>
          {s.trips.map((v) => (
            <button
              class={"v-chip " + (v === t ? "v-on" : "")}
              onClick={() => select(v.id)}
            >
              {city(v)}
            </button>
          ))}
          <button
            class="v-chip v-tripPlus"
            title="Add destination"
            onClick={add}
          >
            <I name="plus" size={18} />
          </button>
        </div>
      </div>
      <div class="v-grid">
        {t && (
          <Wide>
            <Line>
              <h2>Trip checklist</h2>
              <small>
                {checklist.filter((k) => k.on).length} of {checklist.length}
              </small>
            </Line>
            {checklist.map((k) => (
              <Row
                title={k.title}
                end={<Mark on={k.on} />}
                click={() =>
                  edit((x) => k.toggle(x.trips.find((v) => v.id === t.id)))
                }
              />
            ))}
            {[
              ["Day plan", views.TripPlan, "calendar"],
              ["Bookings", views.TripBookings, "plane"],
              ["Packing", views.TripPacking, "bag"],
            ].map(([title, C, icon]) => (
              <Row
                title={title}
                icon={icon}
                click={() => open(title, C, { tid: t.id })}
              />
            ))}
          </Wide>
        )}
        <Wide>
          <Line>
            <h2>Destinations</h2>
            <Round icon="plus" title="New trip" click={add} />
          </Line>
          {s.trips.map((v) => (
            <Row
              title={v.name}
              sub={info(v)}
              click={() => {
                select(v.id);
                window.scrollTo(0, 0);
              }}
              icon="globe"
              end={v === t ? <Mark on /> : null}
            />
          ))}
        </Wide>
        {t && (
          <Wide>
            <Row
              icon="globe"
              title="Visited"
              sub="Counts toward your travel goal"
              end={<Mark on={t.visited} />}
              click={() =>
                edit(
                  (x) =>
                    (x.trips.find((v) => v.id === t.id).visited = !t.visited),
                )
              }
            />
            <Row
              icon="tune"
              title="Edit destination"
              sub={t.name}
              click={details}
            />
            {(t.visited || t.start || t.window !== "Wishlist") && (
              <Row
                icon="wish"
                title="Move to wishlist"
                sub="Keep this destination"
                click={() =>
                  open("Move to wishlist", views.Wishlist, { tid: t.id })
                }
              />
            )}
            <button
              class="v-danger"
              onClick={() =>
                open("Discard destination", views.RemoveDestination, {
                  tid: t.id,
                })
              }
            >
              <I name="bin" size={17} /> Discard destination
            </button>
          </Wide>
        )}
      </div>
    </div>
  );
}
function Calendar() {
  const { s, date, jump, open, go, views } = use();
  const first = month(date) + "-01",
    offset = (dayname(first) + 6) % 7;
  const entries = holidaysIn(first, month(date) + "-31", s.daysOff);
  const grid = Array.from({ length: 31 }, (_, i) => shift(first, i)).filter(
    (d) => month(d) === month(date),
  );
  const move = (d) => inRange(d) && jump(d);
  return (
    <div class="edition">
      <div class="v-grid">
        <Wide>
          <section class="v-calendar41">
            <Line>
              <button
                class="v-miniNav"
                title="Previous month"
                disabled={!inRange(shift(first, -1))}
                onClick={() => move(shift(first, -1))}
              >
                <I name="prev42" size={18} />
              </button>
              <h2>{stamp(date, { month: "long", year: "numeric" })}</h2>
              <button
                class="v-miniNav"
                title="Next month"
                disabled={!inRange(shift(first, grid.length))}
                onClick={() => move(shift(first, grid.length))}
              >
                <I name="next" size={18} />
              </button>
            </Line>
            <div class="v-month">
              {Array.from("MTWTFSS", (d) => (
                <span>{d}</span>
              ))}
              {Array.from({ length: offset }, () => (
                <span />
              ))}
              {grid.map((d) => {
                const hol = holiday(d, s.daysOff);
                return (
                  <button
                    title={full(d) + (hol ? " · " + hol : "")}
                    class={
                      (hol ? "v-hol " : "") +
                      (d === date ? "v-on " : "") +
                      (s.trips.some((t) => t.start <= d && t.end >= d)
                        ? "v-booked"
                        : "")
                    }
                    onClick={() => move(d)}
                  >
                    {+d.slice(-2)}
                  </button>
                );
              })}
            </div>
            <Line>
              <small class="v-legendHol">
                {holidaysListed(YEAR) ? "Taiwan holidays" : "Personal days off"}
              </small>
              <button class="v-text4" onClick={() => move(realday())}>
                <I name="Today" size={16} /> Today
              </button>
            </Line>
            <Line>
              <h3>Days off</h3>
              <button
                class="v-chip"
                onClick={() => open("Calendar", views.YearCalendar)}
              >
                All {YEAR}
              </button>
            </Line>
            {entries.map(([a, b, n]) => (
              <Row
                icon="lantern"
                title={n}
                sub={a === b ? stamp(a) : dates(a, b)}
                click={() => move(a)}
              />
            ))}
            {!entries.length && (
              <p class="v-description">
                {holidaysListed(YEAR)
                  ? "No holidays this month."
                  : "Taiwan holidays are not available for this year."}
              </p>
            )}
            <Row
              icon="plus"
              title="Add personal day off"
              sub={full(date)}
              click={() => open("Holidays", views.Holidays)}
            />
          </section>
        </Wide>
        <Wide>
          <Line>
            <h2>{full(date)}</h2>
            <Round
              icon="plus"
              title="Add task"
              click={() => open("Task", views.Task)}
            />
          </Line>
          <Row
            title="Daily rhythm"
            sub={
              holiday(date, s.daysOff) ||
              (dayname(date) % 6 ? "Workday" : "Weekend")
            }
            icon="Today"
            click={() => go("Today")}
          />
          {s.tasks
            .filter((t) => !t.meal && t.date === date)
            .map((t) => (
              <Row
                title={t.title}
                icon="calendar"
                sub={t.done ? "Done" : "Scheduled"}
                click={() => open("Task", views.Task, { old: t })}
              />
            ))}
          {views
            .routine(s, date)
            .filter((r) => r.k && views.mins(r.k))
            .map((r) => (
              <Row
                title={r.title}
                sub={r.time + " · " + duration(value(s, date, r.k)) + " logged"}
                icon="clock"
                click={() => open(r.title, views.Focus, { k: r.k })}
              />
            ))}
          {(s.notes || [])
            .filter((n) => n?.date === date && n.type === "moment")
            .map((entry) => (
              <Row
                title={entry.text}
                icon="note"
                click={() => open("Moment", views.Moment, { entry })}
              />
            ))}
          <button
            class="v-action v-alt"
            onClick={() => open("Moment", views.Moment)}
          >
            Add a moment
          </button>
        </Wide>
      </div>
    </div>
  );
}
function Review() {
  const { s, views, open, date, plan } = use();
  const start = monday(date),
    end = shift(start, 6),
    inside = (v) => v.date >= start && v.date <= end;
  const { time } = weeklyPlan(s, plan, date);
  const entries = [
    ...plan.goals.flatMap((g) =>
      [
        ...goalLog(s, g)
          .filter(inside)
          .map((v) => ({
            ...v,
            title: v.title || v.text || v.note || g.title,
          })),
        ...s.tasks.filter(
          (v) => g.id && v.goal === g.id && v.done && inside(v),
        ),
      ].map((v) => ({
        date: v.date,
        title: v.title,
        icon: symbol(goalIcon(g)),
        sub: g.title,
        click: () => open(g.title, views.GoalDetail, { k: g.key }),
      })),
    ),
    ...s.sessions
      .filter((v) => inside(v) && v.finished)
      .map((item) => ({
        date: item.date,
        title: item.title,
        icon: "Train",
        sub:
          sum(
            item.items,
            (i) => i.logs.filter((l) => l.done && l.kind !== "warmup").length,
          ) + " sets",
        click: () => open(item.title, views.WorkoutDetail, { item }),
      })),
    ...(s.notes || [])
      .filter((n) => n?.type === "moment" && inside(n))
      .map((entry) => ({
        date: entry.date,
        title: entry.text,
        icon: "note",
        click: () => open("Moment", views.Moment, { entry }),
      })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div class="edition">
      <div class="v-recap">
        <small>Weekly review</small>
        <h1>{dates(start)}</h1>
        <WeekButton />
      </div>
      <div class="v-grid">
        <Wide>
          <Line>
            <h2>What changed</h2>
            <Round
              icon="plus"
              title="Add progress"
              click={() => open("Goal progress", views.GoalPick)}
            />
          </Line>
          {entries.length === 0 && (
            <p class="v-description">
              Add something you learned, tried or finished.
            </p>
          )}
          {entries.map(({ date: d, title, sub, icon, click }) => (
            <Row
              title={title}
              icon={icon}
              sub={[full(d), sub].filter(Boolean).join(" · ")}
              click={click}
            />
          ))}
        </Wide>
        <Wide>
          <h2>Sunday reflection</h2>
          {[
            "What can I do now?",
            "What took too much time?",
            "What will I swap next week?",
          ].map((question, index) => {
            const entry = s.notes?.find(
              (n) =>
                n?.type === "reflection" &&
                n.week === start &&
                n.prompt === index,
            );
            return (
              <Row
                title={question}
                sub={entry?.text}
                icon={["bulb", "clock", "flip"][index]}
                end={<I name="note" size={17} />}
                click={() =>
                  open("Sunday reflection", views.Reflection, {
                    start,
                    question,
                    index,
                  })
                }
              />
            );
          })}
        </Wide>
        <Wide>
          <Line>
            <h2>Time logged</h2>
            <WeekButton />
          </Line>
          {time.map((h) => (
            <Row
              icon="clock"
              title={h.title}
              sub={duration(h.target) + " planned"}
              end={duration(weekSum(s, date, h.id))}
              click={() => open(h.title, views.Focus, { k: h.id })}
            />
          ))}
        </Wide>
        <Wide>
          <Row
            icon="chart"
            title="Review progress"
            sub="Week, month, quarter or year"
            click={() => open("Your review", views.Life)}
          />
        </Wide>
      </div>
    </div>
  );
}
