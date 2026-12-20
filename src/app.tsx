import { useState } from 'preact/hooks';
import { useRoute } from './router';
import { CaptureSheet } from './ui/capture/CaptureSheet';
import { TabBar } from './ui/common/TabBar';
import { ToastHost } from './ui/common/Toast';
import { UpdateToast } from './ui/common/UpdateToast';
import { HabitsScreen } from './ui/habits/HabitsScreen';
import { SettingsScreen } from './ui/settings/SettingsScreen';
import { TodayScreen } from './ui/today/TodayScreen';
import { YearScreen } from './ui/year/YearScreen';

export function App() {
  const route = useRoute();
  const [capturing, setCapturing] = useState(false);
  return (
    <>
      <main class="screen">
        {route === 'habits' ? <HabitsScreen /> : route === 'today' ? <TodayScreen /> : route === 'year' ? <YearScreen /> : <SettingsScreen />}
      </main>
      <ToastHost />
      <UpdateToast />
      <TabBar route={route} onAdd={() => setCapturing(true)} />
      <CaptureSheet open={capturing} onClose={() => setCapturing(false)} />
    </>
  );
}
