/** Generate an explicitly fictional report fixture from the real matching engine. */
import { writeFileSync, mkdirSync } from 'node:fs';
import { calculateKundliMatchingFromProfiles } from '../src/engine/matchmakingEngine.ts';
import { buildMatchmakingPdfSnapshot } from '../src/engine/matchmakingPdfReport.ts';
import { OFFLINE_CITIES } from '../src/engine/citiesData.ts';

const matching=calculateKundliMatchingFromProfiles({
  name:'उदाहरण वर', birthDate:'1995-03-21', birthTime:'12:34', city:OFFLINE_CITIES[4],
  ayanamsha:'Lahiri', calculationSettings:{houseSystem:'WholeSign',nodeType:'Mean'}
},{
  name:'उदाहरण वधू', birthDate:'1997-07-18', birthTime:'09:26', city:OFFLINE_CITIES[3],
  ayanamsha:'Lahiri', calculationSettings:{houseSystem:'WholeSign',nodeType:'Mean'}
});
const report=buildMatchmakingPdfSnapshot(matching,'2026-11-07T10:30:00.000Z');
report.input.lines.unshift('नमूना: कल्पित जन्म-विवरण से परीक्षण; यह वास्तविक वैवाहिक परामर्श नहीं है।');
mkdirSync('output/pdf',{recursive:true});
writeFileSync('output/pdf/matching-sample-model.json',JSON.stringify(report.input,null,2),'utf8');
