/**
 * गणेशदैवज्ञ का ग्रहलाघव — चन्द्रग्रहणाधिकार, अलग classical calculation.
 * Edition: Kapileśvara Śāstrī (ed.), Grahalāghava Karaṇam, Kashi Sanskrit
 * Series, Chowkhamba, 1946, adhyāya 7, śloka 3–5, 7.
 * Digitized original verse: https://indike.org/pramana/in.astro.siddhanta.karana.ganesapaksa.grahalaghava.7
 * Independent numerical exposition: Uma et al., JAHH 24(1), 2021, §6.
 * https://www.sciengine.com/parse/pdf/1440-2807/BEE441D06A294DF6ABA7C83C6E515847.pdf
 *
 * This source's verse 7.3 differs from a separate TransLiteral transcription
 * (which contains a '2×Sun motion / 11' variant). NEVER silently mix editions.
 * Classical motion, parvānta, lunar śara and verse 7.6 ingress/egress motion
 * correction are not independently realized here: contact offsets are APPROX.
 */

export const GRAHALAGHAVA_SOURCE = {
  work:'ग्रहलाघव',
  edition:'Kapileśvara Śāstrī, Kashi Sanskrit Series (1946), partly digitised text',
  chapter:'7 — चन्द्रग्रहणाधिकार',
  verses:'7.3–7.5, 7.7',
  url:'https://indike.org/pramana/in.astro.siddhanta.karana.ganesapaksa.grahalaghava.7',
  independentCheck:'Uma et al. (2021), Journal of Astronomical History and Heritage 24(1), §6',
  limitations:'पर्वान्त/दृक्स्फुट गति और शर बाहर से दें; 7.6 का अलग स्पर्श-मोक्ष संशोधन अभी अप्रमाणित।',
} as const;

export type GrahalaghavaLunarInput = {
  sunTrueMotionArcminPerDay:number;
  moonTrueMotionArcminPerDay:number;
  /** Lunar śara at geocentric opposition; 1 aṅgula = 3 arcminutes. */
  lunarLatitudeArcmin:number;
  midpointUtc?:string;
};

/** Original GL v7.3, 1946 reading: sun bimba (sūryabhukti -55)/5 +10,
 * moon bimba moonbhukti/74, Earth shadow (3+3/11)*moonbimba -8.
 * Values are *aṅgula*; convert to arcminutes only after calculation.
 */
export function calculateGrahalaghavaLunarEclipse(input:GrahalaghavaLunarInput){
  const s=input.sunTrueMotionArcminPerDay;
  const m=input.moonTrueMotionArcminPerDay;
  const beta=input.lunarLatitudeArcmin;
  if(![s,m,beta].every(Number.isFinite)||s<=0||m<=s){
    throw new RangeError('ग्रहलाघव: स्पष्ट गतियाँ धनात्मक हों, चंद्र गति सूर्य से अधिक हो और शर सीमित हो।');
  }
  const solarBimbaAngula=10+(s-55)/5;
  const lunarBimbaAngula=m/74;
  const shadowBimbaAngula=(3+3/11)*lunarBimbaAngula-8;
  if(solarBimbaAngula<=0||lunarBimbaAngula<=0||shadowBimbaAngula<=0){
    throw new RangeError('ग्रहलाघव: स्पष्ट गति से असंगत अथवा ऋणात्मक बिंब बना।');
  }
  const shearAngula=Math.abs(beta)/3;
  const halfSumAngula=(lunarBimbaAngula+shadowBimbaAngula)/2;
  const halfDifferenceAngula=Math.abs(shadowBimbaAngula-lunarBimbaAngula)/2;
  const obscuredAngula=halfSumAngula-shearAngula;
  const completeObscuredAngula=shadowBimbaAngula>lunarBimbaAngula
    ?halfDifferenceAngula-shearAngula:-1;
  const kind=obscuredAngula<=0?'none':completeObscuredAngula>=0?'total':'partial';
  // Chandra-grahanādhikāra v7.5: √[10·(mānaikyārdha+śara)·channa],
  // reduce by one sixth, then divide by lunar bimba to obtain ghaṭīs.
  function sthityardha(halfSum:number,covered:number):number|null{
    if(covered<0)return null;
    const radicand=10*(halfSum+shearAngula)*covered;
    return (Math.sqrt(radicand)*(1-1/6))/lunarBimbaAngula;
  }
  const outerHalfGhatis=kind==='none'?null:sthityardha(halfSumAngula,obscuredAngula);
  const innerHalfGhatis=kind==='total'?sthityardha(halfDifferenceAngula,completeObscuredAngula):null;
  let middleMs:number|null=null;
  if(input.midpointUtc!==undefined){
    if(!/Z$/.test(input.midpointUtc))throw new RangeError('ग्रहलाघव: Z सहित UTC मध्यकाल अनिवार्य।');
    middleMs=Date.parse(input.midpointUtc);
    if(!Number.isFinite(middleMs))throw new RangeError('ग्रहलाघव: अवैध UTC मध्यकाल।');
  }
  const at=(gh:number|null,side:-1|1)=>middleMs===null||gh===null?null:
    new Date(middleMs+side*gh*24*60_000).toISOString();
  // v7.7: contact = parvānta ± respective sthiti/marda; these symmetric
  // inputs have NOT undergone the unequal ingress/egress correction of v7.6.
  return {
    solarBimbaAngula,lunarBimbaAngula,shadowBimbaAngula,shearAngula,
    halfSumAngula,halfDifferenceAngula,obscuredAngula,
    umbralMagnitude:Math.max(0,obscuredAngula/lunarBimbaAngula),
    kind,outerHalfGhatis,innerHalfGhatis,
    contacts:{U1:at(outerHalfGhatis,-1),U2:at(innerHalfGhatis,-1),
      MAX:middleMs===null?null:new Date(middleMs).toISOString(),
      U3:at(innerHalfGhatis,1),U4:at(outerHalfGhatis,1)},
    source:GRAHALAGHAVA_SOURCE,
    precision:'CLASSICAL_APPROX_SYMMETRIC' as const,
    note:'स्वतंत्र ग्रहलाघव सूत्र 7.3–7.5; श्लोक 7.6 के पृथक् स्पर्श-मोक्ष संशोधन एवं पूरे करण-ग्रहगणित के बिना आधुनिक NASA संपर्क-शुद्धता का दावा नहीं।'
  };
}
