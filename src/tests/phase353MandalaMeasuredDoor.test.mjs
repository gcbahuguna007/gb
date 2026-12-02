import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  evaluateMandala353, locateMandalaCell353, classifyMeasuredDoor353,
  validateMeasuredDoors353, validatePlotRoadSides353, validatePlotSlope353
} from '../engine/vastuMandala353Engine.ts';
import { validateSurvey, evaluateHouseSurvey } from '../engine/vastuHouseSurveyEngine.ts';

const square=[{xPct:0,yPct:0},{xPct:100,yPct:0},{xPct:100,yPct:100},{xPct:0,yPct:100}];
const triangle=[{xPct:0,yPct:0},{xPct:100,yPct:0},{xPct:0,yPct:100}];
const plan={northUpBearingDeg:0,northReference:'true',verified:true,widthM:10,lengthM:10,outline:square,center:{xPct:50,yPct:50}};
const baseSurvey={id:'test-home',title:'test',clientName:'',centerDescription:'center',centerConfirmed:true,northVerified:true,createdAt:'2026-01-01',updatedAt:'2026-01-01',placements:[]};
const door={id:'door1',label:'main',wall:'N',wallLengthM:8,centerOffsetM:1.5,openingWidthM:0.8};

test('9x9 produces 81 distinct true-N-aligned cells and one central candidate',()=>{
 const g=evaluateMandala353(plan,9);assert.equal(g?.cells.length,81);assert.equal(g?.centerCount,1);
 assert.equal(g.cells.filter(c=>c.isBrahmasthanCandidate).length,1);
 assert.equal(g.areaM2,100);assert.equal(g.plotOccupancyPct,100);assert.equal(g.verified,true);
 assert.equal(locateMandalaCell353(g,{xPct:50,yPct:50})?.isBrahmasthanCandidate,true);
});
test('8x8 produces 64 cells and four central candidates',()=>{
 const g=evaluateMandala353(plan,8);assert.equal(g?.cells.length,64);assert.equal(g?.centerCount,4);
 assert.equal(g.cells.filter(c=>c.isBrahmasthanCandidate).length,4);
});
test('True north rotation changes grid quadrilateral but preserves polygon geometry and coverage',()=>{
 const rotated=evaluateMandala353({...plan,northUpBearingDeg:45},9);
 assert.equal(rotated?.cells.length,81);assert.equal(rotated?.areaM2,100);
 assert.ok(rotated.cells[0].corners[0].xPct!==0);
 assert.ok(rotated.cells.some(c=>c.coveragePct<100));
});
test('irregular polygon reports area ratio without calling it a vastu defect',()=>{
 const g=evaluateMandala353({...plan,outline:triangle},9);
 assert.ok(g);assert.equal(g.areaM2,50);assert.equal(g.plotOccupancyPct,50);
 assert.equal(g.cutoutPct,50);assert.ok(g.cells.some(c=>c.coveragePct===0));
 assert.ok(g.notesHindi.every(s=>!s.includes('निश्चित दोष')));
});
test('unmeasured plan is explicitly unverified',()=>{
 const g=evaluateMandala353({northUpBearingDeg:0,northReference:'magnetic',verified:true},9);
 assert.equal(g?.verified,false);assert.equal(g?.areaM2,null);assert.equal(g?.cells.length,81);
});
test('invalid plans and unsupported divisions cannot be evaluated',()=>{
 assert.equal(evaluateMandala353({...plan,northUpBearingDeg:Infinity}),null);
 assert.equal(evaluateMandala353({...plan,aspectRatio:-1,widthM:undefined,lengthM:undefined}),null);
 assert.equal(evaluateMandala353(plan,7),null);
});
test('single wall section is calculated from measured distance, not compass heading',()=>{
 const result=classifyMeasuredDoor353(door);
 assert.equal(result.valid,true);assert.deepEqual(result.codes,['N-02']);assert.equal(result.centerPada,2);
 assert.equal(result.traditionalVerdict,'SOURCE_APPROVAL_REQUIRED');
});
test('door opening straddling a measured boundary reports both sections',()=>{
 const r=classifyMeasuredDoor353({...door,centerOffsetM:2,openingWidthM:0.6});
 assert.equal(r.valid,true);assert.deepEqual(r.codes,['N-02','N-03']);assert.equal(r.widthCrossesPada,true);
});
test('north west edge first pada and all four wall labels',()=>{
 for(const wall of ['N','E','S','W']) {
  const r=classifyMeasuredDoor353({...door,wall,centerOffsetM:0.25,openingWidthM:0.5});
  assert.deepEqual(r.codes,[`${wall}-01`]);
 }
});
test('door outside wall is invalid, not silently clamped',()=>{
 assert.equal(classifyMeasuredDoor353({...door,centerOffsetM:0.1,openingWidthM:0.8}).valid,false);
 assert.equal(classifyMeasuredDoor353({...door,centerOffsetM:7.8,openingWidthM:0.8}).valid,false);
});
test('null, duplicate ids, negative width and oversized arrays are rejected',()=>{
 assert.equal(validateMeasuredDoors353(undefined)?.length,0);
 assert.equal(validateMeasuredDoors353([door,door]),null);
 assert.equal(validateMeasuredDoors353([{...door,openingWidthM:-1}]),null);
 assert.equal(validateMeasuredDoors353(Array(33).fill(door)),null);
});
test('road sides, slope and repeated roads validate safely',()=>{
 assert.deepEqual(validatePlotRoadSides353(['N','N','E']),['N','E']);
 assert.equal(validatePlotRoadSides353(['X']),null);
 assert.equal(validatePlotSlope353('SW'),'SW');
 assert.equal(validatePlotSlope353('X'),null);
});
test('Phase352 survey JSON remains readable and unaffected by Phase353',()=>{
 const before=validateSurvey({...baseSurvey,floorPlans:[{...plan,floor:'भूतल'}]});
 assert.ok(before);assert.equal(before.floorPlans[0].mandalaDivision,undefined);
 const oldReport=evaluateHouseSurvey(before);
 assert.equal(oldReport.evaluations.length,0);
});
test('Phase353 optional data survives validation roundtrip without changing previous schema',()=>{
 const payload={...baseSurvey,floorPlans:[{...plan,floor:'भूतल',mandalaDivision:8,
   measuredDoors:[door],plotRoadSides:['N','E'],plotSlopeTo:'SW'}]};
 const validated=validateSurvey(payload);
 assert.ok(validated);
 const actual=validated.floorPlans[0];
 assert.equal(actual.mandalaDivision,8);
 assert.deepEqual(actual.measuredDoors,[door]);
 assert.deepEqual(actual.plotRoadSides,['N','E']);
 assert.equal(actual.plotSlopeTo,'SW');
 assert.deepEqual(validateSurvey(JSON.parse(JSON.stringify(validated)))?.floorPlans,[actual]);
});
test('maliciously corrupted new backup fields reject the record',()=>{
 const raw={...baseSurvey,floorPlans:[{...plan,floor:'भूतल',measuredDoors:[{...door,openingWidthM:-1}]}]};
 assert.equal(validateSurvey(raw),null);
 assert.equal(validateSurvey({...baseSurvey,floorPlans:[{...plan,floor:'भूतल',mandalaDivision:32}]}),null);
 assert.equal(validateSurvey({...baseSurvey,floorPlans:[{...plan,floor:'भूतल',plotSlopeTo:'not-a-direction'}]}),null);
});
test('Phase353 UI and PDF include mandala, measured door and review status',()=>{
 const source=readFileSync(new URL('../components/VastuHouseSurveyView.tsx',import.meta.url),'utf8');
 for(const token of ['phase353-vastu-mandala','phase353-measured-door-pada','classifyMeasuredDoor353',
   'evaluateMandala353','Phase 353 — 64/81 मापित वास्तु-मंडल'])assert.ok(source.includes(token),token);
 assert.ok(!source.includes('देवता शुभ फल निश्चित है'));
});
