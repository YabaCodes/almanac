import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { ChevronLeft, ChevronRight, CircleCheck } from 'lucide-preact';
import { MONTHS } from '../ui/atlas/atlasModel';
export function Page({
  title,
  subtitle,
  children,
  tools,
}: {
  title: string;
  subtitle: string;
  children: ComponentChildren;
  tools?: ComponentChildren;
}) {
  return (
    <div class="studio">
      <div class="folioHead">
        <div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        {tools}
      </div>
      {children}
      {import.meta.env.MODE === 'showcase' && (
        <footer>
          <CircleCheck size={15} />
          Preview · 14 May 2027 · Sample data on this device
        </footer>
      )}
    </div>
  );
}
export function Switch({ tabs, value, pick }: { tabs: string[]; value: string; pick: (tab: string) => void }) {
  return (
    <div class="switcher">
      {tabs.map((t) => (
        <button key={t} onClick={() => pick(t)} aria-pressed={value === t}>
          {t}
        </button>
      ))}
    </div>
  );
}
export function useView(tabs: string[], key: string) {
  const [tab, select] = useState(() => {
    const name = sessionStorage.getItem('almanac-' + key);
    return name && tabs.includes(name) ? name : tabs[0];
  });
  const pick = (n: string) => {
    select(n);
    sessionStorage.setItem('almanac-' + key, n);
  };
  return { tab, pick, control: <Switch tabs={tabs} value={tab} pick={pick} /> };
}
export function Ring({ value, label }: { value: number; label?: string }) {
  return (
    <span class="statRing">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="43" opacity=".15" />
        <circle
          cx="50"
          cy="50"
          r="43"
          stroke-dasharray="270.18"
          stroke-dashoffset={270.18 * (1 - Math.min(value / 100, 1))}
          stroke-linecap="round"
          transform="rotate(-90 50 50)"
        />
      </svg>
      {label || value + '%'}
    </span>
  );
}
export function MonthPick({ month, set }: { month: string; set: (n: string) => void }) {
  const y = Number(month.slice(0, 4)),
    m = Number(month.slice(5)) - 1;
  const shift = (delta: number) => set(new Date(Date.UTC(y, m + delta, 1)).toISOString().slice(0, 7));
  return (
    <div class="monthChoice">
      <button aria-label="Previous month" onClick={() => shift(-1)}>
        <ChevronLeft />
      </button>
      {MONTHS[m]} {y}
      <button aria-label="Next month" onClick={() => shift(1)}>
        <ChevronRight />
      </button>
    </div>
  );
}
export const monthId = (month: number, year: number) => year + '-' + String(month + 1).padStart(2, '0');

export function commitmentMonth(day: string, every: unknown) {
  const month = Number(day.slice(5, 7)) - 1;
  const start = every === 2 ? month - (month % 2) : month;
  return {
    key: monthId(start, Number(day.slice(0, 4))),
    label: every === 2 ? MONTHS[start] + ' – ' + MONTHS[start + 1] : MONTHS[start],
  };
}
