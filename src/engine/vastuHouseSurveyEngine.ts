/**
 * JGB Phase344–345: offline house/flat Vastu survey and transparent review.
 * Important: a phone compass measures DEVICE orientation, NOT a room's location
 * relative to the home's centre. All saved placements are operator-entered.
 * Existing Vastu guidance is traditional, NOT an established physical effect.
 */
import { bearingFromPlan, bearingUncertainNearBoundary, isPlanPoint, isValidOutline, pointInsideOutline, type PlanPoint } from './vastuSurveyGeometry.ts';
import { validateMeasuredDoors353, validatePlotRoadSides353, validatePlotSlope353, type MandalaDivision, type MeasuredDoor353, type CardinalWall, type VastuPlotSlopeTo } from './vastuMandala353Engine.ts';
import { evaluateMirrorTraditional, parseMirrorDetails, type VastuMirrorDetails } from './vastuHouseholdObjectGuidance.ts';
import {
  FLOOR_PLAN_ROOM_DEFINITIONS,
  VASTU_DIRECTIONS_8,
  VASTU_ZONES_16,
  resolveDirection8ForAngle,
  resolveZone16ForAngle,
  normalizeCompassAngle,
  type FloorPlanRoomKey
} from './vastuCompassEngine.ts';

export type SurveyLocationType = FloorPlanRoomKey | 'main_entrance' | 'bedroom' | 'dining' | 'store' | 'balcony' | 'parking' | 'other' | 'roof_tank' | 'underground_tank' | 'septic_tank' | 'electric_panel' | 'study' | 'children_bedroom' | 'guest_bedroom' | 'utility' | 'washing' | 'garden' | 'courtyard' | 'lift' | 'locker' | 'office' | 'basement' | 'overhead_beam' | 'window' | 'drain' | 'bed_direction' | 'stove' | 'sink' | 'plot_slope' | 'tree' | 'mirror' | 'wall_clock' | 'wardrobe' | 'study_table' | 'shoe_rack' | 'television' | 'refrigerator' | 'aquarium' | 'indoor_plant' | 'dining_table' | 'wall_art' | 'dustbin';
export type SurveyReadingMethod = 'manual_8' | 'manual_16' | 'center_bearing' | 'plan_point';
export type SurveyNorthReference = 'true' | 'magnetic' | 'unspecified';
export type SurveyVerdict = 'favorable' | 'dosha' | 'neutral' | 'pending';

export interface VastuFloorPlan {
  floor: string;
  imageDataUrl?: string;
  /** Aspect ratio of plan/image width divided by height; required for unbiased bearing. */
  aspectRatio?: number;
  /** Actual site dimensions when measured. x-axis width, y-axis length, in metres. */
  widthM?: number;
  lengthM?: number;
  /** Bearing of displayed plan UP clockwise from True North, not image rotation. */
  northUpBearingDeg: number;
  northReference: SurveyNorthReference;
  center?: PlanPoint;
  outline?: PlanPoint[];
  verified: boolean;
  notes?: string;
  /** Phase353 additive fields; prior surveys work without them. */
  mandalaDivision?: MandalaDivision;
  measuredDoors?: MeasuredDoor353[];
  plotRoadSides?: CardinalWall[];
  plotSlopeTo?: VastuPlotSlopeTo;
}
export type VastuActionStatus = 'pending' | 'planned' | 'completed' | 'recheck';
export type ChecklistStatus = 'pending' | 'verified' | 'na';
export const VASTU_FIELD_CHECKLIST = [
  {key:'center',label:'ब्रह्मस्थान / भवन-केंद्र'},
  {key:'north',label:'True North की मापन-पुष्टि'},
  {key:'outline',label:'भवन सीमा / प्लॉट का नक्शा'},
  {key:'main_entrance',label:'मुख्य प्रवेश द्वार'},
  {key:'kitchen',label:'रसोई / अग्नि स्थान'},
  {key:'toilet',label:'शौचालय'},
  {key:'pooja_room',label:'पूजा / ध्यान'},
  {key:'master_bedroom',label:'मुख्य शयनकक्ष'},
  {key:'water_source',label:'भूमिगत पानी / जल स्रोत'},
  {key:'roof_tank',label:'ऊपरी पानी टंकी'},
  {key:'staircase',label:'सीढ़ी / लिफ्ट'},
  {key:'septic_tank',label:'सेप्टिक / निकास'},
  {key:'electric_panel',label:'विद्युत / मशीन कक्ष'},
  {key:'plot_slope',label:'भूखंड का ढलान / स्तर'},
  {key:'mirror',label:'दर्पण: दीवार, प्रतिबिंब और क्षति की जाँच'},
] as const;
export type ChecklistKey=typeof VASTU_FIELD_CHECKLIST[number]['key'];
export interface VastuSurveyPlacement {
  id: string;
  floor: string;
  label: string;
  type: SurveyLocationType;
  /** Bearing measured or chosen from house's confirmed centre; degrees clockwise from N. */
  angleDeg: number;
  method: SurveyReadingMethod;
  northReference: SurveyNorthReference;
  notes: string;
  photoDataUrl?: string;
  planPoint?: PlanPoint;
  uncertaintyDeg?: number;
  inspected?: boolean;
  actionStatus?: VastuActionStatus;
  followUpNote?: string;
  /** Separate wall mounting direction and reflected objects from the mirror's plan position. */
  mirrorDetails?: VastuMirrorDetails;
  savedAt: string;
}

