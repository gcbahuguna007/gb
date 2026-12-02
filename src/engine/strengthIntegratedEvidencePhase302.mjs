/**
 * Phase302: one evidence view for natal 7-graha Shadbala and 12-bhava Bala.
 * This is a CONSISTENCY/PROVENANCE audit, never a new astronomical or phalita rule.
 * Unreviewed numeric components remain unverified and are not used in other calculations.
 */
export const PHASE302_GRAHA_IDS = Object.freeze([
  'sun','moon','mars','mercury','jupiter','venus','saturn'
]);
export const PHASE302_RASHI_LORDS = Object.freeze([
  'mars','venus','mercury','moon','sun','mercury',
  'venus','mars','jupiter','saturn','saturn','jupiter'
]);
const STATUS = Object.freeze({INVALID:'INVALID',REVIEW:'REVIEW_REQUIRED',VERIFIED:'SOURCE_VERIFIED'});
const finite = v => typeof v === 'number' && Number.isFinite(v);
const close = (a,b,tolerance=0.045) => finite(a) && finite(b) && Math.abs(a-b)<=tolerance;
const unique = rows => new Set(rows).size===rows.length;
const nonempty = value => typeof value==='string'&&value.trim().length>0;
const normalizedPending = value => Array.isArray(value)? value.filter(nonempty) : [];

/**
 * @param {any[]} grahas PlanetShadbala[] from same natal chart
 * @param {import('./shadbalaEngine.ts').BhavaBalaAnalysis} bhava BhavaBalaAnalysis
 */
