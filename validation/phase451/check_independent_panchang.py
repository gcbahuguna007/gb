#!/usr/bin/env python3
"""Optional, offline, independently computed Panchang *validation* (NOT app runtime).

Uses installed pyswisseph Moshier ephemeris; does not download ephemerides or modify app.
Explicit published New Delhi 2026 benchmark moments were manually transcribed for
verification (not copied into the application's calculator). This independent model
is NOT a substitute for running the JS app engine or an Android APK.

Usage: python validation/phase451/check_independent_panchang.py [--json PATH]
Requires pyswisseph. No new npm or Android dependencies.
"""
from __future__ import annotations
import argparse
from datetime import date, datetime, timedelta, timezone
import json
import math
from pathlib import Path
import sys
from zoneinfo import ZoneInfo

try:
    import swisseph as swe
except ImportError:
    sys.exit('NOT_RUN: independent Swiss Ephemeris unavailable; install pyswisseph only in QA environment')

DELHI = (77.2090, 28.6139, 216)  # longitude, latitude, elevation in meters
IST = ZoneInfo('Asia/Kolkata')
FLAGS = swe.FLG_MOSEPH

# All dates/times are published New Delhi values (not hardcoded application outputs).
# Sources: Drik Panchang: https://www.drikpanchang.com/sankranti/sankranti.html?year=2026
INGRESS_2026 = [
    (270, '2026-01-14 15:13'), (300, '2026-02-13 04:14'),
    (330, '2026-03-15 01:08'), (0, '2026-04-14 09:38'),
    (30, '2026-05-15 06:28'), (60, '2026-06-15 12:59'),
    (90, '2026-07-16 23:45'), (120, '2026-08-17 08:04'),
    (150, '2026-09-17 07:58'), (180, '2026-10-17 19:57'),
    (210, '2026-11-16 19:48'), (240, '2026-12-16 10:29'),
]
# Source: https://www.drikpanchang.com/panchang/day-panchang.html?date=06/01/2026
# and:   https://www.drikpanchang.com/panchang/day-panchang.html?date=19/03/2026
PUBLISHED_TITHI_TRANSITIONS = [
    (19, '2026-01-07 06:52', '2026-01-06 Krishna Chaturthi'),
    (30, '2026-03-19 06:52', '2026-03-19 Amavasya ends'),
    (1, '2026-03-20 04:52', '2026-03-19 Pratipada ends'),
]

def jd(dt: datetime) -> float:
    dt = dt.astimezone(timezone.utc)
    return swe.julday(dt.year, dt.month, dt.day,
                      (dt.hour * 3600 + dt.minute * 60 + dt.second + dt.microsecond / 1_000_000)/3600)

def from_jd(j: float) -> datetime:
    year, month, day, hour = swe.revjul(j)
    return datetime(year, month, day, tzinfo=timezone.utc) + timedelta(hours=hour)

def solar_sidereal(j: float) -> float:
    return swe.calc_ut(j, swe.SUN, FLAGS | swe.FLG_SIDEREAL)[0][0]

def phase(j: float) -> float:
    moon = swe.calc_ut(j, swe.MOON, FLAGS)[0][0]
    sun = swe.calc_ut(j, swe.SUN, FLAGS)[0][0]
    return (moon - sun) % 360

def signed_diff(value: float, target: float) -> float:
    return (value - target + 180) % 360 - 180

def root_between(start: float, end: float, target: float, longitude) -> float:
    left = start
    right = end
    fleft = signed_diff(longitude(left), target)
    fright = signed_diff(longitude(right), target)
    if fleft * fright > 0 or abs(fleft-fright) > 180:
        raise ValueError('Independent boundary not bracketed')
    for _ in range(45):
        mid = (left + right) / 2
        fm = signed_diff(longitude(mid), target)
        if fleft * fm <= 0:
            right = mid
        else:
            left, fleft = mid, fm
    return (left + right) / 2

def root_near(local_reference: str, target: float, longitude) -> datetime:
    center = datetime.strptime(local_reference,'%Y-%m-%d %H:%M').replace(tzinfo=IST)
    start = jd(center-timedelta(days=1))
    end = jd(center+timedelta(days=1))
    return from_jd(root_between(start, end, target, longitude))

def sunrise(day: date) -> datetime:
    start = datetime.combine(day, datetime.min.time(), IST)
    code, ret = swe.rise_trans(jd(start), swe.SUN, swe.CALC_RISE | swe.BIT_DISC_CENTER,
                               DELHI, 0, 0, FLAGS)
    if code != 0:
        raise ValueError(f'Sunrise absent on {day}')
    found = from_jd(ret[0])
    if found.astimezone(IST).date() != day:
        raise ValueError(f'No observed sunrise on {day}')
    return found

