import json, datetime, math, pathlib
import swisseph as swe
base = pathlib.Path(__file__).resolve().parents[1]
source = base / 'src/tests/fixtures/phase407_swiss_sidereal_ascendants.json'
target = base / 'src/tests/fixtures/phase408_swiss_lagna_numeric.json'
old=json.loads(source.read_text())
swe.set_sid_mode(swe.SIDM_LAHIRI)
out=[]
for case in old['cases']:
    centre = datetime.datetime.fromisoformat(case['centreUtc'].replace('Z','+00:00'))
    offsets=sorted(set([-60,-1,0,1,60,*case['expectedD60Bracket']]))
    samples=[]
    for offset in offsets:
        dt = centre + datetime.timedelta(seconds=offset)
        hr=dt.hour+dt.minute/60+(dt.second+dt.microsecond/1e6)/3600
        jd=swe.julday(dt.year,dt.month,dt.day,hr)
        tropical=swe.houses_ex(jd,case['latitude'],case['longitude'],b'P')[1][0]
        sidereal=swe.houses_ex(jd,case['latitude'],case['longitude'],b'P',swe.FLG_SIDEREAL)[1][0]
        epsilon=swe.calc_ut(jd,swe.ECL_NUT,swe.FLG_SWIEPH)[0][0]
        dpsi=swe.calc_ut(jd,swe.ECL_NUT,swe.FLG_SWIEPH)[0][2]
        samples.append(dict(offsetSeconds=offset,utc=dt.isoformat().replace('+00:00','Z'),jdUt=jd,greenwichApparentSiderealTimeHours=swe.sidtime(jd),trueObliquityDegrees=epsilon,nutationLongitudeDegrees=dpsi,meanLahiriAyanamshaDegrees=swe.get_ayanamsa_ut(jd),swissTropicalAscendantDegrees=tropical,swissLahiriAscendantDegrees=sidereal))
    out.append(dict(name=case['name'],latitude=case['latitude'],longitude=case['longitude'],centreUtc=case['centreUtc'],expectedD60Bracket=case['expectedD60Bracket'],samples=samples))
fixture=dict(source='independent pyswisseph 2.10.03 houses_ex, SIDM_LAHIRI, true obliquity and GAST',appRuntimeMeasured=False,comparisonScope='geometry + time input; astronomy-engine runtime not available in generation environment',caseCount=len(out),sampleCount=sum(len(c['samples']) for c in out),cases=out)
target.write_text(json.dumps(fixture,ensure_ascii=False,indent=2)+'\n')
print('generated',target,'cases',fixture['caseCount'],'samples',fixture['sampleCount'],'bytes',target.stat().st_size)
