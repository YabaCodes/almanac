/** Number formats for the Today cards; independent of the machine's locale. */
const grouped = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** `5,500` */
export function fmt(n: number): string {
  return grouped.format(n);
}

/** `25k`, `2.5k`, `1.2M`, `50` */
export function compact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${+(n / 1_000).toFixed(1)}k`;
  return grouped.format(n);
}
