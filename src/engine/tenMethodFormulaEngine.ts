/** Calculation-only method registry; predictive and interpretive methods are removed. */
export type MethodId='PARASHAR_D1'|'PARASHAR_D1_D9'|'SHODASHAVARGA'|'KP_TIME'|'NUMEROLOGY'|'ARUDHA_VASTU'|'RAHU_KETU'|'NAKSHATRA';
export type FormulaDefinition={id:MethodId;title:string;formula:string;requiredInputs:readonly string[];verification:'COMPUTABLE'|'REQUIRES_UPSTREAM';caveat:string};
export const TEN_METHOD_FORMULAS:readonly FormulaDefinition[]=Object.freeze([
 {id:'PARASHAR_D1',title:'राशि और राशि-अंश',formula:'sign=floor(normalize(longitude)/30); degree=normalize(longitude)%30',requiredInputs:['siderealLongitude','ayanamsha','ephemeris'],verification:'COMPUTABLE',caveat:'ग्रहदेशांतर की स्वतंत्र सटीकता जाँच आवश्यक'},
 {id:'PARASHAR_D1_D9',title:'नवमांश D9',formula:'navamsaSign=(floor(normalize(longitude)/(30/9))+0)%12',requiredInputs:['siderealLongitude','ayanamsha'],verification:'COMPUTABLE',caveat:'समान निरयण देशांतर D1 और D9 में उपयोग करें'},
 {id:'SHODASHAVARGA',title:'षोडशवर्ग',formula:'D_n mapping requires a validated traditional rule per division (D2,D3,...D60 where applicable)',requiredInputs:['siderealLongitudes','divisionRules','sourceVersion'],verification:'REQUIRES_UPSTREAM',caveat:'सभी वर्गों में एक ही floor(n*longitude) सूत्र मान्य नहीं'},
 {id:'KP_TIME',title:'KP कस्प, नक्षत्र एवं उपस्वामी',formula:'subLength=(nakshatraSpan)*(vimshottariYears/120); apply ordered sub-periods from star lord',requiredInputs:['siderealLongitude','kpAyanamsha','cuspSystem','verified249Table'],verification:'REQUIRES_UPSTREAM',caveat:'वास्तविक संदर्भ-कुंडली एवं सीमा-परीक्षण आवश्यक'},
 {id:'NUMEROLOGY',title:'जन्मांक और जीवनपथ',formula:'birthNumber=digitalRoot(day); lifePath=digitalRoot(sum(all date digits))',requiredInputs:['validGregorianDate','numerologyConvention'],verification:'COMPUTABLE',caveat:'मास्टर नंबर 11/22/33 के लिए अलग कॉन्फ़िगरेशन चाहिए'},
 {id:'ARUDHA_VASTU',title:'जैमिनी आरूढ़ पद (AL / UL)',formula:'arudha=house + distance(house, lordSign) with documented Jaimini exceptions',requiredInputs:['houseLords','signPositions','jaiminiConvention'],verification:'REQUIRES_UPSTREAM',caveat:'जैमिनी आरूढ़ पद स्वतंत्र मॉड्यूल है'},
 {id:'RAHU_KETU',title:'राहु–केतु अक्ष',formula:'ketuLongitude=normalize(rahuLongitude+180)',requiredInputs:['nodeType','siderealRahuLongitude'],verification:'COMPUTABLE',caveat:'True/Mean node सेटिंग दोनों में एक जैसी रखें'},
 {id:'NAKSHATRA',title:'नक्षत्र और चरण',formula:'index=floor(normalize(longitude)/(360/27)); pada=floor((longitude mod (360/27))/(360/108))+1',requiredInputs:['siderealLongitude','ayanamsha'],verification:'COMPUTABLE',caveat:'सीमा पर floating-point और अयनांश जाँच आवश्यक'}
]);
export function normalizeDegrees(value:number):number {if(!Number.isFinite(value))throw new Error('Invalid longitude');return ((value%360)+360)%360;}
export function d1Sign(longitude:number){const v=normalizeDegrees(longitude);return {signIndex:Math.floor(v/30),degreeInSign:v%30};}
/** D9 signs proceed Aries..Pisces in 108 equal 3°20′ divisions. */
export function d9Sign(longitude:number):number{return Math.floor(normalizeDegrees(longitude)*9/30)%12;}
export function nakshatraPada(longitude:number){const v=normalizeDegrees(longitude);const quarter=Math.floor(v*108/360);return {nakshatraIndex:Math.floor(quarter/4),pada:quarter%4+1};}
export function oppositeNode(longitude:number){return normalizeDegrees(longitude+180);}
function digitalRoot(n:number):number {return n===0?0:1+(n-1)%9;}
export function numerologyFromISODate(date:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(`${date}T00:00:00Z`))||new Date(`${date}T00:00:00Z`).toISOString().slice(0,10)!==date)throw new Error('Invalid birth date');const day=Number(date.slice(8,10));return {birthNumber:digitalRoot(day),lifePath:digitalRoot([...date.replace(/-/g,'')].reduce((sum,d)=>sum+Number(d),0))};}
export function formulaCoverage(){return {total:TEN_METHOD_FORMULAS.length,computable:TEN_METHOD_FORMULAS.filter(x=>x.verification==='COMPUTABLE').length,requiresUpstream:TEN_METHOD_FORMULAS.filter(x=>x.verification==='REQUIRES_UPSTREAM').length};}
