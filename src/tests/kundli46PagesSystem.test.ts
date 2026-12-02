import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  assembleKundli46PageData,
  buildHousePlanetsMap,
  GRAHA_ABBR
} from '../engine/kundli46PageEngine.ts';
import { resolveAuthoritativeLocation, OFFLINE_CITIES } from '../engine/citiesData.ts';

test('1. Calculation-only Janmakundali preview: Assembles astronomical values without automatic predictions', () => {
  const city = resolveAuthoritativeLocation({ name: 'Ludhiana' }) || OFFLINE_CITIES[0];
  const data = assembleKundli46PageData({
    personName: 'प्रीति रानी',
    gender: 'स्त्री',
    birthDate: '1999-09-19',
    birthTime: '14:25',
    city,
    cityName: 'Machhiwara',
    ayanamsha: 'Lahiri',
    familyDetails: {
      grandfatherName: 'Prem Singh',
      fatherName: 'Sher Singh',
      motherName: 'Suman Singh',
      caste: 'RAJPUT (RANA)',
      gotra: 'GHODEVA'
    }
  });

  // Verify real calculations
  assert.equal(data.planets.length, 9, 'Must calculate all 9 Vedic planets');
  assert.ok(data.ascendant.longitude >= 0 && data.ascendant.longitude < 360, 'Valid ascendant degree');
  assert.equal(data.ascendant.signHindiName, 'धनु', 'September 19, 1999 14:25 at Machhiwara has Sagittarius (धनु) Lagna');

  // Verify Panchang Vivaran & unique keys (no duplicate ishtakala key)
  assert.ok(data.panchangVivaran.avakahadaFields.length >= 10, 'Must have Avakahada chakra fields');
  assert.ok(data.panchangVivaran.panchangadiFields.length >= 15, 'Must have Janmakalina panchangadi fields');
  const panKeys = data.panchangVivaran.panchangadiFields.map(f => f.key);
  assert.equal(new Set(panKeys).size, panKeys.length, 'All panchangadiFields keys must be strictly unique');

  // Verify Shadbala & Ashtakavarga
  assert.equal(data.shadbala.length, 7, 'Must have Shadbala for 7 physical planets');
  assert.equal(data.ashtakavarga.bav.length, 7, 'Must have Binnashtakavarga for 7 planets');
  assert.equal(data.ashtakavarga.totalBindus, 337, 'Sarvashtakavarga total bindus must equal 337');

  // Verify Sripati cusps (Page 9)
  assert.equal(data.sripatiCusps.length, 12, 'Must have 12 Sripati house cusps');

  assert.equal('manglik' in data, false, 'Automated Manglik verdict must not be emitted by the PDF engine');
  assert.equal('gemstones' in data, false, 'Automatic gem prescriptions must not be emitted by the PDF engine');
  assert.equal('sadeSati' in data, false, 'Unverified fixed-year Sade Sati predictions must not be emitted');
});

test('2. Kundli46SvgCharts & Mapping File: Exists and accurately represents 46 pages sequence', () => {
  const mappingPath = path.resolve('KUNDLI_46_PAGES_MAPPING.md');
  assert.ok(fs.existsSync(mappingPath), 'KUNDLI_46_PAGES_MAPPING.md must exist');
  const mappingContent = fs.readFileSync(mappingPath, 'utf8');

  // Verify mapping contains all 46 pages
  for (let p = 1; p <= 46; p++) {
    assert.ok(
      mappingContent.includes(`पृष्ठ ${p}`),
      `Mapping document must contain entry for page ${p}`
    );
  }

  // Verify components exist
  const svgChartsPath = path.resolve('src/components/Kundli46SvgCharts.tsx');
  assert.ok(fs.existsSync(svgChartsPath), 'Kundli46SvgCharts.tsx must exist');

  const docRendererPath = path.resolve('src/components/Kundli46PageDocument.tsx');
  assert.ok(fs.existsSync(docRendererPath), 'Kundli46PageDocument.tsx must exist');
});

test('3. AdminPDFStudio: Provides A4 Print, Jumper, Download, Share, and 46-Page Document Integration', () => {
  const studioPath = path.resolve('src/components/AdminPDFStudio.tsx');
  const studioSource = fs.readFileSync(studioPath, 'utf8');

  assert.ok(studioSource.includes('Kundli46PageRenderer'), 'AdminPDFStudio must render 46-page document');
  assert.ok(studioSource.includes('assembleKundli46PageData'), 'AdminPDFStudio must assemble 46-page data');
  assert.ok(studioSource.includes('handlePrint'), 'AdminPDFStudio must have print action');
  assert.ok(studioSource.includes('handleShare'), 'AdminPDFStudio must have share action');
  assert.ok(studioSource.includes('handleExportPdf'), 'AdminPDFStudio must have offline PDF download');
  assert.ok(studioSource.includes('viewAllPages'), 'AdminPDFStudio must support view all 46 pages');
  assert.ok(studioSource.includes('currentPage'), 'AdminPDFStudio must support single page jumper 1..46');
});
