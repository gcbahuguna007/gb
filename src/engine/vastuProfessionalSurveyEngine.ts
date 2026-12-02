/** Phases346–351: auditable field-survey planning and action registry.
 * Interpretive rules come from the existing JGB traditional register. They are NOT
 * independently owner-certified or traced to verified Sanskrit passages here.
 */
import { FLOOR_PLAN_ROOM_DEFINITIONS, resolvePada32ForAngle } from './vastuCompassEngine.ts';
import { evaluateHouseSurvey, getSurveyDirection, type VastuHouseSurvey, type VastuSurveyPlacement,
  VASTU_FIELD_CHECKLIST, type ChecklistKey, type ChecklistStatus, type VastuSurveyEvaluation } from './vastuHouseSurveyEngine.ts';
import { bearingFromPlan, bearingUncertainNearBoundary, pointInsideOutline, type PlanPoint } from './vastuSurveyGeometry.ts';

export interface SurveyAction {
  placementId:string; label:string; floor:string;
  priority:'उच्च'|'मध्यम'|'पुनःमापन'; state:'pending'|'planned'|'completed'|'recheck';
  observationHindi:string; recommendedHindi:string; ruleReferenceHindi:string;
}
export interface ProfessionalVastuReport {
  surveyId:string; inspectedRooms:number; floors:string[]; rulesApplied:number;
  pendingMeasurements:number; actions:SurveyAction[]; coveragePct:number;
  floorSummaries:{floor:string; total:number; unfavorable:number; pending:number}[];
  measurementNotesHindi:string[]; entrancePadas: {placementId:string; nameHindi:string; code:string; bearingDeg:number; verified:false}[];
  generatedAt:string;
  checklistItems:{key:ChecklistKey;label:string;status:ChecklistStatus}[];
}
const typeLabel = (p:VastuSurveyPlacement) => FLOOR_PLAN_ROOM_DEFINITIONS.find(d=>d.key===p.type)?.labelHindi || p.label;
const safeAdvice=(p:VastuSurveyPlacement):string => {
  // A non-destructive survey plan, never prescribe lead, wiring modifications or demolition.
  if(p.type==='mirror') return 'दर्पण का प्रतिबिंब, दीवार की दिशा और स्थिति देखकर हल्के/बिना तोड़फोड़ के बदलाव चुनें; टूटा दर्पण सुरक्षित तरीके से बदलें।';
  if(p.type==='toilet') return 'स्थान का दोबारा निरीक्षण करें; सफाई, जल-रिसाव एवं वेंटिलेशन जाँचें। स्थान-परिवर्तन पर केवल विस्तृत नक्शा तथा योग्य विशेषज्ञ की राय के बाद विचार करें।';
  if(p.type==='kitchen') return 'परंपरागत अग्नि-क्षेत्र की तुलना करें; रसोई के वास्तविक उपयोग और सुरक्षित वेंटिलेशन को प्राथमिकता दें। गैस/विद्युत व्यवस्था स्वयं न बदलें।';
  if(p.type==='pooja_room') return 'पूजा-स्थान के पुनर्विन्यास का व्यवहार्य विकल्प देखें; किसी संरचनात्मक बदलाव की आवश्यकता स्वतः नहीं होती।';
  if(p.type==='water_source') return 'जल स्रोत का प्रकार (भूमिगत/ऊपरी) और वास्तविक स्थिति की पुष्टि करें; जल-निकासी या टैंक में बदलाव योग्य अभियंता से जँचवाएँ।';
  if(p.type==='staircase') return 'सीढ़ियों का भार, स्थान और भवन-सुरक्षा की जाँच करें; संरचनात्मक बदलाव बिना इंजीनियर की सलाह न करें।';
  return `${typeLabel(p)} के उपयोग एवं परंपरागत दिशा-अनुकूलता का पुनः निरीक्षण करें; सरल फर्नीचर/उपयोग परिवर्तन पहले विचारें।`;
};
export function createProfessionalSurveyReport(survey:VastuHouseSurvey, now = new Date().toISOString()):ProfessionalVastuReport {
  const base=evaluateHouseSurvey(survey);
  const byId = new Map(base.evaluations.map(e=>[e.placementId,e] as const));
  const floors=Array.from(new Set([...survey.placements.map(p=>p.floor),...(survey.floorPlans||[]).map(f=>f.floor)]));
  let pendingMeasurements=0;
  const actions:SurveyAction[]=[];
  const notes:string[]=[];
  for(const p of survey.placements){
    const ev=byId.get(p.id);
    if(!ev)continue;
    const isPending=ev.classicalVerdict==='pending' || (p.method!=='manual_8' && ev.zone16Verdict==='pending');
    const risk=ev.classicalVerdict==='dosha'||ev.zone16Verdict==='dosha';
    if(isPending)pendingMeasurements++;
    if(!risk&&!isPending)continue;
    actions.push({placementId:p.id,label:p.label,floor:p.floor,priority:isPending?'पुनःमापन':risk?'उच्च':'मध्यम',
      state:p.actionStatus??'pending',
      observationHindi:`${p.label}: ${ev.dir8Hindi}; ${isPending?'दिशा/मूल इनपुट की पुनःजाँच आवश्यक':'मौजूदा पारंपरिक सूची में प्रतिकूल संकेत'}`,
      recommendedHindi:p.type==='mirror'?ev.guidanceHindi:(isPending?'केंद्र, उत्तर तथा कमरे के वास्तविक नक्शा-स्थान की पुष्टि करके पुनःविश्लेषण करें।':safeAdvice(p)),
      ruleReferenceHindi:ev.sourceHindi});
  }
  const entrancePadas = survey.placements.filter(p=>p.type==='main_entrance').map(p=>{
    const ev=byId.get(p.id); if(!ev || !survey.centerConfirmed || !survey.northVerified)return null;
    const hasVerifiedMap = p.method!=='plan_point'||((survey.floorPlans?.find(f=>f.floor===p.floor)?.verified)===true &&
      survey.floorPlans?.find(f=>f.floor===p.floor)?.northReference==='true');
    if(!hasVerifiedMap)return null;
    const pada=resolvePada32ForAngle(ev.bearingDeg);
    return {placementId:p.id,nameHindi:pada.devataHindi,code:pada.code,bearingDeg:ev.bearingDeg,verified:false as const};
  }).filter((v):v is NonNullable<typeof v>=>v!==null);
  // A 32-direction sample is not an actual threshold or pada measured along a wall.
  if(entrancePadas.length)notes.push('32-पद नाम दिशाकोण से केवल सांकेतिक है; वास्तविक द्वार-पद के लिए प्रवेश-दीवार की लंबाई व उस पर द्वार का स्थान मापना आवश्यक है।');
  for(const plan of survey.floorPlans??[]){
    if(!plan.widthM || !plan.lengthM)notes.push(`${plan.floor}: वास्तविक चौड़ाई/लंबाई नाप दर्ज नहीं; डिजिटल चित्र से बना कोण अनुमानित माना जाए।`);
    if(plan.outline?.length && !plan.center)notes.push(`${plan.floor}: सीमा दर्ज है, मगर केंद्रीय बिंदु की पुष्टि नहीं हुई।`);
    if(!plan.verified)notes.push(`${plan.floor}: नक्शा और True North का स्थल सत्यापन बाकी।`);
    if(plan.imageDataUrl && !plan.outline?.length)notes.push(`${plan.floor}: फोटो केवल संदर्भ है; भवन-सीमा चिह्नित करें।`);
  }
  if(!survey.centerConfirmed || !survey.northVerified)notes.push('पूरे भवन का केंद्र/उत्तर अप्रमाणित; किसी दिशा को निश्चित दोष न मानें।');
  const inspected=survey.placements.filter(p=>p.inspected!==false).length;
  const floorSummaries=floors.map(floor=>({floor,total:survey.placements.filter(p=>p.floor===floor).length,
    unfavorable:base.evaluations.filter(e=>e.floor===floor&&(e.classicalVerdict==='dosha'||e.zone16Verdict==='dosha')).length,
    pending:base.evaluations.filter(e=>e.floor===floor&&e.classicalVerdict==='pending').length}));
  const checklistItems=VASTU_FIELD_CHECKLIST.map(c=>{
    let status:ChecklistStatus=survey.checklist?.[c.key]??'pending';
    if(status!=='na'){
      if(c.key==='center'&&survey.centerConfirmed)status='verified';
      else if(c.key==='north'&&survey.northVerified)status='verified';
      else if(c.key==='outline'&&survey.floorPlans?.some(f=>f.verified&&f.outline))status='verified';
      else if(survey.placements.some(p=>p.type===c.key && p.inspected!==false))status='verified';
    }
    return {key:c.key,label:c.label,status};
  });
  const coveragePct=Math.round(100*checklistItems.filter(x=>x.status!=='pending').length/checklistItems.length);
  return {surveyId:survey.id,inspectedRooms:inspected,floors,checklistItems,rulesApplied:base.evaluations.filter(e=>e.classicalVerdict!=='pending').length,
    pendingMeasurements,actions:actions.sort((a,b)=>({उच्च:0,मध्यम:1,पुनःमापन:2})[a.priority]-({उच्च:0,मध्यम:1,पुनःमापन:2})[b.priority]),
    coveragePct,floorSummaries,measurementNotesHindi:notes,
    entrancePadas,generatedAt:now};
}
/** Explicit audit of point/plan geometry. Never silently infer a room from phone heading. */
export function reviewPlanPlacement(survey:VastuHouseSurvey,p:VastuSurveyPlacement):string[] {
  const warnings:string[]=[];
  if(p.method!=='plan_point')return warnings;
  const plan=survey.floorPlans?.find(f=>f.floor===p.floor);
  if(!plan || !p.planPoint || !plan.center){warnings.push('नक्शे पर स्थान अथवा केंद्र अनुपलब्ध');return warnings;}
  if(!plan.verified||plan.northReference!=='true')warnings.push('नक्शे का सत्य उत्तर/केंद्र स्थल पर सत्यापित नहीं');
  const bearing=bearingFromPlan(plan.center,p.planPoint,plan.northUpBearingDeg,plan.widthM&&plan.lengthM?plan.widthM/plan.lengthM:(plan.aspectRatio??1));
  if(!bearing){warnings.push('स्थान केंद्र पर है; दिशा गणितीय रूप से अनिश्चित');return warnings;}
  if(plan.outline && !pointInsideOutline(p.planPoint,plan.outline)) warnings.push('चिह्नित स्थान भवन की निर्धारित सीमा से बाहर है');
  if(bearingUncertainNearBoundary(bearing.bearingDeg,16,p.uncertaintyDeg??3))warnings.push('16-दिशा सीमा के पास: दोबारा मापें');
  return warnings;
}
