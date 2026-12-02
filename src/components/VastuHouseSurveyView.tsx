import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Plus, Save, Trash2, FileDown, Printer, RotateCcw, Compass, Camera, ShieldAlert, MapPinned, Crosshair, DraftingCompass, ListChecks, Layers, ClipboardList } from 'lucide-react';
import { getActiveUser } from '../engine/authSystem.ts';
import { isNativeAndroid, printHtmlPreviewWithAndroidSystem } from '../engine/capacitorBridge.ts';
import {
  SURVEY_DIRECTIONS_8, SURVEY_ZONES_16, SURVEY_LOCATION_OPTIONS, VASTU_FIELD_CHECKLIST,
  evaluateHouseSurvey, getSurveyDirection, readSurveyList, validateSurvey, writeSurveyList, surveyPlanAspect,
  type VastuHouseSurvey, type VastuSurveyPlacement, type SurveyLocationType,
  type SurveyReadingMethod, type SurveyNorthReference, type SurveyVerdict, type VastuFloorPlan, type VastuActionStatus, type ChecklistKey, type ChecklistStatus
} from '../engine/vastuHouseSurveyEngine.ts';
import { bearingFromPlan, polygonAreaCentroid, isValidOutline, type PlanPoint } from '../engine/vastuSurveyGeometry.ts';
import { createProfessionalSurveyReport, reviewPlanPlacement } from '../engine/vastuProfessionalSurveyEngine.ts';
import { evaluateMandala353, locateMandalaCell353, classifyMeasuredDoor353, WALL_FROM_CORNER_HI,
  type CardinalWall, type VastuPlotSlopeTo } from '../engine/vastuMandala353Engine.ts';
import { MIRROR_WALL_CODES, MIRROR_REFLECTION_OPTIONS, MIRROR_ROOM_OPTIONS, HOUSEHOLD_OBJECT_GUIDANCE, defaultMirrorDetails, type VastuMirrorDetails, type MirrorReflectionCode, type MirrorRoomCode, type MirrorConditionCode, type MirrorWallCode } from '../engine/vastuHouseholdObjectGuidance.ts';

interface Props {
  onClose: () => void;
  /** The phone's live TRUE/MAGNETIC heading is offered for explicit centre-point sighting only. */
  headingDeg: number | null;
  headingNorthReference: 'true' | 'magnetic';
}
const localDateTime = () => new Date().toISOString();
const uniqueId = () => typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
  ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
const formatVerdict = (v: SurveyVerdict) => v === 'dosha' ? 'पारंपरिक प्रतिकूल' : v === 'favorable' ? 'पारंपरिक अनुकूल' : v === 'neutral' ? 'सामान्य' : 'समीक्षा लंबित';
const colorVerdict = (v: SurveyVerdict) => v === 'dosha' ? 'text-amber-700' : v === 'favorable' ? 'text-emerald-700' : 'text-slate-600';
const normalizeAngleInput = (value: string) => {
  const angle = Number(value);
  return value.trim() !== '' && Number.isFinite(angle) && angle >= 0 && angle < 360 ? angle : null;
};

/** Interactive, aspect-corrected plan overlay. Geometry is relative; no scale is implied. */
const SurveyFloorPlan: React.FC<{
  plan:VastuFloorPlan|null; placements:VastuSurveyPlacement[]; draft:PlanPoint[];
  mode:'room'|'center'|'outline'; selectedPoint?:PlanPoint; onPick:(p:PlanPoint)=>void;
}> = ({plan,placements,draft,mode,selectedPoint,onPick}) => {
  const aspect=plan?.aspectRatio??1;
  const mandala=plan?evaluateMandala353(plan,plan.mandalaDivision??9):null;
  return <div className="max-w-[530px] mx-auto">
    <svg role="img" aria-label={`नक्शा संपादन: ${mode==='room'?'स्थान चुनें':mode==='center'?'केंद्र चुनें':'भवन की सीमा चुनें'}`}
      viewBox="0 0 100 100" style={{aspectRatio:String(aspect)}} className="w-full border-2 border-teal-600 rounded-lg bg-slate-50 cursor-crosshair touch-manipulation"
      onClick={e=>{const r=e.currentTarget.getBoundingClientRect();if(r.width&&r.height)onPick({xPct:Math.min(100,Math.max(0,100*(e.clientX-r.left)/r.width)),yPct:Math.min(100,Math.max(0,100*(e.clientY-r.top)/r.height))});}}>
      {plan?.imageDataUrl&&<image href={plan.imageDataUrl} x="0" y="0" width="100" height="100" preserveAspectRatio="none" opacity="0.82"/>}
      {mandala?.cells.map(cell=><polygon key={cell.code}
        points={cell.corners.map(c=>`${c.xPct},${c.yPct}`).join(' ')}
        fill={cell.isBrahmasthanCandidate?'#f59e0b':'#0d9488'}
        fillOpacity={cell.isBrahmasthanCandidate?'.19':'.025'}
        stroke="#0d9488" strokeOpacity=".6" strokeWidth=".22">
        <title>{`${cell.code} • सीमा के भीतर लगभग ${cell.coveragePct}% • ${cell.isBrahmasthanCandidate?'केंद्र संभावित':'सामान्य ग्रिड'}`}</title>
      </polygon>)}
      {plan?.outline&&<polygon points={plan.outline.map(p=>`${p.xPct},${p.yPct}`).join(' ')} fill="#0f766e" fillOpacity=".07" stroke="#0f766e" strokeWidth=".6"/>}
      {draft.length>0&&<polyline points={draft.map(p=>`${p.xPct},${p.yPct}`).join(' ')} fill="none" stroke="#c2410c" strokeWidth=".7" strokeDasharray="2 1"/>}
      {plan?.center&&<g><circle cx={plan.center.xPct} cy={plan.center.yPct} r="2.5" fill="#065f46"/><path d={`M ${plan.center.xPct-4} ${plan.center.yPct}h8 M ${plan.center.xPct} ${plan.center.yPct-4}v8`} stroke="white" strokeWidth=".55"/></g>}
      {placements.filter(p=>p.planPoint).map((p,i)=><g key={p.id}><circle cx={p.planPoint!.xPct} cy={p.planPoint!.yPct} r="2.5" fill="#f59e0b" stroke="#7c2d12" strokeWidth=".35"/><text x={p.planPoint!.xPct} y={p.planPoint!.yPct+1.1} fill="#111827" textAnchor="middle" fontSize="3.1" fontWeight="bold">{i+1}</text><title>{p.label}</title></g>)}
      {selectedPoint&&<g><circle cx={selectedPoint.xPct} cy={selectedPoint.yPct} r="3" fill="#2563eb" fillOpacity=".8"/><text x={selectedPoint.xPct} y={selectedPoint.yPct-5} fontSize="3.2" textAnchor="middle" fill="#1d4ed8">नया स्थान</text></g>}
      <rect x="0" y="0" width="100" height="100" fill="none" stroke="#94a3b8" strokeWidth=".25"/>
    </svg>
    <p className="text-[11px] text-slate-600 mt-1">{mandala?.division??9}×{mandala?.division??9} True North संरेखित मापन-ग्रिड; पीला मध्य क्षेत्र केवल संभावित ब्रह्मस्थान संकेत है। पद-देवता एवं शास्त्रीय फलादेश बिना स्रोत-प्रमाण के नहीं दिए जाते।</p>
  </div>;
};
/** Small offline plan visualization; not a measured architectural floorplan. */
const SurveyDirectionalMap: React.FC<{ placements: VastuSurveyPlacement[] }> = ({ placements }) => (
  <svg role="img" aria-label="दर्ज स्थानों का दिशा-वार रेखाचित्र; वास्तुकला का सटीक नक्शा नहीं" viewBox="0 0 320 320" className="w-full max-w-[320px] mx-auto">
    <circle cx="160" cy="160" r="128" fill="#f0fdfa" stroke="#0f766e" strokeWidth="2" />
    {[0, 45, 90, 135, 180, 225, 270, 315].map(angle => {
      const rad = (angle * Math.PI) / 180;
      return <line key={angle} x1={160} y1={160} x2={160 + 128 * Math.sin(rad)} y2={160 - 128 * Math.cos(rad)} stroke="#99c9be" strokeWidth="1" />;
    })}
    {SURVEY_DIRECTIONS_8.map(dir => {
      const rad = dir.angleDeg * Math.PI / 180;
      return <text key={dir.code} x={160 + 142 * Math.sin(rad)} y={165 - 142 * Math.cos(rad)} fill="#115e59" fontSize="12" textAnchor="middle" fontWeight="700">{dir.code}</text>;
    })}
    <circle cx="160" cy="160" r="8" fill="#0f766e" />
    <text x="160" y="178" textAnchor="middle" fill="#115e59" fontSize="9">केंद्र</text>
    {placements.map((p, index) => {
      const rad = p.angleDeg * Math.PI / 180;
      const radius = 76 + (index % 4) * 10;
      const x = 160 + radius * Math.sin(rad);
      const y = 160 - radius * Math.cos(rad);
      return <g key={p.id}>
        <circle cx={x} cy={y} r="10" fill="#f59e0b" stroke="#fff" strokeWidth="1.5" />
        <text x={x} y={y + 3.5} textAnchor="middle" fill="#1c1917" fontSize="10" fontWeight="700">{index + 1}</text>
        <title>{`${index + 1}. ${p.label} — ${getSurveyDirection(p.angleDeg).name}`}</title>
      </g>;
    })}
  </svg>
);

async function makeSmallSurveyPhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/') || file.size > 5_000_000) throw new Error('5 MB से छोटी JPG/PNG फोटो चुनें।');
  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new Error('फोटो नहीं पढ़ी जा सकी।')); img.src = src; });
    const scale = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.floor(img.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('फोटो प्रोसेसिंग उपलब्ध नहीं है।');
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    const encoded = canvas.toDataURL('image/jpeg', 0.58);
    if (encoded.length > 300000) throw new Error('फोटो बड़ी है। दूसरी छोटी फोटो चुनें।');
    return encoded;
  } finally { URL.revokeObjectURL(src); }
}

