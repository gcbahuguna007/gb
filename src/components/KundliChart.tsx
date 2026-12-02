/**
 * Vedic Astrology Kundli Chart Renderer
 * Supports North Indian (Diamond) Kundli style exclusively.
 * Optionally displays real calculated Ashtakavarga (SAV / BAV) bindus inside each Rashi house.
 * Marker convention: ^ = अस्त (combust), * = वक्री (retrograde).
 */

import React, { useMemo } from 'react';
import { KundliSaffronFrame } from './KundliSaffronFrame.tsx';
import { SvgBrandWatermark } from './SvgBrandWatermark.tsx';
import { PlanetPosition, HouseCusp } from '../engine/astronomy.ts';
import type { AshtakavargaAnalysis } from '../engine/ashtakavargaEngine.ts';
import type { KPActiveHouseItem, KPHouseActivationLevel } from '../engine/kpEngine.ts';
import { getKundliOverlayVisibility } from '../engine/kundliChartOverlayPolicy.mjs';

export interface KundliHouseActivationBadgeData {
  houseNumber: number;
  activationPercent: number;
  level: KPHouseActivationLevel;
  badgeLabelHindi?: string;
  shortBadgeText?: string;
}

export const MANGLIK_MARS_HOUSES = [1, 4, 7, 8, 12] as const;

export const SHORT_GRAHA_HINDI_MAP: Record<string, string> = {
  sun: 'सू',
  moon: 'चं',
  mars: 'मं',
  mercury: 'बु',
  jupiter: 'गु',
  venus: 'शु',
  saturn: 'श',
  rahu: 'रा',
  ketu: 'के',
  सूर्य: 'सू',
  चंद्र: 'चं',
  चन्द्र: 'चं',
  मंगल: 'मं',
  बुध: 'बु',
  गुरु: 'गु',
  बृहस्पति: 'गु',
  शुक्र: 'शु',
  शनि: 'श',
  राहु: 'रा',
  केतु: 'के'
};

export function getShortGrahaHindiSymbol(idOrName?: string, hindiName?: string): string {
  if (idOrName) {
    const lower = idOrName.trim().toLowerCase();
    if (SHORT_GRAHA_HINDI_MAP[lower]) return SHORT_GRAHA_HINDI_MAP[lower];
    if (SHORT_GRAHA_HINDI_MAP[idOrName.trim()]) return SHORT_GRAHA_HINDI_MAP[idOrName.trim()];
  }
  if (hindiName) {
    const hTrim = hindiName.trim();
    if (SHORT_GRAHA_HINDI_MAP[hTrim]) return SHORT_GRAHA_HINDI_MAP[hTrim];
    if (hTrim.startsWith('शनि')) return 'श';
    return hTrim.substring(0, 2);
  }
  return '';
}

export function isManglikMarsBhava(
  houseNumber: number,
  planetsInHouse: readonly Pick<PlanetPosition, 'id' | 'name' | 'hindiName'>[]
): boolean {
  if (!MANGLIK_MARS_HOUSES.includes(houseNumber as (typeof MANGLIK_MARS_HOUSES)[number])) {
    return false;
  }
  return planetsInHouse.some(
    p => p.id === 'mars' || p.name === 'Mars' || p.hindiName === 'मंगल'
  );
}

export interface HouseBoxGeometry {
  boxType: 'diamond' | 'topTri' | 'bottomTri' | 'sideTri';
  center: { x: number; y: number };
  avPos: { x: number; y: number };
  kpPos: { x: number; y: number };
}

