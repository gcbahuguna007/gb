import {writeFileSync} from 'node:fs';
import {inspectOwner327Natal} from '../../src/engine/owner327BhavaGrahaAffliction.mjs';
import {enrichOwner328Natal} from '../../src/engine/owner328MultiGrahaIntensity.mjs';
import {buildOwner332PdfEvidence,owner332PdfLines} from '../../src/engine/owner332SourceSpecificAffliction.mjs';
const ids=['sun','moon','mars','mercury','jupiter','venus','saturn','rahu','ketu'];
const signs=[0,1,2,3,9,5,6,7,8];
const natal=ids.map((id,i)=>({id,name:id,signIndex:signs[i],house:1,longitude:signs[i]*30+5,dignity:'Neutral',isCombust:false,isRetrograde:false}));
// Synthetic chart: testing document output ONLY. Never a client's data.
natal[1].signIndex=5;natal[1].longitude=155;
const a=enrichOwner328Natal(inspectOwner327Natal(natal,0));
const evidence=buildOwner332PdfEvidence(a);
writeFileSync(new URL('./pdf_evidence_fixture.json',import.meta.url),JSON.stringify(evidence,null,2));
writeFileSync(new URL('./pdf_lines.json',import.meta.url),JSON.stringify(owner332PdfLines(evidence),null,2));
