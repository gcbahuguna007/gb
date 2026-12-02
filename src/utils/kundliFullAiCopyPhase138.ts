/**
 * Single-click, offline and calculation-preserving export of an entire natal
 * PDF report to an AI-readable clipboard string. This only formats actual
 * report fields; it does not synthesize missing charts or invented strengths.
 */
import {buildReportContentBlocks,type VedicPdfReportInput}
  from '../engine/pdfGeneratorEngine.ts';

export function formatFullKundliAiCopyPhase138(report:VedicPdfReportInput):string{
  if(!report.birthDetails?.ascendant||!report.planets?.length)
    throw Error('कुंडली की मूल जन्म गणना उपलब्ध नहीं है; AI कॉपी रोकी गई है।');
  const {birthDetails:birth}=report;
  const lines=[
    '# संपूर्ण वैदिक जन्मकुंडली - AI के लिए गणनात्मक विवरण',
    'यह उपयोगकर्ता द्वारा कॉपी किया जा रहा वास्तविक ऑफलाइन कुंडली डेटा है। जो गणना उपलब्ध नहीं है, उसकी कल्पना न करें।',
    `जातक: ${birth.personName} | जन्म: ${birth.birthDate} ${birth.birthTime}`,
    `जन्मस्थान: ${birth.city.hindiName||birth.city.name} | अक्षांश: ${birth.city.latitude} | देशान्तर: ${birth.city.longitude}`,
    `समय-क्षेत्र: ${birth.city.timezoneId||'अनिर्दिष्ट'} | अयनांश: ${birth.ayanamsha} (${birth.ayanamshaValueDeg})`,
    `भाव-गणना प्रणाली: ${birth.calculationOptions?.houseSystem||'अप्रमाणित'} | राहु-केतु: ${birth.calculationOptions?.nodeMode||'अप्रमाणित'}`
  ];
  for(const block of buildReportContentBlocks(report)){
    lines.push('',`## ${block.headingHindi}`,...block.lines);
    if(block.tableHeaders?.length)lines.push(block.tableHeaders.join(' | '));
    for(const cells of block.tableRows??[])lines.push(cells.join(' | '));
    for(const chart of block.charts??[]){
      lines.push(`${chart.title} (D${chart.division}, लग्न राशि क्रमांक ${chart.ascendantSignIndex+1})`);
      for(let house=1;house<=12;house++)lines.push(
        `भाव ${house}: ${chart.housePlanets[house]?.join(', ')||'रिक्त'}`);
    }
  }
  const dashaLines=(report.dasha??[]).flatMap(maha=>[
    `${maha.hindiLord} महादशा: ${maha.startFormatted} - ${maha.endFormatted}`,
    ...(maha.subPeriods??[]).map(antar=>
      `  ${antar.hindiLord} अन्तर्दशा: ${antar.startFormatted} - ${antar.endFormatted}`)
  ]);
  if(dashaLines.length)lines.push('','## महादशा एवं उपलब्ध सभी अन्तर्दशाएँ',...dashaLines);
  if(report.vargaCharts?.length){
    lines.push('','## सभी उपलब्ध वर्गों के प्रत्येक ग्रह की वास्तविक स्थिति');
    for(const varga of report.vargaCharts){
      lines.push(`D${varga.varga.division} - लग्न ${varga.ascendant.signHindiName}`);
      for(const planet of varga.planets)lines.push(
        `${planet.hindiName}: राशि ${planet.signHindiName}, भाव ${planet.house}, अंश ${planet.degFormatted}`);
    }
  }
  const structured={
    schema:'vedic_kundli_complete_ai_v2',
    source:'ऑफलाइन जन्मकुंडली एवं PDF इंजन, कोई अनुमानित स्थान/अंश नहीं',
    birth:{personName:birth.personName,birthDate:birth.birthDate,birthTime:birth.birthTime,
      city:birth.city.hindiName||birth.city.name,latitude:birth.city.latitude,
      longitude:birth.city.longitude,timezoneId:birth.city.timezoneId,
      ayanamsha:birth.ayanamsha,ayanamshaValueDeg:birth.ayanamshaValueDeg,
      calculationOptions:birth.calculationOptions??null},
    ascendant:birth.ascendant,
    planetsD1:report.planets,
    housesD1:birth.houses,
    divisionalCharts:report.vargaCharts??null,
    vimshottariDasha:report.dasha??null,
    shadbala:report.shadbala??null,
    bhavaBala:report.bhavaBala??null,
    ashtakavarga:report.ashtakavarga??null,
    kp:report.kp??null,
    jaimini:report.jaimini??null,
    panchang:report.panchang??null,
    muhurat:report.muhurat??null
  };
  lines.push('','## संरचित गणनात्मक JSON',JSON.stringify(structured,null,2));
  return lines.join('\n');
}
