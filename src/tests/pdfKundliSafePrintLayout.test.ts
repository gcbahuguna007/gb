import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { compactNorthIndianHouseLabels, NorthIndianSmallChart } from '../components/Kundli46SvgCharts.tsx';
import { compactPdfHouseLabels, normalizePdfPrintableText } from '../engine/personalityCanvasPdf.ts';

test('crowded SVG houses use at most two chart lines and retain complete planet details', () => {
  const grahas = [
    { text: 'सू', degree: '15°' }, { text: 'चं', degree: '10°' },
    { text: 'मं', retro: true }, { text: 'बु' }, { text: 'गु' },
    { text: 'शु' }, { text: 'श' }, { text: 'रा' }
  ];
  const layout = compactNorthIndianHouseLabels(grahas);
  assert.equal(layout.rows.length, 2);
  assert.match(layout.rows.join(' '), /\+5/);
  assert.match(layout.fullDescription, /15°/);
  assert.match(layout.fullDescription, /वक्री/);
  assert.equal(compactNorthIndianHouseLabels(grahas.slice(0, 3)).rows.length, 2);
  const markup = renderToStaticMarkup(React.createElement(NorthIndianSmallChart, {
    title: 'जन्म लग्न', ascendantSignIndex: 0,
    planetsByHouse: { 1: grahas }, width: 195, height: 195
  }));
  assert.match(markup, /max-width:100%/);
  assert.match(markup, /भाव 1, राशि 1/);
  assert.match(markup, /15°/);
  assert.equal((markup.match(/key="p-1/g) || []).length, 0, 'React keys are not rendered');
});

test('offline Canvas chart preserves all overloaded-house names without painting a tall stack', () => {
  const many = ['सू', 'चं', 'मं', 'बु', 'गु', 'शु', 'श', 'रा'];
  const compact = compactPdfHouseLabels(many);
  assert.equal(compact.rows.length, 2);
  assert.equal(compact.overflow, true);
  assert.match(compact.rows[1], /\+3/);
  assert.deepEqual(compactPdfHouseLabels(['सू']), { rows: ['सू'], overflow: false });
});

test('Hindi PDF spells unsupported angular symbols instead of empty font boxes', () => {
  assert.equal(normalizePdfPrintableText('लग्न 18°13′13″ • धनु'), 'लग्न 18 अंश 13 कला 13 विकला | धनु');
  assert.equal(normalizePdfPrintableText('दशा — गोचर'), 'दशा - गोचर');
});

test('A4 print uses physical page size, no viewport-based height or accidental preview gaps', () => {
  const studio = readFileSync('src/components/AdminPDFStudio.tsx', 'utf8');
  assert.match(studio, /size: A4 portrait/);
  assert.match(studio, /\.print-page-break \.kundli-document-page\s*\{/);
  assert.match(studio, /height: 297mm !important/);
  assert.match(studio, /width: 210mm !important/);
  assert.doesNotMatch(studio, /(?:min|max)-height:\s*100vh/);
  assert.match(studio, /pdf-studio-pages space-y-6/);
  assert.match(studio, /window\.requestAnimationFrame/);
});
