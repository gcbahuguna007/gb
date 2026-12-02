import { dispatchAstrologyWorkerTask } from './workerClient.ts';

type Entry =
  | { status: 'pending'; promise: Promise<void> }
  | { status: 'ready'; value: unknown }
  | { status: 'failed'; error: unknown };
const entries = new Map<string, Entry>();

/** Suspense keeps the old date and its data together until the new task settles. */
export function readPanchangTask<T>(
  type: 'PANCHANG_MONTH' | 'PANCHANG_DETAIL',
  payload: unknown[]
): T {
  const key = JSON.stringify([type, payload]);
  let entry = entries.get(key);
  if (!entry) {
    // Evict only completed tasks, so suspended renders always reuse pending work.
    if (entries.size >= 32) {
      const oldest = [...entries].find(([, value]) => value.status !== 'pending');
      if (oldest) entries.delete(oldest[0]);
    }
    const promise = dispatchAstrologyWorkerTask<T>(type, payload, key).then(
      value => { entries.set(key, { status: 'ready', value }); },
      error => { entries.set(key, { status: 'failed', error }); }
    );
    entry = { status: 'pending', promise };
    entries.set(key, entry);
  }
  if (entry.status === 'pending') throw entry.promise;
  if (entry.status === 'failed') {
    entries.delete(key);
    throw entry.error;
  }
  return entry.value as T;
}
