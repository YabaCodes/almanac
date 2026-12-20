import type { Route } from '../../router';
import { Icon } from './Icon';
import { activeTab, navItems } from './nav';

/** The phone's bottom bar: Today, the plan year, the lime +, Atlas, Goals. */
export function TabBar({ route, year, onAdd }: { route: Route; year: number; onAdd: () => void }) {
  const active = activeTab(route);
  const nav = navItems(year);
  const link = (i: number) => {
    const n = nav[i];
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
