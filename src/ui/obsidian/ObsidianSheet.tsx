import { useMemo } from 'preact/hooks';
import { dailyNote } from '../../domain/obsidian';
import type { Entry, Habit } from '../../domain/types';
import { Sheet } from '../common/Sheet';
import { showToast } from '../common/Toast';
import '../rhythm/rhythm.css';

/** The day as an Obsidian daily note (markdown with front matter): copy it, share it or download `YYYY-MM-DD.md`. */
export function ObsidianSheet({ open, day, habits, entries, checkin, onClose }: {
  open: boolean; day: string; habits: Habit[]; entries: Entry[]; checkin: { mood: number; energy: number } | null; onClose: () => void;
}) {
  const note = useMemo(() => (open ? dailyNote({ day, habits, entries, checkin }) : ''), [open, day, habits, entries, checkin]);
  const name = `${day}.md`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(note);
      showToast('Copied the note');
    } catch {
      showToast("Couldn't copy. Use Download .md instead.");
    }
  }

  async function share() {
    try {
      await navigator.share({ title: name, text: note });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return; // the share sheet was closed
      showToast("Couldn't share. Use Download .md instead.");
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([note], { type: 'text/markdown' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  return (
    <Sheet open={open} onClose={onClose} title="Obsidian daily note">
      {open && (
        <div class="habit-form">
          <pre class="obs-preview" aria-label={`Preview of ${name}`}>{note}</pre>
          <div class="obs-actions">
            <button type="button" class="btn btn-primary" onClick={() => void copy()}>Copy</button>
            {typeof navigator.share === 'function' && <button type="button" class="btn" onClick={() => void share()}>Share</button>}
            <button type="button" class="btn" onClick={download}>Download .md</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
