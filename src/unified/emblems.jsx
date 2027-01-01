import { Glyph, symbol } from "./Glyph.jsx";
import { createContext } from "preact";
import { useContext, useRef } from "preact/hooks";

// Set to true inside the Obsidian Dark theme; Light mode keeps the original
// warm enamel medallions untouched.
export const EmblemTheme = createContext(false);

function GlassGlyph({ kind }) {
  return (
    <span class="glassGlyph" aria-hidden="true">
      <Glyph name={symbol(kind)} size={19} />
    </span>
  );
}
let orbSeq = 0;

// Enamel illustrations (Light theme): the nine sections of the spending ledger,
// and the emblems a goal can carry.
const palette = {
  food: ["#fde8ca", "#863e29", "#ed8650", "#648654"],
  home: ["#dcefe5", "#21594f", "#59ac93", "#f2ae60"],
  care: ["#f5deeb", "#723758", "#d886a4", "#f1bc63"],
  health: ["#fbe2db", "#89352f", "#ef7367", "#6aa78e"],
  travel: ["#dbeaf8", "#2a506d", "#75a9d5", "#ef9559"],
  study: ["#e8e4fa", "#4f487c", "#9990d1", "#f4b45f"],
  family: ["#fbebc7", "#7b4824", "#e7a447", "#db7260"],
  faith: ["#dbeeed", "#205c5d", "#57a6a1", "#f1b34b"],
  other: ["#e6edd4", "#405b34", "#97b362", "#dfa159"],
};

// Direction B (Obsidian Dark): calibrated jewel accents [coreHex, softHighlight].
const orbAccents = {
  amber: ["#f5b562", "#ffe0ad"],
  cyan: ["#60def5", "#c2f4ff"],
  mint: ["#6ef2b2", "#c9ffe4"],
  coral: ["#ff8b78", "#ffc8be"],
  rose: ["#f099c4", "#ffd1e7"],
  violet: ["#a9a2ff", "#d8d4ff"],
  teal: ["#68efd8", "#c4fff4"],
  peach: ["#ff9e78", "#ffd1be"],
  silver: ["#9cd6e8", "#d6f2fa"],
};

const budgetOrbAccent = {
  food: orbAccents.amber,
  home: orbAccents.cyan,
  care: orbAccents.rose,
  health: orbAccents.mint,
  travel: orbAccents.cyan,
  study: orbAccents.violet,
  family: orbAccents.peach,
  faith: orbAccents.teal,
  other: orbAccents.silver,
};

const goalOrbAccent = {
  scripture: orbAccents.amber,
  books: orbAccents.violet,
  strength: orbAccents.mint,
  run: orbAccents.cyan,
  language: orbAccents.cyan,
  certificate: orbAccents.amber,
  summit: orbAccents.mint,
  rocket: orbAccents.coral,
  globe: orbAccents.cyan,
  family: orbAccents.peach,
  shop: orbAccents.amber,
  savings: orbAccents.mint,
  sprout: orbAccents.mint,
  target: orbAccents.cyan,
};

