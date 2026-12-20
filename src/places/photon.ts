/** Place names from Photon (photon.komoot.io). Only the search text or coordinates are ever sent, never entry text. */
import type { Entry, Place } from '../domain/types';

export class PlaceLookupError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'PlaceLookupError';
  }
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);

function toPlace(feature: unknown): Place | null {
  if (!isObj(feature) || !isObj(feature.properties) || !isObj(feature.geometry)) return null;
  const p = feature.properties;
  const coords = feature.geometry.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const [lng, lat] = coords;
  if (typeof lng !== 'number' || typeof lat !== 'number' || !Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  const country = text(p.countrycode)?.toUpperCase();
  if (!country) return null;
  const city = text(p.city) ?? text(p.town) ?? text(p.village);
  const street = text(p.street);
  const house = text(p.housenumber);
  const name = text(p.name) ?? (street ? (house ? `${street} ${house}` : street) : null) ?? text(p.city);
  if (!name) return null;
  return { name, lat, lng, country, city };
}

const key = (p: Place) => `${p.name}|${p.country}|${p.lat.toFixed(5)}|${p.lng.toFixed(5)}`;

/** The usable places of a Photon GeoJSON answer; anything odd is skipped, never thrown. */
export function parsePhoton(json: unknown): Place[] {
  if (!isObj(json) || !Array.isArray(json.features)) return [];
  const seen = new Set<string>();
  const out: Place[] = [];
  for (const f of json.features) {
    const place = toPlace(f);
    if (!place || seen.has(key(place))) continue;
    seen.add(key(place));
    out.push(place);
  }
  return out;
}

async function lookup(url: string, signal?: AbortSignal): Promise<Place[]> {
  let res: Response;
  try {
    res = await fetch(url, { signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new PlaceLookupError('Place lookup failed', { cause: err });
  }
  if (!res.ok) throw new PlaceLookupError(`Place lookup failed (${res.status})`);
  try {
    return parsePhoton(await res.json());
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new PlaceLookupError('Place lookup answered something unreadable', { cause: err });
  }
}

export function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  return lookup(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=6&lang=en`, signal);
}

export async function reversePlace(lat: number, lng: number, signal?: AbortSignal): Promise<Place | null> {
  return (await lookup(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&lang=en`, signal))[0] ?? null;
}

/** Places of the newest live entries, distinct by name and country, for the picker's quick list. */
export function recentPlaces(entries: Entry[], limit = 5): Place[] {
  const live = entries.filter((e) => e.place && e.deletedAt === null)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  const seen = new Set<string>();
  const out: Place[] = [];
  for (const e of live) {
    const p = e.place!;
    const k = `${p.name}|${p.country}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ ...p, city: p.city ?? null });
    if (out.length >= limit) break;
  }
  return out;
}
