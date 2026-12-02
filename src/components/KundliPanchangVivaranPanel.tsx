/**
 * Standalone "📜 पंचांग विवरण" (जन्म विवरण) Tab Panel for the Kundli Module
 * Birth Panchang includes the former Nakshatra/Avakahada text fields without either natal chart.
 * Renders all classical Birth Details, Panchang & Astrological sections in compact,
 * auto-adjustable two-column Label–Value tables (विवरण | मान) with Bold (700) values
 * and display-only word deduplication.
 */

import React, { useState, useMemo } from 'react';
import {
  calculateKundliPanchangVivaran,
  FamilyLineageDetails,
  KeyValueField
} from '../engine/kundliPanchangVivaranEngine.ts';
import { PlanetPosition, HouseCusp } from '../engine/astronomy.ts';
import { CityLocation } from '../engine/citiesData.ts';
import { getOrComputeDerived } from '../engine/calculationCache.ts';
import {
  BorderedTwoColumnTable,
  TwoColumnTableRow,
  cleanRepeatedDisplayText
} from './BorderedTwoColumnTable.tsx';
import {
  ScrollText,
  Edit3,
  Check
} from 'lucide-react';

interface KundliPanchangVivaranPanelProps {
  birthCacheKey: string;
  personName: string;
  gender: 'पुरुष' | 'स्त्री' | 'अन्य';
  birthDate: string;
  birthTime: string;
  selectedCity: CityLocation;
  ayanamsha: 'Lahiri' | 'Raman' | 'KP';
  parsedDate: Date;
  chartData: {
    planets: PlanetPosition[];
    ascendant: HouseCusp;
    ayanamsha: number;
    julianDay: number;
  };
  onBackToLagna?: () => void;
}

function mapFieldsToTableRows(fields: KeyValueField[], testIdPrefix: string): TwoColumnTableRow[] {
  return fields.map(field => ({
    key: field.key,
    label: cleanRepeatedDisplayText(field.labelHindi),
    value: cleanRepeatedDisplayText(field.displayValue),
    subValue: field.subValue ? cleanRepeatedDisplayText(field.subValue) : undefined,
    testId: `${testIdPrefix}-${field.key}`
  }));
}

