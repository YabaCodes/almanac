import { useLiveQuery } from 'dexie-react-hooks';
import { entriesForDay, listHabits } from '../../data/repo';
import { checkinFor } from '../../domain/review';
import { ObsidianSheet } from './ObsidianSheet';

/** `day`'s Obsidian note with its own data, so the desktop rail can open it from any tab. Reads only while open. */
export function DayNoteSheet({ open, day, onClose }: { open: boolean; day: string; onClose: () => void }) {
  const data = useLiveQuery(
    async () => (open ? { habits: await listHabits(), entries: await entriesForDay(day) } : null), [open, day],
  );
  return (
    <ObsidianSheet
      open={open && !!data} day={day} habits={data?.habits ?? []} entries={data?.entries ?? []}
      checkin={data ? checkinFor(data.entries, day) : null} onClose={onClose}
    />
  );
}
