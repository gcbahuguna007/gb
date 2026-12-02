/** NASA GSFC Five Millennium Eclipse Catalog independent 50-event sample.
 * Source lunar https://eclipse.gsfc.nasa.gov/LEcat5/LE2001-2100.html
 * Source solar https://eclipse.gsfc.nasa.gov/SEcat5/SE2001-2100.html
 * Dates represent catalog TD (Terrestrial Dynamical Time = TT), NOT UTC.
 * Convert by subtracting catalog Delta-T seconds for approximate UT1; UTC≈UT1.
 * Catalog's greatest eclipse is not always the same physical instant as the
 * astronomy-engine global peak definition. Do not assert second-level agreement
 * unless reference geometry and time scales are matched.
 */
export type NasaEclipseReference = {catalog:string;domain:'solar'|'lunar';kind:'total'|'partial'|'penumbral'|'annular';td:string;deltaTSeconds:number};
export const NASA_ECLIPSE_REFERENCES:readonly NasaEclipseReference[] = [
  {catalog:'09654',domain:'lunar',kind:'penumbral',td:'2002-05-26T12:04:26',deltaTSeconds:64},
  {catalog:'09655',domain:'lunar',kind:'penumbral',td:'2002-06-24T21:28:13',deltaTSeconds:64},
  {catalog:'09656',domain:'lunar',kind:'penumbral',td:'2002-11-20T01:47:40',deltaTSeconds:64},
  {catalog:'09514',domain:'solar',kind:'total',td:'2002-12-04T07:32:16',deltaTSeconds:64},
  {catalog:'09657',domain:'lunar',kind:'total',td:'2003-05-16T03:41:13',deltaTSeconds:64},
  {catalog:'09515',domain:'solar',kind:'annular',td:'2003-05-31T04:09:22',deltaTSeconds:64},
  {catalog:'09658',domain:'lunar',kind:'total',td:'2003-11-09T01:19:38',deltaTSeconds:64},
  {catalog:'09516',domain:'solar',kind:'total',td:'2003-11-23T22:50:22',deltaTSeconds:64},
  {catalog:'09659',domain:'lunar',kind:'total',td:'2004-05-04T20:31:17',deltaTSeconds:65},
  {catalog:'09660',domain:'lunar',kind:'total',td:'2004-10-28T03:05:11',deltaTSeconds:65},
  {catalog:'09661',domain:'lunar',kind:'penumbral',td:'2005-04-24T09:55:55',deltaTSeconds:65},
  {catalog:'09662',domain:'lunar',kind:'partial',td:'2005-10-17T12:04:27',deltaTSeconds:65},
  {catalog:'09663',domain:'lunar',kind:'penumbral',td:'2006-03-14T23:48:34',deltaTSeconds:65},
  {catalog:'09664',domain:'lunar',kind:'partial',td:'2006-09-07T18:52:25',deltaTSeconds:65},
  {catalog:'09665',domain:'lunar',kind:'total',td:'2007-03-03T23:21:59',deltaTSeconds:65},
  {catalog:'09523',domain:'solar',kind:'partial',td:'2007-03-19T02:32:57',deltaTSeconds:65},
  {catalog:'09524',domain:'solar',kind:'partial',td:'2007-09-11T12:32:24',deltaTSeconds:66},
  {catalog:'09525',domain:'solar',kind:'annular',td:'2008-02-07T03:56:10',deltaTSeconds:66},
  {catalog:'09526',domain:'solar',kind:'total',td:'2008-08-01T10:22:12',deltaTSeconds:66},
  {catalog:'09527',domain:'solar',kind:'annular',td:'2009-01-26T07:59:45',deltaTSeconds:66},
  {catalog:'09528',domain:'solar',kind:'total',td:'2009-07-22T02:36:25',deltaTSeconds:66},
  {catalog:'09672',domain:'lunar',kind:'partial',td:'2009-12-31T19:23:46',deltaTSeconds:67},
  {catalog:'09529',domain:'solar',kind:'annular',td:'2010-01-15T07:07:39',deltaTSeconds:67},
  {catalog:'09673',domain:'lunar',kind:'partial',td:'2010-06-26T11:39:34',deltaTSeconds:67},
  {catalog:'09530',domain:'solar',kind:'total',td:'2010-07-11T19:34:38',deltaTSeconds:67},
  {catalog:'09674',domain:'lunar',kind:'total',td:'2010-12-21T08:18:04',deltaTSeconds:67},
  {catalog:'09531',domain:'solar',kind:'partial',td:'2011-01-04T08:51:42',deltaTSeconds:67},
  {catalog:'09679',domain:'lunar',kind:'partial',td:'2013-04-25T20:08:38',deltaTSeconds:68},
  {catalog:'09682',domain:'lunar',kind:'total',td:'2014-04-15T07:46:48',deltaTSeconds:69},
  {catalog:'09539',domain:'solar',kind:'annular',td:'2014-04-29T06:04:33',deltaTSeconds:69},
  {catalog:'09683',domain:'lunar',kind:'total',td:'2014-10-08T10:55:44',deltaTSeconds:69},
  {catalog:'09540',domain:'solar',kind:'partial',td:'2014-10-23T21:45:39',deltaTSeconds:69},
  {catalog:'09541',domain:'solar',kind:'total',td:'2015-03-20T09:46:47',deltaTSeconds:69},
  {catalog:'09542',domain:'solar',kind:'partial',td:'2015-09-13T06:55:19',deltaTSeconds:69},
  {catalog:'09689',domain:'lunar',kind:'partial',td:'2017-08-07T18:21:38',deltaTSeconds:70},
  {catalog:'09690',domain:'lunar',kind:'total',td:'2018-01-31T13:31:00',deltaTSeconds:71},
  {catalog:'09691',domain:'lunar',kind:'total',td:'2018-07-27T20:22:54',deltaTSeconds:71},
  {catalog:'09551',domain:'solar',kind:'total',td:'2019-07-02T19:24:07',deltaTSeconds:71},
  {catalog:'09552',domain:'solar',kind:'annular',td:'2019-12-26T05:18:53',deltaTSeconds:72},
  {catalog:'09699',domain:'lunar',kind:'partial',td:'2021-11-19T09:04:06',deltaTSeconds:73},
  {catalog:'09556',domain:'solar',kind:'total',td:'2021-12-04T07:34:38',deltaTSeconds:73},
  {catalog:'09560',domain:'solar',kind:'annular',td:'2023-10-14T18:00:41',deltaTSeconds:74},
  {catalog:'09561',domain:'solar',kind:'total',td:'2024-04-08T18:18:29',deltaTSeconds:74},
  {catalog:'09705',domain:'lunar',kind:'partial',td:'2024-09-18T02:45:25',deltaTSeconds:74},
  {catalog:'09562',domain:'solar',kind:'annular',td:'2024-10-02T18:46:13',deltaTSeconds:74},
  {catalog:'09709',domain:'lunar',kind:'partial',td:'2026-08-28T04:14:04',deltaTSeconds:75},
  {catalog:'09567',domain:'solar',kind:'annular',td:'2027-02-06T16:00:48',deltaTSeconds:76},
  {catalog:'09568',domain:'solar',kind:'total',td:'2027-08-02T10:07:50',deltaTSeconds:76},
  {catalog:'09713',domain:'lunar',kind:'partial',td:'2028-01-12T04:14:13',deltaTSeconds:76},
  {catalog:'09569',domain:'solar',kind:'annular',td:'2028-01-26T15:08:59',deltaTSeconds:76},
];
