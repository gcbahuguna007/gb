/**
 * Vedic Cosmic Chronology & Yuga Cycle View (वैदिक काल-गणना एवं युग चक्र)
 * High-precision BigInt arithmetic showing Satya, Treta, Dvapara, Kali Yuga,
 * 14 Manus, Kalpa, and Brahma Lifespan elapsed/remaining.
 */

import React, { useState } from 'react';
import { calculateVedicCosmicTime, YugaCycleBreakdown } from '../engine/vedicCosmicTime.ts';
import { getActiveAppLocation, getTodayDateString } from '../engine/timezoneEngine.ts';
import { Clock, Globe2, Compass, ShieldCheck, ChevronDown, ChevronUp, Sparkles, BookOpen } from 'lucide-react';

interface Props {
  onBack?: () => void;
}

export const VedicCosmicTimeView: React.FC<Props> = ({ onBack }) => {
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const city = getActiveAppLocation();
    return getTodayDateString(city.timezoneId, city.timezone);
  });
  const [dateError, setDateError] = useState<string | null>(null);
  const [expandedManu, setExpandedManu] = useState<number | null>(7); // Vaivasvata open by default

  const cosmicData: YugaCycleBreakdown = calculateVedicCosmicTime(selectedDate || new Date());

  return (
    <div className="space-y-4 pb-12 animate-fade-in font-devanagari">
      {/* Clean Compact Header Card */}
      <div className="bg-white rounded-2xl p-4 border border-[#E2ECE8] shadow-xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#CCFBF1] text-[#0F766E] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#163B39]">
              वैदिक काल-गणना
            </h2>
            <p className="text-xs text-[#4A6B68]">
              श्वेतवाराह कल्प, वैवस्वत मन्वन्तर, 28वाँ महायुग व कलियुग
            </p>
          </div>
        </div>

        <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-[#CCFBF1] text-[#0F766E] border border-[#0F766E]/20">
          सप्तम मन्वन्तर
        </span>
      </div>

      {/* Date Selector & Fast Overview */}
      <div className="bg-white rounded-2xl p-4 border border-[#E2ECE8] shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#0F766E]" />
            <label className="text-xs sm:text-sm font-bold text-[#163B39] shrink-0">दिनांक:</label>
            <input
              type="date"
              value={selectedDate}
              onChange={e => {
                const v = e.target.value;
                if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) {
                  setDateError('कृपया मान्य दिनांक (YYYY-MM-DD) चुनें।');
                  return;
                }
                setDateError(null);
                setSelectedDate(v);
              }}
              className="font-bold text-[#163B39] text-xs sm:text-sm bg-[#F6FBF9] px-2.5 py-1 rounded-lg border border-[#E2ECE8] outline-hidden focus:border-[#0F766E]"
            />
          </div>
          {dateError && (
            <span role="alert" className="text-xs font-semibold text-rose-600">
              {dateError}
            </span>
          )}
        </div>

        <div className="text-right">
          <span className="text-xs text-[#4A6B68]">वर्तमान कलियुग वर्ष:</span>
          <div className="text-base font-extrabold text-[#0F766E] font-devanagari">
            {cosmicData.kaliYugaElapsedYears.toLocaleString('hi-IN')} वर्ष व्यतीत
          </div>
        </div>
      </div>

      {/* 4 Pillars of Vedic Time Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Kali Yuga */}
        <div className="bg-white rounded-2xl p-4 border border-[#E2ECE8] shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[#C69C45] bg-[#FEF3C7] px-2.5 py-0.5 rounded-full">
              प्रथम चरण
            </span>
            <Clock className="w-4 h-4 text-[#0F766E]" />
          </div>
          <h4 className="text-sm font-bold text-[#163B39] font-devanagari">कलियुग</h4>
          <div className="text-xl font-extrabold text-[#0F766E] mt-1 font-devanagari">
            {cosmicData.kaliYugaElapsedYears.toLocaleString('hi-IN')} वर्ष
          </div>
          <p className="text-xs text-[#4A6B68] mt-1">
            कुल: 4,32,000 वर्ष | शेष: {cosmicData.kaliYugaRemainingYears.toLocaleString('hi-IN')} वर्ष
          </p>
          <div className="w-full bg-[#E2ECE8] h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className="bg-[#0F766E] h-full rounded-full"
              style={{ width: `${Number((cosmicData.kaliYugaElapsedYears * 100n) / cosmicData.kaliYugaDuration)}%` }}
            />
          </div>
        </div>

        {/* Card 2: 28th Mahayuga */}
        <div className="bg-white rounded-2xl p-4 border border-[#E2ECE8] shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[#0F766E] bg-[#CCFBF1] px-2.5 py-0.5 rounded-full">
              28वां महायुग
            </span>
            <Globe2 className="w-4 h-4 text-[#0F766E]" />
          </div>
          <h4 className="text-sm font-bold text-[#163B39] font-devanagari">चतुर्युगी (महायुग)</h4>
          <div className="text-xl font-extrabold text-[#0F766E] mt-1 font-devanagari">
            43,20,000 वर्ष
          </div>
          <p className="text-xs text-[#4A6B68] mt-1">
            सत्य (17.28L), त्रेता (12.96L), द्वापर (8.64L) सम्पन्न
          </p>
          <div className="w-full bg-[#E2ECE8] h-1.5 rounded-full mt-3 overflow-hidden">
            <div className="bg-[#C69C45] h-full rounded-full" style={{ width: '90%' }} />
          </div>
        </div>

        {/* Card 3: Vaivasvata Manvantara */}
        <div className="bg-white rounded-2xl p-4 border border-[#E2ECE8] shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full">
              7वां मन्वन्तर
            </span>
            <Compass className="w-4 h-4 text-[#0F766E]" />
          </div>
          <h4 className="text-sm font-bold text-[#163B39] font-devanagari">वैवस्वत मन्वन्तर</h4>
          <div className="text-xl font-extrabold text-[#0F766E] mt-1 font-devanagari">
            30.67 करोड़ वर्ष
          </div>
          <p className="text-xs text-[#4A6B68] mt-1">
            71 महायुगों में से 27 महायुग पूर्ण, 28वां प्रचलित
          </p>
          <div className="w-full bg-[#E2ECE8] h-1.5 rounded-full mt-3 overflow-hidden">
            <div className="bg-purple-600 h-full rounded-full" style={{ width: '39%' }} />
          </div>
        </div>

        {/* Card 4: Shveta-Varaha Kalpa */}
        <div className="bg-white rounded-2xl p-4 border border-[#E2ECE8] shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full">
              ब्रह्मा का 1 दिन
            </span>
            <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
          </div>
          <h4 className="text-sm font-bold text-[#163B39] font-devanagari">श्वेतवाराह कल्प</h4>
          <div className="text-xl font-extrabold text-[#0F766E] mt-1 font-devanagari">
            4.32 अरब वर्ष
          </div>
          <p className="text-xs text-[#4A6B68] mt-1">
            व्यतीत: ~1.97 अरब वर्ष | शेष: ~2.34 अरब वर्ष
          </p>
          <div className="w-full bg-[#E2ECE8] h-1.5 rounded-full mt-3 overflow-hidden">
            <div className="bg-emerald-600 h-full rounded-full" style={{ width: '45.6%' }} />
          </div>
        </div>
      </div>

      {/* Exact Astronomical Year Elapsed Breakdown */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE8] shadow-xs space-y-3">
        <h3 className="text-sm sm:text-base font-bold text-[#163B39] font-devanagari mb-2 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-[#C69C45]" />
          शास्त्रीय काल-गणना सूत्र
        </h3>

        <div className="space-y-3">
          {cosmicData.stepByStepFormulasHindi.map((step, idx) => (
            <div key={idx} className="bg-[#F6FBF9] p-3.5 rounded-xl border border-[#E2ECE8]">
              <div className="font-bold text-[#163B39] text-xs sm:text-sm font-devanagari flex items-center justify-between">
                <span>{step.title}</span>
              </div>
              <div className="text-xs text-[#163B39] font-devanagari font-semibold mt-1 bg-white p-2 rounded-lg border border-[#E2ECE8]/60">
                {step.formula}
              </div>
              <div className="text-xs text-[#163B39] mt-1.5 font-devanagari">
                <span className="font-semibold text-[#0F766E]">गणना:</span> {step.calculation}
              </div>
              <div className="text-xs font-bold text-[#C69C45] mt-1 font-devanagari">
                → {step.result}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 14 Manus Chronological Section */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE8] shadow-xs space-y-3">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#163B39] font-devanagari">
              समस्त 14 मन्वन्तर क्रम
            </h3>
            
          </div>
          <span className="text-xs font-bold px-3 py-1 bg-[#CCFBF1] text-[#0F766E] rounded-full">
            सप्तम मनु वैवस्वत
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {cosmicData.all14Manus.map(manu => {
            const isOpen = expandedManu === manu.index;
            return (
              <div
                key={manu.index}
                className={`p-3 rounded-xl border transition-all ${
                  manu.isCurrent
                    ? 'border-[#0F766E] bg-[#CCFBF1]/30 shadow-2xs ring-1 ring-[#0F766E]'
                    : manu.status === 'Completed'
                    ? 'border-[#E2ECE8] bg-gray-50/50'
                    : 'border-[#E2ECE8] bg-white'
                }`}
              >
                <div
                  className="flex items-center justify-between cursor-pointer"
                  onClick={() => setExpandedManu(isOpen ? null : manu.index)}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                        manu.isCurrent
                          ? 'bg-[#0F766E] text-white'
                          : manu.status === 'Completed'
                          ? 'bg-gray-300 text-gray-700'
                          : 'bg-[#C69C45]/20 text-[#C69C45]'
                      }`}
                    >
                      {manu.index}
                    </span>
                    <div>
                      <h5 className="font-bold text-sm text-[#163B39] font-devanagari">
                        {manu.hindiName}
                      </h5>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        manu.isCurrent
                          ? 'bg-[#0F766E] text-white'
                          : manu.status === 'Completed'
                          ? 'bg-gray-200 text-gray-600'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {manu.statusHindi}
                    </span>
                    {isOpen ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                  </div>
                </div>

                {isOpen && (
                  <div className="mt-2.5 pt-2 border-t border-gray-200/60 text-xs text-[#4A6B68] font-devanagari">
                    {manu.descriptionHindi}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
