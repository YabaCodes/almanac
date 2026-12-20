import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useState } from 'preact/hooks';
import { currentTz, localDay } from '../domain/day';
import { getSetting, setSetting } from '../data/repo';

/** A setting from the local database; updates live when it changes. */
export function useSetting<T>(key: string, fallback: T): [T, (v: T) => void] {
  const stored = useLiveQuery(() => getSetting<T>(key, fallback), [key]);
  const set = useCallback((v: T) => { void setSetting(key, v); }, [key]);
  return [stored === undefined ? fallback : stored, set];
}

/** The local day (YYYY-MM-DD) honouring the rollover hour; refreshed every minute and on return to the app. */
export function useToday(): string {
  const [rollover] = useSetting<number>('rolloverHour', 4);
  const compute = useCallback(() => import.meta.env.MODE==='showcase'?'2027-05-14':localDay(new Date(), currentTz(), rollover), [rollover]);
  const [today, setToday] = useState(compute);
  useEffect(() => {
    const refresh = () => setToday(compute());
    refresh();
    const timer = setInterval(refresh, 60_000);
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [compute]);
  return today;
}
