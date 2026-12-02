/** Dependency-free structural audit for KP 249 half-open sidereal segments. */
export interface KPBoundarySegment { number: number; startDeg: number; endDeg: number; subLord: string; }
export interface KPBoundaryIssue { code: 'COUNT'|'NONFINITE'|'RANGE'|'GAP_OR_OVERLAP'|'NUMBER'|'BOUNDARY'; index: number; detail: string; }
const EPS = 1e-8;
export function auditKP249Segments(segments: readonly KPBoundarySegment[]): KPBoundaryIssue[] {
  const issues: KPBoundaryIssue[] = [];
  if (segments.length !== 249) issues.push({code:'COUNT',index:-1,detail:`Expected 249, got ${segments.length}`});
  let previousEnd = 0;
  for (let i=0;i<segments.length;i++) {
    const s=segments[i];
    if (![s.startDeg,s.endDeg,s.number].every(Number.isFinite)) {issues.push({code:'NONFINITE',index:i,detail:'Non-finite segment'});continue;}
    if (s.number !== i+1) issues.push({code:'NUMBER',index:i,detail:`Expected ${i+1}, got ${s.number}`});
    if (s.startDeg < -EPS || s.endDeg > 360+EPS || s.endDeg <= s.startDeg) issues.push({code:'RANGE',index:i,detail:'Invalid longitude range'});
    if (Math.abs(s.startDeg-previousEnd)>EPS) issues.push({code:'GAP_OR_OVERLAP',index:i,detail:`Expected start ${previousEnd}, got ${s.startDeg}`});
    previousEnd=s.endDeg;
  }
  if (segments.length && Math.abs(previousEnd-360)>EPS) issues.push({code:'BOUNDARY',index:segments.length-1,detail:`Final boundary ${previousEnd} != 360`});
  return issues;
}
export function findKP249Segment(segments: readonly KPBoundarySegment[], longitude: number): KPBoundarySegment | null {
  if (!Number.isFinite(longitude) || segments.length===0) return null;
  const normalized=longitude >= 0 && longitude < 360 ? longitude : ((longitude%360)+360)%360;
  let lo=0,hi=segments.length-1;
  while(lo<=hi) {
    const mid=(lo+hi)>>>1,s=segments[mid];
    if(normalized<s.startDeg) hi=mid-1;
    else if(normalized>=s.endDeg) lo=mid+1;
    else return s;
  }
  return null;
}
