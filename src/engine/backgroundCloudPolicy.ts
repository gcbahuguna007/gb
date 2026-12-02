/** Offline-first background Cloud bootstrap. Deliberate Cloud UI still opens on demand. */
export const CLOUD_BACKGROUND_RESUME_KEY = 'jyotish_cloud_background_resume_v1';

interface CloudPreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Unknown means a previous-release cloud account may exist: preserve auto-resume. */
export function shouldAttemptBackgroundCloudResume(storage?: CloudPreferenceStorage): boolean {
  try {
    const selected = storage ?? globalThis.localStorage;
    return selected?.getItem(CLOUD_BACKGROUND_RESUME_KEY) !== 'disabled';
  } catch {
    // Browser privacy mode may disallow storage; favor preserving legacy cloud sync.
    return true;
  }
}

/** Stores only a boolean preference; never persists a user ID, email or token. */
export function rememberCloudBackgroundResume(authenticated: boolean, storage?: CloudPreferenceStorage): void {
  try {
    const selected = storage ?? globalThis.localStorage;
    selected?.setItem(CLOUD_BACKGROUND_RESUME_KEY, authenticated ? 'enabled' : 'disabled');
  } catch { /* cloud auth remains usable without optional preference storage */ }
}

export function shouldInitializeBackgroundCloudSync(
  isOnline: boolean,
  alreadyStarted: boolean,
  disposed: boolean
): boolean {
  return isOnline && !alreadyStarted && !disposed;
}
