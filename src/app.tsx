import { useRoute, type Route } from './router';
import { TabBar } from './ui/common/TabBar';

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
        <h1>{TITLES[route]}</h1>
      </main>
      <TabBar route={route} />
    </>
  );
}
