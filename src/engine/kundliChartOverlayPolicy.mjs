/**
 * On-screen kundli overlay policy. Display settings only: no changes to
 * astronomical, KP or Ashtakavarga calculations.
 * - standard: all other charts (D9/D60, dasha, transit, prashna, matching...)
 * - natal-lagna: original D1 Lagna with optional KP activation and SAV bindus
 * - ashtakavarga: dedicated SAV/BAV analysis charts (bindus essential)
 */
export const KUNDLI_OVERLAY_MODE = Object.freeze({
  STANDARD: 'standard',
  NATAL_LAGNA: 'natal-lagna',
  ASHTAKAVARGA: 'ashtakavarga'
});

/** @param {string} [mode] */
export function getKundliOverlayVisibility(mode = KUNDLI_OVERLAY_MODE.STANDARD) {
  return {
    showAshtakavarga: mode === KUNDLI_OVERLAY_MODE.NATAL_LAGNA || mode === KUNDLI_OVERLAY_MODE.ASHTAKAVARGA,
    showHouseActivation: mode === KUNDLI_OVERLAY_MODE.NATAL_LAGNA
  };
}
