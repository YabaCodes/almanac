import type { Route } from '../../router';
import { Icon } from './Icon';
import { NAV, activeTab } from './nav';

/** The phone's bottom bar: Today, 2027, the lime +, Atlas, Goals. */
export function TabBar({ route, onAdd }: { route: Route; onAdd: () => void }) {
  const active = activeTab(route);
  const link = (i: number) => {
    const n = NAV[i];
    return (
      <a class="tab" href={`#/${n.to}`} aria-current={route.name === n.to ? 'page' : undefined} data-active={active === n.to}>
        <Icon name={n.icon} size={22} />
        {n.label}
      </a>
    );
  };
  return (
    <nav class="tabbar" aria-label="Main">
      {link(0)}
      {link(1)}
      <button type="button" class="tab-add" aria-label="Add an entry" onClick={onAdd}>
        <Icon name="Plus" size={24} />
      </button>
      {link(2)}
      {link(3)}
    </nav>
  );
}
