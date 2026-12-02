import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const repo = fileURLToPath(new URL('../../', import.meta.url));

function runGate(extraSource, specialist = {}) {
  const fixture = mkdtempSync(path.join(tmpdir(), 'jgb-export-gate-'));
  try {
    for (const dir of ['scripts', 'src/components', 'src/engine']) {
      mkdirSync(path.join(fixture, dir), { recursive: true });
    }
    symlinkSync(path.join(repo, 'node_modules'), path.join(fixture, 'node_modules'), 'junction');
    const script = 'scripts/verify-phase286-exclusive-export-ui.cjs';
    writeFileSync(path.join(fixture, script), readFileSync(path.join(repo, script)));
    writeFileSync(path.join(fixture, 'src/App.tsx'), 'const allowed = allowsChartExportMenu(currentScreen);');
    writeFileSync(path.join(fixture, 'src/components/ScreenExportMenu.tsx'),
      `const allowed = screen === 'kundli'; const menu = <button data-approved-export-menu="true">PDF</button>;`);
    writeFileSync(path.join(fixture, 'src/components/KundliMatchmakingView.tsx'),
      '<ScreenExportMenu screen="matching" />;');
    writeFileSync(path.join(fixture, 'src/engine/numerologyResearch.ts'), '');
    writeFileSync(path.join(fixture, 'src/components/Example.tsx'), extraSource);
    for (const [name, contents] of Object.entries(specialist)) {
      writeFileSync(path.join(fixture, `src/components/${name}`), contents);
    }
    return spawnSync(process.execPath, [path.join(fixture, script)], { encoding: 'utf8', timeout: 15000 });
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
}

test('compiler API compatibility: approved exports pass with installed dependencies', () => {
  const result = runGate('<button>JSON backup</button>;');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /PASS: 4 TSX files/);
});

test('compiler API compatibility does not bypass forbidden PDF/AI controls', () => {
  const result = runGate('<><button>PDF</button><a title="AI copy">Export</a></>;');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /unauthorized button/);
  assert.match(result.stderr, /unauthorized a/);
  assert.doesNotMatch(result.stderr, /TypeError/);
});

test('compiler API compatibility still rejects malformed JSX', () => {
  const result = runGate('<button>broken');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /JSX parse error/);
});


test('verified specialist reports must be inside their exact approved option menus', () => {
  const source = `<details data-approved-export-menu="true" data-testid="phase306-sutra-export-menu">
    <summary>रिपोर्ट विकल्प</summary>
    <button data-testid="phase306-sutra-evidence-pdf">स्रोत-साक्ष्य PDF</button>
  </details>`;
  const passed = runGate('<button>JSON backup</button>;', { 'SutraOneClick3503Panel.tsx': source });
  assert.equal(passed.status, 0, passed.stderr);
  assert.match(passed.stdout, /PASS: 5 TSX files/);

  const unwrapped = runGate('<div/>', {
    'SutraOneClick3503Panel.tsx': '<button data-testid="phase306-sutra-evidence-pdf">PDF</button>',
  });
  assert.equal(unwrapped.status, 1);
  assert.match(unwrapped.stderr, /unauthorized button/);

  const genericMenu = runGate('<div/>', {
    'SutraOneClick3503Panel.tsx': source.replace('phase306-sutra-export-menu', 'arbitrary-menu'),
  });
  assert.equal(genericMenu.status, 1);
  assert.match(genericMenu.stderr, /unauthorized button/);
});

test('a second PDF or AI control cannot piggyback on a specialist menu', () => {
  const source = `<details data-approved-export-menu="true" data-testid="vastu-survey-report-menu">
    <summary>रिपोर्ट विकल्प</summary>
    <button data-testid="vastu-survey-report-print">रिपोर्ट PDF / प्रिंट</button>
    <button>AI कॉपी</button>
  </details>`;
  const forbidden = runGate('<div/>', { 'VastuHouseSurveyView.tsx': source });
  assert.equal(forbidden.status, 1);
  assert.match(forbidden.stderr, /unauthorized button/);
  const duplicates = runGate('<div/>', {
    'VastuHouseSurveyView.tsx': source.replace('    <button>AI कॉपी</button>',
      '    <button data-testid="vastu-survey-report-print">दूसरी PDF</button>'),
  });
  assert.equal(duplicates.status, 1);
  assert.match(duplicates.stderr, /unauthorized button/);
});

test('real source retains specialist PDF and print actions in named menus', () => {
  const sutra = readFileSync(path.join(repo, 'src/components/SutraOneClick3503Panel.tsx'), 'utf8');
  const vastu = readFileSync(path.join(repo, 'src/components/VastuHouseSurveyView.tsx'), 'utf8');
  assert.match(sutra, /data-testid="phase306-sutra-export-menu"/);
  assert.match(sutra, /data-testid="phase306-sutra-evidence-pdf"/);
  assert.match(vastu, /data-testid="vastu-survey-report-menu"/);
  assert.match(vastu, /data-testid="vastu-survey-report-print"/);
  const result = spawnSync(process.execPath,
    [path.join(repo, 'scripts/verify-phase286-exclusive-export-ui.cjs')],
    { encoding: 'utf8', timeout: 60000 });
  assert.equal(result.status, 0, result.stderr);
});
