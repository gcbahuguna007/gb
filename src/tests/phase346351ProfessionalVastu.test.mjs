import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bearingFromPlan,boundaryDistanceDeg,isValidOutline,polygonAreaCentroid,
  pointInsideOutline,shortestAngularSeparation } from '../engine/vastuSurveyGeometry.ts';
import { evaluateHouseSurvey,readSurveyList,writeSurveyList,validateSurvey,VASTU_FIELD_CHECKLIST,SURVEY_LOCATION_OPTIONS } from '../engine/vastuHouseSurveyEngine.ts';
import { createProfessionalSurveyReport,reviewPlanPlacement } from '../engine/vastuProfessionalSurveyEngine.ts';
const point=(x,y)=>({xPct:x,yPct:y});
const box=[point(0,0),point(100,0),point(100,100),point(0,100)];
const plan=(more={})=>({floor:'भूतल',northUpBearingDeg:0,northReference:'true',verified:true,center:point(50,50),
  outline:box,aspectRatio:1,...more});
const room=(more={})=>({id:'room1',floor:'भूतल',label:'टॉयलेट',type:'toilet',angleDeg:0,
  method:'plan_point',northReference:'true',planPoint:point(50,10),notes:'',savedAt:'2026-11-15',...more});
const house=(more={})=>({id:'h1',title:'नमूना',clientName:'ग्राहक',centerDescription:'केंद्र',centerConfirmed:true,northVerified:true,
  createdAt:'2026-11-15',updatedAt:'2026-11-15',placements:[room()],floorPlans:[plan()],...more});
