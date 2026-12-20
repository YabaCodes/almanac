import { chromium, webkit, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
const url = pathToFileURL('dist-preview/index.html').href;
for (const [engine, name] of [
  [chromium, 'chromium'],
  [webkit, 'webkit'],
]) {
  const browser = await engine.launch();
  try {
    const mobile = name === 'webkit';
    const page = await browser.newPage({
      isMobile: mobile,
      hasTouch: mobile,
      timezoneId: 'Asia/Taipei',
      viewport: { width: mobile ? 393 : 1440, height: mobile ? 852 : 1000 },
    });
    page.setDefaultTimeout(3500);
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 200));
    });
    page.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push('external request');
    });
    await page.clock.setFixedTime(new Date('2027-01-14T10:15:00Z'));
    await page.goto(url);
    const button = (name) => page.getByRole('button', { name, exact: true });
    const press = async (name) => {
      if (mobile) await button(name).tap();
      else await button(name).click();
    };
    await expect(page.locator('.quick')).toBeVisible();
    for (const width of [320, 375, 390, 430, 768, 851, 900, 1024, 1180, 1440]) {
      await page.setViewportSize({ width, height: 852 });
      const overflow = await page.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll('.pane,.mast,.scene,.habitRow,.reading,.t-card,.quick,.tools'),
        ]
          .filter((e) => e.scrollWidth > e.clientWidth + 2)
          .map((el) => el.className),
      );
      expect(overflow, 'at ' + width).toEqual([]);
    }
    console.log(name, 'responsive widths OK');
    await page.setViewportSize({ width: mobile ? 393 : 1440, height: mobile ? 852 : 960 });
    await press('Add');
    await page.getByRole('button', { name: /Task Add to today/ }).click();
    const input = page.getByLabel('Add a task', { exact: true });
    await expect(input).toBeFocused();
    await input.fill('Return the library books');
    await input.press('Enter');
    await expect(button('Return the library books')).toHaveCount(1);
    await press('Return the library books');
    await expect(page.locator('summary').filter({ hasText: 'Completed' })).toHaveText(/2/);
    await page.getByText('Completed · 2').click();
    await press('Return the library books');
    await press('Edit Return the library books');
    await press('Tomorrow');
    await press('Save');
    await page.getByText('Upcoming · 2').click();
    await expect(button('Return the library books')).toBeVisible();
    await press('Edit Return the library books');
    await page.getByRole('dialog').getByText('Today', { exact: true }).click();
    await press('Save');
    await press('Read 20 pages');
    await expect(button('Read 20 pages')).toHaveAttribute('aria-pressed', 'true');
    await press('+1 cup');
    await press('+1 cup');
    await press('+1,000');
    await expect(button('Edit Water')).toContainText('7');
    await expect(button('Edit Steps')).toContainText('7,740');
    await press('Add 500 TWD to Japan travel fund');
    await expect(page.locator('.goalsMini')).toContainText('18,500 TWD');
    await press('Undo');
    await expect(page.locator('.goalsMini')).toContainText('18,000 TWD');
    await press('Daily check-in');
    await page.getByRole('radio', { name: '4' }).first().check();
    await page.getByRole('radio', { name: '5' }).last().check();
    await page.getByRole('dialog').getByRole('button', { name: /Save/ }).click();
    await expect(page.locator('.checkin')).toContainText('Mood 4');
    await page.getByLabel('One line about today').fill('Sunset by the sea');
    await page.getByLabel('One line about today').press('Enter');
    await press('Light theme');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'horizon-light');
    await page.reload();
    await expect(button('Return the library books')).toBeVisible();
    await expect(button('Edit Steps')).toContainText('7,740');
    await expect(page.getByLabel('One line about today')).toHaveValue('Sunset by the sea');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'horizon-light');
    await press('Dark theme');
    await press('Edit Return the library books');
    await press('Delete');
    await press('Undo');
    await expect(button('Return the library books')).toBeVisible();
    await page.getByRole('link', { name: 'Goals', exact: true }).click();
    await page.getByRole('link', { name: 'Today', exact: true }).click();
    await expect(page.locator('.quick')).toBeVisible();
    console.log(name, 'tasks, undo, habits, counters, check-in, journal, theme, navigation and persistence OK');
    if (!mobile) {
      await press('Phone preview');
      const frame = page.frameLocator('iframe');
      await expect(frame.locator('.quick')).toBeVisible();
      await expect(frame.locator('.tabbar')).toBeVisible();
      await press('Close phone preview');
      console.log(name, 'phone preview OK');
    }
    expect(errors).toEqual([]);
  } finally {
    await browser.close();
  }
}
