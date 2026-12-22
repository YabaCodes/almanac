import { useState, useEffect } from 'preact/hooks';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bookmark, Camera, MapPin, Plane, Plus, ChevronRight } from 'lucide-preact';
import { createMoment, editMoment, pinTrip, listTrips, softDeleteEntry, undoDelete } from '../data/repo';
import { formatDay } from '../domain/day';
import { atlasTrips, dateRange, type AtlasTrip } from '../ui/atlas/atlasModel';
import { TripDossier } from '../ui/atlas/TripDossier';
import { TripSheet, type TripTarget } from '../ui/trips/TripSheet';
import { db } from '../data/db';
import { planYear } from '../domain/planYear';
import { archivePlan, unarchivePlan, listPlans, savePlan } from '../data/plans';
import { preparePhoto, MAX_PHOTOS, type PreparedPhoto } from '../photos/process';
import { PhotoStrip, PhotoThumb } from '../ui/photos/PhotoStrip';
import { PhotoViewer } from '../ui/photos/PhotoViewer';
import { useAddIntent } from '../ui/common/addIntent';
import { Sheet } from '../ui/common/Sheet';
import { showToast } from '../ui/common/Toast';
import { Page, useView } from './shared';
import { land } from './land';
import type { Entry } from '../domain/types';

