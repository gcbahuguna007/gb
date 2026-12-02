/**
 * Phase 77: visually shaped Hindi/Sanskrit PDF using the already-bundled local
 * Noto Sans Devanagari font. The old synchronous PDF renderer contains a
 * synthetic font placeholder; do not use it for user-facing Hindi exports.
 *
 * This renderer draws text with the browser's Indic shaping engine and embeds
 * the real TTF and an invisible search layer. Visual pages are raster images,
 * so text selection/search is best-effort rather than an editable text PDF.
 */
import { buildReportContentBlocks, buildVectorChartModel, type VedicPdfReportInput } from './pdfGeneratorEngine.ts';
import type { LagnaExtrasPoint } from './lagnaExtrasEngine.ts';
import { loadExtraBodyVisibility } from './extraBodyVisibility.ts';
import { selectVerifiedPdfExtraPoints, overlayVerifiedExtrasOnD1 } from './extraPointPresentation.ts';
import { renderPersonalityCanvasPdf, savePersonalityPdf, type PersonalityPdfInput, type ReferenceBirthPage, type ReferencePrintField, type ReferenceDashaRow } from './personalityCanvasPdf.ts';
import { calculateKundliPanchangVivaran, type KeyValueField } from './kundliPanchangVivaranEngine.ts';
import { formatKundliPrintText } from './kundliPdfPrintFormat.ts';
import { isNativeMobilePlatform, sanitizeAndroidFilename, savePdfToAndroidStorage, sharePdfOnAndroid } from './capacitorBridge.ts';

export function vedicPdfFilename(report: VedicPdfReportInput): string {
  return sanitizeAndroidFilename(
    `Vedic_Kundli_${report.birthDetails.personName}_${report.birthDetails.birthDate}.pdf`,
    '.pdf'
  );
}

