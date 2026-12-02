import React from 'react';
import { Kundli46PageData, buildHousePlanetsMap, buildBhavaPlanetsMap, GRAHA_ABBR } from '../engine/kundli46PageEngine.ts';
import { buildVimshottariAppendix } from '../engine/vimshottariAppendix.mjs';
import { NorthIndianSmallChart, SudarshanChakraSvg, ShadbalaBarChartSvg } from './Kundli46SvgCharts.tsx';
import { ZODIAC_SIGNS } from '../engine/astronomy.ts';
import type { LagnaExtrasPoint } from '../engine/lagnaExtrasEngine.ts';
import { getVargaSignIndex, isVerifiedVarga } from '../engine/vargaEngine.ts';
import { formatPdfCoordinate, lagnaNakshatraPada } from '../engine/pdfPrintDisplayUtils.mjs';
import { KUNDLI_COVER_GANESHA_URL, KUNDLI_COVER_GANESHA_ALT, KUNDLI_PDF_WATERMARK_OPACITY } from '../engine/kundliPdfCoverAssets.ts';

interface PageProps {
  data: Kundli46PageData;
  pageNumber: number;
  totalPages?: number;
  visibleExtraPoints?: readonly LagnaExtrasPoint[];
}

/**
 * Standard Header Component for active pages 2 to 18
 */
const PageHeader: React.FC<{ personName: string; pageTitle: string; subtitle?: string }> = ({
  personName,
  pageTitle,
  subtitle
}) => (
  <div className="w-full border-b border-[#E2ECE8] pb-1.5 mb-2.5">
    <div className="flex items-center justify-between text-xs text-[#832729] font-bold">
      <span className="tracking-wider uppercase">{personName}</span>
      <div className="flex items-center gap-1.5">
        <span className="text-sm font-black text-[#DC2626]">ॐ</span>
      </div>
      <span className="text-[12px]">{pageTitle}</span>
    </div>
    {subtitle && (
      <div className="text-center text-[10.5px] text-[#4A6B68] font-bold mt-0.5">
        {subtitle}
      </div>
    )}
  </div>
);

/**
 * Standard Footer Component for active pages 2 to 18
 */
const PageFooter: React.FC<{ pageNumber: number }> = ({ pageNumber }) => (
  <div className="w-full border-t border-[#E2ECE8] pt-1 mt-auto flex items-center justify-between text-[9.5px] text-gray-500 font-semibold">
    <span>Jyotishacharya Ganesh Bahuguna • Vedic Astrology & Karmkand System</span>
    <span>Page • {pageNumber}</span>
  </div>
);

/**
 * Top Info Box for Vargas & Divisional Chart pages
 */
const TopBirthInfoBox: React.FC<{ data: Kundli46PageData }> = ({ data }) => {
  const { input, formattedDate, formattedTime, planets, ascendant, panchangVivaran } = data;
  const tzHours = Number.isFinite(input.city.timezone) ? input.city.timezone : 0;
  const tzTotalMinutes = Math.round(Math.abs(tzHours) * 60);
  const timezoneLabel = `${tzHours >= 0 ? '+' : '-'}${String(Math.floor(tzTotalMinutes / 60)).padStart(2,'0')}:${String(tzTotalMinutes % 60).padStart(2,'0')}`;
  const ishtakala = panchangVivaran?.panchangadiFields?.find(f => f.key === 'ishtakala')?.displayValue || '—';
  const sunrise = panchangVivaran?.panchangadiFields?.find(f => f.key === 'sunrise')?.displayValue || '—';
  const sunset = panchangVivaran?.panchangadiFields?.find(f => f.key === 'sunset')?.displayValue || '—';

  return (
    <div className="w-full bg-[#FCFDFD] border border-[#E2ECE8] rounded-lg p-2 mb-2 grid grid-cols-3 gap-2 text-[10px]">
      <div>
        <div><strong className="text-gray-700">दिनांक/समय:</strong> {formattedDate} {input.birthTime}</div>
        <div><strong className="text-gray-700">शहर:</strong> {input.city.hindiName || input.cityName || input.city.name}</div>
        <div><strong className="text-gray-700">देश:</strong> {input.city.country || '—'}</div>
      </div>
      <div>
        <div><strong className="text-gray-700">समयक्षेत्र:</strong> {timezoneLabel} (मानक)</div>
        <div><strong className="text-gray-700">रेखांश:</strong> {formatPdfCoordinate(input.city.longitude, 'longitude')}</div>
        <div><strong className="text-gray-700">अक्षांश:</strong> {formatPdfCoordinate(input.city.latitude, 'latitude')}</div>
      </div>
      <div>
        <div><strong className="text-gray-700">इष्टकाल:</strong> {ishtakala}</div>
        <div><strong className="text-gray-700">सूर्योदय:</strong> {sunrise} | <strong className="text-gray-700">सूर्यास्त:</strong> {sunset}</div>
        <div><strong className="text-gray-700">अयनांश:</strong> {input.ayanamsha || 'Lahiri'}</div>
      </div>
    </div>
  );
};

