import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'preact/hooks';
import { listTrips } from '../../data/repo';
import { planYear } from '../../domain/planYear';
import { useAddIntent } from '../common/addIntent';
import { SettingsButton } from '../common/SettingsButton';
import { useToday } from '../hooks';
import { TripSheet, type TripTarget } from '../trips/TripSheet';
import { atlasTotals, atlasTrips, dateRange, KIND_LABEL, totalsLabel } from './atlasModel';
import { TripDossier } from './TripDossier';
import { TripTimeline } from './TripTimeline';
import './atlas.css';

export function AtlasScreen() {
  const today = useToday();
  // The plan year (2027 while December 2026 plans it); trips not over yet stay listed even outside it.
  const year = planYear(today);
  const rows = useLiveQuery(() => listTrips(), []);
  const trips = useMemo(() => atlasTrips(rows ?? [], year, today), [rows, year, today]);
  const onLine = trips.filter((t) => t.inYear);
  const [openId, setOpenId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<TripTarget>(null);
  useAddIntent('trip', () => setSheet({ day: today }));
  const open = trips.find((t) => t.id === openId) ?? null;
  const ready = rows !== undefined;

  const edit = (id: string) => {
    const entry = (rows ?? []).find((r) => r.id === id);
    if (entry) setSheet({ trip: entry });
  };

  return (
    <section class="atlas" aria-labelledby="atlas-title">
      <div class="screen-head atlas-head">
        <div>
          <p class="kicker atlas-kicker">{year} ATLAS</p>
          <h1 id="atlas-title" class="atlas-title">Journeys &amp; <em>Homecoming</em></h1>
        </div>
        <SettingsButton />
      </div>
      <div class="atlas-bar">
        {onLine.length > 0 && <span class="atlas-total">{totalsLabel(atlasTotals(trips))}</span>}
        <button type="button" class="btn btn-primary" onClick={() => setSheet({ day: today })}>Add trip</button>
      </div>

      {ready && trips.length === 0 && <p class="empty">No trips yet. Add your first journey.</p>}

      {onLine.length > 0 && (
        <div class="card card-plum atlas-line">
          <TripTimeline year={year} trips={onLine} onOpen={setOpenId} />
        </div>
      )}

      <div class="atlas-cards">
        {trips.map((t) => {
          const done = t.prep.filter((p) => p.done).length;
          return (
            <button key={t.id} type="button" class="card atlas-card" data-kind={t.kind} data-testid="trip-card" onClick={() => setOpenId(t.id)}>
              <span class="atlas-card-top">
                <span class="atlas-kind">{KIND_LABEL[t.kind]}</span>
                <span class="atlas-days">{t.days}d</span>
              </span>
              <span class="atlas-card-name">{t.name}</span>
              <span class="atlas-card-dates">{dateRange(t.startDay, t.endDay, year)}</span>
              {t.note && <span class="atlas-card-note">{t.note}</span>}
              <span class="atlas-card-foot">
                <span>{t.prep.length === 0 ? 'No prep yet' : `Prep ${done}/${t.prep.length}`}</span>
                <span class="atlas-open">Open dossier →</span>
              </span>
            </button>
          );
        })}
      </div>

      <TripDossier trip={open} year={year} onClose={() => setOpenId(null)} onEdit={(id) => { setOpenId(null); edit(id); }} />
      <TripSheet target={sheet} onClose={() => setSheet(null)} />
    </section>
  );
}
