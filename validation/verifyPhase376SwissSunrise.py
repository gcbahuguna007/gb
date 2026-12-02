#!/usr/bin/env python3
"""Independent Swiss/Moshier solar upper-limb rise checks, including elevation.

Requires pyswisseph (already present in current QA environment). Does NOT
execute the app's Astronomy Engine: actual app-vs-Swiss test remains pending
until npm and the supported Node.js toolchain are available.
"""
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
import swisseph as swe

BASE = Path(__file__).resolve().parents[1]
SRC = BASE / 'src/tests/fixtures/phase375SwissSunriseReferences.json'
DST = BASE / 'validation/phase376SwissElevationIndependentResults.json'
records = json.loads(SRC.read_text(encoding='utf-8'))['cases'][::2]

def jd_at_utc(dt):
    y,m,d = dt.year,dt.month,dt.day
    hour=dt.hour + (dt.minute*60 + dt.second + dt.microsecond/1e6)/3600
    return swe.julday(y,m,d,hour,swe.GREG_CAL)

def swe_rise_ms(t_ms, longitude, latitude, elevation_m):
    dt=datetime.fromtimestamp(t_ms/1000, tz=timezone.utc)-timedelta(hours=12)
    res,rise=swe.rise_trans(jd_at_utc(dt),swe.SUN,swe.CALC_RISE,
                            (longitude,latitude,elevation_m),0,10,swe.FLG_MOSEPH)
    if res != 0: raise RuntimeError('Swiss rise unavailable')
    return round((rise[0]-2440587.5)*86400000)

out=[]
for c in records:
    zero=swe_rise_ms(c['sunriseUtcMs'],c['longitude'],c['latitude'],0)
    height500=swe_rise_ms(c['sunriseUtcMs'],c['longitude'],c['latitude'],500)
    height1500=swe_rise_ms(c['sunriseUtcMs'],c['longitude'],c['latitude'],1500)
    height3000=swe_rise_ms(c['sunriseUtcMs'],c['longitude'],c['latitude'],3000)
    out.append(dict(cityHindi=c['cityHindi'],date=c['localDate'],timezoneId=c['timezoneId'],
                    latitude=c['latitude'],longitude=c['longitude'],referenceSeaLevelUtcMs=c['sunriseUtcMs'],
                    swissRecalculatedSeaLevelUtcMs=zero,fixtureDifferenceSeconds=round((zero-c['sunriseUtcMs'])/1000,3),
                    swiss500mUtcMs=height500,swiss1500mUtcMs=height1500,swiss3000mUtcMs=height3000,
                    delta500Seconds=round((height500-zero)/1000,3),
                    delta1500Seconds=round((height1500-zero)/1000,3),
                    delta3000Seconds=round((height3000-zero)/1000,3)))
max_diff=max(abs(r['fixtureDifferenceSeconds']) for r in out)
result=dict(source='pyswisseph 2.10.03, swe.rise_trans SUN upper limb with standard atmospheric refraction, Moshier',
            warning='Independent Swiss-vs-Swiss fixture regeneration, NOT application astronomy-engine runtime execution.',
            count=len(out),maxFixtureDiscrepancySeconds=max_diff,cases=out)
assert len(out)==12
assert max_diff<1.0, f'Swiss fixture regeneration shifted by {max_diff}s'
DST.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(f'Phase376 independent Swiss fixture regeneration: {len(out)}/{len(out)} within 1 second; max {max_diff:.3f}s')
print('Height sensitivity in seconds at 500/1500/3000m:')
for r in out: print(r['cityHindi'],r['date'],r['delta500Seconds'],r['delta1500Seconds'],r['delta3000Seconds'])
