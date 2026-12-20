import type { Route } from '../../router';
import type { IconName } from './Icon';

export interface NavItem { to: 'today' | 'year' | 'atlas' | 'goals'; label: string; icon: IconName }

/** The four tabs; the year tab is named after the plan year (see `planYear`). */
export function navItems(year: number): NavItem[] {
  return [
    { to: 'today', label: 'Today', icon: 'Sun' },
    { to: 'year', label: String(year), icon: 'Orbit' },
    { to: 'atlas', label: 'Atlas', icon: 'Map' },
    { to: 'goals', label: 'Goals', icon: 'Target' },
  ];
}

/** The tab a route belongs to: a day belongs to Today, a month to the year tab. Habits and Settings have none. */
export function activeTab(route: Route): 'today' | 'year' | 'atlas' | 'goals' | null {
  switch (route.name) {
    case 'today': case 'day': return 'today';
    case 'year': case 'month': return 'year';
    case 'atlas': case 'goals': return route.name;
    default: return null;
  }
}
