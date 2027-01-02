import { useState, useRef } from "preact/hooks";
import { Calendar, Check, ChevronRight } from "lucide-preact";
import { stamp, LEAD, END, inRange } from "./domain.js";
import { Matrix } from "./Matrix.jsx";
import { MapFigure, MeasureFigure, lowerMuscle } from "./Anatomy.jsx";

function Switch({ options, value, change }) {
  return (
    <div
      class="seg"
      style={{
        "--n": options.length,
        "--i": options.findIndex(([k]) => k === value),
      }}
    >
      {options.map(([k, label]) => (
        <button
          key={String(k)}
          type="button"
          aria-pressed={value === k}
          onClick={() => change(k)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
const scrollTo = (node, block = "center") =>
  node?.scrollIntoView({
    block,
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
  });
const rounded = (n) => Math.round(n * 10) / 10;

export function VolumeMap({
  vol,
  weeks,
  sets,
  levels,
  setPeriod,
  range,
  secondary,
}) {
  const [selected, select] = useState("chest");
  const figure = useRef(null),
    active = useRef(null);
  const item = vol.find((m) => m.id === selected) ?? vol[0];
  const lower = lowerMuscle(item?.id) ?? false;
  const trained = vol.filter((v) => v.count > 0).length;
  const max = Math.max(0, ...vol.map((v) => v.count)) || 1;
  const figures = { lower, volume: vol, levels, chosen: item?.id, select };
  return (
    <section class="trainingStats">
      <div class="setSummary">
        <div class="big">
          <Matrix text={sets} />
        </div>
        <div class="caption">
          working {sets === 1 ? "set" : "sets"}
          <small>
            {trained} of {vol.length} groups trained
          </small>
        </div>
      </div>
      <Switch
        options={[
          [1, "This week"],
          [4, "4 weeks"],
          [0, "All time"],
        ]}
        value={weeks}
        change={setPeriod}
      />
      <div class={"mapStage" + (lower ? " legs" : "")} ref={figure}>
        <div class="models">
          <MapFigure {...figures} />
          <MapFigure {...figures} back />
        </div>
      </div>
      <div class="legend">
        Fewer sets <i class="l1" />
        <i class="l2" />
        <i class="l3" /> More
      </div>
      <div class="toolsRow">
        <Switch
          options={[
            [false, "Upper"],
            [true, "Lower"],
          ]}
          value={lower}
          change={(down) => select(down ? "calves" : "chest")}
        />
        {item && (
          <button
            class="selectedMuscle"
            aria-live="polite"
            onClick={() => scrollTo(active.current)}
          >
            <i />
            {item.name}
            <strong>
              {rounded(item.count)} {item.count === 1 ? "set" : "sets"}
            </strong>
          </button>
        )}
      </div>
      <section class="card volume">
        <div class="label">
          <h3>Muscle volume</h3>
          <small>{range}</small>
        </div>
        {!trained && <p>No working sets logged in this period.</p>}
        {[...vol]
          .sort((a, b) => b.count - a.count)
          .map(({ id, name, count }) => (
            <button
              key={id}
              class={"volumeRow" + (item.id === id ? " marked" : "")}
              ref={item.id === id ? active : null}
              aria-pressed={item.id === id}
              onClick={() => {
                select(id);
                scrollTo(figure.current);
              }}
            >
              <span>{name}</span>
              <span class="setBar">
                <i
                  class={"l" + levels[id]}
                  style={{ width: (count * 100) / max + "%" }}
                />
              </span>
              <b>{rounded(count)}</b>
            </button>
          ))}
        {!!trained && secondary !== 1 && (
          <small class="tip">
            A set counts once for its main muscle and {secondary} for each
            supporting muscle.
          </small>
        )}
      </section>
    </section>
  );
}

function HistoryChart({ points, selected, pick, unit, name }) {
  const values = points.map((p) => p.v),
    lo = Math.min(...values),
    hi = Math.max(...values);
  const start = Date.parse(points[0].date),
    span = Date.parse(points.at(-1).date) - start;
  const coords = points.map((p) => [
    9 + (318 * (Date.parse(p.date) - start)) / (span || 1),
    12 + (76 * (hi - p.v)) / (hi - lo || 1),
  ]);
  const path = "M" + coords.join(" L");
  return (
    <>
      <svg
        class="plot"
        viewBox="0 0 336 102"
        role="group"
        aria-label={name + " over time"}
      >
        <defs>
          <linearGradient id="progressFill" x1="0" y1="0" x2="0" y2="1">
            <stop stop-color="currentColor" stop-opacity=".19" />
            <stop offset="1" stop-color="currentColor" stop-opacity="0" />
          </linearGradient>
        </defs>
        {[12, 50, 88].map((y) => (
          <path
            d={"M0 " + y + "H336"}
            stroke="currentColor"
            opacity=".15"
            stroke-dasharray="2 5"
          />
        ))}
        <path d={path + "V101H9Z"} fill="url(#progressFill)" />
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linejoin="round"
        />
        {coords.map(([cx, cy], i) => (
          <g
            key={points[i].date}
            role="button"
            tabIndex={0}
            aria-label={stamp(points[i].date) + ", " + unit(points[i].v)}
            aria-pressed={i === selected}
            onClick={() => pick(points[i].date)}
            onKeyDown={(e) => {
              if (["Enter", " "].includes(e.key)) {
                e.preventDefault();
                pick(points[i].date);
              }
            }}
            transform={"translate(" + cx + " " + cy + ")"}
          >
            <circle
              r={Math.min(16, Math.max(4, 160 / points.length))}
              fill="transparent"
            />
            <circle
              r={points.length > 35 ? 1.8 : 4}
              fill="currentColor"
              stroke="var(--base)"
              stroke-width="1.6"
            />
            {i === selected && (
              <>
                <circle r="10" fill="var(--hot)" opacity=".25" />
                <circle r="5.1" fill="var(--hot)" />
              </>
            )}
          </g>
        ))}
      </svg>
      <div class="label axis">
        <small>{stamp(points[0].date)}</small>
        <small>{stamp(points.at(-1).date)}</small>
      </div>
    </>
  );
}

const fullDate = (d) =>
  stamp(d, { month: "short", day: "numeric", year: "numeric" });
export function Measurements({
  scroll,
  date,
  selectDate,
  changed,
  metric,
  setMetric,
  trend,
  before,
  mine,
  save,
  shown,
  all,
  setAll,
  unit,
  bodyText,
  fields,
  values,
  setValues,
  error,
}) {
  const [point, pick] = useState(null),
    [saving, setSaving] = useState(false);
  const form = useRef(null);
  const [, name, u] = fields.find(([k]) => k === metric);
  const at = trend.findIndex((t) => t.date === point),
    index = at === -1 ? trend.length - 1 : at;
  const item = trend[index],
    previous = trend[index - 1];
  const delta = previous ? rounded(item.v - previous.v) : 0;
  const moved = trend.length ? rounded(trend.at(-1).v - trend[0].v) : 0;
  function changeDay(d) {
    if (!inRange(d) || d === date || saving) return;
    if (changed && !window.confirm("Discard unsaved changes?")) return;
    selectDate(d);
  }
  async function submit(e) {
    e.preventDefault();
    if (saving || !changed) return;
    setSaving(true);
    try {
      if (await save(e)) {
        if (values[metric] === "")
          setMetric(fields.find(([k]) => values[k] !== "")[0]);
        pick(date);
        scroll.current?.scrollTo({ top: 0 });
      }
    } finally {
      setSaving(false);
    }
  }
  return (
    <section class="trainingStats">
      <Switch
        options={fields}
        value={metric}
        change={(k) => {
          setMetric(k);
          pick(null);
        }}
      />
      <div class="reading">
        <MeasureFigure metric={metric} />
        <div class="measureStats" aria-live="polite">
          <small>
            {item
              ? (index === trend.length - 1 ? "Latest" : "Check-in") +
                " · " +
                stamp(item.date)
              : name}
          </small>
          <div class="measureValue">
            <div class="big">
              {item ? <Matrix text={item.v.toFixed(1)} /> : "–"}
            </div>
            <span>{u}</span>
          </div>
          <div class="delta">
            {!item
              ? "No entries yet"
              : !previous
                ? "First entry"
                : (delta
                    ? (delta > 0 ? "▲ +" : "▼ −") +
                      Math.abs(delta).toFixed(1) +
                      " " +
                      (metric === "fat" ? "pts" : u)
                    : "No change") +
                  " since " +
                  stamp(previous.date)}
          </div>
        </div>
      </div>
      {trend.length > 1 ? (
        <section class="card plotCard">
          <div class="label">
            <h3>{name} trend</h3>
            <small>{trend.length} check-ins</small>
          </div>
          <HistoryChart
            points={trend}
            selected={index}
            pick={pick}
            unit={unit}
            name={name}
          />
          <small class="net">
            {moved === 0
              ? "Level"
              : (moved > 0 ? "Up " : "Down ") + unit(Math.abs(moved))}{" "}
            since {stamp(trend[0].date)}
          </small>
        </section>
      ) : (
        <small>Save two {name.toLowerCase()} entries to see a trend.</small>
      )}
      <div class="entry" ref={form}>
        <div class="label">
          <h3>{mine ? "Edit check-in" : "New check-in"}</h3>
          <label class="checkinDate">
            <Calendar size={16} />
            {fullDate(date)}
            <input
              type="date"
              aria-label="Check-in date"
              min={LEAD}
              max={END}
              value={date}
              disabled={saving}
              onChange={(e) => {
                changeDay(e.currentTarget.value);
                e.currentTarget.value = date;
              }}
            />
          </label>
        </div>
        <form key={JSON.stringify([date, mine])} onSubmit={submit} noValidate>
          <div class="fields">
            {fields.map(([k, title, suffix]) => {
              const last = before(k),
                diff =
                  last && values[k] !== ""
                    ? rounded(+values[k] - +last[k])
                    : null;
              return (
                <label key={k}>
                  {title} <small>{suffix}</small>
                  <input
                    aria-label={title + " in " + suffix}
                    value={values[k]}
                    type="number"
                    step="any"
                    inputMode="decimal"
                    placeholder="–"
                    disabled={saving}
                    onInput={(e) =>
                      setValues({ ...values, [k]: e.currentTarget.value })
                    }
                  />
                  <small>
                    {!last
                      ? "First entry"
                      : diff == null
                        ? "Last " + last[k]
                        : diff === 0
                          ? "No change"
                          : (diff > 0 ? "+" : "−") +
                            Math.abs(diff) +
                            " since " +
                            stamp(last.date)}
                  </small>
                </label>
              );
            })}
          </div>
          {error && (
            <p class="err" role="alert">
              {error}
            </p>
          )}
          <button type="submit" class="primary" disabled={!changed || saving}>
            <Check size={19} />
            {mine ? (changed ? "Update check-in" : "Saved") : "Save check-in"}
          </button>
        </form>
      </div>
      {!!shown.length && (
        <section class="card history">
          <div class="label">
            <h3>History</h3>
            {shown.length > 4 && (
              <button onClick={() => setAll(!all)}>
                {all ? "Show fewer" : "View all"}
              </button>
            )}
          </div>
          {shown.slice(0, all ? undefined : 4).map((m) => (
            <button
              class="past"
              key={m.date}
              aria-label={"Edit " + fullDate(m.date) + ", " + bodyText(m)}
              onClick={() => {
                changeDay(m.date);
                scrollTo(form.current);
              }}
            >
              <span>{stamp(m.date)}</span>
              <small>{bodyText(m)}</small>
              <ChevronRight size={16} />
            </button>
          ))}
        </section>
      )}
    </section>
  );
}
