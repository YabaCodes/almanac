// The exercise demos shipped with the app: which ones there are, and which
// exercise each belongs to.
//
// The 3D files are a part of TalktoFit 3D Exercises (MIT, see
// public/demos/LICENSE.txt), copied in by scripts/demos.mjs. Only the demos
// listed here are in the build. To add one, add its line and run that script.
//
// [id in the library, its name there, other common names for the same lift]
export const DEMOS = [
  ["barbell-bench-press", "Barbell Bench Press", ["bench press"]],
  [
    "dumbbell-incline-bench-press",
    "Dumbbell Incline Bench Press",
    [
      "incline dumbbell press",
      "incline db press",
      "incline dumbbell bench press",
    ],
  ],
  [
    "incline-machine-chest-press",
    "Incline Machine Chest Press",
    [
      "incline machine press",
      "incline machine db press",
      "incline chest press",
    ],
  ],
  [
    "cable-pec-fly",
    "Cable Pec Fly",
    ["cable fly", "cable chest fly", "cable crossover"],
  ],
  [
    "parallel-bar-dips",
    "Parallel Bar Dips",
    ["dip", "dips", "weighted dip", "chest dip", "triceps dip"],
  ],
  [
    "dumbbell-seated-overhead-press",
    "Dumbbell Seated Overhead Press",
    [
      "seated dumbbell shoulder press",
      "dumbbell shoulder press",
      "seated dumbbell press",
      "seated shoulder press",
    ],
  ],
  [
    "dumbbell-lateral-raise",
    "Dumbbell Lateral Raise",
    ["lateral raise", "side raise", "cable dumbbell lateral raise"],
  ],
  [
    "cable-low-single-arm-lateral-raise",
    "Cable Low Single Arm Lateral Raise",
    ["cable lateral raise", "single arm cable lateral raise"],
  ],
  [
    "reverse-pec-deck",
    "Reverse Pec Deck",
    ["rear delt fly machine", "reverse fly machine", "rear delt machine"],
  ],
  [
    "cable-rope-face-pulls",
    "Cable Rope Face Pulls",
    ["face pull", "rope face pull", "cable face pull"],
  ],
  ["dumbbell-shrug", "Dumbbell Shrug", ["shrug"]],
  ["pull-ups", "Pull Ups", ["pull up", "pullup", "weighted pull up"]],
  [
    "machine-assisted-pull-up",
    "Machine Assisted Pull Up",
    ["assisted pull up", "assisted pullup"],
  ],
  [
    "lat-pulldown",
    "Lat Pulldown",
    ["lat pull down", "pulldown", "cable pulldown"],
  ],
  [
    "chest-supported-dumbbell-row",
    "Chest-Supported Dumbbell Row",
    ["chest supported row", "incline dumbbell row"],
  ],
  [
    "chest-supported-t-bar-row",
    "Chest-Supported T-Bar Row",
    ["t bar row", "chest supported t bar row"],
  ],
  [
    "machine-neutral-row",
    "Machine Neutral Row",
    ["machine row", "seated machine row", "seated row"],
  ],
  [
    "barbell-curl",
    "Barbell Curl",
    ["ez bar curl", "ez curl", "biceps curl", "bicep curl"],
  ],
  ["dumbbell-hammer-curl", "Dumbbell Hammer Curl", ["hammer curl"]],
  [
    "cable-rope-pushdown",
    "Cable Rope Pushdown",
    [
      "rope triceps pushdown",
      "triceps pushdown",
      "rope pushdown",
      "tricep pushdown",
      "cable pushdown",
    ],
  ],
  [
    "cable-rope-overhead-tricep-extension",
    "Cable Rope Overhead Tricep Extension",
    [
      "overhead cable triceps extension",
      "overhead triceps extension",
      "overhead tricep extension",
    ],
  ],
  [
    "barbell-squat",
    "Barbell Squat",
    ["barbell back squat", "back squat", "squat"],
  ],
  ["machine-leg-press", "Machine Leg Press", ["leg press"]],
  ["machine-leg-extension", "Machine Leg Extension", ["leg extension"]],
  ["seated-leg-curl", "Seated Leg Curl", ["leg curl", "hamstring curl"]],
  [
    "barbell-romanian-deadlift",
    "Barbell Romanian Deadlift",
    ["romanian deadlift", "rdl"],
  ],
  ["barbell-hip-thrust", "Barbell Hip Thrust", ["hip thrust"]],
  [
    "dumbbell-walking-lunges",
    "Dumbbell Walking Lunges",
    ["walking lunge", "dumbbell lunge", "lunge"],
  ],
  [
    "standing-calf-raise-machine",
    "Standing Calf Raise (Machine)",
    ["standing calf raise", "calf raise"],
  ],
  [
    "machine-45-degree-back-extension",
    "Machine 45 Degree Back Extension",
    ["45 back extension", "back extension", "hyperextension"],
  ],
  [
    "dumbbell-farmer-carry",
    "Dumbbell Farmer Carry",
    ["farmer carry", "farmers carry", "farmer walk", "farmers walk"],
  ],
  [
    "front-plank-on-elbows",
    "Front Plank on Elbows",
    ["front plank", "plank", "elbow plank"],
  ],
  ["kneeling-cable-crunch", "Kneeling Cable Crunch", ["cable crunch"]],
  [
    "hanging-knee-raises",
    "Hanging Knee Raises",
    ["hanging knee raise", "hanging knee leg raise", "knee raise"],
  ],
  ["hanging-leg-raise", "Hanging Leg Raise", ["hanging straight leg raise"]],
];

// A name with its case, punctuation, plural endings and filler words taken
// off, so "Pull-Up", "pull ups" and "Pullup " meet.
export const plain = (name) =>
  String(name || "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/°/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((w) => w && !["the", "a", "with", "and", "or", "on"].includes(w))
    .map((w) => (w.length > 3 ? w.replace(/s$/, "") : w))
    .join(" ");

const byName = new Map();
for (const [id, name, also] of DEMOS)
  for (const n of [name, ...also]) byName.set(plain(n), id);
const ids = new Set(DEMOS.map((d) => d[0]));

// The demo for an exercise: the one chosen for it, or the one its name
// points to. "none" on the exercise means it was switched off; a choice the
// build no longer has falls back to the name.
export function demoFor(exercise) {
  if (!exercise) return null;
  if (exercise.demo === "none") return null;
  if (ids.has(exercise.demo)) return exercise.demo;
  return byName.get(plain(exercise.name)) || null;
}

export const demoName = (id) => DEMOS.find((d) => d[0] === id)?.[1] || "";
