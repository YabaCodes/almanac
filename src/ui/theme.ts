import { liveQuery } from 'dexie';
import { useEffect, useState } from 'preact/hooks';
import { getSetting, setSetting } from '../data/repo';

export type Theme = 'horizon-light' | 'obsidian-dark' | 'solarized';
export const THEMES: { value: Theme; label: string }[] = [
  { value: 'horizon-light', label: 'Horizon Light' },
  { value: 'obsidian-dark', label: 'Obsidian Dark' },
  { value: 'solarized', label: 'Solarized' },
];
export const THEME_KEY = import.meta.env.MODE === 'showcase' ? 'almanac-five-theme' : 'almanac-theme';
const COLORS: Record<Theme, string> = { 'horizon-light': '#F3EFE7', 'obsidian-dark': '#0A0B10', solarized: '#002029' };

export function asTheme(v: unknown): Theme {
  return v === 'obsidian-dark' || v === 'solarized' || v === 'horizon-light' ? v : 'horizon-light';
}

/** Puts the theme on <html> and the browser's theme colour. */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORS[theme]);
}

/** The theme this device last used, read synchronously so the first paint is already themed. */
export function storedTheme(): Theme {
  try { return asTheme(localStorage.getItem(THEME_KEY)); } catch { return 'horizon-light'; }
}

// One theme for the whole app, held here and not in each component that reads it. The app shell and the Settings
// picker both read it; when each kept its own copy of the database's answer, one could hear of a new choice before
// the other, and for a moment the picker was drawn with the theme before, which took the tap back.
let shown: Theme | null = null;
/** Choices still on their way into the database. */
let saving = 0;
/** Moves on with every choice and every finished save, so an answer asked for before one of them can be told apart. */
let epoch = 0;
const readers = new Set<() => void>();
let source: { unsubscribe(): void } | null = null;

function show(theme: Theme): void {
  if (theme === shown) return;
  shown = theme;
  applyTheme(theme);
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* storage unavailable */ }
  readers.forEach((redraw) => redraw());
}

const read = () => { const asked = epoch; return getSetting<unknown>('theme', null).then((stored) => ({ asked, stored })); };

/** Takes the database's theme (another tab, an earlier visit), unless it was read before a choice made here was saved. */
function take({ asked, stored }: { asked: number; stored: unknown }): void {
  if (stored !== null && saving === 0 && asked === epoch) show(asTheme(stored));
}

/** The choice is the theme from the tap on; the database is told, and is not waited for. */
function choose(theme: Theme): void {
  show(theme);
  saving++;
  epoch++;
  void setSetting('theme', theme).finally(() => {
    saving--;
    epoch++;
    // Answers that arrived while saving were set aside, so ask once more: this also puts back what is stored if the save failed.
    if (saving === 0) void read().then(take, () => { /* database unavailable: the choice stands */ });
  });
}

/** The chosen theme and its setter. The setting lives in the local database; localStorage mirrors it for the first paint. */
export function useTheme(): [Theme, (t: Theme) => void] {
  const theme = shown ?? storedTheme();
  const [, redraw] = useState(0);
  useEffect(() => {
    const reader = () => redraw((n) => n + 1);
    readers.add(reader);
    if (shown === null) show(theme);
    else if (shown !== theme) reader(); // it changed between this component's first draw and now
    source ??= liveQuery(read).subscribe({ next: take, error: () => { /* database unavailable: localStorage's theme stays */ } });
    return () => {
      readers.delete(reader);
      if (readers.size === 0) { source?.unsubscribe(); source = null; }
    };
  }, []);
  return [theme, choose];
}
