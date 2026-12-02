/** Fail-closed guard for portable Kundli restore: no foreign-owner or legacy keys. */
import { isVastuSurveyBackupKey, parseVastuSurveyBackupPayload, VASTU_SURVEY_BACKUP_PREFIX, validateBackupEntries } from './backupStorageAdapter.ts';

export const KUNDLI_BACKUP_KEY_PREFIX = 'jyotish_kundlis_v2_';
const surveyOwnerMatches = (key: string, owner: string): boolean => {
  const surveyOwner = key.slice(VASTU_SURVEY_BACKUP_PREFIX.length);
  // VastuHouseSurveyView uses 'guest-local' while older backup scopes use 'guest_local'.
  return surveyOwner === owner || (owner === 'guest_local' && surveyOwner === 'guest-local');
};

/**
 * Portable backups can contain data from multiple profiles. Never write another
 * owner's chart list or a legacy unscoped list through the generic restore UI.
 * Old unscoped data has a separate explicit-ownership recovery workflow.
 */
function requireAuthorizedBackupOwner(authorizedScopedKey: string): string {
  if (typeof authorizedScopedKey !== 'string' ||
      !authorizedScopedKey.startsWith(KUNDLI_BACKUP_KEY_PREFIX) ||
      !/^[a-z0-9_-]{1,96}$/i.test(authorizedScopedKey.slice(KUNDLI_BACKUP_KEY_PREFIX.length))) {
    throw new Error('सक्रिय ग्राहक खाते की पुष्टि आवश्यक है।');
  }
  return authorizedScopedKey.slice(KUNDLI_BACKUP_KEY_PREFIX.length);
}

export function assertClientBackupRestoreScope(
  entries: Record<string, string>,
  authorizedScopedKey: string
): void {
  const owner = requireAuthorizedBackupOwner(authorizedScopedKey);
  for (const [key, raw] of Object.entries(entries)) {
    if (key === 'jyotish_saved_kundlis') {
      throw new Error('पुरानी साझा कुंडलियों को स्वतः रिस्टोर नहीं किया जाएगा। पहले मालिकाना हक की पुष्टि करके पुराने रिकॉर्ड रिकवर करें।');
    }
    if (isVastuSurveyBackupKey(key)) {
      if (!surveyOwnerMatches(key, owner)) throw new Error('दूसरे खाते का वास्तु सर्वेक्षण इस खाते में रिस्टोर नहीं होगा।');
      parseVastuSurveyBackupPayload(raw); // Keep the independent scope guard fail-closed.
      continue;
    }
    if (!key.startsWith(KUNDLI_BACKUP_KEY_PREFIX)) continue;
    if (key !== authorizedScopedKey) {
      throw new Error('बैकअप में दूसरे खाते की कुंडलियाँ मिलीं। उसी मूल खाते में लॉगिन करके रिस्टोर करें।');
    }
    let records: unknown;
    try { records = JSON.parse(raw); }
    catch { throw new Error('ग्राहक बैकअप का JSON अमान्य है।'); }
    if (!Array.isArray(records) || records.length > 10000) {
      throw new Error('ग्राहक बैकअप में कुंडली सूची अमान्य है।');
    }
    const ids = new Set<string>();
    for (const record of records) {
      if (!record || typeof record !== 'object' || Array.isArray(record)) {
        throw new Error('ग्राहक बैकअप में अमान्य कुंडली मिली।');
      }
      const data = record as Record<string, unknown>;
      if (data.userId !== owner || typeof data.id !== 'string' || !data.id.trim() || ids.has(data.id)) {
        throw new Error('ग्राहक बैकअप में मालिक/रिकॉर्ड-ID का विरोध या डुप्लिकेट मिला।');
      }
      ids.add(data.id);
    }
  }
}

/**
 * Select only verified current-owner data from a portable multi-account archive.
 * The encrypted backup remains complete so each owner can restore it after
 * signing into their own local account. No foreign owner's data is rewritten,
 * copied into the active owner's namespace, or interpreted as shared settings.
 *
 * Historical unscoped Kundlis are intentionally NOT imported here. They need
 * the separate explicit ownership-recovery flow.
 */
