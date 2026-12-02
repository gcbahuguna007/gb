import React from 'react';
import { KundliSaffronFrame } from './KundliSaffronFrame.tsx';
import { ZODIAC_SIGNS } from '../engine/astronomy.ts';
import { SvgBrandWatermark } from './SvgBrandWatermark.tsx';
import { compactPrintableHouseLabels } from '../engine/chartLabelPresentation.mjs';

interface SmallChartProps {
  ascendantSignIndex: number;
  planetsByHouse: Record<number, { text: string; retro?: boolean; combust?: boolean; degree?: string }[]>;
  title?: string;
  subtitle?: string;
  width?: number;
  height?: number;
  className?: string;
}

// 12 House Centers for North Indian Diamond Chart (200x200 coordinate space)
const NORTH_HOUSE_CENTERS: Record<number, { x: number; y: number; rashiPos: { x: number; y: number } }> = {
  1: { x: 100, y: 55, rashiPos: { x: 100, y: 70 } },
  2: { x: 50, y: 25, rashiPos: { x: 62, y: 35 } },
  3: { x: 25, y: 50, rashiPos: { x: 35, y: 62 } },
  4: { x: 55, y: 100, rashiPos: { x: 70, y: 100 } },
  5: { x: 25, y: 150, rashiPos: { x: 35, y: 138 } },
  6: { x: 50, y: 175, rashiPos: { x: 62, y: 165 } },
  7: { x: 100, y: 145, rashiPos: { x: 100, y: 130 } },
  8: { x: 150, y: 175, rashiPos: { x: 138, y: 165 } },
  9: { x: 175, y: 150, rashiPos: { x: 165, y: 138 } },
  10: { x: 145, y: 100, rashiPos: { x: 130, y: 100 } },
  11: { x: 175, y: 50, rashiPos: { x: 165, y: 62 } },
  12: { x: 150, y: 25, rashiPos: { x: 138, y: 35 } }
};

/** Keep crowded houses within their cell: two short rows, never a tall stack
 * through a rashi number or a diagonal. Full details remain in the SVG title
 * and in the planetary-position table (the chart is a compact overview). */
export function compactNorthIndianHouseLabels(
  planets: { text: string; retro?: boolean; combust?: boolean; degree?: string }[]
): { rows: string[]; fullDescription: string } {
  return compactPrintableHouseLabels(planets);
}

const SUDARSHAN_ABBREVIATIONS: Record<string, string> = {
  Sun: 'सू', Moon: 'चं', Mars: 'मं', Mercury: 'बु', Jupiter: 'गु',
  Venus: 'शु', Saturn: 'श', Rahu: 'रा', Ketu: 'के'
};

export function compactSudarshanGrahas(planets: { name: string }[], limit = 3): string {
  const shown = planets.slice(0, limit).map(p => SUDARSHAN_ABBREVIATIONS[p.name] || p.name.slice(0, 2));
  if (planets.length > limit) shown.push(`+${planets.length - limit}`);
  return shown.join(' ');
}

/**
 * Authentic Vector North Indian Diamond Chart for Divisional & Ashtakavarga charts
 */
