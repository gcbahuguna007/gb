import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { evaluateHouseSurvey, validateSurvey, readSurveyList, writeSurveyList, SURVEY_LOCATION_OPTIONS, VASTU_FIELD_CHECKLIST } from '../engine/vastuHouseSurveyEngine.ts';
import {evaluateMirrorTraditional, parseMirrorDetails, HOUSEHOLD_OBJECT_GUIDANCE} from '../engine/vastuHouseholdObjectGuidance.ts';
import {createProfessionalSurveyReport} from '../engine/vastuProfessionalSurveyEngine.ts';
const details=(v={})=>({wallDir8:'N',room:'bedroom',reflected:['none'],condition:'intact',...v});
const room=(v={})=>({id:'mirror1',floor:'भूतल',label:'ड्रेसिंग मिरर',type:'mirror',angleDeg:225,method:'manual_8',northReference:'unspecified',notes:'',savedAt:'2026-11-15',mirrorDetails:details(),...v});
const house=(v={})=>({id:'home1',title:'परीक्षण घर',clientName:'',centerDescription:'मध्य',centerConfirmed:true,northVerified:true,createdAt:'2026-11-15',updatedAt:'2026-11-15',placements:[room()],...v});
test('north/east wall is assessed separately from location in SW',()=>{
  const s=house();const e=evaluateHouseSurvey(s).evaluations[0];
  assert.equal(e.dir8,'SW');
  assert.equal(e.classicalVerdict,'favorable');
  assert.match(e.ruleHindi,/स्थापना-दीवार: N/);
  assert.match(e.ruleHindi,/स्थिति: SW/);
  assert.match(e.sourceHindi,/आधुनिक\/प्रचलित/);
});
test('all favorable wall directions and harmful wall directions have reasoned status',()=>{
  for(const wallDir8 of ['N','E','NE'])assert.equal(evaluateMirrorTraditional(details({wallDir8}),true).verdict,'favorable');
  for(const wallDir8 of ['S','SW','SE'])assert.equal(evaluateMirrorTraditional(details({wallDir8}),true).verdict,'dosha');
  assert.equal(evaluateMirrorTraditional(details({wallDir8:'NW'}),true).verdict,'neutral');
});
test('bed, main door and stove reflections require review, despite favorable wall',()=>{
  for(const reflection of ['bed','main_door','stove','toilet','clutter']){
    const result=evaluateMirrorTraditional(details({reflected:[reflection]}),true);
    assert.equal(result.verdict,'dosha');assert.match(result.remedyHindi,/प्रतिबिंब/);
  }
});
test('damaged mirror is flagged; no dangerous demolition remedy',()=>{
  const result=evaluateMirrorTraditional(details({condition:'damaged'}),true);
  assert.equal(result.verdict,'dosha');assert.match(result.remedyHindi,/बदलें/);
  assert.doesNotMatch(result.remedyHindi,/दीवार तोड़|गिरा/);
});
test('missing wall, north, reflection, room or condition stays pending without fabricated certainty',()=>{
  for(const d of [undefined,details({wallDir8:undefined}),details({reflected:['unknown']}),details({room:'unknown'}),details({condition:'unknown'})]){
    assert.equal(evaluateMirrorTraditional(d,true).verdict,'pending');
  }
  assert.equal(evaluateMirrorTraditional(details(),false).verdict,'pending');
  const h=house({northVerified:false});assert.equal(evaluateHouseSurvey(h).pendingCount,1);
});
test('strict mirror observation backup validation and migration of old records',()=>{
  const s=house();assert.deepEqual(validateSurvey(s).placements[0].mirrorDetails,details());
  const old=house({placements:[room({mirrorDetails:undefined})]});
  assert.ok(validateSurvey(old));assert.equal(evaluateHouseSurvey(old).pendingCount,1);
  const storage=new Map();const mock={getItem:k=>storage.get(k) ?? null,setItem:(k,v)=>storage.set(k,v)};
  writeSurveyList(mock,'home',[s]);assert.equal(readSurveyList(mock,'home')[0].placements[0].mirrorDetails.wallDir8,'N');
  assert.equal(validateSurvey(house({placements:[room({mirrorDetails:details({wallDir8:'Q'})})]})),null);
  assert.equal(validateSurvey(house({placements:[room({mirrorDetails:details({reflected:['none','bed']})})]})),null);
  assert.equal(validateSurvey(house({placements:[room({mirrorDetails:details({reflected:['unknown','bed']})})]})),null);
  assert.equal(validateSurvey(house({placements:[room({mirrorDetails:details({reflected:['__proto__']})})]})),null);
  assert.equal(parseMirrorDetails({}),null);
});
test('professional checklist and remedies include mirror without altering other rules',()=>{
  const s=house({placements:[room({mirrorDetails:details({reflected:['bed']})})]});
  const p=createProfessionalSurveyReport(s);
  assert.equal(p.checklistItems.find(c=>c.key==='mirror').status,'verified');
  assert.ok(p.actions.some(x=>x.recommendedHindi.includes('प्रतिबिंब')));
  assert.ok(SURVEY_LOCATION_OPTIONS.some(x=>x.key==='mirror'));
  assert.ok(SURVEY_LOCATION_OPTIONS.some(x=>x.key==='wall_clock'));
  assert.ok(HOUSEHOLD_OBJECT_GUIDANCE.length>=10);
  assert.ok(VASTU_FIELD_CHECKLIST.length>=15);
});
test('other furnishings do not acquire unsourced automatic dosha',()=>{
  const s=house({placements:[room({type:'wall_clock',mirrorDetails:undefined})]});
  assert.equal(evaluateHouseSurvey(s).evaluations[0].classicalVerdict,'pending');
});
test('UI has editable wall, reflection, condition, and printed observation',()=>{
  const ui=readFileSync(new URL('../components/VastuHouseSurveyView.tsx',import.meta.url),'utf8');
  for(const t of ['setMirrorWall','setMirrorReflections','setMirrorRoom','setMirrorCondition','mirrorDetails','दर्पण की दीवार','शीशा किस दीवार पर है?']) assert.ok(ui.includes(t),t);
});
