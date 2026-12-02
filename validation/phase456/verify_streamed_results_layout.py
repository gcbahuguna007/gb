"""Phase456: offline Chromium static CSS smoke, not a React/Android E2E test.
Run from project root: python validation/phase456/verify_streamed_results_layout.py
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
css = Path('src/index.css').read_text(encoding='utf-8')
# Only the finder styles are needed; avoid unrelated global selectors in this smoke.
css = css.split('/* Phase 455: evidence-preserving grouped search results, theme-only colors. */', 1)[1]
html = '''<!doctype html><html lang="hi"><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;padding:8px;color:#20252a;background:white;font-family:Arial,sans-serif}
.dp-shell{--finder-ink:#20252a;--finder-border:#9eabba;--finder-panel:#fff;--finder-accent:#775a35;--dp-muted:#506070;--dp-canvas:#f9f6f1;--dp-soft:#f6e9d8}
.dp-finder-result{border:1px solid var(--finder-border);background:var(--dp-canvas);border-radius:10px;padding:12px;overflow-wrap:anywhere}
.dp-finder-result-title{display:flex;justify-content:space-between;flex-wrap:wrap;gap:7px}
.dp-finder-results{margin-top:15px}.dp-finder-status{padding:10px;border:1px solid var(--finder-border);border-radius:10px}
''' + css + '''</style><body><main class="dp-shell" style="width:100%;max-width:780px;margin:auto">
<section class="dp-finder-results"><p class="dp-finder-status">ऑफलाइन गणना: १२ / ७३० दिन जाँचे जा रहे हैं</p>
<h3>अब तक मिली अंग्रेज़ी तारीखें (खोज जारी / आंशिक): २ · ८ मिलान</h3>
<article class="dp-finder-result dp-finder-date-group"><div class="dp-finder-result-title">
<strong>२१/११/२०२६ शनिवार</strong><span>४ अलग गणना-मिलान</span></div>
<details class="dp-finder-group-details" open><summary>४ परंपराओं का विवरण खोलें</summary>
<section class="dp-finder-variant"><div class="dp-finder-variant-heading"><strong>उत्तर भारतीय चैत्रादि विक्रम संवत् २०८३</strong>
<span>क्षेत्रीय सौर मास का प्रथम दिन: १४/११/२०२६</span></div>
<p>स्थानीय तिथि आरम्भ: २१/११/२०२६ ०६:०० (Asia/Kolkata)</p>
<details class="dp-finder-proof"><summary>गणना प्रोफाइल, UTC और सभी मिलान देखें</summary><p>नमूना टेक्स्ट केवल लेआउट परीक्षण हेतु</p></details></section></details>
</article><button class="dp-finder-show-more" type="button">और २० तारीखें दिखाएँ</button></section></main></body></html>'''
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    try:
        for width in [320, 360, 375, 412, 768]:
            page = browser.new_page(viewport={'width': width, 'height': 840})
            # The smoke runs fully offline and uses local inline HTML/CSS only.
            page.route('**/*', lambda route: route.abort())
            page.set_content(html)
            result = page.evaluate('''() => ({
                viewport: innerWidth, scrollWidth:document.documentElement.scrollWidth,
                moreHeight:document.querySelector('.dp-finder-show-more').getBoundingClientRect().height,
                summaryHeight:document.querySelector('.dp-finder-group-details > summary').getBoundingClientRect().height
            })''')
            assert result['scrollWidth'] <= result['viewport'], (width, result)
            assert result['moreHeight'] >= 44, (width, result)
            assert result['summaryHeight'] >= 44, (width, result)
            print('PASS', width, result)
            page.close()
    finally:
        browser.close()
