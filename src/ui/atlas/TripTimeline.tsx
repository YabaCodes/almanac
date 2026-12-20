import { MONTHS, type AtlasTrip } from './atlasModel';

const COLOR = { work: '#89ADFF', home: '#EC9369', trip: '#DDF772' } as const;
const MONTH_STARTS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];

/**
 * The year as a line with twelve month ticks and one segment per trip. Drawn on the plum card, so its colours are fixed.
 * A group, not an image: its trip segments are buttons (the cards below are the main way in).
 */
export function TripTimeline({ year, trips, onOpen }: { year: number; trips: AtlasTrip[]; onOpen: (id: string) => void }) {
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const total = leap ? 366 : 365;
  const at = (day: number) => 24 + (day / total) * 592;
  return (
    <svg class="atlas-timeline" viewBox="0 0 640 110" role="group" aria-label={`${year} trip timeline`}>
      <line x1="24" y1="60" x2="616" y2="60" stroke="rgba(255,255,255,0.22)" stroke-width="2" />
      {MONTH_STARTS.map((d, i) => {
        const x = at(d + (i > 1 && leap ? 1 : 0));
        return (
          <g key={i}>
            <line x1={x} y1="54" x2={x} y2="66" stroke="rgba(255,255,255,0.4)" stroke-width="1.5" />
            <text class="atlas-month" x={x + 24} y="94" text-anchor="middle" fill="#BCAED2" aria-hidden="true">{MONTHS[i]}</text>
          </g>
        );
      })}
      {trips.map((t) => {
        const x = 24 + t.from * 592;
        const w = Math.max(6, (t.to - t.from) * 592);
        return (
          <g key={t.id} class="atlas-seg" role="button" tabIndex={0} aria-label={`${t.name}, ${t.days} days`}
            onClick={() => onOpen(t.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(t.id); } }}>
            <rect x={x} y="46" width={w} height="28" rx="14" fill={COLOR[t.kind]} />
            <rect x={x - 4} y="30" width={w + 8} height="60" fill="transparent" />
          </g>
        );
      })}
    </svg>
  );
}
