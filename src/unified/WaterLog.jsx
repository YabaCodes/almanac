import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { value } from "./domain.js";
import glass from "./water-glass.svg?raw";
import { Glyph } from "./Glyph.jsx";
import { Matrix } from "./Matrix.jsx";
const fmt = (n) => n.toLocaleString("en-US");
const markup = { __html: glass };
export function WaterLog({ total, goal, date, step, history, edit }) {
  const cup = useRef(),
    level = useRef(Math.min(1, total / goal));
  const [last, setLast] = useState(() => history.get(date));
  const undo = last?.total === total && last.servings.at(-1);
  const sizes = [150, step === 150 || step === 500 ? 250 : step, 500];
  useLayoutEffect(() => {
    const select = (s) => cup.current.querySelector(s);
    const liquid = select(".liquid"),
      rim = select(".surface"),
      glint = select(".glint");
    function draw(f, slope = 0) {
      level.current = f;
      const y = 198 - 161 * f;
      liquid.setAttribute("transform", "translate(0 " + y + ")");
      liquid.style.opacity = Math.min(1, 25 * f);
      rim.setAttribute("rx", 47 + 11 * f);
      for (const part of [rim, glint])
        part.setAttribute("transform", "rotate(" + slope * 3.6 + " 87 0)");
    }
    const next = Math.min(total / goal, 1),
      start = level.current;
    if (
      matchMedia("(prefers-reduced-motion:reduce)").matches ||
      start === next
    ) {
      draw(next);
      return;
    }
    const begin = performance.now();
    let frame;
    function tick(now) {
      const t = Math.min(1, Math.max(0, (now - begin) / 860)),
        a = Math.min(1, t * 1.9);
      draw(
        start + (next - start) * a * a * (3 - 2 * a),
        Math.sin(t * 3.8 * Math.PI) *
          Math.sin(Math.PI * t) *
          (next > start ? 1 : -1),
      );
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    draw(start);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [total, goal]);
  async function adjust(n) {
    // Resolve against the queued edit's current total, including rapid taps.
    // Only undo known servings from this workspace session and this date.
    let next;
    const saved = await edit((x) => {
      const current = value(x, date, "water");
      const previous = history.get(date);
      const servings =
        previous?.total === current ? [...previous.servings] : [];
      if (n > 0) servings.push(n);
      else n = -(servings.pop() ?? step);
      const water = Math.max(0, current + n);
      const checks = (x.checks[date] ??= {});
      checks.water = water;
      next = { total: water, servings };
    });
    if (saved) {
      history.set(date, next);
      setLast(next);
    }
  }
  return (
    <div class="waterLog">
      <div class="amount-row">
        <div class="readout" aria-live="polite" aria-atomic="true">
          <div
            class="amount"
            style={{
              fontSize: total >= 10000 ? "clamp(30px,11.8cqw,48px)" : undefined,
            }}
          >
            <Matrix text={String(total)}>{fmt(total)}</Matrix>
            <span>ml</span>
          </div>
          <div class="goal">of {fmt(goal)} ml</div>
          <div class="left">
            <Glyph name={total >= goal ? "tick" : "water"} size={18} />
            {total === goal
              ? "Goal reached"
              : fmt(Math.abs(goal - total)) +
                (total > goal ? " ml over" : " ml left")}
          </div>
        </div>
        <div class="vessel" ref={cup} dangerouslySetInnerHTML={markup} />
      </div>
      <div class="servings">
        <button
          type="button"
          disabled={!total}
          aria-label={
            undo
              ? "Undo " + undo + " ml"
              : "Remove " + Math.min(step, total) + " ml"
          }
          onClick={() => adjust(-step)}
        >
          <svg
            width="21"
            height="21"
            viewBox="0 0 24 24"
            stroke="currentColor"
            fill="none"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path
              d={
                undo ? "M9 4L3 10L9 16M3 10H14A6 6 0 0 1 20 16V18" : "M5 12H19"
              }
            />
          </svg>
        </button>
        {sizes.map((n) => (
          <button
            type="button"
            key={n}
            class={n === step ? "normal" : ""}
            onClick={() => adjust(n)}
          >
            + {n} ml
          </button>
        ))}
      </div>
    </div>
  );
}
