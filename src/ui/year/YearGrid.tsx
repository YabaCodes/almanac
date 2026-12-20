import type { YearGridVM } from '../../domain/yearGrid';

const DAY_LABELS = Array.from({ length: 31 }, (_, i) => (i === 0 || (i + 1) % 10 === 0 ? String(i + 1) : ''));

/** One column per month, one row per day. Each month is one button; the cells are only paint. */
export function YearGrid({ vm, year, selected, onSelect }: {
  vm: YearGridVM; year: number; selected: number; onSelect: (month: number) => void;
}) {
  return (
    <div class="yg" role="group" aria-label={`Days of ${year}, one column per month`}>
      <div class="yg-labels" aria-hidden="true">
        {DAY_LABELS.map((t, i) => <span key={i}>{t}</span>)}
      </div>
      <div class="yg-months">
        {vm.months.map((m, i) => {
          const on = i === selected;
          return (
            <button
              key={m.name} type="button" class="yg-month" data-selected={on ? 'true' : 'false'}
              aria-pressed={on} aria-label={on ? `${m.name}, selected` : m.name}
              onClick={() => onSelect(i)}
            >
              <span class="yg-letter" aria-hidden="true">{m.letter}</span>
              {m.cells.map((c, k) => (
                <span
                  key={k} class="yg-cell" aria-hidden="true" data-state={c.state}
                  data-day={c.day ?? undefined} data-step={c.step}
                  data-today={c.today ? 'true' : undefined} data-moment={c.moment ? 'true' : undefined} data-trip={c.trip ? 'true' : undefined}
                />
              ))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