export function buildVedicUnicodePdfInput(report: VedicPdfReportInput, visibleExtraPoints: readonly LagnaExtrasPoint[] = []): PersonalityPdfInput {
  // Recheck the single Main Settings authority even when this renderer is called directly.
  const allowedExtraPoints = selectVerifiedPdfExtraPoints(visibleExtraPoints, loadExtraBodyVisibility());
  const lines: string[] = [];
  const charts: NonNullable<PersonalityPdfInput['charts']> = {};
  const tables: NonNullable<PersonalityPdfInput['tables']> = {};
  const details = report.birthDetails;
  const city = details.city;
  // Reuse the already-available six-section Panchang/Avakhada calculation.
  // This is display data only: it cannot alter the natal report's grahas,
  // divisional charts or stored birth record. Unknown family facts stay blank.
  let referenceBirthPage:ReferenceBirthPage|undefined;
  try {
    const supplemental=calculateKundliPanchangVivaran({
      personName:details.personName,
      gender:report.gender||'अन्य',
      birthDate:details.birthDate,
      birthTime:details.birthTime,
      city,
      ayanamsha:details.ayanamsha,
      familyDetails:report.familyDetails
    });
    const index=(fields:KeyValueField[])=>new Map(fields.map(field=>[field.key,field.displayValue]));
    const one=index(supplemental.section1JanmaPanchang.fields);
    const two=index(supplemental.section2PlaceAndFamily.fields);
    const three=index(supplemental.section3NakshatraAstrology.fields);
    const six=index(supplemental.section6AstronomicalCorrections.fields);
    const field=(label:string,value?:string,emphasis=false):ReferencePrintField=>({label,value:value?.trim()||'अंकित नहीं',emphasis});
    const moon=report.planets.find(planet=>planet.id==='moon');
    referenceBirthPage={
      birth:[
        field('लिंग',one.get('gender')),
        field('जन्म दिन',one.get('birthDate'),true),
        field('जन्म वार',one.get('birthDay')),
        field('जन्म समय',one.get('birthTime'),true),
        field('इष्टकाल',one.get('ishtakala')),
        field('जन्म स्थान',one.get('birthPlace')),
        field('देश',city.countryHindi||city.country)
      ],
      placeAndTime:[
        field('अक्षांश',two.get('latitude')),
        field('देशांतर',two.get('longitude')),
        field('समयक्षेत्र',six.get('birthTimeMinusGmt')),
        field('समय संशोधन',six.get('lmt')),
        field('स्थानीय समय',one.get('birthTime')),
        field('साम्पातिक काल',six.get('localSiderealTime')),
        field('लग्न राशि',`${details.ascendant.signHindiName} ${details.ascendant.degFormatted}`),
        field('चन्द्र राशि',moon?.signHindiName),
        field('नक्षत्र',one.get('janmaNakshatra')),
        field('अयनांश',six.get('ayanamshaValue'))
      ],
      family:[
        field('दादा का नाम',two.get('grandfather')),
        field('पिता का नाम',two.get('father')),
        field('माता का नाम',two.get('mother')),
        field('जाति',report.familyDetails?.caste),
        field('गोत्र',two.get('gotra'))
      ],
      avakhada:[
        field('वर्ण',three.get('varna')),
        field('वश्य',three.get('vashya')),
        field('नक्षत्र - चरण',`${moon?.nakshatraHindiName||'अंकित नहीं'} - ${moon?.pada||''}`,true),
        field('योनि',three.get('yoni')),
        field('जन्म राशि स्वामी',three.get('rashiSwami')),
        field('गण',three.get('gana')),
        field('चन्द्र राशि',moon?.signHindiName),
        field('नाड़ी',three.get('nadi')),
        field('वर्ग',three.get('varga')),
        field('नामाक्षर',three.get('namaAkshara')),
        field('जन्म राशि',moon?.signHindiName),
        field('अयनांश',details.ayanamsha)
      ],
      panchang:[
        {heading:'वैदिक तिथि',fields:[
          field('विक्रम संवत',one.get('vikramSamvat')),
          field('शक संवत',one.get('shakaSamvat')),
          field('मास',one.get('masaHindi')),
          field('अयन',one.get('ayana')),
          field('सूर्य गोला',one.get('suryaGola')),
          field('पक्ष',one.get('paksha')),
          field('ज्योतिषीय वार',one.get('vara'))
        ]},
        {heading:'जन्मकालीन तिथि',fields:[
          field('जन्म तिथि',one.get('tithi'),true),
          field('जन्म नक्षत्र',one.get('janmaNakshatra'),true),
          field('योग',one.get('yoga')),
          field('करण',one.get('karana'))
        ]},
        {heading:'नक्षत्र भोग एवं सूर्यकाल',fields:[
          field('सर्वभोग्य',one.get('sarvabhogya')),
          field('भुक्त',one.get('bhukta')),
          field('भोग्य',one.get('bhogya')),
          field('सूर्योदय',report.panchang?.sunrise),
          field('सूर्यास्त',report.panchang?.sunset),
          field('दिनमान',one.get('dinamana')),
          field('रात्रिमान',one.get('ratrimana')),
          field('इष्टकाल',one.get('ishtakala'))
        ]},
        {heading:'सौर विवरण',fields:[
          field('सौर मास',report.panchang?.sauraVivaran?.sauraMasaHindi),
          field('सूर्य राशि',report.panchang?.sauraVivaran?.sunRashiHindi),
          field('सौर प्रविष्टा',report.panchang?.sauraVivaran?.sauraPravishtaFormatted),
          field('संक्रान्ति',report.panchang?.sauraVivaran?.activeSankrantiNameHindi)
        ]},
        {heading:'जन्मकालीन दशा',fields:[
          field('महादशा',supplemental.section5JanmakalinaDasha.birthBalance.hindiLord),
          field('दशा कुल वर्ष',String(supplemental.section5JanmakalinaDasha.birthBalance.totalYears)),
          field('दशा शेष',supplemental.section5JanmakalinaDasha.birthBalance.balanceFormattedHindi),
          field('जन्म नक्षत्र',moon?.nakshatraHindiName)
        ]}
      ]
    };
  } catch {
    // The existing report remains exportable even if supplemental birth-page
    // details cannot be computed on a particular offline Android device.
  }

  lines.push(
    `जातक: ${details.personName}`,
    `जन्म: ${details.birthDate} • ${details.birthTime}`,
    `जन्मस्थान: ${city.hindiName || city.name}, ${city.state || city.country}`,
    `अक्षांश ${city.latitude.toFixed(5)}° • देशांतर ${city.longitude.toFixed(5)}°`,
    `समय क्षेत्र: ${city.timezoneId || 'अप्रमाणित'} • अयनांश: ${details.ayanamsha} (${details.ayanamshaValueDeg.toFixed(4)}°)`,
    'गणना-आधारित जन्मपत्रिका • स्वचालित फलादेश नहीं'
  );
  // The premium cover already presents these identity lines. Keep them in the
  // source model for compatibility/auditing, but avoid printing them twice.
  const bodyStartIndex = lines.length;

  for (const block of buildReportContentBlocks(report)) {
    lines.push(`## ${block.headingHindi}`);
    for (const line of block.lines) lines.push(line);
    for (const chart of block.charts ?? []) {
      const index = lines.length;
      lines.push('');
      const displayed = block.section === 'kundli_charts' && chart === block.charts?.[0]
        ? overlayVerifiedExtrasOnD1(chart, allowedExtraPoints)
        : chart;
      charts[index] = {
        title: displayed.title,
        housePlanets: displayed.housePlanets,
        ascendantSignIndex: displayed.ascendantSignIndex
      };
    }
    if (block.section === 'kundli_charts') {
      const natalMoon = report.planets.find(planet => planet.id === 'moon');
      if (natalMoon) {
        const moonChart = buildVectorChartModel(
          'श्री चन्द्र कुण्डली (Moon Chart)',
          1, report.planets, natalMoon.signIndex
        );
        const chartIndex = lines.length;
        lines.push('');
        charts[chartIndex] = {
          title: moonChart.title,
          housePlanets: moonChart.housePlanets,
          ascendantSignIndex: moonChart.ascendantSignIndex
        };
      }
    }
    if (block.section === 'kundli_charts' && report.vargaCharts?.length) {
      const additionalCharts = report.vargaCharts.filter(chart =>
        chart.varga.division !== 1 && chart.varga.division !== 9
      );
      if (additionalCharts.length) {
        lines.push('## उपलब्ध अन्य वर्ग कुंडलियाँ (Varga Charts)');
        for (const varga of additionalCharts) {
          const index = lines.length;
          lines.push('');
          const chart = buildVectorChartModel(
            `D${varga.varga.division} — ${varga.varga.hindiName || varga.varga.name}`,
            varga.varga.division,
            varga.planets,
            varga.ascendant.signIndex
          );
          charts[index] = {title:chart.title,housePlanets:chart.housePlanets,ascendantSignIndex:chart.ascendantSignIndex};
        }
      }
    }
    if (block.tableHeaders?.length && block.tableRows?.length) {
      const index = lines.length;
      lines.push('');
      tables[index] = { headers: block.tableHeaders, rows: block.tableRows };
    }
  }

  if (allowedExtraPoints.length) {
    lines.push('## अतिरिक्त ग्रह एवं उपग्रह — मुख्य सेटिंग के अनुसार');
    const tableIndex = lines.length;
    lines.push('');
    tables[tableIndex] = {
      headers: ['नाम', 'राशि', 'अंश', 'गणना-विधि'],
      rows: allowedExtraPoints.map(point => [point.hindiName, point.signHindiName, point.degFormatted, point.calculationBasisHindi])
    };
  }
  const print= formatKundliPrintText;
  const printFields=(fields:ReferencePrintField[])=>fields.map(field=>({
    ...field,label:print(field.label),value:print(field.value)
  }));
  const printCharts=Object.fromEntries(Object.entries(charts).map(([index,chart])=>[
    Number(index),{
      ...chart,title:print(chart.title),
      housePlanets:Object.fromEntries(Object.entries(chart.housePlanets).map(([house,labels])=>[
        house,labels.map(print)
      ]))
    }
  ]));
  const printTables=Object.fromEntries(Object.entries(tables).map(([index,table])=>[
    Number(index),{headers:table.headers.map(print),rows:table.rows.map(row=>row.map(print))}
  ]));
  // The reference layout receives typed, independent source data. No date,
  // planet position, SAV bindu or period boundary is recalculated here.
  const printDasha=(row:{hindiLord:string;startFormatted:string;endFormatted:string;isCurrent:boolean;subPeriods?:typeof report.dasha}):ReferenceDashaRow=>({
    lord:print(row.hindiLord),start:print(row.startFormatted),end:print(row.endFormatted),
    isCurrent:row.isCurrent,subPeriods:row.subPeriods?.map(printDasha)
  });
  const referenceDasha=report.dasha?.map(printDasha);
  const referenceYoginiDasha=report.yoginiDasha?.map(printDasha);
  const referenceAshtakavarga=report.ashtakavarga&&report.ashtakavarga.sav.length===12?{
    ascendantSignIndex:details.ascendant.signIndex,
    bav:report.ashtakavarga.bav.map(row=>({title:print(row.hindiName),bindus:[...row.bindus],total:row.total})),
    sav:[...report.ashtakavarga.sav],totalBindus:report.ashtakavarga.totalBindus
  }:undefined;
  return {
    title: print(report.reportTitle || `वैदिक जन्मकुंडली — ${details.personName}`),
    lines: lines.map(print),
    bodyStartIndex,
    charts:printCharts,
    tables:printTables,
    referenceDasha,
    referenceYoginiDasha,
    referenceAshtakavarga,
    referenceBirthPage:referenceBirthPage?{
      birth:printFields(referenceBirthPage.birth),
      placeAndTime:printFields(referenceBirthPage.placeAndTime),
      family:printFields(referenceBirthPage.family),
      avakhada:printFields(referenceBirthPage.avakhada),
      panchang:referenceBirthPage.panchang.map(group=>({
        heading:print(group.heading),fields:printFields(group.fields)
      }))
    }:undefined,
    cover: {
      name: print(details.personName),
      date: print(details.birthDate),
      time: print(details.birthTime),
      place: print(`${city.hindiName || city.name}, ${city.state || city.country}`),
      ayanamsha: print(details.ayanamsha)
    },
    format: 'referenceKundli'
  };
}

