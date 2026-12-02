"""Independent Phase372 birth Moon fixture generator.

Optional dependency: pyswisseph (tested 2.10.03). Uses explicit Moshier
planetary ephemeris and Lahiri sidereal mode. Never imports JGB source.
This file is a numerical reference, not a claim of perfect ephemeris agreement.
"""
from datetime import datetime
import json
from pathlib import Path
import swisseph as swe

SEEDS = [
    ('delhi_1947', '1947-08-15T00:00:00Z'),
    ('kolkata_1900', '1900-01-01T00:38:50Z'),
    ('epoch_2000', '2000-01-01T12:00:00Z'),
    ('mumbai_2004', '2004-03-20T06:45:00Z'),
    ('kathmandu_1985', '1985-01-01T06:30:00Z'),
    ('london_1945', '1945-07-01T10:00:00Z'),
    ('ny_2026_dst', '2026-11-01T05:30:00Z'),
    ('new_2026', '2026-11-16T12:00:00Z'),
    ('hyderabad_2010', '2010-09-11T14:25:00Z'),
    ('remote_1890', '1890-06-30T03:40:00Z'),
]
VIM = [('Ketu',7), ('Venus',20), ('Sun',6), ('Moon',10), ('Mars',7),
       ('Rahu',18), ('Jupiter',16), ('Saturn',19), ('Mercury',17)]
YOG = [('Mangala',1), ('Pingala',2), ('Dhanya',3), ('Bhramari',4),
       ('Bhadrika',5), ('Ulka',6), ('Siddha',7), ('Sankata',8)]


def main():
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    cases = []
    for label, utc in SEEDS:
        dt = datetime.fromisoformat(utc.replace('Z','+00:00'))
        jd_ut = swe.julday(dt.year, dt.month, dt.day,
                           dt.hour + dt.minute/60 + dt.second/3600,
                           swe.GREG_CAL)
        (positions, actual_flags) = swe.calc_ut(jd_ut, swe.MOON,
                                                 swe.FLG_MOSEPH | swe.FLG_SIDEREAL)
        moon = positions[0] % 360
        n = int(moon / (360/27))
        fraction = (moon - n*360/27) / (360/27)
        lord, years = VIM[n % 9]
        yog_lord, yog_years = YOG[(n+3) % 8]
        cases.append({
            'id':label, 'utc':utc,
            'moonSiderealLongitudeDeg':round(moon,12),
            'nakshatraIndex':n,
            'nakshatraElapsedFraction':round(fraction,12),
            'vimshottariLord':lord,
            'vimshottariRemainingYears':round(years*(1-fraction),12),
            'yoginiLord':yog_lord,
            'yoginiRemainingYears':round(yog_years*(1-fraction),12),
            'sourceFlag':actual_flags,
        })
    document = {
        'source':'PySwissEph 2.10.03, MOSEPH (Moshier) + Lahiri sidereal geocentric Moon, UT',
        'yearDays':365.2425,
        'warning':'Independent lunar reference only; Moshier vs Astronomy Engine and ayanamsha implementation can differ. Not certification of APK dates.',
        'cases':cases,
    }
    dest=Path(__file__).with_name('phase372SwissMoonDashaBirthReference.json')
    dest.write_text(json.dumps(document,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(f'{len(cases)} independent Moshier/Lahiri cases written: {dest}')


if __name__=='__main__':
    main()
