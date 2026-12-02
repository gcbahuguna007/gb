/**
 * Phase352: house furnishings, with an explicitly scoped modern/traditional mirror check.
 * The typical mirror directions below are prevalent modern Vastu advice, not a
 * verified quotation from a specific ancient Sanskrit shastra. Never claim otherwise.
 */
export const MIRROR_WALL_CODES = ['N','NE','E','SE','S','SW','W','NW'] as const;
export type MirrorWallCode = typeof MIRROR_WALL_CODES[number];
export const MIRROR_REFLECTION_OPTIONS = [
  {code:'bed',label:'पलंग / सोता व्यक्ति'},
  {code:'main_door',label:'मुख्य प्रवेश द्वार'},
  {code:'toilet',label:'शौचालय / टॉयलेट'},
  {code:'stove',label:'चूल्हा / अग्नि'},
  {code:'clutter',label:'कूड़ा / अव्यवस्था'},
  {code:'dining',label:'भोजन की मेज'},
  {code:'natural_light',label:'प्राकृतिक प्रकाश / हरियाली'},
  {code:'none',label:'इनमें से कुछ नहीं'},
  {code:'unknown',label:'अभी पता नहीं'},
] as const;
export type MirrorReflectionCode = typeof MIRROR_REFLECTION_OPTIONS[number]['code'];
export const MIRROR_ROOM_OPTIONS = [
  {code:'bedroom',label:'शयनकक्ष'}, {code:'living',label:'बैठक'},
  {code:'dining',label:'भोजन कक्ष'}, {code:'entrance',label:'प्रवेश क्षेत्र'},
  {code:'bathroom',label:'स्नानघर'}, {code:'kitchen',label:'रसोई'},
  {code:'pooja',label:'पूजा कक्ष'}, {code:'other',label:'अन्य'},
  {code:'unknown',label:'अभी पता नहीं'},
] as const;
export type MirrorRoomCode = typeof MIRROR_ROOM_OPTIONS[number]['code'];
export type MirrorConditionCode = 'intact'|'damaged'|'unknown';
export interface VastuMirrorDetails {
  /** Cardinal direction of WALL on which the mirror is mounted. NOT the position of the mirror from house centre. */
  wallDir8?:MirrorWallCode;
  room:MirrorRoomCode;
  reflected:MirrorReflectionCode[];
  condition:MirrorConditionCode;
}
export interface MirrorTraditionalResult {
  verdict:'favorable'|'dosha'|'neutral'|'pending';
  noteHindi:string;
  remedyHindi:string;
  ruleHindi:string;
  sourceHindi:string;
}
export const MIRROR_MODERN_SOURCES = [
  {title:'Housing.com — Bedroom mirror placement',url:'https://housing.com/news/bedroom-mirror-vastu/'},
  {title:'Vardhini Vastu — Mirror placement practices',url:'https://vardhinivastu.com/resources/mirror-vastu/'},
  {title:'Indian Coast Guard — URMI Vaastu Tips (2017, page 74)',url:'https://indiancoastguard.gov.in/sites/default/files/201712260458488358805URMI-2017.pdf'},
] as const;
const BAD_REFLECTIONS:readonly MirrorReflectionCode[]=['bed','main_door','toilet','stove','clutter'];
export const defaultMirrorDetails=():VastuMirrorDetails=>({room:'unknown',reflected:['unknown'],condition:'unknown'});
export function parseMirrorDetails(value:unknown):VastuMirrorDetails|null {
  if(value===null||typeof value!=='object'||Array.isArray(value))return null;
  const v=value as Record<string,unknown>;
  if(v.wallDir8!==undefined && !MIRROR_WALL_CODES.includes(v.wallDir8 as MirrorWallCode))return null;
  if(!MIRROR_ROOM_OPTIONS.some(x=>x.code===v.room)||!['intact','damaged','unknown'].includes(String(v.condition))||
    !Array.isArray(v.reflected)||v.reflected.length>9||v.reflected.length===0||
    v.reflected.some(x=>!MIRROR_REFLECTION_OPTIONS.some(y=>y.code===x)))return null;
  const reflected=[...new Set(v.reflected as MirrorReflectionCode[])];
  if(reflected.includes('unknown')&&reflected.length>1)return null;
  if(reflected.includes('none')&&reflected.length>1)return null;
  return {wallDir8:v.wallDir8 as MirrorWallCode|undefined,
    room:v.room as MirrorRoomCode,reflected,condition:v.condition as MirrorConditionCode};
}
export function evaluateMirrorTraditional(d:VastuMirrorDetails|undefined,northVerified:boolean):MirrorTraditionalResult {
  const sourceHindi='आधुनिक/प्रचलित वास्तु-परामर्श (प्राचीन श्लोक का स्वतंत्र प्रमाण नहीं): '+
    MIRROR_MODERN_SOURCES.map(x=>x.title+' — '+x.url).join('; ');
  const defaultRule='उत्तर/पूर्व की दीवारें प्रायः अनुकूल; दक्षिण/नैऋत्य और सीधे पलंग/मुख्य द्वार/चूल्हे का प्रतिबिंब सामान्यतः टालने की परंपरा।';
  if(!d||!d.wallDir8||!northVerified)return {
    verdict:'pending',noteHindi:'शीशा किस दिशा की दीवार पर है और उत्तर का संदर्भ सत्यापित करें। कमरे की दिशा से दीवार की दिशा स्वतः नहीं निकलती।',
    remedyHindi:'पहले दीवार पर शीशे की वास्तविक स्थिति, उत्तर और प्रतिबिंब दर्ज करें।',ruleHindi:defaultRule,sourceHindi};
  const badRef=d.reflected.filter(x=>BAD_REFLECTIONS.includes(x));
  const wallBad=['S','SW','SE'].includes(d.wallDir8);
  const damaged=d.condition==='damaged';
  const unknown=d.reflected.includes('unknown')||d.condition==='unknown'||d.room==='unknown';
  const wallGood=['N','E','NE'].includes(d.wallDir8);
  const ruleHindi=`${defaultRule} दर्ज स्थापना-दीवार: ${d.wallDir8}; शीशे का मुख सामान्यतः इस दीवार के विपरीत होगा।`;
  if(badRef.length||damaged||wallBad){
    const issues=[...(wallBad?[`${d.wallDir8} दीवार की परंपरागत समीक्षा`]:[]),
      ...(badRef.length?[`प्रतिबिंब: ${badRef.map(c=>MIRROR_REFLECTION_OPTIONS.find(x=>x.code===c)?.label||c).join(', ')}`]:[]),
      ...(damaged?['शीशा टूटा/क्षतिग्रस्त']:[])];
    const remedies=[...(wallBad?['संभव हो तो उत्तर/पूर्व की दीवार पर लगाएँ']:[]),
      ...(badRef.length?['शीशे का स्थान या कोण बदलकर इनका सीधा प्रतिबिंब हटाएँ; अस्थायी रूप से पर्दा/कवर भी विकल्प है']:[]),
      ...(damaged?['सुरक्षा के लिए क्षतिग्रस्त शीशा बदलें']:[])];
    return {verdict:'dosha',noteHindi:`प्रचलित वास्तु पद्धति में समीक्षा-योग्य: ${issues.join('; ')}।${unknown?' अन्य विवरण की पुष्टि भी शेष।':''}`,
      remedyHindi:remedies.join('। ')+'।',ruleHindi,sourceHindi};
  }
  if(unknown)return {verdict:'pending',noteHindi:'प्रतिबिंब, कक्ष का उपयोग या शीशे की स्थिति की जाँच पूरी नहीं हुई।',
    remedyHindi:'पलंग, दरवाजे और अग्नि का प्रतिबिंब जाँचकर रिकॉर्ड पूरा करें।',ruleHindi,sourceHindi};
  if(wallGood)return {verdict:'favorable',noteHindi:`${d.wallDir8} दीवार पर स्वच्छ, अक्षत दर्पण प्रचलित वास्तु-मत में सामान्यतः अनुकूल।`,
    remedyHindi:'दर्पण सुरक्षित, साफ और स्थिर रखें; प्रत्यक्ष चमक से बचें।',ruleHindi,sourceHindi};
  return {verdict:'neutral',noteHindi:`${d.wallDir8} दीवार के लिए वास्तु परंपराओं में मतभेद हैं; व्यक्तिगत समीक्षा रखें।`,
    remedyHindi:'कक्ष का उपयोग, प्रकाश और दर्पण की स्थिति देखकर आवश्यकता हो तो उत्तर/पूर्व का विकल्प देखें।',ruleHindi,sourceHindi};
}

