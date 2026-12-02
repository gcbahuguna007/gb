/**
 * Phase465: instance-local memo for PDF extra-body PRESENTATION points.
 * Cache hits and caller output must never share mutable nested point objects.
 * Never cache an incomplete calculation while any extras are enabled.
 */
function clonePdfPoint<T>(value: T, seen = new WeakMap<object, unknown>()): T {
  if (typeof value !== 'object' || value === null) return value;
  if (seen.has(value)) return seen.get(value) as T;
  if (value instanceof Date) return new Date(value.getTime()) as T;
  if (Array.isArray(value)) {
    const result: unknown[] = [];
    seen.set(value, result);
    for (const item of value) result.push(clonePdfPoint(item, seen));
    return result as T;
  }
  // LagnaExtrasPoint values are plain data records. Avoid cloning custom class instances.
  if (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) return value;
  const result: Record<string, unknown> = {};
  seen.set(value, result);
  for (const [key, item] of Object.entries(value)) result[key] = clonePdfPoint(item, seen);
  return result as T;
}

export function createPdfExtraPointMemo<TReport extends object, TPoint>() {
  let last: { report: TReport; key: string; points: TPoint[] } | null = null;
  return {
    get(report: TReport, key: string, expectedCount: number, calculate: () => TPoint[]): TPoint[] {
      if (!Number.isInteger(expectedCount) || expectedCount < 0) throw new TypeError('PDF ग्रह समूह की अपेक्षित संख्या अमान्य है');
      if (last?.report === report && last.key === key) return clonePdfPoint(last.points);
      const points = calculate();
      if (!Array.isArray(points)) throw new TypeError('PDF का अतिरिक्त ग्रह डेटा अमान्य है');
      // OFF/OFF is zero; missing bodies must be recalculated, not cached.
      if (points.length === expectedCount) last = { report, key, points: clonePdfPoint(points) };
      else last = null;
      return clonePdfPoint(points);
    },
    clear() { last = null; }
  };
}
