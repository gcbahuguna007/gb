/** JGB Phase353: conservative, offline, measurable geometric plan overlay.
 * A geometrical cell is not an independently authenticated scripture deity/pada.
 * All traditional verdicts remain UNAPPROVED until sourced/owner-certified.
 */
import { isPlanPoint, isValidOutline, pointInsideOutline, polygonAreaCentroid, type PlanPoint } from './vastuSurveyGeometry.ts';

export type CardinalWall = 'N' | 'E' | 'S' | 'W';
export type MandalaDivision = 8 | 9;
export type VastuPlotSlopeTo = CardinalWall | 'NE' | 'SE' | 'SW' | 'NW' | 'unknown';
export interface MeasuredDoor353 {
  id: string;
  label: string;
  wall: CardinalWall;
  wallLengthM: number;
  /** Distance from the clockwise-start corner along the specified wall. */
  centerOffsetM: number;
  openingWidthM: number;
  observation?: string;
}
export interface MandalaPlan353 {
  northUpBearingDeg: number;
  northReference: string;
  verified: boolean;
  aspectRatio?: number;
  widthM?: number;
  lengthM?: number;
  outline?: PlanPoint[];
  center?: PlanPoint;
  mandalaDivision?: MandalaDivision;
  measuredDoors?: MeasuredDoor353[];
  plotRoadSides?: CardinalWall[];
  plotSlopeTo?: VastuPlotSlopeTo;
}
export interface MandalaCell353 {
  row: number; col: number; code: string;
  corners: [PlanPoint,PlanPoint,PlanPoint,PlanPoint];
  mid: PlanPoint;
  coveragePct: number;
  isBrahmasthanCandidate: boolean;
}
export interface MandalaReview353 {
  division: MandalaDivision;
  cells: MandalaCell353[];
  centerCount: number;
  geometricCenter: PlanPoint | null;
  areaM2: number | null;
  boundingAreaM2: number | null;
  plotOccupancyPct: number | null;
  cutoutPct: number | null;
  verified: boolean;
  notesHindi: string[];
}
const WALLS = ['N','E','S','W'] as const;
export const WALL_FROM_CORNER_HI: Record<CardinalWall,string> = {
  N:'उत्तर दीवार: पश्चिमी कोने से पूर्व की ओर',
  E:'पूर्व दीवार: उत्तरी कोने से दक्षिण की ओर',
  S:'दक्षिण दीवार: पूर्वी कोने से पश्चिम की ओर',
  W:'पश्चिम दीवार: दक्षिणी कोने से उत्तर की ओर'
};
const radians = (angle: number) => angle * Math.PI / 180;
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const validNumber=(n:unknown,max:number):n is number => finite(n) && n>0 && n<=max;
export function isMeasuredDoor353(raw:unknown):raw is MeasuredDoor353 {
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return false;
  const d=raw as Record<string,unknown>;
  return typeof d.id==='string' && d.id.length>0 && d.id.length<=80 &&
    typeof d.label==='string' && d.label.length<=120 && WALLS.includes(d.wall as CardinalWall) &&
    validNumber(d.wallLengthM,10000)&&finite(d.centerOffsetM)&&d.centerOffsetM>=0&&d.centerOffsetM<=d.wallLengthM&&
    validNumber(d.openingWidthM,100) && d.openingWidthM<=d.wallLengthM &&
    (d.observation===undefined||(typeof d.observation==='string'&&d.observation.length<=300));
}
export type DoorPadaReview353 = { id:string;label:string; wall:CardinalWall;
  slots:number[]; codes:string[]; centerPada:number;
  widthCrossesPada:boolean; valid:boolean; measured:true; traditionalVerdict:'SOURCE_APPROVAL_REQUIRED';noteHindi:string };
/** Four walls, eight equal length sections per wall = 32 measured perimeter sections.
 * The door OPENING, not just its centre, is checked for boundary-crossing.
 */
