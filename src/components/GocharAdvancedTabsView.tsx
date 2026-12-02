import React, { useState, useMemo } from 'react';
import { PlanetPosition, formatSpeedKalaVikala, getVedicGrahaHindiName } from '../engine/astronomy';
import {
  calculateSarvatobhadraAndNakshatraVedha,
  calculateShubhaAshubhaGocharVedha,
  calculateTarabalaChakra,
  SarvatobhadraCell,
} from '../engine/gocharAdvancedEngine';

export type GocharSubTabKey =
  | 'all'
  | 'chart'
  | 'sadesati'
  | 'sarvatobhadra'
  | 'nakshatra_vedha'
  | 'shubha_ashubha_vedha'
  | 'tarabala'
  | 'special_chakra';

interface GocharAdvancedTabsViewProps {
  activeSubTab: GocharSubTabKey;
  natalPlanets: PlanetPosition[];
  transitPlanets: PlanetPosition[];
  natalMoonSignIndex: number;
  natalMoonNakshatraIndex: number;
  natalAscendantSignIndex: number;
  personName?: string;
}

export const GocharAdvancedTabsView: React.FC<GocharAdvancedTabsViewProps> = ({
  activeSubTab,
  natalPlanets,
  transitPlanets,
  natalMoonSignIndex,
  natalMoonNakshatraIndex,
  natalAscendantSignIndex,
  personName = '',
}) => {
  const [selectedVedhaPlanetId, setSelectedVedhaPlanetId] = useState<string>('all');

  const sbcData = useMemo(
    () =>
      calculateSarvatobhadraAndNakshatraVedha(
        natalPlanets,
        transitPlanets,
        natalAscendantSignIndex,
        personName
      ),
    [natalPlanets, transitPlanets, natalAscendantSignIndex, personName]
  );

  const shubhaAshubhaData = useMemo(
    () =>
      calculateShubhaAshubhaGocharVedha(
        natalMoonSignIndex,
        natalAscendantSignIndex,
        transitPlanets
      ),
    [natalMoonSignIndex, natalAscendantSignIndex, transitPlanets]
  );

  const tarabalaData = useMemo(
    () =>
      calculateTarabalaChakra(
        natalMoonNakshatraIndex,
        natalMoonSignIndex,
        transitPlanets,
        natalPlanets
      ),
    [natalMoonNakshatraIndex, natalMoonSignIndex, transitPlanets, natalPlanets]
  );

  // ==========================================================================
  // TAB 1: सर्वतोभद्र चक्र (9x9 Interactive Vedic Grid + Vedha Ray Overlay)
  // ==========================================================================
  if (activeSubTab === 'sarvatobhadra') {
    const getCellBgClass = (cell: SarvatobhadraCell) => {
      const relevantVedhas =
        selectedVedhaPlanetId === 'all'
          ? cell.vedhaFrom
          : cell.vedhaFrom.filter((v) => v.planetId === selectedVedhaPlanetId);

      const hasAshubhaVedha = relevantVedhas.some((v) => v.nature === 'ashubha');
      const hasShubhaVedha = relevantVedhas.some((v) => v.nature === 'shubha');

      if (cell.isJanmaNakshatra) {
        return 'bg-amber-200/90 border-amber-600 ring-2 ring-amber-500/70 shadow-sm';
      }
      if (cell.isJanmaRashi) {
        return 'bg-orange-100 border-orange-500 ring-1 ring-orange-400';
      }
      if (cell.transitPlanets.length > 0) {
        const hasSelected =
          selectedVedhaPlanetId === 'all' ||
          cell.transitPlanets.some((p) => p.id === selectedVedhaPlanetId);
        if (hasSelected) {
          return 'bg-indigo-100/90 border-indigo-500 ring-1 ring-indigo-400';
        }
      }
      if (hasAshubhaVedha && hasShubhaVedha) {
        return 'bg-purple-50 border-purple-300';
      }
      if (hasAshubhaVedha) {
        return 'bg-rose-50/90 border-rose-300';
      }
      if (hasShubhaVedha) {
        return 'bg-emerald-50/90 border-emerald-300';
      }
      if (cell.type === 'swara') return 'bg-amber-100/60 border-amber-300';
      if (cell.type === 'nakshatra') return 'bg-orange-50/70 border-orange-200';
      if (cell.type === 'rashi') return 'bg-sky-50/60 border-sky-200';
      if (cell.type === 'tithi') return 'bg-yellow-50/80 border-yellow-300';
      return 'bg-white border-stone-200';
    };

    return (
      <div className="space-y-4" data-testid="gochar-sarvatobhadra-view">
        {/* Header Card */}
        <div className="bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 rounded-2xl p-4 border border-amber-200/80 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-amber-950 flex items-center gap-2">
                <span>सर्वतोभद्र चक्र (9×9 शास्त्रीय वेध चक्र — 81 कोष्ठक)</span>
              </h4>
              
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
              <span className="px-2.5 py-1 rounded-lg bg-amber-200/80 text-amber-950 border border-amber-400">
                जन्म नक्षत्र: {sbcData.janmaNakshatra28}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-orange-100 text-orange-900 border border-orange-300">
                जन्म राशि: {sbcData.janmaRashiHindi}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-900 border border-indigo-300">
                लग्न राशि: {sbcData.lagnaRashiHindi}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300">
                नामाक्षर: {sbcData.detectedNamaAkshara}
              </span>
            </div>
          </div>

          {/* Planet Vedha Filter Buttons */}
          <div className="mt-3 pt-2.5 border-t border-amber-200/60 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-black text-amber-900 mr-1">ग्रह वेध दृष्टि फ़िल्टर:</span>
            <button
              type="button"
              onClick={() => setSelectedVedhaPlanetId('all')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all ${
                selectedVedhaPlanetId === 'all'
                  ? 'bg-amber-800 text-white shadow-xs'
                  : 'bg-white text-amber-900 border border-amber-200 hover:bg-amber-100'
              }`}
            >
              सभी 9 ग्रह
            </button>
            {transitPlanets.map((tp) => (
              <button
                key={tp.id}
                type="button"
                onClick={() => setSelectedVedhaPlanetId(tp.id)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all ${
                  selectedVedhaPlanetId === tp.id
                    ? 'bg-indigo-700 text-white shadow-xs'
                    : 'bg-white text-slate-700 border border-amber-200 hover:bg-amber-50'
                }`}
              >
                {getVedicGrahaHindiName(tp.id, tp.hindiName)}
                {tp.isRetrograde ? ' (व)' : ''}
              </button>
            ))}
          </div>
        </div>

        {/* 9x9 Sarvatobhadra Chakra Grid */}
        <div className="bg-white rounded-2xl p-2 sm:p-4 border border-amber-200/90 shadow-sm overflow-x-auto">
          <div className="min-w-[640px]">
            <div className="text-center text-[10px] font-black text-amber-800 uppercase tracking-wider mb-1">
              ▲ उत्तर दिशा (कृत्तिका से आश्लेषा) ▲
            </div>
            <div
              className="grid grid-cols-9 gap-1 bg-amber-900/10 p-1.5 rounded-xl border-2 border-amber-700/40"
              data-testid="sarvatobhadra-9x9-grid"
            >
              {sbcData.grid.map((rowCells, rIdx) =>
                rowCells.map((cell, cIdx) => {
                  const relevantVedhas =
                    selectedVedhaPlanetId === 'all'
                      ? cell.vedhaFrom
                      : cell.vedhaFrom.filter((v) => v.planetId === selectedVedhaPlanetId);

                  return (
                    <div
                      key={`${rIdx}-${cIdx}`}
                      data-testid={`sbc-cell-${rIdx}-${cIdx}`}
                      className={`min-h-[64px] p-1 rounded-lg border flex flex-col justify-between transition-all ${getCellBgClass(
                        cell
                      )}`}
                    >
                      {/* Top row: cell label & special badge */}
                      <div className="flex items-start justify-between gap-0.5">
                        <span
                          className={`text-[10px] leading-tight font-black ${
                            cell.type === 'nakshatra'
                              ? 'text-amber-950'
                              : cell.type === 'rashi'
                                ? 'text-sky-950'
                                : cell.type === 'swara'
                                  ? 'text-orange-950'
                                  : cell.type === 'tithi'
                                    ? 'text-yellow-950'
                                    : 'text-slate-700'
                          }`}
                        >
                          {cell.label}
                        </span>
                        {cell.isJanmaNakshatra && (
                          <span className="px-1 py-0.2 bg-amber-700 text-white text-[8px] font-black rounded">
                            जन्म नक्षत्र
                          </span>
                        )}
                        {cell.isJanmaRashi && !cell.isJanmaNakshatra && (
                          <span className="px-1 py-0.2 bg-orange-600 text-white text-[8px] font-black rounded">
                            जन्म राशि
                          </span>
                        )}
                      </div>

                      {/* Sub-label or Natal Planets */}
                      {cell.subLabel && cell.transitPlanets.length === 0 && relevantVedhas.length === 0 && (
                        <div className="text-[8px] text-slate-400 font-semibold leading-tight truncate">
                          {cell.subLabel}
                        </div>
                      )}

                      {/* Transit & Natal Planets in this cell */}
                      {(cell.transitPlanets.length > 0 || cell.natalPlanets.length > 0) && (
                        <div className="flex flex-wrap gap-0.5 my-0.5">
                          {cell.transitPlanets.map((tp) => (
                            <span
                              key={`tr-${tp.id}`}
                              className={`px-1 py-0.2 rounded text-[8.5px] font-black leading-tight ${
                                tp.nature === 'shubha'
                                  ? 'bg-emerald-700 text-white'
                                  : 'bg-rose-700 text-white'
                              }`}
                              title={`गोचर ${tp.hindiName}`}
                            >
                              गो•{tp.hindiName}
                              {tp.isRetrograde ? '(व)' : ''}
                            </span>
                          ))}
                          {cell.natalPlanets.map((np) => (
                            <span
                              key={`na-${np.id}`}
                              className="px-1 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[8px] font-bold leading-tight"
                              title={`जन्म ${np.hindiName}`}
                            >
                              ज•{np.hindiName}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Vedha Rays hitting this cell */}
                      {relevantVedhas.length > 0 && (
                        <div className="flex flex-wrap gap-0.5 mt-auto pt-0.5 border-t border-black/5">
                          {relevantVedhas.slice(0, 3).map((v, i) => (
                            <span
                              key={`${v.planetId}-${i}`}
                              className={`text-[7.5px] font-extrabold px-1 rounded ${
                                v.nature === 'shubha'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                              title={`${v.planetHindiName} से ${v.direction}`}
                            >
                              वेध:{v.planetHindiName}
                            </span>
                          ))}
                          {relevantVedhas.length > 3 && (
                            <span className="text-[7.5px] font-bold text-slate-500">
                              +{relevantVedhas.length - 3}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            <div className="text-center text-[10px] font-black text-amber-800 uppercase tracking-wider mt-1">
              ▼ दक्षिण दिशा (श्रवण, अभिजित से अनुराधा) ▼
            </div>
          </div>

          {/* Legend */}
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-3 text-[10px] font-bold text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-amber-300 border border-amber-600 inline-block" /> जन्म नक्षत्र
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-emerald-700 inline-block" /> गोचर शुभ ग्रह
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-rose-700 inline-block" /> गोचर क्रूर ग्रह
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-400 inline-block" /> शुभ वेध प्रभाव
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-rose-100 border border-rose-400 inline-block" /> क्रूर वेध प्रभाव
            </span>
          </div>
        </div>

        {/* Summary of Direct Vedhas on Native's Janma Nakshatra & Rashi */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-white rounded-2xl p-4 border border-amber-200/80 shadow-xs">
            <h5 className="text-xs font-black text-amber-950 mb-2">
              जन्म नक्षत्र ({sbcData.janmaNakshatra28}) पर वर्तमान वेध प्रभाव
            </h5>
            {sbcData.janmaNakshatraVedhas.length === 0 ? (
              <p className="text-xs text-emerald-700 font-bold bg-emerald-50 p-2.5 rounded-xl border border-emerald-200">
                वर्तमान में जन्म नक्षत्र ({sbcData.janmaNakshatra28}) किसी भी गोचर ग्रह के सीधे वेध से मुक्त है।
              </p>
            ) : (
              <div className="space-y-2">
                {sbcData.janmaNakshatraVedhas.map((jv, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-xl border text-xs ${
                      jv.nature === 'shubha'
                        ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                        : 'bg-rose-50/80 border-rose-200 text-rose-950'
                    }`}
                  >
                    <div className="font-black flex items-center justify-between">
                      <span>
                        {jv.planetHindiName} ({jv.fromNakshatra}) — {jv.direction}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          jv.nature === 'shubha'
                            ? 'bg-emerald-200 text-emerald-900'
                            : 'bg-rose-200 text-rose-900'
                        }`}
                      >
                        {jv.nature === 'shubha' ? 'शुभ वेध' : jv.isRetrograde ? 'तीव्र क्रूर वेध' : 'क्रूर वेध'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl p-4 border border-amber-200/80 shadow-xs">
            <h5 className="text-xs font-black text-amber-950 mb-2">
              जन्म राशि ({sbcData.janmaRashiHindi}) एवं नामाक्षर ({sbcData.detectedNamaAkshara}) वेध
            </h5>
            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-200/70">
                <div className="font-black text-amber-900 mb-1">
                  जन्म राशि ({sbcData.janmaRashiHindi}) पर वेध:
                </div>
                {sbcData.janmaRashiVedhas.length === 0 ? (
                  <span className="text-slate-600 font-semibold">कोई प्रत्यक्ष वेध नहीं</span>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {sbcData.janmaRashiVedhas.map((rv, i) => (
                      <span
                        key={i}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                          rv.nature === 'shubha'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-rose-100 text-rose-800 border border-rose-300'
                        }`}
                      >
                        {rv.planetHindiName} ({rv.direction})
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-200/70">
                <div className="font-black text-indigo-900 mb-1">
                  नामाक्षर ({sbcData.detectedNamaAkshara}) पर वेध:
                </div>
                {sbcData.namaAksharaVedhas.length === 0 ? (
                  <span className="text-slate-600 font-semibold">कोई प्रत्यक्ष वेध नहीं</span>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {sbcData.namaAksharaVedhas.map((av, i) => (
                      <span
                        key={i}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                          av.nature === 'shubha'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-rose-100 text-rose-800 border border-rose-300'
                        }`}
                      >
                        {av.planetHindiName} ({av.direction})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // TAB 2: नक्षत्र वेध विश्लेषण (Detailed 3-Directional Nakshatra Vedha Table)
  // ==========================================================================
  if (activeSubTab === 'nakshatra_vedha') {
    return (
      <div className="space-y-4" data-testid="gochar-nakshatra-vedha-view">
        <div className="bg-gradient-to-r from-indigo-50 via-amber-50 to-orange-50 rounded-2xl p-4 border border-amber-200/80 shadow-xs">
          <h4 className="text-sm font-black text-slate-900">
            नक्षत्र वेध विश्लेषण (नवग्रह त्रिविध नक्षत्र वेध — वाम, संमुख एवं दक्षिण वेध)
          </h4>
          <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
            सर्वतोभद्र चक्र के 28 नक्षत्रों में स्थित प्रत्येक गोचर ग्रह द्वारा बाएँ (वाम), सामने (संमुख) और दाएँ (दक्षिण) नक्षत्र, राशि, अक्षर एवं तिथि पर डाले जाने वाले वेध का पूर्ण विवरण
          </p>
        </div>

        {/* Complete 9-Planet 3-Directional Nakshatra Vedha Table */}
        <div className="bg-white rounded-2xl border border-amber-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-amber-50/90 border-b border-amber-200 text-[10px] font-black text-amber-950 uppercase">
                  <th className="py-2.5 px-3">गोचर ग्रह</th>
                  <th className="py-2.5 px-3">गोचर नक्षत्र (28 चक्र)</th>
                  <th className="py-2.5 px-3">गति (कला/विकला)</th>
                  <th className="py-2.5 px-3">वाम वेध (बायाँ कर्ण)</th>
                  <th className="py-2.5 px-3">संमुख वेध (सीधा सामने)</th>
                  <th className="py-2.5 px-3">दक्षिण वेध (दायाँ कर्ण)</th>
                  <th className="py-2.5 px-3">जातक पर विशेष प्रभाव</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100 text-xs">
                {sbcData.planetVedhaList.map((item) => (
                  <tr key={item.planetId} className="hover:bg-amber-50/30 transition-colors">
                    <td className="py-2.5 px-3 font-black text-slate-900 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            item.nature === 'shubha' ? 'bg-emerald-500' : 'bg-rose-500'
                          }`}
                        />
                        <span>{item.planetHindiName}</span>
                        {item.isRetrograde && (
                          <span className="px-1.5 py-0.2 bg-rose-100 text-rose-800 rounded text-[9px] font-black">
                            वक्री
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 font-semibold mt-0.5">
                        {item.signHindiName} ({item.degFormatted})
                      </div>
                    </td>

                    <td className="py-2.5 px-3 font-bold text-amber-950 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-lg bg-amber-100/80 border border-amber-300 text-[11px] font-black">
                        {item.occupiedNakshatra28}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 font-mono font-bold text-slate-700 whitespace-nowrap">
                      {formatSpeedKalaVikala(item.speed)}
                    </td>

                    {/* Vama Vedha */}
                    <td className="py-2.5 px-3">
                      <div className="font-black text-slate-900">{item.vamaVedha.targetNakshatra}</div>
                      {item.vamaVedha.intersectedRashis.length > 0 && (
                        <div className="text-[10px] text-sky-800 font-semibold">
                          राशि: {item.vamaVedha.intersectedRashis.join(', ')}
                        </div>
                      )}
                      {item.vamaVedha.intersectedAksharas.length > 0 && (
                        <div className="text-[10px] text-slate-500">
                          अक्षर: {item.vamaVedha.intersectedAksharas.join(', ')}
                        </div>
                      )}
                    </td>

                    {/* Sammukha Vedha */}
                    <td className="py-2.5 px-3">
                      <div className="font-black text-indigo-950">{item.sammukhaVedha.targetNakshatra}</div>
                      {item.sammukhaVedha.intersectedRashis.length > 0 && (
                        <div className="text-[10px] text-sky-800 font-semibold">
                          राशि: {item.sammukhaVedha.intersectedRashis.join(', ')}
                        </div>
                      )}
                      {item.sammukhaVedha.intersectedTithis.length > 0 && (
                        <div className="text-[10px] text-amber-800 font-semibold">
                          तिथि: {item.sammukhaVedha.intersectedTithis.join(', ')}
                        </div>
                      )}
                    </td>

                    {/* Dakshina Vedha */}
                    <td className="py-2.5 px-3">
                      <div className="font-black text-slate-900">{item.dakshinaVedha.targetNakshatra}</div>
                      {item.dakshinaVedha.intersectedRashis.length > 0 && (
                        <div className="text-[10px] text-sky-800 font-semibold">
                          राशि: {item.dakshinaVedha.intersectedRashis.join(', ')}
                        </div>
                      )}
                      {item.dakshinaVedha.intersectedAksharas.length > 0 && (
                        <div className="text-[10px] text-slate-500">
                          अक्षर: {item.dakshinaVedha.intersectedAksharas.join(', ')}
                        </div>
                      )}
                    </td>

                    {/* Overall Impact */}
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-block px-2 py-1 rounded-lg text-[10px] font-bold leading-snug ${
                          item.nature === 'shubha'
                            ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                            : 'bg-rose-50 text-rose-900 border border-rose-200'
                        }`}
                      >
                        {item.overallImpactSummary}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    );
  }

  // ==========================================================================
  // TAB 3: शुभ-अशुभ वेध (Classical Gochar Bhava Shubha-Ashubha & Vedha)
  // ==========================================================================
  if (activeSubTab === 'shubha_ashubha_vedha') {
    return (
      <div className="space-y-4" data-testid="gochar-shubha-ashubha-vedha-view">
        {/* Top Summary Banner */}
        <div className="bg-gradient-to-r from-emerald-50 via-amber-50 to-rose-50 rounded-2xl p-4 border border-amber-200/80 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-black text-slate-900">
                शुभ-अशुभ गोचर वेध विचार (चन्द्र राशि से भावगत शुभता, वाम वेध एवं विपरीत वेध)
              </h4>
              <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                फलदीपिका एवं बृहत्संहिता के अनुसार जन्म राशि ({sbcData.janmaRashiHindi}) से नवग्रहों के शुभ स्थान, वेध स्थान एवं सूर्य-शनि / चंद्र-बुध वेध अपवाद की सटीक गणना
              </p>
            </div>
          </div>

          {/* 4 Stat Counters */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
            <div className="bg-emerald-100/80 border border-emerald-300 rounded-xl p-2.5 text-center">
              <div className="text-base font-black text-emerald-900">
                {shubhaAshubhaData.netShubhaCount} ग्रह
              </div>
              <div className="text-[10px] font-extrabold text-emerald-800">पूर्ण शुभ (वेध मुक्त)</div>
            </div>
            <div className="bg-amber-100/80 border border-amber-300 rounded-xl p-2.5 text-center">
              <div className="text-base font-black text-amber-900">
                {shubhaAshubhaData.vedhaBlockedCount} ग्रह
              </div>
              <div className="text-[10px] font-extrabold text-amber-800">वेध बाधित (शुभ फल रुका)</div>
            </div>
            <div className="bg-sky-100/80 border border-sky-300 rounded-xl p-2.5 text-center">
              <div className="text-base font-black text-sky-900">
                {shubhaAshubhaData.vipareetaCount} ग्रह
              </div>
              <div className="text-[10px] font-extrabold text-sky-800">विपरीत वेध (अशुभता में राहत)</div>
            </div>
            <div className="bg-rose-100/80 border border-rose-300 rounded-xl p-2.5 text-center">
              <div className="text-base font-black text-rose-900">
                {shubhaAshubhaData.ashubhaCount} ग्रह
              </div>
              <div className="text-[10px] font-extrabold text-rose-800">अशुभ गोचर (सावधानी)</div>
            </div>
          </div>
        </div>

        {/* Detailed 9-Planet Shubha-Ashubha Vedha Table */}
        <div className="bg-white rounded-2xl border border-amber-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="bg-amber-50/90 border-b border-amber-200 text-[10px] font-black text-amber-950 uppercase">
                  <th className="py-2.5 px-3">ग्रह</th>
                  <th className="py-2.5 px-3">गोचर राशि व अंश</th>
                  <th className="py-2.5 px-3">चन्द्र से भाव</th>
                  <th className="py-2.5 px-3">शास्त्रीय शुभ भाव (वेध युग्म)</th>
                  <th className="py-2.5 px-3">वेध / विपरीत वेध स्थिति</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100 text-xs">
                {shubhaAshubhaData.rows.map((row) => (
                  <tr key={row.planetId} className="hover:bg-amber-50/30 transition-colors">
                    <td className="py-2.5 px-3 font-black text-slate-900 whitespace-nowrap">
                      <span>{row.planetHindiName}</span>
                      {row.isRetrograde && (
                        <span className="ml-1 px-1.5 py-0.2 bg-rose-100 text-rose-800 rounded text-[9px] font-black">
                          वक्री
                        </span>
                      )}
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-bold text-slate-800">{row.transitSignHindi}</div>
                      <div className="text-[10px] text-slate-500">
                        {row.degFormatted} • {row.transitNakshatraHindi}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-black ${
                          row.isRawShubha
                            ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                            : 'bg-rose-100 text-rose-900 border border-rose-300'
                        }`}
                      >
                        {row.houseFromMoon}वाँ भाव ({row.isRawShubha ? 'शुभ स्थान' : 'अशुभ स्थान'})
                      </span>
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="text-[11px] font-bold text-slate-700">
                        शुभ: {row.classicalShubhaHouses.join(', ')}
                      </div>
                      <div className="text-[10px] text-slate-500 font-medium">
                        वेध: {row.vedhaMapText}
                      </div>
                    </td>

                    <td className="py-2.5 px-3">
                      {row.isRawShubha ? (
                        row.isVedhaBlocked ? (
                          <div className="text-amber-900 font-bold text-[11px]">
                            वेध भाव ({row.pairedVedhaHouse}वें) में{' '}
                            <span className="text-rose-700 font-black">
                              {row.obstructingPlanets.join(', ')}
                            </span>{' '}
                            स्थित (वेध लगा)
                          </div>
                        ) : row.exemptPlanetsInVedhaHouse.length > 0 ? (
                          <div className="text-emerald-800 font-bold text-[11px]">
                            {row.pairedVedhaHouse}वें में {row.exemptPlanetsInVedhaHouse.join(', ')} (अपवाद से वेध मुक्त)
                          </div>
                        ) : (
                          <div className="text-emerald-700 font-bold text-[11px]">
                            वेध स्थान ({row.pairedVedhaHouse}वाँ भाव) रिक्त — निर्बाध
                          </div>
                        )
                      ) : row.isVipareetaVedha ? (
                        <div className="text-sky-900 font-bold text-[11px]">
                          विपरीत वेध कारक: {row.vipareetaHelpingPlanets.join(', ')}
                        </div>
                      ) : (
                        <div className="text-slate-500 font-semibold text-[11px]">
                          कोई विपरीत वेध राहत नहीं
                        </div>
                      )}
                    </td>

                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // TAB 4: ताराबल चक्र (9 Taras × 3 Paryayas + Planet Tarabala & Chandrabala)
  // ==========================================================================
  if (activeSubTab === 'tarabala') {
    return (
      <div className="space-y-4" data-testid="gochar-tarabala-view">
        {/* Top Banner */}
        <div className="bg-gradient-to-r from-amber-50 via-orange-50 to-yellow-50 rounded-2xl p-4 border border-amber-200/80 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-black text-amber-950">
                ताराबल चक्र एवं नवग्रह तारा विचार (जन्म नक्षत्र: {tarabalaData.janmaNakshatraHindi})
              </h4>
              <p className="text-[11px] font-semibold text-amber-800 mt-0.5">
                जन्म नक्षत्र से 27 नक्षत्रों के 3 पर्याय (प्रथम, द्वितीय, तृतीय) एवं 9 ताराओं (जन्म, सम्पत, विपत, क्षेम, प्रत्यरि, साधक, वध, मित्र, अति-मित्र) में गोचर ग्रहों का बल
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-xl bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-black">
                शुभ तारा ग्रह: {tarabalaData.auspiciousPlanetCount}/9
              </span>
              <span
                className={`px-3 py-1 rounded-xl text-xs font-black border ${
                  tarabalaData.isChandrabalaShubha
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                    : 'bg-rose-100 text-rose-900 border-rose-300'
                }`}
              >
                चन्द्रबल: {tarabalaData.chandrabalaHouse}वाँ ({tarabalaData.isChandrabalaShubha ? 'शुभ' : 'मध्यम/अशुभ'})
              </span>
            </div>
          </div>
          <div className="mt-2 text-[11px] font-bold text-slate-700 bg-white/80 px-3 py-1.5 rounded-xl border border-amber-200/60">
            {tarabalaData.chandrabalaNote}
          </div>
        </div>

        {/* Section 1: 9 Transit Planets Tarabala Table */}
        <div className="bg-white rounded-2xl border border-amber-200/80 shadow-xs overflow-hidden">
          <div className="px-4 py-3 bg-amber-50/70 border-b border-amber-200 flex items-center justify-between">
            <h5 className="text-xs font-black text-amber-950">
              1. वर्तमान गोचर के सभी 9 ग्रहों का ताराबल विश्लेषण
            </h5>
            <span className="text-[10px] font-bold text-amber-800">
              जन्म नक्षत्र ({tarabalaData.janmaNakshatraHindi}) = संख्या 1
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[740px]">
              <thead>
                <tr className="bg-amber-50/40 border-b border-amber-100 text-[10px] font-black text-amber-900 uppercase">
                  <th className="py-2.5 px-3">ग्रह</th>
                  <th className="py-2.5 px-3">गोचर नक्षत्र (चरण)</th>
                  <th className="py-2.5 px-3">जन्म नक्षत्र से दूरी</th>
                  <th className="py-2.5 px-3">पर्याय (चक्र)</th>
                  <th className="py-2.5 px-3">तारा का नाम (संख्या)</th>
                  <th className="py-2.5 px-3">तारा स्वामी</th>
                  <th className="py-2.5 px-3">शुभ / अशुभ प्रकृति</th>
                  <th className="py-2.5 px-3">ताराबल फल एवं विशेष नियम</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100 text-xs">
                {tarabalaData.planetTarabalaRows.map((row) => (
                  <tr key={row.planetId} className="hover:bg-amber-50/30 transition-colors">
                    <td className="py-2.5 px-3 font-black text-slate-900 whitespace-nowrap">
                      {row.planetHindiName}
                      {row.isRetrograde && (
                        <span className="ml-1 px-1.5 py-0.2 bg-rose-100 text-rose-800 rounded text-[9px] font-black">
                          वक्री
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-800 whitespace-nowrap">
                      {row.transitNakshatraHindi} (चरण {row.pada})
                    </td>
                    <td className="py-2.5 px-3 font-black text-indigo-900 whitespace-nowrap">
                      {row.distanceFromJanma}वाँ नक्षत्र
                    </td>
                    <td className="py-2.5 px-3 text-[11px] font-bold text-slate-600 whitespace-nowrap">
                      {row.paryayaLabel}
                    </td>
                    <td className="py-2.5 px-3 font-black text-amber-950 whitespace-nowrap">
                      {row.taraNumber}. {row.taraName}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-700 whitespace-nowrap">
                      {row.taraLord}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                          row.isAuspicious
                            ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                            : 'bg-rose-100 text-rose-900 border border-rose-300'
                        }`}
                      >
                        {row.nature}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-700 min-w-[220px]">
                      <div className="font-bold text-slate-900">{row.specialRuleNote}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{row.positionText}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 2: Complete 9 Taras x 3 Paryayas (27 Nakshatras) Chakra Matrix */}
        <div className="bg-white rounded-2xl border border-amber-200/80 shadow-xs overflow-hidden">
          <div className="px-4 py-3 bg-amber-50/70 border-b border-amber-200">
            <h5 className="text-xs font-black text-amber-950">
              2. सम्पूर्ण 27 नक्षत्र ताराबल चक्र (9 तारा × 3 पर्याय तालिका)
            </h5>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[720px]">
              <thead>
                <tr className="bg-amber-50/40 border-b border-amber-100 text-[10px] font-black text-amber-900 uppercase">
                  <th className="py-2.5 px-3">तारा (1–9) एवं स्वामी</th>
                  <th className="py-2.5 px-3">प्रकृति</th>
                  <th className="py-2.5 px-3">प्रथम पर्याय (1–9)</th>
                  <th className="py-2.5 px-3">द्वितीय पर्याय (10–18)</th>
                  <th className="py-2.5 px-3">तृतीय पर्याय (19–27)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100 text-xs">
                {tarabalaData.taraMatrix.map((row) => (
                  <tr
                    key={row.tara.taraNumber}
                    className={row.tara.isAuspicious ? 'bg-emerald-50/20' : 'bg-rose-50/20'}
                  >
                    <td className="py-2.5 px-3 font-black text-slate-900 whitespace-nowrap">
                      <div>
                        {row.tara.taraNumber}. {row.tara.taraName}
                      </div>
                      <div className="text-[10px] text-slate-500 font-semibold">
                        स्वामी: {row.tara.taraLord}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          row.tara.isAuspicious
                            ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                            : 'bg-rose-100 text-rose-900 border border-rose-300'
                        }`}
                      >
                        {row.tara.nature}
                      </span>
                    </td>

                    {[row.paryaya1, row.paryaya2, row.paryaya3].map((pCell) => (
                      <td key={pCell.distance} className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold text-slate-400">
                            #{pCell.distance}
                          </span>
                          <span className="font-black text-slate-900">{pCell.nakshatraHindi}</span>
                        </div>
                        {pCell.transitPlanets.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {pCell.transitPlanets.map((tpName, idx) => (
                              <span
                                key={idx}
                                className="px-1.5 py-0.2 rounded bg-indigo-600 text-white text-[9px] font-black"
                              >
                                गोचर: {tpName}
                              </span>
                            ))}
                          </div>
                        )}
                        {pCell.natalPlanets.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            {pCell.natalPlanets.map((npName, idx) => (
                              <span
                                key={idx}
                                className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-bold"
                              >
                                जन्म: {npName}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                    ))}

                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
