import { useState } from 'preact/hooks';
import { useToday } from './ui/hooks';
import { useRoute, type Route } from './router';
import { DayScreen } from './ui/day/DayScreen';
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
import { useTheme } from './ui/theme';

export function App() {
  const route = useRoute();
  useTheme();
  const today = useToday();
  const [capturing, setCapturing] = useState(false);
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
      <Rail route={route} onAdd={() => setCapturing(true)} />
      {/* Today lays its cards out as a bento grid on wide screens. */}
      <main class={route.name === 'today' ? 'screen wide' : 'screen'}>
        {screen(route)}
      </main>
      <ToastHost />
      <UpdateToast />
      <TabBar route={route} onAdd={() => setCapturing(true)} />
      <CaptureSheet open={capturing} onClose={() => setCapturing(false)} />
    </>
  );
}
