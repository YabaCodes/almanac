import { Ripples } from "./Ripples.jsx";
import { useRef, useState } from "preact/hooks";
import { Glyph } from "./Glyph.jsx";

// Keep the real form control and its range/step validation. Keypad input
// bubbles through the same handlers as a hardware keyboard or paste.
export function Transaction({
  kind,
  source,
  destination,
  value,
  set,
  label = "Amount · NT$",
  children,
}) {
  // Allow for the currency prefix and the wider two-pool transfer. Fit up to
  // nine digits without moving the animation onto a second line.
  const amount = Number(value || 0);
  const digits = String(amount).length;
  const formatted = amount.toLocaleString("en-US");
  const size = Math.min(
    14,
    (kind === "move" ? 34 : 41) /
      (digits * 0.57 + (formatted.length - digits) * 0.2),
  );
  const ref = useRef(),
    [replace, first] = useState(true);
  function key(k) {
    const el = ref.current;
    const v =
      k === "C"
        ? ""
        : k === "del"
          ? el.value.slice(0, -1)
          : (replace ? "" : el.value) + k;
    if (v.length > 9) return;
    el.value = v;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
  return (
    <div class="txnEntry">
      <div class="txnHead">
        <label class="txnAmount">
          <small>NT$</small>
          <span
            class="txnNumber"
            style={{ fontSize: "min(" + size + "cqw,56px)" }}
          >
            <span class="moneyFigure" aria-hidden="true">
              {formatted}
            </span>
            <input
              ref={ref}
              type="number"
              step="1"
              min="1"
              max="999999999"
              inputMode="none"
              aria-label={label}
              value={value}
              required
              placeholder="0"
              onInput={(e) => {
                first(false);
                set(e.target.value);
              }}
            />
          </span>
        </label>
        <Ripples kind={kind} source={source} destination={destination} />
      </div>
      {children}
      <div class="txnKeys">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, "C", 0, "del"].map((k) => (
          <button
            type="button"
            key={k}
            onClick={() => key(k)}
            aria-label={
              k === "del" ? "Backspace" : k === "C" ? "Clear" : String(k)
            }
          >
            {k === "del" ? <Glyph name="del" size={24} /> : k}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Choice({ value, label, set, options, icon = "Money" }) {
  return (
    <label class="txnSelect">
      <Glyph name={icon} size={17} />
      {options.find(([k]) => k === value)?.[1] || label}
      <Glyph name="down" size={14} />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {options.map(([id, name]) => (
          <option value={id}>{name}</option>
        ))}
      </select>
    </label>
  );
}
export function More({ label, children, open = false }) {
  return (
    <details class="txnMore" open={open}>
      <summary>
        <Glyph name="note" size={17} />
        {label}
        <Glyph name="down" size={14} />
      </summary>
      <div class="stack">{children}</div>
    </details>
  );
}
