import { hrefFor } from '../../router';

export interface MonthSummaryProps {
  name: string; sub: string; habitPct: number | null; moments: number; daysLogged: number;
  /** `YYYY-MM` of the summarised month, for the link into Month view. */
  month: string;
}

export function MonthSummary({ name, sub, habitPct, moments, daysLogged, month }: MonthSummaryProps) {
  return (
    <section class="card month-summary" aria-label="Selected month">
      <div class="ms-head">
        <h2>{name}</h2>
        <span>{sub}</span>
      </div>
      <div class="ms-figures">
        <div>
          <span class={habitPct === null ? 'ms-num ms-none' : 'ms-num'}>{habitPct === null ? 'No data yet' : `${habitPct}%`}</span>
          <span class="ms-label">of habits done</span>
        </div>
        <div><span class="ms-num">{moments}</span><span class="ms-label">moments</span></div>
        <div><span class="ms-num">{daysLogged}</span><span class="ms-label">days logged</span></div>
      </div>
      <a class="ms-open" href={hrefFor({ name: 'month', month })}>Open month</a>
    </section>
  );
}
