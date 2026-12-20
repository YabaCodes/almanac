import type { Route } from '../../router';
import { Icon } from './Icon';
import { NAV, activeTab } from './nav';

/** The slim floating rail for wide screens (1024 px and up); the bottom bar takes over below that. */
export function Rail({ route, onAdd }: { route: Route; onAdd: () => void }) {
  const active = activeTab(route);
  return (
    <div class="rail">
      <div class="rail-pill">
        <a class="rail-brand" href="#/today" aria-label="Almanac" tabIndex={-1}><Icon name="Sparkle" size={18} /></a>
        <nav class="rail-nav" aria-label="Sections">
          {NAV.map((n) => (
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
        <button type="button" class="rail-btn rail-add" title="Add an entry" aria-label="Add an entry" onClick={onAdd}>
          <Icon name="Plus" size={22} />
        </button>
      </div>
    </div>
  );
}
