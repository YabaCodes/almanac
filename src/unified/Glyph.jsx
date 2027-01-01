import paths from "./glyphs.json";
export function Glyph({ name, size = 21 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.65"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d={paths[name] || paths.more} />
    </svg>
  );
}

const icons = {
  work: "Train",
  read: "book",
  am: "Faith",
  pm: "Faith",
  sleep: "moon",
  water: "water",
  books: "book",
  certificate: "award",
  strength: "Train",
  language: "speak",
  target: "Goals",
  globe: "globe",
  family: "Family",
  scripture: "book",
  rocket: "code",
  sprout: "leaf",
  savings: "Money",
  summit: "flag",
  run: "pulse",
  shop: "bag",
  care: "care",
  study: "study",
  health: "Health",
  faith: "Faith",
  travel: "Travel",
  other: "more",
  home: "home",
  food: "food",
};
export const symbol = (k) => icons[k] || "leaf";