/** Explicitly entered, source-attributed owner rules. Drafts must never affect findings. */
export interface VastuOwnerRule {
  id: string;
  label: string;
  type: SurveyLocationType;
  idealDir8Codes: string[];
  avoidDir8Codes: string[];
  sourceTitle: string;
  ownerApproved: boolean;
}
export interface VastuHouseSurvey {
  id: string;
  title: string;
  clientName: string;
  centerDescription: string;
  floorPlanDataUrl?: string; // legacy reference image, not georeferenced
  floorPlans?: VastuFloorPlan[];
  inspectionDate?: string;
  propertyType?: string;
  inspectorName?: string;
  nextReviewDate?: string;
  checklist?:Partial<Record<ChecklistKey,ChecklistStatus>>;
  ownerRules?:VastuOwnerRule[];
  centerConfirmed: boolean;
  northVerified: boolean;
  createdAt: string;
  updatedAt: string;
  placements: VastuSurveyPlacement[];
}

export interface VastuSurveyEvaluation {
  placementId: string;
  label: string;
  floor: string;
  dir8: string;
  dir8Hindi: string;
  zone16: string | null;
  bearingDeg: number;
  classicalVerdict: SurveyVerdict;
  zone16Verdict: SurveyVerdict;
  guidanceHindi: string;
  ruleHindi: string;
  sourceHindi: string;
  limitationHindi: string;
}

export interface VastuSurveyReport {
  surveyId: string;
  evaluations: VastuSurveyEvaluation[];
  doshaCount: number;
  favorableCount: number;
  pendingCount: number;
  warningsHindi: string[];
  isComplete: boolean;
}

export const SURVEY_LOCATION_OPTIONS: readonly { key: SurveyLocationType; label: string }[] = [
  { key: 'toilet', label: 'टॉयलेट / शौचालय' },
  { key: 'kitchen', label: 'रसोई / किचन' },
  { key: 'pooja_room', label: 'पूजा स्थान' },
  { key: 'master_bedroom', label: 'मुख्य शयनकक्ष' },
  { key: 'bedroom', label: 'शयनकक्ष' },
  { key: 'living_room', label: 'बैठक / ड्राइंग रूम' },
  { key: 'water_source', label: 'भूमिगत जल / बोरवेल' },
  { key: 'staircase', label: 'सीढ़ियाँ' },
  { key: 'main_entrance', label: 'मुख्य प्रवेश द्वार' },
  { key: 'dining', label: 'भोजन कक्ष' },
  { key: 'store', label: 'स्टोर / गोदाम' },
  { key: 'balcony', label: 'बालकनी' },
  { key: 'parking', label: 'पार्किंग' },
  { key: 'roof_tank', label: 'छत की पानी टंकी' },
  { key: 'underground_tank', label: 'भूमिगत जल टैंक' },
  { key: 'septic_tank', label: 'सेप्टिक टैंक' },
  { key: 'electric_panel', label: 'विद्युत पैनल' },
  { key: 'study', label: 'अध्ययन कक्ष' },
  { key: 'children_bedroom', label: 'बच्चों का शयनकक्ष' },
  { key: 'guest_bedroom', label: 'अतिथि शयनकक्ष' },
  { key: 'utility', label: 'उपयोगिता / सर्विस एरिया' },
  { key: 'washing', label: 'वाशिंग / लॉन्ड्री' },
  { key: 'garden', label: 'बगीचा' },
  { key: 'courtyard', label: 'आँगन / खुला केंद्र' },
  { key: 'lift', label: 'लिफ्ट' },
  { key: 'locker', label: 'तिजोरी / लॉकर' },
  { key: 'office', label: 'कार्यालय / व्यवसाय' },
  { key: 'basement', label: 'बेसमेंट' },
  { key: 'overhead_beam', label: 'बीम / खंभा' },
  { key: 'window', label: 'खिड़की' },
  { key: 'drain', label: 'निकासी / नाला' },
  { key: 'bed_direction', label: 'बिस्तर की दिशा' },
  { key: 'stove', label: 'चूल्हा / स्टोव' },
  { key: 'sink', label: 'किचन सिंक' },
  { key: 'plot_slope', label: 'भूखंड का ढलान' },
  { key: 'tree', label: 'वृक्ष / पौधा' },
  { key: 'mirror', label: 'दर्पण / शीशा (दीवार एवं प्रतिबिंब)' },
  { key: 'wall_clock', label: 'दीवार घड़ी' },
  { key: 'wardrobe', label: 'अलमारी' },
  { key: 'study_table', label: 'पढ़ाई की मेज' },
  { key: 'shoe_rack', label: 'जूता-रैक' },
  { key: 'television', label: 'टीवी' },
  { key: 'refrigerator', label: 'फ्रिज' },
  { key: 'aquarium', label: 'एक्वेरियम' },
  { key: 'indoor_plant', label: 'घर के पौधे' },
  { key: 'dining_table', label: 'भोजन की मेज' },
  { key: 'wall_art', label: 'दीवार पर चित्र' },
  { key: 'dustbin', label: 'कूड़ादान' },
  { key: 'other', label: 'अन्य स्थान' }
] as const;

