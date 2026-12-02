"""Independent Swiss Ephemeris (Moshier) geocentric apparent ecliptic/equatorial Ayana geometry.
Run locally with pyswisseph; no Swiss ephemeris binary is distributed here.
"""
import json
from datetime import datetime, timezone
from pathlib import Path
import swisseph as swe

planet_ids = [('sun',swe.SUN),('moon',swe.MOON),('mars',swe.MARS),('mercury',swe.MERCURY),('jupiter',swe.JUPITER),('venus',swe.VENUS),('saturn',swe.SATURN)]
dates = ['1900-01-01T12:00:00Z','1980-06-21T00:00:00Z','2000-01-01T12:00:00Z','2010-10-15T06:30:00Z','2026-04-01T12:00:00Z','2080-09-22T18:00:00Z']
rows = []
for stamp in dates:
  dt = datetime.fromisoformat(stamp.replace('Z','+00:00'))
  jd = swe.julday(dt.year,dt.month,dt.day,dt.hour+dt.minute/60+dt.second/3600)
  tilt,_=swe.calc_ut(jd,swe.ECL_NUT,swe.FLG_MOSEPH)
  obliquity,mean_obliquity,dpsi = tilt[:3]
  for name,body in planet_ids:
    ecliptic,_=swe.calc_ut(jd,body,swe.FLG_MOSEPH)
    equatorial,_=swe.calc_ut(jd,body,swe.FLG_MOSEPH|swe.FLG_EQUATORIAL)
    lam,lat=ecliptic[:2]
    rows.append(dict(utc=stamp,planetId=name,julianDay=jd,apparentTropicalLongitude=lam,eclipticLatitude=lat,trueObliquityDegrees=obliquity,nutationLongitudeDegrees=dpsi,swissDeclinationDegrees=equatorial[1]))
result={'origin':'pyswisseph '+swe.version+' / Swiss Ephemeris Moshier backend', 'frame':'Apparent geocentric ecliptic longitude & latitude and apparent equatorial declination, true equinox of date', 'referenceCount':len(rows),'fixtures':rows}
path=Path(__file__).with_name('phase399SwissAyanaReference.json')
path.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
print(path, len(rows))
