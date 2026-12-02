#!/usr/bin/env python3
"""Independent Swiss Ephemeris reference. Never imports application mathematics.

These are *reference data*, not evidence that the application runtime passed.
Swiss Ephemeris Moshier Hindu sunrise: solar centre at horizon, no refraction.
Swiss sidereal Lahiri ascendant calculated by swe.houses_ex.
"""
import json
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo
import swisseph as swe

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'validation/phase397SwissUpagrahaReference.json'
CASES = [
    ('Delhi_before_sunrise', '2026-11-17T00:00:00Z', 28.6139, 77.2090, 'Asia/Kolkata'),
    ('Delhi_daytime', '2026-11-17T07:00:00Z', 28.6139, 77.2090, 'Asia/Kolkata'),
    ('Delhi_after_sunset', '2026-11-17T16:00:00Z', 28.6139, 77.2090, 'Asia/Kolkata'),
    ('Delhi_older_epoch', '1950-07-12T09:00:00Z', 28.6139, 77.2090, 'Asia/Kolkata'),
    ('New_York_DST_start', '2026-03-08T13:00:00Z', 40.7128, -74.006, 'America/New_York'),
    ('New_York_DST_end', '2026-11-01T13:00:00Z', 40.7128, -74.006, 'America/New_York'),
    ('London_DST_start', '2026-03-29T13:00:00Z', 51.5074, -0.1278, 'Europe/London'),
    ('Kathmandu', '2026-08-18T03:00:00Z', 27.7172, 85.3240, 'Asia/Kathmandu'),
    ('Sydney_southern', '2026-12-21T03:00:00Z', -33.8688, 151.2093, 'Australia/Sydney'),
    ('Quito_equator', '2026-06-21T18:00:00Z', -0.1807, -78.4678, 'America/Guayaquil'),
]
LORDS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn']
NAMED = [('kala','sun'),('mrityu','mars'),('yamaghantaka','jupiter'),('ardhaprahara','mercury'),('gulika','saturn')]
DAY_GHATI = [26, 22, 18, 14, 10, 6, 2]
NIGHT_GHATI = [10, 6, 2, 26, 22, 18, 14]

def jd_from_iso(iso):
    return (datetime.fromisoformat(iso.replace('Z','+00:00')).timestamp() / 86400) + 2440587.5

def iso_from_jd(jd):
    return datetime.fromtimestamp((jd - 2440587.5)*86400, timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z')

def find_event(start_jd, rising, longitude, latitude):
    rsmi = (swe.CALC_RISE if rising else swe.CALC_SET) | swe.BIT_HINDU_RISING
    return swe.rise_trans(start_jd, swe.SUN, rsmi, (longitude, latitude, 0), 0.0, 10.0, swe.FLG_MOSEPH)[1][0]

def sidereal_asc(jdut,latitude,longitude):
    # Sidereal house method details differ by a few arcseconds from
    # tropical Asc - apparent Lahiri. Its tolerance is explicit in runtime test.
    _, angles = swe.houses_ex(jdut, latitude, longitude, b'P', swe.FLG_SIDEREAL)
    return angles[0] % 360

swe.set_sid_mode(swe.SIDM_LAHIRI)
results=[]
for label, birth_iso, lat, lon, zone in CASES:
    birthjd=jd_from_iso(birth_iso)
    event=find_event(birthjd-3.5, True, lon, lat)
    for _ in range(10):
        following=find_event(event+0.0001, True, lon, lat)
        if event <= birthjd < following: break
        event=following
    else: raise AssertionError('Cannot enclose birth')
    sunrise, next_sunrise = event, following
    sunset=find_event(sunrise+0.00001,False,lon,lat)
    assert sunrise < sunset < next_sunrise,(label,sunrise,sunset,next_sunrise)
    is_day = birthjd < sunset
    startjd,endjd=(sunrise,sunset) if is_day else (sunset,next_sunrise)
    wd = (datetime.fromtimestamp((sunrise-2440587.5)*86400,timezone.utc).astimezone(ZoneInfo(zone)).weekday()+1)%7
    points={}
    first=(wd+(0 if is_day else 4)) % 7
    for name,lord in NAMED:
        index=(LORDS.index(lord) - first + 7)%7
        instant=startjd+(endjd-startjd)*index/8
        points[name]={'segmentIndex':index,'utc':iso_from_jd(instant),'siderealAscDeg':round(sidereal_asc(instant,lat,lon),9)}
    mandifraction=(DAY_GHATI if is_day else NIGHT_GHATI)[wd]/30
    m_jd=startjd+(endjd-startjd)*mandifraction
    points['mandi']={'fraction':mandifraction,'utc':iso_from_jd(m_jd),'siderealAscDeg':round(sidereal_asc(m_jd,lat,lon),9)}
    results.append({
        'id':label,'birthUtc':birth_iso,'timezoneId':zone,'latitude':lat,'longitude':lon,
        'previousSunriseUtc':iso_from_jd(sunrise),'sunsetUtc':iso_from_jd(sunset),
        'nextSunriseUtc':iso_from_jd(next_sunrise),'isDay':is_day,'sunriseWeekday':wd,
        'points':points
    })
assert len(results)==10
assert any(r['isDay'] for r in results) and any(not r['isDay'] for r in results)
obj={
    'source':'Swiss Ephemeris 2.10.03 Moshier swe.rise_trans SE_BIT_HINDU_RISING + swe.houses_ex Lahiri',
    'appRuntimeVerified':False,
    'disclaimer':'Reference fixtures are independently generated, NOT Astronomy Engine runtime comparison.',
    'caseCount':len(results),'cases':results
}
OUT.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print('Phase397 Swiss independent cases:',len(results))
for c in results: print(c['id'],c['isDay'],c['sunriseWeekday'],c['previousSunriseUtc'],c['sunsetUtc'],c['nextSunriseUtc'])
