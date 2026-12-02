import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw
} from 'lucide-react';
import { getVedicGrahaHindiName, type PlanetPosition } from '../engine/astronomy.ts';
import type { VarshaphalCompleteAnalysis } from '../engine/varshphalEngine.ts';
import { KundliChart } from './KundliChart.tsx';

export interface VarshphalViewProps {
  vp: VarshaphalCompleteAnalysis;
  varshaphalYear: number;
  minYear: number;
  maxYear: number;
  onChangeYear: (year: number) => void;
}

export const VarshphalView: React.FC<VarshphalViewProps> = ({
  vp,
  varshaphalYear,
  minYear,
  maxYear,
  onChangeYear
}) => {
  const [isChartFullScreen, setIsChartFullScreen] = useState<boolean>(false);
  const [showAll16Yogas, setShowAll16Yogas] = useState<boolean>(false);

  // Full-screen interactive zoom & pan state
  const [scale, setScale] = useState<number>(1);
  const [translate, setTranslate] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const lastTapRef = useRef<number>(0);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1);
  const dragStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);

  const handleResetZoomPan = useCallback(() => {
    setScale(1);
    setTranslate({ x: 0, y: 0 });
  }, []);

  // Reset zoom/pan whenever full-screen opens or closes, and support Escape key to exit full-screen
  useEffect(() => {
    if (!isChartFullScreen) {
      setScale(1);
      setTranslate({ x: 0, y: 0 });
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsChartFullScreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isChartFullScreen]);

  // Build chart planets list with Muntha ('मुं') marker included for collision-free rendering on KundliChart
  const chartPlanetsWithMuntha = useMemo<PlanetPosition[]>(() => {
    const munthaOverlay: PlanetPosition = {
      id: 'muntha_marker',
      name: 'Muntha',
      hindiName: 'मुंथा',
      symbol: 'मुं',
      longitude: vp.munthaSignIndex * 30 + vp.munthaDegreeInSign,
      signIndex: vp.munthaSignIndex,
      signName: vp.varshaHouses.find(h => h.signIndex === vp.munthaSignIndex)?.signName || '',
      signHindiName: vp.munthaSignHindi,
      degreeInSign: vp.munthaDegreeInSign,
      degFormatted: vp.munthaDegreeFormatted,
      nakshatraIndex: 0,
      nakshatraName: '',
      nakshatraHindiName: '',
      nakshatraLord: '',
      pada: 1,
      isRetrograde: false,
      isCombust: false,
      speed: 0,
      dignity: 'Neutral',
      dignityHindi: 'मुंथा',
      house: vp.munthaHouseFromVarshaLagna,
      customChartLabel: 'मुं',
      customColorHex: '#0F766E'
    };
    return [...vp.varshaPlanets, munthaOverlay];
  }, [vp]);

  const clampYear = (y: number) => Math.max(minYear, Math.min(maxYear, y));

  // Touch handlers for Pinch-Zoom, Pan, and Double-Tap Reset inside Full-Screen Chart
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      pinchStartScaleRef.current = scale;
      dragStartRef.current = null;
    } else if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        // Double tap reset
        handleResetZoomPan();
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;
      dragStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        origX: translate.x,
        origY: translate.y
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / Math.max(10, pinchStartDistRef.current);
      const nextScale = Math.max(1, Math.min(4, Number((pinchStartScaleRef.current * ratio).toFixed(2))));
      setScale(nextScale);
    } else if (e.touches.length === 1 && dragStartRef.current) {
      const dx = e.touches[0].clientX - dragStartRef.current.x;
      const dy = e.touches[0].clientY - dragStartRef.current.y;
      setTranslate({
        x: Math.max(-320, Math.min(320, Math.round(dragStartRef.current.origX + dx))),
        y: Math.max(-320, Math.min(320, Math.round(dragStartRef.current.origY + dy)))
      });
    }
  };

  const handleTouchEnd = () => {
    pinchStartDistRef.current = null;
    dragStartRef.current = null;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: translate.x,
      origY: translate.y
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setTranslate({
      x: Math.max(-320, Math.min(320, Math.round(dragStartRef.current.origX + dx))),
      y: Math.max(-320, Math.min(320, Math.round(dragStartRef.current.origY + dy)))
    });
  };

  const handleMouseUp = () => {
    dragStartRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.2 : -0.2;
    setScale(prev => {
      const next = Math.max(1, Math.min(4, Number((prev + delta).toFixed(2))));
      if (next === 1) {
        setTranslate({ x: 0, y: 0 });
      }
      return next;
    });
  };

  const currentYear = new Date().getFullYear();
  const displayedYogas = showAll16Yogas
    ? vp.tajikaYogas
    : vp.activeTajikaYogas.length > 0
      ? vp.activeTajikaYogas
      : vp.tajikaYogas.slice(0, 4);

  return (
    <div
      data-testid="varshaphal-view-root"
      className="space-y-1.5 text-xs text-[#163B39] font-devanagari"
    >
      {/* 1. COMPACT HEADER: वर्षफल वर्ष, Prev/Next Controls, स्थानीय वर्ष प्रवेश समय, आयु और वर्ष लग्न */}
      <div
        data-testid="varshaphal-compact-header"
        className="px-2 py-1.5 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] space-y-1"
      >
        <div className="flex flex-wrap items-center justify-between gap-1">
          {/* Year Selector with compact Previous / Next controls */}
          <div className="flex items-center gap-1">
            <label htmlFor="vp-year-input" className="font-extrabold text-[#163B39] text-[11.5px]">
              वर्ष:
            </label>
            <button
              type="button"
              data-testid="varshaphal-prev-year-btn"
              aria-label="पिछला वर्ष"
              disabled={varshaphalYear <= minYear}
              onClick={() => onChangeYear(clampYear(varshaphalYear - 1))}
              className="w-6 h-6 rounded-md bg-white hover:bg-[#CCFBF1]/50 active:bg-[#CCFBF1] border border-[#E2ECE8] text-[#0F766E] flex items-center justify-center disabled:opacity-40 cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <input
              id="vp-year-input"
              data-testid="varshaphal-year-input"
              type="number"
              min={minYear}
              max={maxYear}
              value={varshaphalYear}
              onChange={e => {
                const val = Number(e.target.value);
                if (!Number.isNaN(val) && val >= minYear && val <= maxYear) {
                  onChangeYear(val);
                } else if (e.target.value === '') {
                  onChangeYear(currentYear);
                }
              }}
              className="w-13 h-6 px-1 text-center rounded-md bg-white border border-[#E2ECE8] font-mono font-extrabold text-xs text-[#0F766E] tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <button
              type="button"
              data-testid="varshaphal-next-year-btn"
              aria-label="अगला वर्ष"
              disabled={varshaphalYear >= maxYear}
              onClick={() => onChangeYear(clampYear(varshaphalYear + 1))}
              className="w-6 h-6 rounded-md bg-white hover:bg-[#CCFBF1]/50 active:bg-[#CCFBF1] border border-[#E2ECE8] text-[#0F766E] flex items-center justify-center disabled:opacity-40 cursor-pointer transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            {varshaphalYear !== currentYear && (
              <button
                type="button"
                data-testid="varshaphal-current-year-btn"
                onClick={() => onChangeYear(clampYear(currentYear))}
                className="h-6 px-1.5 rounded-md bg-white hover:bg-[#CCFBF1]/40 border border-[#E2ECE8] text-[10.5px] font-bold text-[#0F766E] cursor-pointer transition-colors whitespace-nowrap"
              >
                {currentYear}
              </button>
            )}
          </div>

          {/* Inline Age & Varsha Lagna quick metrics */}
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#163B39]">
            <span data-testid="varshaphal-header-age">
              आयु: <strong className="text-[#0F766E] tabular-nums">{vp.ageCompleted}</strong> ({vp.enteringYearNumber}वाँ)
            </span>
            <span aria-hidden="true" className="text-[#4A6B68]">·</span>
            <span data-testid="varshaphal-header-lagna">
              लग्न: <strong className="text-[#0F766E]">{vp.varshaAscendant.signHindiName} {Math.floor(vp.varshaAscendant.degreeInSign)}°</strong>
            </span>
          </div>
        </div>

        {/* Local Solar Return Date/Time & Ayanamsha Verification Bar */}
        <div
          data-testid="varshaphal-header-pravesh"
          className="pt-0.5 border-t border-[#E2ECE8]/80 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10.5px] text-[#4A6B68]"
        >
          <div>
            <span className="font-bold text-[#163B39]">वर्ष प्रवेश: </span>
            <span className="font-mono font-extrabold text-[#0F766E] tabular-nums">
              {vp.solarReturnLocalDate}, {vp.solarReturnLocalTime}
            </span>
            <span> ({vp.solarReturnVaraHindi} · {vp.isDayVarsha ? 'दिन' : 'रात्रि'})</span>
          </div>
          <div className="font-mono text-[10px] text-[#4A6B68] tabular-nums">
            {vp.solarReturnTimezoneLabel.split(' ')[0]} · {vp.ayanamshaChoice}: {vp.ayanamshaDegreesFormatted}
          </div>
        </div>
      </div>

      {/* 2. SUMMARY CARDS: 2-Column Compact Layout (वर्ष लग्न, मुंथा राशि एवं भाव, मुंथेश, वर्षेश) */}
      <div
        data-testid="varshaphal-summary-cards"
        className="grid grid-cols-2 gap-1.5"
      >
        <div
          data-testid="vp-card-varsha-lagna"
          className="px-2 py-1.5 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] flex flex-col justify-between leading-tight"
        >
          <span className="text-[10px] font-bold text-[#4A6B68]">वर्ष लग्न</span>
          <strong className="text-xs font-extrabold text-[#0F766E]">
            {vp.varshaAscendant.signHindiName} ({vp.varshaAscendant.degFormatted})
          </strong>
          <span className="text-[10px] text-[#163B39] font-semibold">
            स्वामी: {vp.varshaLagneshHindi} (भाव {vp.varshaLagneshPlacedHouse})
          </span>
        </div>

        <div
          data-testid="vp-card-muntha"
          className="px-2 py-1.5 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] flex flex-col justify-between leading-tight"
        >
          <span className="text-[10px] font-bold text-[#4A6B68]">मुंथा राशि एवं भाव</span>
          <strong className="text-xs font-extrabold text-[#B45309]">
            {vp.munthaSignHindi} (भाव {vp.munthaHouseFromVarshaLagna})
          </strong>
          <span className="text-[10px] text-[#163B39] font-semibold">
            जन्म से {vp.munthaHouseFromNatalLagna}वां · {vp.munthaDegreeFormatted}
          </span>
        </div>

        <div
          data-testid="vp-card-munthesh"
          className="px-2 py-1.5 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] flex flex-col justify-between leading-tight"
        >
          <span className="text-[10px] font-bold text-[#4A6B68]">मुंथेश</span>
          <strong className="text-xs font-extrabold text-[#163B39]">
            {vp.munthaLordHindi} · भाव {vp.muntheshPlacedHouse} ({vp.muntheshPlacedSignHindi})
          </strong>
          <span className="text-[10px] text-[#4A6B68] font-semibold tabular-nums">
            बल: {vp.muntheshViswaBala}/20 · {vp.muntheshDignityHindi}
          </span>
        </div>

        <div
          data-testid="vp-card-varshesh"
          className="px-2 py-1.5 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] flex flex-col justify-between leading-tight"
        >
          <span className="text-[10px] font-bold text-[#4A6B68]">वर्षेश</span>
          <strong className="text-xs font-extrabold text-[#0F766E]">
            {vp.varsheshNameHindi} · भाव {vp.varsheshPlacedHouse} ({vp.varsheshPlacedSignHindi})
          </strong>
          <span className="text-[10px] text-[#4A6B68] font-semibold tabular-nums">
            बल: {vp.varsheshViswaBala}/20 · नीलकंठी नियम
          </span>
        </div>
      </div>

      {/* 3. PROFESSIONAL KUNDALI: Responsive 1:1 Chart + Click to Open Full Screen */}
      <div
        data-testid="varshaphal-kundli-chart"
        onClick={() => setIsChartFullScreen(true)}
        role="button"
        tabIndex={0}
        aria-label="वर्षफल कुंडली पूर्ण स्क्रीन में खोलें"
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsChartFullScreen(true);
          }
        }}
        className="p-1 sm:p-2 rounded-xl bg-white border border-[#E2ECE8] max-w-[500px] mx-auto w-full cursor-pointer hover:border-[#0F766E] transition-colors space-y-1"
      >
        <div className="flex items-center justify-between px-1 pb-0.5 border-b border-[#E2ECE8]/70">
          <span className="text-[11px] sm:text-xs font-extrabold text-[#163B39]">
            वर्ष प्रवेश कुंडली ({vp.targetYear}) — मुंथा (मुं): {vp.munthaSignHindi} (भाव {vp.munthaHouseFromVarshaLagna})
          </span>
          <button
            type="button"
            data-testid="varshaphal-open-fullscreen-btn"
            onClick={e => {
              e.stopPropagation();
              setIsChartFullScreen(true);
            }}
            className="px-2 py-0.5 rounded-lg bg-[#F6FBF9] hover:bg-[#CCFBF1]/50 border border-[#E2ECE8] text-[10.5px] font-bold text-[#0F766E] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Maximize2 className="w-3 h-3" />
            <span>फुल स्क्रीन</span>
          </button>
        </div>

        <div className="w-full aspect-square mx-auto">
          <KundliChart
            planets={chartPlanetsWithMuntha}
            ascendant={vp.varshaAscendant}
            hideHeaderTitle={true}
            className="!p-0 !border-0 !shadow-none w-full h-full"
            svgClassName="!w-full !h-full !min-h-0 !max-h-none !max-w-none aspect-square"
          />
        </div>
      </div>

      {/* 6. COMPACT PLANET TABLE: ग्रह, राशि, अंश, नक्षत्र, चरण और वक्री स्थिति */}
      <div
        data-testid="varshaphal-planet-table-section"
        className="rounded-xl bg-white border border-[#E2ECE8] overflow-hidden"
      >
        <div className="px-2.5 py-1.5 bg-[#F6FBF9] border-b border-[#E2ECE8] flex items-center justify-between">
          <h5 className="font-extrabold text-[#163B39] text-xs">
            वर्षफल स्पष्ट ग्रह स्थिति (कुंडली समक्रमित)
          </h5>
          <span className="text-[10.5px] font-semibold text-[#4A6B68]">
            (व) = वक्री · * = अस्त
          </span>
        </div>
        <div className="overflow-x-auto">
          <table
            data-testid="varshaphal-planet-table"
            className="w-full text-left text-[11.5px] sm:text-xs border-collapse"
          >
            <thead>
              <tr className="bg-[#F6FBF9]/60 text-[#4A6B68] border-b border-[#E2ECE8]">
                <th className="py-1.5 px-2 font-bold">ग्रह</th>
                <th className="py-1.5 px-2 font-bold">राशि</th>
                <th className="py-1.5 px-2 font-bold">अंश</th>
                <th className="py-1.5 px-2 font-bold">नक्षत्र</th>
                <th className="py-1.5 px-1.5 font-bold text-center">चरण</th>
                <th className="py-1.5 px-2 font-bold">वक्री / भाव</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2ECE8]">
              {/* Row 0: Varsha Lagna */}
              <tr className="bg-[#F6FBF9]/40">
                <td className="py-1.5 px-2 font-extrabold text-[#0F766E]">वर्ष लग्न</td>
                <td className="py-1.5 px-2 font-bold text-[#163B39]">{vp.varshaAscendant.signHindiName}</td>
                <td className="py-1.5 px-2 font-mono font-bold text-[#0F766E] tabular-nums">
                  {vp.varshaAscendant.degFormatted}
                </td>
                <td className="py-1.5 px-2 text-[#163B39]">{vp.varshaAscendant.nakshatraName || '—'}</td>
                <td className="py-1.5 px-1.5 text-center font-mono font-bold tabular-nums">
                  {Math.floor((vp.varshaAscendant.longitude % (360 / 27)) / (360 / 108)) + 1}
                </td>
                <td className="py-1.5 px-2 font-bold text-[#0F766E]">भाव 1 (लग्न)</td>
              </tr>

              {/* Rows 1..9: Verified 9 Vedic Planets */}
              {vp.varshaPlanets.map(p => (
                <tr key={p.id} data-testid={`varshaphal-planet-row-${p.id}`} className="hover:bg-[#F6FBF9]">
                  <td className="py-1.5 px-2 font-bold text-[#163B39] whitespace-nowrap">
                    {getVedicGrahaHindiName(p.id, p.hindiName)}
                    {p.isRetrograde && <span className="text-red-600 font-extrabold ml-0.5">(व)</span>}
                    {p.isCombust && <span className="text-amber-700 font-extrabold ml-0.5">*</span>}
                  </td>
                  <td className="py-1.5 px-2 font-semibold text-[#163B39] whitespace-nowrap">
                    {p.signHindiName}
                  </td>
                  <td className="py-1.5 px-2 font-mono font-bold text-[#0F766E] tabular-nums whitespace-nowrap">
                    {p.degFormatted}
                  </td>
                  <td className="py-1.5 px-2 text-[#163B39] whitespace-nowrap">
                    {p.nakshatraHindiName}
                  </td>
                  <td className="py-1.5 px-1.5 text-center font-mono font-bold text-[#163B39] tabular-nums">
                    {p.pada}
                  </td>
                  <td className="py-1.5 px-2 whitespace-nowrap">
                    <span className={p.isRetrograde ? 'font-extrabold text-red-600' : 'text-[#4A6B68] font-medium'}>
                      {p.isRetrograde ? 'वक्री' : 'मार्गी'}
                    </span>
                    <span className="text-[#4A6B68] mx-1">·</span>
                    <span className="font-bold text-[#0F766E] tabular-nums">भाव {p.house}</span>
                  </td>
                </tr>
              ))}

              {/* Muntha Row */}
              <tr className="bg-[#FEF3C7]/25">
                <td className="py-1.5 px-2 font-extrabold text-[#B45309]">मुंथा (मुं)</td>
                <td className="py-1.5 px-2 font-bold text-[#163B39]">{vp.munthaSignHindi}</td>
                <td className="py-1.5 px-2 font-mono font-bold text-[#B45309] tabular-nums">
                  {vp.munthaDegreeFormatted}
                </td>
                <td className="py-1.5 px-2 text-[#4A6B68]">स्वामी: {vp.munthaLordHindi}</td>
                <td className="py-1.5 px-1.5 text-center text-[#4A6B68]">—</td>
                <td className="py-1.5 px-2 font-bold text-[#B45309] tabular-nums">
                  भाव {vp.munthaHouseFromVarshaLagna}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 5A. ADVANCED TAJIKA VARSHPHAL: पंचाधिकारी, परंपरा नियम एवं पंचवर्गीय बल */}
      <div
        data-testid="varshaphal-panchadhikari-section"
        className="rounded-xl bg-white border border-[#E2ECE8] overflow-hidden space-y-2 p-2 sm:p-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-1 border-b border-[#E2ECE8] pb-1.5">
          <h5 className="font-extrabold text-[#163B39] text-xs">
            पंचाधिकारी एवं पंचवर्गीय विश्वबल (ताजिक नीलकंठी बनाम सर्वोच्च बल नियम)
          </h5>
          <span className="text-[10.5px] font-semibold text-[#0F766E]">
            ध्रुवांक: {vp.dhruvankaVerificationHindi}
          </span>
        </div>

        {/* 5 Panchadhikaris Compact Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {vp.panchadhikaris.map(role => (
            <div
              key={role.roleKey}
              data-testid={`vp-panchadhikari-${role.roleKey}`}
              className="p-1.5 rounded-lg bg-[#F6FBF9] border border-[#E2ECE8]"
            >
              <span className="text-[10px] font-bold text-[#4A6B68] block truncate" title={role.roleRuleHindi}>
                {role.roleTitleHindi}
              </span>
              <strong className="text-xs font-extrabold text-[#0F766E] block">
                {role.planetHindi} (भाव {role.placedHouse})
              </strong>
              <span className="text-[10px] font-semibold text-[#163B39] tabular-nums block">
                बल: {role.viswaBala} · हर्ष: {role.harshaBala} · {role.aspectsVarshaLagna ? 'लग्न दृष्ट' : 'अदृष्ट'}
              </span>
            </div>
          ))}
        </div>

        {/* Multi-Tradition Varshesh Rule Box */}
        <div
          data-testid="varshaphal-tradition-comparison"
          className="p-2 rounded-lg bg-[#F6FBF9] border border-[#E2ECE8] space-y-1 text-[11px]"
        >
          <div>
            <strong className="text-[#0F766E]">१. ताजिक नीलकंठी परंपरा (वर्षेश: {vp.varsheshTraditions.neelakanthiVarsheshHindi}): </strong>
            <span className="text-[#163B39]">{vp.varsheshTraditions.neelakanthiReasonHindi}</span>
          </div>
          <div>
            <strong className="text-[#B45309]">२. सर्वोच्च पंचवर्गीय बल परंपरा (अधिकारी: {vp.varsheshTraditions.parashariVarsheshHindi}): </strong>
            <span className="text-[#163B39]">{vp.varsheshTraditions.parashariReasonHindi}</span>
          </div>
        </div>

        {/* Panchavargiya Bala & Harsha Bala Table */}
        <div className="overflow-x-auto">
          <table
            data-testid="varshaphal-panchavargiya-table"
            className="w-full text-left text-[11px] border border-[#E2ECE8] rounded-lg overflow-hidden"
          >
            <thead>
              <tr className="bg-[#F6FBF9] text-[#4A6B68] border-b border-[#E2ECE8]">
                <th className="py-1 px-1.5 font-bold">ग्रह</th>
                <th className="py-1 px-1.5 font-bold text-right">क्षेत्र(30)</th>
                <th className="py-1 px-1.5 font-bold text-right">उच्च(20)</th>
                <th className="py-1 px-1.5 font-bold text-right">हद्द(15)</th>
                <th className="py-1 px-1.5 font-bold text-right">द्रेष्काण(10)</th>
                <th className="py-1 px-1.5 font-bold text-right">नवमांश(5)</th>
                <th className="py-1 px-1.5 font-bold text-right text-[#0F766E]">विश्वबल(20)</th>
                <th className="py-1 px-1.5 font-bold text-right">हर्ष(20)</th>
                <th className="py-1 px-1.5 font-bold">लग्न दृष्टि</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2ECE8] tabular-nums">
              {vp.panchavargiyaBala.map(b => (
                <tr key={b.planetId} className="hover:bg-[#F6FBF9]">
                  <td className="py-1 px-1.5 font-bold text-[#163B39] whitespace-nowrap">
                    {b.planetHindi} ({b.strengthLabelHindi})
                  </td>
                  <td className="py-1 px-1.5 text-right font-mono">{b.kshetraBala.toFixed(1)}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{b.uchchaBala.toFixed(1)}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{b.haddaBala.toFixed(1)}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{b.drekkanaBala.toFixed(1)}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{b.navamshaBala.toFixed(1)}</td>
                  <td className="py-1 px-1.5 text-right font-mono font-extrabold text-[#0F766E]">
                    {b.viswaBala.toFixed(2)}
                  </td>
                  <td className="py-1 px-1.5 text-right font-mono font-bold text-[#B45309]">
                    {b.harshaBala}
                  </td>
                  <td className="py-1 px-1.5 text-[10.5px] text-[#4A6B68] whitespace-nowrap">
                    {b.tajikaAspectTypeOnLagnaHindi}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5B. TAJIKA 16 YOGAS (ताजिक षोडश योग विश्लेषण) */}
      <div
        data-testid="varshaphal-tajika-yogas-section"
        className="rounded-xl bg-white border border-[#E2ECE8] p-2 sm:p-2.5 space-y-1.5"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#E2ECE8] pb-1.5">
          <h5 className="font-extrabold text-[#163B39] text-xs">
            ताजिक १६ योग विश्लेषण (सक्रिय योग: {vp.activeTajikaYogas.length})
          </h5>
          <button
            type="button"
            data-testid="varshaphal-toggle-all-yogas-btn"
            onClick={() => setShowAll16Yogas(prev => !prev)}
            className="px-2 py-0.5 rounded-lg bg-[#F6FBF9] hover:bg-[#CCFBF1]/40 border border-[#E2ECE8] text-[10.5px] font-bold text-[#0F766E] cursor-pointer"
          >
            {showAll16Yogas ? 'केवल सक्रिय योग दिखाएँ' : 'सभी १६ ताजिक योग देखें'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {displayedYogas.map(yoga => (
            <div
              key={yoga.id}
              data-testid={`vp-tajika-yoga-${yoga.id}`}
              className={`p-2 rounded-lg border ${
                yoga.isActive
                  ? 'bg-[#F6FBF9] border-[#0F766E]/40'
                  : 'bg-white border-[#E2ECE8] opacity-75'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <strong className="text-xs font-extrabold text-[#163B39]">{yoga.nameHindi}</strong>
                <span className="text-[10px] font-bold text-[#0F766E]">
                  {yoga.isActive ? `सक्रिय (${yoga.category})` : 'निष्क्रिय'}
                </span>
              </div>
              <p className="text-[10.5px] font-semibold text-[#0F766E] mt-0.5">
                {yoga.participantsHindi}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 5C. MUDDA / VIMSHOTTARI VARSHA DASHA (मुद्द वर्ष दशा) */}
      <div
        data-testid="varshaphal-mudda-dasha-section"
        className="rounded-xl bg-white border border-[#E2ECE8] overflow-hidden"
      >
        <div className="px-2.5 py-1.5 bg-[#F6FBF9] border-b border-[#E2ECE8] flex items-center justify-between">
          <h5 className="font-extrabold text-[#163B39] text-xs">
            मुद्द (विंशोत्तरी) वर्ष दशा ({vp.targetYear}–{vp.targetYear + 1})
          </h5>
          <span className="text-[10.5px] font-semibold text-[#4A6B68]">
            जन्म नक्षत्र + पूर्ण आयु नियम
          </span>
        </div>
        <div className="overflow-x-auto">
          <table
            data-testid="varshaphal-mudda-dasha-table"
            className="w-full text-left text-[11px] sm:text-xs border-collapse"
          >
            <thead>
              <tr className="bg-[#F6FBF9]/60 text-[#4A6B68] border-b border-[#E2ECE8]">
                <th className="py-1.5 px-2 font-bold">दशा स्वामी</th>
                <th className="py-1.5 px-2 font-bold text-right">अवधि</th>
                <th className="py-1.5 px-2 font-bold">आरम्भ</th>
                <th className="py-1.5 px-2 font-bold">समाप्ति</th>
                <th className="py-1.5 px-2 font-bold">वर्ष कुंडली में स्थिति</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2ECE8] tabular-nums">
              {vp.muddaDasha.map((d, idx) => (
                <tr
                  key={`${d.planetId}-${idx}`}
                  data-testid={`vp-mudda-row-${idx}`}
                  className={d.isCurrent ? 'bg-[#CCFBF1]/40' : 'hover:bg-[#F6FBF9]'}
                >
                  <td className="py-1.5 px-2 font-extrabold text-[#163B39] whitespace-nowrap">
                    {d.planetHindi}
                    {d.isCurrent && <span className="ml-1 text-[10px] text-[#0F766E]">(वर्तमान)</span>}
                  </td>
                  <td className="py-1.5 px-2 text-right font-mono font-bold text-[#0F766E] whitespace-nowrap">
                    {d.durationDays} दिन
                  </td>
                  <td className="py-1.5 px-2 font-mono text-[#163B39] whitespace-nowrap">
                    {d.startDateFormatted}
                  </td>
                  <td className="py-1.5 px-2 font-mono text-[#163B39] whitespace-nowrap">
                    {d.endDateFormatted}
                  </td>
                  <td className="py-1.5 px-2 text-[11px] text-[#4A6B68]">
                    {d.placementSummaryHindi}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5D. TAJIKA SAHAMS (प्रमुख १५ ताजिक सहम) */}
      <div
        data-testid="varshaphal-sahams-section"
        className="rounded-xl bg-white border border-[#E2ECE8] overflow-hidden"
      >
        <div className="px-2.5 py-1.5 bg-[#F6FBF9] border-b border-[#E2ECE8] flex items-center justify-between">
          <h5 className="font-extrabold text-[#163B39] text-xs">
            प्रमुख ताजिक सहम ({vp.isDayVarsha ? 'दिन प्रवेश सूत्र' : 'रात्रि प्रवेश सूत्र'})
          </h5>
          <span className="text-[10.5px] font-semibold text-[#4A6B68]">
            ताजिक नीलकंठी सहमाध्याय
          </span>
        </div>
        <div className="overflow-x-auto">
          <table
            data-testid="varshaphal-sahams-table"
            className="w-full text-left text-[11px] sm:text-xs border-collapse"
          >
            <thead>
              <tr className="bg-[#F6FBF9]/60 text-[#4A6B68] border-b border-[#E2ECE8]">
                <th className="py-1.5 px-2 font-bold">सहम नाम</th>
                <th className="py-1.5 px-2 font-bold">राशि एवं अंश</th>
                <th className="py-1.5 px-2 font-bold">भाव / स्वामी</th>
                <th className="py-1.5 px-2 font-bold">ताजिक सूत्र एवं विचार क्षेत्र</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2ECE8] tabular-nums">
              {vp.sahams.map(s => (
                <tr key={s.id} data-testid={`vp-saham-row-${s.id}`} className="hover:bg-[#F6FBF9]">
                  <td className="py-1.5 px-2 font-bold text-[#163B39] whitespace-nowrap">
                    {s.nameHindi}
                  </td>
                  <td className="py-1.5 px-2 font-semibold text-[#163B39] whitespace-nowrap">
                    {s.signHindiName} <span className="font-mono text-[#0F766E]">{s.degFormatted}</span>
                  </td>
                  <td className="py-1.5 px-2 font-bold text-[#0F766E] whitespace-nowrap">
                    भाव {s.house} ({s.lordHindi})
                  </td>
                  <td className="py-1.5 px-2 text-[10.5px] text-[#4A6B68]">
                    <span className="font-semibold text-[#163B39]">{s.formulaHindi}</span> · {s.significanceHindi}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. FULL SCREEN CHART MODAL: Pinch Zoom, Pan, Double Tap Reset & Back Navigation */}
      {isChartFullScreen &&
        typeof document !== 'undefined' &&
        document.body &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="वर्षफल कुंडली पूर्ण स्क्रीन"
            data-testid="varshaphal-fullscreen-chart-modal"
            className="fixed inset-0 z-[200] bg-white flex flex-col overflow-hidden font-devanagari select-none"
          >
            {/* Full-Screen Top Bar */}
            <header className="bg-[#0F766E] text-white px-2.5 py-2 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  data-testid="varshaphal-fullscreen-close-btn"
                  aria-label="पूर्ण स्क्रीन बंद करें"
                  onClick={() => setIsChartFullScreen(false)}
                  className="w-8 h-8 rounded-lg border border-white/25 hover:bg-white/15 active:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-extrabold truncate">
                    वर्षफल कुंडली ({vp.targetYear}) — {vp.varshaAscendant.signHindiName} लग्न
                  </h3>
                  <p className="text-[10.5px] text-white/85 truncate">
                    मुंथा (मुं): {vp.munthaSignHindi} (भाव {vp.munthaHouseFromVarshaLagna}) · वर्षेश: {vp.varsheshNameHindi}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  data-testid="varshaphal-fullscreen-zoom-out-btn"
                  aria-label="ज़ूम कम करें"
                  onClick={() => {
                    setScale(prev => {
                      const next = Math.max(1, Number((prev - 0.25).toFixed(2)));
                      if (next === 1) setTranslate({ x: 0, y: 0 });
                      return next;
                    });
                  }}
                  className="w-8 h-8 rounded-lg border border-white/25 hover:bg-white/15 flex items-center justify-center cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span
                  data-testid="varshaphal-fullscreen-zoom-value"
                  className="px-1.5 text-xs font-mono font-extrabold tabular-nums"
                >
                  {Math.round(scale * 100)}%
                </span>
                <button
                  type="button"
                  data-testid="varshaphal-fullscreen-zoom-in-btn"
                  aria-label="ज़ूम बढ़ाएँ"
                  onClick={() => setScale(prev => Math.min(4, Number((prev + 0.25).toFixed(2))))}
                  className="w-8 h-8 rounded-lg border border-white/25 hover:bg-white/15 flex items-center justify-center cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  data-testid="varshaphal-fullscreen-reset-btn"
                  aria-label="ज़ूम रीसेट करें"
                  onClick={handleResetZoomPan}
                  className="h-8 px-2 rounded-lg border border-white/25 hover:bg-white/15 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>रीसेट</span>
                </button>
              </div>
            </header>

            {/* Interactive Pinch-Zoom, Pan & Double-Tap Gesture Surface */}
            <div
              data-testid="varshaphal-fullscreen-gesture-area"
              onDoubleClick={handleResetZoomPan}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onWheel={handleWheel}
              className="flex-1 min-h-0 w-full bg-[#F6FBF9] flex items-center justify-center overflow-hidden touch-none cursor-grab active:cursor-grabbing p-2 sm:p-4"
            >
              <div
                data-testid="varshaphal-fullscreen-transform-layer"
                style={{
                  transform: `translate3d(${translate.x}px, ${translate.y}px, 0) scale(${scale})`,
                  transformOrigin: 'center center'
                }}
                className="w-full max-w-[min(96vw,78dvh)] aspect-square flex items-center justify-center transition-transform duration-75"
              >
                <KundliChart
                  planets={chartPlanetsWithMuntha}
                  ascendant={vp.varshaAscendant}
                  hideHeaderTitle={true}
                  className="!p-1 !border-[#0F766E] w-full h-full shadow-sm"
                  svgClassName="!w-full !h-full !min-h-0 !max-h-none !max-w-none aspect-square"
                />
              </div>
            </div>

            {/* Subtle Bottom Gesture Hint */}
            <footer className="bg-white border-t border-[#E2ECE8] px-3 py-1.5 text-center text-[11px] font-semibold text-[#4A6B68] shrink-0">
              पिंच ज़ूम (Pinch Zoom) · ड्रैग पैन (Pan) · डबल-टैप से रीसेट (Double Tap Reset)
            </footer>
          </div>,
          document.body
        )}
    </div>
  );
};
