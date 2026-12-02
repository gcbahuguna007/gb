import { digitalRoot, parseBirthDate, sumDigits } from './numerologyEngine.ts';
import { CHALDEAN, PLANET_NAMES } from './numerologyAdvanced.ts';

const root=(n:number)=>digitalRoot(n);
const digits=(s:string)=>[...s].filter(c=>/^[0-9]$/.test(c)).map(Number);
export function compoundReduction(n:number) {
  if(!Number.isSafeInteger(n)||n<0) return null;
  const steps=[n]; let value=n;
  while(value>9 && ![11,22,33].includes(value)){value=sumDigits(String(value));steps.push(value);}
  return {compound:n,master:[11,22,33].includes(value)?value:null,root:root(value),steps};
}
export function dateProfile(date:string) {
  const d=parseBirthDate(date);if(!d)return null;
  const life=compoundReduction(sumDigits(date));
  const day=compoundReduction(d.day);
  const attitude=compoundReduction(sumDigits(String(d.day))+sumDigits(String(d.month)));
  const missing=[1,2,3,4,5,6,7,8,9].filter(n=>!digits(date).includes(n));
  const repeat=[1,2,3,4,5,6,7,8,9].map(n=>({number:n,count:digits(date).filter(v=>v===n).length}));
  const pinnacles=[root(d.month+d.day),root(d.day+d.year),root(root(d.month+d.day)+root(d.day+d.year)),root(d.month+d.year)];
  const challenges=[Math.abs(root(d.day)-root(d.month)),Math.abs(root(d.year)-root(d.day)),Math.abs(Math.abs(root(d.day)-root(d.month))-Math.abs(root(d.year)-root(d.day))),Math.abs(root(d.month)-root(d.year))];
  const firstEndAge=36-(life?.root||0);
  return {life,day,attitude,missing,repeat,pinnacles, challenges, firstEndAge, pinnaclesEndAges:[firstEndAge,firstEndAge+9,firstEndAge+18], karmicDebt:[13,14,16,19].includes(d.day)?d.day:null};
}
export function compareDates(a:string,b:string){const x=dateProfile(a),y=dateProfile(b);if(!x||!y)return null;return {a:x.life?.root,b:y.life?.root,sameLifePath:x.life?.root===y.life?.root,sharedMissing:x.missing.filter(n=>y.missing.includes(n))};}
export function numberForLabel(text:string,system:'pythagorean'|'chaldean'='chaldean'){
  const map=system==='chaldean'?CHALDEAN:Object.fromEntries([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c,i)=>[c,i%9+1]));
  const letters=[...text.toUpperCase()].filter(c=>map[c]);if(!letters.length)return null;
  const compound=letters.reduce((n,c)=>n+map[c],0);return {compound,root:root(compound)};
}
export function phoneProfile(input:string){const cleaned=input.replace(/[\s()+-]/g,'');if(!/^\d{7,15}$/.test(cleaned))return null;
  const lastFour=sumDigits(cleaned.slice(-4));const total=sumDigits(cleaned);
  return {root:root(total),total,lastFourRoot:root(lastFour),lastFourSum:lastFour,frequency:Array.from({length:10},(_,n)=>({digit:n,count:[...cleaned].filter(c=>c===String(n)).length})),repeats:[1,2,3,4,5,6,7,8,9].filter(n=>[...cleaned].filter(c=>c===String(n)).length>=3)};
}
/** Explicit experimental model, not classical Vimshottari. Fixed nine-year major periods; each subperiod one year. */
export function experimentalPlanetTimeline(date:string,year:number){const d=parseBirthDate(date);if(!d||!Number.isInteger(year)||year<d.year||year>9999)return null;
  const first=root(d.day);const startYear=d.year+Math.floor((year-d.year)/81)*81;
  return Array.from({length:9},(_,i)=>{const number=(first+i-1)%9+1;const start=startYear+i*9;return {number,planet:PLANET_NAMES[number],startYear:start,endYear:start+8,active:year>=start&&year<=start+8,subperiods:Array.from({length:9},(_,j)=>({number:(number+j-1)%9+1,planet:PLANET_NAMES[(number+j-1)%9+1],year:start+j,active:year===start+j}))};});
}
export function reportText(date:string,name:string,phone:string,year:number){const profile=dateProfile(date),n=numberForLabel(name),m=phoneProfile(phone),timeline=experimentalPlanetTimeline(date,year);
 return ['अंक ज्योतिष — शोध एवं विश्लेषण रिपोर्ट','पारंपरिक व्याख्यात्मक पद्धतियाँ; वैज्ञानिक भविष्यवाणी नहीं।',`जन्मतिथि: ${date}`,`नाम: ${name||'—'}`,profile?`मूलांक: ${profile.day?.root}; भाग्यांक: ${profile.life?.root}; मास्टर अंक: ${profile.life?.master??'—'}`:'जन्मतिथि अमान्य',profile?`Lo Shu अनुपस्थित अंक: ${profile.missing.join(', ')||'कोई नहीं'}`:'',profile?`Pinnacle: ${profile.pinnacles.join(' / ')}; Challenge: ${profile.challenges.join(' / ')}`:'',n?`नामांक (Chaldean): ${n.compound} / ${n.root}`:'',m?`मोबाइल अंक: ${m.total} / ${m.root}; अंतिम चार का अंक: ${m.lastFourRoot}`:'',timeline?`प्रायोगिक अंक ग्रह-दशा: ${timeline.find(t=>t.active)?.planet??'—'} (${timeline.find(t=>t.active)?.startYear??'—'})`:'','यह प्रायोगिक अंक ग्रह-दशा वैदिक विंशोत्तरी दशा नहीं है।'].filter(Boolean).join('\n');}

