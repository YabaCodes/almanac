import { ChevronLeft, ChevronRight, Eye, X } from 'lucide-preact';
import { addDays, formatDay } from '../domain/day';
import { validDay } from '../router';
import './preview.css';

export function PreviewBar({ day }: { day: string }) {
  const year = day.slice(0, 4),
    min = year + '-01-01',
    max = year + '-12-31';
  function open(next: string) {
    if (!validDay(next) || next < min || next > max || day === next) return;
    location.replace('#/preview/' + next);
  }
  return (
    <section class="previewBar" aria-label="Today preview">
      <div class="trialNotice">
        <Eye size={19} />
        <div>
          <strong>Preview · {year}</strong>
          <small>Changes reset when you switch dates or leave.</small>
        </div>
      </div>
      <div class="trialDate">
        <button
          disabled={day === min}
          aria-label="Previous preview day"
          onClick={() => open(addDays(day, -1))}
        >
          <ChevronLeft size={18} />
        </button>
        <label>
          {formatDay(day, 'short')}
          <input
            type="date"
            aria-label="Preview date"
            min={min}
            max={max}
            value={day}
            onChange={(e) => {
              open(e.currentTarget.value);
              e.currentTarget.value = day;
            }}
          />
        </label>
        <button disabled={day === max} aria-label="Next preview day" onClick={() => open(addDays(day, 1))}>
          <ChevronRight size={18} />
        </button>
      </div>
      <a href="#/today" class="exitTrial">
        <X size={16} /> Exit preview
      </a>
    </section>
  );
}
