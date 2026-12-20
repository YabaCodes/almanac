import { monotonicFactory } from 'ulid';

const ulid = monotonicFactory();

/** A new ULID; strictly increasing within this runtime, so ids sort in creation order. */
export function newId(): string {
  return ulid();
}
