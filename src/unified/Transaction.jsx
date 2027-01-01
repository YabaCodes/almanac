import { useRef, useState } from "preact/hooks";
import { Glyph } from "./Glyph.jsx";

// Keep the real form control and its range/step validation. Keypad input
// bubbles through the same handlers as a hardware keyboard or paste.
export function Transaction({ value, set, label = "Amount · NT$", children }) {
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
      <label class="txnAmount">
        <small>NT$</small>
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
          style={{
            width: Math.max(1, String(value).length) + 0.6 + "ch",
            fontSize: String(value).length > 7 ? "10cqw" : "13cqw",
          }}
          onInput={(e) => {
            first(false);
            set(e.target.value);
          }}
        />
      </label>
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
