import Dexie from 'dexie';
import { afterEach, expect, test, vi } from 'vitest';
import { PlanError } from '../../src/data/plans';
import { TripError } from '../../src/domain/trips';

const toast = vi.hoisted(() => vi.fn());
vi.mock('../../src/ui/common/Toast', () => ({ showToast: toast }));
const { onUnhandledRejection } = await import('../../src/ui/common/saveErrors');

afterEach(() => { toast.mockClear(); vi.restoreAllMocks(); });

const event = (reason: unknown) => ({ reason, preventDefault: vi.fn() });

test('a failed save anywhere (Dexie, a refused plan or trip, a full disk) shows one "Couldn\'t save" toast', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  for (const reason of [
    new Dexie.ConstraintError('dup'), new Dexie.DatabaseClosedError('closed'), new PlanError('Plan not found: x'),
    new TripError('Trip not found: x'), new DOMException('full', 'QuotaExceededError'),
  ]) {
    const e = event(reason);
    onUnhandledRejection(e);
    expect(e.preventDefault).toHaveBeenCalled();
  }
  expect(toast).toHaveBeenCalledTimes(5);
  expect(toast).toHaveBeenCalledWith("Couldn't save. Try again.");
});

test('other rejections are left to the browser', () => {
  for (const reason of [new TypeError('x'), new DOMException('closed', 'AbortError'), 'text', undefined]) {
    const e = event(reason);
    onUnhandledRejection(e);
    expect(e.preventDefault).not.toHaveBeenCalled();
  }
  expect(toast).not.toHaveBeenCalled();
});
