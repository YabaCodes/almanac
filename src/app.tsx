import { useCallback, useEffect, useState } from 'preact/hooks';
import { useToday } from './ui/hooks';
import { navigate, useRoute, type Route } from './router';
import { DayScreen } from './ui/day/DayScreen';
import { AddMenu } from './ui/common/AddMenu';
import { CaptureSheet } from './ui/capture/CaptureSheet';
import { TabBar } from './ui/common/TabBar';
import { ToastHost } from './ui/common/Toast';
import { UpdateToast } from './ui/common/UpdateToast';
import { HabitsScreen } from './ui/habits/HabitsScreen';
import { SettingsScreen } from './ui/settings/SettingsScreen';
import { MonthScreen } from './ui/month/MonthScreen';
import { YearScreen } from './ui/year/YearScreen';
import { AtlasScreen } from './ui/atlas/AtlasScreen';
import { GoalsScreen } from './ui/goals/GoalsScreen';
import { Rail } from './ui/common/Rail';
import { DayNoteSheet } from './ui/obsidian/DayNoteSheet';
import { planYear } from './domain/planYear';
import { useTheme } from './ui/theme';

const WIDE = new Set<Route['name']>(['today', 'year', 'atlas', 'goals']);
const KEY_TABS = { '1': 'today', '2': 'year', '3': 'atlas', '4': 'goals' } as const;

/** True while the user is typing (or a sheet is open): single-key shortcuts must stay out of the way. */
function typing(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return true;
  return document.querySelector('dialog[open]') !== null;
}

/** Desktop keys (1024 px and up): 1–4 switch tabs, K opens the add menu. Esc closes it through its dialog. */
function useDesktopKeys(openAdd: () => void) {
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1024px)');
    const onKey = (e: KeyboardEvent) => {
      if (!wide.matches || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || typing()) return;
      if (e.key in KEY_TABS) { e.preventDefault(); navigate(KEY_TABS[e.key as keyof typeof KEY_TABS]); }
      else if (e.key === 'k' || e.key === 'K') { e.preventDefault(); openAdd(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openAdd]);
}

export function App() {
  const route = useRoute();
  useTheme();
  const today = useToday();
  const [adding, setAdding] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [noting, setNoting] = useState(false);
  const openAdd = useCallback(() => setAdding(true), []);
  useDesktopKeys(openAdd);
  const year = planYear(today);
  const screen = (r: Route) =>
    r.name === 'habits' ? <HabitsScreen />
    : r.name === 'today' ? <DayScreen day={today} today={today} />
    : r.name === 'day' ? <DayScreen day={r.day} today={today} backLink />
    : r.name === 'year' ? <YearScreen />
    : r.name === 'month' ? <MonthScreen month={r.month} />
    : r.name === 'atlas' ? <AtlasScreen />
    : r.name === 'goals' ? <GoalsScreen />
    : <SettingsScreen />;
  return (
    <>
      <Rail route={route} year={year} onAdd={openAdd} onNote={() => setNoting(true)} />
      {/* Today, the year tab, Atlas and Goals lay their cards out in columns on wide screens. */}
      <main class={WIDE.has(route.name) ? 'screen wide' : 'screen'}>
        {screen(route)}
      </main>
      <ToastHost />
      <UpdateToast />
      <TabBar route={route} year={year} onAdd={openAdd} />
      <AddMenu open={adding} onClose={() => setAdding(false)} onNote={() => setCapturing(true)} />
      <CaptureSheet open={capturing} onClose={() => setCapturing(false)} />
      <DayNoteSheet open={noting} day={today} onClose={() => setNoting(false)} />
    </>
  );
}
