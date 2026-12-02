/**
 * Private, device-local edits for the Vedic Sankalp editor.
 *
 * The original v1 key was shared by every account on a device. Keep it intact
 * for explicit, user-confirmed recovery, but NEVER use it as an automatic
 * fallback for any account (including guests).
 */
export const LEGACY_SANKALP_EDIT_KEY = 'jyotish_vaidik_sankalp_edit_v1';
const SANKALP_EDIT_PREFIX = 'jyotish_vaidik_sankalp_edit_v2_';

export interface StoredSankalpEditState {
  isEdited: boolean;
  editedMantra: string;
  selectedDate?: string;
  selectedTime?: string;
}

export type SankalpEditStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** A valid authenticated ID gets its own key. Null represents a guest. */
export function getSankalpEditStorageKey(authenticatedUserId: string | null): string | null {
  if (authenticatedUserId === null) return `${SANKALP_EDIT_PREFIX}guest_local`;
  if (!/^[a-z0-9_-]{1,96}$/i.test(authenticatedUserId)) return null;
  return `${SANKALP_EDIT_PREFIX}user_${authenticatedUserId}`;
}

function parseEditState(raw: string | null): StoredSankalpEditState | null {
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    const candidate = data as Record<string, unknown>;
    if (typeof candidate.isEdited !== 'boolean' ||
        typeof candidate.editedMantra !== 'string' ||
        candidate.editedMantra.length > 100_000) return null;

    const result: StoredSankalpEditState = {
      isEdited: candidate.isEdited,
      editedMantra: candidate.editedMantra
    };
    if (typeof candidate.selectedDate === 'string' && candidate.selectedDate.length <= 10) {
      result.selectedDate = candidate.selectedDate;
    }
    if (typeof candidate.selectedTime === 'string' && candidate.selectedTime.length <= 5) {
      result.selectedTime = candidate.selectedTime;
    }
    return result;
  } catch {
    return null;
  }
}

export function loadSankalpEdit(storage: SankalpEditStorage | null, key: string | null): StoredSankalpEditState | null {
  if (!storage || !key || !key.startsWith(SANKALP_EDIT_PREFIX)) return null;
  try {
    return parseEditState(storage.getItem(key));
  } catch {
    return null;
  }
}

export function saveSankalpEdit(storage: SankalpEditStorage | null, key: string | null, state: StoredSankalpEditState): boolean {
  if (!storage || !key || !key.startsWith(SANKALP_EDIT_PREFIX)) return false;
  try {
    storage.setItem(key, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** Reads legacy edits ONLY when the user asks to recover them explicitly. */
export function loadLegacySankalpEdit(storage: SankalpEditStorage | null): StoredSankalpEditState | null {
  if (!storage) return null;
  try {
    return parseEditState(storage.getItem(LEGACY_SANKALP_EDIT_KEY));
  } catch {
    return null;
  }
}

/** Presence is not the mantra itself; avoid displaying legacy content before consent. */
export function hasLegacySankalpEdit(storage: SankalpEditStorage | null): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(LEGACY_SANKALP_EDIT_KEY) !== null;
  } catch {
    return false;
  }
}
