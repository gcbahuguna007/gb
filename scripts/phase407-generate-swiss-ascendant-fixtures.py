"""Reproduce independent Swiss Ephemeris sidereal Lahiri ascendant samples.

Run only in a verifier machine with the upstream pyswisseph installed. This is
reference-data generation, NOT an app-integrated astronomy-engine test.
"""
import datetime as dt
import json
from pathlib import Path
import swisseph as swe
swe.set_sid_mode(swe.SIDM_LAHIRI)
CASES = [
    ('delhi-modern','2026-11-16T04:30:00Z',28.6139,77.209),
    ('delhi-1900','1900-01-15T02:20:00Z',28.6139,77.209),
    ('kathmandu','2026-05-20T03:45:00Z',27.7172,85.3240),
    ('london-winter','2026-01-08T09:10:00Z',51.5074,-0.1278),
    ('london-summer','2026-07-08T09:10:00Z',51.5074,-0.1278),
    ('newyork-winter','2026-01-08T15:10:00Z',40.7128,-74.0060),
    ('newyork-summer','2026-07-08T15:10:00Z',40.7128,-74.0060),
    ('sydney','2026-09-21T00:10:00Z',-33.8688,151.2093),
    ('quito','2026-06-21T12:10:00Z',-0.1807,-78.4678),
    ('cape-town','2026-06-21T12:10:00Z',-33.9249,18.4241),
    ('tokyo','2026-06-21T12:10:00Z',35.6762,139.6503),
    ('anchorage','2026-03-21T12:10:00Z',61.2181,-149.9003),
]

def longitude(at,lat,lon):
    at=at.astimezone(dt.timezone.utc)
    julian=swe.julday(at.year,at.month,at.day,at.hour+at.minute/60+(at.second+at.microsecond/1e6)/3600)
    return round(swe.houses_ex(julian,lat,lon,b'P',swe.FLG_SIDEREAL)[1][0] % 360, 12)

records=[]
for name,iso,lat,lon in CASES:
    point=dt.datetime.fromisoformat(iso.replace('Z','+00:00'))
    lower=None
    # Find the FIRST crossed D60 cusp after seed - the root lies inside ±15m.
    for secs in range(-900,905,5):
        at=point+dt.timedelta(seconds=secs)
        value=longitude(at,lat,lon)
        if lower is not None:
            oldsec,oldval=lower
            if int(oldval*2) != int(value*2):
                crossings=[]
                for candidate in range(oldsec,secs):
                    a=longitude(point+dt.timedelta(seconds=candidate),lat,lon)
                    b=longitude(point+dt.timedelta(seconds=candidate+1),lat,lon)
                    if int(a*2)!=int(b*2):
                        crossings.append((candidate,candidate+1))
                if crossings:
                    root=crossings[0]
                    break
        lower=(secs,value)
    else: raise RuntimeError(f'No Swiss D60 cusp near {name}')
    centre=point+dt.timedelta(seconds=root[0]-17)
    samples=[longitude(centre+dt.timedelta(seconds=sec),lat,lon) for sec in range(-60,61)]
    br=(17,18)
    assert int(samples[br[0]+60]*2)!=int(samples[br[1]+60]*2),name
    records.append({'name':name,'centreUtc':centre.isoformat().replace('+00:00','Z'),
                    'latitude':lat,'longitude':lon,'swissVersion':swe.version,
                    'houseSystem':'Placidus','ayanamsha':'Lahiri',
                    'expectedD60Bracket':list(br),'siderealAscendantDegreesBySecond':samples})
output=Path(__file__).resolve().parent.parent/'src/tests/fixtures/phase407_swiss_sidereal_ascendants.json'
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(json.dumps({'origin':'pyswisseph houses_ex FLG_SIDEREAL SIDM_LAHIRI',
     'purpose':'independent reference function only; not proof of actual app runtime',
     'cases':records},ensure_ascii=False,indent=2)+'\n')
print('Wrote',output,'cases',len(records),'version',swe.version)
