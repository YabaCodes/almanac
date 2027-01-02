import { Matrix, Pearl } from "./Matrix.jsx";
import front from "./scenes/body.png";
import rear from "./scenes/rear.png";
import { figure } from "./art.js";
import legs from "./scenes/legs.jpg";
import { useState, useContext } from "preact/hooks";
const groups = [
  "Chest",
  "Quads",
  "Biceps",
  "Shoulders",
  "Abs",
  "Forearms",
  "Upper back",
  "Lats",
  "Triceps",
  "Lower back",
  "Glutes",
  "Hamstrings",
  "Calves",
];
const art = [
  "M251 550Q261 491 362 449Q487 394 497 466L498 580Q477 663 333 634Q250 604 251 550Z",
  "M327 1113Q356 1176 408 1213L332 1529H247Q182 1265 327 1113Z",
  "M231 584Q279 717 137 845Q102 699 231 584Z",
  "M142 594Q115 440 269 404Q345 400 269 480L205 599Q164 646 142 594Z",
  "M503 650Q401 630 409 721Q443 748 503 733ZM504 751Q380 732 421 822L502 834ZM502 846Q384 818 446 936L504 933ZM501 948L435 946Q436 1031 503 1080Z",
  "M105 801Q156 883 41 1166Q-18 1017 105 801Z",
  "M471 292Q451 370 289 414Q384 419 505 621L505 317Z",
  "M251 520Q366 681 503 580L506 692Q386 793 356 875Q294 788 251 520Z",
  "M213 560Q286 637 151 855Q78 784 160 597Z",
  "M363 830L499 700L501 993L338 974Z",
  "M325 1004Q229 1112 269 1218Q357 1300 499 1239L504 1009Z",
  "M242 1361L477 1370L450 1534H279Z",
];
const pins = [
  [380, 548],
  [330, 1178],
  [207, 705],
  [207, 481],
  [464, 786],
  [80, 973],
  [437, 447],
  [407, 685],
  [201, 698],
  [427, 917],
  [355, 1132],
  [370, 1420],
];

const lower = (g) => [1, 10, 11, 12].includes(g);
const legArt = {
  1: "M142 296L328 306Q324 374 303 452Q309 552 272 568Q237 514 195 554Q144 438 142 361Z",
  10: "M920 61Q856 60 775 56Q755 133 728 222Q818 276 915 228Z",
  11: "M723 305Q815 319 913 318Q896 405 876 501L850 596Q820 565 780 591L755 502Q711 404 723 305Z",
  12: "M794 603Q821 624 834 608Q901 749 849 832Q834 862 813 816Q787 855 763 810Q725 741 794 603Z",
};
const legPins = {
  1: [230, 438],
  10: [826, 170],
  11: [819, 434],
  12: [801, 748],
};

const ids = [
  ["chest"],
  ["quads"],
  ["biceps"],
  ["front_delts", "side_delts"],
  ["abs"],
  ["forearms"],
  ["upper_back", "traps"],
  ["lats"],
  ["triceps"],
  ["lower_back"],
  ["glutes"],
  ["hamstrings"],
  ["calves"],
];

// The two leg views share a black-backed image. Key the background out
// in both places without duplicating filter IDs when both SVGs are mounted.
function LegImage({ id }) {
  return (
    <>
      <defs>
        <filter id={id} color-interpolation-filters="sRGB">
          <feColorMatrix
            type="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 17 0 -0.3"
          />
        </filter>
      </defs>
      <image
        href={legs}
        width="1254"
        height="1254"
        filter={`url(#${id})`}
        pointer-events="none"
      />
    </>
  );
}

