/** Change from the last saved customization, kept separate from the unsaved draft. */
export function calculateSizeDifference(savedValue: number, draftValue: number): {
  delta: number;
  relativePercent: number | null;
  direction: 'increased' | 'decreased' | 'unchanged';
} {
  const delta = draftValue - savedValue;
  return {
    delta,
    relativePercent: savedValue === 0 ? null : Math.round(Math.abs((delta / savedValue) * 100)),
    direction: delta > 0 ? 'increased' : delta < 0 ? 'decreased' : 'unchanged'
  };
}
