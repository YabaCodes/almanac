import { Sun, LayoutGrid, Plus, Map, Target } from 'lucide-preact';

const ICONS = { Sun, LayoutGrid, Plus, Map, Target } as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  const Glyph = ICONS[name];
  return <Glyph size={size} strokeWidth={1.75} aria-hidden="true" />;
}
