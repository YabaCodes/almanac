// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, test } from 'vitest';
import { db } from '../../src/data/db';
import { DayLine } from '../../src/ui/today/DayLine';

const dayLines = async () => (await db.entries.toArray()).filter((e) => e.extra.dayLine === true);

test('text typed into the day line is saved when the line is unmounted without a blur', async () => {
  const root = document.createElement('div');
  document.body.append(root);
  await act(() => { render(<DayLine day="2027-01-05" entry={undefined} rollover={4} />, root); });
  const input = root.querySelector('input')!;
  await act(() => {
    input.value = 'Typed, then the line went away';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(() => { render(null, root); }); // e.g. the 04:00 rollover remounts it
  await expect.poll(async () => (await dayLines()).map((e) => [e.day, e.text]))
    .toEqual([['2027-01-05', 'Typed, then the line went away']]);
});