export const NORTH_INDIAN_HOUSE_CENTERS: Record<number, HouseBoxGeometry> = {
  1: { boxType: 'diamond', center: { x: 200, y: 100 }, avPos: { x: 200, y: 22 }, kpPos: { x: 200, y: 172 } },
  2: { boxType: 'topTri', center: { x: 100, y: 45 }, avPos: { x: 32, y: 14 }, kpPos: { x: 160, y: 14 } },
  3: { boxType: 'sideTri', center: { x: 45, y: 100 }, avPos: { x: 15, y: 38 }, kpPos: { x: 18, y: 156 } },
  4: { boxType: 'diamond', center: { x: 100, y: 200 }, avPos: { x: 24, y: 200 }, kpPos: { x: 100, y: 128 } },
  5: { boxType: 'sideTri', center: { x: 45, y: 300 }, avPos: { x: 15, y: 362 }, kpPos: { x: 18, y: 244 } },
  6: { boxType: 'bottomTri', center: { x: 100, y: 355 }, avPos: { x: 32, y: 386 }, kpPos: { x: 160, y: 386 } },
  7: { boxType: 'diamond', center: { x: 200, y: 300 }, avPos: { x: 200, y: 378 }, kpPos: { x: 200, y: 228 } },
  8: { boxType: 'bottomTri', center: { x: 300, y: 355 }, avPos: { x: 368, y: 386 }, kpPos: { x: 240, y: 386 } },
  9: { boxType: 'sideTri', center: { x: 355, y: 300 }, avPos: { x: 385, y: 362 }, kpPos: { x: 382, y: 244 } },
  10: { boxType: 'diamond', center: { x: 300, y: 200 }, avPos: { x: 376, y: 200 }, kpPos: { x: 300, y: 128 } },
  11: { boxType: 'sideTri', center: { x: 355, y: 100 }, avPos: { x: 385, y: 38 }, kpPos: { x: 382, y: 156 } },
  12: { boxType: 'topTri', center: { x: 300, y: 45 }, avPos: { x: 368, y: 14 }, kpPos: { x: 240, y: 14 } }
};

export interface CollisionFreeHouseLayout {
  rashiPos: { x: number; y: number };
  planetPositions: Array<{ x: number; y: number }>;
  planetFontSizePx: number;
  degreeFontSizePx: number;
}

/**
 * Deterministic Collision-Free Text Layout for North Indian Kundli houses (1..12).
 * Ensures planet names, degrees (°), retrograde (*) and combust (^) markers
 * never collide with the Rashi number, diagonal walls, or neighboring planets.
 */
