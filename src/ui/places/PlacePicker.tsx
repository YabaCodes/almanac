import { useEffect, useRef, useState } from 'preact/hooks';
import type { Place } from '../../domain/types';
import { PlaceLookupError, reversePlace, searchPlaces } from '../../places/photon';
import { Icon } from '../common/Icon';
import { Sheet } from '../common/Sheet';

const UNAVAILABLE = "Location isn't available. Search instead.";
type Status = 'idle' | 'searching' | 'done' | 'error';

function describe(p: Place): string {
  return p.city && p.city !== p.name ? `${p.name}, ${p.city}, ${p.country}` : `${p.name}, ${p.country}`;
}

function currentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('no geolocation'));
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  });
}

/**
 * The "Add place" sheet: "Here" (the phone's location, asked for only on that tap) or a search. Nothing is picked
 * unless a result is tapped; the newest search always wins and failures leave the sheet usable.
 */
export function PlacePicker({ open, onClose, onPick, recent }: {
  open: boolean; onClose: () => void; onPick: (p: Place) => void; recent: Place[];
}) {
  const [searching, setSearching] = useState(false); // the search box is showing
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState('');
  const run = useRef(0); // identifies the newest search; older answers are dropped
  const abort = useRef<AbortController | null>(null);
  const hereRun = useRef(0); // the same for the newest "Here"

  function cancel() {
    run.current++;
    abort.current?.abort();
    abort.current = null;
  }

  useEffect(() => {
    if (open) return;
    cancel();
    hereRun.current++;
    setSearching(false); setQuery(''); setResults([]); setStatus('idle'); setLocating(false); setNote('');
  }, [open]);
  useEffect(() => () => { cancel(); hereRun.current++; }, []);

  useEffect(() => {
    const text = query.trim();
    cancel();
    if (!searching || text.length < 2) {
      setStatus('idle'); setResults([]);
      return;
    }
    const mine = run.current;
    const controller = new AbortController();
    abort.current = controller;
    setStatus('searching'); setResults([]);
    const timer = setTimeout(async () => {
      try {
        const found = await searchPlaces(text, controller.signal);
        if (run.current !== mine) return;
        setResults(found); setStatus('done');
      } catch (err) {
        if (run.current !== mine || (err instanceof DOMException && err.name === 'AbortError')) return;
        if (!(err instanceof PlaceLookupError)) console.warn('Almanac place search failed', err);
        setResults([]); setStatus('error');
      }
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, searching]);

  async function here() {
    if (locating) return;
    const mine = ++hereRun.current;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    setLocating(true); setNote('');
    try {
      const pos = await currentPosition();
      if (hereRun.current !== mine) return;
      const place = await reversePlace(pos.coords.latitude, pos.coords.longitude, controller.signal);
      if (hereRun.current !== mine) return;
      if (!place) throw new Error('no place at this spot');
      setLocating(false);
      onPick(place);
    } catch {
      if (hereRun.current !== mine) return;
      setLocating(false); setNote(UNAVAILABLE); setSearching(true);
    } finally {
      clearTimeout(timer);
    }
  }

  const text = query.trim();
  const shown = text.length < 2 ? recent : results;
  return (
    <Sheet open={open} onClose={onClose} title="Add place">
      <div class="habit-form place-picker">
        <div class="place-options">
          <button type="button" class="btn" onClick={() => void here()} disabled={locating}>
            <Icon name="MapPin" size={20} />Here
          </button>
          <button type="button" class="btn" aria-pressed={searching} onClick={() => setSearching(true)}>Search places</button>
        </div>
        <p class="capture-hint" aria-live="polite">{locating ? 'Finding where you are…' : note}</p>
        {searching && (
          <div class="field">
            <label for="place-query">Place name</label>
            <input
              id="place-query" type="text" autofocus autocomplete="off" autocapitalize="words" enterkeyhint="search"
              value={query} onInput={(e) => setQuery(e.currentTarget.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
            />
          </div>
        )}
        <p class="capture-hint" aria-live="polite">
          {status === 'searching' ? 'Searching…'
            : status === 'error' ? "Couldn't search places. Check your connection."
            : status === 'done' && results.length === 0 ? 'No places found' : ''}
        </p>
        {shown.length > 0 && status !== 'error' && (
          <>
            {text.length < 2 && <p class="place-heading">Recent</p>}
            <ul class="place-list" aria-label={text.length < 2 ? 'Recent places' : 'Results'}>
              {shown.map((p) => (
                <li key={`${p.name}|${p.country}|${p.lat}|${p.lng}`}>
                  <button type="button" class="place-option" onClick={() => onPick(p)}>{describe(p)}</button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Sheet>
  );
}