/** Separate vehicle plate digit and Latin-letter totals; no prediction claims. */
export function vehicleRegistrationProfile(input:string){
 const normalized=input.toUpperCase().replace(/[\s-]/g,'');
 if(!/^[A-Z0-9]{4,16}$/.test(normalized)||!/[0-9]/.test(normalized))return null;
 const digitSum=sumDigits(normalized);
 const letterPart=normalized.replace(/[^A-Z]/g,'');
 const letters=numberForLabel(letterPart);
 const letterSum=letters?.compound??0;
 return {normalized,digitSum,digitRoot:root(digitSum),letterSum,combinedTotal:digitSum+letterSum,combinedRoot:root(digitSum+letterSum)};
}
export function personalDayProfile(date:string,day:string){
 const birth=parseBirthDate(date),target=parseBirthDate(day);if(!birth||!target)return null;
 const personalYear=root(sumDigits(String(birth.day))+sumDigits(String(birth.month))+sumDigits(String(target.year)));
 const personalMonth=root(personalYear+target.month);
 return {personalYear,personalMonth,personalDay:root(personalMonth+target.day)};
}
export function printableReportHtml(report:string){
 const safe=report.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 return `<!doctype html><html lang="hi"><head><meta charset="utf-8"><title>अंक ज्योतिष रिपोर्ट</title><style>@font-face{font-family:'Jyotish Report';src:url('/assets/fonts/NotoSansDevanagari-Variable.woff2') format('woff2');font-weight:100 900;unicode-range:U+0900-097F,U+1CD0-1CFF,U+A8E0-A8FF,U+200C-200D}@font-face{font-family:'Jyotish Report';src:url('/assets/fonts/NotoSansDevanagari-Latin-Variable.woff2') format('woff2');font-weight:100 900;unicode-range:U+0000-024F,U+1E00-1EFF,U+2000-206F,U+20B9}body{font-family:'Jyotish Report','Noto Sans Devanagari','Nirmala UI',sans-serif;max-width:760px;margin:30px auto;line-height:1.7;padding:16px}pre{white-space:pre-wrap;font:inherit}@media print{button{display:none}}</style></head><body><h1>अंक ज्योतिष — शोध रिपोर्ट</h1><pre>${safe}</pre><p>यह सांस्कृतिक व्याख्या है, वैज्ञानिक भविष्यवाणी नहीं।</p></body></html>`;
}

/** Numerology for Hindi names requires a confirmed Roman spelling.
 * No fixed sound-to-number correspondence is universally authoritative. */
