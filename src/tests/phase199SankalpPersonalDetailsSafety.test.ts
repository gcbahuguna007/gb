import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { resolveSankalpIdentity, SankalpViewer } from '../components/SankalpViewer.tsx';

test('Phase199: unknown personal identity never becomes a fabricated Kashyap gotra', () => {
  assert.deepEqual(resolveSankalpIdentity('', ''), { name:'अमुक', gotra:'अमुक' });
  assert.deepEqual(resolveSankalpIdentity('  ', '  '), { name:'अमुक', gotra:'अमुक' });
  assert.notEqual(resolveSankalpIdentity('', '').gotra, 'कश्यप');
});

test('Phase199: real user-entered name and gotra retain meaningful multiword spelling', () => {
  assert.deepEqual(resolveSankalpIdentity('  गणेश   बहुगुणा ', ' भारद्वाज  '),
    { name:'गणेश बहुगुणा', gotra:'भारद्वाज' });
  assert.equal(resolveSankalpIdentity('क'.repeat(120), 'ग'.repeat(120)).name.length,80);
  assert.equal(resolveSankalpIdentity('क'.repeat(120), 'ग'.repeat(120)).gotra.length,80);
});

test('Phase199: Sankalp screen has dedicated inputs and neutral placeholder instead of default gotra', () => {
  const html=renderToStaticMarkup(React.createElement(SankalpViewer));
  assert.match(html,/data-testid="sankalp-person-name"/);
  assert.match(html,/data-testid="sankalp-person-gotra"/);
  assert.match(html,/किसी गोत्र का अनुमान नहीं लगाया जाएगा/);
  assert.match(html,/data-testid="sankalp-live-now"/);
  assert.doesNotMatch(html,/value="कश्यप"/);
});

test('Phase199: manually edited mantra persists but personal identity is not saved to shared local storage', () => {
  const source=readFileSync(new URL('../components/SankalpViewer.tsx',import.meta.url),'utf8');
  assert.match(source,/const \[personName, setPersonName\] = useState<string>\(''\)/);
  assert.match(source,/const \[personGotra, setPersonGotra\] = useState<string>\(''\)/);
  assert.doesNotMatch(source,/personName\?: string;|personGotra\?: string;/);
  assert.match(source,/स्थायी रूप से सेव नहीं होंगे/);
  assert.match(source,/if \(loadedEditKey === currentEditKey && !isUserEdited\) \{/);
  assert.match(source,/data-testid="sankalp-manual-edit-notice"/);
  assert.match(source,/gotra: sankalpIdentity\.gotra/);
  assert.doesNotMatch(source,/gotra: 'कश्यप'/);
});

test('Phase199: missing manual time is never silently treated as 06:00', () => {
  const source=readFileSync(new URL('../components/SankalpViewer.tsx',import.meta.url),'utf8');
  assert.match(source,/if \(!selectedTime\.trim\(\)\)/);
  assert.match(source,/कृपया संकल्प का वास्तविक स्थानीय समय चुनें/);
  assert.match(source,/localTimeToUtc\(selectedDate, selectedTime, selectedCity\)/);
  assert.doesNotMatch(source,/selectedTime \|\| '06:00'/);
});

test('Phase199: Android app identity stays fixed and version does not regress below 1.19.0', () => {
  const gradle=readFileSync(new URL('../../android/app/build.gradle',import.meta.url),'utf8');
  assert.match(gradle,/versionCode (?:2[0-9]|[3-9][0-9])/);
  assert.match(gradle,/versionName "1\.(?:19|2[0-9]|[3-9][0-9])\.0"/);
  assert.match(gradle,/applicationId "in\.jyotishacharyaganeshbahuguna\.app"/);
});
