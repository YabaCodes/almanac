// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '../../src/app';

// Photos and sync stay out of this test.
vi.mock('../../src/sync', () => ({ loadPhoto: async () => null, loadSync: () => Promise.reject(new Error('not in this test')) }));

let root: HTMLElement;

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(async () => {
  await act(() => { render(null, root); });
  root.remove();
  vi.useRealTimers();
  location.hash = '';
});

async function go(hash: string) {
  await act(() => {
    location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

test('the Today route runs on the app\'s one clock: just after 04:00 the new day is today, not a day still to come', async () => {
  // 03:59:10 on Tuesday 5 January in Taipei: still Monday 4 January by the 04:00 rollover.
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date('2027-01-04T19:59:10Z'));
  location.hash = '#/habits';
  await act(() => { render(<App />, root); });
  await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
  await go('#/today'); // the Day screen mounts half a minute after the app's clock started ticking
  await act(async () => { await vi.advanceTimersByTimeAsync(30_000); }); // 04:00:10: the app's minute tick sees Tuesday

  await expect.poll(() => root.querySelector('[data-testid="today-date"]')?.textContent).toBe('Tuesday · 5 Jan 2027');
  await expect.poll(() => /Habits you tick off|Nothing to tick yet/.test(root.textContent ?? '')).toBe(true);
  expect(root.textContent).toContain('Habits you tick off each day will live here.');
  expect(root.textContent).not.toContain('Nothing to tick yet');
  expect(root.querySelector('.day-back')).toBeNull();
});