export function confirmedHindiNameProfile(hindiName:string,confirmedRoman:string){
 const devanagari=/[\u0900-\u097f]/.test(hindiName);
 const roman=confirmedRoman.trim();
 if(!devanagari || !/^[a-zA-Z][a-zA-Z .'-]*$/.test(roman))return null;
 const chaldean=numberForLabel(roman,'chaldean');
 const pythagorean=numberForLabel(roman,'pythagorean');
 if(!chaldean||!pythagorean)return null;
 return {hindiName:hindiName.trim(),confirmedRoman:roman,chaldean,pythagorean,
  method:'User-confirmed Roman spelling; not a unique canonical Hindi-to-number mapping' as const};
}
export function detailedNumerologyReport(input:{date:string;name:string;hindiName?:string;romanName?:string;mobile?:string;vehicle?:string;analysisDate?:string;year:number}){
 const profile=dateProfile(input.date);
 if(!profile)return null;
 const confirmed=input.hindiName&&input.romanName?confirmedHindiNameProfile(input.hindiName,input.romanName):null;
 const nameResult=confirmed?.chaldean??numberForLabel(input.name);
 const phone=input.mobile?phoneProfile(input.mobile):null;
 const vehicle=input.vehicle?vehicleRegistrationProfile(input.vehicle):null;
 const day=input.analysisDate?personalDayProfile(input.date,input.analysisDate):null;
 const timeline=experimentalPlanetTimeline(input.date,input.year);
 const lines=[
 'अंक ज्योतिष — विस्तृत शोध एवं विश्लेषण',
 'गणना परंपरा: जन्मतिथि, Chaldean नामांक और वैकल्पिक Pythagorean नामांक।',
 'सावधानी: अंक ज्योतिष की भविष्यवाणियों के वैज्ञानिक प्रमाण नहीं हैं।',
 `जन्मतिथि: ${input.date}`,
 `मूलांक: ${profile.day?.root??'—'}`,
 `भाग्यांक: ${profile.life?.root??'—'}`,
 `मास्टर नंबर: ${profile.life?.master??'नहीं'}`,
 `दृष्टिकोण अंक: ${profile.attitude?.root??'—'}`,
 `Lo Shu अनुपस्थित अंक: ${profile.missing.join(', ')||'कोई नहीं'}`,
 `Lo Shu आवृत्ति: ${profile.repeat.map(x=>`${x.number}=${x.count}`).join('  ')}`,
 `Pinnacle चक्र: ${profile.pinnacles.join(' / ')}; पहले चरण की समाप्ति आयु: ${profile.firstEndAge}`,
 `Challenge चक्र: ${profile.challenges.join(' / ')}`,
 `कर्म ऋण संकेत (पद्धति-विशेष): ${profile.karmicDebt??'नहीं'}`,
 nameResult?`नामांक Chaldean: ${nameResult.compound} / ${nameResult.root}`:'',
 confirmed?`हिंदी नाम: ${confirmed.hindiName}; पुष्टि की गई अंग्रेज़ी वर्तनी: ${confirmed.confirmedRoman}`:'',
 confirmed?`नामांक Pythagorean: ${confirmed.pythagorean.compound} / ${confirmed.pythagorean.root}`:'',
 input.hindiName&&!confirmed?'हिंदी नाम की गणना हेतु अंग्रेज़ी वर्तनी की पुष्टि आवश्यक है।':'',
 phone?`मोबाइल योग: ${phone.total} / ${phone.root}; अंतिम 4 अंक: ${phone.lastFourSum} / ${phone.lastFourRoot}`:'',
 vehicle?`वाहन अंक: ${vehicle.digitSum} / ${vehicle.digitRoot}; संयुक्त अंक: ${vehicle.combinedTotal} / ${vehicle.combinedRoot}`:'',
 day?`व्यक्तिगत वर्ष/मास/दिन: ${day.personalYear} / ${day.personalMonth} / ${day.personalDay}`:'',
 timeline?`प्रायोगिक अंक ग्रह-दशा (${input.year}): ${timeline.find(x=>x.active)?.planet??'—'}`:'',
 'दशा मॉडल प्रायोगिक है; इसे वैदिक विंशोत्तरी दशा न समझें।',
 'व्याख्या केवल परंपरागत प्रतीकात्मक संकेत है; निर्णायक व्यक्तिगत या आर्थिक निर्णय का आधार नहीं।'
 ];return lines.filter(Boolean).join('\n');
}