function Switch({ labels, second, choose }) {
  return (
    <div class="v-choices" style={{ "--pos": Number(second) }}>
      {labels.map((t, i) => (
        <button
          class={!!i === second ? "v-on" : ""}
          key={t}
          type="button"
          aria-pressed={!!i === second}
          onClick={() => choose(!!i)}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

export function Anatomy({ days, target, period, volume, details, inspect }) {
  const [g, choose] = useState(0);
  const back = g >= 6,
    down = lower(g),
    center = down ? (back ? 919 : 336) : 512;
  const parts = down
    ? back
      ? [10, 11, 12]
      : [1]
    : back
      ? [6, 7, 8, 9]
      : [0, 2, 3, 4, 5];
  const [x, y] = down ? legPins[g] : pins[g];
  const count =
    Math.round(
      10 *
        volume
          .filter((m) => ids[g].includes(m.id))
          .reduce((a, m) => a + m.count, 0),
    ) / 10;
  const size = down ? 50 : back ? 64 : 77,
    scale = size / (down ? 627 : 1024);
  const left = (100 - size) / 2 + (x - (down && back ? 627 : 0)) * scale;
  const top = (down || back ? 32 : 36) + y * scale;
  const right = left < 38;
  return (
    <>
      <section class="v-scene v-train">
        <h1>
          Training days <span>{period}</span>
        </h1>
        <div
          class="v-giant"
          aria-label={days + " of " + target + " training days"}
          style={target > 9 ? { fontSize: "40cqw" } : {}}
        >
          <Matrix text={days + "/" + target}>
            <span>{days}</span>
            <i>/</i>
            {target}
          </Matrix>
        </div>
        <div
          class={
            "v-figure muscleStage" +
            (back ? " v-back" : "") +
            (down ? " v-legs" : "")
          }
        >
          <svg
            viewBox={
              down
                ? back
                  ? "627 0 627 1254"
                  : "0 0 627 1254"
                : "0 0 1024 1536"
            }
            aria-label="Select a muscle group"
          >
            {down && <LegImage id="legAlpha" />}
            {parts.map((j) => {
              const path = down ? legArt[j] : art[j];
              return (
                <g
                  class={"v-zone" + (j === g ? " v-focus" : "")}
                  key={j}
                  role="button"
                  tabIndex={0}
                  aria-label={groups[j]}
                  aria-pressed={j === g}
                  onClick={() => choose(j)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      choose(j);
                    }
                  }}
                >
                  <path d={path} />
                  <path
                    d={path}
                    transform={"translate(" + 2 * center + " 0) scale(-1 1)"}
                  />
                </g>
              );
            })}
          </svg>
        </div>
        <div
          class={"v-pin" + (right ? " v-r" : "")}
          aria-live="polite"
          style={{
            top: top + "cqw",
            width: (right ? 96 - left : left - 4) + "%",
          }}
        >
          <button type="button" class="v-pill" onClick={inspect}>
            <span class="v-dot" />
            {groups[g]}{" "}
            <small>
              {count} {count === 1 ? "set" : "sets"}
            </small>
          </button>
          <i />
        </div>
        <div class="v-viewSwitch">
          <Switch
            labels={["Upper", "Lower"]}
            second={down}
            choose={(v) => {
              if (v !== down) choose(back ? (v ? 12 : 6) : v ? 1 : 0);
            }}
          />
          <Switch
            labels={["Front", "Back"]}
            second={back}
            choose={(v) => {
              if (v !== back) choose(down ? (v ? 12 : 1) : v ? 6 : 0);
            }}
          />
        </div>
      </section>
      {details(groups[g], ids[g], count)}
    </>
  );
}

// Use the progress view's silhouettes and coordinates. Show secondary
// muscles only when visible from the same side as the primary muscle.
const sessionZones = {
  ...Object.fromEntries(
    ids.flatMap((names, index) =>
      names.map((name) => [
        name,
        {
          side:
            (lower(index) ? "lower" : "upper") +
            (index >= 6 ? "Back" : "Front"),
          path: lower(index) ? legArt[index] : art[index],
        },
      ]),
    ),
  ),
  rear_delts: {
    side: "upperBack",
    path: "M148 554Q140 431 271 405L344 436Q217 456 148 554Z",
  },
  obliques: {
    side: "upperFront",
    path: "M288 675Q371 723 413 827L397 1015Q331 971 315 907Z",
  },
  adductors: {
    side: "lowerFront",
    path: "M278 265L334 266Q330 391 280 467Q305 342 278 265Z",
  },
};

export function SessionAnatomy({ exercise }) {
  const primary = exercise.primaryMuscle;
  const secondary = exercise.secondaryMuscles || [];
  const side = sessionZones[primary]?.side;
  if (!side) return <CardioFigure />;
  const down = side.startsWith("lower");
  const back = side.endsWith("Back");
  const center = down ? (back ? 919 : 336) : 512;
  // Keep the active zone above the rest controls even on shorter screens.
  const y = down
    ? primary === "calves"
      ? 368
      : 0
    : ["lower_back", "abs", "forearms", "obliques"].includes(primary)
      ? 440
      : 0;
  const parts = Object.keys(sessionZones).filter(
    (id) => sessionZones[id].side === side,
  );
  return (
    <div class="aura" aria-hidden="true">
      <svg
        key={side + y}
        class="sessionFigure"
        data-side={side}
        data-crop={y > 0 ? "mid" : undefined}
        viewBox={down ? `${back ? 627 : 0} ${y} 627 1254` : `0 ${y} 1024 1536`}
      >
        <defs>
          <filter
            id="sessionGlow"
            x="-20%"
            y="-35%"
            width="140%"
            height="170%"
            color-interpolation-filters="sRGB"
          >
            <feGaussianBlur stdDeviation={down ? 9 : 17} />
          </filter>
        </defs>
        {down ? (
          <LegImage id="sessionLegAlpha" />
        ) : (
          <image href={back ? rear : front} width="1024" height="1536" />
        )}
        {parts.map((id) => (
          <g
            key={id}
            data-muscle={id}
            filter="url(#sessionGlow)"
            class={
              id === primary
                ? "primary"
                : secondary.includes(id)
                  ? "secondary"
                  : undefined
            }
          >
            <path d={sessionZones[id].path} />
            <path
              d={sessionZones[id].path}
              transform={`translate(${2 * center} 0) scale(-1 1)`}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

export function CardioFigure() {
  return (
    <div
      class="cardioFigure"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: figure() }}
    />
  );
}

// The progress overview combines some regions. Volume needs each
// individual muscle, including separate delts and traps.
const detailPaths = {
  front_delts: "M161 615Q173 473 334 424L245 558Z",
  side_delts: "M143 599Q108 435 258 411L318 406Q179 458 143 599Z",
  traps: "M497 304L456 297Q434 367 307 410Q419 440 502 597Z",
  upper_back: "M282 523L335 448Q415 472 481 604Q388 605 282 523Z",
  lats: "M251 537Q366 681 496 612L499 692Q386 793 356 875Q294 788 251 537Z",
  lower_back: "M363 850L499 716L501 993L338 974Z",
  quads: "M142 296L258 308Q300 389 275 537Q240 632 197 554Q144 438 142 296Z",
  adductors: "M268 299L327 309Q335 411 283 467Q296 390 268 299Z",
  glutes: "M920 61Q856 60 775 56Q755 133 728 222Q818 276 915 228L919 148Z",
};
const markers = {
  chest: [383, 548],
  biceps: [184, 705],
  front_delts: [215, 506],
  side_delts: [171, 471],
  abs: [452, 792],
  obliques: [345, 810],
  forearms: [79, 976],
  traps: [463, 428],
  upper_back: [401, 548],
  rear_delts: [217, 461],
  lats: [368, 694],
  triceps: [185, 692],
  lower_back: [439, 877],
  quads: [215, 448],
  adductors: [305, 362],
  glutes: [847, 165],
  hamstrings: [820, 431],
  calves: [831, 745],
};
export function lowerMuscle(id) {
  return sessionZones[id]?.side.startsWith("lower");
}
// SVG filters also tint the keyed leg artwork without replacing its alpha mask.
function AnatomyTint({ id, children }) {
  const light = useContext(Pearl);
  return (
    <>
      <defs>
        <filter id={id} color-interpolation-filters="sRGB">
          <feColorMatrix
            values={
              light
                ? ".31 1 .12 0 .09 .31 1 .12 0 .095 .31 1 .12 0 .105 0 0 0 1 0"
                : ".56 .55 .06 0 0 .14 .98 .05 0 .03 .10 .53 .53 0 .068 0 0 0 1 0"
            }
          />
        </filter>
      </defs>
      <g filter={"url(#" + id + ")"} pointer-events="none">
        {children}
      </g>
    </>
  );
}
export function MapFigure({ lower, back, volume, levels, chosen, select }) {
  const side = (lower ? "lower" : "upper") + (back ? "Back" : "Front");
  const center = lower ? (back ? 919 : 336) : 512;
  return (
    <svg
      class="mapPerson"
      viewBox={
        lower ? (back ? "627 0 627 1254" : "0 0 627 1254") : "0 0 1024 1370"
      }
      aria-label={back ? "Back view" : "Front view"}
    >
      <AnatomyTint id={"tint-" + side}>
        {lower ? (
          <LegImage id={"volume-" + side} />
        ) : (
          <image href={back ? rear : front} width="1024" height="1536" />
        )}
      </AnatomyTint>
      {volume
        .filter((m) => sessionZones[m.id]?.side === side)
        .map(({ id, name, count }) => {
          const path = detailPaths[id] ?? sessionZones[id].path;
          const active = chosen === id;
          return (
            <g
              key={id}
              data-zone={id}
              aria-label={name + ", " + count + " sets"}
              role="button"
              aria-pressed={active}
              tabIndex={0}
              onClick={() => select(id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  select(id);
                }
              }}
            >
              <g class={"part l" + levels[id] + (active ? " chosen" : "")}>
                <path d={path} />
                <path
                  d={path}
                  transform={"translate(" + 2 * center + " 0) scale(-1 1)"}
                />
              </g>
              {active && (
                <g
                  transform={"translate(" + markers[id].join(" ") + ")"}
                  pointer-events="none"
                >
                  <circle r="45" fill="#ffffff47" />
                  <circle
                    r="20"
                    fill="white"
                    stroke="#25324088"
                    stroke-width="3"
                  />
                </g>
              )}
            </g>
          );
        })}
    </svg>
  );
}
export function MeasureFigure({ metric }) {
  return (
    <svg class="ghost" viewBox="0 0 1024 1350" aria-hidden="true">
      <AnatomyTint id="measure-tint">
        <image href={front} width="1024" height="1536" />
      </AnatomyTint>
      {metric === "waist" && (
        <ellipse
          cx="512"
          cy="895"
          rx="235"
          ry="45"
          fill="none"
          stroke="var(--hot)"
          stroke-width="11"
          stroke-dasharray="10 11"
        />
      )}
      {metric === "fat" && (
        <g fill="var(--hot)" opacity=".52">
          <path d={art[4]} />
          <path d={art[4]} transform="translate(1024 0) scale(-1 1)" />
        </g>
      )}
    </svg>
  );
}
