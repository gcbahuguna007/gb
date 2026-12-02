/** User-supplied pages 215–216 and unnumbered chakra image. No score mutation. */
export const BHAKOOT_CHAKRAS = {
  navpancham: { mitra: [[1,5],[2,6],[3,7],[5,9],[7,11],[8,12],[9,1],[10,2]], shatru: [[12,4],[11,3],[6,10],[4,8]] },
  shadashtak: { mitra: [[1,8],[2,7],[3,10],[4,9],[5,12],[6,11]], shatru: [[1,6],[3,8],[5,10],[7,12],[9,2],[11,4]] },
  dwirdwadash: { mitra: [[12,1],[2,3],[4,5],[6,7],[8,9],[10,11]], shatru: [[1,2],[3,4],[5,6],[7,8],[9,10],[11,12]] }
} as const;
const SIGNS = ['मेष','वृष','मिथुन','कर्क','सिंह','कन्या','तुला','वृश्चिक','धनु','मकर','कुम्भ','मीन'];
const LORDS = ['मंगल','शुक्र','बुध','चन्द्र','सूर्य','बुध','शुक्र','मंगल','गुरु','शनि','शनि','गुरु'];
export function rashiDistance(from: number, to: number): number {
  if (![from,to].every(n => Number.isInteger(n) && n >= 1 && n <= 12)) throw new RangeError('राशि 1–12 होनी चाहिए');
  return (to - from + 12) % 12 + 1;
}
function hasPair(pairs: readonly (readonly number[])[], a: number, b: number) {
  return pairs.some(([x,y]) => (x === a && y === b) || (x === b && y === a));
}
export function evaluateBhakootOther(boy: number, girl: number) {
  const forward = rashiDistance(boy,girl), reverse = rashiDistance(girl,boy);
  const key = [5,9].includes(forward) ? 'navpancham' : [6,8].includes(forward) ? 'shadashtak' : [2,12].includes(forward) ? 'dwirdwadash' : null;
  const relation = key === 'navpancham' ? 'नवपंचम' : key === 'shadashtak' ? 'षडाष्टक' : key === 'dwirdwadash' ? 'द्विद्वादश' : forward === 1 ? 'समान राशि' : forward === 7 ? 'समसप्तक' : [3,11].includes(forward) ? 'त्रिएकादश' : 'चतुर्थ–दशम';
  const group = key ? hasPair(BHAKOOT_CHAKRAS[key].mitra,boy,girl) ? 'मित्र' : 'शत्रु' : 'लागू नहीं';
  const rules: { text: string; source: string }[] = [];
  const add = (text: string, source: string) => rules.push({text,source});
  const pending: string[] = [];
  let mixed = false;
  if (key) add(`${group} ${relation} चक्र में यह राशि-जोड़ी दी गई है।`, 'चक्र चित्र · पृष्ठांक दिखाई नहीं देता');
  if (key === 'navpancham') {
    if (forward === 5) add('वर से कन्या पाँचवीं और कन्या से वर नौवीं: पाठ में यह नवपंचम शुभ कहा गया है।', 'नवपंचम परिहार (i)');
    if (group === 'शत्रु') add('यह जोड़ी चार विशेष त्याज्य नवपंचम जोड़ियों में है।', 'नवपंचम परिहार (ii)');
    mixed = forward === 5 && group === 'शत्रु';
    pending.push('चन्द्रराशि-अधिपतियों अथवा राशि-नवांशपतियों की परस्पर मैत्री का परिहार: जाँच शेष।');
  }
  if (key === 'shadashtak') {
    add(group === 'मित्र' ? 'पाठ में मित्र षडाष्टक शुभ कहा गया है।' : 'पाठ में शत्रु षडाष्टक विशेषतः त्याज्य कहा गया है।', 'पृष्ठ 215 · षडाष्टक परिहार (i)');
    if (LORDS[boy-1] === LORDS[girl-1]) add(`दोनों के राशि-स्वामी ${LORDS[boy-1]} हैं: समान स्वामी का परिहार उपलब्ध।`, 'षडाष्टक परिहार (ii)');
    else add('समान राशि-स्वामी की परिहार-शर्त नहीं मिली।', 'षडाष्टक परिहार (ii)');
    pending.push('तारा-शुद्धि, राशीश-मैत्री और राशिवश्यैक्य के अतिरिक्त परिहार: जाँच शेष।');
  }
  if (key === 'dwirdwadash') {
    add(forward === 2 ? 'वर से कन्या दूसरी: पाठ में धनहानिकारक कहा गया है।' : 'वर से कन्या बारहवीं: पाठ में धनवती एवं पतिप्रिया कहा गया है।', 'पृष्ठ 216 · द्विद्वादश परिहार (i)');
    if (group === 'शत्रु') add('यह जोड़ी पाठ की शत्रु-द्विद्वादश / अनिष्टकर सूची में है।', 'पृष्ठ 216 · द्विद्वादश परिहार (ii)');
    if (hasPair([[5,6]],boy,girl)) add('सिंह–कन्या को मतान्तर में ग्राह्य कहा गया है।', 'पृष्ठ 216 · मुहूर्तमार्तण्ड का उल्लिखित मत');
    mixed = (forward === 12 && group === 'शत्रु') || (forward === 2 && group === 'मित्र') || hasPair([[5,6]],boy,girl);
  }
  if (!key) {
    add('पाठ में इस राशि-संबंध को सामान्यतः शुभ बताया गया है।', 'पृष्ठ 216 · शुभ राशि-संबंध');
    if (forward === 7 && hasPair([[4,10],[5,11]],boy,girl)) add('इस समसप्तक जोड़ी को सामान्य शुभता के विशेष अपवाद में रखा गया है।', 'पृष्ठ 216 · ज्योतिर्निबन्ध का उल्लिखित कथन');
  }
  return {boySign: SIGNS[boy-1],girlSign: SIGNS[girl-1],forward,reverse,relation,group,rules,pending,mixed};
}
