import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculateVedicPlanets} from '../engine/astronomy.ts';
import {calculateDivisionalChart} from '../engine/vargaEngine.ts';
import {calculateVimshottariDasha} from '../engine/dashaEngine.ts';
import {formatKundliAiShare,type KundliSharePayload} from '../utils/kundliShareUtils.ts';
import {formatFullKundliAiCopyPhase138} from '../utils/kundliFullAiCopyPhase138.ts';
import {OFFLINE_CITIES} from '../engine/citiesData.ts';
import {assembleAuthoritativePdfPayload} from '../engine/pdfGeneratorEngine.ts';

const date=new Date('1992-10-24T05:30:00Z');
const chart=calculateVedicPlanets(date,28.6139,77.209,'Lahiri',{houseSystem:'WholeSign'});
const d9=calculateDivisionalChart(chart.planets,chart.ascendant,9);
const dashas=calculateVimshottariDasha(chart.planets.find(p=>p.id==='moon')!.longitude,date,2);

test('Phase138 PDF-side AI Copy includes actual full source calculations and available varga placements',()=>{
  const report=assembleAuthoritativePdfPayload({
    personName:'परीक्षण जातक',birthDate:'1992-10-24',birthTime:'11:00',
    city:OFFLINE_CITIES[0],ayanamsha:'Lahiri',includeVargas:true,
    includeShadbala:true,includeAshtakavarga:true,includeJaimini:true,
    generatedAtIso:'2026-11-10T00:00:00.000Z'
  });
  const output=formatFullKundliAiCopyPhase138(report);
  assert.match(output,/परीक्षण जातक/);
  assert.match(output,/जन्मकुंडली - AI के लिए गणनात्मक विवरण/);
  assert.match(output,/## .*नवग्रह स्पष्ट/);
  assert.match(output,/## .*षड्बल एवं भावबल/);
  assert.match(output,/## सभी उपलब्ध वर्गों के प्रत्येक ग्रह की वास्तविक स्थिति/);
  assert.match(output,/"planetsD1"/);
  assert.match(output,/"housesD1"/);
  assert.match(output,/"divisionalCharts"/);
  assert.match(output,/"vimshottariDasha"/);
  assert.match(output,/"ashtakavarga"/);
  assert.ok(report.planets.every(p=>output.includes(p.hindiName)));
  assert.ok(report.vargaCharts?.every(v=>output.includes(`D${v.varga.division} - लग्न`)));
  assert.equal(output.includes('undefined'),false);
  assert.equal(output.includes('NaN'),false);
});

test('Kundli AI copy uses actual SAV and Vimshopaka only, never fictional fallback values',()=>{
  const payload:KundliSharePayload={
    personName:'परीक्षण',gender:'पुरुष',birthDateFormatted:'24-10-1992',
    birthTime:'11:00',birthPlace:'नई दिल्ली',latitude:28.6139,longitude:77.209,
    timezoneOffset:5.5,ayanamshaName:'Lahiri',ayanamshaValueFormatted:'23.5°',
    chartLabel:'मूल जन्मलग्न D1',ascendant:chart.ascendant,
    d9Ascendant:d9.ascendant,planets:chart.planets,d9Planets:d9.planets,
    houses:chart.houses,dashaList:dashas,parsedBirthDate:date
  };
  const result=formatKundliAiShare(payload,new Date('2026-01-01T00:00:00Z'));
  assert.match(result,/"completeVimshottariDasha"/);
  assert.match(result,/"housesD1"/);
  assert.match(result,/गणना उपलब्ध नहीं \(मानक: 337 बिंदु\)/);
  assert.match(result,/गणना उपलब्ध नहीं/);
  assert.doesNotMatch(result,/"sarvashtakavargaTotal": 337/);
  assert.doesNotMatch(result,/1990-01-01/);
  assert.throws(()=>formatKundliAiShare({...payload,latitude:Number.NaN}),/वास्तविक निर्देशांक/);
});

test('Phase286 keeps computed AI copy behind the approved Kundli menu only',()=>{
  const kundli=readFileSync('src/components/KundliManagerView.tsx','utf8');
  const studio=readFileSync('src/components/AdminPDFStudio.tsx','utf8');
  const menu=readFileSync('src/components/ScreenExportMenu.tsx','utf8');
  assert.doesNotMatch(kundli,/data-testid="kundli-share-ai-quick-copy"/);
  assert.doesNotMatch(kundli,/data-testid="kundli-near-pdf-ai-copy"/);
  assert.doesNotMatch(studio,/data-testid="pdf-complete-kundli-ai-copy"/);
  assert.match(kundli,/if \(detail\.action === 'ai-copy'\) void handleDirectAiCopy\(\)/);
  assert.match(menu,/data-approved-export-menu="true"/);
  assert.match(menu,/action: 'ai-copy'/);
});
