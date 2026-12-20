// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, expect, test, vi } from 'vitest';
import { HabitForm } from '../../src/ui/habits/HabitForm';

let root: HTMLElement;
afterEach(() => { render(null, root); root.remove(); });

async function mount(onSave = vi.fn(async (_v: unknown, _c: boolean) => {})) {
  root = document.createElement('div');
  document.body.append(root);
  await act(() => { render(<HabitForm onSave={onSave} />, root); });
  return onSave;
}

test('the habit editor offers "Streak (held / slipped)"', async () => {
  await mount();
  const labels = [...root.querySelectorAll('.seg-choice')].map((l) => l.textContent?.trim());
  expect(labels).toContain('Streak (held / slipped)');
});

test('choosing it hides the target and saves a streak with no target', async () => {
  const onSave = await mount();
  const name = root.querySelector<HTMLInputElement>('#habit-name')!;
  await act(() => { name.value = 'No sugar'; name.dispatchEvent(new Event('input', { bubbles: true })); });
  const streak = [...root.querySelectorAll<HTMLInputElement>('input[name=kind]')][3];
  await act(() => { streak.click(); });
  expect(root.querySelector('#habit-target')).toBeNull();
  await act(() => { root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  expect(onSave).toHaveBeenCalledOnce();
  expect(onSave.mock.calls[0][0]).toMatchObject({ name: 'No sugar', kind: 'streak', target: null, unit: null });
});