export function renderVedicUnicodePdf(report: VedicPdfReportInput, visibleExtraPoints: readonly LagnaExtrasPoint[] = []): Promise<Uint8Array> {
  return renderPersonalityCanvasPdf(buildVedicUnicodePdfInput(report, visibleExtraPoints));
}

/** Download/Save is deliberately separate from Share, avoiding surprise share dialogs. */
export async function saveVedicUnicodePdf(bytes: Uint8Array, filename: string) {
  if (isNativeMobilePlatform()) {
    const result = await savePdfToAndroidStorage(bytes, filename);
    if (!result.saved) throw Error('PDF को Android स्टोरेज में सुरक्षित नहीं किया जा सका');
    return result;
  }
  savePersonalityPdf(bytes, filename);
  return null;
}

export async function shareVedicUnicodePdf(bytes: Uint8Array, filename: string, title: string) {
  if (isNativeMobilePlatform()) {
    const result = await sharePdfOnAndroid(bytes, filename, title, 'PDF संलग्न है');
    if (!result.shared) throw Error('PDF शेयर उपलब्ध नहीं है');
    return true;
  }
  const file = new File([new Uint8Array(bytes)], filename, { type: 'application/pdf' });
  if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ title, files: [file] });
    return true;
  }
  // Never share a local app URL and falsely claim the PDF itself was sent.
  throw Error('इस ब्राउज़र में PDF फाइल शेयर उपलब्ध नहीं है; PDF डाउनलोड करके WhatsApp पर भेजें');
}
