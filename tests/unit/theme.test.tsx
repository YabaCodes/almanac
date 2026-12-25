// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { db } from '../../src/data/db';
import { THEME_KEY, useTheme, type Theme } from '../../src/ui/theme';

// The database answers each read in its own time. Here every other read of a setting arrives late, as they do now
// and then in WebKit: two components that each ask for the theme then hear of a change at different moments.
const reads = vi.hoisted(() => ({ count: 0 }));
vi.mock('../../src/data/repo', async (original) => {
  const repo = await original<typeof import('../../src/data/repo')>();
  const getSetting: typeof repo.getSetting = async (...args) => {
    const value = await repo.getSetting(...args);
    if (reads.count++ % 2 === 1) await new Promise((resolve) => setTimeout(resolve, 40));
    return value;
  };
  return { ...repo, getSetting };
});

const stored = async () => (await db.meta.get('theme'))?.value ?? null;
const store = async (theme: Theme) => { await db.meta.put({ key: 'theme', value: theme }); };

// The app reads the theme in two places at once: the shell (to theme the page) and the Settings picker.
const drawn: { shell: Theme[]; picker: Theme[] } = { shell: [], picker: [] };
let choose: (t: Theme) => void;

function Picker() {
  const [theme, setTheme] = useTheme();
  drawn.picker.push(theme);
  choose = setTheme;
  return (
    <>
      {(['horizon-light', 'obsidian-dark', 'solarized'] as const).map((t) => (
        <input key={t} type="radio" name="theme" value={t} checked={theme === t} onChange={() => setTheme(t)} />
      ))}
    </>
  );
}

function Shell() {
  const [theme] = useTheme();
  drawn.shell.push(theme);
  return <Picker />;
}

let root: HTMLElement;
const checked = () => root.querySelector<HTMLInputElement>('input:checked')?.value;
const onPage = () => document.documentElement.dataset.theme;
/** Every theme <html> is given, in order. */
let pageThemes: string[];
let watching: MutationObserver;
/** Lets the save, the database's answer and the redraws that follow all finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

beforeEach(async () => {
  await db.meta.clear();
  localStorage.clear();
  drawn.shell.length = 0;
  drawn.picker.length = 0;
  await store('obsidian-dark');
  localStorage.setItem(THEME_KEY, 'obsidian-dark');
  root = document.createElement('div');
  document.body.append(root);
  await act(() => { render(<Shell />, root); });
  await expect.poll(onPage).toBe('obsidian-dark');
  await settle();
  drawn.shell.length = 0;
  drawn.picker.length = 0;
  pageThemes = [];
  watching = new MutationObserver(() => pageThemes.push(onPage()!));
  watching.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
});

afterEach(async () => {
  watching.disconnect();
  await act(() => { render(null, root); });
  root.remove();
  await settle(); // nothing of this test is still on its way into the database when the next begins
});

test('a chosen theme is never drawn over by the one before it while it saves', async () => {
  choose('solarized');
  await expect.poll(() => stored()).toBe('solarized');
  await settle();
  // Neither reader goes back to the old theme at any point: a picker redrawn with it takes the tap back.
  expect(new Set(drawn.picker)).toEqual(new Set(['solarized']));
  expect(new Set(drawn.shell)).toEqual(new Set(['solarized']));
  expect(new Set(pageThemes)).toEqual(new Set(['solarized']));
  expect(checked()).toBe('solarized');
  expect(localStorage.getItem(THEME_KEY)).toBe('solarized');
});

test('the page and the picker change with the tap, not after the save', async () => {
  await act(() => { choose('solarized'); });
  expect(checked()).toBe('solarized');
  expect(onPage()).toBe('solarized');
  expect(localStorage.getItem(THEME_KEY)).toBe('solarized');
});

test('two quick choices end on the last one, without showing the first again', async () => {
  choose('solarized');
  choose('horizon-light');
  await expect.poll(() => stored()).toBe('horizon-light');
  await settle();
  expect(drawn.picker.at(-1)).toBe('horizon-light');
  expect(drawn.picker.slice(drawn.picker.indexOf('horizon-light'))).not.toContain('solarized');
  expect(pageThemes.at(-1)).toBe('horizon-light');
  expect(pageThemes.slice(pageThemes.indexOf('horizon-light'))).not.toContain('solarized');
  expect(checked()).toBe('horizon-light');
});

test('going back to the theme before, while the first choice is still saving, holds', async () => {
  choose('solarized');
  choose('obsidian-dark');
  await expect.poll(() => stored()).toBe('obsidian-dark');
  await settle();
  expect(drawn.picker.slice(drawn.picker.indexOf('obsidian-dark'))).not.toContain('solarized');
  expect(pageThemes.slice(pageThemes.indexOf('obsidian-dark'))).not.toContain('solarized');
  expect(checked()).toBe('obsidian-dark');
  expect(onPage()).toBe('obsidian-dark');
});

test('a theme changed in the database from elsewhere is taken up', async () => {
  await store('horizon-light'); // another tab, or a restore
  await expect.poll(checked).toBe('horizon-light');
  expect(onPage()).toBe('horizon-light');
  expect(localStorage.getItem(THEME_KEY)).toBe('horizon-light');
});

test('with nothing stored in the database, the theme this device last used stays', async () => {
  await db.meta.clear();
  await settle();
  expect(checked()).toBe('obsidian-dark');
  expect(onPage()).toBe('obsidian-dark');
});
