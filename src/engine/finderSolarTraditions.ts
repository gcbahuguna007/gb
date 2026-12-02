/** Finder-only regional labels and solar-day counting. No change to astronomy.ts. */
import type { SauraDayConvention } from './astronomy.ts';

export type FinderSolarConvention = SauraDayConvention | 'TamilSunset';
export type FinderSolarDayNotation = 'PravishteGate' | 'ElapsedDays';

/** Reuse the same verified sunset threshold; the underlying daily engine calls it NorthIndiaPravishte. */
export function underlyingSolarConvention(rule: FinderSolarConvention): SauraDayConvention {
  return rule === 'TamilSunset' ? 'NorthIndiaPravishte' : rule;
}

export const FINDER_REGIONAL_RULE_HINDI: Readonly<Record<FinderSolarConvention,string>> = {
  NorthIndiaPravishte: 'उत्तर भारतीय — सूर्यास्त नियम (मौजूदा मॉडल)',
  OdiaSunrise: 'ओड़िया — सूर्योदय नियम (मौजूदा मॉडल)',
  TamilSunset: 'तमिल — सूर्यास्त नियम (उत्तर भारतीय समान गणितीय सीमा)',
  TamilAparahna: 'केरल/मलयालम — ३/५ दिनमान अपराह्ण मॉडल',
  BengalMidnight: 'बंगाल/असम — मौजूदा मध्यरात्रि मॉडल (स्वतंत्र पुष्टि शेष)'
};

export function solarDayNumbers(dayOfMonth:number): Readonly<{
  pravishte:number; gateAlias:number; elapsedDays:number
}> {
  if(!Number.isInteger(dayOfMonth) || dayOfMonth<1 || dayOfMonth>32) {
    throw new Error('सौर मास का प्रमाणित दिनांक उपलब्ध नहीं है।');
  }
  // Several regional printed Panchangs use 'प्रविष्टे/गते' interchangeably.
  // Without explicit source rules, NEVER claim 'गते' = प्रविष्टे - 1.
  return {pravishte:dayOfMonth,gateAlias:dayOfMonth,elapsedDays:dayOfMonth-1};
}

/** Separate elapsed civil-day count is an arithmetic option, not a claim about traditional गते. */
export function chosenSolarDayValue(dayOfMonth:number, notation:FinderSolarDayNotation):number {
  const numbers=solarDayNumbers(dayOfMonth);
  if(notation==='PravishteGate') return numbers.gateAlias;
  if(notation==='ElapsedDays') return numbers.elapsedDays;
  throw new Error('सौर दिन गणना-पद्धति अमान्य है।');
}
