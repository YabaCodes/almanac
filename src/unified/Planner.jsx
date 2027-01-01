import { useState } from "preact/hooks";
import { adjustable, allocation, planDraft } from "./planner.js";
import { Glyph, symbol } from "./Glyph.jsx";
import { annual, utility, parent } from "./groups.js";
import { Eye } from "lucide-preact";

export function Planner({ env, Form, nt, itemTitle }) {
  const { s, date, commit, showMoney, reveal } = env;
  const [base] = useState(() => allocation(s, date));
  const [changes, set] = useState({});
  const [minimum, protect] = useState();
  const [forward, carry] = useState(false);
  const [section, pick] = useState("Flexible");
  const preview = planDraft(s, date, changes, minimum, forward);
  const { m, protectedAmount, left, error, excess } = preview;
  const a = m.plan;
  const sections = ["Flexible", "Fixed bills", "Reserves"];
  const sectionFor = (l) =>
    l.ruleType === "cap" ? 0 : l.ruleType === "fixed" ? 1 : 2;
  const icons = {
    food: "food",
    transport: "transit",
    household: "bag",
    "dating-social": "speak",
    rent: "home",
    wifi: "wifi",
    sim: "phone",
    gas: "power",
    water: "water",
    clothing: "shirt",
    gifts: "gift",
    learning: "study",
    medical: "med",
    gym: "Train",
  };
  const changed = Object.keys(changes).length > 0 || minimum !== undefined;
  function update(line, v) {
    const copy = { ...changes };
    if (v !== "" && +v === line.budgetAmount) delete copy[line.id];
    else copy[line.id] = v;
    set(copy);
  }
  function save() {
    return commit((x) => {
      const next = planDraft(x, date, changes, minimum, forward);
      if (next.error) throw Error(next.error);
      x.budgets = next.budgets;
      if (minimum !== undefined) x.prefs.savingsFloor = next.floors;
    }, "Budget updated");
  }
  const row = (label, value) => (
    <div class="spread">
      <span>{label}</span>
      <b>{nt(value)}</b>
    </div>
  );
  if (!showMoney)
    return (
      <button class="solid" type="button" onClick={reveal}>
        <Eye size={18} />
        Show plan amounts
      </button>
    );
  return (
    <Form
      submit={save}
      label={
        <>
          <Glyph name="tick" size={18} /> Save plan
        </>
      }
      disabled={!changed || !!error}
    >
      <div class="room" aria-live="polite" data-over={!!error}>
        <div class="spread">
          <span>{left < 0 ? "Over budget" : "Available to assign"}</span>
          <small>
            {m.salary ? "Income" : "Forecast"} {nt(a.salary)}
          </small>
        </div>
        <div class="spread">
          <h2>
            {Math.abs(left).toLocaleString("en-US")}
            <small> NT$</small>
          </h2>
          <small>
            <Glyph name="secure" size={14} />
            {protectedAmount.toLocaleString("en-US")} protected
          </small>
        </div>
        <div class="allocationStrip">
          {[
            a.tithe,
            a.fixed + a.sinking + a.buffer,
            protectedAmount,
            a.caps,
            excess,
          ].map((v, i) => (
            <i
              key={i}
              style={{
                width: (100 * v) / Math.max(1, a.salary, a.salary - left) + "%",
              }}
            />
          ))}
        </div>
        {error && <small role="alert">{error}</small>}
      </div>
      <div class="planTabs" style={{ "--index": sections.indexOf(section) }}>
        {sections.map((name) => (
          <button
            type="button"
            aria-pressed={section === name}
            onClick={() => pick(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <div class="limitScroll" key={section}>
        <p>
          {section === "Flexible"
            ? "Drag a slider or enter the full monthly limit."
            : section === "Fixed bills"
              ? "Utility changes apply to this month only."
              : "Saving a plan leaves money in your accounts."}
        </p>
        {section === "Reserves" && (
          <>
            {" "}
            <div class="planTotals">
              {row(m.salary ? "Recorded salary" : "Expected salary", a.salary)}
              {row("Tithe", a.tithe)}
              {row("Fixed bills", a.fixed)}
              {row("Buffer and sinking funds", a.buffer + a.sinking)}
              {row("Flexible limits", a.caps)}
              {excess > 0 && row("Outside monthly limits", excess)}
              {row("Protected savings", protectedAmount)}
            </div>
            <label class="spread">
              Savings minimum
              <input
                type="number"
                inputMode="numeric"
                min="0"
                required
                value={minimum ?? base.floor}
                onInput={(e) => protect(e.target.value)}
              />
            </label>
            <small>
              {nt(m.actualSaved)} already set aside counts toward this month’s
              minimum. Saving the plan never moves money.
            </small>
            {left > 0 && (
              <button
                type="button"
                class="pill"
                onClick={() => protect(protectedAmount + left)}
              >
                Protect remaining {nt(left)}
              </button>
            )}
          </>
        )}
        {base.m.lines
          .filter(
            (l) => adjustable(l) && sectionFor(l) === sections.indexOf(section),
          )
          .map((l) => {
            const v = changes[l.id] ?? l.budgetAmount;
            const min = l.actual || 0,
              max = Math.max(
                l.budgetAmount * 2,
                Math.ceil(a.salary / 4),
                +v,
                min + 1,
              );
            return (
              <div class="planLimit" key={l.id}>
                <label>
                  <Glyph name={icons[l.id] || symbol(parent(l).id)} size={18} />
                  <span>
                    {itemTitle(l)}
                    <small>
                      {nt(l.actual)} spent
                      {utility[l.id]
                        ? " · This bill only"
                        : annual[l.id]
                          ? " · Monthly share"
                          : ""}
                    </small>
                  </span>
                  <input
                    type="number"
                    aria-label={itemTitle(l)}
                    required
                    inputMode="numeric"
                    min={min}
                    value={v}
                    onInput={(e) => update(l, e.target.value)}
                  />
                </label>
                {section === "Flexible" && (
                  <input
                    type="range"
                    aria-label={l.name + " limit"}
                    min={min}
                    max={max}
                    step="1"
                    value={v}
                    onInput={(e) => update(l, e.target.value)}
                    style={{
                      "--fill":
                        Math.max(0, ((+v - min) / (max - min)) * 100) + "%",
                    }}
                  />
                )}
              </div>
            );
          })}
      </div>
      <label class="spread planScope">
        Apply to
        <select
          aria-label="Apply changes to"
          value={forward ? "all" : "one"}
          onChange={(e) => carry(e.target.value === "all")}
        >
          <option value="one">This month</option>
          {m.p.slice(-2) !== "12" && (
            <option value="all">Through December</option>
          )}
        </select>
      </label>
      {forward && (
        <small>
          Only edited limits carry forward to open months. Utility bills and the
          savings minimum stay in {m.p}.
        </small>
      )}
    </Form>
  );
}
