/** JGB 346: deterministic plan geometry; percentages refer to the unrotated plan image. */
export interface PlanPoint { xPct: number; yPct: number }
export interface PlanBearing { bearingDeg: number; distanceInPlanUnits: number }
const EPS = 1e-8;
export const normalizeBearing = (angle: number) => ((angle % 360) + 360) % 360;
export const isPlanPoint = (p: unknown): p is PlanPoint => {
  if (!p || typeof p !== 'object') return false;
  const v = p as Record<string, unknown>;
  return typeof v.xPct === 'number' && Number.isFinite(v.xPct) && v.xPct >= 0 && v.xPct <= 100 &&
    typeof v.yPct === 'number' && Number.isFinite(v.yPct) && v.yPct >= 0 && v.yPct <= 100;
};
export const shortestAngularSeparation = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
/**
 * North-up bearing: orientation of TOP of the plan clockwise from geographic N.
 * Aspect ratio = actual plan/image width divided by height. Correct for image proportions
 * before atan2; screen-coordinate Y increases down the page.
 */
export function bearingFromPlan(center: PlanPoint, room: PlanPoint, northUpBearingDeg: number, aspectRatio = 1): PlanBearing | null {
  if (!isPlanPoint(center) || !isPlanPoint(room) || !Number.isFinite(northUpBearingDeg) ||
    !Number.isFinite(aspectRatio) || aspectRatio <= 0 || aspectRatio > 20) return null;
  const dx = (room.xPct - center.xPct) * aspectRatio;
  const northDy = center.yPct - room.yPct;
  const distance = Math.hypot(dx, northDy);
  if (distance < EPS) return null; // Direction at centre is mathematically undefined.
  const bearingDeg = normalizeBearing(Math.atan2(dx, northDy) * 180 / Math.PI + northUpBearingDeg);
  return { bearingDeg, distanceInPlanUnits: distance };
}
function orientation(a: PlanPoint, b: PlanPoint, c: PlanPoint): number {
  return (b.xPct - a.xPct) * (c.yPct - a.yPct) - (b.yPct - a.yPct) * (c.xPct - a.xPct);
}
function onSegment(a: PlanPoint, b: PlanPoint, c: PlanPoint): boolean {
  return c.xPct >= Math.min(a.xPct,b.xPct)-EPS && c.xPct <= Math.max(a.xPct,b.xPct)+EPS &&
    c.yPct >= Math.min(a.yPct,b.yPct)-EPS && c.yPct <= Math.max(a.yPct,b.yPct)+EPS;
}
function segmentsIntersect(a: PlanPoint,b: PlanPoint,c: PlanPoint,d: PlanPoint): boolean {
  const abC=orientation(a,b,c), abD=orientation(a,b,d), cdA=orientation(c,d,a), cdB=orientation(c,d,b);
  if (((abC>EPS && abD < -EPS) || (abC < -EPS && abD>EPS)) &&
      ((cdA>EPS && cdB < -EPS) || (cdA < -EPS && cdB>EPS))) return true;
  return (Math.abs(abC)<EPS && onSegment(a,b,c)) || (Math.abs(abD)<EPS && onSegment(a,b,d)) ||
    (Math.abs(cdA)<EPS && onSegment(c,d,a)) || (Math.abs(cdB)<EPS && onSegment(c,d,b));
}
export function isValidOutline(outline: unknown): outline is PlanPoint[] {
  if (!Array.isArray(outline) || outline.length < 3 || outline.length > 40 || !outline.every(isPlanPoint)) return false;
  let doubleArea=0;
  for (let i=0;i<outline.length;i++) {
    const a=outline[i], b=outline[(i+1)%outline.length];
    if (Math.hypot(a.xPct-b.xPct,a.yPct-b.yPct) < 0.05) return false;
    doubleArea += a.xPct*b.yPct-b.xPct*a.yPct;
    for (let j=i+1;j<outline.length;j++) {
      if ((i+1)%outline.length===j || (j+1)%outline.length===i) continue;
      if (segmentsIntersect(a,b,outline[j],outline[(j+1)%outline.length])) return false;
    }
  }
  return Math.abs(doubleArea) > 0.01;
}
/** Polygon area centroid, NOT automatically the ritual Brahmasthana. */
export function polygonAreaCentroid(outline: PlanPoint[]): {center: PlanPoint; areaPctSquared:number} | null {
  if (!isValidOutline(outline)) return null;
  let signedTwiceArea=0,xWeighted=0,yWeighted=0;
  for (let i=0;i<outline.length;i++) {
    const a=outline[i],b=outline[(i+1)%outline.length];
    const cross=a.xPct*b.yPct-b.xPct*a.yPct;
    signedTwiceArea += cross;
    xWeighted+=(a.xPct+b.xPct)*cross;
    yWeighted+=(a.yPct+b.yPct)*cross;
  }
  const center={xPct:xWeighted/(3*signedTwiceArea),yPct:yWeighted/(3*signedTwiceArea)};
  return isPlanPoint(center) ? {center,areaPctSquared:Math.abs(signedTwiceArea)/2} : null;
}
export function pointInsideOutline(point: PlanPoint,outline: PlanPoint[]): boolean {
  if (!isPlanPoint(point) || !isValidOutline(outline)) return false;
  let inside=false;
  for(let i=0,j=outline.length-1;i<outline.length;j=i++) {
    const a=outline[i],b=outline[j];
    if(Math.abs(orientation(a,b,point))<EPS && onSegment(a,b,point)) return true;
    if((a.yPct>point.yPct)!==(b.yPct>point.yPct) &&
      point.xPct<(b.xPct-a.xPct)*(point.yPct-a.yPct)/(b.yPct-a.yPct)+a.xPct) inside=!inside;
  }
  return inside;
}
/** Distance to nearest angular sector boundary. Use to warn of ambiguity. */
export function boundaryDistanceDeg(angle:number,sectorCount:8|16|32):number {
  if(!Number.isFinite(angle))return 0;
  const size=360/sectorCount;
  // All 8/16/32 JGB sectors are arranged around cardinal centres, i.e. boundary at half-step.
  const shifted=normalizeBearing(angle+size/2)%size;
  return Math.min(shifted,size-shifted);
}
export function bearingUncertainNearBoundary(angle:number,sectorCount:8|16|32,toleranceDeg:number):boolean {
  return boundaryDistanceDeg(angle,sectorCount) <= toleranceDeg;
}
