"""Phase448 offline Chromium *CSS-only* smoke: real app stylesheet, synthetic markup.
This is NOT a replacement for real React component or Android-device tests.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
CSS = (ROOT / 'src/index.css').read_text(encoding='utf-8')
HTML = '''<!doctype html><html lang="hi"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/></head><body>
<section class="vimshottari-tool">
<h1 class="vimshottari-title">विंशोत्तरी दशा</h1>
<div class="vimshottari-summary">
<div class="vimshottari-summary-card" data-selected="true" data-level="maha"><span class="vimshottari-summary-heading">चयनित महादशा</span><strong class="vimshottari-summary-name">बृहस्पति</strong><span class="vimshottari-summary-duration">16 वर्ष</span></div>
<div class="vimshottari-summary-card" data-selected="true" data-level="antar"><span class="vimshottari-summary-heading">चयनित अन्तर्दशा</span><strong class="vimshottari-summary-name">शनि</strong><span class="vimshottari-summary-duration">2 वर्ष 6 मास 12 दिन</span></div>
<div class="vimshottari-summary-card" data-selected="true" data-level="pratyantar"><span class="vimshottari-summary-heading">चयनित प्रत्यन्तर्दशा</span><strong class="vimshottari-summary-name">बृहस्पति</strong><span class="vimshottari-summary-duration">5 मास 12 दिन 42 घटिका 30 पल</span></div>
</div>
<nav class="vimshottari-path" aria-label="दशा पथ"><button class="vimshottari-path-step">बृहस्पति</button> / <button class="vimshottari-path-step">शनि</button> / <span class="vimshottari-path-current">बुध</span></nav>
<section class="vimshottari-section" data-level="maha" data-selected="true">
<div class="vimshottari-tab-grid">'''+''.join(f'''<button class="vimshottari-planet-tab" aria-selected="{'true' if i==4 else 'false'}"><span class="vimshottari-planet-name">{name}</span><span class="vimshottari-planet-duration">8 मास 22 दिन 18 घटिका 30 पल</span></button>''' for i,name in enumerate(['सूर्य','चन्द्र','मंगल','राहु','बृहस्पति','शनि','बुध','केतु','शुक्र']))+'''</div></section></section></body></html>'''

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    for width in (320,360,375,412,768):
        page=browser.new_page(viewport={'width':width,'height':820},is_mobile=width<500)
        page.set_content(HTML)
        page.add_style_tag(content=CSS)
        # Actual CSS variables are supplied by appearancePreferences on the real app.
        page.add_style_tag(content=':root{--appearance-ink:#212121;--appearance-muted:#434343;--appearance-panel:#faf6ef;--appearance-accent:#805020;--appearance-active:#eee4cf;--appearance-border:#77583b;--appearance-border-width:1px;--appearance-button-radius:10px;} html{box-sizing:border-box;}*,*::before,*::after{box-sizing:inherit;} body{margin:0;}')
        result=page.evaluate('''() => ({
          width:document.documentElement.scrollWidth, viewport:innerWidth,
          grid:getComputedStyle(document.querySelector('.vimshottari-tab-grid')).gridTemplateColumns.split(' ').length,
          breadcrumb:document.querySelector('.vimshottari-path-step').getBoundingClientRect().height,
          summary:getComputedStyle(document.querySelector('.vimshottari-summary')).gridTemplateColumns.split(' ').length
        })''')
        assert result['width'] <= result['viewport'], (width,result)
        assert result['grid'] == (3 if width < 620 else 5), (width,result)
        assert result['breadcrumb'] >= 44, (width,result)
        assert result['summary'] == (2 if width <=379 else 3), (width,result)
        print('PASS CSS-only', width, 'px',result)
        page.close()
    browser.close()
