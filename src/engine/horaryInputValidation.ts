/**
 * KP horary number is an intentional user choice, not a range to clamp.
 * Reject missing, fractional, exponential, negative and out-of-range entries
 * so the displayed chart can never silently represent a different number.
 */
export function parseKpHoraryNumber(input: string): number | null {
  const normalized = input.trim();
  if (!/^[1-9]\d{0,2}$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isSafeInteger(value) && value >= 1 && value <= 249 ? value : null;
}