export const SURVEY_DIRECTIONS_8 = VASTU_DIRECTIONS_8.map(dir => ({
  code: dir.code, angleDeg: dir.angle, labelHindi: `${dir.name} (${dir.code})`
}));
export const SURVEY_ZONES_16 = VASTU_ZONES_16.map(dir => ({
  code: dir.code, angleDeg: dir.angle, labelHindi: `${dir.nameHindi} (${dir.code})`
}));

const VALID_TYPES = new Set<string>(SURVEY_LOCATION_OPTIONS.map(v => v.key));
const VALID_DIR8=new Set<string>(['N','NE','E','SE','S','SW','W','NW']);
const VALID_METHODS = new Set<SurveyReadingMethod>(['manual_8', 'manual_16', 'center_bearing', 'plan_point']);
const VALID_NORTH = new Set<SurveyNorthReference>(['true', 'magnetic', 'unspecified']);
// Keep accepted owner-entered text byte-for-byte (including intentional spaces).
// Length checks happen before conversion. Never 'repair' an oversized record by slicing it.
const shortText = (v: unknown, _max = 160): string => typeof v === 'string' ? v : '';
const boundedText = (v: unknown, max: number, required = false): boolean =>
  v === undefined ? !required : typeof v === 'string' && v.length <= max && (!required || v.trim().length > 0);
const boundedFields = (v: Record<string, unknown>, limits: ReadonlyArray<readonly [string, number]>): boolean =>
  limits.every(([key, max]) => boundedText(v[key], max));
const validImage=(v:unknown):v is string=>typeof v==='string' && v.length<=350000 && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v);
const VALID_ACTIONS=new Set<VastuActionStatus>(['pending','planned','completed','recheck']);
export const surveyPlanAspect=(p:VastuFloorPlan):number=>p.widthM&&p.lengthM?p.widthM/p.lengthM:(p.aspectRatio??1);


export function getSurveyDirection(angle: number): { code: string; name: string; zone16: string } {
  if (!Number.isFinite(angle)) throw new Error('दिशा का कोण मान्य नहीं है।');
  const dir8 = resolveDirection8ForAngle(normalizeCompassAngle(angle));
  const zone16 = resolveZone16ForAngle(normalizeCompassAngle(angle));
  return { code: dir8.code, name: dir8.name, zone16: zone16.code };
}

