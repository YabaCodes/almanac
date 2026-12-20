import { afterEach, expect, test, vi } from 'vitest';
import { parsePhoton, PlaceLookupError, recentPlaces, reversePlace, searchPlaces } from '../../src/places/photon';
import type { Entry, Place } from '../../src/domain/types';

const feature = (properties: Record<string, unknown>, coordinates: unknown = [20.25, 10.75]) =>
  ({ type: 'Feature', geometry: { type: 'Point', coordinates }, properties });

const cafe = feature({ name: 'Example Café', city: 'Rivertown', countrycode: 'tw' });

afterEach(() => { vi.unstubAllGlobals(); });

test('parsePhoton keeps usable features and normalises them', () => {
  const places = parsePhoton({
    type: 'FeatureCollection',
    features: [
      cafe,
      feature({ street: 'Sample St', housenumber: '1', countrycode: 'TW', town: 'Lakeside' }),
      feature({ countrycode: 'tw' }), // no usable name
      feature({ name: 'No code' }), // no country code
      feature({ name: 'Bad coords', countrycode: 'tw' }, [Number.NaN, 1]),
      feature({ name: 'Short coords', countrycode: 'tw' }, [1]),
      feature({ city: 'Hillford', countrycode: 'de' }, [5.5, 40.25]),
      feature({ name: 'Village hall', village: 'Millbrook', countrycode: 'de' }, [6.5, 41.75]),
      cafe, // duplicate
    ],
  });
  expect(places).toEqual([
    { name: 'Example Café', city: 'Rivertown', country: 'TW', lat: 10.75, lng: 20.25 },
    { name: 'Sample St 1', city: 'Lakeside', country: 'TW', lat: 10.75, lng: 20.25 },
    { name: 'Hillford', city: 'Hillford', country: 'DE', lat: 40.25, lng: 5.5 },
    { name: 'Village hall', city: 'Millbrook', country: 'DE', lat: 41.75, lng: 6.5 },
  ]);
});

test('parsePhoton gives an empty list for anything that is not a feature collection', () => {
  for (const v of [null, undefined, 'x', 3, [], {}, { features: 'no' }, { features: [null, 4, {}] }]) {
    expect(parsePhoton(v)).toEqual([]);
  }
});

test('a feature without a city has city null', () => {
  expect(parsePhoton({ features: [feature({ name: 'Mt Example', countrycode: 'TW' })] })[0].city).toBeNull();
});

test('searchPlaces calls Photon with the encoded text and parses the answer', async () => {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ features: [cafe] })));
  vi.stubGlobal('fetch', fetchMock);
  const out = await searchPlaces('Hillford & co');
  expect(fetchMock).toHaveBeenCalledWith('https://photon.komoot.io/api/?q=Hillford%20%26%20co&limit=6&lang=en', { signal: undefined });
  expect(out).toHaveLength(1);
});

test('searchPlaces uses the exact documented URL', async () => {
  const fetchMock = vi.fn(async () => new Response('{"features":[]}'));
  vi.stubGlobal('fetch', fetchMock);
  await searchPlaces('Hillford');
  expect((fetchMock.mock.calls as unknown[][])[0][0]).toBe('https://photon.komoot.io/api/?q=Hillford&limit=6&lang=en');
});

test('searchPlaces rejects with PlaceLookupError on an HTTP error, a network error and bad JSON', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('no', { status: 500 })));
  await expect(searchPlaces('x1')).rejects.toBeInstanceOf(PlaceLookupError);
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
  await expect(searchPlaces('x1')).rejects.toBeInstanceOf(PlaceLookupError);
  vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>')));
  await expect(searchPlaces('x1')).rejects.toBeInstanceOf(PlaceLookupError);
});

test('an aborted search rejects with the abort error, not a PlaceLookupError', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => { throw new DOMException('aborted', 'AbortError'); }));
  await expect(searchPlaces('x1')).rejects.toMatchObject({ name: 'AbortError' });
});

test('reversePlace calls the reverse URL and returns the first place, or null', async () => {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ features: [cafe] })));
  vi.stubGlobal('fetch', fetchMock);
  expect((await reversePlace(10.03, 20.25))?.name).toBe('Example Café');
  expect((fetchMock.mock.calls as unknown[][])[0][0]).toBe('https://photon.komoot.io/reverse?lat=10.03&lon=20.25&lang=en');
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{"features":[]}')));
  expect(await reversePlace(0, 0)).toBeNull();
  vi.stubGlobal('fetch', vi.fn(async () => new Response('no', { status: 503 })));
  await expect(reversePlace(1, 2)).rejects.toBeInstanceOf(PlaceLookupError);
});

const at = (name: string, country: string, createdAt: string, place = true): Entry => ({
  id: name + createdAt, type: 'note', day: '2027-01-01', time: null, tz: 'Asia/Taipei', text: '', tags: [], people: [],
  place: place ? { name, country, lat: 1, lng: 2, city: null } satisfies Place : null, photoIds: [], goalIds: [], habitId: null,
  value: null, extra: {}, createdAt, updatedAt: createdAt, deletedAt: null,
});

test('recentPlaces lists distinct places, newest entry first, with a limit', () => {
  const entries = [
    at('A', 'TW', '2027-01-01T00:00:00Z'), at('B', 'DE', '2027-01-03T00:00:00Z'),
    at('A', 'TW', '2027-01-05T00:00:00Z'), at('none', 'TW', '2027-01-06T00:00:00Z', false),
    at('A', 'DE', '2027-01-02T00:00:00Z'),
  ];
  expect(recentPlaces(entries).map((p) => `${p.name}/${p.country}`)).toEqual(['A/TW', 'B/DE', 'A/DE']);
  expect(recentPlaces(entries, 2)).toHaveLength(2);
});

test('recentPlaces skips deleted entries and reads older rows without city as null', () => {
  const old = at('Old', 'TW', '2027-01-01T00:00:00Z');
  delete (old.place as Partial<Place>).city;
  const gone = { ...at('Gone', 'TW', '2027-01-02T00:00:00Z'), deletedAt: '2027-01-03T00:00:00Z' };
  const out = recentPlaces([old, gone]);
  expect(out).toEqual([{ name: 'Old', country: 'TW', lat: 1, lng: 2, city: null }]);
});
