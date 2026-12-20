import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'preact/hooks';
import { createEntry, createMoment, listRecentPlaces } from '../../data/repo';
import type { Place } from '../../domain/types';
import { addDays, formatDay, wallClockDay } from '../../domain/day';
import { dueLabel } from '../../domain/commitments';
import { parseQuickAdd } from '../../domain/quickadd';
import { MAX_PHOTOS, preparePhoto, type PreparedPhoto } from '../../photos/process';
import { Icon } from '../common/Icon';
import { Sheet } from '../common/Sheet';
import { PlacePicker } from '../places/PlacePicker';
import { showToast } from '../common/Toast';
import { useSetting, useToday } from '../hooks';
import { useBytesUrl } from '../photos/usePhotoUrl';

function dayChip(day: string, today: string): string {
  if (day === today) return 'Today';
  if (day === addDays(today, -1)) return 'Yesterday';
  if (day === addDays(today, 1)) return 'Tomorrow';
  return formatDay(day, 'short');
}

interface Attached extends PreparedPhoto { key: string }
type PhotoNote = '' | 'failed' | 'full';

function AttachedPhoto({ photo, onRemove }: { photo: Attached; onRemove: () => void }) {
  const url = useBytesUrl(photo.thumb, photo.key);
  return (
    <li class="capture-photo">
      {url && <img src={url} alt="" />}
      <button type="button" class="capture-photo-remove" aria-label="Remove photo" onClick={onRemove}>
        <span><Icon name="X" size={14} /></span>
      </button>
    </li>
  );
}

/**
 * The centre + sheet: one line becomes a note, a moment or a commitment; photos make it a moment.
 * Nothing typed or attached is ever lost to a stray tap.
 */