/** Reject corrupt/imported/unsupported records instead of trusting localStorage. */
export function validateSurvey(raw: unknown): VastuHouseSurvey | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const v = raw as Record<string, unknown>;
  if (!boundedText(v.id, 80, true) || !boundedText(v.title, 120, true) ||
    !boundedFields(v, [
      ['clientName',120], ['centerDescription',300], ['inspectionDate',60], ['propertyType',80],
      ['inspectorName',120], ['nextReviewDate',60], ['createdAt',60], ['updatedAt',60]
    ]) || !Array.isArray(v.placements) || v.placements.length > 150) return null;
  const placements: VastuSurveyPlacement[] = [];
  const seen = new Set<string>();
  for (const rawPlacement of v.placements) {
    if (rawPlacement === null || typeof rawPlacement !== 'object' || Array.isArray(rawPlacement)) return null;
    const p = rawPlacement as Record<string, unknown>;
    if (!boundedText(p.id, 80, true) || seen.has(p.id as string) ||
      !boundedFields(p, [
        ['floor',60], ['label',120], ['notes',1000], ['followUpNote',500], ['savedAt',60]
      ]) || !VALID_TYPES.has(String(p.type)) ||
      !VALID_METHODS.has(p.method as SurveyReadingMethod) || !VALID_NORTH.has(p.northReference as SurveyNorthReference) ||
      typeof p.angleDeg !== 'number' || !Number.isFinite(p.angleDeg) || p.angleDeg < 0 || p.angleDeg >= 360) return null;
    seen.add(p.id as string);
    const photoDataUrl = validImage(p.photoDataUrl) ? p.photoDataUrl : undefined;
    if (p.method === 'plan_point' && !isPlanPoint(p.planPoint)) return null;
    if (p.mirrorDetails !== undefined && (p.type !== 'mirror' || !parseMirrorDetails(p.mirrorDetails))) return null;
    placements.push({
      id: p.id as string, floor: shortText(p.floor, 60) || 'भूतल',
      label: shortText(p.label, 120) || (SURVEY_LOCATION_OPTIONS.find(o => o.key === p.type)?.label ?? 'स्थान'),
      type: p.type as SurveyLocationType, angleDeg: p.angleDeg, method: p.method as SurveyReadingMethod,
      northReference: p.northReference as SurveyNorthReference, notes: shortText(p.notes, 1000),
      ...(photoDataUrl ? { photoDataUrl } : {}),
      ...(isPlanPoint(p.planPoint) ? { planPoint: { xPct:p.planPoint.xPct,yPct:p.planPoint.yPct }} : {}),
      ...(typeof p.uncertaintyDeg==='number' && Number.isFinite(p.uncertaintyDeg) && p.uncertaintyDeg>=0 && p.uncertaintyDeg<=45 ? {uncertaintyDeg:p.uncertaintyDeg} : {}),
      inspected:p.inspected!==false,
      actionStatus: VALID_ACTIONS.has(p.actionStatus as VastuActionStatus)?p.actionStatus as VastuActionStatus:'pending',
      followUpNote:shortText(p.followUpNote,500),
      ...(p.type === 'mirror' && p.mirrorDetails !== undefined ? {mirrorDetails:parseMirrorDetails(p.mirrorDetails)!} : {}),
      savedAt: shortText(p.savedAt, 60) || ''
    });
  }
  const checklist:Partial<Record<ChecklistKey,ChecklistStatus>>={};
  if(v.checklist&&typeof v.checklist==='object'&&!Array.isArray(v.checklist)){
    const raw=v.checklist as Record<string,unknown>;
    for(const {key} of VASTU_FIELD_CHECKLIST){
      if(raw[key]==='verified'||raw[key]==='na'||raw[key]==='pending') checklist[key]=raw[key] as ChecklistStatus;
    }
  }
  const ownerRules:VastuOwnerRule[]=[];
  if(v.ownerRules!==undefined){
    if(!Array.isArray(v.ownerRules)||v.ownerRules.length>50)return null;
    const ids=new Set<string>();
    for(const rawRule of v.ownerRules){
      if(!rawRule||typeof rawRule!=='object'||Array.isArray(rawRule))return null;
      const rule=rawRule as Record<string,unknown>;
      if(!boundedText(rule.id,80,true)||ids.has(rule.id as string)||
        !boundedText(rule.label,120,true)||!boundedText(rule.sourceTitle,240,true)||
        !VALID_TYPES.has(String(rule.type))||
        !Array.isArray(rule.idealDir8Codes)||!Array.isArray(rule.avoidDir8Codes)||
        rule.idealDir8Codes.length>8||rule.avoidDir8Codes.length>8||
        !rule.idealDir8Codes.every(v=>VALID_DIR8.has(v))||!rule.avoidDir8Codes.every(v=>VALID_DIR8.has(v))||
        rule.idealDir8Codes.some(v=>(rule.avoidDir8Codes as string[]).includes(v as string))||
        !shortText(rule.label,120)||!shortText(rule.sourceTitle,240)||
        (rule.ownerApproved!==true && rule.ownerApproved!==false))return null;
      ids.add(rule.id as string);
      ownerRules.push({id:rule.id as string,label:shortText(rule.label,120),
        type:rule.type as SurveyLocationType,idealDir8Codes:[...new Set(rule.idealDir8Codes as string[])],
        avoidDir8Codes:[...new Set(rule.avoidDir8Codes as string[])],
        sourceTitle:shortText(rule.sourceTitle,240),ownerApproved:rule.ownerApproved===true});
    }
  }
  const floorPlans:VastuFloorPlan[]=[];
  if(v.floorPlans!==undefined){
    if(!Array.isArray(v.floorPlans)||v.floorPlans.length>16)return null;
    const floors=new Set<string>();
    for(const item of v.floorPlans){
      if(!item||typeof item!=='object'||Array.isArray(item))return null;
      const f=item as Record<string,unknown>;
      const floor=shortText(f.floor,60);
      if(!boundedText(f.floor,60,true)||!boundedFields(f,[['notes',300]])||
        !floor||floors.has(floor)||typeof f.northUpBearingDeg!=='number'||!Number.isFinite(f.northUpBearingDeg)||
        f.northUpBearingDeg<0||f.northUpBearingDeg>=360||!VALID_NORTH.has(f.northReference as SurveyNorthReference)||
        (f.center!==undefined&&!isPlanPoint(f.center)) || (f.outline!==undefined&&!isValidOutline(f.outline)) ||
        (f.aspectRatio!==undefined&&(typeof f.aspectRatio!=='number'||!Number.isFinite(f.aspectRatio)||f.aspectRatio<=0||f.aspectRatio>20)) ||
        (f.widthM!==undefined&&(typeof f.widthM!=='number'||!Number.isFinite(f.widthM)||f.widthM<=0||f.widthM>10000)) ||
        (f.lengthM!==undefined&&(typeof f.lengthM!=='number'||!Number.isFinite(f.lengthM)||f.lengthM<=0||f.lengthM>10000)) ||
        (f.mandalaDivision!==undefined&&f.mandalaDivision!==8&&f.mandalaDivision!==9) ||
        validateMeasuredDoors353(f.measuredDoors)===null || validatePlotRoadSides353(f.plotRoadSides)===null ||
        validatePlotSlope353(f.plotSlopeTo)===null) return null;
      floors.add(floor);
      floorPlans.push({floor,northUpBearingDeg:f.northUpBearingDeg,northReference:f.northReference as SurveyNorthReference,
        verified:f.verified===true,notes:shortText(f.notes,300),
        ...(validImage(f.imageDataUrl)?{imageDataUrl:f.imageDataUrl}:{}),
        ...(isPlanPoint(f.center)?{center:{xPct:f.center.xPct,yPct:f.center.yPct}}:{}),
        ...(isValidOutline(f.outline)?{outline:f.outline.map(p=>({xPct:p.xPct,yPct:p.yPct}))}:{}),
        ...(typeof f.aspectRatio==='number'?{aspectRatio:f.aspectRatio}:{}),
        ...(typeof f.widthM==='number'?{widthM:f.widthM}:{}),
        ...(typeof f.lengthM==='number'?{lengthM:f.lengthM}:{}),
        ...(f.mandalaDivision===8||f.mandalaDivision===9?{mandalaDivision:f.mandalaDivision}:{}),
        ...(f.measuredDoors!==undefined?{measuredDoors:validateMeasuredDoors353(f.measuredDoors)!}:{}),
        ...(f.plotRoadSides!==undefined?{plotRoadSides:validatePlotRoadSides353(f.plotRoadSides)!}:{}),
        ...(f.plotSlopeTo!==undefined?{plotSlopeTo:validatePlotSlope353(f.plotSlopeTo)!}:{})});
    }
  }
  if(placements.some(p=>p.method==='plan_point'&&!floorPlans.some(f=>f.floor===p.floor)))return null;
  return {
    id: v.id as string, title: shortText(v.title, 120), clientName: shortText(v.clientName, 120),
    centerDescription: shortText(v.centerDescription, 300),floorPlans,checklist,ownerRules,
    inspectionDate:shortText(v.inspectionDate,60),propertyType:shortText(v.propertyType,80),
    inspectorName:shortText(v.inspectorName,120),nextReviewDate:shortText(v.nextReviewDate,60),
    ...(validImage(v.floorPlanDataUrl)
        ? { floorPlanDataUrl: v.floorPlanDataUrl } : {}),
    centerConfirmed: v.centerConfirmed === true, northVerified: v.northVerified === true,
    createdAt: shortText(v.createdAt, 60), updatedAt: shortText(v.updatedAt, 60), placements
  };
}

