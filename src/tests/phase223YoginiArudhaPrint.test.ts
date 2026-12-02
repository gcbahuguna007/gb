import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { assembleAuthoritativePdfPayload, buildReportContentBlocks, buildVectorChartModel } from '../engine/pdfGeneratorEngine.ts';
import { calculateYoginiDasha } from '../engine/dashaEngine.ts';
import { buildVedicUnicodePdfInput } from '../engine/vedicUnicodePdfEngine.ts';
import { localTimeToUtc } from '../engine/timezoneEngine.ts';
import { OFFLINE_CITIES } from '../engine/citiesData.ts';

const city=OFFLINE_CITIES[0];
const birthDate='1999-09-19',birthTime='14:25';
const report=assembleAuthoritativePdfPayload({
 personName:'योगिनी आरूढ़ परीक्षण',birthDate,birthTime,city,
 ayanamsha:'Lahiri',includeJaimini:true,
 generatedAtIso:'2026-11-11T06:30:00.000Z'
});

describe('Phase 223 — Yogini Dasha and Arudha Lagna PDF layout',()=>{
 it('reuses the source Yogini engine for three full cycle labels with real period boundaries',()=>{
  const moon=report.planets.find(planet=>planet.id==='moon');
  assert.ok(moon);
  const expected=calculateYoginiDasha(
   moon.longitude,localTimeToUtc(birthDate,birthTime,city),3,3,
   {timezoneId:city.timezoneId,utcOffset:city.timezone}
  );
  assert.equal(report.yoginiDasha?.length,24);
  assert.deepEqual(report.yoginiDasha?.map(period=>[period.lord,period.startDate.getTime(),period.endDate.getTime()]),
   expected.map(period=>[period.lord,period.startDate.getTime(),period.endDate.getTime()]));
  assert.ok(report.yoginiDasha?.every(period=>period.subPeriods?.length&&period.subPeriods.length<=8));
  assert.ok(report.yoginiDasha?.flatMap(period=>period.subPeriods||[]).some(period=>period.subPeriods?.length));
 });

 it('prints all 24 Yogini Mahadashas and current Pratyantardasha with ASCII digits',()=>{
  const model=buildVedicUnicodePdfInput(report);
  const rows=model.referenceYoginiDasha;
  assert.equal(rows?.length,24);
  assert.deepEqual(rows?.map(period=>period.lord),report.yoginiDasha?.map(period=>period.hindiLord));
  assert.ok(rows?.every(period=>period.subPeriods?.length));
  const active=rows?.flatMap(period=>period.subPeriods||[]).find(period=>period.isCurrent);
  assert.ok(active?.subPeriods?.length);
  assert.doesNotMatch(JSON.stringify(rows),/[०-९]/u);
  assert.ok(rows?.every(period=>/\d{1,2}\s+[^\s]+\s+\d{4}/u.test(period.start)));
  const yoginiBlock=buildReportContentBlocks(report).find(block=>/योगिनी महादशा/.test(block.headingHindi));
  assert.equal(yoginiBlock?.tableRows?.length,24,'Other PDF exporters must receive the Yogini rows too');
 });

 it('shows AL next to Indu Lagna, using the verified Jaimini sign and original natal planets',()=>{
  const section=buildReportContentBlocks(report).find(block=>block.section==='jaimini');
  const al=report.jaimini?.arudhaLagna;
  assert.ok(al&&section);
  assert.equal(section.charts?.length,2);
  const [indu,arudha]=section.charts||[];
  assert.match(indu.title,/इन्दु लग्न/u);
  assert.match(arudha.title,/आरूढ़ लग्न/u);
  assert.equal(arudha.ascendantSignIndex,al.signIndex);
  assert.deepEqual(arudha.housePlanets,
   buildVectorChartModel('प्रमाण',1,report.planets,al.signIndex).housePlanets);
  const printable=Object.values(buildVedicUnicodePdfInput(report).charts||{});
  assert.ok(printable.some(chart=>chart.title.includes('इन्दु लग्न')));
  assert.ok(printable.some(chart=>chart.title.includes('आरूढ़ लग्न')));
 });

 it('does not create an Arudha chart if the optional Jaimini calculation is disabled',()=>{
  const without=assembleAuthoritativePdfPayload({personName:'परीक्षण',birthDate,birthTime,city,
   ayanamsha:'Lahiri',includeJaimini:false,generatedAtIso:'2026-11-11T06:30:00.000Z'});
  assert.equal(without.jaimini,undefined);
  assert.ok(!buildReportContentBlocks(without).some(block=>block.section==='jaimini'));
  assert.equal(without.yoginiDasha?.length,24,'Yogini remains independent of Jaimini');
 });
});
