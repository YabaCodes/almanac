import { useId } from "preact/hooks";
import { land } from "./land.ts";
import { pinOf, tripSpot } from "./domain.js";

// Keep the four original pins consistent with the overview. Added trips
// only have country coordinates, never infer the location from their order.
export const fixedPins = [
  [189, 36],
  [219, 76],
  [81, 46],
  [301, 60],
];

export function DestinationMap({ s, trip }) {
  const id = "coast" + useId().replace(/\W/g, "");
  const country = trip && tripSpot(trip);
  const fixed = trip && fixedPins[pinOf(s, trip)];
  const point = fixed || (country && [country.x, country.y]);
  const [x, y] = point || [180, 80];
  const size = point ? 62 : 360;
  const dot = size / 80;
  return (
    <svg
      class="destinationMap"
      role="img"
      aria-label={
        point
          ? "Map · " + (fixed ? trip.name : country.name)
          : "World · no country selected"
      }
      viewBox={[x - size / 2, y - size * 0.59, size, size].join(" ")}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <pattern id={id} width={dot} height={dot} patternUnits="userSpaceOnUse">
          <rect width={dot} height={dot} fill="#82cde6" opacity=".12" />
          <circle
            cx={dot / 2}
            cy={dot / 2}
            r={dot * 0.211}
            fill="#b2eaff"
            opacity=".58"
          />
        </pattern>
        <path id={id + "land"} d={land} fill={"url(#" + id + ")"} />
        <radialGradient id={id + "glow"}>
          <stop stop-color="#85ebff" stop-opacity=".92" />
          <stop offset=".25" stop-color="#7fdfff" stop-opacity=".34" />
          <stop offset="1" stop-color="#86ccfe" stop-opacity="0" />
        </radialGradient>
      </defs>
      <use href={"#" + id + "land"} />
      {point && (x < 32 || x > 328) && (
        <use href={"#" + id + "land"} x={x < 32 ? -360 : 360} />
      )}
      {point && (
        <g transform={`translate(${x} ${y})`}>
          <circle r="13" fill={"url(#" + id + "glow)"} />
          {[2.4, 5].map((r) => (
            <circle
              r={r}
              fill="none"
              stroke="#b1f5ff"
              stroke-opacity=".52"
              stroke-width=".12"
            />
          ))}
          <circle r=".86" fill="white" />
        </g>
      )}
    </svg>
  );
}