// Recessed obsidian sphere with Direction B's signature glowing bottom-right
// curved crescent rim and crisp dual-pass optical bloom.
function OrbMedal({ accent: [hex, soft], children, bare }) {
  const idRef = useRef(null);
  if (!idRef.current) idRef.current = "ob" + ++orbSeq;
  const u = idRef.current;
  return (
    <svg
      class={bare ? "orbglyph" : "medal orbmedal"}
      viewBox={bare ? "13 13 28 28" : "0 0 54 54"}
      aria-hidden="true"
    >
      <defs>
        <filter
          id={`${u}-bl`}
          x="-55%"
          y="-55%"
          width="210%"
          height="210%"
          color-interpolation-filters="sRGB"
        >
          <feGaussianBlur in="SourceGraphic" stdDeviation="3.1" result="w" />
          <feColorMatrix
            in="w"
            type="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 .62 0"
            result="ws"
          />
          <feGaussianBlur in="SourceGraphic" stdDeviation="0.95" result="t" />
          <feMerge>
            <feMergeNode in="ws" />
            <feMergeNode in="t" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <radialGradient id={`${u}-ob`} cx=".45" cy=".38" r=".68">
          <stop offset="0%" stop-color="#0b1a24" />
          <stop offset="70%" stop-color="#050e15" />
          <stop offset="100%" stop-color="#03080c" />
        </radialGradient>
        <linearGradient id={`${u}-cr`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color={hex} stop-opacity="0" />
          <stop offset="45%" stop-color={hex} stop-opacity=".86" />
          <stop offset="100%" stop-color={soft} stop-opacity="1" />
        </linearGradient>
        <linearGradient id={`${u}-tn`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color={hex} stop-opacity=".2" />
          <stop offset="100%" stop-color={hex} stop-opacity=".03" />
        </linearGradient>
      </defs>
      {!bare && (
        <>
          <circle
            cx="27"
            cy="27"
            r="24.6"
            fill={`url(#${u}-ob)`}
            stroke="rgba(210,244,255,.15)"
            strokeWidth="1"
          />
          <path
            d="M 48.2 14.5 A 24.6 24.6 0 0 1 20 50.6"
            fill="none"
            stroke={`url(#${u}-cr)`}
            strokeWidth="1.85"
            strokeLinecap="round"
            filter={`url(#${u}-bl)`}
          />
        </>
      )}
      {children(u, hex, soft)}
    </svg>
  );
}

const dotHalo = (
  <circle
    class="halo"
    cx="27"
    cy="27"
    r="18.2"
    fill="none"
    stroke="#c8ecf7"
    strokeOpacity=".18"
    strokeWidth="1"
    strokeDasharray="1 3.6"
  />
);

function renderBudgetOrb(kind, u, hex) {
  const tn = `url(#${u}-tn)`,
    bl = `url(#${u}-bl)`;
  switch (kind) {
    case "food":
      return (
        <>
          <path
            d="M18.2 16.5 V22.4 C18.2 24.4 19.5 25.5 21.2 25.5 C22.9 25.5 24.2 24.4 24.2 22.4 V16.5 M21.2 16.5 V37.8"
            fill="none"
            stroke="#edf7fa"
            strokeWidth="1.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M33.6 37.8 V16.5 C30.4 17 29.2 20.2 29.2 25.2 V28 H33.6"
            fill={tn}
            stroke="#edf7fa"
            strokeWidth="1.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M33.6 16.5 C30.8 17 29.6 19.8 29.3 24.2"
            fill="none"
            stroke={hex}
            strokeWidth="1.65"
            strokeLinecap="round"
            filter={bl}
          />
        </>
      );
    case "home":
      return (
        <>
          <path
            d="M15.2 26.2 L27 16 L38.8 26.2"
            fill="none"
            stroke="#edf7fa"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M18.5 24 V36.8 H35.5 V24"
            fill={tn}
            stroke="#edf7fa"
            strokeOpacity=".9"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M24.2 36.8 V30.4 A2.8 2.8 0 0 1 29.8 30.4 V36.8"
            fill="none"
            stroke={hex}
            strokeWidth="1.7"
            strokeLinecap="round"
            filter={bl}
          />
        </>
      );
    case "care":
      return (
        <>
          {dotHalo}
          <path
            d="M27 15.8 L30.2 23.8 L38.2 27 L30.2 30.2 L27 38.2 L23.8 30.2 L15.8 27 L23.8 23.8 Z"
            fill={tn}
            stroke="#edf7fa"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="27" cy="27" r="2.6" fill={hex} filter={bl} />
        </>
      );
    case "health":
      return (
        <>
          {dotHalo}
          <path
            d="M24.2 17.8 H29.8 A1.6 1.6 0 0 1 31.4 19.4 V22.6 H34.6 A1.6 1.6 0 0 1 36.2 24.2 V29.8 A1.6 1.6 0 0 1 34.6 31.4 H31.4 V34.6 A1.6 1.6 0 0 1 29.8 36.2 H24.2 A1.6 1.6 0 0 1 22.6 34.6 V31.4 H19.4 A1.6 1.6 0 0 1 17.8 29.8 V24.2 A1.6 1.6 0 0 1 19.4 22.6 H22.6 V19.4 A1.6 1.6 0 0 1 24.2 17.8 Z"
            fill={tn}
            stroke="#edf7fa"
            strokeOpacity=".9"
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          <path
            d="M27 22.6 V31.4 M22.6 27 H31.4"
            fill="none"
            stroke={hex}
            strokeWidth="2"
            strokeLinecap="round"
            filter={bl}
          />
        </>
      );
    case "travel":
      return (
        <>
          <circle
            cx="27"
            cy="27"
            r="14.5"
            fill="none"
            stroke="#c8ecf7"
            strokeOpacity=".24"
            strokeWidth="1.1"
            strokeDasharray="1.4 3.4"
          />
          <path
            d="M18.5 35.5 L34.8 19.2"
            stroke={hex}
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeDasharray="2 3"
            filter={bl}
          />
          <path
            d="M36.5 17.5 L29.2 34.8 L26.5 27.5 L19.2 24.8 Z"
            fill={tn}
            stroke="#edf7fa"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="36.5" cy="17.5" r="1.7" fill={hex} filter={bl} />
        </>
      );
    case "study":
      return (
        <>
          <rect
            x="16.2"
            y="18.2"
            width="21.6"
            height="14.4"
            rx="2.6"
            fill={tn}
            stroke="#edf7fa"
            strokeWidth="1.5"
          />
          <path
            d="M13.5 35.6 H40.5"
            stroke="#edf7fa"
            strokeOpacity=".85"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M22.5 23.4 L20.2 25.4 L22.5 27.4 M31.5 23.4 L33.8 25.4 L31.5 27.4 M28.2 22.6 L25.8 28.2"
            fill="none"
            stroke={hex}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter={bl}
          />
        </>
      );
    case "family":
      return (
        <>
          <circle
            cx="21.8"
            cy="21.2"
            r="3"
            fill="none"
            stroke="#edf7fa"
            strokeWidth="1.5"
          />
          <circle
            cx="32.2"
            cy="21.2"
            r="3"
            fill="none"
            stroke="#edf7fa"
            strokeWidth="1.5"
          />
          <path
            d="M15.8 34.6 C16.2 29.8 18.8 27.4 21.8 27.4 C24.8 27.4 27.4 29.8 27.8 34.6"
            fill="none"
            stroke="#edf7fa"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M26.2 34.6 C26.6 29.8 29.2 27.4 32.2 27.4 C35.2 27.4 37.8 29.8 38.2 34.6"
            fill="none"
            stroke="#edf7fa"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M22.8 35.4 C24.2 37.2 29.8 37.2 31.2 35.4"
            fill="none"
            stroke={hex}
            strokeWidth="1.75"
            strokeLinecap="round"
            filter={bl}
          />
          <circle cx="27" cy="26.2" r="1.8" fill={hex} filter={bl} />
        </>
      );
    case "faith":
      // Giving: two cupped open palms cradling a small glowing heart above.
      return (
        <>
          <path
            d="M25.6 37.8 C19.6 37.5 15.6 33.8 14.8 28.6 C14.6 27.3 16.1 26.6 17.2 27.5 L20.4 30.2 C21.8 29.6 23.4 30.5 24.2 32.2 L25.6 37.8 Z"
            fill={tn}
            stroke="#edf7fa"
            strokeOpacity=".92"
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M28.4 37.8 C34.4 37.5 38.4 33.8 39.2 28.6 C39.4 27.3 37.9 26.6 36.8 27.5 L33.6 30.2 C32.2 29.6 30.6 30.5 29.8 32.2 L28.4 37.8 Z"
            fill={tn}
            stroke="#edf7fa"
            strokeOpacity=".92"
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M18.4 31.4 C20 33.2 22 34.4 24.2 35.1 M35.6 31.4 C34 33.2 32 34.4 29.8 35.1"
            fill="none"
            stroke="#edf7fa"
            strokeOpacity=".42"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
          <path
            d="M27 25.8 C27 25.8 21.8 22.6 21.8 19.4 C21.8 17.7 23.1 16.6 24.6 16.6 C25.7 16.6 26.5 17.2 27 18.2 C27.5 17.2 28.3 16.6 29.4 16.6 C30.9 16.6 32.2 17.7 32.2 19.4 C32.2 22.6 27 25.8 27 25.8 Z"
            fill={hex}
            fillOpacity=".3"
            stroke={hex}
            strokeWidth="1.55"
            strokeLinejoin="round"
            filter={bl}
          />
        </>
      );
    default:
      return (
        <>
          <rect
            x="16.5"
            y="16.5"
            width="8.6"
            height="8.6"
            rx="2.4"
            fill="none"
            stroke="#edf7fa"
            strokeWidth="1.5"
          />
          <rect
            x="28.9"
            y="16.5"
            width="8.6"
            height="8.6"
            rx="2.4"
            fill={tn}
            stroke={hex}
            strokeWidth="1.55"
            filter={bl}
          />
          <rect
            x="16.5"
            y="28.9"
            width="8.6"
            height="8.6"
            rx="2.4"
            fill="none"
            stroke="#edf7fa"
            strokeWidth="1.5"
          />
          <rect
            x="28.9"
            y="28.9"
            width="8.6"
            height="8.6"
            rx="2.4"
            fill="none"
            stroke="#edf7fa"
            strokeOpacity=".7"
            strokeWidth="1.5"
          />
        </>
      );
  }
}

function renderGoalOrb(kind, u, hex) {
  const tn = `url(#${u}-tn)`,
    bl = `url(#${u}-bl)`;
  switch (kind) {
    case "scripture":
      return (
        <>
          <rect
            x="18.2"
            y="15.8"
            width="17.6"
            height="22.4"
            rx="2.6"
            fill={tn}
            stroke="#edf7fa"
            strokeWidth="1.5"
          />
          <path
            d="M21.8 15.8 V38.2"
            stroke="#edf7fa"
            strokeOpacity=".45"
            strokeWidth="1.2"
          />
          <path
            d="M28.8 21.8 V31.4 M25.4 25.2 H32.2"
            stroke={hex}
            strokeWidth="1.8"
            strokeLinecap="round"
            filter={bl}
          />
        </>
      );
    case "books":
      return (
        <>
          <rect
            x="16.2"
            y="18.2"
            width="5.2"
            height="18.4"
            rx="1.4"
            fill="none"
            stroke="#edf7fa"
            strokeWidth="1.5"
          />
          <rect
            x="23.6"
            y="16.4"
            width="5.2"
            height="20.2"
            rx="1.4"
            fill={tn}
            stroke={hex}
            strokeWidth="1.55"
            filter={bl}
          />
          <path
            d="M31 18.8 L35.8 17.6 L39.2 35.4 L34.4 36.6 Z"
            fill="none"
            stroke="#edf7fa"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </>
      );
    case "strength":
      return (
        <>
          {dotHalo}
          <path
            d="M16 27 H38"
            stroke="#edf7fa"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <path
            d="M19.5 21 V33 M34.5 21 V33"
            stroke={hex}
            strokeWidth="2.4"
            strokeLinecap="round"
            filter={bl}
          />
          <path
            d="M15.8 23.4 V30.6 M38.2 23.4 V30.6"
            stroke="#edf7fa"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </>
      );
    case "run":
      return (
        <>
          <circle cx="31.5" cy="17.2" r="2.3" fill={hex} filter={bl} />
          <path
            d="M22 22.8 L27.2 20.6 L30.2 23.6 L35.4 22.8 M28.6 22.6 L25.6 29 L31.2 31.8 L30.2 37.8 M25.6 29 L20.4 33.4 L17.6 32.8"
            fill="none"
            stroke="#edf7fa"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M14.5 26 H19.2 M13.8 29.6 H17.8"
            stroke={hex}
            strokeWidth="1.45"
            strokeLinecap="round"
            filter={bl}
          />
        </>
      );
    case "language":
      return (
        <>
          <rect
            x="15.2"
            y="18.2"
            width="14.5"
            height="11.2"
            rx="3"
            fill="none"
            stroke="#edf7fa"
            strokeWidth="1.5"
          />
          <rect
            x="24.3"
            y="25.2"
            width="14.5"
            height="11.2"
            rx="3"
            fill="#050e15"
            stroke={hex}
            strokeWidth="1.55"
            filter={bl}
          />
          <path
            d="M19.2 23.8 H25.6 M28.2 30.8 H34.8"
            stroke="#edf7fa"
            strokeOpacity=".75"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
        </>
      );
    case "certificate":
      return (
        <>
          {dotHalo}
          <circle
            cx="27"
            cy="24.2"
            r="7.2"
            fill={tn}
            stroke="#edf7fa"
            strokeWidth="1.55"
          />
          <path
            d="M23.4 30.6 L21.8 38.2 L27 35.6 L32.2 38.2 L30.6 30.6"
            fill="none"
            stroke="#edf7fa"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M27 20.8 L28.1 23 L30.5 23.4 L28.8 25 L29.2 27.4 L27 26.2 L24.8 27.4 L25.2 25 L23.5 23.4 L25.9 23 Z"
            fill={hex}
            filter={bl}
          />
        </>
      );
    case "summit":
      return (
        <>
          <path
            d="M14.5 36.2 L25.4 18.2 L36.2 36.2 Z"
            fill={tn}
            stroke="#edf7fa"
            strokeWidth="1.55"
            strokeLinejoin="round"
          />
          <path
            d="M31.6 28.4 L34.6 23.8 L40.2 36.2 H34"
            fill="none"
            stroke="#edf7fa"
            strokeOpacity=".55"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M21 36.2 C22.5 32.5 25.5 30.5 25.4 25.2"
            fill="none"
            stroke={hex}
            strokeWidth="1.3"
            strokeDasharray="1.6 2.6"
            strokeLinecap="round"
          />
          <circle cx="25.4" cy="18.2" r="2.1" fill={hex} filter={bl} />
        </>
      );
    case "rocket":
      return (
        <>
          <path
            d="M35.8 18.2 C30.6 18.4 25.4 21 21.8 25.6 L28.4 32.2 C33 28.6 35.6 23.4 35.8 18.2 Z"
            fill={tn}
            stroke="#edf7fa"
            strokeWidth="1.55"
            strokeLinejoin="round"
          />
          <path
            d="M21.8 25.6 L17.6 26.4 L19.8 29.8 M28.4 32.2 L27.6 36.4 L24.2 34.2"
            fill="none"
            stroke="#edf7fa"
            strokeOpacity=".75"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="29.6" cy="24.4" r="1.7" fill={hex} filter={bl} />
          <path
            d="M16.2 37.8 L20.8 33.2"
            stroke={hex}
            strokeWidth="1.9"
            strokeLinecap="round"
            filter={bl}
          />
        </>
      );
    case "globe":
      return (
        <>
          <circle
            cx="27"
            cy="27"
            r="10.8"
            fill={tn}
            stroke="#edf7fa"
            strokeWidth="1.5"
          />
          <ellipse
            cx="27"
            cy="27"
            rx="4.6"
            ry="10.8"
            fill="none"
            stroke="#edf7fa"
            strokeOpacity=".45"
            strokeWidth="1.2"
          />
          <path
            d="M16.2 27 H37.8"
            stroke="#edf7fa"
            strokeOpacity=".45"
            strokeWidth="1.2"
          />
          <ellipse
            cx="27"
            cy="27"
            rx="15.5"
            ry="5.2"
            transform="rotate(-24 27 27)"
            fill="none"
            stroke={hex}
            strokeWidth="1.4"
            strokeDasharray="18 5 4 5"
            filter={bl}
          />
        </>
      );
    case "family":
      return (
        <>
          <path
            d="M15.2 26 L27 16 L38.8 26 V36.5 H15.2 Z"
            fill="none"
            stroke="#edf7fa"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M27 33.2 C27 33.2 22.4 30.4 22.4 27.6 C22.4 26.1 23.6 25 25 25 C25.9 25 26.6 25.6 27 26.4 C27.4 25.6 28.1 25 29 25 C30.4 25 31.6 26.1 31.6 27.6 C31.6 30.4 27 33.2 27 33.2 Z"
            fill={hex}
            fillOpacity=".35"
            stroke={hex}
            strokeWidth="1.5"
            strokeLinejoin="round"
            filter={bl}
          />
        </>
      );
    case "shop":
      return (
        <>
          <path
            d="M15.8 23.5 L18 17.5 H36 L38.2 23.5 H15.8 Z"
            fill={tn}
            stroke={hex}
            strokeWidth="1.55"
            strokeLinejoin="round"
            filter={bl}
          />
          <path
            d="M17.8 23.5 V36.5 H36.2 V23.5"
            fill="none"
            stroke="#edf7fa"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M24 36.5 V29.2 H30 V36.5"
            fill="none"
            stroke="#edf7fa"
            strokeOpacity=".8"
            strokeWidth="1.4"
          />
        </>
      );
    case "savings":
      return (
        <>
          {dotHalo}
          <path
            d="M16.5 33.5 L23.5 26.8 L28.2 30 L36.8 20.4"
            fill="none"
            stroke="#edf7fa"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M32.4 20.4 H36.8 V24.8"
            fill="none"
            stroke={hex}
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter={bl}
          />
          <circle cx="36.8" cy="20.4" r="2" fill={hex} filter={bl} />
        </>
      );
    case "sprout":
      return (
        <>
          <path
            d="M18.5 36.8 H35.5"
            stroke="#edf7fa"
            strokeOpacity=".55"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M27 36.4 V21.5"
            stroke="#edf7fa"
            strokeWidth="1.55"
            strokeLinecap="round"
          />
          <path
            d="M27 28 C21 28.4 18.6 24.4 18.8 20.6 C23.4 20.2 26.5 23.2 27 28 Z"
            fill={tn}
            stroke="#edf7fa"
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          <path
            d="M27 24.6 C27.8 19.2 31.4 17 35.6 17.4 C35.4 21.8 32.4 24.6 27 24.6 Z"
            fill={hex}
            fillOpacity=".28"
            stroke={hex}
            strokeWidth="1.55"
            strokeLinejoin="round"
            filter={bl}
          />
        </>
      );
    default:
      return (
        <>
          {dotHalo}
          <circle
            cx="27"
            cy="27"
            r="10.2"
            fill="none"
            stroke="#edf7fa"
            strokeWidth="1.5"
          />
          <circle
            cx="27"
            cy="27"
            r="5"
            fill={tn}
            stroke="#edf7fa"
            strokeOpacity=".7"
            strokeWidth="1.3"
          />
          <circle cx="27" cy="27" r="2.2" fill={hex} filter={bl} />
          <path
            d="M29.5 24.5 L37.8 16.2"
            stroke={hex}
            strokeWidth="1.75"
            strokeLinecap="round"
            filter={bl}
          />
        </>
      );
  }
}

// Marks the pillars and the tab bar need that the budget and goal sets do
// not hold, drawn in the same hand: pale line work, one accent that glows.
function renderExtraOrb(kind, u, hex) {
  const bl = `url(#${u}-bl)`,
    line = {
      fill: "none",
      stroke: "#edf7fa",
      strokeWidth: "1.65",
      strokeLinecap: "round",
      strokeLinejoin: "round",
    },
    lit = { ...line, stroke: hex, strokeWidth: "1.9", filter: bl };
  switch (kind) {
    case "sunrise":
      return (
        <>
          {dotHalo}
          <path d="M15.5 33.5 H38.5" {...line} />
          <path d="M20.5 38 H33.5" {...line} strokeOpacity=".55" />
          <path d="M20.6 33.5 A6.4 6.4 0 0 1 33.4 33.5" {...lit} />
          <path
            d="M27 17.2 V21 M16.9 22.6 L19.5 25.2 M37.1 22.6 L34.5 25.2"
            {...line}
          />
        </>
      );
    case "sun":
      return (
        <>
          <circle cx="27" cy="27" r="5.1" {...lit} />
          <path
            d="M27 15.4 V18.6 M27 35.4 V38.6 M15.4 27 H18.6 M35.4 27 H38.6 M18.8 18.8 L21.1 21.1 M32.9 32.9 L35.2 35.2 M35.2 18.8 L32.9 21.1 M21.1 32.9 L18.8 35.2"
            {...line}
          />
        </>
      );
    case "wallet":
      return (
        <>
          <path
            d="M17.5 21 V19.4 A2.6 2.6 0 0 1 20.1 16.8 H34.2 V21"
            {...line}
            strokeOpacity=".7"
          />
          <rect x="15.2" y="21" width="23.6" height="16.2" rx="3.2" {...line} />
          <path d="M38.8 26.2 H33.6 A2.9 2.9 0 0 0 33.6 32 H38.8" {...lit} />
          <circle cx="33.9" cy="29.1" r="0.9" fill={hex} />
        </>
      );
    case "map":
      return (
        <>
          <path
            d="M15.4 19.6 L23 16.6 L31 19.6 L38.6 16.6 V34.4 L31 37.4 L23 34.4 L15.4 37.4 Z"
            {...line}
          />
          <path d="M23 16.6 V34.4 M31 19.6 V37.4" {...lit} />
        </>
      );
  }
}
const orbGlyph = (set, kind, u, hex) =>
  set === "budget"
    ? renderBudgetOrb(kind, u, hex)
    : set === "goal"
      ? renderGoalOrb(kind, u, hex)
      : renderExtraOrb(kind, u, hex);
// A pillar on the focus map, by the scene it carries.
const pillarOrbs = {
  faith: ["extra", "sunrise", orbAccents.amber],
  wealth: ["goal", "savings", orbAccents.mint],
  health: ["budget", "health", orbAccents.teal],
  career: ["goal", "certificate", orbAccents.violet],
  family: ["budget", "family", orbAccents.peach],
  travel: ["goal", "globe", orbAccents.cyan],
};
export function PillarOrb({ kind }) {
  const [set, k, accent] = pillarOrbs[kind] || pillarOrbs.faith;
  return (
    <OrbMedal accent={accent}>{(u, hex) => orbGlyph(set, k, u, hex)}</OrbMedal>
  );
}
// A page's mark in the tab bar: the glyph alone, since the bar's own orb
// glides to the open page.
const navGlyphs = {
  Train: ["goal", "strength"],
  Money: ["extra", "wallet"],
  Today: ["extra", "sun"],
  Goals: ["goal", "target"],
  Life: ["extra", "map"],
};
export function NavGlyph({ name }) {
  const [set, k] = navGlyphs[name] || navGlyphs.Today;
  return (
    <OrbMedal accent={orbAccents.mint} bare>
      {(u, hex) => orbGlyph(set, k, u, hex)}
    </OrbMedal>
  );
}

export function Emblem({ kind, dark }) {
  const ctxDark = useContext(EmblemTheme);
  if (ctxDark === "glass") return <GlassGlyph kind={kind} />;
  if (dark ?? ctxDark) {
    return (
      <OrbMedal accent={budgetOrbAccent[kind] || orbAccents.silver}>
        {(u, hex) => renderBudgetOrb(kind, u, hex)}
      </OrbMedal>
    );
  }
  const colors = palette[kind] || palette.other,
    [, ink, tint, accent] = colors,
    cream = "#fffaf0";
  const art = {
    food: (
      <>
        <path d="M10 23q2-7 9-7 2-6 9-3 6-3 9 4 6 0 7 6" fill={cream} />
        <path d="M13 20q-4-4-3-9 8 0 11 6m-5-2 2-6" fill={accent} />
        <circle cx="29" cy="20" r="5" fill="#ffca58" />
        <path d="M11 24h33q-2 12-12 15H23Q13 36 11 24Z" fill={tint} />
        <path d="M12 28h30M22 39v3h11v-3M35 19l9-11M39 21l9-8" />
      </>
    ),
    home: (
      <>
        <path fill={cream} d="M14 24v17h26V24L27 12Z" />
        <path fill={tint} d="m9 24 18-15 18 15-3 4-15-12-15 12Z" />
        <path d="M19 41V29h8v12" fill={accent} />
        <path d="M32 28h4v5h-4z" fill={tint} />
        <path d="M9 41h37" />
        <path d="M41 38c-5-3 0-11 2-12 5 4 7 12-2 12Z" fill={tint} />
        <path d="M43 35v6" />
      </>
    ),
    care: (
      <>
        <path d="M13 20h27l3 21H10l3-21Z" fill={tint} />
        <path d="M17 20h18v21H17z" fill={cream} />
        <path d="M20 24V16a6 6 0 0 1 12 0v8" />
        <path d="M26 37q-10-6-5-9 3-2 5 1 2-3 5-1 5 3-5 9Z" fill={accent} />
      </>
    ),
    health: (
      <>
        <path d="M20 19v-5q0-3 3-3h8q3 0 3 3v5" fill={cream} />
        <rect x="9" y="17" width="36" height="24" rx="6" fill={tint} />
        <path d="M10 29h34" />
        <circle cx="27" cy="29" r="9" fill={cream} />
        <path d="M27 25v8m-4-4h8" strokeWidth="3.4" stroke={ink} />
      </>
    ),
    travel: (
      <>
        <path d="M9 37q16-8 27 1l-16 6Z" stroke="none" fill={tint} />
        <path d="m9 26 34-15-10 30-9-10-8 6 1-8Z" fill={cream} />
        <path fill={tint} d="M17 29 43 11 24 31l-8 6Z" />
        <path d="M43 11 21 28l3 3M33 41l-2-6" />
        <path d="M9 35q-5 8 6 9m24-8 5 2" strokeDasharray="2 3" />
      </>
    ),
    study: (
      <>
        <path d="M8 18v22q11-3 19 2 9-5 19-2V18Z" fill={tint} />
        <path
          fill={cream}
          d="M11 13q8-1 16 4 9-5 16-4v22q-9 0-16 5-6-5-16-5Z"
        />
        <path d="M27 17v23m-12-19 8 2m-8 3 7 2m-7 3 5 1" />
        <path d="M33 15v13l3-3 3 2V13Z" fill={accent} />
      </>
    ),
    family: (
      <>
        <path d="M27 25C11 15 20 5 27 13c7-8 16 2 0 12Z" fill={accent} />
        <circle cx="17" cy="25" r="6" fill={cream} />
        <circle cx="37" cy="25" r="6" fill={cream} />
        <path d="M7 41q1-11 10-11t10 11Zm20 0q1-11 10-11t10 11Z" fill={tint} />
        <circle cx="27" cy="31" r="5" fill={cream} />
        <path d="M19 43q1-8 8-8t8 8Z" fill={accent} />
      </>
    ),
    faith: (
      <>
        <path d="M26 27C5 14 18 4 26 13c9-9 21 2 0 14Z" fill={accent} />
        <path
          d="M10 30h9l5-2h10q4 2 0 5l9-5q5-2 4 3L31 42l-16-4h-5Z"
          fill={cream}
        />
        <path d="M26 34h6l2-1" />
        <rect x="7" y="28" width="9" height="13" rx="2" fill={tint} />
      </>
    ),
    other: (
      <>
        <path fill={accent} d="M11 20v-4L36 9l3 12Z" />
        <rect x="9" y="18" width="34" height="24" rx="5" fill={tint} />
        <path d="M11 24h31" />
        <path d="M45 27H34a5 5 0 0 0 0 10h11Z" fill={cream} />
        <circle fill={ink} cx="35" cy="32" r="1" />
        <path d="M14 37h8" strokeDasharray="2 3" />
      </>
    ),
  }[kind] || (
    <>
      <path fill={accent} d="M11 20v-4L36 9l3 12Z" />
      <rect x="9" y="18" width="34" height="24" rx="5" fill={tint} />
      <path d="M11 24h31" />
      <path d="M45 27H34a5 5 0 0 0 0 10h11Z" fill={cream} />
      <circle fill={ink} cx="35" cy="32" r="1" />
      <path d="M14 37h8" strokeDasharray="2 3" />
    </>
  );
  return <Medal colors={colors}>{art}</Medal>;
}

// The enamel disc every emblem sits on in Light theme: a tinted ground, a soft
// shadow, two sparks, and the drawing in one ink.
function Medal({ colors: [base, ink, , accent], children }) {
  return (
    <svg class="medal" viewBox="0 0 54 54" aria-hidden="true">
      <circle class="medalbg" cx="27" cy="27" r="26" fill={base} />
      <ellipse
        class="medalshade"
        cx="27"
        cy="43"
        rx="17"
        ry="2.6"
        fill={ink}
        opacity=".12"
      />
      <path
        class="medalspark"
        fill={accent}
        d="m11 8 1.3 3.6L16 13l-3.7 1.4L11 18l-1.4-3.6L6 13l3.6-1.4ZM42 6l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"
      />
      <g
        class="medalart"
        fill="none"
        stroke={ink}
        strokeWidth="1.8"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {children}
      </g>
    </svg>
  );
}

// Emblems for goals, in the same enamel (Light) or curved-rim obsidian orb (Dark).
// The names are the ones the plan stores (see GOAL_ICONS in plan.js).
const goalPalette = {
  scripture: palette.faith,
  books: palette.study,
  strength: palette.health,
  run: ["#fdebd3", "#7b4320", "#f09a52", "#5f9a86"],
  language: palette.travel,
  certificate: palette.family,
  summit: palette.home,
  rocket: palette.care,
  globe: ["#d9effa", "#1f5572", "#62b1d6", "#f0a04f"],
  family: ["#fbe6dc", "#84402c", "#e98b6b", "#6aa78e"],
  shop: palette.food,
  savings: palette.other,
  sprout: ["#e2f0d9", "#2f5d3a", "#7fb56c", "#f2b84d"],
  target: ["#e3e8f3", "#3c4a6b", "#8a9ccb", "#f0a85c"],
};

export function GoalEmblem({ kind, dark }) {
  const ctxDark = useContext(EmblemTheme);
  if (ctxDark === "glass") return <GlassGlyph kind={kind} />;
  if (dark ?? ctxDark) {
    return (
      <OrbMedal accent={goalOrbAccent[kind] || orbAccents.cyan}>
        {(u, hex) => renderGoalOrb(kind, u, hex)}
      </OrbMedal>
    );
  }
  const colors = goalPalette[kind] || goalPalette.target,
    [, ink, tint, accent] = colors,
    cream = "#fffaf0";
  const coin = (x, y, top) => (
    <>
      <path d={`M${x - 9} ${y}v4q0 3 9 3t9-3v-4`} fill={tint} />
      <ellipse cx={x} cy={y} rx="9" ry="3.2" fill={top ? accent : cream} />
    </>
  );
  const art = {
    scripture: (
      <>
        <path d="M8 20v21q11-3 19 2 9-5 19-2V20Z" fill={tint} />
        <path
          fill={cream}
          d="M11 16q8-1 16 4 9-5 16-4v21q-9 0-16 5-6-5-16-5Z"
        />
        <path d="M27 20v22m-12-19 8 2m-8 3 7 2m-7 3 5 1" />
        <path d="M35 22v12m-4-8h8" strokeWidth="2.6" stroke={accent} />
      </>
    ),
    books: (
      <>
        <rect x="10" y="33" width="34" height="8" rx="2" fill={tint} />
        <rect x="13" y="25" width="28" height="8" rx="2" fill={cream} />
        <rect x="16" y="17" width="25" height="8" rx="2" fill={accent} />
        <path d="M15 33v8M21 17v8M24 37h12M18 29h8M26 21h10" />
        <path d="M31 25v7l2.5-2 2.5 2v-7" fill={tint} />
      </>
    ),
    strength: (
      <>
        <rect x="16" y="25" width="22" height="4" rx="2" fill={cream} />
        <rect x="11" y="17" width="6" height="20" rx="2" fill={tint} />
        <rect x="6.5" y="22" width="4.5" height="10" rx="1.5" fill={accent} />
        <rect x="37" y="17" width="6" height="20" rx="2" fill={tint} />
        <rect x="43" y="22" width="4.5" height="10" rx="1.5" fill={accent} />
        <path d="m21 18-2-4m8 3v-5m6 6 2-4" />
      </>
    ),
    run: (
      <>
        <path d="M10 37v-9q5 2 8-3l3-6 8 9q3 3 9 4 8 1 8 5Z" fill={tint} />
        <path d="M8 37h38v1q0 3-3 3H11q-3 0-3-3Z" fill={cream} />
        <path d="m22 25 4-3m-1 7 4-3m0 6 4-2" />
        <path d="M10 28q4 1 6 0" stroke={accent} strokeWidth="2.4" />
        <path d="M5 23h6M7 18h6M9 13h4" />
      </>
    ),
    language: (
      <>
        <path
          d="M24 11h17q4 0 4 4v9q0 4-4 4h-1l1 5-6-5H24q-4 0-4-4v-9q0-4 4-4Z"
          fill={tint}
        />
        <path
          d="M12 22h18q4 0 4 4v9q0 4-4 4H20l-6 5 1-5h-3q-4 0-4-4v-9q0-4 4-4Z"
          fill={cream}
        />
        <path d="M14 29h13m-13 4h8M27 16h12" />
        <circle cx="36" cy="16" r="1.6" fill={accent} stroke="none" />
        <circle cx="29" cy="33.5" r="2" fill={accent} />
      </>
    ),
    certificate: (
      <>
        <rect x="9" y="11" width="36" height="25" rx="3" fill={cream} />
        <path d="M15 18h24M15 23h15M15 28h9" />
        <path d="M31 36v9l4-3 4 3v-9" fill={tint} />
        <circle cx="35" cy="32" r="6.5" fill={accent} />
        <circle cx="35" cy="32" r="2.6" fill={cream} />
      </>
    ),
    summit: (
      <>
        <path d="m28 42 9-12 9 12Z" fill={cream} />
        <path d="M8 42 24 17l16 25Z" fill={tint} />
        <path d="m24 17-5 8 3-1 2 3 3-3 3 2Z" fill={cream} />
        <path d="M24 17V8" />
        <path d="M24 8h9l-2 3 2 3h-9Z" fill={accent} />
        <path d="M14 42q6-5 5-9" strokeDasharray="2 3" />
      </>
    ),
    rocket: (
      <>
        <path d="M23 32q0 8 4 12 4-4 4-12Z" fill={accent} />
        <path d="m20 25-6 9 7-2Zm14 0 6 9-7-2Z" fill={tint} />
        <path d="M27 7q9 9 7 25H20q-2-16 7-25Z" fill={cream} />
        <path d="M27 7q4 4 6 9H21q2-5 6-9Z" fill={tint} />
        <circle cx="27" cy="22" r="3.4" fill={accent} />
        <path d="M11 17h3M40 13h3M42 22h2M27 36v4" />
      </>
    ),
    globe: (
      <>
        <circle cx="25" cy="29" r="15" fill={tint} />
        <path
          d="M10 29h30M25 14v30m0-30q-9 15 0 30m0-30q9 15 0 30M13 21h24M13 37h24"
          stroke={cream}
          strokeWidth="1.4"
        />
        <circle cx="25" cy="29" r="15" />
        <path d="M39 25q-7-8-7-12a7 7 0 0 1 14 0q0 4-7 12Z" fill={accent} />
        <circle cx="39" cy="13" r="2.4" fill={cream} />
      </>
    ),
    family: (
      <>
        <path fill={cream} d="M13 24v18h28V24L27 12Z" />
        <path fill={tint} d="m8 25 19-16 19 16-3 3-16-13-16 13Z" />
        <path d="M27 39q-9-6-5-10 3-2 5 1 2-3 5-1 4 4-5 10Z" fill={accent} />
        <path d="M8 42h38" />
      </>
    ),
    shop: (
      <>
        <rect x="12" y="24" width="30" height="18" rx="1" fill={cream} />
        <path d="M30 42V31h7v11" fill={tint} />
        <rect x="16" y="31" width="9" height="7" rx="1" fill={tint} />
        <path d="M10 13h34l3 10H7Z" fill={tint} />
        <path
          d="M7 23q0 4 5 4t5-4q0 4 5 4t5-4q0 4 5 4t5-4q0 4 5 4t5-4Z"
          fill={accent}
        />
        <path d="m19 13-2 10m10-10v10m8-10 2 10M8 42h38" />
      </>
    ),
    savings: (
      <>
        {coin(18, 38)}
        {coin(18, 33)}
        {coin(36, 38)}
        {coin(36, 33)}
        {coin(36, 28)}
        {coin(36, 23, true)}
        <path d="m9 24 6-6 4 4 6-8m0 0h-4m4 0v4" />
      </>
    ),
    sprout: (
      <>
        <path d="M27 30V17" />
        <path d="M27 22q-10 1-11-9 10-1 11 9Z" fill={tint} />
        <path d="M27 19q1-10 11-10 0 10-11 10Z" fill={tint} />
        <path d="M18 33h18l-2 9H20Z" fill={accent} />
        <rect x="15" y="29" width="24" height="4.5" rx="1.5" fill={cream} />
      </>
    ),
    target: (
      <>
        <circle cx="25" cy="30" r="14" fill={cream} />
        <circle cx="25" cy="30" r="9" fill={tint} />
        <circle cx="25" cy="30" r="4" fill={accent} />
        <path d="M25 30 41 14" />
        <path d="M38 12v5h5l4-4h-5V9Z" fill={accent} />
      </>
    ),
  };
  return <Medal colors={colors}>{art[kind] || art.target}</Medal>;
}
