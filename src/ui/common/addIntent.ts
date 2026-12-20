import { useEffect, useRef } from 'preact/hooks';

/** What + can start: the screens that own the forms listen for their kind. */
export type AddKind = 'task' | 'habit' | 'commitment' | 'goal' | 'trip' | 'pillar';

let pending: AddKind | null = null;
const listeners = new Set<(kind: AddKind) => void>();

/** Asks the screen for `kind` to open its add form: now if it is mounted, else when it mounts. Consumed once. */
export function requestAdd(kind: AddKind): void {
  pending = kind;
  for (const fn of [...listeners]) fn(kind);
}

/** Opens `open` when an add for `kind` is requested: a pending request on mount, or one made while mounted. */
export function useAddIntent(kind: AddKind, open: () => void): void {
  const latest = useRef(open);
  latest.current = open;
  useEffect(() => {
    const take = (k: AddKind) => {
      if (k !== kind || pending !== kind) return;
      pending = null;
      latest.current();
    };
    take(pending as AddKind);
    listeners.add(take);
    return () => { listeners.delete(take); };
  }, [kind]);
}