function Postcard({ city }: { city: string }) {
  const japan = city === 'Kyoto',
    port = city === 'Lisbon' || city === 'Sydney';
  const sydney = city === 'Sydney';
  const sky = sydney ? '#a1cade' : japan ? '#eaa490' : port ? '#f0c487' : '#92c4c6';
  return (
    <svg viewBox="0 0 340 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true" class="postcard">
      <rect width="340" height="160" fill={sky} />
      <circle cx={japan ? 249 : 100} cy={56} r="29" fill="#fff1c3" />
      <path d="M0 89Q31 66 72 84L133 60 194 86 270 60 340 80V160H0" fill="#8f7780" opacity=".48" />
      {!port && (
        <>
          <path d="M0 114Q105 86 147 34L174 34Q217 89 340 113V160H0" fill={japan ? '#656485' : '#41687a'} />
          <path d="M116 64L147 34H174L199 59L175 50 179 58 158 47 146 57 148 50Z" fill="#ffe8c9" />
        </>
      )}
      <path d="M0 62Q61 115 171 112T340 75V160H0" fill="#34495c" />
      <path d="M0 112H340V160H0" fill={port ? '#568b9c' : '#6c91a1'} />
      {Array.from({ length: 28 }, (_, i) => (
        <path
          key={i}
          d={'M' + ((i * 67) % 330) + ' ' + (116 + ((i * 23) % 42)) + 'h' + (6 + (i % 4) * 9)}
          stroke="#fff1d2"
          opacity=".4"
        />
      ))}
      {sydney && (
        <g fill="#fff0d2">
          <path d="M112 119Q103 78 70 58Q123 63 155 113Q152 79 127 39Q178 48 192 108Q193 73 244 68L219 119Z" />
          <path d="M62 109H267V114H62Z" fill="#d99661" />
          <path d="M111 109Q127 84 153 109M162 109Q175 89 190 109M198 109Q214 81 229 109" fill="#a49894" />
        </g>
      )}
      {port &&
        !sydney &&
        Array.from({ length: 16 }, (_, i) => (
          <g key={i} transform={'translate(' + i * 22 + ' ' + (60 + ((i * 39) % 37)) + ')'}>
            <path fill={['#bd6648', '#e4a055', '#f8ddab', '#e98367'][i % 4]} d="M0 0L12 -9 23 0V58H0Z" />
            <path d="M4 5h5v8H4ZM14 5h5v8H14ZM4 19h5v8H4ZM14 19h5v8H14Z" fill="#523f4d" />
          </g>
        ))}
      {port && <path d="M0 112H340V160H0" fill="#4e889b" />}
      <path d="M0 126Q90 154 172 157Q272 144 340 109V160H0" fill="#152f3f" />
      {japan ? (
        <g fill="#3e293d">
          <path d="M52 150L56 64H86L90 150ZM70 16l2 38h-4Z" />
          {[0, 1, 2, 3].map((n) => (
            <path
              key={n}
              d="M-44 0Q-15 -3 0 -22Q15 -3 44 0Q0 12 -44 0"
              transform={'translate(71 ' + (56 + n * 20) + ') scale(' + (0.62 + n * 0.18) + ')'}
            />
          ))}
        </g>
      ) : (
        <g fill="#fff1cd">
          <path d="M215 133L234 96V133ZM237 132V109L250 132Z" />
          <path d="M211 135H255L248 140H216Z" fill="#192c43" />
        </g>
      )}
      {!port &&
        Array.from({ length: 28 }, (_, i) => (
          <path
            key={i}
            d="M0 -1L-0.12 -.54H-.07L-.17 -.23H-.09L-.19 0H.19L.09 -.23H.17L.07 -.54H.12Z"
            transform={
              'translate(' +
              (i * 3 + 267) +
              ' ' +
              (150 - i) +
              ') scale(' +
              (10 + i * (1 + (i % 4) * 0.63)) +
              ')'
            }
            fill="#142d3e"
          />
        ))}
      <path
        d="M211 26q6 0 8 4q3 -5 9 -6M195 32q4 0 6 3q3 -4 7 -4"
        fill="none"
        stroke="#3e3b51"
        stroke-width="1.5"
      />
    </svg>
  );
}
const cities: Record<string, number[]> = {
  Kyoto: [135.76, 35],
  Lisbon: [-9.13, 38.72],
  Sydney: [151.21, -33.87],
  Vancouver: [-123.12, 49.28],
};
function World({ trips, today, open }: { trips: AtlasTrip[]; today: string; open: (id: string) => void }) {
  const pins = useLiveQuery(
    async () => new Map((await listTrips()).map((e) => [e.id, e.extra.pin as number[] | undefined])),
    [],
  );
  const [placing, place] = useState('');
  const coord = (t: AtlasTrip) => pins?.get(t.id) || cities[t.name];
  return (
    <div class="panel mapPanel">
      <div class="mapArea">
        <svg viewBox="0 0 360 145" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <pattern id="dots" x="0" y="0" width="1.85" height="1.85" patternUnits="userSpaceOnUse">
              <circle cx=".9" cy=".9" r=".68" fill="#96bac5" />
            </pattern>
          </defs>
          <path d={land} fill="#30455b" />
          <path d={land} fill="url(#dots)" opacity=".74" />
        </svg>
        {trips.map((t) => {
          const c = coord(t);
          return (
            c && (
              <button
                key={t.id}
                title={t.name}
                aria-label={'Open ' + t.name}
                class="mapDot"
                data-east={c[0] > 125}
                data-past={t.endDay < today}
                style={{ left: (180 + c[0]) / 3.6 + '%', top: (85 - c[1]) / 1.45 + '%' }}
                onClick={() => open(t.id)}
              >
                <i />
                <span>{t.name}</span>
              </button>
            )
          );
        })}
        {placing && (
          <button
            class="placeMap"
            aria-label="Place pin on map"
            onClick={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              void pinTrip(placing, [
                ((e.clientX - box.left) / box.width) * 360 - 180,
                85 - ((e.clientY - box.top) / box.height) * 145,
              ]);
              place('');
            }}
          />
        )}
      </div>
      <div class="pinKey">
        <small>● Visited</small>
        <small>● Planned</small>
        {placing ? (
          <button onClick={() => place('')}>Tap map to pin · Cancel</button>
        ) : (
          <select
            aria-label="Place a trip on the map"
            value=""
            onChange={(e) => place(e.currentTarget.value)}
          >
            <option value="">Set pin</option>
            {trips.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}

function MemoryForm({ today, close, entry }: { today: string; close: () => void; entry: Entry | null }) {
  const [city, setCity] = useState(
    String(entry?.extra.city ?? entry?.place?.city ?? entry?.place?.name ?? ''),
  );
  const [text, setText] = useState(entry?.text ?? '');
  const [date, when] = useState(entry?.day ?? today);
  const [photo, attach] = useState<PreparedPhoto>();
  const [view, viewPhoto] = useState<string>('');
  const [url, preview] = useState('');
  useEffect(() => {
    if (!photo) return;
    const objectURL = URL.createObjectURL(new Blob([photo.thumb], { type: 'image/jpeg' }));
    preview(objectURL);
    return () => URL.revokeObjectURL(objectURL);
  }, [photo]);
  const [busy, set] = useState(false);
  const [error, warn] = useState('');
  async function upload(file: File) {
    set(true);
    warn('');
    try {
      attach(await preparePhoto(file));
    } catch {
      warn('Choose a JPEG or PNG image.');
    } finally {
      set(false);
    }
  }
  async function save() {
    if (busy) return;
    set(true);

    try {
      if (entry) await editMoment(entry.id, text.trim(), date, city.trim(), photo);
      else
        await createMoment(
          { type: 'moment', day: date, text: text.trim(), extra: { city: city.trim() } },
          photo ? [photo] : [],
        );
      close();
    } catch {
      warn('Couldn’t save this memory. Try again.');
      set(false);
    }
  }
  return (
    <form
      class="habit-form"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <label class="field">
        Place
        <input type="text" value={city} onInput={(e) => setCity(e.currentTarget.value)} />
      </label>
      <label class="field">
        When
        <input type="date" max={today} required value={date} onInput={(e) => when(e.currentTarget.value)} />
      </label>
      <label class="field">
        Memory
        <textarea rows={3} required value={text} onInput={(e) => setText(e.currentTarget.value)} />
      </label>
      {entry && (
        <>
          <PhotoStrip entryId={entry.id} photoIds={entry.photoIds} onOpen={viewPhoto} />
          <PhotoViewer photo={view ? { entryId: entry.id, id: view } : null} onClose={() => viewPhoto('')} />
        </>
      )}
      {url && <img class="memoryPhoto" src={url} alt={city} />}
      <label class="field">
        Photo
        <input
          type="file"
          disabled={busy || (entry?.photoIds.length ?? 0) >= MAX_PHOTOS}
          accept="image/png,image/jpeg"
          onChange={(e) => {
            const f = e.currentTarget.files?.[0];
            if (f) void upload(f);
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <div class="form-actions">
        {entry && (
          <button
            type="button"
            class="btn btn-quiet"
            onClick={async () => {
              await softDeleteEntry(entry.id);
              close();
              showToast('Memory removed', { label: 'Undo', run: () => void undoDelete(entry.id) });
            }}
          >
            Delete
          </button>
        )}
        <button class="btn btn-primary" disabled={busy || !text.trim()}>
          Save memory
        </button>
      </div>
    </form>
  );
}

export function Atlas({ today }: { today: string }) {
  const entries = useLiveQuery(() => listTrips(), []) ?? [];
  const year = planYear(today);
  const memories = (
    useLiveQuery(
      () =>
        db.entries
          .where('type')
          .equals('moment')
          .filter((e) => !e.deletedAt)
          .toArray(),
      [],
    ) ?? []
  ).sort((a, b) => b.day.localeCompare(a.day));
  const trips = atlasTrips(entries, year, today, true);
  const [id, open] = useState('');
  const [sheet, edit] = useState<TripTarget>(null);
  const [memory, log] = useState<Entry | null | undefined>(undefined);
  const wish = useLiveQuery(() => listPlans('destination'), []) ?? [];
  const [draft, write] = useState('');
  const windows = wish.filter((p) => p.data.window && p.data.year === year);
  const { tab, control, pick } = useView(['Trips', 'Memories', 'Wishlist'], 'atlas-tab');
  useAddIntent('trip', () => {
    if (tab === 'Memories') log(null);
    else if (tab === 'Wishlist') document.getElementById('wish')?.focus();
    else edit({ day: today });
  });
  const future = trips.filter((t) => t.endDay >= today),
    past = trips.filter((t) => t.endDay < today).reverse();
  const tripCard = (t: AtlasTrip) => (
    <button class="panel travelCard" onClick={() => open(t.id)} key={t.id}>
      <Postcard city={t.name} />
      <div>
        <h2>
          {t.name}
          <ChevronRight size={18} />
        </h2>
        <p>
          {dateRange(t.startDay, t.endDay, year)} · {t.days} days
        </p>
        {t.prep.length > 0 && t.endDay >= today && (
          <small>
            {t.prep.filter((p) => p.done).length} of {t.prep.length} prepared
          </small>
        )}
      </div>
    </button>
  );
  return (
    <Page
      title="Atlas"
      subtitle={
        past.length + ' trips taken · ' + future.length + ' planned · ' + memories.length + ' memories'
      }
      tools={control}
    >
      {tab === 'Trips' ? (
        <>
          <div class="split travelGrid">
            <World trips={trips} today={today} open={open} />
            <div class="nextTravel">
              <div class="barHead">
                <h2>
                  <Plane />
                  Up next
                </h2>
                <button class="textBtn" onClick={() => edit({ day: today })}>
                  Plan trip
                </button>
              </div>
              {future[0] ? (
                tripCard(future[0])
              ) : (
                <p>{windows.length ? 'Add dates when your plans are confirmed.' : 'No trips ahead yet.'}</p>
              )}
            </div>
          </div>
          {windows.length > 0 && (
            <section class="panel windows">
              <div class="barHead">
                <h2>Travel plans · {year}</h2>
                <button class="textBtn" onClick={() => pick('Wishlist')}>
                  Wishlist
                </button>
              </div>
              <div class="projectionGrid">
                {windows.map((p) => (
                  <details key={p.id}>
                    <summary>
                      {p.title}
                      <small>{String(p.data.window)}</small>
                    </summary>
                    <p>{String(p.data.detail || '')}</p>
                    <button class="textBtn" onClick={() => edit({ day: today })}>
                      Plan trip
                    </button>
                  </details>
                ))}
              </div>
            </section>
          )}
          {future.length > 1 && <div class="travelList">{future.slice(1).map(tripCard)}</div>}
          <div class="barHead sectionBar">
            <h2>
              <MapPin />
              Past journeys
            </h2>
            <button class="textBtn" onClick={() => pick('Memories')}>
              See memories
            </button>
          </div>
          <div class="travelList">{past.map(tripCard)}</div>
          <small class="credit">Map data · Natural Earth</small>
        </>
      ) : tab === 'Memories' ? (
        <>
          <div class="barHead sectionBar">
            <h2>
              <Camera />
              Your travel journal
            </h2>
            <button class="textBtn" onClick={() => log(null)}>
              Add memory
            </button>
          </div>
          {!memories.length && <p>Save a photo or a few words about a place you visited.</p>}
          <div class="travelList">
            {memories.map((e) => (
              <button class="panel travelCard" key={e.id} onClick={() => log(e)}>
                {e.photoIds.length ? (
                  <PhotoThumb id={e.photoIds[0]} entryId={e.id} />
                ) : (
                  <Postcard city={String(e.extra.city)} />
                )}
                <div>
                  <h2>{String(e.extra.city || e.place?.city || e.place?.name || 'Moment')}</h2>
                  <p>{formatDay(e.day, 'long')}</p>
                  {e.text}
                </div>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div class="panel wishes">
          <h2>
            <Bookmark />
            Places to go
          </h2>
          <form
            class="wish"
            onSubmit={async (e) => {
              e.preventDefault();
              if (draft.trim() && !wish.some((p) => p.title === draft.trim())) {
                await savePlan({ kind: 'destination', title: draft.trim(), data: {} });
                write('');
              }
            }}
          >
            <input
              id="wish"
              value={draft}
              onInput={(e) => write(e.currentTarget.value)}
              placeholder="Add a destination"
              aria-label="Destination"
            />
            <button class="btn btn-primary" aria-label="Save place">
              <Plus />
            </button>
          </form>
          {wish.map((place) => (
            <div class="barHead" key={place.id}>
              <span>{place.title}</span>
              <button
                class="textBtn"
                onClick={async () => {
                  await archivePlan(place.id);
                  showToast('Removed from wishlist', {
                    label: 'Undo',
                    run: () => void unarchivePlan(place.id),
                  });
                }}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
      <TripDossier
        trip={trips.find((t) => t.id === id) ?? null}
        year={year}
        onClose={() => open('')}
        onEdit={(key) => {
          open('');
          edit({ trip: entries.find((e) => e.id === key)! });
        }}
      />
      <TripSheet target={sheet} onClose={() => edit(null)} />
      <Sheet
        title={memory ? 'Edit memory' : 'New memory'}
        open={memory !== undefined}
        onClose={() => log(undefined)}
      >
        {memory !== undefined && <MemoryForm entry={memory} today={today} close={() => log(undefined)} />}
      </Sheet>
    </Page>
  );
}
