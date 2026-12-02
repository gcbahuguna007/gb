"""Independent Phase374 Swiss/Moshier natal Moon and mean-ayanamsha references.

Run with PySwissEph 2.10.03. This does not execute/import app code. These
reference numbers do NOT, by themselves, establish app/Swiss lunar parity.
"""
import json
from datetime import datetime
from pathlib import Path
import swisseph as swe

CASES = [
    ('historical_1600', '1600-07-01T12:00:00Z'),
    ('historical_1700', '1700-03-14T15:10:00Z'),
    ('historical_1850', '1850-01-15T03:45:00Z'),
    ('kolkata_1900', '1900-01-01T00:38:50Z'),
    ('delhi_1947', '1947-08-15T00:00:00Z'),
    ('london_1965', '1965-06-01T22:13:00Z'),
    ('mumbai_2004', '2004-03-20T06:45:00Z'),
    ('nepal_1985', '1985-01-01T06:30:00Z'),
    ('new_york_dst_2026', '2026-11-01T05:30:00Z'),
    ('new_york_dst_2026_second', '2026-11-01T06:30:00Z'),
    ('today_2026', '2026-11-16T12:00:00Z'),
    ('future_2100', '2100-06-30T11:21:00Z'),
]
MODES = [
    ('Lahiri', swe.SIDM_LAHIRI),
    ('Raman', swe.SIDM_RAMAN),
    ('KP_Old', swe.SIDM_KRISHNAMURTI),
    ('KP_New', swe.SIDM_KRISHNAMURTI_VP291)
]

def generate():
    out=[]
    for name, iso in CASES:
        d=datetime.fromisoformat(iso.replace('Z','+00:00'))
        jd=swe.julday(d.year,d.month,d.day,d.hour+d.minute/60+d.second/3600)
        moon=[]
        for mode,mode_id in MODES:
            swe.set_sid_mode(mode_id)
            ayan=swe.get_ayanamsa_ex_ut(jd, swe.FLG_MOSEPH | swe.FLG_NONUT)[1]
            lunar, flg=swe.calc_ut(jd,swe.MOON,swe.FLG_MOSEPH|swe.FLG_SIDEREAL)
            longitude=lunar[0]%360
            n=int(longitude/(360/27))
            moon.append({'mode':mode,'meanAyanamshaDeg':round(ayan,12),
                         'moonSiderealDeg':round(longitude,12),
                         'nakshatraIndex':n,
                         'nakshatraFraction':round((longitude/(360/27))%1,12),
                         'flags':flg})
        out.append({'id':name,'utc':iso,'jdUT':round(jd,10),'positions':moon})
    return {
        'source':'PySwissEph 2.10.03, Swiss sidereal modes, independent UT / MOSEPH',
        'ephemeris':'Moshier internal, no JPL files, not same runtime as Astronomy Engine',
        'scope':'Independent reference for mean ayanamsha and lunar nakshatra only. Runtime moon longitude parity UNTESTED (missing astronomy-engine dependency).',
        'modes':['Lahiri','Raman','KP_Old','KP_New'],
        'cases':out,
    }
if __name__=='__main__':
    dest=Path(__file__).with_name('phase374SwissMoonAyanamshaReference.json')
    dest.write_text(json.dumps(generate(),ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('Phase374 reference cases:',len(CASES),dest)
