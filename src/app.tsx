import { useRoute, type Route } from './router';
import { TabBar } from './ui/common/TabBar';
import { ToastHost } from './ui/common/Toast';
import { HabitsScreen } from './ui/habits/HabitsScreen';
import { TodayScreen } from './ui/today/TodayScreen';

const TITLES: Record<Route, string> = {
  today: 'Today',
  year: 'Year',
  habits: 'Habits',
  settings: 'Settings',
};

export function App() {
  const route = useRoute();
  return (
    <>
      <main class="screen">
        {route === 'habits' ? <HabitsScreen /> : route === 'today' ? <TodayScreen /> : <h1>{TITLES[route]}</h1>}
      </main>
      <ToastHost />
      <TabBar route={route} />
    </>
  );
}
