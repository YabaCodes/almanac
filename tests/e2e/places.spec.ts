import { test, expect, type Page } from '@playwright/test';

const feature = (name: string, city: string, cc: string, lng: number, lat: number) => ({
  type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] }, properties: { name, city, countrycode: cc },
});
const isPhoton = (url: URL) => url.protocol.startsWith('http') && url.hostname === 'photon.komoot.io';

async function stubPhoton(page: Page) {
  await page.route(isPhoton, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/reverse') {
      return route.fulfill({ json: { features: [feature('Luzhu', 'Luzhu', 'tw', 121.29, 25.04)] } });
    }
    const q = url.searchParams.get('q') ?? '';
    if (q === 'Ludw') { // the slow, stale answer
      await new Promise((r) => setTimeout(r, 1500));
      return route.fulfill({ json: { features: [feature('Ludwigshafen', 'Ludwigshafen', 'de', 8.4, 49.5)] } });
    }
    if (q === 'Ludwigsburg') return route.fulfill({ json: { features: [feature('Ludwigsburg', 'Ludwigsburg', 'de', 9.19, 48.89), { properties: {} }] } });
    return route.fulfill({ json: { features: [] } });
  });
}

async function openCapture(page: Page) {
  await page.getByRole('button', { name: 'Add an entry' }).click();
  return page.getByLabel('What happened?');
}

test('Here fills the place chip from the reverse lookup and the place shows on the entry', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 25.04, longitude: 121.29 });
  await stubPhoton(page);
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await input.fill('coffee with Sam');
  await page.getByRole('button', { name: 'Add place' }).click();
  await page.getByRole('button', { name: 'Here' }).click();
  await expect(page.getByRole('button', { name: '📍 Luzhu' })).toBeVisible();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved to Today')).toBeVisible();
  await expect(page.locator('.entry-list .entry-meta')).toContainText('Note · Luzhu');
});

test('only the newest search shows, even when an older answer arrives later', async ({ page }) => {
  await stubPhoton(page);
  await page.goto('/almanac/');
  await openCapture(page);
  await page.getByRole('button', { name: 'Add place' }).click();
  await page.getByRole('button', { name: 'Search places' }).click();
  const box = page.getByLabel('Place name');
  await box.fill('Ludw');
  await page.waitForTimeout(500); // past the debounce: the slow request is in flight
  await box.fill('Ludwigsburg');
  await expect(page.getByRole('button', { name: 'Ludwigsburg, DE' })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.getByRole('button', { name: /Ludwigshafen/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Ludwigsburg, DE' }).click();
  await expect(page.getByRole('button', { name: '📍 Ludwigsburg' })).toBeVisible();
});

test('an empty answer says so, and a failed search leaves the sheet usable', async ({ page }) => {
  await stubPhoton(page);
  await page.goto('/almanac/');
  await openCapture(page);
  await page.getByRole('button', { name: 'Add place' }).click();
  await page.getByRole('button', { name: 'Search places' }).click();
  await page.getByLabel('Place name').fill('zzzz');
  await expect(page.getByText('No places found')).toBeVisible();
  await page.unroute(isPhoton);
  await page.route(isPhoton, (route) => route.abort());
  await page.getByLabel('Place name').fill('Ludwigsburg');
  await expect(page.getByText("Couldn't search places")).toBeVisible();
  await expect(page.getByLabel('Place name')).toBeEditable();
});

test('with location refused, Here says so and search still works', async ({ page, context }) => {
  await context.clearPermissions();
  await stubPhoton(page);
  await page.goto('/almanac/');
  await openCapture(page);
  await page.getByRole('button', { name: 'Add place' }).click();
  await page.getByRole('button', { name: 'Here' }).click();
  await expect(page.getByText("Location isn't available. Search instead.")).toBeVisible();
  await page.getByLabel('Place name').fill('Ludwigsburg');
  await expect(page.getByRole('button', { name: 'Ludwigsburg, DE' })).toBeVisible();
});

test('a place can be changed and removed when editing an entry', async ({ page }) => {
  await stubPhoton(page);
  await page.goto('/almanac/');
  const input = await openCapture(page);
  await input.fill('walk');
  await page.getByRole('button', { name: 'Add place' }).click();
  await page.getByRole('button', { name: 'Search places' }).click();
  await page.getByLabel('Place name').fill('Ludwigsburg');
  await page.getByRole('button', { name: 'Ludwigsburg, DE' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.entry-list .entry-meta')).toContainText('Ludwigsburg');

  await page.locator('.entry-list .entry-open').click();
  await expect(page.getByRole('button', { name: 'Change place' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove place' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.entry-list .entry-meta')).not.toContainText('Ludwigsburg');

  await page.locator('.entry-list .entry-open').click();
  await expect(page.getByRole('button', { name: 'Add place' })).toBeVisible();
});
