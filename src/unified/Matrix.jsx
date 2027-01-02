import { createContext } from "preact";
import { memo } from "preact/compat";
import { useContext } from "preact/hooks";

export const Pearl = createContext(false);
const font = [
  "01110 10001 10001 10001 10001 10001 01110",
  "00100 01100 00100 00100 00100 00100 01110",
  "01110 10001 00001 00010 00100 01000 11111",
  "11110 00001 00001 01110 00001 00001 11110",
  "00010 00110 01010 10010 11111 00010 00010",
  "11111 10000 10000 11110 00001 00001 11110",
  "01110 10000 10000 11110 10001 10001 01110",
  "11111 00001 00010 00100 01000 01000 01000",
  "01110 10001 10001 01110 10001 10001 01110",
  "01110 10001 10001 01111 00001 00001 01110",
];
const sym = {
  ":": "0 1 1 0 1 1 0",
  "/": "00001 00001 00010 00100 01000 10000 10000",
  h: "1000 1000 1010 1101 1001 1001 1001",
  m: "00000 00000 11010 10101 10101 10101 10101",
  " ": "0 0 0 0 0 0 0",
};

sym["."] = "0 0 0 0 0 0 1";
// Two paths per readout, regardless of digit count. Fall back to text for
// unsupported units and keep the accessible value in both appearances.
function dot(x, y, r) {
  return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
}
export const Matrix = memo(({ text, children }) => {
  const pearl = useContext(Pearl);
  if (!pearl) return children ?? text;
  let w = 0,
    on = [],
    off = [];
  for (const ch of String(text).replace(" min", "m")) {
    const glyph = font[ch] || sym[ch];
    if (!glyph) return children ?? text;
    const rows = glyph.split(" ");
    rows.forEach((line, j) =>
      [...line].forEach((v, i) => {
        if (ch !== " ")
          (v === "1" ? on : off).push(
            dot(w + 5 + 10 * i, 5 + j * 10, v === "1" ? 3.91 : 1.36),
          );
      }),
    );
    w += rows[0].length * 10 + 12;
  }
  return (
    <svg
      class="pm-digits"
      viewBox={"0 0 " + (w - 12) + " 70"}
      width={(w - 12) / 70 + "em"}
      height="1em"
      aria-label={String(text)}
      role="img"
      fill="currentColor"
    >
      <path d={off.join("")} opacity=".24" />
      <path d={on.join("")} />
    </svg>
  );
});
export const GridInk = memo(({ n, max }) => {
  const pearl = useContext(Pearl);
  if (!pearl || max <= 0) return null;
  const count = Math.min(240, Math.max(0, Math.round((n * 240) / max)));
  const paths = [[], [], []];
  for (let i = 0; i < 240; i++)
    paths[i >= count ? 0 : i === count - 1 ? 2 : 1].push(
      dot(6 + Math.floor(i / 8) * 12, 6 + (i % 8) * 12, i < count ? 4.46 : 1.7),
    );
  return (
    <svg
      width="360"
      height="96"
      viewBox="0 0 360 96"
      class="pm-grid"
      aria-hidden="true"
    >
      {paths.map((path, i) => (
        <path
          d={path.join("")}
          fill={["#92989b", "currentColor", "var(--red)"][i]}
        />
      ))}
    </svg>
  );
});
