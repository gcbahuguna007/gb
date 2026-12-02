"""Phase 455: static CSS/DOM layout smoke test, NOT the full React or Android app.
Run from project root: python validation/phase455/verify_grouped_results_layout.py
"""
from pathlib import Path
from playwright.sync_api import sync_playwright

css = Path('src/index.css').read_text(encoding='utf-8').split('/* Phase 455: evidence-preserving grouped search results, theme-only colors. */', 1)[1]
html = '''<!doctype html><html lang="hi"><meta charset="utf-8"><style>
*{box-sizing:border-box} body{margin:0;padding:8px;color:#20252a;background:white;font-family:Arial,sans-serif}
.dp-shell{--finder-ink:#20252a;--finder-border:#9eabba;--finder-panel:#fff;--finder-accent:#775a35;--dp-muted:#506070;--dp-canvas:#f9f6f1;--dp-soft:#f6e9d8}
.dp-finder-result{border:1px solid var(--finder-border);background:var(--dp-canvas);border-radius:10px;padding:12px;overflow-wrap:anywhere}
.dp-finder-result-title{display:flex;justify-content:space-between;flex-wrap:wrap;gap:7px}
.dp-finder-result button{min-height:44px}
''' + css + '''</style><body><main class="dp-shell" style="width:100%;max-width:780px;margin:auto"><article class="dp-finder-result dp-finder-date-group">
<div class="dp-finder-result-title"><strong>२१/११/२०२६ शनिवार</strong><span>४ अलग गणना-मिलान</span></div>
<details class="dp-finder-group-details" open><summary>४ परंपराओं का विवरण खोलें</summary>
<section class="dp-finder-variant"><div class="dp-finder-variant-heading"><strong>उत्तर भारतीय चैत्रादि विक्रम संवत् २०८३</strong><span>क्षेत्रीय सौर मास का प्रथम दिन: १४/११/२०२६</span></div>
<p>स्थानीय तिथि आरम्भ: २१/११/२०२६ ०६:०० (Asia/Kolkata)</p>
<p>स्थानीय तिथि समाप्ति: २२/११/२०२६ ०३:३२ (Asia/Kolkata)</p>
<details class="dp-finder-proof"><summary>गणना प्रोफाइल, UTC और सभी मिलान देखें</summary><p>परीक्षण के लिए केवल नमूना टेक्स्ट</p></details>
<button type="button">पूरा दैनिक पंचांग देखें</button></section></details>
<button class="dp-finder-alternative" type="button">सूर्योदय-दिवस में व्याप्त तिथि से पुनः खोजें</button>
</article></main></body></html>'''

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    try:
        for width in [320, 360, 375, 412, 768]:
            page = browser.new_page(viewport={"width": width, "height": 840})
            page.set_content(html)
            state = page.evaluate('''() => ({
               scrollWidth:document.documentElement.scrollWidth,
               viewport:innerWidth,
               summaryHeight:document.querySelector('.dp-finder-group-details > summary').getBoundingClientRect().height,
               actionHeight:document.querySelector('.dp-finder-alternative').getBoundingClientRect().height
            })''')
            assert state['scrollWidth'] <= state['viewport'], (width, state)
            assert state['summaryHeight'] >= 44, (width, state)
            assert state['actionHeight'] >= 44, (width, state)
            print('PASS:',width,'px;',state)
            page.close()
    finally:
        browser.close()
