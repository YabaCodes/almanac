import { modern, demo } from '../../layout';
import { useEffect, useRef, useState } from 'preact/hooks';
import { BackupError, exportBackup, restoreBackup, type BackupReason } from '../../data/backup';
import { currentTz, localDay } from '../../domain/day';
import { loadSync } from '../../sync';
import { APP_VERSION } from '../../version';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { Icon } from '../common/Icon';
import { showToast } from '../common/Toast';
import { useSetting } from '../hooks';
import { AccountSection } from './AccountSection';
import { THEMES, useTheme } from '../theme';
import { RhythmEditor } from '../rhythm/RhythmEditor';
import '../rhythm/rhythm.css';

const MESSAGES: Record<BackupReason, string> = {
  'not-json': "That file isn't a backup.",
  'not-almanac': 'That file is from another app.',
  'newer-format': 'That backup is from a newer version of Almanac. Update the app first.',
  'invalid-row': 'That backup is damaged, so nothing was changed.',
};

/** A stored rollover hour outside 0–6 (or not a whole number) displays as the default, 4. */
export function displayRollover(v: unknown): number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 6 ? v : 4;
}

/** True while an account is signed in on this device (false until sync has loaded, and in builds without sync). */
function useSignedIn(): boolean {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    let alive = true;
    let off: (() => void) | undefined;
    loadSync().then((m) => {
      if (!alive) return;
      const update = () => setSignedIn(m.getState().email !== null);
      update();
      off = m.subscribe(update);
    }, () => { /* sync unavailable: treat as signed out */ });
    return () => { alive = false; off?.(); };
  }, []);
  return signedIn;
}

const RESTORE_PROMPT = 'Replace everything on this device with this backup?';
const RESTORE_SYNC_NOTE = 'Anything saved to your account after this backup will come back on the next sync.';

const HOURS = [0, 1, 2, 3, 4, 5, 6];
const pad = (n: number) => `${String(n).padStart(2, '0')}:00`;

export function SettingsScreen() {
  const [rawRollover, setRollover] = useSetting<unknown>('rolloverHour', 4);
  const rollover = displayRollover(rawRollover);
  const [pending, setPending] = useState<File | null>(null);
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const signedIn = useSignedIn();
  const [theme, setTheme] = useTheme();

  function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function doExport() {
    setError('');
    try {
      const blob = await exportBackup();
      const name = `almanac-backup-${localDay(new Date(), currentTz(), rollover)}.json`;
      const file = new File([blob], name, { type: 'application/json' });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') return; // the share sheet was closed
          // NotAllowedError (Safari: the tap's permission ran out while the backup was built) or any
          // other share failure: save the file as a download instead.
        }
      }
      download(blob, name);
    } catch (err) {
      console.error('Almanac export failed', err);
      setError("Couldn't export the backup.");
    }
  }

  function clearPicker() {
    setPending(null);
    if (fileInput.current) fileInput.current.value = '';
  }

  async function doRestore() {
    const file = pending;
    clearPicker();
    if (!file) return;
    try {
      const { counts } = await restoreBackup(file);
      setError('');
      showToast(`Restored ${counts.entries + counts.habits + counts.habitSchedules + counts.plans} items`);
    } catch (err) {
      setError(err instanceof BackupError ? MESSAGES[err.reason] : "Couldn't restore the backup. Nothing was changed.");
    }
  }

  return (
    <>
      <div class="screen-head"><h1>Settings</h1></div>

      <AccountSection />
      <p><a href="?unified=1" style={{ color: "inherit" }}>Open unified Almanac</a></p>

      {!demo && <section class="card settings-section">
        <h2>Layout</h2>
        <button type="button" class="btn btn-quiet" onClick={() => {
          localStorage.setItem('almanac-layout', modern ? 'classic' : 'five');
          location.reload();
        }}>{modern ? 'Switch to Classic' : 'Switch to five pages'}</button>
      </section>}
      <section class="card settings-section" aria-labelledby="set-theme">
        <h2 id="set-theme">Theme</h2>
        <fieldset class="field seg" role="radiogroup" aria-labelledby="set-theme">
          {THEMES.map((t) => (
            <label key={t.value} class="seg-choice">
              <input
                type="radio" name="theme" value={t.value} checked={theme === t.value}
                onChange={() => setTheme(t.value)}
              />
              {t.label}
            </label>
          ))}
        </fieldset>
        <p>This applies on this device only.</p>
      </section>

      <section class="card settings-section" aria-labelledby="set-habits">
        <h2 id="set-habits">Habits</h2>
        <a class="settings-link" href="#/habits">Habits<Icon name="ChevronRight" size={20} /></a>
      </section>

      <RhythmEditor />

      <section class="card settings-section" aria-labelledby="set-day">
        <h2 id="set-day">Day</h2>
        <div class="field">
          <label for="day-ends">Day ends at</label>
          <select id="day-ends" value={String(rollover)} onChange={(e) => setRollover(Number(e.currentTarget.value))}>
            {HOURS.map((h) => <option key={h} value={String(h)}>{pad(h)}</option>)}
          </select>
        </div>
        <p>Anything you log before this time counts towards the previous day. This applies on this device only.</p>
      </section>

      <section class="card settings-section" aria-labelledby="set-backup">
        <h2 id="set-backup">Backup</h2>
        <button type="button" class="btn btn-primary" onClick={() => void doExport()}>Export backup</button>
        <div class="field">
          <label for="restore-file">Restore from file</label>
          <input
            id="restore-file" ref={fileInput} class="settings-input-file" type="file"
            accept="application/json,.json"
            onChange={(e) => { setError(''); setPending(e.currentTarget.files?.[0] ?? null); }}
          />
        </div>
        {error && <p class="settings-error" role="alert">{error}</p>}
        <p>Photos aren't in the backup file. They stay on this device and in your account.</p>
      </section>

      <section class="card settings-section" aria-labelledby="set-about">
        <h2 id="set-about">About</h2>
        <p>Almanac v{APP_VERSION}</p>
      </section>

      <ConfirmDialog
        open={pending !== null}
        message={signedIn ? `${RESTORE_PROMPT} ${RESTORE_SYNC_NOTE}` : RESTORE_PROMPT}
        confirmLabel="Replace"
        onConfirm={() => void doRestore()}
        onCancel={clearPicker}
      />
    </>
  );
}
