/** Pure presentation helpers for print preview; they never alter calculations. */
export function formatPdfCoordinate(value, axis) {
  if (!Number.isFinite(value) || !['latitude','longitude'].includes(axis)) return '—';
  const absoluteMinutes = Math.round(Math.abs(value) * 60);
  const degrees = Math.floor(absoluteMinutes / 60);
  const minutes = absoluteMinutes % 60;
  const direction = axis === 'latitude' ? (value < 0 ? 'S' : 'N') : (value < 0 ? 'W' : 'E');
  return `${degrees}° ${String(minutes).padStart(2,'0')}′ ${direction}`;
}

/** Four padas per nakshatra; longitude is the actual sidereal Lagna degree. */
export function lagnaNakshatraPada(longitude) {
  if (!Number.isFinite(longitude)) return '—';
  const normalized = ((longitude % 360) + 360) % 360;
  return String(Math.floor((normalized % (360 / 27)) / (360 / 108) + 1e-9) + 1);
}