export const NorthIndianSmallChart: React.FC<SmallChartProps> = ({
  ascendantSignIndex,
  planetsByHouse,
  title,
  subtitle,
  width = 200,
  height = 200,
  className = ''
}) => {
  return (
    <div className={`flex flex-col items-center select-none ${className}`}>
      {title && (
        <div className="text-center font-bold text-[11px] text-[#832729] leading-tight mb-0.5">
          {title}
          {subtitle && <span className="block text-[9.5px] text-gray-600 font-normal">{subtitle}</span>}
        </div>
      )}
      <svg
        viewBox="0 0 200 200"
        style={{ width: `${width}px`, maxWidth: '100%', height: 'auto', maxHeight: `${height}px` }}
        className="aspect-square drop-shadow-2xs font-devanagari"
        role="img"
        aria-label={title || 'उत्तर भारतीय कुण्डली'}
        data-chart-design="saffron-thin-unified-v2"
      >
        <KundliSaffronFrame size={200}>
          <SvgBrandWatermark centerX={200} centerY={200} width={148} opacityScale={0.65} />
        </KundliSaffronFrame>

        {/* 12 Houses content */}
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(h => {
          const cfg = NORTH_HOUSE_CENTERS[h];
          const rashiNum = ((ascendantSignIndex + h - 1) % 12) + 1;
          const plist = planetsByHouse[h] || [];
          const labels = compactNorthIndianHouseLabels(plist);

          return (
            <g key={`sh-${h}`}>
              <title>{`भाव ${h}, राशि ${rashiNum}: ${labels.fullDescription || 'ग्रह नहीं'}`}</title>
              {/* Rashi Number */}
              <text
                x={cfg.rashiPos.x}
                y={cfg.rashiPos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#B45309"
                fontSize="9"
                fontWeight="800"
              >
                {rashiNum}
              </text>

              {/* Planets */}
              {labels.rows.map((row, idx) => {
                const yOff = (idx - (labels.rows.length - 1) / 2) * 9;
                return (
                  <text
                    key={`p-${h}-${idx}`}
                    x={cfg.x}
                    y={cfg.y + yOff}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#163B39"
                    fontSize={plist.length > 2 ? '7.5' : '9'}
                    fontWeight="800"
                  >
                    {row}
                  </text>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

/**
 * Concentric 3-Ring Sudarshan Chakra (Page 10)
 * Outer: Surya Kundali, Middle: Chandra Kundali, Inner: Janma Lagna Kundali
 */
export const SudarshanChakraSvg: React.FC<{
  lagnaSignIndex: number;
  chandraSignIndex: number;
  suryaSignIndex: number;
  planets: { name: string; signIndex: number; isRetrograde?: boolean }[];
  size?: number;
}> = ({
  lagnaSignIndex,
  chandraSignIndex,
  suryaSignIndex,
  planets,
  size = 380
}) => {
  const cx = 200;
  const cy = 200;
  const rOuter = 190;
  const rMid = 135;
  const rInner = 80;
  const rCenter = 36;

  // 12 radial rays (30 degrees each)
  const angles = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

  return (
    <svg viewBox="0 0 400 400" style={{ width: `${size}px`, maxWidth: '100%', height: 'auto' }} className="mx-auto block">
      {/* Concentric Circles */}
      <circle cx={cx} cy={cy} r={rOuter} fill="#FFFFFF" stroke="#4338CA" strokeWidth="1.5" />
      <circle cx={cx} cy={cy} r={rMid} fill="#FFFFFF" stroke="#4338CA" strokeWidth="1.2" />
      <circle cx={cx} cy={cy} r={rInner} fill="#FFFFFF" stroke="#4338CA" strokeWidth="1.2" />
      <circle cx={cx} cy={cy} r={rCenter} fill="#FFFBEB" stroke="#B45309" strokeWidth="1.5" />

      <SvgBrandWatermark centerX={cx} centerY={cy} width={70} opacityScale={0.7} />

      {/* Center ॐ */}
      <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fill="#DC2626" fontSize="26" fontWeight="bold">
        ॐ
      </text>

      {/* 12 Dividing Radial Rays */}
      {angles.map((deg, idx) => {
        const rad = (deg * Math.PI) / 180;
        const x1 = cx + rCenter * Math.cos(rad);
        const y1 = cy + rCenter * Math.sin(rad);
        const x2 = cx + rOuter * Math.cos(rad);
        const y2 = cy + rOuter * Math.sin(rad);
        return <line key={`ray-${idx}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#4338CA" strokeWidth="0.9" />;
      })}

      {/* House numbers and planets in each of 12 segments */}
      {angles.map((deg, hIdx) => {
        const midDeg = deg + 15;
        const rad = (midDeg * Math.PI) / 180;

        // Inner Ring: Lagna Kundali (House 1..12)
        const lagnaRashi = ((lagnaSignIndex + hIdx) % 12) + 1;
        const lagnaX = cx + ((rCenter + rInner) / 2) * Math.cos(rad);
        const lagnaY = cy + ((rCenter + rInner) / 2) * Math.sin(rad);

        // Middle Ring: Chandra Kundali
        const chandraRashi = ((chandraSignIndex + hIdx) % 12) + 1;
        const chandraX = cx + ((rInner + rMid) / 2) * Math.cos(rad);
        const chandraY = cy + ((rInner + rMid) / 2) * Math.sin(rad);

        // Outer Ring: Surya Kundali
        const suryaRashi = ((suryaSignIndex + hIdx) % 12) + 1;
        const suryaX = cx + ((rMid + rOuter) / 2) * Math.cos(rad);
        const suryaY = cy + ((rMid + rOuter) / 2) * Math.sin(rad);

        // Find planets belonging to this rashi
        const pInLagnaRashi = planets.filter(p => p.signIndex === lagnaRashi - 1);
        const pInChandraRashi = planets.filter(p => p.signIndex === chandraRashi - 1);
        const pInSuryaRashi = planets.filter(p => p.signIndex === suryaRashi - 1);

        return (
          <g key={`seg-${hIdx}`}>
            <title>{`लग्न ${lagnaRashi}: ${pInLagnaRashi.map(p => p.name).join(', ') || 'रिक्त'}; चंद्र ${chandraRashi}: ${pInChandraRashi.map(p => p.name).join(', ') || 'रिक्त'}; सूर्य ${suryaRashi}: ${pInSuryaRashi.map(p => p.name).join(', ') || 'रिक्त'}`}</title>
            {/* Inner Ring Rashi & Grahas */}
            <text x={lagnaX} y={lagnaY - 5} textAnchor="middle" dominantBaseline="central" fill="#1E3A8A" fontSize="9" fontWeight="bold">
              {lagnaRashi}
            </text>
            {pInLagnaRashi.length > 0 && (
              <text x={lagnaX} y={lagnaY + 7} textAnchor="middle" dominantBaseline="central" fill="#DC2626" fontSize="8" fontWeight="800">
                {compactSudarshanGrahas(pInLagnaRashi, 2)}
              </text>
            )}

            {/* Middle Ring Rashi & Grahas */}
            <text x={chandraX} y={chandraY - 6} textAnchor="middle" dominantBaseline="central" fill="#1E3A8A" fontSize="9" fontWeight="bold">
              {chandraRashi}
            </text>
            {pInChandraRashi.length > 0 && (
              <text x={chandraX} y={chandraY + 6} textAnchor="middle" dominantBaseline="central" fill="#2563EB" fontSize="8" fontWeight="800">
                {compactSudarshanGrahas(pInChandraRashi, 3)}
              </text>
            )}

            {/* Outer Ring Rashi & Grahas */}
            <text x={suryaX} y={suryaY - 7} textAnchor="middle" dominantBaseline="central" fill="#1E3A8A" fontSize="9.5" fontWeight="bold">
              {suryaRashi}
            </text>
            {pInSuryaRashi.length > 0 && (
              <text x={suryaX} y={suryaY + 6} textAnchor="middle" dominantBaseline="central" fill="#B45309" fontSize="8.5" fontWeight="800">
                {compactSudarshanGrahas(pInSuryaRashi, 4)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

/**
 * Shadbala Comparative Bar Graph (Page 8)
 */
export const ShadbalaBarChartSvg: React.FC<{
  shadbalaList: Array<{ planetHindi: string; totalRupas: number }>;
  width?: number;
  height?: number;
}> = ({ shadbalaList, width = 360, height = 180 }) => {
  const maxRupa = 2.0;
  const chartHeight = 120;
  const barWidth = 32;
  const gap = 16;
  const startX = 24;

  return (
    <svg viewBox="0 0 380 190" style={{ width: `${width}px`, height: `${height}px` }} className="mx-auto block">
      {/* Background Frame */}
      <rect x="2" y="2" width="376" height="186" fill="#FFFFFF" fillOpacity="0.88" stroke="#000000" strokeWidth="1" />

      {/* Grid Lines */}
      <line x1="2" y1="140" x2="378" y2="140" stroke="#000000" strokeWidth="1.2" />

      {shadbalaList.slice(0, 7).map((item, idx) => {
        const x = startX + idx * (barWidth + gap);
        const barH = Math.min(chartHeight, (item.totalRupas / maxRupa) * chartHeight);
        const y = 140 - barH;
        const isStrong = item.totalRupas >= 1.0;

        return (
          <g key={`bar-${idx}`}>
            {/* Bar */}
            <rect
              x={x}
              y={y}
              width={barWidth}
              height={barH}
              fill={idx === 0 || idx === 6 ? '#DC2626' : '#15803D'}
              stroke="#000000"
              strokeWidth="1"
            />
            {/* Graha Label */}
            <text x={x + barWidth / 2} y="156" textAnchor="middle" fill="#DC2626" fontSize="12" fontWeight="bold">
              {item.planetHindi === 'शनि' ? 'श' : item.planetHindi.substring(0, 2)}
            </text>
            {/* Value in Rupas */}
            <text x={x + barWidth / 2} y="174" textAnchor="middle" fill="#000000" fontSize="11" fontWeight="bold">
              {item.totalRupas.toFixed(2)}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
