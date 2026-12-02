#!/usr/bin/env python3
"""Chromium-only synthetic A4 3x3 varga-card print rehearsal.
This is NOT a production-app PDF or a verified Kundli rendering.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import fitz
ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'validation'/'phase461'
OUT.mkdir(parents=True,exist_ok=True)
labels='अरुण–मेष · वरुण–वृषभ · यम–मिथुन · गुलिक–कर्क · मांदी–सिंह'
chart='''<svg viewBox="0 0 200 200"><rect x="1" y="1" width="198" height="198" stroke="#b45309" fill="white"/><path d="M0 0 L200 200 M200 0 L0 200 M100 0 L200 100 L100 200 L0 100 Z" fill="none" stroke="#b45309"/><text x="100" y="54" text-anchor="middle" font-size="8">सू चं</text><text x="100" y="63" text-anchor="middle" font-size="8">मं +12</text></svg>'''
cards=''.join(f'<article><b>वर्ग D{i+1}</b>{chart}<p>अतिरिक्त (वर्ग राशि): {labels}</p></article>' for i in range(9))
html=f'''<!doctype html><html lang="hi"><meta charset="utf-8"><style>
@page {{ size:A4; margin:0 }} *{{box-sizing:border-box}}
body{{margin:0;font-family:'Noto Sans Devanagari',sans-serif}}
.sheet{{width:210mm;height:297mm;padding:20px;overflow:hidden}}
h2{{font-size:13px;text-align:center}}
.grid{{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}}
article{{min-width:0;display:flex;flex-direction:column;align-items:center;text-align:center}}
article b{{font-size:11px}} article svg{{display:block;width:195px;max-width:100%}}
article p{{font-size:8px;line-height:1.25;max-width:100%;overflow-wrap:anywhere}}
</style><section class="sheet"><h2>वर्ग-लीजेंड अभ्यास, वास्तविक एप्लीकेशन PDF नहीं</h2><div class="grid">{cards}</div></section></html>'''
with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  page=browser.new_page(viewport={'width':800,'height':1150})
  page.set_content(html)
  bounds=page.evaluate('''() => ({bottom:document.querySelector('.sheet').getBoundingClientRect().bottom, cards:[...document.querySelectorAll('article')].map(e=>e.getBoundingClientRect().bottom)})''')
  assert len(bounds['cards'])==9 and max(bounds['cards'])<=bounds['bottom'],bounds
  page.screenshot(path=str(OUT/'FIXTURE_ONLY_varga_grid.png'),full_page=True)
  pdf=OUT/'FIXTURE_ONLY_varga_grid.pdf'
  page.pdf(path=str(pdf),print_background=True,prefer_css_page_size=True)
  with fitz.open(pdf) as doc:
    assert doc.page_count==1,doc.page_count
    assert doc[0].get_text().count('अतिरिक्त')==9
  browser.close()
print('PASS: 9 synthetic varga legend cards on one A4 page; NOT a production-app PDF validation')
