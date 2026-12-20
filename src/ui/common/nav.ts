import type { Route } from '../../router';
import type { IconName } from './Icon';

export const NAV: { to: 'today' | 'year' | 'atlas' | 'goals'; label: string; icon: IconName }[] = [
  { to: 'today', label: 'Today', icon: 'Sun' },
  { to: 'year', label: '2027', icon: 'Orbit' },
  { to: 'atlas', label: 'Atlas', icon: 'Map' },
  { to: 'goals', label: 'Goals', icon: 'Target' },
];

/** The tab a route belongs to: a day belongs to Today, a month to 2027. Habits and Settings have none. */
export function activeTab(route: Route): 'today' | 'year' | 'atlas' | 'goals' | null {
  switch (route.name) {
    case 'today': case 'day': return 'today';
    case 'year': case 'month': return 'year';
    case 'atlas': case 'goals': return route.name;
    default: return null;
  }
}
