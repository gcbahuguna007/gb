#!/usr/bin/env python3
"""Independent classical Hindu sunrise fixture from Swiss Ephemeris.

Reference convention is SE_BIT_HINDU_RISING: geocentric solar-disc centre,
no atmospheric refraction, zero-degree horizon. This deliberately differs
from the *visible* upper-limb sunrise already used by general Panchang UI.
Does not import or execute any application astronomy code.
"""
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
import swisseph as swe

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'src/tests/fixtures/phase375SwissSunriseReferences.json'
OUTPUT = ROOT / 'src/tests/fixtures/phase377SwissHinduSunriseReferences.json'

def julian_day(when):
    hour = when.hour + (when.minute * 60 + when.second + when.microsecond / 1e6) / 3600
    return swe.julday(when.year, when.month, when.day, hour, swe.GREG_CAL)

def hindu_rise_ms(utc_ms, longitude, latitude):
    start = datetime.fromtimestamp(utc_ms / 1000, timezone.utc) - timedelta(hours=12)
    result, times = swe.rise_trans(
        julian_day(start), swe.SUN, swe.CALC_RISE | swe.BIT_HINDU_RISING,
        (longitude, latitude, 0.0), 0.0, 10.0, swe.FLG_MOSEPH
    )
    if result != 0:
        raise RuntimeError('Swiss Hindu sunrise unavailable for provided case')
    return round((times[0] - 2440587.5) * 86_400_000)

def to_ghati_pala_vipala(elapsed_ms):
    # JavaScript Math.round(nonnegative milliseconds / 400).
    rounded_vipalas = (elapsed_ms + 200) // 400
    return [rounded_vipalas // 3600, (rounded_vipalas % 3600) // 60, rounded_vipalas % 60]

cases = json.loads(SOURCE.read_text(encoding='utf-8'))['cases']
output = []
for case in cases:
    today = hindu_rise_ms(case['sunriseUtcMs'], case['longitude'], case['latitude'])
    yesterday = hindu_rise_ms(case['previousSunriseUtcMs'], case['longitude'], case['latitude'])
    birth_ms = case['birthUtcMs']
    before_hindu = birth_ms < today
    reference = yesterday if before_hindu else today
    elapsed = birth_ms - reference
    if elapsed < 0 or elapsed >= 2*86_400_000:
        raise AssertionError('bad Hindu sunrise ordering')
    classical = to_ghati_pala_vipala(elapsed)
    output.append({
        'cityHindi':case['cityHindi'], 'localDate':case['localDate'],
        'timezoneId':case['timezoneId'], 'latitude':case['latitude'],
        'longitude':case['longitude'], 'birthUtcMs':birth_ms,
        'visibleSunriseUtcMs':case['sunriseUtcMs'],
        'hinduSunriseUtcMs':today,
        'previousHinduSunriseUtcMs':yesterday,
        'hinduMinusVisibleSeconds':round((today - case['sunriseUtcMs']) / 1000,3),
        'beforeHinduSunrise':before_hindu,
        'expectedReferenceHinduSunriseUtcMs':reference,
        'expectedElapsedMs':elapsed,
        'expectedGhati':classical[0],
        'expectedPala':classical[1],
        'expectedVipala':classical[2],
    })
assert len(output) == 24
assert all(c['hinduMinusVisibleSeconds'] > 180 for c in output)
assert any(c['beforeHinduSunrise'] for c in output)
assert any(not c['beforeHinduSunrise'] for c in output)
result = {
    'reference':'Swiss Ephemeris 2.10.03 Moshier swe.rise_trans with SE_BIT_HINDU_RISING; geocentric solar center, no refraction',
    'disclaimer':'Independent Swiss reference and pure elapsed-time arithmetic, NOT an Astronomy Engine runtime validation.',
    'count':len(output), 'cases':output,
}
OUTPUT.write_text(json.dumps(result, ensure_ascii=False, indent=2)+'\n',encoding='utf8')
print(f'Phase377 independent Swiss Hindu sunrise: {len(output)}/{len(output)} cases generated')
print('Example Delhi on 2026-11-16:', next(c['hinduMinusVisibleSeconds'] for c in output if c['cityHindi']=='दिल्ली' and c['localDate']=='2026-11-16'))
