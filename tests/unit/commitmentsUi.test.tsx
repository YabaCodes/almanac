// @vitest-environment happy-dom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Entry } from '../../src/domain/types';
import { ToastHost } from '../../src/ui/common/Toast';
import { Commitments } from '../../src/ui/day/Commitments';

// The writes fail here, as a full disk or a closed database would make them.
const repo = vi.hoisted(() => ({ setCommitmentStatus: vi.fn(), moveCommitment: vi.fn() }));
vi.mock('../../src/data/repo', () => repo);

const TODAY = '2026-12-17';
const commitment: Entry = {
  id: 'c1', type: 'commitment', day: TODAY, time: '09:00', tz: 'Asia/Taipei', text: 'call mum', tags: [], people: [],
  place: null, photoIds: [], goalIds: [], habitId: null, value: null,
  extra: { to: 'self', dueDay: TODAY, status: 'open', closedOn: null },
  createdAt: '2026-12-17T01:00:00.000Z', updatedAt: '2026-12-17T01:00:00.000Z', deletedAt: null,
};

let root: HTMLElement;

beforeEach(async () => {
  repo.setCommitmentStatus.mockReset();
  repo.moveCommitment.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  root = document.createElement('div');
  document.body.append(root);
  await act(() => {
    render(<><Commitments entries={[commitment]} day={TODAY} today={TODAY} onOpen={() => {}} /><ToastHost /></>, root);
  });
});

afterEach(async () => {
  await act(() => { render(null, root); });
  root.remove();
  vi.restoreAllMocks();
});

const button = (name: string) => [...root.querySelectorAll('button')].find((b) => b.textContent === name)!;
const toast = () => root.querySelector('.toast')?.textContent ?? '';

test('a Kept that fails to save says so', async () => {
  repo.setCommitmentStatus.mockRejectedValue(new Error('QuotaExceededError'));
  await act(() => { button('Kept').click(); });
  await expect.poll(toast).toBe("Couldn't save");
});

test("an Undo of Kept that fails to save says so", async () => {
  repo.setCommitmentStatus.mockResolvedValue(undefined);
  repo.moveCommitment.mockRejectedValue(new Error('QuotaExceededError'));
  await act(() => { button('Kept').click(); });
  await expect.poll(toast).toBe('KeptUndo');
  await act(() => { button('Undo').click(); });
  await expect.poll(toast).toBe("Couldn't save");
});

test('a Move that fails to save says so and keeps the sheet open', async () => {
  repo.moveCommitment.mockRejectedValue(new Error('QuotaExceededError'));
  await act(() => { button('Move').click(); });
  const date = root.querySelector<HTMLInputElement>('#move-date')!;
  await act(() => {
    date.value = '2026-12-19';
    date.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(() => { date.form!.requestSubmit(); });
  await expect.poll(toast).toBe("Couldn't save");
  expect(repo.moveCommitment).toHaveBeenCalledWith('c1', '2026-12-19');
  expect(root.querySelector('#move-date')).not.toBeNull();
});
