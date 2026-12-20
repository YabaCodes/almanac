import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'preact/hooks';
import { allSchedules, entriesBetween, listHabits } from '../../data/repo';
import { addDays, formatDay } from '../../domain/day';
import { buildMonthGrid, shiftMonth } from '../../domain/monthGrid';
import { hrefFor, navigate } from '../../router';
import { Icon } from '../common/Icon';
import { SettingsButton } from '../common/SettingsButton';
import { useToday } from '../hooks';
import { usePhotoUrl } from '../photos/usePhotoUrl';
import { doneCount } from '../today/selection';

const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** The day's first photo, behind the day number. */
function CellPhoto({ id, entryId }: { id: string; entryId: string }) {
  const url = usePhotoUrl(id, entryId, 'thumb');
  return url ? <img class="mg-photo" src={url} alt="" /> : null;
}

export function MonthScreen({ month }: { month: string }) {
  const today = useToday();
  const first = `${month}-01`;
  // Padding days from the neighbouring months are painted too, so fetch a week either side.
  const from = addDays(first, -7);
  const to = addDays(`${shiftMonth(month, 1)}-01`, 7);
  const habits = useLiveQuery(() => listHabits(true), []);
  const schedules = useLiveQuery(() => allSchedules(), []);
  const entries = useLiveQuery(() => entriesBetween(from, to), [from, to]);
  const ready = habits !== undefined && schedules !== undefined && entries !== undefined;

  const grid = useMemo(
    () => (ready ? buildMonthGrid({ month, today, habits, schedules, entries }) : null),
    [ready, month, today, habits, schedules, entries],
  );
  const title = grid?.title ?? '';

  function label(day: string, future: boolean): string {
    const date = formatDay(day, 'long');
    if (!ready || future) return `${date}, No data yet`;
    const { done, total } = doneCount(habits, schedules, entries.filter((e) => e.day === day && e.deletedAt === null), day);
    return `${date}, ${total === 0 ? 'No data yet' : `${done} of ${total} habits done`}`;
  }

  return (
    <>
      <header class="year-head">
        <div>
          <a class="day-back" href={hrefFor({ name: 'year' })}>Back to Year</a>
          <h1 class="year-title">{title || '\u00a0'}</h1>
        </div>
        <SettingsButton />
      </header>

      <div class="month-nav">
        <button type="button" class="icon-btn gear-btn" aria-label="Previous month" onClick={() => navigate({ name: 'month', month: shiftMonth(month, -1) })}>
          <Icon name="ChevronLeft" size={22} />
        </button>
        <button type="button" class="icon-btn gear-btn" aria-label="Next month" onClick={() => navigate({ name: 'month', month: shiftMonth(month, 1) })}>
          <Icon name="ChevronRight" size={22} />
        </button>
      </div>

      <div class="mg" role="group" aria-label={title}>
        <div class="mg-weekdays" aria-hidden="true">
          {WEEKDAY_LETTERS.map((l, i) => <span key={i}>{l}</span>)}
        </div>
        {grid?.weeks.map((week) => (
          <div class="mg-week" key={week[0].day}>
            {week.map((c) => (
              <a
                key={c.day} class="mg-cell" href={hrefFor({ name: 'day', day: c.day })}
                data-day={c.day} data-step={c.step} data-in-month={c.inMonth ? 'true' : 'false'}
                data-future={c.future ? 'true' : undefined} data-today={c.today ? 'true' : undefined}
                data-moment={c.moment ? 'true' : undefined} data-photo={c.photoId ? 'true' : undefined}
                aria-label={label(c.day, c.future)}
              >
                {c.photoId && c.photoEntryId && <CellPhoto key={c.photoId} id={c.photoId} entryId={c.photoEntryId} />}
                <span class="mg-num" aria-hidden="true">{Number(c.day.slice(8, 10))}</span>
              </a>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
