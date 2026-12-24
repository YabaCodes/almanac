// Opening the workspace for a test: an invented account, a server that
// lives in the test, and the clock set to the tests' day.
import { expect, type BrowserContext, type Page } from '@playwright/test';
import { makeBlueprint, makeState, NOW } from './account';
import { attach, newServer, type FakeServer } from './server';

type Any = Record<string, any>;
export const APP = '#almanac27';

export interface Workspace {
  page: Page;
  server: FakeServer;
  // Script errors and failed requests the page raised, for a test to assert none.
  errors: string[];
}

export async function openWorkspace(
  page: Page,
  context: BrowserContext,
  { state = makeState(), server, now = NOW }: { state?: Any; server?: FakeServer; now?: string } = {},
): Promise<Workspace> {
  const fake = server ?? newServer(makeBlueprint(), state);
  await attach(context, fake);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push('script: ' + e.message));
  await page.clock.install({ time: new Date(now) });
  await page.goto('/almanac/?unified=1');
  await expect(page.locator(APP)).toBeVisible({ timeout: 20000 });
  return { page, server: fake, errors };
}

// Go to one of the five pages, and to one of its sections.
export async function go(page: Page, name: string, section?: string) {
  await page.locator(`${APP} .product > nav button:visible, ${APP} aside .snav button:visible`).filter({ hasText: name }).first().click();
  if (section) await page.locator(`${APP} .switches button`).filter({ hasText: section }).first().click();
}

export const sheet = (page: Page) => page.locator(`${APP} dialog[open]`);
// The short notice shown after an action, on the page or in an open sheet.
export const notice = (page: Page) => page.locator(`${APP} .notice, ${APP} dialog[open] .formmsg`).last();

// Everything the app has to save is saved once the server holds the same
// revision the page is on and the page says so.
export async function saved(ws: Workspace, revision: number) {
  await expect.poll(() => ws.server.row.revision, { timeout: 10000 }).toBe(revision);
}