export function computeCollisionFreeHouseLayout(
  houseNumber: number,
  planetCount: number
): CollisionFreeHouseLayout {
  const cfg = NORTH_INDIAN_HOUSE_CENTERS[houseNumber] || NORTH_INDIAN_HOUSE_CENTERS[1];
  // D9 and transit-overlay charts can have more than seven labels in one
  // sign. Keep their text inside the correct triangle instead of spilling
  // across a house boundary. Common 0–7 planet layouts remain unchanged.
  const planetFontSizePx = planetCount >= 8 ? Math.max(9, 11 - (planetCount - 8) * 0.5)
    : planetCount >= 5 ? 12.5 : planetCount === 4 ? 13.5 : 14.5;
  const degreeFontSizePx = planetCount >= 8 ? Math.max(7, 8 - (planetCount - 8) * 0.25)
    : planetCount >= 5 ? 9.5 : planetCount === 4 ? 10 : 11;

  if (planetCount <= 0) {
    return {
      rashiPos: { x: cfg.center.x, y: cfg.center.y },
      planetPositions: [],
      planetFontSizePx,
      degreeFontSizePx
    };
  }

  let rashiPos = { x: cfg.center.x, y: cfg.center.y };
  let planetPositions: Array<{ x: number; y: number }> = [];

  if (cfg.boxType === 'diamond') {
    const useTwoCols = planetCount >= 2;
    const rows = useTwoCols ? Math.ceil(planetCount / 2) : planetCount;
    const rowSpacing = rows >= 4 ? 15.5 : rows === 3 ? 17 : 19;
    const totalBlockHeight = (rows - 1) * rowSpacing;
    // Place Rashi number cleanly above the planet block with >= 19px vertical clearance
    const blockCenterY = cfg.center.y + 8;
    const firstPlanetY = blockCenterY - totalBlockHeight / 2;
    rashiPos = {
      x: cfg.center.x,
      y: Math.max(cfg.center.y - 46, firstPlanetY - 20)
    };
    planetPositions = Array.from({ length: planetCount }, (_, idx) => {
      if (!useTwoCols) {
        return { x: cfg.center.x, y: firstPlanetY + idx * rowSpacing };
      }
      const row = Math.floor(idx / 2);
      const col = idx % 2;
      const isLastSingleInRow = idx === planetCount - 1 && planetCount % 2 === 1;
      const xSpread = rows >= 3 ? 33 : 35;
      const xOffset = isLastSingleInRow ? 0 : col === 0 ? -xSpread : xSpread;
      return {
        x: cfg.center.x + xOffset,
        y: firstPlanetY + row * rowSpacing
      };
    });
  } else if (cfg.boxType === 'topTri') {
    // Top triangle (Houses 2, 12): Rashi number in lower apex area, planets in wide upper span
    if (planetCount >= 8) {
      rashiPos = { x: cfg.center.x, y: 90 };
      const capacities = [3, 3, 2, 2, 2];
      const rowYs = [14, 28, 42, 56, 70];
      const spreads = [40, 36, 25, 24, 0];
      let remaining = planetCount;
      capacities.forEach((capacity, rowIndex) => {
        const count = Math.min(remaining, capacity);
        for (let col = 0; col < count; col++) {
          const offset = count === 1 ? 0 : count === 2
            ? (col === 0 ? -spreads[rowIndex] : spreads[rowIndex])
            : (col - 1) * spreads[rowIndex];
          planetPositions.push({ x: cfg.center.x + offset, y: rowYs[rowIndex] });
        }
        remaining -= count;
      });
      // Defensive fallback for future custom chart bodies with >12 labels:
      // preserve every name rather than silently truncating the source list.
      for (let extra = 0; extra < remaining; extra++) {
        planetPositions.push({ x: cfg.center.x, y: 76 + extra * 7 });
      }
    } else if (planetCount <= 2) {
      rashiPos = { x: cfg.center.x, y: 60 };
      planetPositions = Array.from({ length: planetCount }, (_, idx) => {
        if (planetCount === 1) return { x: cfg.center.x, y: 29 };
        return { x: cfg.center.x + (idx === 0 ? -35 : 35), y: 29 };
      });
    } else if (planetCount <= 4) {
      rashiPos = { x: cfg.center.x, y: 68 };
      planetPositions = Array.from({ length: planetCount }, (_, idx) => {
        const row = Math.floor(idx / 2);
        const col = idx % 2;
        const isLastSingleInRow = idx === planetCount - 1 && planetCount % 2 === 1;
        const spread = row === 0 ? 37 : 30;
        const xOffset = isLastSingleInRow ? 0 : col === 0 ? -spread : spread;
        return {
          x: cfg.center.x + xOffset,
          y: 21 + row * 18.5
        };
      });
    } else {
      rashiPos = { x: cfg.center.x, y: 73 };
      planetPositions = Array.from({ length: planetCount }, (_, idx) => {
        if (idx < 3) {
          return { x: cfg.center.x + (idx - 1) * 44, y: 18 };
        }
        const remIdx = idx - 3;
        const row = Math.floor(remIdx / 2);
        const col = remIdx % 2;
        const isLastSingle = idx === planetCount - 1 && (planetCount - 3) % 2 === 1;
        return {
          x: cfg.center.x + (isLastSingle ? 0 : col === 0 ? -30 : 30),
          y: 36 + row * 16
        };
      });
    }
  } else if (cfg.boxType === 'bottomTri') {
    // Bottom triangle (Houses 6, 8): Rashi number in upper apex area, planets in wide lower span
    if (planetCount >= 8) {
      const topLayout = computeCollisionFreeHouseLayout(houseNumber === 6 ? 2 : 12, planetCount);
      rashiPos = { x: topLayout.rashiPos.x, y: 400 - topLayout.rashiPos.y };
      planetPositions = topLayout.planetPositions.map(pos => ({ x: pos.x, y: 400 - pos.y }));
    } else if (planetCount <= 2) {
      rashiPos = { x: cfg.center.x, y: 340 };
      planetPositions = Array.from({ length: planetCount }, (_, idx) => {
        if (planetCount === 1) return { x: cfg.center.x, y: 371 };
        return { x: cfg.center.x + (idx === 0 ? -35 : 35), y: 371 };
      });
    } else if (planetCount <= 4) {
      rashiPos = { x: cfg.center.x, y: 332 };
      planetPositions = Array.from({ length: planetCount }, (_, idx) => {
        const row = Math.floor(idx / 2);
        const col = idx % 2;
        const isLastSingleInRow = idx === planetCount - 1 && planetCount % 2 === 1;
        const spread = row === 0 ? 30 : 37;
        const xOffset = isLastSingleInRow ? 0 : col === 0 ? -spread : spread;
        return {
          x: cfg.center.x + xOffset,
          y: 360.5 + row * 18.5
        };
      });
    } else {
      rashiPos = { x: cfg.center.x, y: 327 };
      planetPositions = Array.from({ length: planetCount }, (_, idx) => {
        if (idx < 3) {
          return { x: cfg.center.x + (idx - 1) * 44, y: 382 };
        }
        const remIdx = idx - 3;
        const row = Math.floor(remIdx / 2);
        const col = remIdx % 2;
        const isLastSingle = idx === planetCount - 1 && (planetCount - 3) % 2 === 1;
        return {
          x: cfg.center.x + (isLastSingle ? 0 : col === 0 ? -30 : 30),
          y: 364 - row * 16
        };
      });
    }
  } else {
    // Side vertical triangles (Houses 3, 5 on Left; Houses 9, 11 on Right)
    const isLeftTri = houseNumber === 3 || houseNumber === 5;
    if (planetCount <= 2) {
      const rowSpacing = 19;
      const totalItems = planetCount + 1;
      const startY = cfg.center.y - ((totalItems - 1) * rowSpacing) / 2;
      const safeX = isLeftTri ? 42 : 358;
      rashiPos = { x: safeX, y: startY };
      planetPositions = Array.from({ length: planetCount }, (_, idx) => ({
        x: safeX,
        y: startY + (idx + 1) * rowSpacing
      }));
    } else if (planetCount >= 11) {
      // The outer triangle is only 132px high at x=34/366. Use a compact
      // centered vertical stack for 11 labels; all centers stay inside it.
      rashiPos = { x: isLeftTri ? 76 : 324, y: cfg.center.y };
      const rowSpacing = 12;
      const startY = cfg.center.y - ((planetCount - 1) * rowSpacing) / 2;
      const planetColX = isLeftTri ? 34 : 366;
      planetPositions = Array.from({ length: planetCount }, (_, idx) => ({
        x: planetColX,
        y: startY + idx * rowSpacing
      }));
    } else {
      // Place Rashi number near inner apex and stack planets along the taller outer column
      rashiPos = { x: isLeftTri ? 76 : 324, y: cfg.center.y };
      const rowSpacing = planetCount >= 5 ? 14.5 : planetCount === 4 ? 16 : 17.5;
      const startY = cfg.center.y - ((planetCount - 1) * rowSpacing) / 2;
      const planetColX = isLeftTri ? 34 : 366;
      planetPositions = Array.from({ length: planetCount }, (_, idx) => ({
        x: planetColX,
        y: startY + idx * rowSpacing
      }));
    }
  }

  return {
    rashiPos,
    planetPositions,
    planetFontSizePx,
    degreeFontSizePx
  };
}

