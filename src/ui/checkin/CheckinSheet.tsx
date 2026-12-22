import {usePreview} from '../today/preview';
import { useRef, useState } from 'preact/hooks';
import { saveCheckin } from '../../data/repo';
import { Sheet } from '../common/Sheet';
import { showToast } from '../common/Toast';

const SCALE = [1, 2, 3, 4, 5];

function Scale({ legend, hint, name, value, onChange }: {
  legend: string; hint: string; name: string; value: number | null; onChange: (n: number) => void;
}) {
  return (
    <fieldset class="field">
      <legend>{legend}</legend>
      <div class="checkin-scale">
        {SCALE.map((n) => (
          <label key={n} class="seg-choice">
            <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} />
            {n}
          </label>
        ))}
      </div>
      <p class="checkin-hint">{hint}</p>
    </fieldset>
  );
}

type Checkin = { mood: number; energy: number } | null;

/** The 60-second check-in: mood and energy for the day, 1 to 5. Saving again updates the day's check-in. */
export function CheckinSheet({ open, day, current, onClose }: { open: boolean; day: string; current: Checkin; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Daily Check-in">
      {open && <CheckinForm day={day} current={current} onClose={onClose} />}
    </Sheet>
  );
}

/** Mounted each time the sheet opens, so it starts from the day's saved check-in. */
function CheckinForm({ day, current, onClose }: { day: string; current: Checkin; onClose: () => void }) {
  const draft=usePreview();
  const [mood, setMood] = useState<number | null>(current?.mood ?? null);
  const [energy, setEnergy] = useState<number | null>(current?.energy ?? null);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);

  async function save() {
    if (mood === null || energy === null || inFlight.current) return;
    if(draft){draft.rate({mood,energy});onClose();return;}
    inFlight.current = true;
    try {
      await saveCheckin(day, { mood, energy });
      onClose();
      showToast('Check-in saved');
    } catch {
      setFailed(true);
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <form class="habit-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <Scale legend="Mood" hint="1 low · 5 great" name="checkin-mood" value={mood} onChange={setMood} />
      <Scale legend="Energy" hint="1 drained · 5 charged" name="checkin-energy" value={energy} onChange={setEnergy} />
      {failed && <p class="field-error">Couldn't save. Try again.</p>}
      <div class="form-actions">
        <button type="button" class="btn btn-quiet" onClick={onClose}>Cancel</button>
        <button type="submit" class="btn btn-primary" disabled={mood === null || energy === null}>{draft?'Try check-in':'Save'}</button>
      </div>
    </form>
  );
}
