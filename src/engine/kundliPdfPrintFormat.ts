/** Presentation-only standard for complete Kundli PDF output.
 * The engine's source data, math and stored ISO dates remain unchanged.
 */
const HINDI_MONTHS = [
  'जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
  'जुलाई', 'अगस्त', 'सितम्बर', 'अक्टूबर', 'नवम्बर', 'दिसम्बर'
] as const;

const MONTH_NAMES:Record<string,number> = {
  jan:1,january:1,feb:2,february:2,mar:3,march:3,apr:4,april:4,
  may:5,jun:6,june:6,jul:7,july:7,aug:8,august:8,
  sep:9,sept:9,september:9,oct:10,october:10,
  nov:11,november:11,dec:12,december:12
};

const formatDate=(day:string,month:string,year:string)=>
  `${Number(day)} ${HINDI_MONTHS[Number(month)-1]} ${year}`;

/** Always display 0-9 (not ०-९) and dates as `19 सितम्बर 1999`.
 * Handles known unambiguous YYYY-MM-DD, DD-MM-YYYY and D Mon YYYY sources.
 * Ambiguous short dates are deliberately left alone to avoid changing meaning.
 */
export function formatKundliPrintText(input:string):string {
  const latin=input.replace(/[०-९]/g,digit=>String(digit.charCodeAt(0)-0x0966));
  return latin
    .replace(/\b((?:18|19|20|21)\d{2})[-/.](0?[1-9]|1[0-2])[-/.](0?[1-9]|[12]\d|3[01])\b(?!T\d)/g,
      (_,year:string,month:string,day:string)=>formatDate(day,month,year))
    .replace(/\b(0?[1-9]|[12]\d|3[01])[-/.](0?[1-9]|1[0-2])[-/.]((?:18|19|20|21)\d{2})\b/g,
      (_,day:string,month:string,year:string)=>formatDate(day,month,year))
    .replace(/\b(0?[1-9]|[12]\d|3[01])\s+(January|Jan|February|Feb|March|Mar|April|Apr|May|June|Jun|July|Jul|August|Aug|September|Sept|Sep|October|Oct|November|Nov|December|Dec)\.?[,]?[ \t]+((?:18|19|20|21)\d{2})\b/gi,
      (_,day:string,monthName:string,year:string)=>formatDate(day,String(MONTH_NAMES[monthName.toLowerCase()]),year))
    .replace(/\b(0?[1-9]|[12]\d|3[01])\s+(जनवरी|फ़रवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितम्बर|सितंबर|अक्टूबर|नवम्बर|नवंबर|दिसम्बर|दिसंबर),\s*((?:18|19|20|21)\d{2})\b/g,
      (_,day:string,monthName:string,year:string)=>`${Number(day)} ${monthName} ${year}`);
}
