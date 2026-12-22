import { useEffect, useState } from 'preact/hooks';

export type Route =
  | { name: 'today' | 'year' | 'habits' | 'settings' | 'atlas' | 'goals' }
  | { name: 'preview'; day: string }
  | { name: 'day'; day: string }
  | { name: 'month'; month: string };

const PLAIN = ['today', 'year', 'habits', 'settings', 'atlas', 'goals'] as const;
const TODAY: Route = { name: 'today' };

export function validDay(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === s;
}

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#\/?/, '');
  const [head, arg] = path.split('/');
  if ((PLAIN as readonly string[]).includes(path)) return { name: path as (typeof PLAIN)[number] };
  if (head === 'preview' && arg?.startsWith('2027-') && validDay(arg) && path === 'preview/' + arg) return { name: 'preview', day: arg };
  if (head === 'day' && arg !== undefined && validDay(arg)) return { name: 'day', day: arg };
  if (head === 'month' && arg !== undefined && /^\d{4}-(0[1-9]|1[0-2])$/.test(arg)) return { name: 'month', month: arg };
  return TODAY;
}

export function hrefFor(route: Route): string {
  if (route.name === 'preview') return '#/preview/' + route.day;
  if (route.name === 'day') return `#/day/${route.day}`;
  if (route.name === 'month') return `#/month/${route.month}`;
  return `#/${route.name}`;
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(location.hash));
    window.addEventListener('hashchange', onChange);
    // A hash navigation can land between initial render and effect subscription.
    onChange();
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function navigate(to: Route | Route['name']): void {
  location.hash = hrefFor(typeof to === 'string' ? ({ name: to } as Route) : to);
}
