import { useState } from 'preact/hooks';
import { useRoute, type Route } from './router';
import { CaptureSheet } from './ui/capture/CaptureSheet';
import { TabBar } from './ui/common/TabBar';
import { ToastHost } from './ui/common/Toast';
import { HabitsScreen } from './ui/habits/HabitsScreen';
import { TodayScreen } from './ui/today/TodayScreen';
import { YearScreen } from './ui/year/YearScreen';

const TITLES: Record<Route, string> = {
  today: 'Today',
  year: 'Year',
  habits: 'Habits',
  settings: 'Settings',
};

export function App() {
  const route = useRoute();
  const [capturing, setCapturing] = useState(false);
  return (
    <>
      <main class="screen">
        {route === 'habits' ? <HabitsScreen /> : route === 'today' ? <TodayScreen /> : route === 'year' ? <YearScreen /> : <h1>{TITLES[route]}</h1>}
      </main>
      <ToastHost />
      <TabBar route={route} onAdd={() => setCapturing(true)} />
      <CaptureSheet open={capturing} onClose={() => setCapturing(false)} />
    </>
  );
}
