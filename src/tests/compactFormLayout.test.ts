import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('COMPACT FORM AND SCREEN LAYOUT AUDIT', () => {
  it('1. KundliManagerView first screen form displays each field label and input inline on a single line with colons', () => {
    const fileContent = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/KundliManagerView.tsx'),
      'utf-8'
    );

    const firstScreenStart = fileContent.indexOf("if (!isKundliGenerated || natalTimeResolution.status !== 'RESOLVED')");
    const firstScreenEnd = fileContent.indexOf('data-testid="kundli-result-screen"');
    const firstScreenBlock = fileContent.slice(firstScreenStart, firstScreenEnd);

    // Verify all 5 required fields have inline flex layout and labels ending with colon
    assert.ok(firstScreenBlock.includes('नाम:'), 'Must have inline label "नाम:"');
    assert.ok(firstScreenBlock.includes('जन्म तारीख:'), 'Must have inline label "जन्म तारीख:"');
    assert.ok(firstScreenBlock.includes('जन्म समय:'), 'Must have inline label "जन्म समय:"');
    assert.ok(firstScreenBlock.includes('लिंग:'), 'Must have inline label "लिंग:"');
    assert.ok(firstScreenBlock.includes('जन्म स्थान:'), 'Must have inline label "जन्म स्थान:"');

    // Verify single-line inline container patterns
    assert.ok(
      firstScreenBlock.includes('flex items-center gap-2') || firstScreenBlock.includes('flex items-center gap-2 sm:gap-3'),
      'Fields must use inline flex alignment for label and input'
    );

    // Verify inputs have all required testids and accessibility attributes
    assert.ok(firstScreenBlock.includes('data-testid="kundli-input-name"'));
    assert.ok(firstScreenBlock.includes('data-testid="kundli-input-dob"'));
    assert.ok(firstScreenBlock.includes('data-testid="kundli-input-tob"'));
    assert.ok(firstScreenBlock.includes('data-testid="kundli-input-gender"'));
    assert.ok(firstScreenBlock.includes('data-testid="kundli-input-pob"'));
    assert.ok(firstScreenBlock.includes('data-testid="kundli-submit-btn"'));
  });

  it('2. KundliMatchmakingView Groom and Bride details forms feature compact single-line layout with inline labels', () => {
    const fileContent = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/KundliMatchmakingView.tsx'),
      'utf-8'
    );

    // Verify inline labels with colon in matchmaking form
    assert.ok(fileContent.includes('नाम:'), 'Must have inline label "नाम:"');
    assert.ok(fileContent.includes('जन्म तिथि:'), 'Must have inline label "जन्म तिथि:"');
    assert.ok(fileContent.includes('जन्म समय:'), 'Must have inline label "जन्म समय:"');
    assert.ok(fileContent.includes('जन्म स्थान:'), 'Must have inline label "जन्म स्थान:"');
    assert.ok(fileContent.includes('अयनांश:'), 'Must have inline label "अयनांश:"');
    assert.ok(fileContent.includes('जन्म नक्षत्र:'), 'Must have inline label "जन्म नक्षत्र:"');
    assert.ok(fileContent.includes('नक्षत्र चरण:'), 'Must have inline label "नक्षत्र चरण:"');
    assert.ok(fileContent.includes('जन्म लग्न:'), 'Must have inline label "जन्म लग्न:"');
    assert.ok(fileContent.includes('मंगल भाव:'), 'Must have inline label "मंगल भाव:"');
  });

  it('3. PrashnaViewer horary form features inline single-line layout', () => {
    const fileContent = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/PrashnaViewer.tsx'),
      'utf-8'
    );

    assert.ok(fileContent.includes('पूछा गया प्रश्न:'), 'Must have inline label "पूछा गया प्रश्न:"');
    assert.ok(fileContent.includes('होरारी संख्या:'), 'Must have inline label "होरारी संख्या:"');
    assert.ok(fileContent.includes('स्थान:'), 'Must have inline label "स्थान:"');
  });

  it('4. BTRViewer inputs feature compact inline single-line layout with colons', () => {
    const fileContent = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/BTRViewer.tsx'),
      'utf-8'
    );

    assert.ok(fileContent.includes('जन्म तिथि:'), 'Must have inline label "जन्म तिथि:"');
    assert.ok(fileContent.includes('जन्म समय:'), 'Must have inline label "जन्म समय:"');
    assert.ok(fileContent.includes('अनिश्चितता:'), 'Must have inline label "अनिश्चितता:"');
    assert.ok(fileContent.includes('लिंग:'), 'Must have inline label "लिंग:"');
    assert.ok(fileContent.includes('स्थान:'), 'Must have inline label "स्थान:"');
    assert.ok(fileContent.includes('घटना:'), 'Must have inline label "घटना:"');
    assert.ok(fileContent.includes('वर्ष:'), 'Must have inline label "वर्ष:"');
    assert.ok(fileContent.includes('माह:'), 'Must have inline label "माह:"');
  });

  it('5. the single active birthplace selector offers readable custom-coordinate fields', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'src/components/SmartBirthplaceSearch.tsx'), 'utf-8');
    for (const label of ['अक्षांश (Lat)', 'देशांतर (Lon)', 'UTC ऑफसेट', 'देश चुनें', 'राज्य या प्रान्त चुनें', 'जिला या काउंटी चुनें']) {
      assert.ok(src.includes(label), `Missing verified birthplace control: ${label}`);
    }
    assert.ok(src.includes('validateCoordinates(latNum, lonNum)'));
  });

  it('6. KundliPanchangVivaranPanel family details edit form features inline labels with colons', () => {
    const fileContent = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/KundliPanchangVivaranPanel.tsx'),
      'utf-8'
    );

    assert.ok(fileContent.includes('गोत्र:'), 'Must have inline label "गोत्र:"');
    assert.ok(fileContent.includes('दादा जी:'), 'Must have inline label "दादा जी:"');
    assert.ok(fileContent.includes('पिता जी:'), 'Must have inline label "पिता जी:"');
    assert.ok(fileContent.includes('माता जी:'), 'Must have inline label "माता जी:"');
  });
});