export function evaluateHouseSurvey(survey: VastuHouseSurvey): VastuSurveyReport {
  const warningsHindi = [
    'यह पारंपरिक वास्तु-अनुकूलता की समीक्षा है; वैज्ञानिक रूप से प्रमाणित स्वास्थ्य, धन या घटनाओं की भविष्यवाणी नहीं।',
    'मोबाइल का कंपास फोन का रुख मापता है, घर के भीतर कमरे की स्थिति स्वतः नहीं। माप घर के केंद्र से प्लान पर सत्यापित करें।',
    'JGB में दर्ज वास्तु संदर्भों का मूल-पाठ और स्वामी-प्रमाणन स्वतंत्र रूप से अभी लंबित है; इन्हें अंतिम दोषादेश न समझें।'
  ];
  if (!survey.centerConfirmed) warningsHindi.push('घर का केंद्र (ब्रह्मस्थान) पुष्ट नहीं; स्थान और दिशा संबंधी परिणाम अस्थायी हैं।');
  if (!survey.northVerified) warningsHindi.push('उत्तर दिशा की पुष्टि शेष है; कंपास में चुंबकीय व्यवधान की जाँच करें।');
  if (!survey.placements.length) warningsHindi.push('अभी कोई कमरा/स्थान दर्ज नहीं है।');
  const evaluations = survey.placements.map((placement): VastuSurveyEvaluation => {
    const floorPlan = placement.method==='plan_point' ? survey.floorPlans?.find(f=>f.floor===placement.floor):undefined;
    const mapBearing = floorPlan?.center && placement.planPoint
      ? bearingFromPlan(floorPlan.center,placement.planPoint,floorPlan.northUpBearingDeg,surveyPlanAspect(floorPlan)):null;
    const effectiveAngle = placement.method==='plan_point'&&mapBearing?mapBearing.bearingDeg:placement.angleDeg;
    const dir = getSurveyDirection(effectiveAngle);
    const def = FLOOR_PLAN_ROOM_DEFINITIONS.find(d => d.key === placement.type);
    const zone16 = placement.method === 'manual_8' ? null : dir.zone16;
    const nearBoundary = placement.method==='plan_point' && mapBearing !== null &&
      bearingUncertainNearBoundary(mapBearing.bearingDeg,16,placement.uncertaintyDeg??3);
    const invalidMap = placement.method==='plan_point' && (!floorPlan || !floorPlan.verified ||
      floorPlan.northReference!=='true' || !mapBearing || !placement.planPoint ||
      (floorPlan.outline!==undefined && !pointInsideOutline(placement.planPoint,floorPlan.outline)));
    const uncertain = !survey.centerConfirmed || !survey.northVerified || invalidMap ||
      (placement.method === 'center_bearing' && placement.northReference !== 'true');
    const limitationHindi = !survey.centerConfirmed || !survey.northVerified
      ? 'केंद्र/उत्तर की पुष्टि शेष; प्रारंभिक समीक्षा'
      : invalidMap ? 'नक्शा / सत्य उत्तर / भवन सीमा / केंद्र की जाँच शेष'
      : placement.method === 'center_bearing' && placement.northReference !== 'true'
        ? 'चुंबकीय/अनिश्चित उत्तर; True North से मिलान जरूरी'
        : placement.method==='plan_point' ? `नक्शे से कोण (संदर्भ आयाम सहित)${nearBoundary?' — 16-दिशा सीमा के पास; उपदिशा अनिश्चित':''}`
        : placement.method.startsWith('manual') ? 'नक्शे से चुनी दिशा; सेंसर का स्वतंत्र सत्यापन नहीं' : 'केंद्र से दर्ज कोण';
    if (placement.type==='mirror') {
      const mirror=evaluateMirrorTraditional(placement.mirrorDetails,survey.northVerified);
      const wall=placement.mirrorDetails?.wallDir8;
      const mapSuffix=uncertain?' | कमरे की केंद्र-आधारित स्थिति का स्वतंत्र सत्यापन शेष।':'';
      return {
        placementId:placement.id,label:placement.label,floor:placement.floor,bearingDeg:effectiveAngle,
        dir8:dir.code,dir8Hindi:dir.name,zone16:null,classicalVerdict:mirror.verdict,
        zone16Verdict:mirror.verdict==='pending'?'pending':'neutral',
        guidanceHindi:`${mirror.noteHindi} सुझाव: ${mirror.remedyHindi}${mapSuffix}`,
        ruleHindi:`वस्तु की घर-केंद्र से स्थिति: ${dir.code}; शीशे की स्थापना-दीवार: ${wall??'अज्ञात'}। ${mirror.ruleHindi}`,
        sourceHindi:mirror.sourceHindi,
        limitationHindi:`${limitationHindi}; दर्पण का निष्कर्ष दीवार तथा प्रतिबिंब के आधार पर है, केवल केंद्र-कोण पर नहीं।`
      };
    }
    if (!def) {
      const approved=(survey.ownerRules??[]).find(rule=>rule.type===placement.type&&rule.ownerApproved);
      const pendingVerdict:SurveyVerdict=uncertain||!approved?'pending':
        approved.avoidDir8Codes.includes(dir.code)?'dosha':
        approved.idealDir8Codes.includes(dir.code)?'favorable':'neutral';
      return {
        placementId: placement.id, label: placement.label, floor: placement.floor, bearingDeg:effectiveAngle,dir8: dir.code,
        dir8Hindi: dir.name, zone16:null, classicalVerdict:pendingVerdict,
        zone16Verdict:approved&&!uncertain?'neutral':'pending',
        guidanceHindi:!approved?'इस स्थान के लिए स्वीकृत विशिष्ट नियम उपलब्ध नहीं; विशेषज्ञ द्वारा समीक्षा आवश्यक।':
          uncertain?'दिशा/नक्शे की पुष्टि पर ही इस दर्ज नियम का परीक्षण करें।':
          pendingVerdict==='dosha'?'निरीक्षक द्वारा दर्ज और स्वीकृत नियम में प्रतिकूल दिशा; सुधार से पहले मूल-पाठ, नक्शा और व्यावहारिक स्थिति जाँचें।':
          pendingVerdict==='favorable'?'निरीक्षक द्वारा स्वीकृत नियम में अनुकूल दिशा।':'दर्ज नियम में कोई विशिष्ट निषेध/अनुकूलता नहीं।',
        ruleHindi:approved?`${approved.label}; अनुकूल ${approved.idealDir8Codes.join(',')||'निर्धारित नहीं'}; प्रतिकूल ${approved.avoidDir8Codes.join(',')||'निर्धारित नहीं'}`:'विशेष नियम उपलब्ध नहीं',
        sourceHindi:approved?`स्वामी द्वारा दर्ज नियम: ${approved.sourceTitle} (मूल-पाठ स्वतंत्र सत्यापन लंबित)`:'स्वामी-सत्यापन लंबित',limitationHindi
      };
    }
    const classicalVerdict: SurveyVerdict = uncertain ? 'pending'
      : def.avoidDir8Codes.includes(dir.code) ? 'dosha'
        : def.idealDir8Codes.includes(dir.code) ? 'favorable' : 'neutral';
    const zone16Verdict: SurveyVerdict = uncertain || zone16 === null || nearBoundary ? 'pending'
      : def.avoidZone16Codes.includes(zone16) ? 'dosha'
        : def.idealZone16Codes.includes(zone16) ? 'favorable' : 'neutral';
    const unfavorable = classicalVerdict === 'dosha' || zone16Verdict === 'dosha';
    const guidanceHindi = uncertain
      ? 'मूल दिशा-पुष्टि के बाद ही अंतिम पारंपरिक समीक्षा करें।'
      : unfavorable
        ? `${def.labelHindi}: परंपरागत सूची में यह दिशा प्रतिकूल बताई गई है। व्यावहारिक बदलाव से पहले नक्शा और नियम विशेषज्ञ से सत्यापित करें। सुझाव: ${def.remedyHindi}`
        : classicalVerdict === 'favorable' || zone16Verdict === 'favorable'
          ? 'मौजूदा पारंपरिक दिशा-सूची के अनुसार अनुकूल; किसी बदलाव की आवश्यकता स्वतः सिद्ध नहीं होती।'
          : 'इस दिशा के लिए स्पष्ट निषेध/अनुकूलता नहीं मिली; विशेषज्ञ समीक्षा करें।';
    return {
      placementId: placement.id, label: placement.label, floor: placement.floor, bearingDeg:effectiveAngle,dir8: dir.code,
      dir8Hindi: dir.name, zone16, classicalVerdict, zone16Verdict, guidanceHindi,
      ruleHindi: def.classicalRuleHindi + (zone16 ? ` | 16-ज़ोन: ${def.mahavastuRuleHindi}` : ''),
      sourceHindi: `${def.classicalSourceHindi}${zone16 ? `; ${def.mahavastuSourceHindi}` : ''} (प्रोजेक्ट में उद्धृत; मूल-पाठ स्वतंत्र रूप से प्रमाणित नहीं)`,
      limitationHindi
    };
  });
  return {
    surveyId: survey.id, evaluations,
    doshaCount: evaluations.filter(e => e.classicalVerdict === 'dosha' || e.zone16Verdict === 'dosha').length,
    favorableCount: evaluations.filter(e => e.classicalVerdict === 'favorable' && e.zone16Verdict !== 'dosha').length,
    pendingCount: evaluations.filter((e, i) => e.classicalVerdict === 'pending' ||
      (survey.placements[i].method !== 'manual_8' && e.zone16Verdict === 'pending')).length,
    warningsHindi,
    isComplete: survey.centerConfirmed && survey.northVerified && survey.placements.length > 0 &&
      evaluations.every((e, i) => e.classicalVerdict !== 'pending' &&
        (survey.placements[i].method === 'manual_8' || e.zone16Verdict !== 'pending'))
  };
}