export const Kundli46PageRenderer: React.FC<PageProps> = ({ data, pageNumber, visibleExtraPoints = [] }) => {
  const { input, formattedDate, formattedTime, planets, ascendant, panchangVivaran, shadbala, bhavaBala, ashtakavarga, kpAnalysis, vimshottariDasha, yoginiDasha, sripatiCusps } = data;
  const personName = input.personName || 'जातक';
  const moon = planets.find(p => p.name === 'Moon') || planets[1];
  const sun = planets.find(p => p.name === 'Sun') || planets[0];

  // Extras are SVG labels only; verified divisional sign placement, never Varga/Shadbala input.
  const extraAtDivision = (div: number) => {
    if (div !== 1 && !isVerifiedVarga(div)) return [];
    try {
      return visibleExtraPoints.map(point => {
        const signIndex = div === 1 ? point.signIndex : getVargaSignIndex(point.longitude, div);
        return { ...point, name: point.customChartLabel || point.hindiName, signIndex,
          signName: ZODIAC_SIGNS[signIndex].name, signHindiName: ZODIAC_SIGNS[signIndex].hindiName,
          degFormatted: div === 1 ? point.degFormatted : '' // Dn degree is not derived from a sign index
        };
      });
    } catch { return []; }
  };
  // Helper to create planets map for any divisional chart
  const getVargaMap = (div: number) => {
    const vc = data.vargaChartsMap[`D${div}`];
    if (vc) {
      const extras = extraAtDivision(div);
      return {
        ascSign: vc.ascendant.signIndex,
        // The original nine-graha varga calculations remain untouched.
        map: buildHousePlanetsMap(vc.ascendant.signIndex, [...vc.planets, ...extras]),
        extras
      };
    }
    // A missing D-chart must never silently duplicate D1 and claim to be D9/D60.
    return null;
  };

  // Base A4 Frame wrapper
  const frameClass = "kundli-document-page w-full max-w-[794px] min-h-[1123px] mx-auto bg-white border-2 border-[#D94B4B] rounded-2xl p-5 sm:p-7 flex flex-col justify-between shadow-md print:shadow-none print:border-[#D94B4B] print:m-0 print:p-6 print:rounded-none text-[#163B39] font-devanagari relative overflow-hidden my-4";
  // Owner-certified Kundli PDF policy: cover unmarked, page 2 onward logo.
  // Other reports still respect the global user watermark settings.
  const pageWatermarkStyle = {
    '--brand-print-opacity': KUNDLI_PDF_WATERMARK_OPACITY
  } as React.CSSProperties;

  // PAGE 1: TITLE / COVER PAGE
  if (pageNumber === 1) {
    return (
      <div className={frameClass} style={pageWatermarkStyle} data-brand-cover-page="true">
        <div className="text-center pt-8 space-y-3">
          <h1 className="text-3xl sm:text-4xl font-black text-[#832729] tracking-wider uppercase">
            {personName}
          </h1>
          <p className="text-sm sm:text-base font-bold text-[#4A6B68]">
            {formattedDate} * {formattedTime} * {input.city.hindiName || input.cityName || input.city.name}, {input.city.country || '—'}
          </p>
        </div>

        {/* Center: Lord Ganesha Image / Sacred Icon */}
        <div className="absolute inset-0 pointer-events-none" data-testid="jgb-cover-centered-image-container">
          <img
            data-testid="jgb-first-page-ganesha"
            src={KUNDLI_COVER_GANESHA_URL}
            alt={KUNDLI_COVER_GANESHA_ALT}
            className="absolute object-contain"
            style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: 'min(72%, 430px)', height: 'auto', maxHeight: '430px' }}
          />
          <div className="absolute inset-x-3 text-center text-xs font-black text-[#832729] tracking-widest uppercase" style={{ top: 'calc(50% + 230px)' }}>
            वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ । निर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा ॥
          </div>
        </div>

        {/* Bottom Courtesy Section */}
        <div className="text-center pb-6 space-y-1">
          <span className="text-xs font-bold text-gray-500 block">सौजन्य</span>
          <h2 className="text-xl sm:text-2xl font-black text-[#0F766E] tracking-tight">
            {input.branding?.acharyaName || 'ACHARYA GANESH BAHUGUNA'}
          </h2>
          {input.branding?.designation && <p className="text-xs font-extrabold text-[#163B39]">{input.branding.designation}</p>}
          {(input.branding?.organization || input.branding?.locationLine) && <p className="text-xs font-bold text-[#4A6B68]">{[input.branding.organization, input.branding.locationLine].filter(Boolean).join(' • ')}</p>}
          {input.branding?.phone && <p className="text-xs font-black text-[#0F766E]">PH. {input.branding.phone}</p>}
          <p className="text-[11px] text-gray-500 pt-2 font-mono">दिनांक: {formattedDate}</p>
        </div>

        <PageFooter pageNumber={1} />
      </div>
    );
  }

  // PAGE 2: BIRTH DETAILS & JANMAKALIN PANCHANGADI
  if (pageNumber === 2) {
    const avFields = panchangVivaran?.avakahadaFields || [];
    const panFields = panchangVivaran?.panchangadiFields || [];
    const bioFields = panchangVivaran?.bioFields || [];

    return (
      <div className={frameClass}>
        <PageHeader personName={personName} pageTitle="जन्म विवरण व जन्मकालीन पंचांगादि" />
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[10.5px] leading-relaxed">
          {/* Left Column: Birth & Avakahada */}
          <div className="space-y-2.5">
            <div className="bg-[#FAFDFB] border border-[#E2ECE8] rounded-lg p-2.5">
              <h4 className="font-black text-[#832729] border-b border-[#E2ECE8] pb-1 text-center">जन्म विवरण</h4>
              <table className="w-full mt-1">
                <tbody>
                  {bioFields.map((f, idx) => (
                    <tr key={`bio-${f.key}-${idx}`} className="border-b border-[#F0F5F3]">
                      <td className="py-0.5 text-gray-600 font-bold">{f.labelHindi}:</td>
                      <td className="py-0.5 font-bold text-right text-[#163B39]">{f.displayValue}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {input.familyDetails && (
              <div className="bg-[#FAFDFB] border border-[#E2ECE8] rounded-lg p-2.5">
                <h4 className="font-black text-[#832729] border-b border-[#E2ECE8] pb-1 text-center">पारिवारिक विवरण</h4>
                <table className="w-full mt-1">
                  <tbody>
                    <tr><td className="py-0.5 text-gray-600 font-bold">दादा का नाम:</td><td className="py-0.5 font-bold text-right">{input.familyDetails.grandfatherName || '—'}</td></tr>
                    <tr><td className="py-0.5 text-gray-600 font-bold">पिता का नाम:</td><td className="py-0.5 font-bold text-right">{input.familyDetails.fatherName || '—'}</td></tr>
                    <tr><td className="py-0.5 text-gray-600 font-bold">माता का नाम:</td><td className="py-0.5 font-bold text-right">{input.familyDetails.motherName || '—'}</td></tr>
                    <tr><td className="py-0.5 text-gray-600 font-bold">जाति:</td><td className="py-0.5 font-bold text-right">{input.familyDetails.caste || '—'}</td></tr>
                    <tr><td className="py-0.5 text-gray-600 font-bold">गोत्र:</td><td className="py-0.5 font-bold text-right">{input.familyDetails.gotra || '—'}</td></tr>
                  </tbody>
                </table>
              </div>
            )}

            <div className="bg-[#FAFDFB] border border-[#E2ECE8] rounded-lg p-2.5">
              <h4 className="font-black text-[#832729] border-b border-[#E2ECE8] pb-1 text-center">अवकहड़ा चक्र</h4>
              <table className="w-full mt-1">
                <tbody>
                  {avFields.map((f, idx) => (
                    <tr key={`av-${f.key}-${idx}`} className="border-b border-[#F0F5F3]">
                      <td className="py-0.5 text-gray-600 font-bold">{f.labelHindi}:</td>
                      <td className="py-0.5 font-bold text-right text-[#0F766E]">{f.displayValue}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right Column: Panchangadi */}
          <div className="bg-[#FAFDFB] border border-[#E2ECE8] rounded-lg p-2.5">
            <h4 className="font-black text-[#832729] border-b border-[#E2ECE8] pb-1 text-center">जन्मकालीन पंचांगादि</h4>
            <table className="w-full mt-1">
              <tbody>
                {panFields.map((f, idx) => (
                  <tr key={`pan-${f.key}-${idx}`} className="border-b border-[#F0F5F3]">
                    <td className="py-0.5 text-gray-600 font-bold">{f.labelHindi}:</td>
                    <td className="py-0.5 font-bold text-right text-[#163B39]">{f.displayValue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <PageFooter pageNumber={2} />
      </div>
    );
  }

  // PAGE 3: BIRTH KUNDLI, MOON, NAVAMSHA & PLANETARY POSITIONS TABLE
  if (pageNumber === 3) {
    const d1Map = buildHousePlanetsMap(ascendant.signIndex, [...planets, ...extraAtDivision(1)], ascendant.degFormatted);
    const moonMap = buildHousePlanetsMap(moon.signIndex, [...planets, ...extraAtDivision(1)]);
    const d9 = getVargaMap(9);

    return (
      <div className={frameClass}>
        <PageHeader
          personName={personName}
          pageTitle="जन्म कुण्डली"
          subtitle={`${formattedDate} * ${panchangVivaran?.panchangadiFields?.find(f => f.key === 'vara')?.displayValue || '—'} * ${formattedTime}`}
        />

        {/* Top: Large D1 Chart */}
        <div className="w-full max-w-[340px] mx-auto my-1">
          <NorthIndianSmallChart
            ascendantSignIndex={ascendant.signIndex}
            planetsByHouse={d1Map}
            width={330}
            height={330}
          />
        </div>

        {/* Middle: 2 Small Charts (Chandra + Navamsha) */}
        <div className="grid grid-cols-2 gap-3 max-w-[480px] mx-auto my-1">
          <NorthIndianSmallChart
            ascendantSignIndex={moon.signIndex}
            planetsByHouse={moonMap}
            title="चन्द्र कुण्डली"
            width={210}
            height={210}
          />
          {d9 ? <div className="min-w-0 flex flex-col items-center">
            <NorthIndianSmallChart
              ascendantSignIndex={d9.ascSign}
              planetsByHouse={d9.map}
              title="नवांश कुण्डली"
              width={210}
              height={210}
            />
            {d9.extras.length > 0 && <p data-testid="pdf-d9-extra-legend" className="w-full text-center text-[8px] leading-tight break-words text-[#4A6B68]">
              अतिरिक्त (D9 राशि): {d9.extras.map(point => `${point.hindiName}–${point.signHindiName}`).join(' · ')}
            </p>}
          </div> : <div className="rounded-lg border border-dashed border-amber-300 p-4 text-center text-xs" role="note">नवांश (D9) गणना उपलब्ध नहीं है</div>}
        </div>

        {/* Bottom: Detailed Planetary Table */}
        <div className="w-full overflow-x-auto mt-2">
          <table className="w-full text-center text-[9.5px] border-collapse border border-[#E2ECE8]">
            <thead>
              <tr className="bg-[#FEF2F2] text-[#832729] font-black border-b border-[#E2ECE8]">
                <th className="p-1">ग्रह</th>
                <th className="p-1">व/अ</th>
                <th className="p-1">राशि</th>
                <th className="p-1">अंश</th>
                <th className="p-1">गति</th>
                <th className="p-1">नक्षत्र</th>
                <th className="p-1">पद</th>
                <th className="p-1">रा.स्वा.</th>
                <th className="p-1">न.स्वा.</th>
                <th className="p-1">उप स्वा.</th>
                <th className="p-1">उप-उप</th>
                <th className="p-1">शुभा-शुभ</th>
                <th className="p-1">षड्बल</th>
              </tr>
            </thead>
            <tbody>
              {/* Lagna row */}
              <tr className="border-b border-[#E2ECE8] bg-white font-bold">
                <td className="p-1 text-[#15803D]">लग्न</td>
                <td className="p-1">—</td>
                <td className="p-1">{ascendant.signHindiName}</td>
                <td className="p-1 font-mono">{ascendant.degFormatted}</td>
                <td className="p-1">—</td>
                <td className="p-1">{ascendant.nakshatraName}</td>
                <td className="p-1">{lagnaNakshatraPada(ascendant.longitude)}</td>
                <td className="p-1">{ascendant.signLord || '—'}</td>
                <td className="p-1">{kpAnalysis?.cusps[0]?.starLord || '—'}</td>
                <td className="p-1">{kpAnalysis?.cusps[0]?.subLord || '—'}</td>
                <td className="p-1">{kpAnalysis?.cusps[0]?.subSubLord || '—'}</td>
                <td className="p-1">—</td>
                <td className="p-1">—</td>
              </tr>
              {/* 9 Planets rows */}
              {planets.map(p => {
                const kpPlanet = kpAnalysis?.planets?.find(k => k.name === p.name);
                const sBala = shadbala.find(s => s.name === p.name || s.planetId === p.id);
                return (
                  <tr key={p.name} className="border-b border-[#E2ECE8] hover:bg-[#F9FBFA]">
                    <td className="p-1 font-bold text-[#832729]">{p.hindiName}</td>
                    <td className="p-1 font-mono">{`${p.isRetrograde ? '*' : ''}${p.isCombust ? '^' : ''}` || '—'}</td>
                    <td className="p-1">{p.signHindiName}</td>
                    <td className="p-1 font-mono text-[#0F766E] font-semibold">{p.degFormatted}</td>
                    <td className="p-1 font-mono">{p.speedKalaVikala || '—'}</td>
                    <td className="p-1">{p.nakshatraHindiName}</td>
                    <td className="p-1">{p.pada}</td>
                    <td className="p-1">{ZODIAC_SIGNS[p.signIndex]?.lord || '—'}</td>
                    <td className="p-1">{p.nakshatraLord}</td>
                    <td className="p-1">{kpPlanet?.subLord || '—'}</td>
                    <td className="p-1">{kpPlanet?.subSubLord || '—'}</td>
                    <td className="p-1 font-semibold text-gray-700">{p.dignityHindi}</td>
                    <td className="p-1 font-mono font-bold text-[#15803D]">{sBala ? sBala.totalRupas.toFixed(2) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {visibleExtraPoints.length > 0 && <div data-testid="pdf-visible-extra-bodies" className="mt-1 text-[9px] leading-tight break-words border-t border-[#DCEBE5] pt-1">
          <strong className="text-[#832729]">अतिरिक्त ग्रह/उपग्रह (केवल दृश्यता; नवग्रह गणना में सम्मिलित नहीं):</strong>
          <span> {visibleExtraPoints.map(point => `${point.hindiName} — ${point.signHindiName} ${point.degFormatted}`).join(' · ')}</span>
        </div>}
        <PageFooter pageNumber={3} />
      </div>
    );
  }

  // PAGES 4, 5, 6, 7: 9 DIVISIONAL CHARTS PER PAGE (Vargas I, II, III, IV)
  if (pageNumber >= 4 && pageNumber <= 7) {
    const vargaGroups: Record<number, Array<{ div: number; title: string; subtitle?: string }>> = {
      4: [
        { div: 1, title: 'जन्म कुण्डली' },
        { div: 9, title: 'नवांश (जीवनसाथी)' },
        { div: 10, title: 'दशांश (कर्मफल)' },
        { div: 60, title: 'षष्ट्यांश (सभी क्षेत्र)' },
        { div: 27, title: 'सप्तविंशांश (बलाबल)' },
        { div: 7, title: 'सप्तांश (संतान)' },
        { div: 45, title: 'अक्षवेदांश (सभी क्षेत्र)' },
        { div: 3, title: 'द्रेष्काण (भाई-बहन)' },
        { div: 24, title: 'चतुर्विंशांश (विद्या)' }
      ],
      5: [
        { div: 1, title: 'जन्म कुण्डली' },
        { div: 2, title: 'होरा (धन-सम्पत्ति)' },
        { div: 4, title: 'चतुर्थांश (भाग्य)' },
        { div: 7, title: 'सप्तांश (संतान)' },
        { div: 12, title: 'द्वादशांश (माता-पिता)' },
        { div: 16, title: 'षोडशांश (वाहन)' },
        { div: 20, title: 'विंशांश (उपासना)' },
        { div: 24, title: 'चतुर्विंशांश (विद्या)' },
        { div: 30, title: 'त्रिंशांश (अरिष्ट)' }
      ],
      6: [
        { div: 1, title: 'जन्म कुण्डली' },
        { div: 40, title: 'खवेदांश (शुभ-अशुभफल)' },
        { div: 5, title: 'पंचांश 1/5' },
        { div: 6, title: 'षष्ठांश 1/6 (रोग)' },
        { div: 8, title: 'अष्टमांश 1/8 (दुर्घटना)' },
        { div: 11, title: 'एकादशांश 1/11 (उपचार)' },
        { div: 150, title: 'नाड़ीयांश 1/150' },
        { div: 2, title: 'होरा - II (धन-सम्पत्ति)' },
        { div: 2, title: 'होरा - III (7,1,2 धन-सम्पत्ति)' }
      ],
      7: [
        { div: 1, title: 'जन्म कुण्डली' },
        { div: 3, title: 'द्रेष्काण - II (भाई-बहन)' },
        { div: 4, title: 'चतुर्थांश - II (भाग्य)' },
        { div: 10, title: 'दशांश - II (कर्मफल)' },
        { div: 12, title: 'द्वादशांश - II (माता-पिता)' },
        { div: 30, title: 'त्रिंशांश - II (अरिष्ट)' },
        { div: 5, title: 'पंचांश 1/5 - II' },
        { div: 16, title: 'षोडशांश - II (वाहन)' },
        { div: 11, title: 'एकादशांश 1/11 - II (उपचार)' }
      ]
    };

    const group = vargaGroups[pageNumber] || vargaGroups[4];
    const pageRoman = pageNumber === 4 ? '3. Vargas I' : pageNumber === 5 ? '4. Vargas II' : pageNumber === 6 ? '5. Vargas III' : '6. Vargas IV';

    return (
      <div className={frameClass}>
        <PageHeader personName={personName} pageTitle={pageRoman} />
        <TopBirthInfoBox data={data} />

        <div className="grid grid-cols-3 gap-2 my-auto">
          {group.map((item, idx) => {
            const vData = getVargaMap(item.div);
            return vData ? (
              <div key={`vg-${pageNumber}-${idx}`} className="min-w-0 flex flex-col items-center">
                <NorthIndianSmallChart
                  ascendantSignIndex={vData.ascSign}
                  planetsByHouse={vData.map}
                  title={item.title}
                  subtitle={item.subtitle}
                  width={195}
                  height={195}
                />
                {vData.extras.length > 0 && <p data-testid={`pdf-d${item.div}-extra-legend`} className="w-full text-center text-[8px] leading-tight break-words text-[#4A6B68]">
                  अतिरिक्त (D{item.div} राशि): {vData.extras.map(point => `${point.hindiName}–${point.signHindiName}`).join(' · ')}
                </p>}
              </div>
            ) : (
              <div key={`vg-missing-${pageNumber}-${idx}`} role="note" className="min-h-[190px] rounded-lg border border-dashed border-amber-300 bg-amber-50 p-3 text-center text-xs flex flex-col items-center justify-center">
                <strong>{item.title}</strong><span className="mt-2">इस वर्ग की गणना उपलब्ध नहीं है</span>
              </div>
            );
          })}
        </div>

        <PageFooter pageNumber={pageNumber} />
      </div>
    );
  }

  // PAGE 8: 14. SHADBALA & BHAVA BALA
  if (pageNumber === 8) {
    const shadbalaList = shadbala.map(s => ({
      planetHindi: s.hindiName,
      totalRupas: s.totalRupas
    }));

    return (
      <div className={frameClass}>
        <PageHeader personName={personName} pageTitle="14. Shadbala" />
        <TopBirthInfoBox data={data} />

        {/* 2-Column Split: Shadbala Table & Bar Graph */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 my-2 items-center">
          {/* Shadbala Table */}
          <div className="border border-[#E2ECE8] rounded-lg p-2 bg-[#FCFDFD]">
            <h4 className="font-bold text-xs text-[#832729] mb-1">षड्बल सारणी (रूपात्मक)</h4>
            <table className="w-full text-center text-[10px]">
              <thead>
                <tr className="bg-[#FEF2F2] font-bold text-[#832729] border-b">
                  <th className="p-1">ग्रह</th>
                  <th className="p-1">षड्.</th>
                  <th className="p-1">न्यून. रूपा</th>
                  <th className="p-1">बल-अनुपात</th>
                  <th className="p-1">क्रम</th>
                </tr>
              </thead>
              <tbody>
                {shadbala.map(s => (
                  <tr key={s.planetId} className="border-b border-[#F0F5F3]">
                    <td className="p-1 font-bold text-[#832729]">{s.hindiName}</td>
                    <td className="p-1 font-mono font-bold text-[#15803D]">{s.totalRupas.toFixed(2)}</td>
                    <td className="p-1 font-mono">{s.requiredRupas.toFixed(2)}</td>
                    <td className="p-1 font-mono">{s.strengthRatio.toFixed(2)}</td>
                    <td className="p-1 font-mono">{s.strengthRank}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Comparative Bar Chart */}
          <div className="flex flex-col items-center">
            <span className="text-xs font-bold text-gray-700 mb-1">षड्बल तुलनात्मक ग्राफ</span>
            <ShadbalaBarChartSvg shadbalaList={shadbalaList} width={340} height={180} />
          </div>
        </div>

        {/* Bottom: Bhava Bala Table */}
        <div className="border border-[#E2ECE8] rounded-lg p-2 bg-[#FCFDFD] mt-2">
          <h4 className="font-bold text-xs text-[#832729] mb-1">भाव बल सारणी (12 भाव)</h4>
          <table className="w-full text-center text-[9px] border-collapse">
            <thead>
              <tr className="bg-[#FEF2F2] text-[#832729] font-bold border-b">
                <th className="p-1">भाव</th>
                {[1,2,3,4,5,6,7,8,9,10,11,12].map(h => <th key={h} className="p-1">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b">
                <td className="p-1 font-bold text-gray-700">राशि</td>
                {[1,2,3,4,5,6,7,8,9,10,11,12].map(h => {
                  const sIdx = (ascendant.signIndex + h - 1) % 12;
                  return <td key={h} className="p-1">{ZODIAC_SIGNS[sIdx]?.hindiName.substring(0, 3)}</td>;
                })}
              </tr>
              {([
                { label: 'भावाधिपति बल', key: 'bhavaAdhipatiBala' },
                { label: 'दिग्बल', key: 'bhavaDigBala' },
                { label: 'दृष्टि बल', key: 'bhavaDrishtiBala' },
                { label: 'कुल विरूपा', key: 'totalVirupas' },
                { label: 'कुल रूपा', key: 'totalRupas' }
              ] as const).map(row => (
                <tr key={row.key} className="border-b border-[#F0F5F3] font-mono">
                  <td className="p-1 font-bold text-gray-700">{row.label}</td>
                  {Array.from({length: 12}, (_, i) => {
                    const house = bhavaBala.houses.find(h => h.houseNumber === i + 1);
                    return <td key={i} className="p-1">{house ? house[row.key].toFixed(2) : '—'}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PageFooter pageNumber={8} />
      </div>
    );
  }

  // PAGE 9: RASHI, NAVAMSHA & BHAVA (SRIPATI) KUNDLI & BHAVA SPASHTA
  if (pageNumber === 9) {
    const moonMap = buildHousePlanetsMap(moon.signIndex, planets);
    const d9 = getVargaMap(9);
    const sripatiMap = buildBhavaPlanetsMap(data.sripatiPlanets, ascendant.degFormatted);

    return (
      <div className={frameClass}>
        <PageHeader personName={personName} pageTitle="राशि, नवांश व भाव कुण्डली" />

        <div className="grid grid-cols-2 gap-3 max-w-[480px] mx-auto my-1">
          <NorthIndianSmallChart
            ascendantSignIndex={moon.signIndex}
            planetsByHouse={moonMap}
            title="चन्द्र कुण्डली"
            width={200}
            height={200}
          />
          {d9 ? <NorthIndianSmallChart
            ascendantSignIndex={d9.ascSign}
            planetsByHouse={d9.map}
            title="नवांश"
            width={200}
            height={200}
          /> : <div role="note" className="rounded-lg border border-dashed border-amber-300 p-4 text-center text-xs">नवांश (D9) गणना उपलब्ध नहीं है</div>}
        </div>

        <div className="w-full max-w-[280px] mx-auto my-1">
          <NorthIndianSmallChart
            ascendantSignIndex={ascendant.signIndex}
            planetsByHouse={sripatiMap}
            title="भाव (श्रीपति)"
            width={260}
            height={260}
          />
        </div>

        <div className="border border-[#E2ECE8] rounded-lg p-2 bg-[#FCFDFD] mt-2">
          <h4 className="font-bold text-xs text-[#832729] mb-1 text-center">भाव स्पष्ट - श्रीपति विधि</h4>
          <table className="w-full text-center text-[9.5px]">
            <thead>
              <tr className="bg-[#FEF2F2] text-[#832729] font-bold border-b">
                <th className="p-1">भाव</th>
                <th className="p-1">भाव आरम्भ</th>
                <th className="p-1">भाव मध्य</th>
                <th className="p-1">भाव अन्त</th>
              </tr>
            </thead>
            <tbody>
              {sripatiCusps.map((c, i) => {
                const hName = ['प्रथम', 'द्वितीय', 'तृतीय', 'चतुर्थ', 'पंचम', 'षष्ठ', 'सप्तम', 'अष्टम', 'नवम', 'दशम', 'एकादश', 'द्वादश'][i] || `${i + 1}वाँ`;
                return (
                  <tr key={i} className="border-b border-[#F0F5F3]">
                    <td className="p-1 font-bold text-[#832729]">{hName} भाव</td>
                    <td className="p-1 font-mono">—</td>
                    <td className="p-1 font-mono text-[#0F766E] font-bold">{c.signHindiName} {c.degFormatted}</td>
                    <td className="p-1 font-mono">—</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <PageFooter pageNumber={9} />
      </div>
    );
  }

  // PAGE 10: SUDARSHAN CHAKRA
  if (pageNumber === 10) {
    return (
      <div className={frameClass}>
        <PageHeader personName={personName} pageTitle="सुदर्शन चक्र" />

        <div className="text-center my-1 space-y-1">
          <h3 className="text-base font-black text-[#832729]">सुदर्शन चक्र</h3>
          <div className="flex justify-center gap-4 text-xs font-bold text-[#4A6B68]">
            <span>बाह्य वृत्त : सूर्य कुण्डली</span>
            <span>मध्य वृत्त : चन्द्र कुण्डली</span>
            <span>आन्तरिक वृत्त : जन्म कुण्डली</span>
          </div>
        </div>

        <div className="my-auto py-2">
          <SudarshanChakraSvg
            lagnaSignIndex={ascendant.signIndex}
            chandraSignIndex={moon.signIndex}
            suryaSignIndex={sun.signIndex}
            planets={planets}
            size={400}
          />
        </div>

        <div className="bg-[#FAFDFB] border border-[#E2ECE8] rounded-xl p-3 text-center text-xs text-[#163B39] font-medium leading-relaxed">
          सुदर्शन चक्र के बाह्य वृत्त में सूर्य कुण्डली, मध्य वृत्त में चन्द्र कुण्डली व आन्तरिक वृत्त में
          जन्म कुण्डली बना कर तीनों कुण्डलियों के विभिन्न भावों में स्थित ग्रहों का एक साथ शास्त्रीय विश्लेषण किया जाता है।
        </div>

        <PageFooter pageNumber={10} />
      </div>
    );
  }

  // PAGE 11: SHODASHAVARGA SARANI & VIMSHOPAKA BALA
  if (pageNumber === 11) {
    const vargaList = [
      { name: 'जन्म', code: 'D1' }, { name: 'होरा', code: 'D2' }, { name: 'द्रेष्काण', code: 'D3' },
      { name: 'चतुर्थांश', code: 'D4' }, { name: 'सप्तांश', code: 'D7' }, { name: 'नवांश', code: 'D9' },
      { name: 'दशांश', code: 'D10' }, { name: 'द्वादशांश', code: 'D12' }, { name: 'षोडशांश', code: 'D16' },
      { name: 'विंशांश', code: 'D20' }, { name: 'चतुर्विंशांश', code: 'D24' }, { name: 'सप्तविंशांश', code: 'D27' },
      { name: 'त्रिंशांश', code: 'D30' }, { name: 'खवेदांश', code: 'D40' }, { name: 'अक्षवेदांश', code: 'D45' },
      { name: 'षष्ट्यांश', code: 'D60' }
    ];

    return (
      <div className={frameClass}>
        <PageHeader personName={personName} pageTitle="षोडशवर्ग सारणी" />

        {/* 1. Shodashavarga Signs */}
        <div className="border border-[#E2ECE8] rounded-lg p-2 bg-[#FCFDFD] my-1">
          <h4 className="font-bold text-xs text-[#832729] mb-1">षोडशवर्ग में राशियों में ग्रह</h4>
          <table className="w-full text-center text-[9px] border-collapse">
            <thead>
              <tr className="bg-[#FEF2F2] text-[#832729] font-bold border-b">
                <th className="p-0.5">वर्ग</th>
                <th className="p-0.5">लग्न</th>
                {planets.map(p => <th key={p.name} className="p-0.5">{p.hindiName === 'शनि' ? 'श' : p.hindiName.substring(0, 2)}</th>)}
              </tr>
            </thead>
            <tbody>
              {vargaList.map(v => (
                <tr key={v.code} className="border-b border-[#F0F5F3]">
                  <td className="p-0.5 font-bold text-left text-gray-700">{v.name}</td>
                  <td className="p-0.5">{data.vargaChartsMap[v.code]?.ascendant.signHindiName || '—'}</td>
                  {planets.map(p => (
                    <td key={p.name} className="p-0.5">{data.vargaChartsMap[v.code]?.planets.find(q => q.name === p.name)?.signHindiName || '—'}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 2. Shubhashubh Dignity Table */}
        <div className="border border-[#E2ECE8] rounded-lg p-2 bg-[#FCFDFD] my-1">
          <h4 className="font-bold text-xs text-[#832729] mb-1">षोडशवर्ग में शुभाशुभ</h4>
          <table className="w-full text-center text-[9px] border-collapse">
            <thead>
              <tr className="bg-[#FEF2F2] text-[#832729] font-bold border-b">
                <th className="p-0.5">वर्ग</th>
                {planets.map(p => <th key={p.name} className="p-0.5">{p.hindiName === 'शनि' ? 'श' : p.hindiName.substring(0, 2)}</th>)}
              </tr>
            </thead>
            <tbody>
              {vargaList.slice(0, 8).map(v => (
                <tr key={`sh-${v.code}`} className="border-b border-[#F0F5F3]">
                  <td className="p-0.5 font-bold text-left text-gray-700">{v.name}</td>
                  {planets.map(p => (
                    <td key={p.name} className="p-0.5 font-semibold text-gray-700">{p.dignityHindi}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 3. Vimshopaka Bala */}
        <div className="border border-[#E2ECE8] rounded-lg p-2 bg-[#FCFDFD] my-1">
          <h4 className="font-bold text-xs text-[#832729] mb-1">विंशोपक बल (20 में से)</h4>
          <table className="w-full text-center text-[9.5px]">
            <thead>
              <tr className="bg-[#F0FDF4] text-[#15803D] font-bold border-b">
                <th className="p-1">वर्ग समूह</th>
                {planets.map(p => <th key={p.name} className="p-1">{p.hindiName === 'शनि' ? 'श' : p.hindiName.substring(0, 2)}</th>)}
              </tr>
            </thead>
            <tbody className="font-mono font-bold">
              <tr className="border-b"><td className="p-1 text-left font-sans text-gray-700">षड्वर्ग</td>{planets.map((_, i) => <td key={i} className="p-1">{Array.from({length: planets.length}, () => '—')[i]}</td>)}</tr>
              <tr className="border-b"><td className="p-1 text-left font-sans text-gray-700">सप्तवर्ग</td>{planets.map((_, i) => <td key={i} className="p-1">{Array.from({length: planets.length}, () => '—')[i]}</td>)}</tr>
              <tr className="border-b"><td className="p-1 text-left font-sans text-gray-700">दशवर्ग</td>{planets.map((_, i) => <td key={i} className="p-1">{Array.from({length: planets.length}, () => '—')[i]}</td>)}</tr>
              <tr className="bg-[#FAFDFB]"><td className="p-1 text-left font-sans text-[#15803D]">षोडशवर्ग</td>{planets.map((_, i) => <td key={i} className="p-1 text-[#15803D]">{Array.from({length: planets.length}, () => '—')[i]}</td>)}</tr>
            </tbody>
          </table>
        </div>

        <PageFooter pageNumber={11} />
      </div>
    );
  }

  // PAGE 12: VIMSHOTTARI MAHADASHAS & ANTARDASHAS (9 Tables)
  if (pageNumber === 12) {
    const dashaLords = vimshottariDasha;

    return (
      <div className={frameClass}>
        <PageHeader personName={personName} pageTitle="विंशोत्तरी महा व अन्तर दशाएं" />

        <div className="flex justify-between items-center text-xs font-bold text-[#832729] bg-[#FAFDFB] p-2 border rounded-lg mb-2">
          <span>जन्म महादशा : {vimshottariDasha[0]?.hindiLord || '—'}</span>
          <span>अवधियाँ जन्मस्थान समयक्षेत्र अनुसार</span>
        </div>

        <div className="grid grid-cols-3 gap-2 my-auto">
          {dashaLords.map((lord, idx) => (
            <div key={idx} className="border border-[#E2ECE8] rounded-lg p-1.5 bg-[#FCFDFD] text-[9.5px]">
              <div className="bg-[#FEF2F2] font-black text-[#832729] p-1 rounded-sm text-center mb-1">
                {lord.hindiLord} ({lord.startFormatted} - {lord.endFormatted})
              </div>
              <table className="w-full text-center">
                <thead>
                  <tr className="text-gray-500 font-bold border-b">
                    <th className="p-0.5">अन्तर</th>
                    <th className="p-0.5">आरम्भ</th>
                    <th className="p-0.5">अन्त</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-[8.5px]">
                  {(lord.subPeriods || []).map((sub, sIdx) => (
                    <tr key={sIdx} className="border-b border-[#F5F8F6]">
                      <td className="p-0.5 font-bold font-sans text-gray-700">{sub.hindiLord}</td>
                      <td className="p-0.5 text-gray-500">{sub.startFormatted}</td>
                      <td className="p-0.5 text-[#0F766E] font-bold">{sub.endFormatted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>

        <PageFooter pageNumber={12} />
      </div>
    );
  }

  // PAGES 13 & 14: VIMSHOTTARI ANTARDASHA & PRATYANTARDASHA (15 tables each)
  if (pageNumber === 13 || pageNumber === 14) {
    const selectedAntars = vimshottariDasha.flatMap(maha =>
      (maha.subPeriods || []).map(antar => ({maha, antar}))
    ).slice(pageNumber === 13 ? 0 : 15, pageNumber === 13 ? 15 : 30);

    return (
      <div className={frameClass}>
        <PageHeader
          personName={personName}
          pageTitle="विंशोत्तरी अन्तर व प्रत्यन्तर दशाएं"
          subtitle="चयनित वास्तविक प्रत्यन्तरदशाएँ; सभी अवधियों का संपूर्ण विवरण अलग दशा-सारणी में देखें।"
        />

        <div className="grid grid-cols-5 gap-1.5 my-auto">
          {selectedAntars.map(({maha, antar}, idx) => (
            <div key={idx} className="border border-[#E2ECE8] rounded-md p-1 bg-[#FCFDFD] text-[8.5px]">
              <div className="bg-[#FEF2F2] font-black text-[#832729] p-0.5 text-center rounded-xs mb-0.5">
                {maha.hindiLord}-{antar.hindiLord}
              </div>
              <div className="text-[7.5px] text-gray-500 font-mono text-center border-b pb-0.5">
                {antar.startFormatted} - {antar.endFormatted}
              </div>
              <table className="w-full text-left mt-0.5">
                <tbody>
                  {(antar.subPeriods || []).map((sub, sIdx) => (
                    <tr key={sIdx} className="border-b border-[#F5F8F6]">
                      <td className="py-0.5 font-bold text-gray-700">{sub.hindiLord}</td>
                      <td className="py-0.5 font-mono text-right text-[#0F766E]">{sub.endFormatted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>

        <PageFooter pageNumber={pageNumber} />
      </div>
    );
  }

  // PAGE 15: 47. BASHAKAVARGA FOR PLANETS (9 Charts in 3x3 Grid)
  if (pageNumber === 15) {
    const avPlanets = ['सूर्य', 'चन्द्र', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि', 'लग्न', 'समुदाय'];

    return (
      <div className={frameClass}>
        <PageHeader personName={personName} pageTitle="47. Binnashtakavarga for planets" />
        <TopBirthInfoBox data={data} />

        <div className="grid grid-cols-3 gap-2 my-auto">
          {avPlanets.map((name, idx) => {
            // Build Ashtakavarga house bindu map
            const bMap: Record<number, { text: string }[]> = {};
            for (let h = 1; h <= 12; h++) {
              const sIdx = (ascendant.signIndex + h - 1) % 12;
              const bindus = idx < 7
                ? ashtakavarga.bav?.[idx]?.bindus[sIdx]
                : idx === 8 ? ashtakavarga.sav?.[sIdx] : undefined;
              bMap[h] = [{ text: Number.isInteger(bindus) ? String(bindus) : '—' }];
            }

            return (
              <NorthIndianSmallChart
                key={`av-${idx}`}
                ascendantSignIndex={ascendant.signIndex}
                planetsByHouse={bMap}
                title={name === 'समुदाय' ? 'समुदाय अष्टकवर्ग' : `भिन्नाष्टकवर्ग : ${name}`}
                width={195}
                height={195}
              />
            );
          })}
        </div>

        <PageFooter pageNumber={15} />
      </div>
    );
  }

  // PAGES 16 & 17: YOGINI MAHADASHAS & ANTARDASHAS (Cycles 1 & 2)
  if (pageNumber === 16 || pageNumber === 17) {
    const yPeriods = yoginiDasha.slice((pageNumber - 16) * 8, (pageNumber - 15) * 8);

    return (
      <div className={frameClass}>
        <PageHeader personName={personName} pageTitle="योगिनी महा व अन्तर दशाएं" subtitle="नीचे दी गई तिथियां दशा अन्त काल की हैं।" />

        <div className="flex justify-between items-center text-xs font-bold text-[#832729] bg-[#FAFDFB] p-2 border rounded-lg mb-2">
          <span>जन्म योगिनी दशा : {yoginiDasha[0]?.hindiLord || '—'}</span>
          <span>चक्र : {pageNumber === 16 ? 'प्रथम चक्र' : 'द्वितीय चक्र'}</span>
        </div>

        <div className="grid grid-cols-3 gap-2 my-auto">
          {yPeriods.map((yPeriod, idx) => (
            <div key={idx} className="border border-[#E2ECE8] rounded-lg p-1.5 bg-[#FCFDFD] text-[9.5px]">
              <div className="bg-[#FEF2F2] font-black text-[#832729] p-1 rounded-sm text-center mb-1">
                {yPeriod.hindiLord} ({yPeriod.startFormatted} - {yPeriod.endFormatted})
              </div>
              <table className="w-full text-center">
                <thead>
                  <tr className="text-gray-500 font-bold border-b">
                    <th className="p-0.5">अन्तर</th>
                    <th className="p-0.5">स्वामी</th>
                    <th className="p-0.5">अन्त तिथि</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-[8.5px]">
                  {(yPeriod.subPeriods || []).map((sub, sIdx) => (
                    <tr key={sIdx} className="border-b border-[#F5F8F6]">
                      <td className="p-0.5 font-bold font-sans text-gray-700">{sub.hindiLord}</td>
                      <td className="p-0.5 font-sans text-gray-500">{sub.planetHindiLord || '—'}</td>
                      <td className="p-0.5 text-[#0F766E] font-bold">{sub.endFormatted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>

        <PageFooter pageNumber={pageNumber} />
      </div>
    );
  }

  // PAGE 18: PANCHANG VIVARAN & GHAT CHAKRA
  if (pageNumber === 18) {
    const ghatRows = panchangVivaran?.ghatachakraRows || [];
    const fieldValue = (key: string) => panchangVivaran?.panchangadiFields?.find(f => f.key === key)?.displayValue || '—';

    return (
      <div className={frameClass}>
        <PageHeader personName={personName} pageTitle="जन्मकालिक पंचांगादि विवरण" />

        <div className="bg-[#FAFDFB] border border-[#E2ECE8] rounded-xl p-3 text-[11px] leading-relaxed text-gray-800 text-justify mb-3">
          वेद सर्वग्रन्थों में आद्य ग्रन्थ हैं। जगत के सब शास्त्रों की उत्पत्ति का आधार वेद ही हैं। वेद शब्द की
          उत्पत्ति विद् धातु से हुई है जिसका अर्थ है, ज्ञान। ज्योतिष शास्त्र द्वारा जीवात्मा के ज्ञान के साथ-साथ
          परमात्मा का ज्ञान भी सहज प्राप्त हो सकता है। इसीलिए ज्योतिष को वेद के चक्षु कहते हैं। आपके जन्म के समय
          पंचांग के विभिन्न अंगों व घात चक्र का विवरण नीचे दिया गया है।
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {/* Ghat Chakra Table */}
          <div className="border border-[#E2ECE8] rounded-xl p-3 bg-[#FCFDFD]">
            <h4 className="font-black text-sm text-[#832729] border-b pb-1 mb-2 text-center">घात चक्र</h4>
            <table className="w-full text-xs">
              <tbody>
                {ghatRows.map((r, idx) => (
                  <tr key={`ghat-${r.key}-${idx}`} className="border-b border-[#F0F5F3]">
                    <td className="py-1 text-gray-600 font-bold">{r.basisHindi}:</td>
                    <td className="py-1 font-bold text-right text-[#DC2626]">{r.ghataValueHindi}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Core Constitution */}
          <div className="border border-[#E2ECE8] rounded-xl p-3 bg-[#FCFDFD]">
            <h4 className="font-black text-sm text-[#832729] border-b pb-1 mb-2 text-center">संवत् एवं काल गणना</h4>
            <table className="w-full text-xs">
              <tbody>
                <tr className="border-b border-[#F0F5F3]"><td className="py-1 font-bold text-gray-600">विक्रम संवत्:</td><td className="py-1 font-bold text-right">{fieldValue('vikramSamvat')}</td></tr>
                <tr className="border-b border-[#F0F5F3]"><td className="py-1 font-bold text-gray-600">शक संवत्:</td><td className="py-1 font-bold text-right">{fieldValue('shakaSamvat')}</td></tr>
                <tr className="border-b border-[#F0F5F3]"><td className="py-1 font-bold text-gray-600">सूर्य अयन/गोल:</td><td className="py-1 font-bold text-right">{fieldValue('ayana')}</td></tr>
                <tr className="border-b border-[#F0F5F3]"><td className="py-1 font-bold text-gray-600">ऋतु:</td><td className="py-1 font-bold text-right">{fieldValue('ritu')}</td></tr>
                <tr className="border-b border-[#F0F5F3]"><td className="py-1 font-bold text-gray-600">पक्ष:</td><td className="py-1 font-bold text-right">{fieldValue('paksha')}</td></tr>
                <tr className="border-b border-[#F0F5F3]"><td className="py-1 font-bold text-gray-600">ज्योतिषीय वार:</td><td className="py-1 font-bold text-right">{fieldValue('vara')}</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <PageFooter pageNumber={18} />
      </div>
    );
  }

  // PAGES 19–45: Real, full-length Vimshottari Antar/Pratyantar tables.
  // Missing saved hierarchy never becomes a guessed or placeholder timeline.
  if (pageNumber >= 19 && pageNumber <= 45) {
    const appendix = buildVimshottariAppendix(vimshottariDasha);
    const page = appendix.pages[pageNumber - 19];
    if (!appendix.ready || !page) {
      return (
        <div className={frameClass}>
          <PageHeader personName={personName} pageTitle="विंशोत्तरी गणनात्मक परिशिष्ट" />
          <p role="alert" className="my-auto p-5 text-center text-[#832729]">{appendix.reason || 'विस्तृत दशा डेटा अनुपलब्ध है।'}</p>
          <PageFooter pageNumber={pageNumber} />
        </div>
      );
    }
    return (
      <div className={frameClass}>
        <PageHeader personName={personName} pageTitle="विंशोत्तरी दशा — विस्तृत प्रत्यन्तर सारणी"
          subtitle={`गणना-आधारित परिशिष्ट • भाग ${pageNumber - 18} / 27 • कोई फलादेश नहीं`} />
        <div className="mb-2 flex justify-between text-[11px] font-semibold text-[#4A6B68]">
          <span>जन्म: {formattedDate} • {formattedTime}</span>
          <span>अयनांश: {input.ayanamsha || 'Lahiri'}</span>
        </div>
        <div className="flex-1 flex flex-col justify-around gap-3 min-h-0">
          {page.entries.map(({ maha, antar, sequence }) => (
            <section key={`${sequence}-${maha.lord}-${antar.lord}`} className="rounded-lg border border-[#D6E7E0] overflow-hidden">
              <div className="flex justify-between gap-2 flex-wrap bg-[#F4F9F7] px-2 py-1.5 text-[11px] font-bold text-[#832729]">
                <span>क्रम {sequence} • {maha.hindiLord} महादशा / {antar.hindiLord} अन्तरदशा</span>
                <span>{antar.startFormatted} – {antar.endFormatted}</span>
              </div>
              <table className="w-full table-fixed text-[10.5px] border-collapse">
                <thead className="bg-[#FCFDFD] text-[#365A55]"><tr>
                  <th className="p-1 border-b text-left">प्रत्यन्तर स्वामी</th>
                  <th className="p-1 border-b text-left">प्रारम्भ</th>
                  <th className="p-1 border-b text-left">समाप्ति</th>
                </tr></thead>
                <tbody>
                  {(antar.subPeriods || []).map((sub: {hindiLord:string;startFormatted:string;endFormatted:string}, idx: number) => (
                    <tr key={`${sequence}-${idx}`} className="border-b border-[#EAF1EE] last:border-0">
                      <td className="px-1 py-0.5 font-semibold">{sub.hindiLord}</td>
                      <td className="px-1 py-0.5">{sub.startFormatted}</td>
                      <td className="px-1 py-0.5">{sub.endFormatted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
        <PageFooter pageNumber={pageNumber} />
      </div>
    );
  }

  // PAGE 46: A reproducible index/count and methodology, not a prediction.
  if (pageNumber === 46) {
    const appendix = buildVimshottariAppendix(vimshottariDasha);
    return (
      <div className={frameClass}>
        <PageHeader personName={personName} pageTitle="गणना-सारांश एवं पद्धति"
          subtitle="46-पृष्ठीय गणनात्मक संस्करण • स्वचालित फलादेश एवं रत्न-सुझाव रहित" />
        <div className="flex-1 space-y-5 py-5">
          <div className="rounded-lg bg-[#F4F9F7] border border-[#D6E7E0] p-4 space-y-1 text-sm">
            <p><strong>जातक:</strong> {personName}</p>
            <p><strong>जन्म:</strong> {formattedDate}, {formattedTime}</p>
            <p><strong>स्थान:</strong> {input.city.hindiName || input.city.name}</p>
            <p><strong>अयनांश:</strong> {input.ayanamsha || 'Lahiri'}</p>
            <p><strong>स्रोत:</strong> जन्म-गणना / मूल सहेजी गई दशा-सारणी</p>
          </div>
          {appendix.ready ? (<>
            <div className="grid grid-cols-3 gap-2 text-center font-semibold text-sm">
              <div className="p-3 border rounded-lg">महादशाएँ<strong className="block text-lg">9</strong></div>
              <div className="p-3 border rounded-lg">उपलब्ध अन्तरदशाएँ<strong className="block text-lg">{appendix.antarCount}</strong></div>
              <div className="p-3 border rounded-lg">प्रत्यन्तरदशाएँ<strong className="block text-lg">{appendix.pratyantarCount}</strong></div>
            </div>
            <table className="w-full text-xs border-collapse">
              <thead><tr className="bg-[#EAF4F0]"><th className="border p-2">महादशा</th><th className="border p-2">आरम्भ</th><th className="border p-2">समाप्ति</th><th className="border p-2">अन्तरदशाएँ</th><th className="border p-2">प्रत्यन्तर</th></tr></thead>
              <tbody>{appendix.mahadashas.map((item, idx) => (
                <tr key={idx}><td className="border p-1.5 text-center">{item.maha.hindiLord}</td>
                  <td className="border p-1.5 text-center">{item.maha.startFormatted}</td>
                  <td className="border p-1.5 text-center">{item.maha.endFormatted}</td>
                  <td className="border p-1.5 text-center">{item.antarCount}</td>
                  <td className="border p-1.5 text-center">{item.pratyantarCount}</td></tr>
              ))}</tbody>
            </table>
          </>) : <p className="text-sm text-red-800">{appendix.reason}</p>}
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[12px] space-y-2">
            <p><strong>गणना-विधि:</strong> विंशोत्तरी 120-वर्षीय चक्र; प्रोजेक्ट के दशा-इंजन में 365.2425 दिन प्रति वर्ष की स्पष्ट काल-परिभाषा है।</p>
            <p>पहली महादशा जन्म से पूर्ण शेष अवधि तक दिखाई जाती है; जन्म से पहले समाप्त अन्तर/प्रत्यन्तर इस रिपोर्ट में नहीं जोड़े जाते। इसलिए कुल अन्तरदशाएँ 81 से कम हो सकती हैं।</p>
            <p>यह गणना-आधारित सारणी है, व्यक्तिगत भविष्यवाणी या उपचार/रत्न परामर्श नहीं। मूल 19–46 फलादेश वाले ऐतिहासिक पृष्ठ वापस नहीं जोड़े गए हैं।</p>
          </div>
        </div>
        <PageFooter pageNumber={46} />
      </div>
    );
  }

  // Unsupported page requests must not look like successful report pages.

  return (
    <div className={frameClass}>
      <PageHeader personName={personName} pageTitle={`पृष्ठ ${pageNumber}`} />
      <div className="my-auto text-center font-bold text-gray-500">पृष्ठ {pageNumber}</div>
      <PageFooter pageNumber={pageNumber} />
    </div>
  );
};
