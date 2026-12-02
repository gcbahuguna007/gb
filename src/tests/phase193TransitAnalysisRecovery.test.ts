import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TransitAnalysisUnavailableNotice } from '../components/TransitAnalysisUnavailableNotice.tsx';

const buildNotice = (hasValidTransit: boolean) => renderToStaticMarkup(React.createElement(TransitAnalysisUnavailableNotice, {
  analysisName: 'के.पी. ज्योतिष',
  testId: 'kp-transit-unavailable',
  timezoneId: 'America/New_York',
  date: '2026-03-08',
  time: '02:30',
  onDateChange: () => {},
  onTimeChange: () => {},
  onOpenGochar: () => {},
  hasValidTransit
}));

test('Phase193: missing transit-dependent KP analysis visibly explains invalid local time', () => {
  const html = buildNotice(false);
  assert.match(html, /role="alert"/);
  assert.match(html, /के\.पी\. ज्योतिष की जानकारी अभी उपलब्ध नहीं है/);
  assert.match(html, /America\/New_York/);
  assert.match(html, /अनुमानित फल या ग्रह-स्थिति नहीं दिखाई जाएगी/);
  assert.equal((html.match(/min-h-11/g) || []).length, 3);
  assert.match(html, /type="date"/);
  assert.match(html, /type="time"/);
  assert.match(html, /गोचर विवरण खोलें/);
});

test('Phase193: unavailable valid-time result never invents a prediction or asks to repair valid inputs', () => {
  const html = buildNotice(true);
  assert.match(html, /पुराने या अनुमानित परिणाम को नहीं दिखाया जा रहा/);
  assert.doesNotMatch(html, /type="date"|type="time"/);
  assert.match(html, /गोचर विवरण खोलें/);
});

test('Phase193: both KP and BNN show recovery instead of an empty screen', () => {
  const manager = readFileSync('src/components/KundliManagerView.tsx', 'utf8');
  for (const [tab, id, result] of [
    ['KP', 'kp-transit-unavailable', 'kp'],
    ['BhriguNandiNadi', 'bnn-transit-unavailable', 'bnnData']
  ]) {
    assert.ok(manager.includes(`activeTab === '${tab}' && !${result} && (`));
    assert.ok(manager.includes(`testId="${id}"`));
    assert.ok(manager.includes(`activeTab === '${tab}' && ${result} && (`));
  }
  assert.equal((manager.match(/onDateChange=\{setGocharDate\}/g) || []).length, 2);
  assert.equal((manager.match(/onTimeChange=\{setGocharTime\}/g) || []).length, 2);
  assert.equal((manager.match(/onOpenGochar=\{\(\) => setActiveTab\('Gochar'\)\}/g) || []).length, 2);
  assert.match(manager, /if \(!gocharChartData\) return null;/);
});

test('Phase193: Android identity stays fixed while upgrade version increases', () => {
  const gradle = readFileSync('android/app/build.gradle', 'utf8');
  assert.ok(Number(gradle.match(/\bversionCode\s+(\d+)/)?.[1]) >= 14);
  assert.match(gradle, /versionName "\d+\.\d+\.\d+"/);
  assert.match(gradle, /applicationId "in\.jyotishacharyaganeshbahuguna\.app"/);
});
