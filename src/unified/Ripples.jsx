import { useLayoutEffect, useRef } from "preact/hooks";
import { memo } from "preact/compat";

const ice = "#a4dfff",
  mint = "#8bf4d2";
function pool(x, y, s, hue, side) {
  return `<g transform="translate(${x} ${y}) scale(${s})" color="${hue}">
  <ellipse rx="88" ry="36" fill="url(#dawn-soft)" opacity=".46"/>
  <ellipse rx="64" ry="7.7" fill="url(#dawn-basin)" stroke="url(#dawn-edge)" stroke-width=".6"/>
  <ellipse rx="50" ry="5.3" fill="none" stroke="currentColor" stroke-opacity=".28" stroke-width=".65"/>
  <ellipse rx="34" ry="3.1" fill="url(#dawn-soft)" stroke="currentColor" stroke-opacity=".54" stroke-width=".8"/>
  <ellipse rx="57" ry="2" fill="url(#dawn-line)"/>
  <ellipse cy="6" rx="43" ry="12" fill="url(#dawn-soft)" opacity=".45"/>
  <path d="M-29 10Q2 11 28 10M-19 13H19M-12 16H12" stroke="url(#dawn-edge)" stroke-width="1.25" opacity=".58"/>
  <g class="wave ${side}" opacity="0"><ellipse rx="65" ry="8" fill="none" stroke="currentColor" stroke-width="1.5"/><ellipse rx="51" ry="6" fill="none" stroke="currentColor" stroke-width=".7"/></g>
 </g>`;
}
function draw(kind) {
  const move = kind === "move",
    gain = kind === "income";
  const dye = gain ? mint : ice,
    cx = move ? 110 : 76,
    cy = move ? 34 : 61;
  const arc = move
    ? "M43 91Q110 -23 177 91"
    : gain
      ? "M66 6Q126 12 129 78"
      : "M101 38Q121 15 148 10";
  const tip = move
    ? "M165 87L177 91L179 78"
    : gain
      ? "M121 69L129 78L136 68"
      : "M137 4L148 10L142 21";
  const y = gain ? 80 : 84;
  return {
    __html: `<svg viewBox="0 0 ${move ? 220 : 160} 120" aria-hidden="true" color="${dye}">
  <defs>
   <radialGradient id="dawn-soft"><stop stop-color="currentColor" stop-opacity=".8"/><stop offset=".46" stop-color="currentColor" stop-opacity=".32"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient>
   <radialGradient id="dawn-basin"><stop stop-color="#ecffff" stop-opacity=".78"/><stop offset=".5" stop-color="currentColor" stop-opacity=".35"/><stop offset="1" stop-color="currentColor" stop-opacity=".1"/></radialGradient>
   <linearGradient id="dawn-edge"><stop stop-color="currentColor" stop-opacity=".04"/><stop offset=".5" stop-color="#eeffff" stop-opacity=".85"/><stop offset="1" stop-color="currentColor" stop-opacity=".06"/></linearGradient>
   <radialGradient id="dawn-line"><stop stop-color="white"/><stop offset=".62" stop-color="currentColor" stop-opacity=".38"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient>
   <linearGradient id="dawn-route" x1="0" y1="${gain ? "0" : "1"}" x2="1" y2="${gain ? "1" : "0"}">
    <stop stop-color="${dye}" stop-opacity=".13"/><stop offset=".34" stop-color="${dye}" stop-opacity=".67"/><stop offset=".85" stop-color="${move ? mint : "#e5ffff"}"/><stop offset="1" stop-color="#efffff"/>
   </linearGradient>
   <linearGradient id="dawn-haze" x1=".2" y1="0" x2=".7" y2="1">
    <stop stop-color="currentColor" stop-opacity=".59"/><stop offset=".48" stop-color="currentColor" stop-opacity=".1"/><stop offset=".82" stop-color="currentColor" stop-opacity=".46"/><stop offset="1" stop-color="#ecffff" stop-opacity=".8"/>
   </linearGradient>
   <radialGradient id="dawn-lens" cx=".55" cy=".58" r=".62">
    <stop stop-color="#163146" stop-opacity=".05"/><stop offset=".6" stop-color="#092337" stop-opacity=".12"/><stop offset=".79" stop-color="currentColor" stop-opacity=".07"/><stop offset=".92" stop-color="#edffff" stop-opacity=".43"/><stop offset="1" stop-color="white" stop-opacity=".9"/>
   </radialGradient>
   <linearGradient id="dawn-rim" x1=".35" x2=".6" y1="0" y2="1"><stop stop-color="white"/><stop offset=".32" stop-color="currentColor" stop-opacity=".55"/><stop offset=".7" stop-color="currentColor" stop-opacity=".28"/><stop offset="1" stop-color="white"/></linearGradient>
   <clipPath id="dawn-surface"><path d="M-12 -30H235V${move ? 91 : y}H-12Z"/></clipPath>
  </defs>
  ${move ? pool(43, 91, 0.66, ice, "send") + pool(177, 91, 0.66, mint, "receive") : pool(cx, y, 1, dye, gain ? "receive" : "send")}
  <g fill="none" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" class="route">
   <path d="${arc}" stroke="url(#dawn-route)"/>
   <path d="${tip}" stroke="${move || gain ? "#cdffef" : "#e1f7ff"}"/>
  </g>
  ${move ? "" : '<g class="dawnDot" opacity="0"><circle r="10" fill="url(#dawn-soft)"/><circle r="2.75" fill="#efffff"/></g>'}
  <g clip-path="url(#dawn-surface)">
   <g transform="translate(${cx} ${cy})"><g class="dawnOrb">
    <g transform="scale(${move ? 0.6 : 1})">
     <circle r="59" fill="url(#dawn-soft)" opacity=".42"/>
     <circle r="36" fill="#1c3345"/>
     <circle r="36" fill="url(#dawn-haze)"/>
     <circle r="36" fill="url(#dawn-lens)" stroke="url(#dawn-rim)" stroke-width="1.4"/>
     <path d="M-32 -12A34.5 34.5 0 0 1 4 -34" fill="none" stroke="url(#dawn-edge)" stroke-width="2"/>
     <path d="M8 -9C4 -14 -8 -13 -8 -6C-8 1 8 -1 8 6C8 13 -3 14 -9 9M0 -16V-12M0 12V16" fill="none" stroke="#ecffff" stroke-width="3" stroke-linecap="round"/>
    </g>
   </g></g>
  </g>
  ${
    move
      ? ""
      : `<g transform="translate(${cx} ${y})">
    <ellipse rx="40" ry="11" fill="url(#dawn-soft)" opacity=".66"/>
    <ellipse rx="52" ry="2.1" fill="url(#dawn-line)"/>
    <path d="M-37 0Q0 4 37 0" fill="none" stroke="url(#dawn-edge)" stroke-width="1.4"/>
   </g>`
  }
 </svg>`,
  };
}
// Trusted static SVG. Build once per direction, never interpolate account or amount data.
const art = Object.fromEntries(
  ["expense", "income", "move"].map((k) => [k, draw(k)]),
);
const pos = (x, y, s = 1, opacity = 1) => ({
  transform: "translate(" + x + "px," + y + "px) scale(" + s + ")",
  opacity,
});
// Sample the same quadratic as the transfer arc. Return to its resting icon while invisible.
const flight = Array.from({ length: 25 }, (_, i) => {
  const t = i / 24;
  return pos(
    (t - 0.5) * 134,
    228 * (t - 0.5) ** 2,
    1 - 0.45 * (2 * t - 1) ** 4,
    Math.min(1, t * 12, (1 - t) * 12),
  );
});
export const Ripples = memo(function Ripples({ kind, source, destination }) {
  const node = useRef(),
    playing = useRef([]),
    initial = useRef(true);
  function stop() {
    playing.current.forEach((a) => a.cancel());
    playing.current = [];
  }
  function run(wait = 0) {
    stop();
    const root = node.current;
    if (
      !root ||
      !root.animate ||
      document.hidden ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    function play(
      q,
      frames,
      duration,
      delay = 0,
      easing = "cubic-bezier(.24,.64,.3,1)",
    ) {
      const el = root.querySelector(q);
      if (el)
        playing.current.push(
          el.animate(frames, {
            duration,
            delay: delay + wait,
            easing,
            fill: "backwards",
          }),
        );
    }
    if (kind === "move") {
      play(
        ".dawnOrb",
        [
          ...flight.map((f, i) => ({ ...f, offset: (0.72 * i) / 24 })),
          { ...pos(0, 6, 0.72, 0), offset: 0.78 },
          pos(0, 0),
        ],
        945,
        0,
        "cubic-bezier(.32,.2,.49,1)",
      );
    } else if (kind === "expense") {
      play(
        ".dawnOrb",
        [pos(-2, 45, 0.72, 0.1), pos(0, 6, 0.96), pos(0, -4), pos(0, 0)],
        670,
        0,
        "cubic-bezier(.28,.46,.33,1)",
      );
    } else {
      play(
        ".dawnOrb",
        [pos(-2, -35, 0.63, 0), pos(-1, -20, 0.8), pos(0, 5, 1.02), pos(0, 0)],
        685,
        0,
        "cubic-bezier(.32,.28,.38,1)",
      );
    }
    play(
      ".route",
      [{ opacity: 0.08 }, { opacity: 1 }],
      390,
      kind === "expense" ? 145 : 0,
    );
    if (kind !== "move") {
      const gain = kind === "income";
      const glint = Array.from({ length: 16 }, (_, i) => {
        const t = i / 15,
          u = 1 - t;
        return pos(
          gain
            ? 66 * u * u + 252 * u * t + 129 * t * t
            : 101 * u * u + 242 * u * t + 148 * t * t,
          gain
            ? 6 * u * u + 24 * u * t + 78 * t * t
            : 38 * u * u + 30 * u * t + 10 * t * t,
          1,
          Math.min(1, t * 5, u * 5),
        );
      });
      play(".dawnDot", glint, gain ? 390 : 410, gain ? 0 : 196, "ease-in-out");
    }
    const wave = [
      { transform: "scale(.18)", opacity: 0 },
      { transform: "scale(.52)", opacity: 0.95, offset: 0.35 },
      { transform: "scale(1.18)", opacity: 0 },
    ];
    play(".send", wave, 620, 45);
    play(".receive", wave, 525, kind === "move" ? 392 : 225);
  }
  useLayoutEffect(() => {
    const root = node.current;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const abort = () => {
      if (media.matches || document.hidden) stop();
    };
    media.addEventListener("change", abort);
    document.addEventListener("visibilitychange", abort);
    const sheet = root.closest("dialog");
    const closing = new MutationObserver(() => {
      if (sheet.hasAttribute("data-closing")) stop();
    });
    if (sheet)
      closing.observe(sheet, {
        attributes: true,
        attributeFilter: ["data-closing"],
      });
    run(initial.current ? 320 : 0);
    initial.current = false;
    return () => {
      stop();
      closing.disconnect();
      media.removeEventListener("change", abort);
      document.removeEventListener("visibilitychange", abort);
    };
  }, [source, destination, kind]);
  return (
    <button
      ref={node}
      type="button"
      class={"dawnRipple " + kind}
      onClick={() => run()}
      aria-label={
        "Replay " + (kind === "move" ? "transfer" : kind) + " animation"
      }
      dangerouslySetInnerHTML={art[kind]}
    />
  );
});