export function classifyMeasuredDoor353(d:MeasuredDoor353):DoorPadaReview353 {
  const valid=isMeasuredDoor353(d) && d.centerOffsetM-d.openingWidthM/2>=-1e-8 &&
    d.centerOffsetM+d.openingWidthM/2<=d.wallLengthM+1e-8;
  const base={id:d.id,label:d.label,wall:d.wall,measured:true as const,
    traditionalVerdict:'SOURCE_APPROVAL_REQUIRED' as const};
  if(!valid)return {...base,slots:[],codes:[],centerPada:0,widthCrossesPada:false,valid:false,
    noteHindi:'द्वार की चौड़ाई दीवार से बाहर जा रही है अथवा माप अमान्य है; फिर मापें।'};
  const step=d.wallLengthM/8;
  const start=Math.max(0,d.centerOffsetM-d.openingWidthM/2);
  const end=Math.min(d.wallLengthM,d.centerOffsetM+d.openingWidthM/2);
  const centerPada=Math.min(8,Math.floor(Math.min(d.centerOffsetM,d.wallLengthM-1e-9)/step)+1);
  const slots=Array.from({length:8},(_,i)=>i+1).filter(p=>start < p*step-1e-9 && end > (p-1)*step+1e-9);
  const codes=slots.map(n=>`${d.wall}-${String(n).padStart(2,'0')}`);
  return {...base,slots,codes,centerPada,widthCrossesPada:slots.length>1,valid:true,
    noteHindi:slots.length>1?'द्वार की वास्तविक चौड़ाई एक से अधिक पदों में आती है; एक निश्चित पद का फलादेश न दें।':'माप से पद की ज्यामितीय स्थिति मिली; देवता/शुभ-अशुभ निर्णय का स्वीकृत ग्रंथ-स्रोत आवश्यक।'};
}
export function validateMeasuredDoors353(raw:unknown):MeasuredDoor353[]|null {
  if(raw===undefined)return [];
  if(!Array.isArray(raw)||raw.length>32)return null;
  const ids=new Set<string>();
  const doors:MeasuredDoor353[]=[];
  for(const d of raw){
    if(!isMeasuredDoor353(d)||ids.has(d.id))return null;
    ids.add(d.id);
    doors.push({id:d.id,label:d.label,wall:d.wall,wallLengthM:d.wallLengthM,
      centerOffsetM:d.centerOffsetM,openingWidthM:d.openingWidthM,...(d.observation?{observation:d.observation}:{})});
  }
  return doors;
}
/** True-N aligned bounded grid; input positions are percentages on the image. */
export function evaluateMandala353(plan:MandalaPlan353,division:MandalaDivision=plan.mandalaDivision??9):MandalaReview353|null {
  if(division!==8&&division!==9)return null;
  const aspect=plan.widthM&&plan.lengthM?plan.widthM/plan.lengthM:(plan.aspectRatio??1);
  if(!finite(aspect)||aspect<=0||aspect>20||!finite(plan.northUpBearingDeg)||plan.northUpBearingDeg<0||plan.northUpBearingDeg>=360)return null;
  const outline=plan.outline&&isValidOutline(plan.outline)?plan.outline:null;
  const pts=outline??[{xPct:0,yPct:0},{xPct:100,yPct:0},{xPct:100,yPct:100},{xPct:0,yPct:100}];
  const angle=radians(plan.northUpBearingDeg),cos=Math.cos(angle),sin=Math.sin(angle);
  const toWorld=(p:PlanPoint)=>{
    const sx=(p.xPct-50)*aspect,sy=50-p.yPct;
    return {east:sx*cos+sy*sin,north:-sx*sin+sy*cos};
  };
  const fromWorld=(east:number,north:number):PlanPoint=>({
    xPct:50+(east*cos-north*sin)/aspect,
    yPct:50-(east*sin+north*cos)
  });
  const worldPts=pts.map(toWorld);
  const left=Math.min(...worldPts.map(x=>x.east)),right=Math.max(...worldPts.map(x=>x.east));
  const bottom=Math.min(...worldPts.map(x=>x.north)),top=Math.max(...worldPts.map(x=>x.north));
  if(right-left<1e-8||top-bottom<1e-8)return null;
  const cells:MandalaCell353[]=[];
  const midIndices=division===9?[4]:[3,4];
  for(let row=0;row<division;row++)for(let col=0;col<division;col++){
    const e0=left+(right-left)*col/division,e1=left+(right-left)*(col+1)/division;
    const n0=top-(top-bottom)*row/division,n1=top-(top-bottom)*(row+1)/division;
    const corners:[PlanPoint,PlanPoint,PlanPoint,PlanPoint]=[
      fromWorld(e0,n0),fromWorld(e1,n0),fromWorld(e1,n1),fromWorld(e0,n1)];
    const mid=fromWorld((e0+e1)/2,(n0+n1)/2);
    let inside=0;
    for(let a=0;a<3;a++)for(let b=0;b<3;b++){
      const check=fromWorld(e0+(e1-e0)*(a+.5)/3,n1+(n0-n1)*(b+.5)/3);
      if(!outline||pointInsideOutline(check,outline))inside++;
    }
    cells.push({row:row+1,col:col+1,code:`${division}x${division}-R${row+1}C${col+1}`,
      corners,mid,coveragePct:Math.round(100*inside/9),
      isBrahmasthanCandidate:midIndices.includes(row)&&midIndices.includes(col)});
  }
  const area=outline?polygonAreaCentroid(outline):null;
  const normalizedArea=area?area.areaPctSquared*aspect:null;
  const boundingArea=(right-left)*(top-bottom);
  const plotOccupancyPct=normalizedArea===null?null:Math.max(0,Math.min(100,100*normalizedArea/boundingArea));
  const realArea=plan.widthM&&plan.lengthM&&area?area.areaPctSquared*plan.widthM*plan.lengthM/10000:null;
  const boundingAreaM2=plan.widthM&&plan.lengthM?boundingArea*(plan.lengthM/100)**2:null;
  const geometricCenter=outline?polygonAreaCentroid(outline)?.center??null:null;
  const verified=plan.verified===true&&plan.northReference==='true'&&!!outline&&!!plan.widthM&&!!plan.lengthM;
  const notesHindi=[
    `${division}×${division} का उत्तर-संरेखित ज्यामितीय ग्रिड; ${division**2} कक्ष। शास्त्रीय देवता-पदों का नामांकन/फलादेश अभी स्रोत-स्वीकृति के बिना नहीं।`,
    'केंद्रीय 1 या 4 कक्ष केवल ब्रह्मस्थान के संभावित ज्यामितीय संकेत हैं; शास्त्रीय ब्रह्मस्थान/मर्मस्थान की पुष्टि विशेषज्ञ करेंगे।',
    'उत्तर-संरेखित बाहरी आयत से क्षेत्रफल-अंतर को कटे कोने का प्रमाण न मानें: घूमा हुआ सामान्य आयत भी ऐसा अंतर देगा। कक्ष के अंदर/बाहर का 3×3 नमूना अनुमान है; वास्तविक सीमा-माप निर्णायक हैं।',
    !verified?'प्रमाणित सीमा, वास्तविक आयाम और True North में से कुछ अनुपलब्ध हैं: परिणाम प्रारंभिक हैं।':'स्थल-प्रमाणन रिकॉर्ड पर है; ग्रंथ-आधारित फलादेश अभी लंबित है।'
  ];
  return {division,cells,centerCount:midIndices.length**2,geometricCenter,
    areaM2:realArea,boundingAreaM2,plotOccupancyPct,cutoutPct:plotOccupancyPct===null?null:100-plotOccupancyPct,
    verified,notesHindi};
}
export function locateMandalaCell353(review:MandalaReview353,point:PlanPoint):MandalaCell353|null {
  if(!isPlanPoint(point))return null;
  const insidePoly=(p:PlanPoint,corners:PlanPoint[])=>{
    let hasNeg=false,hasPos=false;
    for(let i=0;i<corners.length;i++){
      const a=corners[i],b=corners[(i+1)%corners.length];
      const cross=(b.xPct-a.xPct)*(p.yPct-a.yPct)-(b.yPct-a.yPct)*(p.xPct-a.xPct);
      if(cross>1e-6)hasPos=true;
      if(cross< -1e-6)hasNeg=true;
      if(hasNeg&&hasPos)return false;
    }
    return true;
  };
  return review.cells.find(c=>insidePoly(point,c.corners))??null;
}
export function validatePlotRoadSides353(raw:unknown):CardinalWall[]|null {
  if(raw===undefined)return [];
  if(!Array.isArray(raw)||raw.length>4||!raw.every(x=>WALLS.includes(x)))return null;
  return Array.from(new Set(raw));
}
export function validatePlotSlope353(raw:unknown):VastuPlotSlopeTo|null {
  if(raw===undefined)return 'unknown';
  return (['N','NE','E','SE','S','SW','W','NW','unknown'] as const).includes(raw as VastuPlotSlopeTo)?raw as VastuPlotSlopeTo:null;
}
