// Enamel illustrations: the nine sections of the spending ledger, and the
// emblems a goal can carry.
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
export function Emblem({ kind }) {
  const [base, ink, tint, accent] = palette[kind],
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
  }[kind];
  return <Medal colors={palette[kind]}>{art}</Medal>;
}
// The enamel disc every emblem sits on: a tinted ground, a soft shadow, two
// sparks, and the drawing in one ink.
function Medal({ colors: [base, ink, , accent], children }) {
  return (
    <svg class="medal" viewBox="0 0 54 54" aria-hidden="true">
      <circle cx="27" cy="27" r="26" fill={base} />
      <ellipse cx="27" cy="43" rx="17" ry="2.6" fill={ink} opacity=".12" />
      <path
        fill={accent}
        d="m11 8 1.3 3.6L16 13l-3.7 1.4L11 18l-1.4-3.6L6 13l3.6-1.4ZM42 6l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"
      />
      <g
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

// Emblems for goals, in the same enamel. The names are the ones the plan
// stores (see GOAL_ICONS in plan.js).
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
export function GoalEmblem({ kind }) {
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