/** Other furnishings are recorded and can use user-approved sourced rules; no invented automatic dosha. */
export const HOUSEHOLD_OBJECT_GUIDANCE=[
  {code:'wall_clock',label:'घड़ी',focus:'दीवार की दिशा, घड़ी चल रही है या नहीं और कक्ष'},
  {code:'wardrobe',label:'अलमारी',focus:'भार, दीवार, दरवाजे के खुलने की दिशा'},
  {code:'study_table',label:'अध्ययन मेज',focus:'पढ़ते समय मुख की दिशा, प्रकाश'},
  {code:'shoe_rack',label:'जूता-रैक',focus:'मुख्य द्वार से दूरी, सफाई'},
  {code:'television',label:'टीवी',focus:'कक्ष, स्क्रीन की दिशा, प्रकाश'},
  {code:'refrigerator',label:'फ्रिज',focus:'रसोई या अन्य स्थान, वेंटिलेशन'},
  {code:'aquarium',label:'एक्वेरियम',focus:'जल स्थान, सफाई, सुरक्षित बिजली'},
  {code:'indoor_plant',label:'घर के पौधे',focus:'कक्ष, प्रकाश, रखरखाव'},
  {code:'dining_table',label:'भोजन मेज',focus:'आवागमन, बैठने का मुख'},
  {code:'wall_art',label:'दीवार का चित्र',focus:'चित्र का विषय, दीवार, कक्ष'},
  {code:'dustbin',label:'कूड़ादान',focus:'स्थान, ढक्कन, सफाई'},
] as const;
