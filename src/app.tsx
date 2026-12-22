import { modern } from './layout';
import { useCallback, useEffect, useState } from 'preact/hooks';
import { useToday } from './ui/hooks';
import { requestAdd } from './ui/common/addIntent';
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

const WIDE = new Set<Route['name']>(['today', 'preview', 'year', 'atlas', 'goals']);
const KEY_TABS = modern
  ? ({ '1': 'today', '2': 'habits', '3': 'goals', '4': 'atlas', '5': 'year' } as const)
  : ({ '1': 'today', '2': 'year', '3': 'atlas', '4': 'goals' } as const);

/** True while the user is typing (or a sheet is open): single-key shortcuts must stay out of the way. */
function typing(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return true;
  return document.querySelector('dialog[open]') !== null;
}

/** Desktop keys (1024 px and up): Number keys switch tabs, K opens the add menu. Esc closes it through its dialog. */
function useDesktopKeys(openAdd: () => void) {
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1024px)');
    const onKey = (e: KeyboardEvent) => {
      if (!wide.matches || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || typing()) return;
      if (e.key in KEY_TABS) {
        e.preventDefault();
        navigate((KEY_TABS as Record<string, Route['name']>)[e.key]);
      } else if (e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        openAdd();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openAdd]);
}

interface Layout {
  Header: import('preact').ComponentType<Parameters<typeof Rail>[0]>;
  pages: Partial<Record<Route['name'], import('preact').ComponentType<{ today: string }>>>;
  Today: import('preact').ComponentType<{ today: string; preview?: boolean }>;
}

export function App({ layout }: { layout?: Layout } = {}) {
  const Header = layout?.Header ?? Rail;
  const Today = layout?.Today;
  const route = useRoute();
  useTheme();
  const today = useToday();
  const [adding, setAdding] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [noting, setNoting] = useState(false);
  const openAdd = useCallback(() => {
    if (route.name === 'preview') return;
    if (layout && route.name === 'habits') requestAdd('habit');
    else if (layout && route.name === 'goals') requestAdd('goal');
    else if (layout && route.name === 'atlas') requestAdd('trip');
    else if (layout && route.name === 'year') requestAdd('pillar');
    else setAdding(true);
  }, [layout, route.name]);
  useDesktopKeys(openAdd);
  const year = planYear(today);
  const Page = layout?.pages[route.name];
  const screen = (r: Route) =>
    Page ? (
      <Page key={route.name} today={today} />
    ) : r.name === 'habits' ? (
      <HabitsScreen />
    ) : r.name === 'preview' && Today ? (
      <Today key={'preview-'+r.day} today={r.day} preview />
    ) : r.name === 'today' || r.name === 'preview' ? (
      Today ? (
        <Today key={today} today={today} />
      ) : (
        <DayScreen day={today} today={today} />
      )
    ) : r.name === 'day' ? (
      <DayScreen day={r.day} today={today} backLink />
    ) : r.name === 'year' ? (
      <YearScreen />
    ) : r.name === 'month' ? (
      <MonthScreen month={r.month} />
    ) : r.name === 'atlas' ? (
      <AtlasScreen />
    ) : r.name === 'goals' ? (
      <GoalsScreen />
    ) : (
      <SettingsScreen />
    );
  return (
    <>
      <Header route={route} year={year} onAdd={openAdd} onNote={() => setNoting(true)} />
      {/* Today, the year tab, Atlas and Goals lay their cards out in columns on wide screens. */}
      <main class={Page || WIDE.has(route.name) ? 'screen wide' : 'screen'}>{screen(route)}</main>
      <ToastHost />
      <UpdateToast />
      <TabBar route={route} year={year} onAdd={openAdd} />
      <AddMenu open={adding} onClose={() => setAdding(false)} onNote={() => setCapturing(true)} />
      <CaptureSheet open={capturing} onClose={() => setCapturing(false)} />
      <DayNoteSheet open={noting} day={today} onClose={() => setNoting(false)} />
    </>
  );
}