export function buildIntegratedStrengthEvidencePhase302(grahas,bhava) {
  /** @type {string[]} */
  const problems=[];
  const reviewChecks=new Set();
  const grahaRows=[];
  const bhavaRows=[];
  if (!Array.isArray(grahas) || grahas.length!==7 ||
      !unique(grahas.map(g=>g?.planetId)) ||
      !PHASE302_GRAHA_IDS.every(id=>grahas.some(g=>g?.planetId===id))) {
    problems.push('SEVEN_DISTINCT_NATAL_GRAHAS_REQUIRED');
  }
  if (!Array.isArray(bhava?.houses) || bhava.houses.length!==12 ||
      !unique(bhava.houses.map(h=>h?.houseNumber)) ||
      !Array.from({length:12},(_,i)=>i+1).every(h=>bhava.houses.some(row=>row?.houseNumber===h))) {
    problems.push('TWELVE_DISTINCT_NATAL_HOUSES_REQUIRED');
  }
  if (problems.length) return Object.freeze({
    calculationStatus:STATUS.INVALID,numericEvidenceVerified:false,
    grahaRows,bhavaRows,reviewChecks:[],problems
  });
  const byPlanet=new Map(grahas.map(g=>[g.planetId,g]));
  for (const id of PHASE302_GRAHA_IDS) {
    const g=byPlanet.get(id);
    const values=[g.sthanaBala,g.digBala,g.kalaBala,g.chestaBala,g.naisargikaBala,g.drikBala];
    if (!values.every(finite) || !close(values.reduce((a,b)=>a+b,0),g.totalVirupas) ||
        !close(g.totalRupas,g.totalVirupas/60,0.017) ||
        !finite(g.requiredVirupas) || g.requiredVirupas<=0) {
      problems.push(`GRAHA_COMPONENT_TOTAL_MISMATCH:${id}`);
    }
    if (!g.sthanaBreakdown || ![
      'uchchaBala','saptaVargajaBala','ojhaYugmaBala','kendradiBala','drekkanaBala'
    ].every(key=>finite(g.sthanaBreakdown[key])) ||
        !close(Object.values(g.sthanaBreakdown??{}).reduce((a,b)=>a+(finite(b)?b:0),0),g.sthanaBala)) {
      problems.push(`GRAHA_STHANA_BREAKDOWN_MISMATCH:${id}`);
    }
    const pending=normalizedPending(g.pendingSourceChecks);
    if (g.calculationStatus!=='SOURCE_VERIFIED' || pending.length) {
      if (!pending.length)reviewChecks.add('SHADBALA_SOURCE_APPROVAL_PENDING');
      for (const check of pending)reviewChecks.add(check);
    }
    grahaRows.push({
      planetId:id,hindiName:g.hindiName,totalVirupas:g.totalVirupas,totalRupas:g.totalRupas,
      requiredVirupas:g.requiredVirupas,sourceStatus:g.calculationStatus??STATUS.REVIEW,
      pendingSourceChecks:pending,
      components:{sthana:g.sthanaBala,dig:g.digBala,kala:g.kalaBala,
        cheshta:g.chestaBala,naisargika:g.naisargikaBala,drik:g.drikBala},
      sthanaBreakdown:g.sthanaBreakdown,kalaBreakdown:g.kalaBreakdown
    });
  }
  for (let no=1;no<=12;no++) {
    const h=bhava.houses.find(row=>row.houseNumber===no);
    if (!Number.isInteger(h.signIndex) || h.signIndex<0 || h.signIndex>11) {
      problems.push(`INVALID_BHAVA_SIGN:${no}`);continue;
    }
    const lordId=PHASE302_RASHI_LORDS[h.signIndex];
    const lord=byPlanet.get(lordId);
    if (![h.bhavaAdhipatiBala,h.bhavaDigBala,h.bhavaDrishtiBala,h.totalVirupas,h.totalRupas]
        .every(finite) ||
        !close(h.bhavaAdhipatiBala,lord.totalVirupas) ||
        !close(h.bhavaAdhipatiBala+h.bhavaDigBala+h.bhavaDrishtiBala,h.totalVirupas) ||
        !close(h.totalRupas,h.totalVirupas/60,0.017) ||
        !finite(h.bhavaDigReferenceLongitude) ||
        !['lagna','fourth','seventh','tenth'].includes(h.bhavaDigReference) ||
        !nonempty(h.bhavaDigMethod)) {
      problems.push(`BHAVA_LINK_OR_TOTAL_MISMATCH:${no}`);
    }
    const pending=normalizedPending(h.pendingSourceChecks);
    if (h.calculationStatus!=='SOURCE_VERIFIED'||pending.length) {
      if (!pending.length)reviewChecks.add('BHAVA_BALA_SOURCE_APPROVAL_PENDING');
      for(const check of pending)reviewChecks.add(check);
    }
    bhavaRows.push({
      houseNumber:no,signIndex:h.signIndex,lordId,
      lordHindi:lord.hindiName,lordGrahaVirupas:lord.totalVirupas,
      bhavaAdhipatiBala:h.bhavaAdhipatiBala,
      bhavaDigBala:h.bhavaDigBala,bhavaDrishtiBala:h.bhavaDrishtiBala,
      totalVirupas:h.totalVirupas,totalRupas:h.totalRupas,
      reference:h.bhavaDigReference,referenceLongitude:h.bhavaDigReferenceLongitude,
      bhavaDigMethod:h.bhavaDigMethod,
      sourceStatus:h.calculationStatus??STATUS.REVIEW,pendingSourceChecks:pending
    });
  }
  if (bhava.calculationStatus!=='SOURCE_VERIFIED' || normalizedPending(bhava.pendingSourceChecks).length) {
    for(const check of normalizedPending(bhava.pendingSourceChecks))reviewChecks.add(check);
    if(!normalizedPending(bhava.pendingSourceChecks).length)reviewChecks.add('BHAVA_SOURCE_APPROVAL_PENDING');
  }
  const calculationStatus=problems.length?STATUS.INVALID:reviewChecks.size?STATUS.REVIEW:STATUS.VERIFIED;
  return {
    calculationStatus,
    numericEvidenceVerified:calculationStatus===STATUS.VERIFIED,
    grahaRows,bhavaRows,
    reviewChecks:[...reviewChecks].sort(),problems
  };
}