test('four cardinal plan bearings correctly normalized and point at centre is undefined',()=>{
  for(const [p,angle] of [[point(50,10),0],[point(90,50),90],[point(50,90),180],[point(10,50),270]])
    assert.equal(bearingFromPlan(point(50,50),p,0).bearingDeg,angle);
  assert.equal(bearingFromPlan(point(50,50),point(50,50),0),null);
});
test('plan rotation uses bearing of top from true north; wrap at 360',()=>{
  assert.equal(bearingFromPlan(point(50,50),point(50,10),90).bearingDeg,90);
  assert.equal(bearingFromPlan(point(50,50),point(90,50),270).bearingDeg,0);
});
test('aspect-ratio and measured site dimensions are respected, no distorted angle',()=>{
  assert.equal(Math.round(bearingFromPlan(point(50,50),point(60,40),0,2).bearingDeg),63);
  assert.equal(Math.round(bearingFromPlan(point(50,50),point(60,40),0,1).bearingDeg),45);
});
test('area-weighted centroid computes correct noncentral and reversed polygon',()=>{
  const rect=[point(10,20),point(70,20),point(70,80),point(10,80)];
  for(const polygon of [rect,rect.toReversed()]){
    const c=polygonAreaCentroid(polygon);assert.deepEqual(c.center,point(40,50));assert.equal(c.areaPctSquared,3600);
  }
});
test('self-intersecting, degenerate and invalid polygons rejected',()=>{
  assert.equal(isValidOutline(box),true);
  assert.equal(isValidOutline([point(0,0),point(100,100),point(0,100),point(100,0)]),false);
  assert.equal(isValidOutline([point(1,1),point(1,1),point(2,2)]),false);
  assert.equal(isValidOutline([point(-1,1),point(1,2),point(4,5)]),false);
  assert.equal(pointInsideOutline(point(10,10),box),true);
  assert.equal(pointInsideOutline(point(150,10),box),false);
});
test('8, 16 and 32 sector boundaries flagged for measurement uncertainty',()=>{
  assert.equal(boundaryDistanceDeg(22.5,8),0);
  assert.equal(boundaryDistanceDeg(11.25,16),0);
  assert.equal(boundaryDistanceDeg(5.625,32),0);
  assert.equal(boundaryDistanceDeg(0,8),22.5);
});
test('re-calculates stored plan-point angle after plan rotation, not a stale cached heading',()=>{
  const s=house({floorPlans:[plan({northUpBearingDeg:90})]});
  const r=evaluateHouseSurvey(s);
  assert.equal(r.evaluations[0].bearingDeg,90);
  assert.equal(r.evaluations[0].dir8,'E');
});
test('north unverified, missing centre, magnetic north and point outside footprint are pending',()=>{
  for(const diff of [{verified:false},{northReference:'magnetic'},{center:undefined}]){
    const s=house({floorPlans:[plan(diff)]});
    assert.equal(evaluateHouseSurvey(s).pendingCount,1);
  }
  const s=house({placements:[room({planPoint:point(99,99)})],floorPlans:[plan({outline:[point(0,0),point(60,0),point(60,60),point(0,60)]})]});
  assert.equal(evaluateHouseSurvey(s).pendingCount,1);
  assert.match(reviewPlanPlacement(s,s.placements[0]).join(' '),/बाहर/);
});
test('near 16-sector boundary blocks definitive fine-zone verdict, leaves 8 zone transparent',()=>{
  const s=house({placements:[room({planPoint:point(60,10),uncertaintyDeg:15})]});
  const evaln=evaluateHouseSurvey(s).evaluations[0];
  assert.equal(evaln.zone16Verdict,'pending');assert.notEqual(evaln.classicalVerdict,'pending');
});
test('professional actions and checklist grouped by floor without inventing unsupported rules',()=>{
  const s=house({placements:[room({actionStatus:'planned'}),room({id:'r2',floor:'पहली मंजिल',type:'kitchen',label:'रसोई',method:'manual_8',angleDeg:135,planPoint:undefined}),
    room({id:'r3',floor:'भूतल',type:'main_entrance',method:'manual_8',angleDeg:90,label:'मुख्य द्वार',planPoint:undefined})]});
  const r=createProfessionalSurveyReport(s,'2026-11-15');
  assert.equal(r.floors.length,2);
  assert.equal(r.actions.find(x=>x.placementId==='room1').state,'planned');
  assert.equal(r.entrancePadas.length,1);
  assert.equal(r.entrancePadas[0].verified,false);
  assert.ok(r.checklistItems.some(x=>x.key==='main_entrance'&&x.status==='verified'));
  assert.equal(evaluateHouseSurvey(s).evaluations.find(e=>e.placementId==='r3').classicalVerdict,'pending');
  assert.ok(r.actions.every(x=>!x.recommendedHindi.toLowerCase().includes('lead')));
});
test('checklist not-applicable entries count as reviewed, not invented observations',()=>{
  const s=house({checklist:{roof_tank:'na'}});
  const r=createProfessionalSurveyReport(s);
  assert.equal(r.checklistItems.find(x=>x.key==='roof_tank').status,'na');
  assert.ok(r.coveragePct>0 && r.coveragePct<100);
});
test('v1 and v2 backup data round trip and preserve plan points without unsafe injection',()=>{
  const s=house({floorPlans:[plan({widthM:20,lengthM:10})],
    checklist:{roof_tank:'na'}, inspectorName:'निरीक्षक',placements:[room({actionStatus:'planned',followUpNote:'पुनःमापन'})]});
  const cleaned=validateSurvey(s);
  assert.equal(cleaned.floorPlans[0].widthM,20);
  assert.equal(cleaned.placements[0].actionStatus,'planned');
  assert.equal(cleaned.checklist.roof_tank,'na');
  const store=new Map();const fake={getItem:k=>store.get(k) ?? null,setItem:(k,v)=>store.set(k,v)};
  writeSurveyList(fake,'key',[s]);
  assert.equal(readSurveyList(fake,'key')[0].placements[0].planPoint.yPct,10);
  assert.equal(validateSurvey({...s,floorPlans:[plan({northUpBearingDeg:360})]}),null);
  assert.equal(validateSurvey({...s,placements:[room({planPoint:{xPct:NaN,yPct:20}})]}),null);
});
test('large expanded location registry and original compass UI retained',()=>{
  assert.ok(SURVEY_LOCATION_OPTIONS.length>=30);
  assert.ok(VASTU_FIELD_CHECKLIST.length>=12);
  const oldCompass=readFileSync(new URL('../components/DishaYantraView.tsx',import.meta.url),'utf8');
  const ui=readFileSync(new URL('../components/VastuHouseSurveyView.tsx',import.meta.url),'utf8');
  assert.match(oldCompass,/VastuHouseSurveyView/);
  assert.match(ui,/SurveyFloorPlan/);
  assert.match(ui,/polygonAreaCentroid/);
  assert.match(ui,/निरीक्षण चेकलिस्ट/);
  assert.match(ui,/printHtmlPreviewWithAndroidSystem/);
  assert.match(ui,/JSON बैकअप/);
});
test('owner-marked rules apply only when source and approval exist, draft has no influence',()=>{
  const entrance=room({id:'entrance1',type:'main_entrance',label:'मुख्य द्वार',method:'manual_8',planPoint:undefined,angleDeg:90});
  const r={id:'newrule',label:'मूल ग्रंथ के अनुसार',type:'main_entrance',sourceTitle:'निरीक्षक द्वारा जाँचा गया स्रोत',
    idealDir8Codes:['E'],avoidDir8Codes:['W'],ownerApproved:false};
  const s=house({placements:[entrance],ownerRules:[r]});
  assert.equal(evaluateHouseSurvey(s).evaluations[0].classicalVerdict,'pending');
  r.ownerApproved=true;
  const e=evaluateHouseSurvey(s).evaluations[0];
  assert.equal(e.classicalVerdict,'favorable');assert.match(e.sourceHindi,/निरीक्षक द्वारा जाँचा/);
  assert.equal(validateSurvey({...s,ownerRules:[{...r,idealDir8Codes:['E'],avoidDir8Codes:['E']}]}),null);
  assert.equal(validateSurvey({...s,ownerRules:[{...r,sourceTitle:''}]}),null);
});
