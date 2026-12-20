import type { Route } from '../../router';
import { Icon } from './Icon';

export function TabBar({ route, onAdd }: { route: Route; onAdd: () => void }) {
  const link = (to: 'today' | 'year', label: string, icon: 'Sun' | 'LayoutGrid') => (
    <a class="tab" href={`#/${to}`} aria-current={route.name === to ? 'page' : undefined}>
      <Icon name={icon} />
      {label}
    </a>
  );
  return (
    <nav class="tabbar" aria-label="Main">
      {link('today', 'Today', 'Sun')}
      {link('year', 'Year', 'LayoutGrid')}
      <button type="button" class="tab-add" aria-label="Add an entry" onClick={onAdd}>
        <Icon name="Plus" size={26} />
      </button>
      <button type="button" class="tab" aria-disabled="true" title="Arrives in 2027">
        <Icon name="Map" />
        Atlas
      </button>
      <button type="button" class="tab" aria-disabled="true" title="Arrives in 2027">
        <Icon name="Target" />
        Goals
      </button>
    </nav>
  );
}
