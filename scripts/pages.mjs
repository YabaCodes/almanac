import { chromium, webkit, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';
const url = pathToFileURL('dist-preview/index.html').href;
const folder = process.env.SHOTS || 'dist-preview/screens';
await mkdir(folder, { recursive: true });
for (const [engine, device, width, height] of [
  [webkit, 'phone', 393, 852],
  [chromium, 'desktop', 1366, 940],
]) {
  const browser = await engine.launch();
  try {
    const p = await browser.newPage({
      viewport: { width, height },
      isMobile: device === 'phone',
      hasTouch: device === 'phone',
      deviceScaleFactor: +process.env.SCALE || 1,
    });
    p.setDefaultTimeout(5000);
    p.on('pageerror', (e) => console.log(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 150));
    });
    await p.goto(url);
    await p.locator('.quick').waitFor();
    await p.evaluate(() => document.fonts.ready);
    const nav = async (name) => p.getByRole('link', { name, exact: true }).click();
    const snap = async (name, selector) => {
      await p.locator(selector).first().waitFor();
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.mouse.move(0, 0);
      await p.waitForTimeout(160);
      const overflow = await p.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll(
            '.panel,.folioHead,.hRow,.mast,.barHead,.sky,.planet,.switcher,.tabbar,.keyList',
          ),
        ]
          .filter((e) => e.scrollWidth > e.clientWidth + 2)
          .map((e) => e.className),
      );
      console.log(device, name, overflow);
      await p.screenshot({ path: folder + '/' + device + '-' + name + '.png', fullPage: device === 'desktop' });
    };
    await snap('Today', '.quick');
    await nav('Habits');
    await snap('Habits', '.tracker');
    await nav('Goals');
    await snap('Goals', '.goalProgress');
    await p.getByText('Money', { exact: true }).click();
    await snap('Money', '.ledgerRow');
    await nav('Atlas');
    await snap('Atlas', '.mapDot');
    await p.getByText('Memories', { exact: true }).click();
    await snap('Memories', '.travelList .travelCard');
    await nav('2027');
    await snap('2027', '.planet');
    await p.getByText('Calendar', { exact: true }).click();
    await snap('Calendar', '.monthTile');
    await p.getByText('Review', { exact: true }).click();
    await snap('Review', '.reflect');
  } finally {
    await browser.close();
  }
}
