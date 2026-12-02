/**
 * Placidus 3-D house position for an actual point on the celestial sphere.
 *
 * Independent spherical-astronomy derivation (not Swiss Ephemeris source):
 * convert the tropical ecliptic longitude/latitude to right ascension and
 * declination, then trisect the apparent diurnal/nocturnal semi-arcs.
 *
 * The Swiss Ephemeris `swe_house_pos(..., 'P')` interface is used ONLY by
 * optional development-time external reference audits. It is not bundled.
 */

const rad=(deg:number)=>deg*Math.PI/180;
const deg=(r:number)=>r*180/Math.PI;
const norm=(angle:number)=>((angle%360)+360)%360;

export interface Placidus3DResult {
  /** Swiss-style fractional house position, 1 inclusive to 13 exclusive. */
  fractionalHouse:number;
  /** Integer house 1–12, preserving the quarter-arc convention. */
  house:number;
  rightAscensionDegrees:number;
  declinationDegrees:number;
  diurnalSemiArcDegrees:number|null;
  nocturnalSemiArcDegrees:number|null;
  /** Published Otto Ludwig circumpolar extension; regular semi-arcs cease to exist. */
  polarExtension:boolean;
}

export function calculatePlacidus3DHousePosition(
  armcDegrees:number,
  observerLatitudeDegrees:number,
  trueObliquityDegrees:number,
  tropicalLongitudeDegrees:number,
  tropicalLatitudeDegrees:number
):Placidus3DResult|null {
  const inputs=[armcDegrees,observerLatitudeDegrees,trueObliquityDegrees,
    tropicalLongitudeDegrees,tropicalLatitudeDegrees];
  if(inputs.some(n=>!Number.isFinite(n)) || Math.abs(observerLatitudeDegrees)>=90 ||
      Math.abs(tropicalLatitudeDegrees)>90 || trueObliquityDegrees<0 || trueObliquityDegrees>=90){
    return null;
  }

  const lambda=rad(norm(tropicalLongitudeDegrees));
  const beta=rad(tropicalLatitudeDegrees);
  const eps=rad(trueObliquityDegrees);
  const sinDecl=Math.sin(beta)*Math.cos(eps)+Math.cos(beta)*Math.sin(eps)*Math.sin(lambda);
  const decl=Math.asin(Math.max(-1,Math.min(1,sinDecl)));
  const ra=norm(deg(Math.atan2(
    Math.sin(lambda)*Math.cos(eps)-Math.tan(beta)*Math.sin(eps),Math.cos(lambda)
  )));
  const risingFactor=Math.tan(rad(observerLatitudeDegrees))*Math.tan(decl);
  // For circumpolar objects, the ordinary rising/setting arcs do not exist.
  // The Swiss-documented Otto Ludwig convention partitions the signed hour
  // angle into 12 sectors. The astronomical semi-arcs remain undefined.
  if(Math.abs(risingFactor)>=1) {
    const meridianDifference=((ra-armcDegrees+540)%360)-180;
    const oppositeMeridianDifference=meridianDifference<0
      ? meridianDifference+180 : meridianDifference-180;
    // Sign of declination relative to observer determines which polar
    // crossing is taken as the reference in the Ludwig convention.
    const polarAngle=decl*observerLatitudeDegrees<0
      ? norm(90+oppositeMeridianDifference/2)
      : norm(270+meridianDifference/2);
    const fractionalHouse=polarAngle/30+1;
    return {fractionalHouse,house:Math.min(12,Math.floor(fractionalHouse)),
      rightAscensionDegrees:ra,declinationDegrees:deg(decl),
      diurnalSemiArcDegrees:null,nocturnalSemiArcDegrees:null,polarExtension:true};
  }
  const ascensionalDifference=deg(Math.asin(risingFactor));
  const dayArc=90+ascensionalDifference;
  const nightArc=90-ascensionalDifference;
  const hourAngle=norm(armcDegrees-ra);

  let fractionalHouse:number;
  if(hourAngle<dayArc) {
    fractionalHouse=10-3*hourAngle/dayArc;
  } else if(hourAngle<180) {
    fractionalHouse=7-3*(hourAngle-dayArc)/nightArc;
  } else if(hourAngle<360-dayArc) {
    fractionalHouse=4-3*(hourAngle-180)/nightArc;
  } else {
    fractionalHouse=13-3*(hourAngle-(360-dayArc))/dayArc;
  }
  if(fractionalHouse>=13-1e-12) fractionalHouse=1;
  if(fractionalHouse<1) fractionalHouse+=12;
  const house=Math.min(12,Math.max(1,Math.floor(fractionalHouse)));
  return {
    fractionalHouse,house,rightAscensionDegrees:ra,
    declinationDegrees:deg(decl),diurnalSemiArcDegrees:dayArc,
    nocturnalSemiArcDegrees:nightArc,polarExtension:false
  };
}
