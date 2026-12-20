import { useEffect } from 'preact/hooks';
import { useSetting } from './hooks';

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

/** The chosen theme and its setter. The setting lives in the local database; localStorage mirrors it for the first paint. */
export function useTheme(): [Theme, (t: Theme) => void] {
  const [raw, set] = useSetting<unknown>('theme', null);
  const theme = raw === null ? storedTheme() : asTheme(raw);
  useEffect(() => {
    applyTheme(theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* storage unavailable */ }
  }, [theme]);
  return [theme, (t) => set(t)];
}
