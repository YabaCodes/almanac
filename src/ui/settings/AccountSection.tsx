import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'preact/hooks';
import { db, HELD_PREFIX } from '../../data/db';
import { pendingPhotos } from '../../data/repo';
import { currentTz } from '../../domain/day';
import { loadSync, type SyncModule } from '../../sync';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { showToast } from '../common/Toast';
import { useSetting } from '../hooks';
import { heldText, lastSyncedText, photosWaitingText } from './syncStatus';

type SyncState = ReturnType<SyncModule['getState']>;

/** Settings › Account. Loads the sync chunk when shown; nothing here imports supabase-js directly. */
export function AccountSection() {
  const [sync, setSync] = useState<SyncModule | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    loadSync().then((m) => { if (alive) setSync(m); }, () => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);
  return (
    <section class="card settings-section" aria-labelledby="set-account">
      <h2 id="set-account">Account</h2>
      {failed ? <p>Sync couldn't load. Open Settings again in a moment.</p>
        : sync === null ? null
        : !sync.isConfigured() ? <p>Sync isn't set up in this build.</p>
        : <Account sync={sync} />}
    </section>
  );
}

function Account({ sync }: { sync: SyncModule }) {
  const [state, setState] = useState<SyncState>(sync.getState());
  useEffect(() => {
    const off = sync.subscribe(() => setState(sync.getState()));
    setState(sync.getState());
    void sync.refreshAccount();
    return off;
  }, [sync]);
  if (!state.accountChecked) return null;
  return state.email ? <SignedIn sync={sync} state={state} /> : <SignInForm sync={sync} />;
}

/** The current time, refreshed every `ms` while mounted (for "2 min ago"). */
function useNow(ms: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

function SignedIn({ sync, state }: { sync: SyncModule; state: SyncState }) {
  const [lastSynced] = useSetting<string | null>('lastSyncedAt', null);
  const now = useNow(30_000);
  const [confirming, setConfirming] = useState(false);
  const held = heldText(useLiveQuery(() => db.meta.where('key').startsWith(HELD_PREFIX).count(), [], 0));
  const photosWaiting = photosWaitingText(useLiveQuery(async () => (await pendingPhotos()).length, [], 0));
  const status = state.phase === 'syncing' ? 'Syncing…'
    : state.phase === 'error' && state.message ? state.message
    : lastSyncedText(lastSynced, now, currentTz());

  async function run(full: boolean) {
    const result = await (full ? sync.fullResync() : sync.syncNow());
    if ('skipped' in result && result.skipped === 'offline') showToast("You're offline. Almanac will sync when you're back.");
    if ('skipped' in result && result.skipped === 'signed-out') void sync.refreshAccount();
  }

  return (
    <>
      <p class="account-email">{state.email}</p>
      <p class="account-status" role="status">{status}</p>
      {held && <p class="account-held">{held}</p>}
      {photosWaiting && <p class="account-photos">{photosWaiting}</p>}
      <div class="account-actions">
        <button type="button" class="btn btn-primary" onClick={() => void run(false)}>Sync now</button>
        <button type="button" class="btn" onClick={() => void run(true)}>Full resync</button>
        <button type="button" class="btn" onClick={() => setConfirming(true)}>Sign out</button>
      </div>
      <ConfirmDialog
        open={confirming}
        message="Sign out? Your data stays on this device."
        confirmLabel="Sign out"
        onConfirm={() => { setConfirming(false); void sync.signOut(); }}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}

function SignInForm({ sync }: { sync: SyncModule }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const intent = useRef<'sign-in' | 'create'>('sign-in');
  const passwordInput = useRef<HTMLInputElement>(null);

  /** "Create account" offers the password manager a new password; set at once so it holds at submit. */
  function markCreating(on: boolean) {
    setCreating(on);
    if (passwordInput.current) passwordInput.current.autocomplete = on ? 'new-password' : 'current-password';
  }

  async function submit(e: Event) {
    e.preventDefault();
    const create = intent.current === 'create';
    intent.current = 'sign-in';
    if (busy) return;
    const problem = !email.trim() ? 'Enter your email.' : !password ? 'Enter your password.' : '';
    if (problem) {
      markCreating(false);
      setError(problem);
      return;
    }
    setError('');
    setBusy(true);
    markCreating(create);
    const result = await (create ? sync.signUp(email, password) : sync.signIn(email, password));
    setBusy(false);
    markCreating(false);
    if (!result.ok) setError(result.message);
  }

  return (
    <form class="account-form" onSubmit={(e) => void submit(e)} noValidate>
      <p>Sign in to keep a copy of your year safe and see it on your other devices.</p>
      <div class="field">
        <label for="account-email">Email</label>
        <input
          id="account-email" type="email" name="email" autocomplete="username" autocapitalize="none"
          spellcheck={false} value={email} onInput={(e) => { setEmail(e.currentTarget.value); setError(''); }}
        />
      </div>
      <div class="field">
        <label for="account-password">Password</label>
        <input
          id="account-password" ref={passwordInput} type="password" name="password"
          autocomplete={creating ? 'new-password' : 'current-password'}
          value={password} onInput={(e) => { setPassword(e.currentTarget.value); setError(''); }}
        />
      </div>
      {error && <p class="settings-error" role="alert">{error}</p>}
      <div class="account-actions">
        <button type="submit" class="btn btn-primary" disabled={busy}>Sign in</button>
        <button
          type="submit" class="btn" disabled={busy}
          onClick={() => { intent.current = 'create'; markCreating(true); }}
        >
          Create account
        </button>
      </div>
    </form>
  );
}
