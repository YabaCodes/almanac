import { addToSaved } from '../../data/plans';
import { formatDay } from '../../domain/day';
import { percent, type TodayModel } from '../../domain/todayModel';
import type { Plan } from '../../domain/types';
import { showToast } from '../common/Toast';
import { compact, fmt } from './format';

interface Money { target: number; currency: string; step: number; saved: number }

function countdown(days: number): string {
  return days === 0 ? 'Today' : `${days}d`;
}

/**
 * The savings card (olive): the first money goal's saved amount toward its target on a bar with quarter marks,
 * a + by its step (with Undo), and the next trip's countdown.
 */
export function SavingsCard({ plan, nextTrip }: { plan: Plan | null; nextTrip: TodayModel['nextTrip'] }) {
  const m = plan?.data as unknown as Money | undefined;

  async function add() {
    if (!plan || !m) return;
    try {
      await addToSaved(plan.id, m.step);
      showToast(`Added ${compact(m.step)} to ${plan.title}`, { label: 'Undo', run: () => { void addToSaved(plan.id, -m.step); } });
    } catch {
      showToast("Couldn't save");
    }
  }

  return (
    <section class="card t-card card-olive t-savings" aria-labelledby="t-savings-title">
      {plan && m ? (
        <div>
          <div class="t-row">
            <h2 class="kicker t-flat" id="t-savings-title">{plan.title}</h2>
            <button type="button" class="t-lime-chip t-chip-btn" aria-label={`Add ${fmt(m.step)} ${m.currency} to ${plan.title}`} onClick={() => void add()}>
              +{compact(m.step)}
            </button>
          </div>
          <p class="t-money" data-testid="savings-amount">{fmt(m.saved)} <span class="t-money-cur">{m.currency}</span></p>
          <p class="t-money-goal">Goal: {fmt(m.target)} {m.currency} ({percent(m.saved / m.target)}%)</p>
          <div class="t-qbar" role="img" aria-label={`${percent(m.saved / m.target)}% of the goal`}>
            <span style={{ width: `${Math.min(100, (m.saved / m.target) * 100)}%` }} />
            {[25, 50, 75].map((q) => <i key={q} style={{ left: `${q}%` }} />)}
          </div>
        </div>
      ) : (
        <div>
          <h2 class="kicker t-flat" id="t-savings-title">Savings</h2>
          <p class="t-olive-note">No money goal yet.</p>
          <a class="t-olive-link" href="#/goals">Add one in Goals →</a>
        </div>
      )}
      <div class="t-trip-row" data-testid="next-trip">
        {nextTrip ? (
          <>
            <span>{formatDay(nextTrip.startDay, 'short').split(' ').slice(1).join(' ')} · {nextTrip.title}</span>
            <a href="#/atlas" aria-label={`${nextTrip.title}: ${nextTrip.daysAway === 0 ? 'today' : `in ${nextTrip.daysAway} days`}. Open the Atlas`}>
              {countdown(nextTrip.daysAway)} →
            </a>
          </>
        ) : (
          <>
            <span>No trip planned</span>
            <a href="#/atlas">Atlas →</a>
          </>
        )}
      </div>
    </section>
  );
}
