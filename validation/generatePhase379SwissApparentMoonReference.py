"""Independent Swiss 2.10.03 apparent-tropical lunar-frame references.

The app's astronomical engine is NOT imported/executed here. These verify
only tropical+mean ayanamsha+nutation -> sidereal frame arithmetic and
local birth-time UTC conversion expectations, not lunar engine accuracy.
"""
import json
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo
import swisseph as swe

HERE = Path(__file__).parent
MOON_FIXTURES = json.loads((HERE / 'phase374SwissMoonAyanamshaReference.json').read_text())
BIRTHS = [
    ('kolkata_lmt_1900','1900-01-01T06:00:00','Asia/Kolkata',0),
    ('india_2026','2026-11-17T12:34:56','Asia/Kolkata',0),
    ('nepal_2026','2026-11-17T08:05:23','Asia/Kathmandu',0),
    ('london_summer','2026-06-23T23:30:00','Europe/London',0),
    ('sydney_summer','2026-11-17T00:40:00','Australia/Sydney',0),
    ('chatham','2026-04-15T09:40:00','Pacific/Chatham',0),
    ('new_york_fold_earlier','2026-11-01T01:30:00','America/New_York',0),
    ('new_york_fold_later','2026-11-01T01:30:00','America/New_York',1),
]

def jd_of_utc(iso):
    d = datetime.fromisoformat(iso.replace('Z','+00:00'))
    return swe.julday(d.year,d.month,d.day,d.hour+d.minute/60+d.second/3600)

def moon_lahiri(jd):
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    return swe.calc_ut(jd, swe.MOON, swe.FLG_MOSEPH | swe.FLG_SIDEREAL)[0][0] % 360

def generate():
    rows=[]
    for c in MOON_FIXTURES['cases']:
        jd=c['jdUT']
        tropical=swe.calc_ut(jd, swe.MOON, swe.FLG_MOSEPH)[0][0] % 360
        # swisseph.ECL_NUT reports (true obliquity, mean obliquity,
        # nutation in longitude, nutation in obliquity), in DEGREES.
        dpsi=swe.calc_ut(jd, swe.ECL_NUT, swe.FLG_MOSEPH)[0][2]
        rows.append({
            'id':c['id'], 'utc':c['utc'], 'jdUT':c['jdUT'],
            'apparentTropicalMoonDeg':round(tropical,12),
            'nutationInLongitudeDeg':round(dpsi,12),
            'sidereal':[{ 'mode':p['mode'],
                'meanAyanamshaDeg':p['meanAyanamshaDeg'],
                'swissSiderealMoonDeg':p['moonSiderealDeg'],
                'nakshatraIndex':p['nakshatraIndex'] }
                for p in c['positions']]
        })
    births=[]
    for id,local,zone,fold in BIRTHS:
        d=datetime.fromisoformat(local).replace(tzinfo=ZoneInfo(zone),fold=fold)
        utc=d.astimezone(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z')
        lon=moon_lahiri(jd_of_utc(utc))
        births.append({'id':id,'local':local,'timezoneId':zone,'fold':fold,
            'expectedUtc':utc,'swissLahiriMoonDeg':round(lon,12),
            'nakshatraIndex':int(lon/(360/27))})
    return {'source':'PySwissEph 2.10.03 Moshier and Python 3 zoneinfo independent of application',
        'scope':'12x4 frame arithmetic, 8 resolved birth moments, not Astronomy Engine runtime lunar parity',
        'cases':rows,'birthMoments':births}

if __name__=='__main__':
    path=HERE/'phase379SwissApparentMoonReference.json'
    out=generate()
    path.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
    print('Swiss apparent lunar frame cases:',len(out['cases']),'birth moments:',len(out['birthMoments']))
