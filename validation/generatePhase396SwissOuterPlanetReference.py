#!/usr/bin/env python3
"""Independent Swiss Ephemeris 2.10.03 / Moshier fixtures for Phase396.

No Astronomy Engine or application code is imported; production app runtime is
verified separately by its TypeScript test when npm dependencies are available.
"""
import datetime as dt
import json
from pathlib import Path
import swisseph as swe

HERE = Path(__file__).resolve().parent
OLD = json.loads((HERE / 'phase391SwissOuterPlanetReference.json').read_text())
swe.set_sid_mode(swe.SIDM_LAHIRI)
FLAGS = swe.FLG_MOSEPH | swe.FLG_SPEED
SID_FLAGS = FLAGS | swe.FLG_SIDEREAL
BODIES = {'uranus': swe.URANUS, 'neptune': swe.NEPTUNE, 'pluto': swe.PLUTO}
EPOCH = dt.datetime(2000, 1, 1, 12, tzinfo=dt.timezone.utc)


def iso_for_jd(jd):
    return (EPOCH + dt.timedelta(days=jd - 2451545)).isoformat(timespec='seconds').replace('+00:00', 'Z')


def jd_for_iso(iso):
    value = dt.datetime.fromisoformat(iso.replace('Z', '+00:00'))
    return swe.julday(value.year, value.month, value.day, value.hour + value.minute / 60 + value.second / 3600 + value.microsecond / 3600000000)


def speed(jd, body):
    return swe.calc_ut(jd, body, SID_FLAGS)[0][3]


def find_stations(body):
    begin = swe.julday(2020, 1, 1)
    prev_jd, prev_speed = begin, speed(begin, body)
    found = []
    for days in range(3, 4 * 365, 3):
        jd = begin + days
        s = speed(jd, body)
        if s * prev_speed < 0:
            left, right = prev_jd, jd
            for _ in range(48):
                middle = (left + right) / 2
                if speed(left, body) * speed(middle, body) <= 0:
                    right = middle
                else:
                    left = middle
            found.append((left + right) / 2)
            if len(found) == 2:
                return found
        prev_jd, prev_speed = jd, s
    raise AssertionError('Missing two station roots')


def observation(jd, body):
    tropical, returned = swe.calc_ut(jd, body, FLAGS)
    if not returned & swe.FLG_MOSEPH:
        raise AssertionError('Swiss backend is not Moshier')
    tilt, _ = swe.calc_ut(jd, swe.ECL_NUT)
    mean_ayanamsha = swe.get_ayanamsa_ut(jd)
    return dict(tropicalLongitudeDeg=tropical[0], tropicalLatitudeDeg=tropical[1],
                apparentAyanamshaDeg=mean_ayanamsha + tilt[2])


def result(iso, name, source):
    jd = jd_for_iso(iso)
    body = BODIES[name]
    center = observation(jd, body)
    short_minus = observation(jd - .005, body)
    short_plus = observation(jd + .005, body)
    wide_minus = observation(jd - .05, body)
    wide_plus = observation(jd + .05, body)
    sidereal, returned = swe.calc_ut(jd, body, SID_FLAGS)
    if not (returned & swe.FLG_SIDEREAL and returned & swe.FLG_MOSEPH):
        raise AssertionError('Reference not sidereal Moshier')
    # Check fixture consistency against independent Swiss tropical input.
    calculated = (center['tropicalLongitudeDeg'] - center['apparentAyanamshaDeg']) % 360
    assert abs((calculated - sidereal[0] + 540) % 360 - 180) < 0.000002
    assert abs(center['tropicalLatitudeDeg'] - sidereal[1]) < 0.000002
    return dict(utc=iso, planet=name, source=source, center=center,
                samples=dict(minusShort=short_minus, plusShort=short_plus,
                             minusWide=wide_minus, plusWide=wide_plus,
                             shortHalfIntervalDays=.005, wideHalfIntervalDays=.05),
                swiss=dict(siderealLongitudeDeg=sidereal[0], siderealLatitudeDeg=sidereal[1],
                           siderealSpeedDegPerDay=sidereal[3]))


cases = [result(case['utc'], name, 'Phase391 four epochs')
         for case in OLD['cases'] for name in BODIES]
for name, body in BODIES.items():
    for station in find_stations(body):
        for offset in [-1, 0, 1]:
            cases.append(result(iso_for_jd(station + offset), name, 'Swiss detected station ±1 day'))

assert len(cases) == 30
output = dict(phase=396, source='Independent Swiss Ephemeris 2.10.03 Moshier (pyswisseph)',
              sidereal='SIDM_LAHIRI', referenceOnly=True,
              appRuntimeVerified=False, note='Fixtures not a passing production Astronomy Engine test',
              caseCount=len(cases), cases=cases)
path = HERE / 'phase396SwissOuterPlanetReference.json'
path.write_text(json.dumps(output, indent=2, ensure_ascii=False) + '\n')
print(f'Swiss reference fixture written: {len(cases)} planet-epochs, {path.stat().st_size} bytes')