export const KundliPanchangVivaranPanel: React.FC<KundliPanchangVivaranPanelProps> = ({
  birthCacheKey,
  personName,
  gender,
  birthDate,
  birthTime,
  selectedCity,
  ayanamsha,
  parsedDate,
  chartData
}) => {
  const [familyDetails, setFamilyDetails] = useState<FamilyLineageDetails>({
    gotra: '',
    grandfatherName: '',
    fatherName: '',
    motherName: ''
  });
  const [isEditingFamily, setIsEditingFamily] = useState(false);

  const familyCacheSuffix = `${familyDetails.gotra || ''}|${familyDetails.grandfatherName || ''}|${familyDetails.fatherName || ''}|${familyDetails.motherName || ''}`;

  const report = useMemo(
    () =>
      getOrComputeDerived(
        `${birthCacheKey}|panchangVivaran|${gender}|${personName}|${familyCacheSuffix}`,
        () =>
          calculateKundliPanchangVivaran({
            personName,
            gender,
            birthDate,
            birthTime,
            city: selectedCity,
            ayanamsha,
            familyDetails,
            parsedDate,
            chartData
          })
      ),
    [
      birthCacheKey,
      personName,
      gender,
      birthDate,
      birthTime,
      selectedCity,
      ayanamsha,
      familyDetails,
      familyCacheSuffix,
      parsedDate,
      chartData
    ]
  );

  // Keep every text field from the removed Nakshatra/Avakahada tab in Janma Panchang.
  // The two charts were display-only elements of that tab and must not be transferred.
  const sec1Rows = useMemo(
    () => [
      ...mapFieldsToTableRows(report.section1JanmaPanchang.fields, 'pv-sec1'),
      ...mapFieldsToTableRows(report.section3NakshatraAstrology.fields, 'pv-sec3')
    ],
    [report.section1JanmaPanchang.fields, report.section3NakshatraAstrology.fields]
  );

  const sec2Rows = useMemo(
    () => mapFieldsToTableRows(report.section2PlaceAndFamily.fields, 'pv-sec2'),
    [report.section2PlaceAndFamily.fields]
  );

  const sec4Rows = useMemo<TwoColumnTableRow[]>(
    () =>
      report.section4Ghatachakra.rows.map(row => ({
        key: row.key,
        label: cleanRepeatedDisplayText(row.basisHindi),
        value: cleanRepeatedDisplayText(row.ghataValueHindi),
        testId: `pv-sec4-row-${row.key}`
      })),
    [report.section4Ghatachakra.rows]
  );

  const sec6Rows = useMemo(
    () => mapFieldsToTableRows(report.section6AstronomicalCorrections.fields, 'pv-sec6'),
    [report.section6AstronomicalCorrections.fields]
  );

  const [activeSubSection, setActiveSubSection] = useState<'sec1' | 'sec2' | 'sec4' | 'sec6'>('sec1');

  const PANCHANG_SUB_TABS: ReadonlyArray<{
    key: 'sec1' | 'sec2' | 'sec4' | 'sec6';
    label: string;
  }> = [
    { key: 'sec1', label: 'जन्म पंचांग' },
    { key: 'sec2', label: 'स्थान व परिवार' },
    { key: 'sec4', label: 'घातचक्र' },
    { key: 'sec6', label: 'खगोलीय विवरण' }
  ];

  return (
    <div
      data-testid="d1-section-panchang-vivaran"
      className="space-y-1.5 animate-fade-in font-devanagari min-w-0"
    >
      {/* Compact Auto-Adjustable Sub-Tab Selector */}
      <div className="bg-white rounded-xl p-2 border border-[#E2ECE8] shadow-2xs space-y-1.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <ScrollText className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
            <h3 className="font-bold text-[#163B39] text-xs sm:text-sm leading-tight" style={{ fontWeight: 700 }}>
              जन्म एवं पंचांग विवरण
            </h3>
          </div>
          <span className="text-[10.5px] font-bold text-[#0F766E] truncate max-w-[55%]" style={{ fontWeight: 700 }}>
            {cleanRepeatedDisplayText(personName.trim() || 'जातक')} • {formatDdMmYyyyDisplay(birthDate)} • {birthTime}
          </span>
        </div>

        <div
          data-testid="panchang-vivaran-subtab-grid"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1"
        >
          {PANCHANG_SUB_TABS.map(tab => {
            const isSelected = activeSubSection === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                data-testid={`pv-subtab-${tab.key}`}
                onClick={() => setActiveSubSection(tab.key)}
                style={{ fontWeight: 700 }}
                className={`px-1.5 py-1 rounded-lg border text-[11px] sm:text-xs font-bold text-center transition-colors flex items-center justify-center min-h-[32px] h-auto leading-tight break-words cursor-pointer ${
                  isSelected
                    ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-2xs'
                    : 'bg-[#F6FBF9] hover:bg-[#CCFBF1]/40 text-[#163B39] border-[#E2ECE8] hover:border-[#0F766E]'
                }`}
              >
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 1: जन्म पंचांग और स्थानांतरित नक्षत्र/अवकहड़ा पाठ; कोई चार्ट नहीं */}
      {activeSubSection === 'sec1' && (
        <section
          data-testid="panchang-vivaran-section-1"
          className="bg-white rounded-xl p-2 sm:p-2.5 border border-[#E2ECE8] shadow-2xs space-y-1"
        >
          <div className="flex items-center justify-between gap-1.5 px-0.5">
            <h4 className="font-bold text-[#163B39] text-xs sm:text-[13px] leading-tight" style={{ fontWeight: 700 }}>
              {report.section1JanmaPanchang.titleHindi}
            </h4>
          </div>

          <BorderedTwoColumnTable
            rows={sec1Rows}
            col1Header="विवरण"
            col2Header="मान"
            tableTestId="pv-sec1-table"
          />
        </section>
      )}

      {/* SECTION 2: 2. 📍 जन्म स्थान एवं पारिवारिक विवरण */}
      {activeSubSection === 'sec2' && (
        <section
          data-testid="panchang-vivaran-section-2"
          className="bg-white rounded-xl p-2 sm:p-2.5 border border-[#E2ECE8] shadow-2xs space-y-1.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5">
            <h4 className="font-bold text-[#163B39] text-xs sm:text-[13px] leading-tight" style={{ fontWeight: 700 }}>
              {report.section2PlaceAndFamily.titleHindi}
            </h4>

            <button
              type="button"
              data-testid="pv-toggle-family-edit"
              onClick={() => setIsEditingFamily(prev => !prev)}
              style={{ fontWeight: 700 }}
              className="text-[11px] font-bold text-[#0F766E] bg-[#F6FBF9] hover:bg-[#E2ECE8]/70 px-2 py-0.5 rounded-lg border border-[#E2ECE8] flex items-center gap-1 transition-colors cursor-pointer"
            >
              {isEditingFamily ? (
                <>
                  <Check className="w-3 h-3" />
                  <span>सहेजें</span>
                </>
              ) : (
                <>
                  <Edit3 className="w-3 h-3" />
                  <span>पारिवारिक विवरण</span>
                </>
              )}
            </button>
          </div>

          {isEditingFamily && (
            <div
              data-testid="pv-family-edit-form"
              className="p-2 rounded-xl bg-[#F6FBF9] border border-[#E2ECE8] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5 text-xs"
            >
              <div className="flex items-center gap-1.5">
                <label className="font-bold text-[#163B39] shrink-0 min-w-[48px]">गोत्र:</label>
                <input
                  type="text"
                  value={familyDetails.gotra || ''}
                  onChange={e => setFamilyDetails(prev => ({ ...prev, gotra: e.target.value }))}
                  placeholder="गोत्र"
                  className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-white border border-[#E2ECE8] font-bold text-[#163B39]"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <label className="font-bold text-[#163B39] shrink-0 min-w-[48px]">दादा जी:</label>
                <input
                  type="text"
                  value={familyDetails.grandfatherName || ''}
                  onChange={e => setFamilyDetails(prev => ({ ...prev, grandfatherName: e.target.value }))}
                  placeholder="दादा जी का नाम"
                  className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-white border border-[#E2ECE8] font-bold text-[#163B39]"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <label className="font-bold text-[#163B39] shrink-0 min-w-[48px]">पिता जी:</label>
                <input
                  type="text"
                  value={familyDetails.fatherName || ''}
                  onChange={e => setFamilyDetails(prev => ({ ...prev, fatherName: e.target.value }))}
                  placeholder="पिता जी का नाम"
                  className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-white border border-[#E2ECE8] font-bold text-[#163B39]"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <label className="font-bold text-[#163B39] shrink-0 min-w-[48px]">माता जी:</label>
                <input
                  type="text"
                  value={familyDetails.motherName || ''}
                  onChange={e => setFamilyDetails(prev => ({ ...prev, motherName: e.target.value }))}
                  placeholder="माता जी का नाम"
                  className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-white border border-[#E2ECE8] font-bold text-[#163B39]"
                />
              </div>
            </div>
          )}

          <BorderedTwoColumnTable
            rows={sec2Rows}
            col1Header="विवरण"
            col2Header="मान"
            tableTestId="pv-sec2-table"
          />
        </section>
      )}

      {/* SECTION 4: 4. ⚠️ घातचक्र */}
      {activeSubSection === 'sec4' && (
        <section
          data-testid="panchang-vivaran-section-4"
          className="bg-white rounded-xl p-2 sm:p-2.5 border border-[#E2ECE8] shadow-2xs space-y-1.5"
        >
          <div className="flex items-center justify-between gap-1.5 px-0.5">
            <h4 className="font-bold text-[#163B39] text-xs sm:text-[13px] leading-tight" style={{ fontWeight: 700 }}>
              {report.section4Ghatachakra.titleHindi}
            </h4>
          </div>

          <BorderedTwoColumnTable
            rows={sec4Rows}
            col1Header="विवरण"
            col2Header="मान"
            tableTestId="pv-sec4-table"
          />
        </section>
      )}

      {/* SECTION 6: 6. 🌌 खगोलीय गणना एवं समय सुधार */}
      {activeSubSection === 'sec6' && (
        <section
          data-testid="panchang-vivaran-section-6"
          className="bg-white rounded-xl p-2 sm:p-2.5 border border-[#E2ECE8] shadow-2xs space-y-1.5"
        >
          <div className="flex items-center justify-between gap-1.5 px-0.5">
            <h4 className="font-bold text-[#163B39] text-xs sm:text-[13px] leading-tight" style={{ fontWeight: 700 }}>
              {report.section6AstronomicalCorrections.titleHindi}
            </h4>
          </div>

          <BorderedTwoColumnTable
            rows={sec6Rows}
            col1Header="विवरण"
            col2Header="मान"
            tableTestId="pv-sec6-table"
          />
        </section>
      )}
    </div>
  );
};

function formatDdMmYyyyDisplay(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate || '');
  if (!m) return isoDate;
  return `${m[3]}/${m[2]}/${m[1]}`;
}
