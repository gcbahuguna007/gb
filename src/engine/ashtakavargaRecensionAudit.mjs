/**
 * Phase385: provenance guard for four classical BAV contributor-row differences.
 * Audit metadata only: deliberately does not silently alter historical kundli outputs.
 * These are source traditions, not astronomical measurements.
 * Sources to review against specific editions:
 *   https://sanatans.in/tools/ashtakavarga
 *   https://www.tantricastro.com/ashtakavarga-course/
 *   https://hinduastrology.org/journal/brihat-jataka-09-ashtakavarga
 */
export const BAV_SOURCE_REVIEW_STATUS = 'CLASSICAL_RECENSION_OWNER_REVIEW_REQUIRED';

export const RECENSION_ROW_ALTERNATIVES = Object.freeze([
  {
    target:'moon', contributor:'moon',
    parashara:[1,3,6,7,9,10,11],
    commonVariant:[1,3,6,7,10,11]
  },
  {
    target:'moon', contributor:'mars',
    parashara:[2,3,5,6,10,11],
    commonVariant:[2,3,5,6,9,10,11]
  },
  {
    target:'moon', contributor:'jupiter',
    parashara:[1,2,4,7,8,10,11],
    commonVariant:[1,4,7,8,10,11,12]
  },
  {
    target:'venus', contributor:'mars',
    parashara:[3,4,6,9,11,12],
    commonVariant:[3,5,6,9,11,12]
  }
]);

export function auditBavRecensionRows(actualRules) {
  if (!actualRules || typeof actualRules !== 'object')
    throw new TypeError('BAV rule table required for recension audit.');
  const equals=(a,b)=>Array.isArray(a) && a.length===b.length && a.every((v,i)=>v===b[i]);
  return RECENSION_ROW_ALTERNATIVES.map(row=>{
    const actual=actualRules[row.target]?.[row.contributor];
    const match=equals(actual,row.parashara) ? 'PARASHARA_STYLE' :
      equals(actual,row.commonVariant) ? 'COMMON_VARIANT_STYLE' : 'OTHER_OR_MISSING';
    return {target:row.target,contributor:row.contributor,match,
      needsOwnerDecision:match!=='PARASHARA_STYLE',
      contributorCountDelta:row.parashara.length-row.commonVariant.length,
      actual:Array.isArray(actual)?[...actual]:null};
  });
}