export const VastuHouseSurveyView: React.FC<Props> = ({ onClose, headingDeg, headingNorthReference }) => {
  const userScope = getActiveUser()?.id ?? 'guest-local';
  const storageKey = `jgb_vastu_survey_v1_${userScope}`;
  const [initialStorageRead] = useState(() => {
    try { return {surveys: readSurveyList(window.localStorage, storageKey), error: ''}; }
    catch (e) { return {surveys: [] as VastuHouseSurvey[], error: e instanceof Error ? e.message : 'स्टोरेज पढ़ा नहीं जा सका'}; }
  });
  const [surveys, setSurveys] = useState<VastuHouseSurvey[]>(initialStorageRead.surveys);
  const [storageError, setStorageError] = useState(initialStorageRead.error);
  const [selectedId, setSelectedId] = useState<string>(() => surveys[0]?.id ?? '');
  const [status, setStatus] = useState(initialStorageRead.error
    ? `संग्रह पढ़ने में त्रुटि: ${initialStorageRead.error}। कोई बदलाव नहीं किया गया।`
    : 'रिकॉर्ड इसी डिवाइस पर सुरक्षित रहता है।');
  const [houseTitle, setHouseTitle] = useState('');
  const [houseClient, setHouseClient] = useState('');
  const [floor, setFloor] = useState('भूतल');
  const [activeFloor, setActiveFloor] = useState('भूतल');
  const [planMode, setPlanMode] = useState<'room'|'center'|'outline'>('room');
  const [outlineDraft, setOutlineDraft] = useState<PlanPoint[]>([]);
  const [doorLabel353,setDoorLabel353]=useState('मुख्य प्रवेश');
  const [doorWall353,setDoorWall353]=useState<CardinalWall>('N');
  const [doorWallLength353,setDoorWallLength353]=useState('');
  const [doorOffset353,setDoorOffset353]=useState('');
  const [doorOpening353,setDoorOpening353]=useState('');
  const [doorObservation353,setDoorObservation353]=useState('');
  const [planPoint, setPlanPoint] = useState<PlanPoint|undefined>();
  const [inspected,setInspected] = useState(true);
  const [actionStatus,setActionStatus] = useState<VastuActionStatus>('pending');
  const [followUpNote,setFollowUpNote] = useState('');
  const [inspector,setInspector] = useState('');
  const [ruleType,setRuleType] = useState<SurveyLocationType>('main_entrance');
  const [ruleLabel,setRuleLabel] = useState('');
  const [ruleSource,setRuleSource] = useState('');
  const [ruleIdeal,setRuleIdeal] = useState<string[]>([]);
  const [ruleAvoid,setRuleAvoid] = useState<string[]>([]);
  const [ruleApproved,setRuleApproved] = useState(false);
  const [type, setType] = useState<SurveyLocationType>('toilet');
  const [mirrorWall,setMirrorWall]=useState<MirrorWallCode | ''>('');
  const [mirrorRoom,setMirrorRoom]=useState<MirrorRoomCode>('unknown');
  const [mirrorReflections,setMirrorReflections]=useState<MirrorReflectionCode[]>(['unknown']);
  const [mirrorCondition,setMirrorCondition]=useState<MirrorConditionCode>('unknown');
  const [label, setLabel] = useState('');
  const [method, setMethod] = useState<SurveyReadingMethod>('manual_8');
  const [angleText, setAngleText] = useState('0');
  const [northReference, setNorthReference] = useState<SurveyNorthReference>('unspecified');
  const [aimConfirmed, setAimConfirmed] = useState(false);
  const [notes, setNotes] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>();
  const [editId, setEditId] = useState<string | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [importInputKey, setImportInputKey] = useState(0);
  const selected = useMemo(() => surveys.find(s => s.id === selectedId) ?? surveys[0] ?? null, [surveys, selectedId]);
  const report = useMemo(() => selected ? evaluateHouseSurvey(selected) : null, [selected]);
  const professional = useMemo(() => selected ? createProfessionalSurveyReport(selected) : null,[selected]);
  const diagramPlacements = useMemo(() => selected ? selected.placements.map(p=>({ ...p,
    angleDeg:report?.evaluations.find(e=>e.placementId===p.id)?.bearingDeg??p.angleDeg })) : [],[selected,report]);
  const currentPlan = useMemo(() => selected?.floorPlans?.find(f=>f.floor===activeFloor)??null,[selected,activeFloor]);
  const currentMandala353=useMemo(()=>currentPlan?evaluateMandala353(currentPlan,currentPlan.mandalaDivision??9):null,[currentPlan]);
  const knownFloors=useMemo(()=>Array.from(new Set(['भूतल',...(selected?.floorPlans??[]).map(f=>f.floor),...(selected?.placements??[]).map(p=>p.floor),floor])).filter(Boolean),[selected,floor]);

  // Keep user data isolated if the logged-in account changes while this component is mounted.
  useEffect(() => {
    try {
      const next = readSurveyList(window.localStorage, storageKey);
      setSurveys(next);
      setStorageError('');
      setSelectedId(next[0]?.id ?? '');setActiveFloor('भूतल');setPlanPoint(undefined);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'स्टोरेज पढ़ा नहीं जा सका';
      setStorageError(message);
      setSurveys([]);
      setSelectedId('');
      setStatus(`वास्तु संग्रह में समस्या: ${message}। मूल डेटा नहीं बदला गया। पहले सुरक्षित बैकअप से रिकवर करें।`);
    }
  }, [storageKey]);

  const commit = (next: VastuHouseSurvey[], okMessage: string): boolean => {
    try {
      if (storageError) throw new Error(`संग्रह पढ़ना अवरुद्ध है: ${storageError}`);
      const diskSurveys = readSurveyList(window.localStorage, storageKey);
      if (JSON.stringify(diskSurveys) !== JSON.stringify(surveys)) {
        throw new Error('स्टोरेज दूसरे टैब/डिवाइस पर बदला है। पहले स्क्रीन दोबारा खोलकर रिकॉर्ड जाँचें।');
      }
      writeSurveyList(window.localStorage, storageKey, next);
      setSurveys(next);
      setStatus(okMessage);
      return true;
    } catch (error) {
      setStatus(`सुरक्षित नहीं हो सका: ${error instanceof Error ? error.message : 'स्टोरेज उपलब्ध नहीं'}। मूल डेटा सुरक्षित रखा गया है।`);
      return false;
    }
  };

  const createHouse = () => {
    if (!houseTitle.trim()) return setStatus('घर/फ्लैट का नाम लिखें।');
    if (surveys.length >= 30) return setStatus('अधिकतम 30 घर सुरक्षित कर सकते हैं। पुराने रिकॉर्ड का बैकअप लें।');
    const now = localDateTime();
    const house: VastuHouseSurvey = {
      id: uniqueId(), title: houseTitle.trim(), clientName: houseClient.trim(),
      centerDescription: '', centerConfirmed: false, northVerified: false, createdAt: now, updatedAt: now, placements: [],
      floorPlans:[],inspectionDate:now.slice(0,10),inspectorName:inspector.trim()
    };
    if (commit([house, ...surveys], 'नया घर बना। पहले केंद्र और उत्तर की पुष्टि करें।')) {
      setSelectedId(house.id); setHouseTitle(''); setHouseClient(''); setShowReport(false);
    }
  };

  const patchHouse = (fields: Partial<Pick<VastuHouseSurvey, 'centerDescription' | 'centerConfirmed' | 'northVerified' | 'floorPlanDataUrl' | 'inspectionDate' | 'propertyType' | 'inspectorName' | 'nextReviewDate'>>) => {
    if (!selected) return;
    commit(surveys.map(s => s.id === selected.id ? { ...s, ...fields, updatedAt: localDateTime() } : s), 'घर की माप-जाँच स्थिति सुरक्षित।');
  };

  const updateCurrentPlan = (fields:Partial<VastuFloorPlan>, message='मंजिल का नक्शा सुरक्षित।') => {
    if(!selected) return;
    const current=selected.floorPlans??[];
    const base:VastuFloorPlan=current.find(f=>f.floor===activeFloor)??{
      floor:activeFloor,northUpBearingDeg:0,northReference:'unspecified',verified:false,notes:''};
    const updated:VastuFloorPlan={...base,...fields,floor:activeFloor};
    const plans=[...current.filter(f=>f.floor!==activeFloor),updated];
    commit(surveys.map(s=>s.id===selected.id?{...s,floorPlans:plans,updatedAt:localDateTime()}:s),message);
  };
  const saveMeasuredDoor353=()=>{
    if(!selected||!currentPlan)return setStatus('पहले मंजिल का नक्शा बनाएं।');
    const wallLengthM=Number(doorWallLength353),centerOffsetM=Number(doorOffset353),openingWidthM=Number(doorOpening353);
    if(!doorWallLength353.trim()||!doorOffset353.trim()||!doorOpening353.trim()||
      !Number.isFinite(wallLengthM)||wallLengthM<=0||wallLengthM>10000||
      !Number.isFinite(centerOffsetM)||centerOffsetM<0||centerOffsetM>wallLengthM||
      !Number.isFinite(openingWidthM)||openingWidthM<=0||openingWidthM>100||openingWidthM>wallLengthM)
      return setStatus('सही दीवार लंबाई, शुरुआत से दरवाजे के मध्य की दूरी तथा द्वार की चौड़ाई मीटर में दर्ज करें।');
    if((currentPlan.measuredDoors?.length??0)>=32)return setStatus('एक मंजिल पर अधिकतम 32 द्वार रख सकते हैं।');
    const record={id:uniqueId(),label:doorLabel353.trim().slice(0,120)||'प्रवेश द्वार',wall:doorWall353,
      wallLengthM,centerOffsetM,openingWidthM,observation:doorObservation353.trim().slice(0,300)};
    const evaluation=classifyMeasuredDoor353(record);
    if(!evaluation.valid)return setStatus(evaluation.noteHindi);
    updateCurrentPlan({measuredDoors:[...(currentPlan.measuredDoors??[]),record]},
      `द्वार की वास्तविक दीवार-माप सुरक्षित: ${evaluation.codes.join(', ')}। पारंपरिक फलादेश स्रोत-स्वीकृति तक लंबित।`);
    setDoorOffset353('');setDoorOpening353('');setDoorObservation353('');
  };
  const deleteMeasuredDoor353=(id:string)=>{
    if(!currentPlan||!window.confirm('यह द्वार माप हटाना है?'))return;
    updateCurrentPlan({measuredDoors:(currentPlan.measuredDoors??[]).filter(d=>d.id!==id)},'द्वार का माप हटाया गया।');
  };
  const selectPlanPoint=(point:PlanPoint)=>{
    if(planMode==='outline'){
      if(outlineDraft.length>=39)return setStatus('अधिकतम 40 सीमा-बिंदु रख सकते हैं।');
      setOutlineDraft(a=>[...a,point]);return;
    }
    if(planMode==='center'){
      updateCurrentPlan({center:point,verified:false},'केंद्र चुना गया। केंद्र और उत्तर की पुनःपुष्टि करें।');
      setPlanMode('room');return;
    }
    setPlanPoint(point);setFloor(activeFloor);setMethod('plan_point');
    const plan=currentPlan;
    const computed=plan?.center?bearingFromPlan(plan.center,point,plan.northUpBearingDeg,surveyPlanAspect(plan)):null;
    if(computed)setAngleText(computed.bearingDeg.toFixed(4));
    setStatus(computed?`नक्शे पर स्थान चुना: ${computed.bearingDeg.toFixed(2)}°. अब स्थान सुरक्षित करें।`:'स्थान चिह्नित है। पहले इस मंजिल का केंद्र निर्धारित करें।');
  };
  const completeOutline=()=>{
    if(!isValidOutline(outlineDraft))return setStatus('सीमा अमान्य है। तीन या अधिक बिंदुओं का बिना स्वयं-काटे बहुभुज बनाएँ।');
    const result=polygonAreaCentroid(outlineDraft);
    updateCurrentPlan({outline:outlineDraft,verified:false},`सीमा सुरक्षित। क्षेत्रफल-केंद्र ${result?`(${result.center.xPct.toFixed(1)}%, ${result.center.yPct.toFixed(1)}%)`:''} केवल ज्यामितीय संदर्भ है।`);
    setOutlineDraft([]);setPlanMode('room');
  };
  const setCentroid=()=>{
    const result=currentPlan?.outline?polygonAreaCentroid(currentPlan.outline):null;
    if(!result)return setStatus('पहले सही भवन-सीमा बनाएं।');
    updateCurrentPlan({center:result.center,verified:false},'क्षेत्रफल-केंद्र लगाया; ब्रह्मस्थान की वास्तु पद्धति के अनुसार मैनुअल पुष्टि अभी आवश्यक।');
  };
  const resetEntry = () => {
    setEditId(null); setType('toilet'); setLabel(''); setFloor('भूतल'); setMethod('manual_8');
    setAngleText('0'); setNorthReference('unspecified'); setAimConfirmed(false); setNotes('');
    setMirrorWall('');setMirrorRoom('unknown');setMirrorReflections(['unknown']);setMirrorCondition('unknown'); setPhotoDataUrl(undefined);setPlanPoint(undefined);setInspected(true);setActionStatus('pending');setFollowUpNote('');
  };

  const saveEntry = () => {
    if (!selected) return setStatus('पहले घर चुनें।');
    if (selected.placements.length >= 150 && !editId) return setStatus('एक घर में अधिकतम 150 स्थान दर्ज हो सकते हैं।');
    const plan = selected.floorPlans?.find(f=>f.floor===floor);
    const mapBearing = method==='plan_point' && plan?.center && planPoint
      ? bearingFromPlan(plan.center,planPoint,plan.northUpBearingDeg,surveyPlanAspect(plan)) : null;
    const angle = method==='plan_point' ? (mapBearing?.bearingDeg??null):normalizeAngleInput(angleText);
    if (angle === null) return setStatus('दिशा का कोण मान्य नहीं; नक्शे का केंद्र और कमरे का बिंदु अलग चुनें।');
    if (method === 'center_bearing' && !aimConfirmed) return setStatus('केंद्र से कमरे की ओर माप लेने की पुष्टि करें।');
    if (method==='plan_point' && (!planPoint || !selected.floorPlans?.some(f=>f.floor===floor && f.center)))
      return setStatus('नक्शे पर कमरे का बिंदु और उस मंजिल का केंद्र निर्धारित करें।');
    if (floor.trim().length > 60 || label.trim().length > 120 || notes.trim().length > 1000 || followUpNote.trim().length > 500) {
      return setStatus('स्थान का नाम/मंजिल/नोट निर्धारित सीमा से अधिक है; जानकारी काटकर नहीं बचाई जाएगी।');
    }
    const now = localDateTime();
    const entry: VastuSurveyPlacement = {
      id: editId || uniqueId(), floor: (floor.trim() || 'भूतल'),
      label: (label.trim() || SURVEY_LOCATION_OPTIONS.find(x => x.key === type)?.label || 'स्थान'),
      type, angleDeg: angle, method, northReference: method === 'center_bearing' ? northReference : 'unspecified',
      notes: notes.trim(), ...(photoDataUrl ? { photoDataUrl } : {}),
      ...(method==='plan_point' && planPoint?{planPoint}:{}),inspected,actionStatus,
      followUpNote:followUpNote.trim(),
      ...(type==='mirror'?{mirrorDetails:{...(mirrorWall?{wallDir8:mirrorWall}:{}),room:mirrorRoom,reflected:mirrorReflections,condition:mirrorCondition} as VastuMirrorDetails}:{}),
      uncertaintyDeg:method==='plan_point'?3:method==='manual_16'?11.25:method==='manual_8'?22.5:5,savedAt: now
    };
    const next: VastuHouseSurvey[] = surveys.map(s => s.id === selected.id
      ? { ...s, updatedAt: now, placements: editId ? s.placements.map(p => p.id === editId ? entry : p) : [...s.placements, entry] }
      : s);
    if (commit(next, `${entry.label} — ${getSurveyDirection(entry.angleDeg).name} सुरक्षित।`)) resetEntry();
  };

  const editEntry = (entry: VastuSurveyPlacement) => {
    setEditId(entry.id); setFloor(entry.floor); setType(entry.type); setLabel(entry.label);
    setMethod(entry.method); setAngleText(String(entry.angleDeg)); setNorthReference(entry.northReference);
    setAimConfirmed(entry.method === 'center_bearing'); setNotes(entry.notes); setPhotoDataUrl(entry.photoDataUrl);
    setPlanPoint(entry.planPoint);setActiveFloor(entry.floor);setInspected(entry.inspected!==false);
    setActionStatus(entry.actionStatus??'pending');setFollowUpNote(entry.followUpNote??'');
    const mirror=entry.mirrorDetails??defaultMirrorDetails();
    setMirrorWall(mirror.wallDir8??'');setMirrorRoom(mirror.room);setMirrorReflections(mirror.reflected);setMirrorCondition(mirror.condition);
    setShowReport(false);
  };
  const deleteEntry = (id: string) => {
    if (!selected || !window.confirm('यह स्थान हटाना है?')) return;
    const now = localDateTime();
    if (commit(surveys.map(s => s.id === selected.id
      ? { ...s, updatedAt: now, placements: s.placements.filter(p => p.id !== id) } : s), 'स्थान हटाया गया।')) resetEntry();
  };

  const captureBearing = () => {
    if (!selected?.centerConfirmed || !selected.northVerified) return setStatus('पहले घर का केंद्र और उत्तर की पुष्टि करें।');
    if (headingDeg === null || !Number.isFinite(headingDeg)) return setStatus('लाइव दिशा सेंसर उपलब्ध नहीं; मैनुअल दिशा चुनें।');
    if (!aimConfirmed) return setStatus('फोन घर के केंद्र पर रखकर चयनित कमरे की ओर निशाना लगाने की पुष्टि करें।');
    setMethod('center_bearing'); setAngleText(headingDeg.toFixed(1));
    setNorthReference(headingNorthReference);
    setStatus(`केंद्र से ${headingDeg.toFixed(1)}° (${headingNorthReference === 'true' ? 'True N' : 'Mag N'}) दर्ज करने हेतु तैयार। अब ‘स्थान सुरक्षित करें’ दबाएँ।`);
  };

  const saveExpertRule=()=>{
    if(!selected)return;
    if(!ruleLabel.trim()||!ruleSource.trim())return setStatus('नियम का नाम और प्रमाण-स्रोत दर्ज करें।');
    if(ruleIdeal.some(x=>ruleAvoid.includes(x)))return setStatus('एक ही दिशा अनुकूल और प्रतिकूल दोनों नहीं हो सकती।');
    if((selected.ownerRules?.length??0)>=50)return setStatus('अधिकतम 50 विशेषज्ञ नियम रख सकते हैं।');
    const rules=[...(selected.ownerRules??[]),{id:uniqueId(),label:ruleLabel.trim().slice(0,120),
      sourceTitle:ruleSource.trim().slice(0,240),type:ruleType,idealDir8Codes:ruleIdeal,avoidDir8Codes:ruleAvoid,
      ownerApproved:ruleApproved}];
    if(commit(surveys.map(x=>x.id===selected.id?{...x,ownerRules:rules,updatedAt:localDateTime()}:x),
      ruleApproved?'स्वामी द्वारा चिह्नित नियम जोड़ा गया।':'नियम प्रारूप सुरक्षित; समीक्षा पर लागू नहीं होगा।')){
      setRuleLabel('');setRuleSource('');setRuleIdeal([]);setRuleAvoid([]);setRuleApproved(false);
    }
  };
  const removeExpertRule=(id:string)=>{
    if(!selected||!window.confirm('यह नियम हटाएँ?'))return;
    commit(surveys.map(x=>x.id===selected.id?{...x,ownerRules:(x.ownerRules??[]).filter(r=>r.id!==id),updatedAt:localDateTime()}:x),'नियम हटाया गया।');
  };
  const patchChecklist=(key:ChecklistKey,status:ChecklistStatus)=>{
    if(!selected)return;
    const checklist={...(selected.checklist??{}),[key]:status};
    commit(surveys.map(x=>x.id===selected.id?{...x,checklist,updatedAt:localDateTime()}:x),'निरीक्षण सूची सुरक्षित।');
  };
  const patchAction=(id:string,state:VastuActionStatus)=>{
    if(!selected)return;
    commit(surveys.map(s=>s.id===selected.id?{...s,updatedAt:localDateTime(),
      placements:s.placements.map(p=>p.id===id?{...p,actionStatus:state}:p)}:s),'कार्रवाई की स्थिति सुरक्षित।');
  };
  const downloadJson = () => {
    if (!selected) return;
    const payload = JSON.stringify({ version: 2, exportedAt: localDateTime(), survey: selected }, null, 2);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url;
    link.download = `JGB_Vastu_Survey_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus('JSON बैकअप तैयार; डाउनलोड फोल्डर जाँचें।');
  };
  const importJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > 6_000_000) throw new Error('बैकअप 6 MB से अधिक है।');
      const data: unknown = JSON.parse(await file.text());
      if (!data || typeof data !== 'object') throw new Error('JSON स्वरूप गलत है।');
      const obj = data as Record<string, unknown>;
      if (obj.version !== 1 && obj.version !== 2) throw new Error('यह समर्थित JGB Vastu बैकअप नहीं है।');
      const validated = validateSurvey(obj.survey);
      if (!validated) throw new Error('सर्वेक्षण में अमान्य जानकारी है।');
      if (surveys.length >= 30) throw new Error('अधिकतम 30 घर सुरक्षित हैं।');
      const newId = uniqueId();
      const imported = { ...validated, id: newId, title: validated.title.length + ' (आयात)'.length <= 120 ? `${validated.title} (आयात)` : validated.title, updatedAt: localDateTime() };
      if (commit([imported, ...surveys], 'बैकअप से घर आयात हुआ।')) setSelectedId(newId);
    } catch (e) { setStatus(`बैकअप आयात विफल: ${e instanceof Error ? e.message : 'अज्ञात त्रुटि'}`); }
    finally { setImportInputKey(k => k + 1); }
  };

  const deleteHouse = () => {
    if (!selected || !window.confirm(`“${selected.title}” का पूरा घर-सर्वेक्षण स्थायी रूप से हटाएँ?`)) return;
    const next = surveys.filter(s => s.id !== selected.id);
    if (commit(next, 'घर हटाया गया।')) { setSelectedId(next[0]?.id ?? ''); resetEntry(); }
  };

  const printReport = async () => {
    if (!selected || !report) return;
    setShowReport(true);
    // Render printable React subtree before handing the visible WebView to the print adapter.
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    try {
      if (isNativeAndroid()) await printHtmlPreviewWithAndroidSystem();
      else window.print();
      setStatus('प्रिंट संवाद में “Save as PDF” चुनें।');
    } catch (e) { setStatus(`PDF प्रिंट संवाद नहीं खुला: ${e instanceof Error ? e.message : 'अज्ञात त्रुटि'}`); }
  };

  return createPortal(<div className="jgb-vastu-modal fixed inset-0 z-[500] bg-[#f7faf8] text-[#1f2937] overflow-y-auto font-devanagari" role="dialog" aria-label="JGB गृह वास्तु सर्वेक्षण" aria-modal="true" data-testid="jgb-vastu-house-survey">
    <style>{`@media print { @page { size: A4; margin: 12mm; } html, body { background:#fff!important; overflow:visible!important; } body > #root { display:none!important; } .jgb-vastu-modal {position:static!important; overflow:visible!important; width:100%!important; height:auto!important; background:#fff!important; color:#111!important;} .jgb-vastu-screen { display:none!important; } .jgb-vastu-print-content { display:block!important; font-family:serif; font-size:11pt; line-height:1.5;} .jgb-vastu-print-content h1{font-size:20pt;} .jgb-vastu-print-content svg{max-width:105mm!important;max-height:110mm!important;} .jgb-vastu-print-content h2{font-size:13pt; margin-top:14px;} .jgb-vastu-print-content table{width:100%;border-collapse:collapse;} .jgb-vastu-print-content td,.jgb-vastu-print-content th{border:1px solid #aaa;padding:6px;vertical-align:top;} .jgb-vastu-print-content tr,.jgb-vastu-print-content section {break-inside:avoid;} } @media screen {.jgb-vastu-print-content {display:none!important;}}`}</style>
    <div className="jgb-vastu-screen max-w-5xl mx-auto px-3 pb-12">
      <header className="sticky top-0 z-10 bg-white/95 border-b flex justify-between items-center py-3 gap-2">
        <button type="button" onClick={onClose} className="flex items-center gap-1 px-3 py-2 bg-teal-700 text-white rounded-lg"><X size={16}/> बंद करें</button>
        <div className="text-center"><h1 className="font-bold text-sm sm:text-lg">व्यावसायिक गृह वास्तु सर्वेक्षण</h1><p className="text-[10px] text-slate-500">JGB • Phase353 • मापित वास्तु-मंडल एवं द्वार</p></div>
        <button type="button" className="px-2 py-2 text-xs border rounded-lg" onClick={() => setShowReport(v => !v)}>{showReport ? 'प्रविष्टियाँ' : 'रिपोर्ट'}</button>
      </header>
      <p role="status" className="mt-2 text-xs bg-teal-50 border border-teal-100 rounded p-2">{status}</p>
      {storageError && <div role="alert" className="mt-2 border-2 border-red-600 bg-red-50 text-red-900 rounded p-3 text-sm">
        <strong>वास्तु संग्रह सुरक्षित मोड:</strong> {storageError}। पुराने डेटा को खाली सूची न मानें। इस खाते के लिए नया घर बनाने, बदलने, हटाने या आयात करने की कोशिश सुरक्षित रूप से रोकी जाएगी। पहले मूल स्टोरेज का बैकअप/रिकवरी करें।
      </div>}
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mt-3 text-xs leading-relaxed">
        <ShieldAlert size={16} className="inline text-amber-700 mr-1"/> <strong>मापन निर्देश:</strong> कमरे की दिशा <strong>घर के केंद्र से उस कमरे की स्थिति</strong> देखकर दर्ज करें। फोन का कम्पास केवल फोन का रुख दिखाता है; दूसरे कमरे में खड़े होकर उसकी दिशा से कमरे का वास्तु-स्थान स्वतः नहीं निकलता।
      </div>
      <section className="mt-4 bg-white border rounded-xl p-3 space-y-3">
        <h2 className="font-bold text-teal-800">1. घर / ग्राहक चुनें</h2>
        <div className="grid sm:grid-cols-3 gap-2">
          <input aria-label="नए घर का नाम" placeholder="घर का नाम / फ्लैट नंबर" value={houseTitle} onChange={e => setHouseTitle(e.target.value)} maxLength={120} className="border p-2 rounded text-sm"/>
          <input aria-label="ग्राहक का नाम" placeholder="ग्राहक (वैकल्पिक)" value={houseClient} onChange={e => setHouseClient(e.target.value)} maxLength={120} className="border p-2 rounded text-sm"/>
          <input aria-label="निरीक्षक का नाम" placeholder="निरीक्षक / वास्तु सलाहकार" value={inspector} onChange={e=>setInspector(e.target.value)} maxLength={120} className="border p-2 rounded text-sm"/>
          <button type="button" onClick={createHouse} className="bg-teal-700 text-white rounded p-2 flex gap-1 items-center justify-center text-sm"><Plus size={16}/> नया घर बनाएँ</button>
        </div>
        {surveys.length > 0 && <div className="flex gap-2 items-center flex-wrap">
          <label htmlFor="jgb-survey-house-select" className="text-sm font-medium">सुरक्षित घर:</label>
          <select id="jgb-survey-house-select" value={selected?.id ?? ''} onChange={e => { setSelectedId(e.target.value); resetEntry(); setShowReport(false); }} className="min-w-[170px] flex-1 border rounded p-2 text-sm">
            {surveys.map(h => <option key={h.id} value={h.id}>{h.title} ({h.placements.length} स्थान)</option>)}
          </select>
          <button type="button" onClick={deleteHouse} className="p-2 border text-red-700 rounded" aria-label="घर हटाएँ"><Trash2 size={16}/></button>
        </div>}
      </section>
      {selected && <>
        <section className="mt-3 bg-white border rounded-xl p-3 space-y-2">
          <h2 className="font-bold text-teal-800">2. केंद्र और उत्तर की पुष्टि</h2>
          <input aria-label="घर का केंद्र" className="w-full border rounded p-2 text-sm" maxLength={300} placeholder="जैसे: भूतल के बीचोंबीच बैठक / नक्शे का केंद्र" value={selected.centerDescription} onChange={e => patchHouse({ centerDescription: e.target.value })}/>
          <label className="text-xs flex flex-wrap items-center gap-2">घर के नक्शे की फोटो (वैकल्पिक): <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e => { try { if(e.target.files?.[0]) patchHouse({ floorPlanDataUrl: await makeSmallSurveyPhoto(e.target.files[0]) }); } catch(err){ setStatus(err instanceof Error ? err.message : 'नक्शा फोटो नहीं जुड़ी।'); } e.target.value=''; }} className="text-xs max-w-[190px]"/></label>
          {selected.floorPlanDataUrl && <div className="flex items-start gap-2"><img alt="घर के नक्शे की संदर्भ फोटो" src={selected.floorPlanDataUrl} className="max-w-[160px] max-h-[180px] object-contain border rounded"/><button type="button" onClick={() => patchHouse({ floorPlanDataUrl: undefined })} className="text-xs underline text-red-700">नक्शा हटाएँ</button></div>}
          <label className="flex gap-2 text-sm items-start"><input type="checkbox" checked={selected.centerConfirmed} onChange={e => patchHouse({ centerConfirmed: e.target.checked })}/> घर के नक्शे का केंद्र पहचानकर पुष्टि की है</label>
          <div className="grid sm:grid-cols-3 gap-2 text-xs">
            <label>भवन का प्रकार <input className="w-full border rounded p-2 mt-1" value={selected.propertyType??''} onChange={e=>patchHouse({propertyType:e.target.value.slice(0,80)})} placeholder="मकान / फ्लैट / दुकान"/></label>
            <label>निरीक्षण तिथि <input type="date" className="w-full border rounded p-2 mt-1" value={selected.inspectionDate??''} onChange={e=>patchHouse({inspectionDate:e.target.value})}/></label>
            <label>पुनःनिरीक्षण तिथि <input type="date" className="w-full border rounded p-2 mt-1" value={selected.nextReviewDate??''} onChange={e=>patchHouse({nextReviewDate:e.target.value})}/></label>
          </div>
          <label className="flex gap-2 text-sm items-start"><input type="checkbox" checked={selected.northVerified} onChange={e => patchHouse({ northVerified: e.target.checked })}/> उत्तर की दिशा विश्वसनीय संदर्भ से मिलाकर पुष्टि की है</label>
        </section>
        <section className="mt-3 bg-white border rounded-xl p-3 space-y-3">
          <h2 className="font-bold text-teal-800 flex gap-2 items-center"><MapPinned size={18}/> 3. इंटरैक्टिव मंजिल नक्शा एवं ब्रह्मस्थान</h2>
          
          <div className="grid sm:grid-cols-3 gap-2">
            <label className="text-xs">मंजिल चुनें / नया नाम लिखें
              <input list="jgb-known-vastu-floors" value={activeFloor} onChange={e=>{setActiveFloor(e.target.value.slice(0,60));setFloor(e.target.value.slice(0,60));setOutlineDraft([]);}} className="border rounded p-2 w-full mt-1"/>
              <datalist id="jgb-known-vastu-floors">{knownFloors.map(f=><option key={f} value={f}/>)}</datalist>
            </label>
            <label className="text-xs">नक्शे का ऊपर (0° = सत्य उत्तर)
              <input type="number" min="0" max="359.99" step="0.1" value={currentPlan?.northUpBearingDeg??0}
                onChange={e=>{const v=normalizeAngleInput(e.target.value);if(v!==null)updateCurrentPlan({northUpBearingDeg:v,verified:false});}}
                className="border rounded p-2 w-full mt-1"/>
            </label>
            <label className="text-xs">नक्शे का उत्तर-संदर्भ
              <select className="border rounded p-2 w-full mt-1" value={currentPlan?.northReference??'unspecified'}
                onChange={e=>updateCurrentPlan({northReference:e.target.value as SurveyNorthReference,verified:false})}>
                <option value="unspecified">अभी पुष्ट नहीं</option><option value="true">सत्य उत्तर</option><option value="magnetic">चुंबकीय उत्तर</option>
              </select>
            </label>
          </div>
          <div className="grid sm:grid-cols-2 gap-2 text-xs">
            <label>वास्तविक चौड़ाई (मीटर; X)
              <input type="number" min="0.1" max="10000" step="0.01" value={currentPlan?.widthM??''} placeholder="माप उपलब्ध हो तो" className="w-full border rounded p-2 mt-1"
                onChange={e=>{const v=Number(e.target.value);updateCurrentPlan({widthM:e.target.value&&v>0&&v<=10000?v:undefined,verified:false});}}/>
            </label>
            <label>वास्तविक लंबाई (मीटर; Y)
              <input type="number" min="0.1" max="10000" step="0.01" value={currentPlan?.lengthM??''} placeholder="माप उपलब्ध हो तो" className="w-full border rounded p-2 mt-1"
                onChange={e=>{const v=Number(e.target.value);updateCurrentPlan({lengthM:e.target.value&&v>0&&v<=10000?v:undefined,verified:false});}}/>
            </label>
          </div>
          {currentPlan?.widthM&&currentPlan?.lengthM&&<p className="text-xs bg-teal-50 p-2">मानचित्र का मापित संदर्भ क्षेत्र (आयत): {(currentPlan.widthM*currentPlan.lengthM).toFixed(2)} वर्गमीटर। वास्तविक अनियमित भवन क्षेत्र निकालने के लिए सही सीमा दर्ज करें।{currentPlan.outline&&polygonAreaCentroid(currentPlan.outline)?` सीमाबद्ध क्षेत्रफल: ${(polygonAreaCentroid(currentPlan.outline)!.areaPctSquared/10000*currentPlan.widthM*currentPlan.lengthM).toFixed(2)} वर्गमीटर।`:''}</p>}
          <label className="text-xs flex gap-2 items-center flex-wrap">इस मंजिल का नक्शा अपलोड करें (JPG/PNG)
            <input type="file" accept="image/png,image/jpeg,image/webp" className="text-xs max-w-[220px]" onChange={async e=>{
              try{const f=e.target.files?.[0];if(f){const imageDataUrl=await makeSmallSurveyPhoto(f);const img=new Image();
                const ratio=await new Promise<number>((resolve,reject)=>{img.onload=()=>resolve(img.naturalWidth/img.naturalHeight);img.onerror=()=>reject(new Error('नक्शे का आकार नहीं पढ़ा'));img.src=imageDataUrl;});
                updateCurrentPlan({imageDataUrl,aspectRatio:ratio,verified:false},'मंजिल का नक्शा सहेजा। अब दिशा और केंद्र तय करें।');}}
              catch(err){setStatus(err instanceof Error?err.message:'नक्शा नहीं जुड़ा');} e.target.value='';
            }}/>
          </label>
          <div className="flex flex-wrap gap-2 text-xs">
            <button type="button" onClick={()=>setPlanMode('room')} className={`border rounded p-2 ${planMode==='room'?'bg-teal-700 text-white':''}`}><MapPinned size={13} className="inline"/> कमरे की जगह चुनें</button>
            <button type="button" onClick={()=>setPlanMode('center')} className={`border rounded p-2 ${planMode==='center'?'bg-teal-700 text-white':''}`}><Crosshair size={13} className="inline"/> केंद्र चिन्हित करें</button>
            <button type="button" onClick={()=>{setPlanMode('outline');setOutlineDraft([]);}} className={`border rounded p-2 ${planMode==='outline'?'bg-teal-700 text-white':''}`}><DraftingCompass size={13} className="inline"/> भवन सीमा बनाएं</button>
            {planMode==='outline'&&<><button type="button" onClick={completeOutline} className="bg-teal-100 p-2 border rounded">सीमा सुरक्षित ({outlineDraft.length} बिंदु)</button><button type="button" onClick={()=>setOutlineDraft(a=>a.slice(0,-1))} className="p-2 border rounded">पिछला बिंदु हटाएँ</button></>}
            <button type="button" onClick={setCentroid} disabled={!currentPlan?.outline} className="p-2 border rounded disabled:opacity-40">क्षेत्रफल-केंद्र निकालें</button>
          </div>
          <SurveyFloorPlan plan={currentPlan} placements={selected.placements.filter(p=>p.floor===activeFloor)}
            draft={outlineDraft} mode={planMode} selectedPoint={floor===activeFloor?planPoint:undefined} onPick={selectPlanPoint}/>
          <div className="bg-teal-50 border border-teal-200 rounded-lg p-3 space-y-3" data-testid="phase353-vastu-mandala">
            <h3 className="font-semibold text-teal-900">Phase 353 • 64/81 पद वास्तु-मंडल (मापित ज्यामितीय ग्रिड)</h3>
            <label className="block text-xs">मंडल चुनें
              <select value={currentPlan?.mandalaDivision??9} className="border rounded p-2 ml-2"
                onChange={e=>updateCurrentPlan({mandalaDivision:Number(e.target.value)===8?8:9})}>
                <option value="8">8×8 = 64 कक्ष</option><option value="9">9×9 = 81 कक्ष</option>
              </select>
            </label>
            <p className="text-xs">ऊपर नक्शे पर ग्रिड को True North के कोण के अनुरूप घुमाया गया है। शास्त्रीय देवता-पद नाम, मर्म-बिंदु और शुभ/अशुभ निर्णय अभी स्वामी-स्रोत प्रमाणन तक लंबित हैं।</p>
            {currentMandala353&&<div className="text-xs space-y-1">
              <p><strong>कुल ग्रिड कक्ष:</strong> {currentMandala353.cells.length} • संभावित केंद्रीय कक्ष: {currentMandala353.centerCount} • स्थल-पुष्टि: {currentMandala353.verified?'प्रमाणित मापन दर्ज':'लंबित'}</p>
              {currentMandala353.areaM2!==null&&<p>मापित सीमा-आधारित भूखंड क्षेत्र: {currentMandala353.areaM2.toFixed(2)} वर्गमीटर।</p>}
              {currentMandala353.plotOccupancyPct!==null&&<p>दिशा-संरेखित बाहरी आयत के सापेक्ष भूखंड क्षेत्र: {currentMandala353.plotOccupancyPct.toFixed(1)}%; बाहरी आयत के बाहर का अंतर {currentMandala353.cutoutPct?.toFixed(1)}% है; घूमे हुए आयताकार भूखंड में भी यह अंतर होता है, इसे वास्तविक कटाव/दोष न मानें।</p>}
              {selected.placements.filter(p=>p.floor===activeFloor&&p.planPoint).map(p=>{
                const c=locateMandalaCell353(currentMandala353,p.planPoint!);
                return <p key={p.id}>{p.label}: {c?.code??'ग्रिड से बाहर'} {c?.isBrahmasthanCandidate?'• केंद्रीय कक्ष में स्थान':''}</p>;
              })}
            </div>}
            <div className="border-t pt-2 space-y-2">
              <h4 className="font-semibold text-teal-900">भूखंड: सड़क, ढलान एवं सीमा-अवलोकन</h4>
              <p className="text-xs">सड़क किस तरफ है? (एक से अधिक चुन सकते हैं)</p>
              <div className="flex gap-3 flex-wrap text-xs">{(['N','E','S','W'] as const).map(code=><label key={code} className="flex gap-1 items-center">
                <input type="checkbox" checked={(currentPlan?.plotRoadSides??[]).includes(code)} onChange={e=>{
                  const current=currentPlan?.plotRoadSides??[];
                  updateCurrentPlan({plotRoadSides:e.target.checked?[...current.filter(x=>x!==code),code]:current.filter(x=>x!==code)});
                }}/>{code}</label>)}</div>
              <label className="text-xs block">भूमि का ढलान किस दिशा की ओर है?
                <select className="w-full border p-2 rounded mt-1" value={currentPlan?.plotSlopeTo??'unknown'} onChange={e=>updateCurrentPlan({plotSlopeTo:e.target.value as VastuPlotSlopeTo})}>
                  <option value="unknown">माप / निरीक्षण बाकी</option>
                  {SURVEY_DIRECTIONS_8.map(d=><option value={d.code} key={d.code}>{d.labelHindi}</option>)}
                </select>
              </label>
              <p className="text-xs text-slate-600">कटा/बढ़ा कोना नक्शे की चिह्नित सीमा से देखा जा सकता है, लेकिन बिना प्रमाणित आयाम/स्रोत के उसे निश्चित पारंपरिक दोष नहीं घोषित किया जाता।</p>
            </div>
          </div>
          <div className="bg-white border border-teal-200 rounded-lg p-3 space-y-3" data-testid="phase353-measured-door-pada">
            <h3 className="font-semibold text-teal-900">Phase 353 • मुख्य द्वार के 32 वास्तविक दीवार-पद</h3>
            <p className="text-xs text-slate-700">चार बाहरी दीवारों के 8-8 बराबर भाग, कुल 32 मापित पद। यह दीवार पर दूरी का मापन है, केंद्र से 32 दिशाओं का अनुमान नहीं।</p>
            <label className="text-xs block">द्वार नाम
              <input className="border rounded w-full p-2 mt-1" maxLength={120} value={doorLabel353} onChange={e=>setDoorLabel353(e.target.value)}/>
            </label>
            <label className="text-xs block">दीवार
              <select value={doorWall353} onChange={e=>setDoorWall353(e.target.value as CardinalWall)} className="w-full border p-2 rounded mt-1">
                {(Object.keys(WALL_FROM_CORNER_HI) as CardinalWall[]).map(w=><option key={w} value={w}>{WALL_FROM_CORNER_HI[w]}</option>)}
              </select>
            </label>
            <div className="grid sm:grid-cols-3 gap-2 text-xs">
              <label>पूरी बाहरी दीवार की लंबाई (मीटर)
                <input type="number" min="0.01" max="10000" step="0.01" value={doorWallLength353} onChange={e=>setDoorWallLength353(e.target.value)} className="border rounded p-2 mt-1 w-full" placeholder="जैसे: 12"/>
              </label>
              <label>चुने कोने से द्वार के मध्य तक (मीटर)
                <input type="number" min="0" step="0.01" value={doorOffset353} onChange={e=>setDoorOffset353(e.target.value)} className="border rounded p-2 mt-1 w-full" placeholder="जैसे: 3.5"/>
              </label>
              <label>द्वार की पूरी चौड़ाई (मीटर)
                <input type="number" min="0.01" max="100" step="0.01" value={doorOpening353} onChange={e=>setDoorOpening353(e.target.value)} className="border rounded p-2 mt-1 w-full" placeholder="जैसे: 1.2"/>
              </label>
            </div>
            <label className="text-xs block">निरीक्षण नोट
              <input className="border rounded p-2 mt-1 w-full" maxLength={300} value={doorObservation353} onChange={e=>setDoorObservation353(e.target.value)} placeholder="लेज़र माप / टेप माप; संदर्भ"/>
            </label>
            <button type="button" className="bg-teal-700 text-white p-2 rounded text-sm" onClick={saveMeasuredDoor353}>मापित द्वार-पद सुरक्षित करें</button>
            {(currentPlan?.measuredDoors??[]).map(d=>{
              const measured=classifyMeasuredDoor353(d);
              return <div key={d.id} className="p-2 text-xs border rounded flex justify-between gap-3">
                <div><strong>{d.label}</strong> • {WALL_FROM_CORNER_HI[d.wall]}<p>पद: {measured.codes.join(' + ')||'पुनःमापन'} • केंद्र: {d.wall}-{measured.centerPada.toString().padStart(2,'0')}</p><p>{measured.noteHindi}</p><p>स्रोत-स्थिति: पारंपरिक शुभ/अशुभ तथा देवता मैपिंग स्वामी द्वारा सत्यापित नहीं</p></div>
                <button type="button" className="text-red-700" aria-label={`${d.label} द्वार माप हटाएँ`} onClick={()=>deleteMeasuredDoor353(d.id)}><Trash2 size={17}/></button>
              </div>;
            })}
          </div>
          <p className="text-xs">मंजिल: <strong>{activeFloor}</strong> • केंद्र: {currentPlan?.center?`${currentPlan.center.xPct.toFixed(1)}%, ${currentPlan.center.yPct.toFixed(1)}%`:'चिन्हित नहीं'} • {currentPlan?.verified?'स्थल-जाँच पूर्ण':'सत्यापन बाकी'}</p>
          <label className="flex gap-2 items-start text-xs"><input type="checkbox" checked={currentPlan?.verified??false} onChange={e=>updateCurrentPlan({verified:e.target.checked},e.target.checked?'नक्शे का स्थल-सत्यापन सुरक्षित।':'नक्शा सत्यापन हटाया।')}/>
            इस मंजिल की सीमा/केंद्र और <strong>True North</strong> स्वयं जाँचकर प्रमाणित किया है (केवल टिक करने से माप की सटीकता सुनिश्चित नहीं होती)।</label>
          <label className="text-xs block">सर्वेक्षण नोट <input className="border rounded p-2 w-full mt-1" value={currentPlan?.notes??''} onChange={e=>updateCurrentPlan({notes:e.target.value.slice(0,300)})} placeholder="दक्षिण की दीवार आदि"/></label>
        </section>
        {!showReport && <section className="mt-3 bg-white border rounded-xl p-3 space-y-3">
          <h2 className="font-bold text-teal-800">4. {editId ? 'स्थान सुधारें' : 'कमरा / स्थान जोड़ें'}</h2>
          <div className="grid sm:grid-cols-2 gap-2">
            <label className="text-xs font-medium">कमरा / वस्तु
              <select value={type} onChange={e => { setType(e.target.value as SurveyLocationType); setLabel(''); }} className="block w-full border rounded p-2 mt-1 text-sm">{SURVEY_LOCATION_OPTIONS.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}</select>
            </label>
            <label className="text-xs font-medium">मंजिल
              <input value={floor} onChange={e => {setFloor(e.target.value);setPlanPoint(undefined);}} maxLength={60} className="block w-full border rounded p-2 mt-1 text-sm" placeholder="भूतल / प्रथम तल"/>
            </label>
            <label className="text-xs font-medium sm:col-span-2">स्थान का अलग नाम (वैकल्पिक)
              <input value={label} onChange={e => setLabel(e.target.value)} maxLength={120} className="block w-full border rounded p-2 mt-1 text-sm" placeholder="जैसे: बच्चों के कमरे का टॉयलेट"/>
            </label>
          </div>
          {type==='mirror'&&<div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-3">
            <h3 className="font-semibold text-amber-900">दर्पण / शीशा — विशेष वास्तु निरीक्षण</h3>
            <p className="text-xs">दीवार की दिशा घर के केंद्र से शीशे की स्थिति से अलग है। जैसे उत्तर दीवार पर लगा शीशा सामान्यतः कमरे के अंदर दक्षिण की ओर प्रतिबिंब दिखाता है।</p>
            <div className="grid sm:grid-cols-2 gap-2">
              <label className="text-xs">शीशा किस दीवार पर है?
                <select value={mirrorWall} onChange={e=>setMirrorWall(e.target.value as MirrorWallCode|'')} className="w-full border rounded p-2 mt-1">
                  <option value="">पुष्टि बाकी</option>{MIRROR_WALL_CODES.map(c=><option key={c} value={c}>{SURVEY_DIRECTIONS_8.find(d=>d.code===c)?.labelHindi??c}</option>)}
                </select>
              </label>
              <label className="text-xs">शीशा किस कमरे में है?
                <select value={mirrorRoom} onChange={e=>setMirrorRoom(e.target.value as MirrorRoomCode)} className="w-full border rounded p-2 mt-1">
                  {MIRROR_ROOM_OPTIONS.map(o=><option key={o.code} value={o.code}>{o.label}</option>)}
                </select>
              </label>
              <label className="text-xs sm:col-span-2">शीशे की स्थिति
                <select value={mirrorCondition} onChange={e=>setMirrorCondition(e.target.value as MirrorConditionCode)} className="w-full border rounded p-2 mt-1">
                  <option value="unknown">जाँचना बाकी</option><option value="intact">साफ व अक्षत</option><option value="damaged">टूटा / क्षतिग्रस्त</option>
                </select>
              </label>
            </div>
            <fieldset className="space-y-1"><legend className="text-xs font-semibold">शीशे में सीधे क्या दिखता है? (एक से अधिक चुनें)</legend>
              <div className="grid sm:grid-cols-2 gap-2">{MIRROR_REFLECTION_OPTIONS.map(o=><label key={o.code} className="text-xs flex gap-2 items-center"><input type="checkbox" checked={mirrorReflections.includes(o.code)} onChange={e=>setMirrorReflections(current=>{
                if(e.target.checked){if(o.code==='none'||o.code==='unknown')return [o.code];return [...current.filter(c=>c!=='none'&&c!=='unknown'),o.code];}
                const next=current.filter(c=>c!==o.code);return next.length?next:['unknown'];
              })}/>{o.label}</label>)}</div>
            </fieldset>
            <p className="text-xs text-amber-900">प्रचलित वास्तु-परंपरा: उत्तर/पूर्व दीवार प्रायः अनुकूल, दक्षिण/नैऋत्य से बचने की सलाह। पलंग, मुख्य द्वार या चूल्हा सीधे प्रतिबिंबित हो तो पुनर्विन्यास की समीक्षा। स्रोत और मतभेद अंतिम रिपोर्ट में दिखेंगे।</p>
          </div>}
          {type!=='mirror' && HOUSEHOLD_OBJECT_GUIDANCE.some(o=>o.code===type) && <p className="text-xs border border-slate-300 p-3 rounded-lg bg-slate-50"><strong>विशेष वस्तु निरीक्षण:</strong> {HOUSEHOLD_OBJECT_GUIDANCE.find(o=>o.code===type)?.focus}। इस वस्तु का परंपरागत निर्णय तभी सक्रिय होगा जब आप स्रोत सहित नियम रजिस्टर में स्वीकृत नियम दर्ज करेंगे।</p>}
          <div className="bg-teal-50 p-3 rounded-lg border border-teal-100 space-y-2">
            <p className="font-semibold text-sm">केंद्र से स्थान की दिशा कैसे दर्ज करें?</p>
            <div className="flex flex-wrap gap-2 text-xs">
              <button type="button" onClick={() => { setMethod('manual_8'); setAngleText('0'); setNorthReference('unspecified');setPlanPoint(undefined); }} className={`px-3 py-2 rounded ${method === 'manual_8' ? 'bg-teal-700 text-white' : 'bg-white border'}`}>8 दिशाएँ</button>
              <button type="button" onClick={() => { setMethod('manual_16'); setAngleText('0'); setNorthReference('unspecified');setPlanPoint(undefined); }} className={`px-3 py-2 rounded ${method === 'manual_16' ? 'bg-teal-700 text-white' : 'bg-white border'}`}>16 उपदिशाएँ</button>
              <button type="button" onClick={() => { setMethod('center_bearing'); setNorthReference('unspecified'); }} className={`px-3 py-2 rounded ${method === 'center_bearing' ? 'bg-teal-700 text-white' : 'bg-white border'}`}>केंद्र से सटीक कोण</button>
              <button type="button" onClick={()=>{setMethod('plan_point');setActiveFloor(floor);setPlanMode('room');}} className={`px-3 py-2 rounded ${method==='plan_point'?'bg-teal-700 text-white':'bg-white border'}`}>नक्शे के बिंदु से गणना</button>
            </div>
            {method==='plan_point'&&<p className="text-xs text-teal-900 bg-white rounded p-2">नक्शे पर स्थान चुनें। {planPoint?`चिह्न: ${planPoint.xPct.toFixed(1)}%, ${planPoint.yPct.toFixed(1)}%`:'अभी स्थान नहीं चुना।'}</p>}
            {method !== 'center_bearing' && method !== 'plan_point' && <label className="block text-xs font-medium">नक्शे पर स्थान की दिशा
              <select className="block w-full mt-1 border rounded p-2 text-sm" value={angleText} onChange={e => setAngleText(e.target.value)}>
                {(method === 'manual_8' ? SURVEY_DIRECTIONS_8 : SURVEY_ZONES_16).map(d => <option key={d.code} value={String(d.angleDeg)}>{d.labelHindi}</option>)}
              </select>
            </label>}
            {method === 'center_bearing' && <>
              <label className="block text-xs font-medium">उत्तर से कमरे की दिशा का कोण (0–359.9°)
                <input type="number" min="0" max="359.9" step="0.1" value={angleText} onChange={e => setAngleText(e.target.value)} className="block w-full border p-2 rounded mt-1 text-sm"/>
              </label>
              <label className="block text-xs font-medium">उत्तर का संदर्भ
                <select className="block w-full border p-2 rounded mt-1 text-sm" value={northReference} onChange={e => setNorthReference(e.target.value as SurveyNorthReference)}>
                  <option value="unspecified">अनिश्चित / जाँच बाकी</option><option value="true">सत्य उत्तर (True North)</option><option value="magnetic">चुंबकीय उत्तर (Magnetic North)</option>
                </select>
              </label>
              <label className="flex gap-2 text-xs items-start"><input type="checkbox" checked={aimConfirmed} onChange={e => setAimConfirmed(e.target.checked)}/> मैं घर के सत्यापित केंद्र से कमरे की ओर रुख करके कोण दर्ज कर रहा/रही हूँ (दूसरे कमरे में खड़े होकर नहीं)।</label>
              <button type="button" onClick={captureBearing} disabled={headingDeg === null} className="bg-white border border-teal-400 text-teal-800 p-2 rounded text-sm flex items-center gap-1 disabled:opacity-40"><Compass size={15}/> लाइव दिशा-यंत्र का रुख लें {headingDeg === null ? '(सेंसर उपलब्ध नहीं)' : `(${headingDeg.toFixed(1)}°)`}</button>
              <p className="text-xs text-amber-800">लाइव रुख को भी घर के केंद्र से देखना जरूरी है। Magnetic North को True North मानकर स्वतः नहीं बदलेंगे।</p>
            </>}
          </div>
          <div className="grid sm:grid-cols-2 gap-2 text-xs">
            <label className="flex gap-2 items-center"><input type="checkbox" checked={inspected} onChange={e=>setInspected(e.target.checked)}/> इस स्थान का निरीक्षण पूरा</label>
            <label>सुधार कार्य की स्थिति <select className="border rounded p-2 w-full" value={actionStatus} onChange={e=>setActionStatus(e.target.value as VastuActionStatus)}>
              <option value="pending">समीक्षा लंबित</option><option value="planned">सुधार नियोजित</option><option value="completed">सुधार पूरा</option><option value="recheck">पुनःनिरीक्षण</option>
            </select></label>
          </div>
          <label className="block text-xs font-medium">सुधार / अगली मुलाकात का नोट
            <input value={followUpNote} onChange={e=>setFollowUpNote(e.target.value)} maxLength={500} className="border rounded w-full p-2 mt-1" placeholder="क्या बदला, अगली जाँच में क्या देखना है"/>
          </label>
          <label className="block text-xs font-medium">नोट / निरीक्षण
            <textarea value={notes} onChange={e => setNotes(e.target.value)} maxLength={1000} rows={2} className="block w-full border rounded p-2 mt-1 text-sm" placeholder="दरवाजे, खिड़की या विशेष स्थिति का विवरण"/>
          </label>
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer"><Camera size={16}/> फोटो जोड़ें (वैकल्पिक, ऑफलाइन)
            <input type="file" accept="image/png,image/jpeg,image/webp" className="max-w-[190px] text-xs" onChange={async e => {
              try { if (e.target.files?.[0]) { setPhotoDataUrl(await makeSmallSurveyPhoto(e.target.files[0])); setStatus('फोटो छोटी करके तैयार; स्थान सुरक्षित करने पर सहेजी जाएगी।'); } }
              catch (err) { setStatus(err instanceof Error ? err.message : 'फोटो नहीं जुड़ी।'); }
              e.target.value = '';
            }}/>
          </label>
          {photoDataUrl && <div className="flex gap-2 items-center"><img src={photoDataUrl} alt="स्थान की फोटो" className="w-20 h-20 object-cover border rounded"/><button type="button" className="text-xs underline" onClick={() => setPhotoDataUrl(undefined)}>फोटो हटाएँ</button></div>}
          <div className="flex gap-2"><button type="button" onClick={saveEntry} className="bg-teal-700 text-white rounded p-2 flex-1 font-bold flex items-center justify-center gap-1"><Save size={16}/> {editId ? 'बदलाव सुरक्षित करें' : 'स्थान सुरक्षित करें'}</button>{editId && <button type="button" className="border rounded p-2" onClick={resetEntry}><RotateCcw size={16}/></button>}</div>
        </section>}
        <section className="mt-3 bg-white border rounded-xl p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2"><h2 className="font-bold text-teal-800">5. दर्ज घर का दिशाचित्र ({selected.placements.length} स्थान)</h2><button type="button" onClick={() => setShowReport(v => !v)} className="text-sm underline text-teal-700">{showReport ? 'संपादन पर लौटें' : 'संपूर्ण वास्तु विश्लेषण'}</button></div>
          <div className="grid md:grid-cols-2 gap-2 items-start">
            <SurveyDirectionalMap placements={diagramPlacements}/>
            <div className="space-y-2 max-h-[380px] overflow-y-auto">
              {selected.placements.length === 0 && <p className="text-sm text-slate-500">अभी कोई स्थान दर्ज नहीं। पहला कमरा जोड़ें।</p>}
              {selected.placements.map((p, index) => <div key={p.id} className="border rounded-lg p-2 text-sm bg-slate-50 flex items-start gap-2">
                <span className="bg-amber-200 rounded-full w-6 h-6 text-center shrink-0">{index + 1}</span>
                <div className="flex-1 min-w-0"><strong>{p.label}</strong><p className="text-xs text-slate-600">{p.floor} • {report?.evaluations.find(e=>e.placementId===p.id)?.dir8Hindi||getSurveyDirection(p.angleDeg).name} ({(report?.evaluations.find(e=>e.placementId===p.id)?.bearingDeg??p.angleDeg).toFixed(1)}°) • {p.method==='plan_point'?'नक्शे से गणना':p.method === 'center_bearing' ? 'केंद्र से कोण' : 'मैनुअल दिशा'}</p>{p.notes && <p className="text-xs break-words">{p.notes}</p>}{p.actionStatus&&<p className="text-xs">कार्य: {p.actionStatus} {p.method==='plan_point'?'• नक्शा-बिंदु':''}</p>}</div>
                <button type="button" aria-label={`${p.label} संपादित करें`} onClick={() => editEntry(p)} className="text-teal-700 text-xs underline shrink-0">बदलें</button>
                <button type="button" aria-label={`${p.label} हटाएँ`} onClick={() => deleteEntry(p.id)} className="text-red-700 shrink-0"><Trash2 size={15}/></button>
              </div>)}
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-1">यह दिशा-वार सांकेतिक दृश्य है, वास्तुकला का पैमाने पर बना नक्शा नहीं।</p>
        </section>
        <section className="mt-3 bg-white border rounded-xl p-3 space-y-3">
          <h2 className="font-bold text-teal-800 flex gap-2 items-center"><Layers size={18}/> स्वामी-समीक्षित पारंपरिक नियम रजिस्टर</h2>
          <p className="text-xs">मौजूदा JGB के 7 मूल स्थान-नियम अपरिवर्तित रहेंगे। अन्य प्रकार के स्थान के लिए शास्त्रीय संदर्भ के साथ अपना नियम दर्ज करें। ड्राफ्ट नियम कभी फलादेश में नहीं जुड़ता।</p>
          <div className="grid sm:grid-cols-2 gap-2 text-xs">
            <label>स्थान की श्रेणी<select className="w-full border rounded p-2 mt-1" value={ruleType} onChange={e=>setRuleType(e.target.value as SurveyLocationType)}>
              {SURVEY_LOCATION_OPTIONS.map(x=><option key={x.key} value={x.key}>{x.label}</option>)}
            </select></label>
            <label>नियम का नाम<input className="w-full border rounded p-2 mt-1" maxLength={120} value={ruleLabel} onChange={e=>setRuleLabel(e.target.value)} placeholder="जैसे: मुख्य द्वार की दिशा"/></label>
            <label className="sm:col-span-2">स्रोत / ग्रंथ / अध्याय (स्वयं जाँचा हुआ)
              <input className="w-full border rounded p-2 mt-1" maxLength={240} value={ruleSource} onChange={e=>setRuleSource(e.target.value)} placeholder="मूल शास्त्रीय संदर्भ या पुस्तक के सटीक पृष्ठ"/>
            </label>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><strong className="text-xs">अनुकूल दिशाएँ</strong><div className="flex flex-wrap gap-1 mt-1">{SURVEY_DIRECTIONS_8.map(d=><label key={d.code} className="text-xs border px-2 py-1 rounded"><input type="checkbox" checked={ruleIdeal.includes(d.code)} onChange={e=>setRuleIdeal(x=>e.target.checked?[...x,d.code]:x.filter(k=>k!==d.code))}/> {d.code}</label>)}</div></div>
            <div><strong className="text-xs">प्रतिकूल दिशाएँ</strong><div className="flex flex-wrap gap-1 mt-1">{SURVEY_DIRECTIONS_8.map(d=><label key={d.code} className="text-xs border px-2 py-1 rounded"><input type="checkbox" checked={ruleAvoid.includes(d.code)} onChange={e=>setRuleAvoid(x=>e.target.checked?[...x,d.code]:x.filter(k=>k!==d.code))}/> {d.code}</label>)}</div></div>
          </div>
          <label className="flex gap-2 text-xs"><input type="checkbox" checked={ruleApproved} onChange={e=>setRuleApproved(e.target.checked)}/>
            मैंने इसका मूल स्रोत स्वयं सत्यापित किया है; मेरे स्तर पर स्वीकृत नियम के रूप में लागू करें (अप्रमाणित होने पर खाली छोड़ें)।
          </label>
          <button type="button" className="border border-teal-600 text-teal-800 rounded p-2 text-sm" onClick={saveExpertRule}>नियम रजिस्टर में जोड़ें</button>
          {(selected.ownerRules??[]).map(r=><div key={r.id} className="flex gap-2 justify-between border rounded p-2 text-xs">
            <span><strong>{r.label}</strong> — {SURVEY_LOCATION_OPTIONS.find(x=>x.key===r.type)?.label} • {r.ownerApproved?'स्वामी-स्वीकृत':'ड्राफ्ट'}<p>{r.sourceTitle}</p><p>अनुकूल: {r.idealDir8Codes.join(',')||'—'} | प्रतिकूल: {r.avoidDir8Codes.join(',')||'—'}</p></span>
            <button type="button" onClick={()=>removeExpertRule(r.id)} aria-label={`${r.label} नियम हटाएँ`} className="text-red-700"><Trash2 size={15}/></button>
          </div>)}
        </section>
        {report && <section className="mt-3 bg-white border rounded-xl p-3 space-y-3">
          <h2 className="font-bold text-teal-800">6. पारंपरिक वास्तु-नियम विश्लेषण</h2>
          <div className="grid grid-cols-3 gap-1 text-center text-xs"><div className="rounded bg-amber-50 p-2">प्रतिकूल<br/><strong>{report.doshaCount}</strong></div><div className="rounded bg-emerald-50 p-2">अनुकूल<br/><strong>{report.favorableCount}</strong></div><div className="rounded bg-slate-50 p-2">लंबित<br/><strong>{report.pendingCount}</strong></div></div>
          {showReport && <>
            {report.evaluations.map(e => <div key={e.placementId} className="rounded-lg border p-3 space-y-1">
              <h3 className="font-bold text-sm">{e.label} • {e.floor} • {e.dir8Hindi} ({e.dir8})</h3>
              <p className={`text-xs font-bold ${colorVerdict(e.classicalVerdict)}`}>8 दिशा: {formatVerdict(e.classicalVerdict)} {e.zone16 && `| 16 ज़ोन ${e.zone16}: ${formatVerdict(e.zone16Verdict)}`}</p>
              <p className="text-xs"><strong>परंपरागत सुझाव:</strong> {e.guidanceHindi}</p>
              <details className="text-xs"><summary className="cursor-pointer text-teal-800">नियम, स्रोत व सीमाएँ</summary><p className="mt-1">नियम: {e.ruleHindi}</p><p>स्रोत: {e.sourceHindi}</p><p>स्थिति: {e.limitationHindi}</p></details>
            </div>)}
            {report.warningsHindi.map((w, i) => <p className="text-xs bg-amber-50 border-l-2 border-amber-500 p-2" key={i}>{w}</p>)}
          </>}
          {professional&&<div className="border-t pt-3 space-y-2">
            <h3 className="font-semibold text-teal-800 flex items-center gap-1"><ListChecks size={17}/> स्थल निरीक्षण चेकलिस्ट — {professional.coveragePct}%</h3>
            <p className="text-xs text-slate-600">सूची जाँचकर लागू विकल्प चुनें।</p>
            <div className="grid sm:grid-cols-2 gap-2">{professional.checklistItems.map(x=><label key={x.key} className="border rounded p-2 text-xs flex gap-2 justify-between items-center">
              <span>{x.label}</span><select className="border rounded p-1 max-w-[132px]" value={x.status} onChange={e=>patchChecklist(x.key,e.target.value as ChecklistStatus)}>
                <option value="pending">जाँचना बाकी</option><option value="verified">निरीक्षण हुआ</option><option value="na">लागू नहीं</option>
              </select>
            </label>)}</div>
            <h3 className="font-semibold text-teal-800 flex gap-1 items-center"><ClipboardList size={17}/> 7. व्यवस्थित सुधार एवं पुनःनिरीक्षण योजना</h3>
            <p className="text-xs">दर्ज मंजिलें: {professional.floors.length} • निरीक्षित स्थान: {professional.inspectedRooms}/{selected.placements.length} • लंबित मापन: {professional.pendingMeasurements} • कार्यसूची: {professional.actions.length}</p>
            {professional.floorSummaries.map(f=><p key={f.floor} className="text-xs bg-slate-50 p-2 border rounded">{f.floor}: {f.total} स्थान; {f.unfavorable} पारंपरिक प्रतिकूल, {f.pending} समीक्षा शेष</p>)}
            {professional.actions.map(a=><div key={a.placementId} className="border p-2 rounded-lg text-xs space-y-1">
              <strong>{a.floor} • {a.label} — प्राथमिकता: {a.priority}</strong>
              <p>{a.observationHindi}</p><p><strong>सुझाव:</strong> {a.recommendedHindi}</p>
              <label>कार्य स्थिति <select value={a.state} onChange={e=>patchAction(a.placementId,e.target.value as VastuActionStatus)} className="border rounded p-1 ml-2">
                <option value="pending">लंबित</option><option value="planned">योजनाबद्ध</option><option value="completed">पूरा</option><option value="recheck">पुनःमापन</option>
              </select></label>
            </div>)}
            {professional.entrancePadas.map(x=><p key={x.placementId} className="text-xs bg-amber-50 p-2">मुख्य द्वार सांकेतिक 32-दिशा वर्ग: {x.nameHindi} ({x.code}) — प्रमाणित द्वार-पद नहीं; दीवार पर द्वार की स्थिति अलग मापें।</p>)}
            {professional.measurementNotesHindi.map((note,i)=><p key={i} className="text-xs bg-amber-50 p-2">{note}</p>)}
          </div>}
          <div className="flex flex-wrap gap-2">
            <details data-approved-export-menu="true" data-testid="vastu-survey-report-menu" className="rounded-lg border border-teal-300 bg-teal-50 p-2 text-sm">
              <summary className="cursor-pointer font-semibold text-teal-900">वास्तु रिपोर्ट विकल्प</summary>
              <button type="button" data-testid="vastu-survey-report-print" onClick={printReport}
                className="mt-2 bg-teal-700 text-white rounded-lg p-2 text-sm flex items-center gap-1"><Printer size={15}/> रिपोर्ट PDF / प्रिंट</button>
            </details>
            <button type="button" onClick={downloadJson} className="border rounded-lg p-2 text-sm flex items-center gap-1"><FileDown size={15}/> JSON बैकअप</button>
            <label className="border rounded-lg p-2 text-sm cursor-pointer">बैकअप आयात <input key={importInputKey} type="file" accept="application/json,.json" className="hidden" onChange={e => void importJson(e.target.files?.[0])}/></label>
          </div>
          <p className="text-xs text-slate-600">PDF में प्रिंट संवाद से “Save as PDF” चुनें। JSON बैकअप में ग्राहक विवरण/फोटो हो सकते हैं; निजी रखें। स्थानीय रिकॉर्ड फोन/ब्राउज़र का डेटा मिटाने पर नष्ट हो सकता है।</p>
        </section>}
      </>}
    </div>
    {selected && report && <div className="jgb-vastu-print-content">
      <h1>JGB गृह वास्तु निरीक्षण रिपोर्ट</h1><p>ज्योतिषाचार्य गणेश बहुगुणा • पारंपरिक वास्तु-अवलोकन</p>
      <p><strong>घर:</strong> {selected.title} {selected.clientName && <>| <strong>ग्राहक:</strong> {selected.clientName}</>}</p>
      <p><strong>निरीक्षक:</strong> {selected.inspectorName||'दर्ज नहीं'} | <strong>भवन:</strong> {selected.propertyType||'दर्ज नहीं'} | <strong>पुनःनिरीक्षण:</strong> {selected.nextReviewDate||'दर्ज नहीं'}</p>
      <p><strong>केंद्र:</strong> {selected.centerDescription || 'दर्ज नहीं'} | पुष्टि: {selected.centerConfirmed ? 'हाँ' : 'नहीं'} | उत्तर पुष्टि: {selected.northVerified ? 'हाँ' : 'नहीं'}</p>
      {selected.floorPlanDataUrl && <img src={selected.floorPlanDataUrl} alt="घर के नक्शे की फोटो" width="260"/>}
      <p><strong>निरीक्षण दिनांक:</strong> {new Date(selected.updatedAt).toLocaleDateString('hi-IN')} | कुल स्थान: {selected.placements.length}</p>
      <SurveyDirectionalMap placements={diagramPlacements}/>
      {selected.floorPlans?.map(f=><section key={f.floor}><h2>{f.floor} — नक्शा</h2><p>उत्तर संदर्भ: {f.northReference}, ऊपर का कोण: {f.northUpBearingDeg}°, केंद्र: {f.center?`${f.center.xPct.toFixed(1)}%, ${f.center.yPct.toFixed(1)}%`:'नहीं'}, सत्यापित: {f.verified?'हाँ':'नहीं'}</p><SurveyFloorPlan plan={f} placements={selected.placements.filter(p=>p.floor===f.floor)} draft={[]} mode="room" onPick={()=>{}}/></section>)}
      <h2>Phase 353 — 64/81 मापित वास्तु-मंडल एवं भूखंड</h2>
      {selected.floorPlans?.map(f=>{
        const mandala=evaluateMandala353(f,f.mandalaDivision??9);
        return <section key={`353-${f.floor}`}><h3>{f.floor} • {f.mandalaDivision??9}×{f.mandalaDivision??9} ग्रिड</h3>
          <p>मापन सत्यापित: {mandala?.verified?'हाँ':'लंबित'}; संभावित केंद्रीय कक्ष: {mandala?.centerCount??'—'}; भूमि क्षेत्र: {mandala?.areaM2?.toFixed(2)??'माप लंबित'} वर्गमीटर</p>
          <p>उत्तर-संरेखित बाहरी आयत का सीमा-क्षेत्र अनुपात: {mandala?.plotOccupancyPct?.toFixed(1)??'माप लंबित'}%; सड़क: {(f.plotRoadSides??[]).join(', ')||'दर्ज नहीं'}; ढलान: {f.plotSlopeTo??'अज्ञात'}</p>
          <p>नक्शे में संभावित केंद्र के भीतर स्थान: {selected.placements.filter(p=>p.floor===f.floor&&p.planPoint&&mandala&&locateMandalaCell353(mandala,p.planPoint)?.isBrahmasthanCandidate).map(p=>p.label).join(', ')||'दर्ज नहीं'}</p>
          {(f.measuredDoors??[]).map(d=>{const item=classifyMeasuredDoor353(d);return <p key={d.id}>द्वार: {d.label} • {WALL_FROM_CORNER_HI[d.wall]} • {d.wallLengthM}m दीवार, {d.centerOffsetM}m मध्य दूरी, {d.openingWidthM}m चौड़ाई • पद {item.codes.join(' + ')||'अमान्य'} • {item.noteHindi}</p>;})}
          {mandala?.notesHindi.map((n,i)=><p key={i}>{n}</p>)}
        </section>;
      })}
      <p>महत्वपूर्ण: 64/81 ग्रिड के कक्ष और 32 दीवार-पद ज्यामितीय माप हैं। ग्रंथ-प्रमाण और स्वामी-स्वीकृति के बिना किसी देवता का नाम, दोष या परिणाम नहीं जोड़ा गया है।</p>
      <h2>दिशा-वार विवरण एवं परंपरागत निष्कर्ष</h2>
      <table><thead><tr><th># / स्थान</th><th>दिशा और माप</th><th>परंपरागत समीक्षा / सुझाव</th></tr></thead><tbody>{report.evaluations.map((e, i) => {
        const p = selected.placements.find(x => x.id === e.placementId);
        return <tr key={e.placementId}><td>{i + 1}. {e.label}<div>{e.floor}</div>{p?.photoDataUrl && <img alt="निरीक्षण फोटो" src={p.photoDataUrl} width="90"/>}</td><td>{e.dir8Hindi} ({e.dir8}), {e.bearingDeg.toFixed(1)}°<div>{e.zone16 ? `16 ज़ोन: ${e.zone16}` : 'केवल 8 दिशा'}</div><div>{p?.method === 'center_bearing' ? `केंद्र-कोण, ${p?.northReference}` : 'नक्शे से चयन'}</div></td><td>8 दिशा: {formatVerdict(e.classicalVerdict)}; 16-ज़ोन: {formatVerdict(e.zone16Verdict)}<div>{e.guidanceHindi}</div><div><strong>नियम:</strong> {e.ruleHindi}</div><div><strong>संदर्भ:</strong> {e.sourceHindi}</div><div><strong>माप स्थिति:</strong> {e.limitationHindi}</div>{p?.mirrorDetails&&<div><strong>दर्पण की दीवार:</strong> {p.mirrorDetails.wallDir8??'पुष्टि बाकी'}; <strong>कक्ष:</strong> {MIRROR_ROOM_OPTIONS.find(x=>x.code===p.mirrorDetails?.room)?.label??'अन्य'}; <strong>प्रतिबिंब:</strong> {p.mirrorDetails.reflected.map(c=>MIRROR_REFLECTION_OPTIONS.find(x=>x.code===c)?.label||c).join(', ')}; <strong>स्थिति:</strong> {p.mirrorDetails.condition==='intact'?'अक्षत':p.mirrorDetails.condition==='damaged'?'क्षतिग्रस्त':'अज्ञात'}</div>}{p?.notes && <div><strong>नोट:</strong> {p.notes}</div>}</td></tr>;
      })}</tbody></table>
      <h2>स्वामी-चिह्नित वास्तु नियम और स्रोत</h2>
      {(selected.ownerRules??[]).map(r=><p key={r.id}>{r.label}: {r.ownerApproved?'स्वामी-स्वीकृत':'समीक्षा ड्राफ्ट'}; स्रोत: {r.sourceTitle}; अनुकूल {r.idealDir8Codes.join(',')}; प्रतिकूल {r.avoidDir8Codes.join(',')}</p>)}
      <h2>स्थल निरीक्षण चेकलिस्ट ({professional?.coveragePct??0}%)</h2>
      <table><thead><tr><th>मद</th><th>निरीक्षण की स्थिति</th></tr></thead><tbody>{professional?.checklistItems.map(c=><tr key={c.key}><td>{c.label}</td><td>{c.status==='verified'?'जाँच पूरी':c.status==='na'?'लागू नहीं':'लंबित'}</td></tr>)}</tbody></table>
      <h2>प्राथमिकता-वार सुधार एवं पुनःनिरीक्षण</h2>
      {professional?.actions.map((a,i)=><section key={a.placementId}><p>{i+1}. <strong>{a.floor} — {a.label}</strong> ({a.priority}) | स्थिति: {a.state}</p><p>निरीक्षण: {a.observationHindi}</p><p>परंपरागत समीक्षा के बाद विचार: {a.recommendedHindi}</p></section>)}
      {professional?.measurementNotesHindi.map((x,i)=><p key={i}>मापन नोट: {x}</p>)}
      <h2>सावधानियाँ एवं सत्यापन</h2>{report.warningsHindi.map((w, i) => <p key={i}>{i + 1}. {w}</p>)}
      <p>यह सुझाव परंपरागत आस्था/प्रथाओं पर आधारित हैं। भवन निर्माण, ढाँचागत परिवर्तन, जल-निकासी, बिजली या सुरक्षा संबंधी बदलाव के लिए योग्य वास्तुकार/इंजीनियर की सलाह आवश्यक है।</p>
    </div>}
  </div>, document.body);
};