export function CaptureSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const today = useToday();
  const [rollover] = useSetting<number>('rolloverHour', 4);
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<Attached[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [photoNote, setPhotoNote] = useState<PhotoNote>('');
  const [useTakenDay, setUseTakenDay] = useState(false);
  const [place, setPlace] = useState<Place | null>(null);
  const [pickingPlace, setPickingPlace] = useState(false);
  const recent = useLiveQuery(() => listRecentPlaces(), [], []);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  /** Bumped when the sheet is cleared, so a photo still being prepared for the old line is dropped. */
  const session = useRef(0);
  const nextKey = useRef(0);

  const parsed = parseQuickAdd(text, today);
  const hasText = text.trim() !== '';
  const commitmentLine = text.trimStart().startsWith('!');
  const withPhotos = photos.length > 0 && !commitmentLine; // a commitment ignores photos
  const taken = withPhotos && photos[0].takenAt ? wallClockDay(photos[0].takenAt, rollover) : null;
  const lineDay = parsed?.day ?? today;
  /**
   * The first photo's capture day (by the rollover, like everything else: 01:30 on Sunday is Saturday night),
   * offered when it differs from the line's day. Never a day still to come: a camera with a wrong clock must not
   * file the moment in the future. Used, the moment takes the photo's time too.
   */
  const offeredDay = taken !== null && taken.day !== lineDay && taken.day <= today ? taken.day : null;
  const onTakenDay = offeredDay !== null && useTakenDay;
  const day = onTakenDay ? offeredDay : lineDay;
  // A line that is only a day word stays unsavable, photos or not; photos alone (no text) save.
  const savable = parsed !== null || (withPhotos && !hasText);
  const type = parsed?.type === 'commitment' ? 'commitment' : withPhotos ? 'moment' : parsed?.type ?? null;

  useEffect(() => {
    if (!open) return;
    // The dialog opens in the parent's effect, after this one: focus once it is showing.
    const t = setTimeout(() => input.current?.focus(), 0);
    return () => clearTimeout(t);
  }, [open]);

  function clear() {
    session.current++;
    setText('');
    setPhotos([]);
    setPreparing(false);
    setPhotoNote('');
    setUseTakenDay(false);
    setPlace(null);
    setPickingPlace(false);
    setFailed(false);
  }

  function close() {
    clear();
    onClose();
  }

  /** Prepares picked files one at a time (a phone cannot hold several decoded 12 MP photos at once). */
  async function addFiles(files: File[]) {
    const mine = session.current;
    let room = MAX_PHOTOS - photos.length;
    setPhotoNote('');
    setPreparing(true);
    try {
      for (const file of files) {
        if (room <= 0) {
          setPhotoNote('full');
          break;
        }
        try {
          const prepared = await preparePhoto(file);
          if (session.current !== mine) return;
          const key = String(nextKey.current++);
          setPhotos((list) => [...list, { ...prepared, key }]);
          room--;
        } catch (err) {
          if (session.current !== mine) return;
          console.warn('Almanac could not use a photo', err);
          setPhotoNote('failed');
        }
      }
    } finally {
      if (session.current === mine) setPreparing(false);
    }
  }

  function removePhoto(key: string) {
    if (photos[0]?.key === key) setUseTakenDay(false);
    setPhotos((list) => list.filter((p) => p.key !== key));
    setPhotoNote('');
  }

  async function save() {
    if (!savable || preparing || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setFailed(false);
    try {
      if (parsed?.type === 'commitment' && parsed.dueDay !== null) {
        const { text: body, day: filed, tags, people } = parsed;
        const to = parsed.to ?? 'self';
        await createEntry({ type: 'commitment', text: body, day: filed, tags, people, extra: { to, dueDay: parsed.dueDay, status: 'open', closedOn: null }, place });
        showToast(`Saved: due ${dueLabel(parsed.dueDay, today)}`);
      } else if (withPhotos) {
        await createMoment(
          {
            type: 'moment', text: parsed?.text ?? '', day, time: onTakenDay ? taken!.time : undefined,
            tags: parsed?.tags ?? [], people: parsed?.people ?? [], place,
          },
          photos.map(({ full, thumb, width, height, takenAt }) => ({ full, thumb, width, height, takenAt })),
        );
        showToast(`Saved to ${dayChip(day, today)}`);
      } else if (parsed) {
        const { type: kind, text: body, day: filed, tags, people } = parsed;
        await createEntry({ type: kind, text: body, day: filed, tags, people, place });
        showToast(`Saved to ${dayChip(filed, today)}`);
      }
      clear();
      onClose();
    } catch {
      setFailed(true);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  let hint = '';
  if (failed) hint = "Couldn't save. Your text is still here.";
  else if (preparing) hint = 'Preparing photo…';
  else if (photoNote === 'failed') hint = "Couldn't use that photo";
  else if (photoNote === 'full') hint = `Up to ${MAX_PHOTOS} photos per moment`;
  else if (commitmentLine && photos.length > 0) hint = "Commitments don't keep photos";
  else if (hasText && !parsed) hint = 'Add a few words to save';

  return (
    <Sheet open={open} onClose={close} title="New entry" dismissOnBackdrop={!hasText && photos.length === 0 && !preparing && place === null}>
      <form class="habit-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <div class="field">
          <label for="capture-text">What happened?</label>
          <input
            id="capture-text" ref={input} type="text" autofocus enterkeyhint="done"
            autocomplete="off" autocapitalize="sentences" value={text}
            onInput={(e) => setText(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault(); // we submit ourselves, so a composing Enter can never save
              if (e.isComposing || e.keyCode === 229) return;
              void save();
            }}
          />
        </div>
        <div class="capture-photos">
          <div class="capture-photo-actions">
            <button
              type="button" class="btn" onClick={() => picker.current?.click()}
              disabled={commitmentLine || photos.length >= MAX_PHOTOS || preparing || saving}
            >
              <Icon name="Camera" size={20} />Add photo
            </button>
            <button type="button" class="btn" onClick={() => setPickingPlace(true)} disabled={saving}>
              {place ? `📍 ${place.name}` : <><Icon name="MapPin" size={20} />Add place</>}
            </button>
            {place && (
              <button type="button" class="capture-photo-remove-inline btn btn-quiet" aria-label="Remove place" onClick={() => setPlace(null)}>
                <Icon name="X" size={16} />
              </button>
            )}
            {offeredDay !== null && (
              <button type="button" class="capture-taken" aria-pressed={useTakenDay} onClick={() => setUseTakenDay((v) => !v)}>
                Taken {formatDay(offeredDay, 'short')} · Use that day
              </button>
            )}
          </div>
          <input
            ref={picker} type="file" accept="image/*" multiple class="sr-only" tabIndex={-1} aria-hidden="true"
            onChange={(e) => {
              const files = [...(e.currentTarget.files ?? [])];
              e.currentTarget.value = ''; // the same photo can be picked again after a Remove
              if (files.length > 0) void addFiles(files);
            }}
          />
          {photos.length > 0 && (
            <ul class="capture-photo-list">
              {photos.map((p) => <AttachedPhoto key={p.key} photo={p} onRemove={() => removePhoto(p.key)} />)}
            </ul>
          )}
        </div>
        <div class="capture-preview" data-testid="capture-preview" aria-live="polite">
          {savable && type && (
            <>
              <span class="chip chip-strong">{type === 'moment' ? 'Moment' : type === 'commitment' ? 'Commitment' : 'Note'}</span>
              {type === 'commitment' && parsed ? (
                <>
                  <span class="chip">Due {dueLabel(parsed.dueDay ?? today, today)}</span>
                  <span class="chip">To {parsed.to}</span>
                </>
              ) : (
                <span class="chip">{dayChip(day, today)}</span>
              )}
              {parsed?.people.map((p) => <span class="chip" key={`p-${p}`}>@{p}</span>)}
              {parsed?.tags.map((t) => <span class="chip" key={`t-${t}`}>#{t}</span>)}
            </>
          )}
        </div>
        <p class="capture-hint" aria-live="polite">{hint}</p>
        <div class="form-actions">
          <button type="button" class="btn btn-quiet" onClick={close}>Cancel</button>
          <button type="submit" class="btn btn-primary" disabled={!savable || preparing || saving}>Save</button>
        </div>
      </form>
      <PlacePicker
        open={pickingPlace} onClose={() => setPickingPlace(false)} recent={recent}
        onPick={(p) => { setPlace(p); setPickingPlace(false); }}
      />
    </Sheet>
  );
}
