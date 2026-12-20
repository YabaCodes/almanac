import {
  Sun, LayoutGrid, Plus, Map, Target, Dumbbell, Languages, BookOpen, Footprints, Moon, Droplet,
  PenLine, Brain, Leaf, Heart, Music, ChevronUp, ChevronDown, ChevronRight, ChevronLeft, Pencil, X, Settings, Camera, MapPin, Orbit, Sparkle, Check, FileText, Repeat, CalendarCheck, Plane,
} from 'lucide-preact';

const ICONS = {
  Sun, LayoutGrid, Plus, Map, Target, Dumbbell, Languages, BookOpen, Footprints, Moon, Droplet,
  PenLine, Brain, Leaf, Heart, Music, ChevronUp, ChevronDown, ChevronRight, ChevronLeft, Pencil, X, Settings, Camera, MapPin, Orbit, Sparkle, Check, FileText, Repeat, CalendarCheck, Plane,
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  const Glyph = ICONS[name];
  return <Glyph size={size} strokeWidth={1.75} aria-hidden="true" />;
}
