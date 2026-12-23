// Enamel illustrations for the nine sections of the spending ledger.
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
        {art}
      </g>
    </svg>
  );
}