export const SURVEY_STORAGE_VERSION = 1;
const SURVEY_STORAGE_MAX_CHARS = 6_000_000;

/** A missing key is an empty survey collection. A present but invalid key is NOT.
 * Never reinterpret corrupt or partially valid owner data as an empty/shorter list:
 * later writes could irreversibly overwrite the original data.
 */
export function readSurveyList(storage: Pick<Storage, 'getItem'>, key: string): VastuHouseSurvey[] {
  const text = storage.getItem(key); // Storage errors propagate; they are not empty collections.
  if (text === null || text === undefined) return [];
  if (typeof text !== 'string' || !text || text.length > SURVEY_STORAGE_MAX_CHARS) {
    throw new Error('वास्तु संग्रह अनुपलब्ध, खाली या निर्धारित आकार से अधिक है। मूल डेटा सुरक्षित रखें।');
  }
  let envelope: unknown;
  try { envelope = JSON.parse(text); }
  catch { throw new Error('वास्तु संग्रह का JSON खराब है। पुराना डेटा सुरक्षित रखें और बैकअप से रिकवर करें।'); }
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)) {
    throw new Error('वास्तु संग्रह का स्वरूप अमान्य है।');
  }
  const obj = envelope as Record<string, unknown>;
  if (obj.version !== SURVEY_STORAGE_VERSION || !Array.isArray(obj.surveys) || obj.surveys.length > 30) {
    throw new Error('वास्तु संग्रह का संस्करण या घरों की संख्या अमान्य है।');
  }
  const surveys: VastuHouseSurvey[] = [];
  const ids = new Set<string>();
  for (const raw of obj.surveys) {
    const survey = validateSurvey(raw);
    if (!survey || ids.has(survey.id)) {
      throw new Error('वास्तु संग्रह में अमान्य या एक जैसी ID वाले घर हैं।');
    }
    // validateSurvey intentionally sanitizes untrusted imports. A stored image
    // that would be silently stripped is instead treated as damaged owner data.
    // Otherwise the next innocent edit would permanently erase the raw image.
    const original = raw as Record<string, unknown>;
    const invalidOptionalImage = (original.floorPlanDataUrl !== undefined && !validImage(original.floorPlanDataUrl)) ||
      (Array.isArray(original.placements) && original.placements.some(item =>
        item && typeof item === 'object' && !Array.isArray(item) &&
        (item as Record<string, unknown>).photoDataUrl !== undefined &&
        !validImage((item as Record<string, unknown>).photoDataUrl))) ||
      (Array.isArray(original.floorPlans) && original.floorPlans.some(item =>
        item && typeof item === 'object' && !Array.isArray(item) &&
        (item as Record<string, unknown>).imageDataUrl !== undefined &&
        !validImage((item as Record<string, unknown>).imageDataUrl)));
    if (invalidOptionalImage) {
      throw new Error('वास्तु संग्रह में अमान्य फोटो/नक्शा मिला; बिना रिकवरी के मूल डेटा नहीं बदलेगा।');
    }
    ids.add(survey.id);
    surveys.push(survey);
  }
  return surveys;
}

/** Validate both the new list and any existing disk content before replacing it. */
export function writeSurveyList(storage: Pick<Storage, 'getItem'|'setItem'>, key: string, surveys: VastuHouseSurvey[]): void {
  if (!Array.isArray(surveys) || surveys.length > 30 || surveys.some(s => !validateSurvey(s))) {
    throw new Error('सर्वेक्षण डेटा असंगत या अधिक है।');
  }
  const ids = new Set(surveys.map(s => s.id));
  if (ids.size !== surveys.length) throw new Error('एक ही घर की ID बार-बार मिली।');
  // A corrupt current value must never be erased by an innocent save/delete/import.
  readSurveyList(storage, key);
  const serialized = JSON.stringify({version: SURVEY_STORAGE_VERSION, surveys});
  if (serialized.length > SURVEY_STORAGE_MAX_CHARS) throw new Error('वास्तु संग्रह अधिक बड़ा है; कुछ छोटा करें या अलग बैकअप लें।');
  // Do not create a collection that the stricter reader will subsequently
  // reject (e.g. an optional image silently stripped by validateSurvey).
  readSurveyList({getItem: () => serialized}, key);
  storage.setItem(key, serialized);
}
