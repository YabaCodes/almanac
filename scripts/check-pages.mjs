import { chromium, webkit, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';
const url = pathToFileURL('dist-preview/index.html').href;
for (const engine of [chromium, webkit]) {
  const b = await engine.launch();
  const mobile = engine === webkit;
  try {
    const p = await b.newPage({
      isMobile: mobile,
      hasTouch: mobile,
      viewport: { width: mobile ? 393 : 1366, height: 900 },
    });
    p.setDefaultTimeout(4500);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push('External request');
    });
    const click = async (loc) => (mobile ? loc.tap() : loc.click());
    const text = (s) => p.getByText(s, { exact: true });
    const nav = (s) => click(p.getByRole('link', { name: s, exact: true }));
    const btn = (s) => p.getByRole('button', { name: s, exact: true });
    const press = (s) => click(btn(s));
    const dialog = p.getByRole('dialog');
    const field = (s) => p.getByLabel(s, { exact: true });
    await p.goto(url);
    await press('Call Mum');
    await click(text('Upcoming · 2'));
    await expect(text('Fri 21 May')).toBeVisible();
    await click(text('Completed · 2'));
    await click(p.locator('[aria-pressed=true][aria-label="Call Mum"]'));
    await expect(text('Upcoming · 1')).toBeVisible();
    await nav('Habits');
    await press('Read 20 pages Fri 14 May');
    await press('Month');
    await expect(p.locator('.skyBars a')).toHaveCount(30);
    await press('New habit');
    await field('Name').fill('Piano practice');
    await press('Save');
    await expect(text('Piano practice').first()).toBeVisible();
    await nav('Today');
    await expect(btn('Read 20 pages')).toHaveAttribute('aria-pressed', 'true');
    await expect(btn('Piano practice')).toBeVisible();
    console.log(engine.name(), 'Task series and habit updates passed');
    await nav('Goals');
    await click(btn('+5%').first());
    await expect(text('70%')).toBeVisible();
    await click(p.locator('.obligation'));
    await nav('Today');
    await expect(p.locator('.goalsMini .tickTask')).toHaveAttribute('aria-pressed', 'true');
    await nav('Goals');
    await press('Money');
    await press('Expense');
    await field('Name').fill('Monthly test');
    await field('Amount in TWD').fill('125');
    await p.locator('dialog[open] select').first().selectOption('Subscription');
    await press('Save expense');
    await expect(text('20,144')).toBeVisible();
    await press('Next month');
    await expect(p.getByRole('button', { name: /Monthly test/ })).toBeVisible();
    await click(p.getByRole('button', { name: /Monthly test/ }));
    await press('Remove');
    await expect(p.getByRole('button', { name: /Monthly test/ })).toHaveCount(0);
    console.log('Money and recurring commitments passed');
    await nav('Atlas');
    await press('Open Kyoto');
    await field('New prep item').fill('Pack camera');
    await press('Add item');
    await expect(dialog).toContainText('Pack camera');
    await press('Close');
    await press('Memories');
    await press('Add memory');
    await field('Place').fill('Taipei');
    await field('Memory').fill('A quiet sunset');
    await press('Save memory');
    await expect(text('Taipei')).toBeVisible();
    await press('Wishlist');
    await field('Destination').fill('Zanzibar');
    await press('Save place');
    await expect(text('Zanzibar')).toBeVisible();
    await nav('2027');
    await press('Learning');
    await click(text('Read 24 books'));
    await expect(text('2 of 3 milestones')).toBeVisible();
    await press('Calendar');
    await expect(p.locator('.monthTile div a')).toHaveCount(365);
    await press('Memories');
    await expect(p.locator('.monthTile [aria-current=date]')).toHaveAttribute('title', /Memory/);
    await press('Review');
    await field('What went well?').fill('Studied Mandarin.');
    await press('Save reflection');
    await expect(text('Reflection saved')).toBeVisible();
    await p.reload();
    await expect(field('What went well?')).toHaveValue('Studied Mandarin.');
    console.log('Trip prep, memories, wishlist, focus map, calendar and review passed');
    await press('Light theme');
    for (const section of ['Today', 'Habits', 'Goals', 'Atlas', '2027']) {
      await nav(section);
      await p.locator('.horizon,.studio').first().waitFor();
      for (const width of [320, 375, 393, 430, 768, 851, 900, 1024, 1110, 1180, 1440]) {
        await p.setViewportSize({ width, height: 852 });
        const issue = await p.evaluate(() => {
          const el = [
            document.documentElement,
            ...document.querySelectorAll('.panel,.hRow,.barHead,.mast,.folioHead,.switcher,.sky,.reading,.pane'),
          ]
            .filter((e) => e.scrollWidth > e.clientWidth + 2)
            .map((e) => e.className);
          const nav = document.querySelector('.mast nav').getBoundingClientRect();
          if (
            nav.width &&
            (nav.right > document.querySelector('.tools').getBoundingClientRect().left ||
              nav.left < document.querySelector('.word').getBoundingClientRect().right)
          )
            el.push('nav overlap');
          return el;
        });
        expect(issue, section + ' at ' + width).toEqual([]);
      }
    }
    expect(errors).toEqual([]);
    console.log('11 widths and light theme passed');
  } finally {
    await b.close();
  }
}
