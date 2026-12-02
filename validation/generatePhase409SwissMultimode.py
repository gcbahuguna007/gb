import json,pathlib,swisseph as swe
source=pathlib.Path(__file__).resolve().parents[1]/'src/tests/fixtures/phase408_swiss_lagna_numeric.json'
target=pathlib.Path(__file__).resolve().parents[1]/'src/tests/fixtures/phase409_swiss_multimode_lagna.json'
old=json.loads(source.read_text())
modes={'Lahiri':swe.SIDM_LAHIRI,'Raman':swe.SIDM_RAMAN,'KP_Old':swe.SIDM_KRISHNAMURTI,'KP_New':swe.SIDM_KRISHNAMURTI_VP291}
results=[]
for c in old['cases']:
  samples=[]
  for sample in c['samples']:
    jd=sample['jdUt']; readings={}
    for name,mode in modes.items():
      swe.set_sid_mode(mode)
      readings[name]={'meanAyanamshaDegrees':swe.get_ayanamsa_ut(jd),'swissSiderealAscendantDegrees':swe.houses_ex(jd,c['latitude'],c['longitude'],b'P',swe.FLG_SIDEREAL)[1][0]}
    # This is an application-defined compatibility mode, not a Swiss sidereal mode.
    readings['KP']={'meanAyanamshaDegrees':readings['Lahiri']['meanAyanamshaDegrees']-.0978,'swissSiderealAscendantDegrees':None}
    samples.append({**{k:sample[k] for k in ['utc','jdUt','offsetSeconds','greenwichApparentSiderealTimeHours','trueObliquityDegrees','nutationLongitudeDegrees','swissTropicalAscendantDegrees']},'readings':readings})
  results.append({'name':c['name'],'latitude':c['latitude'],'longitude':c['longitude'],'samples':samples})
target.write_text(json.dumps({'generator':'phase409 Swiss independent reference generator, pyswisseph 2.10.03','appRuntimeMeasured':False,'comparisonScope':'Swiss tropical-house to sidereal-house projection and fitted mean ayanamsha, not actual astronomy-engine runtime','caseCount':len(results),'sampleCount':sum(len(c['samples']) for c in results),'cases':results},indent=2,ensure_ascii=False)+'\n')
print(target, target.stat().st_size)