export interface ClientBackupRestoreSelection {
  entries: Record<string, string>;
  excludedOtherAccountKeys: number;
  excludedLegacyKundliKeys: number;
  ownerKundliKeys: number;
  otherAccountKundliKeys: number;
}

export function selectClientBackupRestoreEntries(
  entries: Record<string, string>,
  authorizedScopedKey: string
): ClientBackupRestoreSelection {
  // Validate all keys/values, including entries we will not restore.
  // Do not let a foreign-owner key hide auth secrets or malformed types.
  validateBackupEntries(entries);
  const owner = requireAuthorizedBackupOwner(authorizedScopedKey);
  const selected: Record<string, string> = Object.create(null);
  let excludedOtherAccountKeys = 0;
  let excludedLegacyKundliKeys = 0;
  let ownerKundliKeys = 0;
  let otherAccountKundliKeys = 0;
  let otherAccountSurveyKeys = 0;
  let otherOwnedKeys = 0;
  for (const [key, value] of Object.entries(entries)) {
    if (key === 'jyotish_saved_kundlis') {
      // Do not import ambiguous legacy records; a valid scoped archive can
      // still restore its other verified content without silently losing it.
      excludedLegacyKundliKeys++;
      continue;
    }
    let keyOwner: string | null = null;
    if (key.startsWith(KUNDLI_BACKUP_KEY_PREFIX)) {
      keyOwner = key.slice(KUNDLI_BACKUP_KEY_PREFIX.length);
      if (keyOwner === owner) ownerKundliKeys++;
      else otherAccountKundliKeys++;
    } else if (isVastuSurveyBackupKey(key)) {
      keyOwner = surveyOwnerMatches(key, owner) ? owner : key.slice(VASTU_SURVEY_BACKUP_PREFIX.length);
      if (keyOwner !== owner) otherAccountSurveyKeys++;
    } else if (key.startsWith('jyotish_posters_')) {
      keyOwner = key.slice('jyotish_posters_'.length);

    } else if (key.startsWith('jyotish_vaidik_sankalp_edit_v2_')) {
      const scoped = key.slice('jyotish_vaidik_sankalp_edit_v2_'.length);
      // Registered user IDs are stored with a further user_ discriminator.
      keyOwner = scoped === 'guest_local' ? 'guest_local'
        : scoped.startsWith('user_') ? scoped.slice('user_'.length) : '';
    } else if (key === 'jyotish_user_guest_local') {
      keyOwner = 'guest_local';
    }
    if (keyOwner !== null && keyOwner !== owner) {
      excludedOtherAccountKeys++;
      continue;
    }
    selected[key] = value;
    if (keyOwner === owner && !key.startsWith(KUNDLI_BACKUP_KEY_PREFIX)) otherOwnedKeys++;
  }
  // An archive that contains charts only for other owners is not evidence
  // that it belongs to the current owner, even if it includes shared settings.
  if ((otherAccountKundliKeys > 0 || otherAccountSurveyKeys > 0) && ownerKundliKeys === 0 && otherOwnedKeys === 0) {
    throw new Error('इस बैकअप में वर्तमान खाते की कुंडली नहीं मिली। मूल खाते में लॉगिन करके रिस्टोर करें।');
  }
  if (excludedLegacyKundliKeys > 0 && ownerKundliKeys === 0 && otherOwnedKeys === 0) {
    throw new Error('इस बैकअप में केवल पुरानी साझा कुंडलियाँ हैं। पहले मालिकाना हक की पुष्टि करके उन्हें अलग से रिकवर करें।');
  }
  // Preserve the strict, independent per-record ownership / duplicate checks.
  assertClientBackupRestoreScope(selected, authorizedScopedKey);
  return { entries: selected, excludedOtherAccountKeys, excludedLegacyKundliKeys, ownerKundliKeys, otherAccountKundliKeys };
}
