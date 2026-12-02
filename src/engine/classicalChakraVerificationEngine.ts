/**
 * Source-checked positional fragments for special Jyotish chakras.
 * They MUST NOT be used as validated predictive vedha or dasha periods.
 * The Kalachakra groups and deha/jiva templates follow BPHS ch. 46,
 * vv. 57–81, in the verse numbering of the VedicPupil transcription.
 * https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-46
 * https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-46?page=2
 * The broader BPHS manuscript tradition has differing chapter numbering.
 */
import {NAKSHATRAS} from './astronomy.ts';

export const KALACHAKRA_EVIDENCE = {
  text:'बृहत्पाराशरहोराशास्त्र',
  edition:'VedicPupil Sanskrit transcription, chapter 46 (printed edition independently pending)',
  verses:'46.57–46.81',
  url:'https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-46?page=2',
  verifiedScope:'27 जन्मनक्षत्र × 4 चरणों में सव्य/अपसव्य एवं देह/जीव का संरचनात्मक मिलान',
  pending:'नौ-राशि महादशा क्रम, वर्षमान, भुक्त-भोग्य, गतियाँ, परंपरागत फल और स्वतंत्र संस्करण-परीक्षा।'
} as const;

type RowGroup='savyaA'|'savyaB'|'apasavyaC'|'apasavyaD';
// Verse 46.57–58; v46.65; v46.71; v46.77: 10+5+4+8 = 27.
const NAKSHATRA_ROW_GROUPS:Record<RowGroup,readonly number[]>={
  savyaA:[0,2,6,8,12,14,18,20,24,26],
  savyaB:[1,7,13,19,25],
  apasavyaC:[3,9,15,21],
  apasavyaD:[4,5,10,11,16,17,22,23]
};
// Each pair is [dehaSign, jivaSign], with zero-based Mesha = 0.
// These are deha/jiva labels only, NOT the 9-sign dasha table.
const DEHA_JIVA_BY_GROUP:Record<RowGroup,readonly (readonly [number,number])[]>={
  savyaA:[[0,8],[9,2],[1,2],[3,11]], // 46.60–64
  savyaB:[[7,11],[10,5],[6,5],[3,8]], // 46.66–69
  apasavyaC:[[3,8],[6,5],[10,5],[7,11]], // 46.73–76
  apasavyaD:[[3,11],[1,2],[9,2],[0,8]] // 46.78–81
};

export function getKalachakraPadaStructure(nakshatraIndex:number,pada:number){
  if(!Number.isInteger(nakshatraIndex)||nakshatraIndex<0||nakshatraIndex>=27||
      !Number.isInteger(pada)||pada<1||pada>4){
    throw new RangeError('कालचक्र: जन्मनक्षत्र 0–26 तथा चरण 1–4 आवश्यक।');
  }
  const group=(Object.keys(NAKSHATRA_ROW_GROUPS) as RowGroup[])
    .find(id=>NAKSHATRA_ROW_GROUPS[id].includes(nakshatraIndex));
  if(!group)throw new Error('कालचक्र नक्षत्र-विभाजन अपूर्ण है।');
  const [dehaSignIndex,jivaSignIndex]=DEHA_JIVA_BY_GROUP[group][pada-1];
  return {nakshatraIndex,pada,nakshatraHindi:NAKSHATRAS[nakshatraIndex].hindiName,
    group,direction:group.startsWith('savya')?'savya' as const:'apasavya' as const,
    dehaSignIndex,jivaSignIndex,source:KALACHAKRA_EVIDENCE,
    precision:'POSITIONAL_SOURCE_TRANSCRIPTION_ONLY' as const};
}

/** 27 × 4 = 108 positions. This checks only structural completeness. */
export function buildKalachakra108PadaMatrix(){
  return Array.from({length:27*4},(_,i)=>getKalachakraPadaStructure(
    Math.floor(i/4),i%4+1));
}

/** In 28-star schemes Abhijit is inserted between Uttarāṣāḍhā and Śravaṇa.
 * Its true sidereal interval overlaps parts of those conventional 27 stars.
 * This sequence is a positional foundation ONLY, not a Kota fort/vedha map.
 */
export const ABHIJIT_NAKSHATRA_28 = [
  ...NAKSHATRAS.slice(0,21).map(n=>n.hindiName),
  'अभिजित',
  ...NAKSHATRAS.slice(21).map(n=>n.hindiName)
] as const;

const ABHIJIT_START_DEG=276+40/60;
const ABHIJIT_END_DEG=280+53/60+20/3600;

export function calculateKotaBirthStarSequence(moonSiderealLongitude:number){
  if(!Number.isFinite(moonSiderealLongitude)||moonSiderealLongitude<0||moonSiderealLongitude>=360){
    throw new RangeError('कोट: 0°–360° के भीतर वास्तविक निरयन चंद्रदेशांतर चाहिए।');
  }
  const usualIndex=Math.min(26,Math.floor(moonSiderealLongitude/(360/27)));
  const janmaStarIndex28=moonSiderealLongitude>=ABHIJIT_START_DEG&&
    moonSiderealLongitude<ABHIJIT_END_DEG?21:usualIndex+(usualIndex>=21?1:0);
  return {janmaStarIndex28,
    janmaStar:ABHIJIT_NAKSHATRA_28[janmaStarIndex28],
    relativeStars:Array.from({length:28},(_,i)=>({
      relativeNumber:i+1,
      nakshatra:ABHIJIT_NAKSHATRA_28[(janmaStarIndex28+i)%28]
    })),
    precision:'28_STAR_POSITIONAL_ONLY' as const,
    note:'कोट का दुर्ग, द्वार, स्तम्भ, ग्रह-प्रवेश/निर्गमन और वेध फल इस सूची से सिद्ध नहीं होता।'
  };
}