interface KundliChartProps {
  planets: PlanetPosition[];
  ascendant: HouseCusp;
  chartTitle?: string;
  subTitle?: string;
  ashtakavarga?: AshtakavargaAnalysis;
  /** Extra chart badges are opt-in, never inherited by D9/other charts. */
  overlayMode?: 'standard' | 'natal-lagna' | 'ashtakavarga';
  houseActivations?: Record<number, KPActiveHouseItem | KundliHouseActivationBadgeData>;
  showHouseActivation?: boolean;
  selectedHouseNumber?: number | null;
  hideHeaderTitle?: boolean;
  highlightManglikMarsHouse?: boolean;
  className?: string;
  svgClassName?: string;
  onHouseClick?: (houseNumber: number, signIndex: number) => void;
}

export const KundliChart: React.FC<KundliChartProps> = React.memo(({
  planets,
  ascendant,
  chartTitle = '',
  subTitle,
  ashtakavarga,
  overlayMode = 'standard',
  houseActivations,
  showHouseActivation = false,
  selectedHouseNumber = null,
  hideHeaderTitle = false,
  highlightManglikMarsHouse = false,
  className = '',
  svgClassName = '',
  onHouseClick
}) => {
  const ascSignIdx = ascendant.signIndex; // 0 to 11
  const overlayVisibility = getKundliOverlayVisibility(overlayMode);

  // Group planets by house (1 to 12) synchronized with ascSignIdx
  const planetsByHouse = useMemo(() => {
    const map: Record<number, PlanetPosition[]> = {};
    for (let h = 1; h <= 12; h++) map[h] = [];
    planets.forEach(p => {
      const h = ((p.signIndex - ascSignIdx + 12) % 12) + 1;
      if (map[h]) {
        map[h].push(p);
      }
    });
    return map;
  }, [planets, ascSignIdx]);

  // Resolve calculated Ashtakavarga bindus per sign (0 = Aries ... 11 = Pisces)
  const activeAvData = useMemo(() => {
    if (!overlayVisibility.showAshtakavarga || !ashtakavarga) return null;
    return {
      total: ashtakavarga.totalBindus,
      bindusBySign: ashtakavarga.sav
    };
  }, [ashtakavarga, overlayVisibility.showAshtakavarga]);

  // North Indian Diamond coordinates (ViewBox 0 0 400 400)
  // House 1 is top center diamond
  const renderNorthIndian = () => {
    // Sign index (0..11) and Rashi number (1..12) in each house
    const signIndexInHouse = (h: number) => (ascSignIdx + (h - 1)) % 12;
    const signInHouse = (h: number) => signIndexInHouse(h) + 1;

    const houseCenters = NORTH_INDIAN_HOUSE_CENTERS;

    // Geometric polygon boundary points for each of the 12 houses (ViewBox 0 0 400 400)
    const housePolygons: Record<number, string> = {
      1: '200,0 300,100 200,200 100,100',
      2: '0,0 200,0 100,100',
      3: '0,0 100,100 0,200',
      4: '0,200 100,100 200,200 100,300',
      5: '0,200 100,300 0,400',
      6: '0,400 100,300 200,400',
      7: '200,200 300,300 200,400 100,300',
      8: '200,400 300,300 400,400',
      9: '400,200 300,300 400,400',
      10: '200,200 300,100 400,200 300,300',
      11: '400,0 400,200 300,100',
      12: '400,0 200,0 300,100'
    };

    return (
      <svg
        viewBox="0 0 400 400"
        data-testid="kundli-north-indian-svg"
        data-chart-design="saffron-thin-unified-v2"
        role={onHouseClick ? 'group' : 'img'}
        aria-label={chartTitle ? `उत्तर भारतीय कुंडली — ${chartTitle}` : 'उत्तर भारतीय कुंडली'}
        shapeRendering="geometricPrecision"
        className={`w-full max-w-[min(100%,520px)] max-h-[calc(100dvh-285px)] min-h-[260px] aspect-square mx-auto block select-none drop-shadow-xs font-devanagari ${svgClassName}`.trim()}
      >
        <KundliSaffronFrame>
          <SvgBrandWatermark centerX={200} centerY={200} width={148} opacityScale={0.65} />
        </KundliSaffronFrame>

        {/* Subtle Lagna Marker inside 1st House top corner */}
        <text
          x="200"
          y={activeAvData ? 38 : 19}
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-[#0F766E]/80 font-extrabold text-[9.5px] pointer-events-none"
        >
          लग्न
        </text>

        {/* Houses content */}
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(h => {
          const cfg = houseCenters[h];
          const sIdx = signIndexInHouse(h);
          const sNum = signInHouse(h);
          const pList = planetsByHouse[h] || [];
          const avBindu = activeAvData ? activeAvData.bindusBySign[sIdx] : undefined;
          // KP House Activation is strictly indexed by House Number h (1..12), NEVER by Rashi (sIdx)!
          const houseAct = overlayVisibility.showHouseActivation && showHouseActivation && houseActivations ? houseActivations[h] : undefined;
          const isHighActivation = Boolean(houseAct && houseAct.activationPercent > 50);
          const isHouseSelected = overlayVisibility.showHouseActivation && selectedHouseNumber === h;
          const isManglikRedHouse = Boolean(highlightManglikMarsHouse && isManglikMarsBhava(h, pList));

          // Compute collision-free Rashi number and planet coordinates for this house
          const {
            rashiPos,
            planetPositions,
            planetFontSizePx,
            degreeFontSizePx
          } = computeCollisionFreeHouseLayout(h, pList.length);

          return (
            <g
              key={`north-h-${h}`}
              data-testid={`kundli-house-container-${h}`}
              data-house={h}
              data-sign-index={sIdx}
              data-rashi={sNum}
              data-manglik-red-house={isManglikRedHouse ? 'true' : undefined}
              onClick={
                onHouseClick
                  ? e => {
                      e.stopPropagation();
                      onHouseClick(h, sIdx);
                    }
                  : undefined
              }
              onKeyDown={
                onHouseClick
                  ? e => {
                      if (e.key !== 'Enter' && e.key !== ' ') return;
                      e.preventDefault();
                      e.stopPropagation();
                      onHouseClick(h, sIdx);
                    }
                  : undefined
              }
              role={onHouseClick ? 'button' : undefined}
              tabIndex={onHouseClick ? 0 : undefined}
              aria-label={onHouseClick ? `${h}वाँ भाव, राशि ${sNum}` : undefined}
              aria-pressed={onHouseClick ? isHouseSelected : undefined}
              className={onHouseClick ? 'cursor-pointer group focus:outline-none' : 'group'}
            >
              {/* Clickable polygon hitarea covering entire house boundary + activation / Manglik red highlight */}
              {(onHouseClick || isHighActivation || isManglikRedHouse) && (
                <polygon
                  data-testid={`kundli-house-hitarea-${h}`}
                  data-high-activation={isHighActivation ? 'true' : 'false'}
                  data-manglik-red={isManglikRedHouse ? 'true' : 'false'}
                  points={housePolygons[h]}
                  fill={
                    isManglikRedHouse
                      ? '#FCA5A5'
                      : isHouseSelected
                        ? '#0F766E'
                        : isHighActivation
                          ? '#10B981'
                          : '#000000'
                  }
                  fillOpacity={
                    isManglikRedHouse
                      ? 0.45
                      : isHouseSelected
                        ? 0.12
                        : isHighActivation
                          ? 0.10
                          : 0
                  }
                  stroke={
                    isManglikRedHouse
                      ? '#DC2626'
                      : isHighActivation
                        ? '#059669'
                        : undefined
                  }
                  strokeWidth={
                    isManglikRedHouse
                      ? 2.2
                      : isHighActivation
                        ? 1.4
                        : undefined
                  }
                  strokeDasharray={isHighActivation && !isManglikRedHouse ? '3,2' : undefined}
                  pointerEvents="all"
                  className="transition-colors group-hover:fill-[#0F766E]/8 group-focus-visible:stroke-[#0F766E] group-focus-visible:stroke-[3px]"
                />
              )}
              {/* Ashtakavarga Bindu Badge for this Rashi (outer edge, distinct from centered Rashi & planets) */}
              {avBindu !== undefined && (
                <g
                  data-testid={`d1-chart-av-house-${h}`}
                  data-sign-index={sIdx}
                  data-rashi={sNum}
                  data-bindus={avBindu}
                  transform={`translate(${cfg.avPos.x}, ${cfg.avPos.y})`}
                >
                  <rect
                    x="-11"
                    y="-7.5"
                    width="22"
                    height="15"
                    rx="4.5"
                    fill="#F0FDFA"
                    stroke="#0F766E"
                    strokeWidth="0.9"
                  />
                  <text
                    x="0"
                    y="0.5"
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="fill-[#0F766E] font-extrabold text-[9.5px]"
                  >
                    {avBindu}
                  </text>
                </g>
              )}

              {/* KP House Activation % Badge (0-100%, indexed strictly by House h=1..12, color-coded Green/Yellow/Light Gray) */}
              {houseAct !== undefined && (() => {
                const pct = houseAct.activationPercent;
                const lvl = houseAct.level;
                const badgeFill =
                  lvl === 'high' ? '#DCFCE7' : lvl === 'medium' ? '#FEF3C7' : '#F1F5F9';
                const badgeStroke =
                  lvl === 'high' ? '#15803D' : lvl === 'medium' ? '#D97706' : '#94A3B8';
                const badgeTextColor =
                  lvl === 'high' ? '#14532D' : lvl === 'medium' ? '#78350F' : '#334155';
                const fullTooltip =
                  houseAct.badgeLabelHindi || `${h}वाँ भाव — ${pct}%`;

                return (
                  <g
                    data-testid={`kundli-house-kp-badge-${h}`}
                    data-house={h}
                    data-activation-percent={pct}
                    data-activation-level={lvl}
                    transform={`translate(${cfg.kpPos.x}, ${cfg.kpPos.y})`}
                    onClick={
                      onHouseClick
                        ? e => {
                            e.stopPropagation();
                            onHouseClick(h, sIdx);
                          }
                        : undefined
                    }
                  >
                    <title>{fullTooltip}</title>
                    <rect
                      x="-13.5"
                      y="-7"
                      width="27"
                      height="14"
                      rx="4"
                      fill={badgeFill}
                      stroke={badgeStroke}
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="0.5"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={badgeTextColor}
                      style={{ fontWeight: 800, fontSize: '8.5px' }}
                    >
                      {pct}%
                    </text>
                  </g>
                );
              })()}

              {/* Centered Extra Bold Rashi Sign Number (1-12, Font Weight 800) inside each of the 12 boxes; Lagna Rashi also displays Compact Superscript Bold (700) 10-11px degree in deep orange */}
              {(() => {
                const lagnaSignIdx =
                  typeof ascendant.lagnaSignIndex === 'number'
                    ? ((Math.floor(ascendant.lagnaSignIndex) % 12) + 12) % 12
                    : ascSignIdx;
                const rawLagnaDeg =
                  typeof ascendant.lagnaDegreeInSign === 'number'
                    ? ascendant.lagnaDegreeInSign
                    : ascendant.degreeInSign;
                const lagnaDegreeInt =
                  typeof rawLagnaDeg === 'number' && Number.isFinite(rawLagnaDeg)
                    ? Math.floor(((rawLagnaDeg % 30) + 30) % 30)
                    : null;
                const isLagnaRashi = sIdx === lagnaSignIdx;

                return (
                  <text
                    data-testid={`kundli-house-rashi-${h}`}
                    data-house={h}
                    data-rashi={sNum}
                    data-is-lagna-rashi={isLagnaRashi ? 'true' : undefined}
                    x={rashiPos.x}
                    y={rashiPos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#B45309"
                    stroke="#FFFFFF"
                    strokeWidth="3"
                    paintOrder="stroke"
                    style={{ fontWeight: 800 }}
                    className="fill-[#B45309] font-extrabold font-black text-[16px] tabular-nums"
                  >
                    {sNum}
                    {isLagnaRashi && lagnaDegreeInt !== null && (
                      <tspan
                        data-testid="kundli-lagna-rashi-degree"
                        dx="0.5"
                        dy="-4.5"
                        stroke="#FFFFFF"
                        strokeWidth="2.4"
                        paintOrder="stroke"
                        style={{ fontWeight: 700, fontSize: '10.5px', fill: '#B45309' }}
                        className="fill-[#B45309] font-bold text-[10.5px] tabular-nums"
                      >
                        {lagnaDegreeInt}°
                      </tspan>
                    )}
                  </text>
                );
              })()}

              {/* Collision-Free Planet Names, Bold Degrees (Font Weight 800), Vakri (*) & Asta (^) markers inside this house */}
              <g data-testid={`kundli-house-planets-${h}`}>
                {pList.map((p, idx) => {
                  const pos = planetPositions[idx] || { x: cfg.center.x, y: cfg.center.y + 18 };
                  const isSunOrMoon = p.id === 'sun' || p.id === 'moon';
                  const isMarsInManglikRedHouse =
                    isManglikRedHouse && (p.id === 'mars' || p.name === 'Mars' || p.hindiName === 'मंगल');
                  const hasCustomColor = Boolean(p.customColorHex);
                  const shortSymbol = getShortGrahaHindiSymbol(p.id || p.name, p.hindiName);
                  const displayLabel = p.customChartLabel
                    ? p.customChartLabel
                    : `${shortSymbol}${p.isRetrograde ? '*' : ''}`;
                  // ^ denotes computed combustion (अस्त); retain marker even with custom chart labels.
                  const labelWithCombust = p.isCombust && !displayLabel.includes('^') ? `${displayLabel}^` : displayLabel;
                  const planetStyle: React.CSSProperties = {
                    fontWeight: 800,
                    ...(hasCustomColor ? { fill: p.customColorHex } : {}),
                    fontSize: `${planetFontSizePx}px`
                  };
                  const degreeStyle: React.CSSProperties = {
                    fontWeight: 800,
                    ...(hasCustomColor ? { fill: p.customColorHex } : {}),
                    fontSize: `${degreeFontSizePx}px`
                  };
                  return (
                    <text
                      key={p.id}
                      data-testid={`kundli-planet-label-${p.id}`}
                      data-transit-overlay={p.isTransitOverlay ? 'true' : undefined}
                      data-planet-color={p.customColorHex || undefined}
                      x={pos.x}
                      y={pos.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      stroke="#FFFFFF"
                      strokeWidth="2.5"
                      paintOrder="stroke"
                      style={planetStyle}
                      className={`text-[15px] font-extrabold ${
                        hasCustomColor
                          ? ''
                          : isMarsInManglikRedHouse
                            ? 'fill-[#B91C1C]'
                            : isSunOrMoon
                              ? 'fill-[#B45309]'
                              : p.isRetrograde
                                ? 'fill-red-600'
                                : 'fill-[#163B39]'
                      }`}
                    >
                      <title>{`${p.hindiName || p.name}${p.isRetrograde ? ' (वक्री *)' : ''}${p.isCombust ? ' (अस्त ^)' : ''}`}</title>
                      {labelWithCombust}
                      <tspan
                        data-testid={`kundli-planet-degree-${p.id}`}
                        style={degreeStyle}
                        className={`text-[11px] font-extrabold tabular-nums ${
                          hasCustomColor
                            ? ''
                            : isMarsInManglikRedHouse
                              ? 'fill-[#B91C1C]'
                              : 'fill-[#163B39]'
                        }`}
                      >
                        {' '}{Math.floor(p.degreeInSign)}°
                      </tspan>
                    </text>
                  );
                })}
              </g>
            </g>
          );
        })}
      </svg>
    );
  };

  return (
    <div
      className={`bg-transparent rounded-xl ${
        hideHeaderTitle ? 'p-0 border-0 shadow-none' : 'p-0.5 sm:p-2 border border-[#E2ECE8] shadow-xs'
      } w-full relative group/chart ${className}`}
    >
      {!hideHeaderTitle && chartTitle && (
        <div className="px-1.5 pt-1 pb-1 mb-1 border-b border-[#E2ECE8] flex items-center justify-between gap-2">
          <h3 className="font-bold text-[#163B39] text-xs sm:text-sm font-devanagari flex items-center gap-1.5 min-w-0">
            <span className="w-2 h-2 rounded-full bg-[#0F766E] inline-block shrink-0" />
            <span className="truncate">{chartTitle}</span>
          </h3>
        </div>
      )}

      {/* Render North Indian Chart SVG: consistent thin-line geometry on every screen. */}
      <div className="w-full relative">
        {renderNorthIndian()}
      </div>
      {(planets.some(p => p.isCombust) || planets.some(p => p.isRetrograde)) && (
        <div data-testid="kundli-marker-legend" className="text-[10px] text-[#4A6B68] text-right px-1 pt-0.5 font-semibold">
          {planets.some(p => p.isCombust) && <span>^ = अस्त ग्रह</span>}
          {planets.some(p => p.isCombust) && planets.some(p => p.isRetrograde) && <span>{' • '}</span>}
          {planets.some(p => p.isRetrograde) && <span>* = वक्री ग्रह</span>}
        </div>
      )}
    </div>
  );
});



