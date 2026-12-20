/** One place that tells Yaba a write failed: most taps fire a write and move on, so their failures end up here. */
import Dexie from 'dexie';
import { PlanError } from '../../data/plans';
import { TripError } from '../../domain/trips';
import { showToast } from './Toast';

/** A failed local write: an IndexedDB / Dexie error (a full disk included), or a plan or trip the repo refused. */
function isSaveError(reason: unknown): boolean {
  return reason instanceof Dexie.DexieError || reason instanceof PlanError || reason instanceof TripError
    || (reason instanceof DOMException && reason.name === 'QuotaExceededError');
}

/** The `unhandledrejection` listener: a failed save shows "Couldn't save. Try again."; anything else is left alone. */
export function onUnhandledRejection(e: { reason: unknown; preventDefault: () => void }): void {
  if (!isSaveError(e.reason)) return;
  e.preventDefault();
  console.error('save failed', e.reason);
  showToast("Couldn't save. Try again.");
}