def sunrise_tithi(day: date) -> tuple[int, datetime]:
    sr = sunrise(day)
    return (int(phase(jd(sr)) // 12)+1, sr)

def test_independent() -> dict:
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    ingress = []
    for target, expected in INGRESS_2026:
        actual = root_near(expected, target, solar_sidereal).astimezone(IST)
        exp = datetime.strptime(expected,'%Y-%m-%d %H:%M').replace(tzinfo=IST)
        delta = round(abs((actual-exp).total_seconds())/60, 2)
        ingress.append({'target_sidereal_degrees':target,'published':expected,
                        'independent':actual.strftime('%Y-%m-%d %H:%M'),
                        'abs_difference_minutes':delta,
                        'date_matches':actual.date() == exp.date(),
                        'within_20_min':delta <= 20})

    transitions=[]
    for number, expected, description in PUBLISHED_TITHI_TRANSITIONS:
        actual = root_near(expected, number*12 % 360, phase).astimezone(IST)
        exp = datetime.strptime(expected,'%Y-%m-%d %H:%M').replace(tzinfo=IST)
        delta = round(abs((actual-exp).total_seconds())/60, 2)
        transitions.append({'kind':description,'published':expected,
                            'independent':actual.strftime('%Y-%m-%d %H:%M'),
                            'abs_difference_minutes':delta,
                            'within_20_min':delta <= 20})

    edge_days={}
    for dt in ['2026-01-06','2026-01-07','2026-01-09','2026-01-10',
               '2026-03-18','2026-03-19','2026-03-20',
               '2026-11-09','2026-11-10','2026-11-11']:
        day=date.fromisoformat(dt)
        t,sr=sunrise_tithi(day)
        edge_days[dt]={'tithi_index':t,'sunrise':sr.astimezone(IST).strftime('%H:%M')}
    # Krishna Chaturthi (19) is skipped at sunrise between Jan 06 and Jan 07.
    kshaya=(edge_days['2026-01-06']['tithi_index']==18 and
            edge_days['2026-01-07']['tithi_index']==20)
    # Krishna Ashtami (22) is present at both Jan 09 and Jan 10 sunrises.
    vriddhi=(edge_days['2026-01-09']['tithi_index']==22 and
             edge_days['2026-01-10']['tithi_index']==22)
    # New year is a FESTIVAL decision based on presence of tithi during day;
    # March 19 sunrise is Amavasya, Pratipada begins after sunrise.
    march_boundary=(edge_days['2026-03-19']['tithi_index']==30 and
                    edge_days['2026-03-20']['tithi_index']==2)
    gujarati_boundary=(edge_days['2026-11-09']['tithi_index']==30 and
                       edge_days['2026-11-10']['tithi_index']==1)
    zone=ZoneInfo('America/New_York')
    def local_day_hours(day: date):
        start=datetime.combine(day,datetime.min.time(),zone)
        finish=datetime.combine(day+timedelta(days=1),datetime.min.time(),zone)
        return (finish.astimezone(timezone.utc)-start.astimezone(timezone.utc)).total_seconds()/3600
    dst={'spring_transition_hours':local_day_hours(date(2026,3,8)),
         'autumn_transition_hours':local_day_hours(date(2026,11,1))}
    return {'implementation':'Independent Swiss Ephemeris Moshier, Lahiri sidereal + topocentric solar centre sunrise',
            'location':'New Delhi, India 28.6139N 77.2090E Asia/Kolkata',
            'published_source':'https://www.drikpanchang.com/sankranti/sankranti.html?year=2026',
            'ingress':ingress,'tithi_transitions':transitions,
            'edge_sunrise_tithis':edge_days,
            'edge_checks':{'kshaya_jan06':kshaya,'vriddhi_jan09_jan10':vriddhi,
                           'chaitradi_not_sunrise_pratipada':march_boundary,
                           'gujarati_kartikadi_sunrise_pratipada':gujarati_boundary},
            'dst':dst,
            'pass': all(x['date_matches'] and x['within_20_min'] for x in ingress)
                    and all(x['within_20_min'] for x in transitions)
                    and all([kshaya,vriddhi,march_boundary,gujarati_boundary])
                    and dst['spring_transition_hours']==23
                    and dst['autumn_transition_hours']==25,
            'limitations':[
                'Runs independent Swiss model, NOT original JS astronomy engine.',
                '20-minute benchmark tolerance accommodates differing lunar/solar models; not minute-exact agreement.',
                'Festival observance and all four regional solar traditions require city-specific independent calendar verification.',
                'Android APK, Airplane Mode, hardware Back are not assessed by this script.'
            ]}

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--json',default=None)
    args=ap.parse_args()
    report=test_independent()
    if args.json:
        dest=Path(args.json); dest.parent.mkdir(parents=True,exist_ok=True)
        dest.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({k:report[k] for k in ['pass','edge_checks','dst']},ensure_ascii=False,indent=2))
    for v in report['ingress']:
        print('INGRESS',v['target_sidereal_degrees'],v['published'],v['independent'],v['abs_difference_minutes'],'min')
    for v in report['tithi_transitions']:
        print('TITHI',v['kind'],v['published'],v['independent'],v['abs_difference_minutes'],'min')
    sys.exit(0 if report['pass'] else 1)

if __name__=='__main__': main()
