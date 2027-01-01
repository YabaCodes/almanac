import type { Route } from '../../router';
import { Icon } from './Icon';
import { activeTab, navItems } from './nav';

/** The slim floating rail for wide screens (1024 px and up): the tabs, then + and today's Obsidian note. The bottom bar takes over below that. */
export function Rail({ route, year, onAdd, onNote }: { route: Route; year: number; onAdd: () => void; onNote: () => void }) {
  const active = activeTab(route);
  return (
    <div class="rail">
      <div class="rail-pill">
        <a class="rail-brand" href="#/today" aria-label="ELIO" tabIndex={-1}><img src="/almanac/icons/elio-180.png" alt="" width="44" height="44" style="border-radius:13px" /></a>
        <nav class="rail-nav" aria-label="Sections">
          {navItems(year).map((n) => (
            <a
              key={n.to} class="rail-btn" href={`#/${n.to}`} title={n.label} aria-label={n.label}
              aria-current={route.name === n.to ? 'page' : undefined} data-active={active === n.to}
            >
              <Icon name={n.icon} size={20} />
            </a>
          ))}
        </nav>
      </div>
      <div class="rail-pill">
        <button type="button" class="rail-btn rail-add" title="Add" aria-label="Add" onClick={onAdd}>
          <Icon name="Plus" size={22} />
        </button>
        <button type="button" class="rail-btn" title="Obsidian daily note" aria-label="Obsidian daily note" onClick={onNote}>
          <Icon name="FileText" size={20} />
        </button>
      </div>
    </div>
  );
}
