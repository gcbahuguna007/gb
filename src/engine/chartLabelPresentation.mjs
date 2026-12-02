/** Phase461: print-only chart labels. This module has no ephemeris dependencies.
 * Retain every position in fullDescription/title while keeping the 200x200
 * A4 miniature chart's twelve house labels within two short visual rows.
 */
export function chartPointDisplayLabel(point, standardAbbreviations = {}) {
  if (typeof point?.customChartLabel === 'string' && point.customChartLabel.trim()) {
    return point.customChartLabel.trim();
  }
  const name = typeof point?.name === 'string' ? point.name : '';
  return Object.prototype.hasOwnProperty.call(standardAbbreviations, name)
    ? standardAbbreviations[name] : [...name].slice(0, 2).join('');
}

export function compactPrintableHouseLabels(planets) {
  const source = Array.isArray(planets) ? planets : [];
  const complete = source.map(point =>
    `${point.text}${point.retro ? ' (वक्री *)' : ''}${point.combust ? ' (अस्त ^)' : ''}${point.degree ? ` ${point.degree}` : ''}`
  ).join(', ');
  const labels = source.map(point => `${point.text}${point.retro ? '*' : ''}${point.combust ? '^' : ''}`);
  // At most two tokens per row (4 slots total). A crowded house retains its
  // first three visible positions plus an explicit count of hidden positions.
  // Never silently discard those labels: all are preserved in the SVG title.
  const displayed = labels.length > 4 ? [...labels.slice(0, 3), `+${labels.length - 3}`] : labels;
  const rows = displayed.length <= 2
    ? displayed
    : [displayed.slice(0, 2).join(' '), displayed.slice(2, 4).join(' ')];
  return { rows, fullDescription: complete };
}
