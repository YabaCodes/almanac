import { modern } from '../../layout';
import type { Route } from '../../router';
import type { IconName } from './Icon';

export interface NavItem {
  to: 'today' | 'habits' | 'year' | 'atlas' | 'goals';
  label: string;
  icon: IconName;
}

/** Both layouts use the plan year as the year label. */
export function navItems(year: number): NavItem[] {
  if (modern)
    return [
      { to: 'today', label: 'Today', icon: 'Sun' },
      { to: 'habits', label: 'Habits', icon: 'Repeat' },
      { to: 'goals', label: 'Goals', icon: 'Target' },
      { to: 'atlas', label: 'Atlas', icon: 'Map' },
      { to: 'year', label: String(year), icon: 'Orbit' },
    ];
  return [
    { to: 'today', label: 'Today', icon: 'Sun' },
    { to: 'year', label: String(year), icon: 'Orbit' },
    { to: 'atlas', label: 'Atlas', icon: 'Map' },
    { to: 'goals', label: 'Goals', icon: 'Target' },
  ];
}

/** The tab a route belongs to: a day belongs to Today, a month to the year tab. Only Classic omits Habits. */
export function activeTab(route: Route): 'today' | 'habits' | 'year' | 'atlas' | 'goals' | null {
  switch (route.name) {
    case 'today':
    case 'preview':
    case 'day':
      return 'today';
    case 'year':
    case 'month':
      return 'year';
    case 'habits':
      return modern ? 'habits' : null;
    case 'atlas':
    case 'goals':
      return route.name;
    default:
      return null;
  }
}
