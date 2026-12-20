import { chromium, webkit } from 'playwright';
import { pathToFileURL } from 'node:url';
const url = pathToFileURL('dist-preview/index.html').href;
const out = process.env.SHOTS || 'dist-preview/';
for (const [engine, width, height, name] of [
  [chromium, 1440, 1000, 'Desktop'],
  [webkit, 393, 852, 'Mobile'],
]) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 700,
      hasTouch: width < 700,
      timezoneId: 'Asia/Taipei',
      deviceScaleFactor: Number(process.env.SCALE || 1),
    });
    page.on('pageerror', (e) => console.log('error', e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 230));
    });
    await page.clock.setFixedTime(new Date('2027-01-14T10:15:00Z'));
    await page.goto(url);
    try {
      await page.locator('.quick').waitFor({ timeout: 3500 });
    } catch {
      console.log((await page.locator('body').innerText()).slice(0, 100));
      continue;
    }
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: out + name + '.png', fullPage: width > 700 });
    await page.getByLabel('Light theme').click();
    await page.locator('[data-theme=horizon-light]').waitFor({ timeout: 2800 });
    await page.screenshot({ path: out + name + '-Light.png', fullPage: width > 700 });
  } finally {
    await browser.close();
  }
}
