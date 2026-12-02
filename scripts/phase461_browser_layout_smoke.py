#!/usr/bin/env python3
"""Chromium fixture-only rehearsal for A4 SVG and print page breaks.
Not the React app, not an APK or an accurate kundli calculation.
Requires local Playwright, Chromium and PyMuPDF; imports no app dependency.
"""
import json
import re
from pathlib import Path
from playwright.sync_api import sync_playwright
import fitz

ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'validation'/'phase461'
OUT.mkdir(parents=True,exist_ok=True)
SOURCE=(ROOT/'src/components/Kundli46SvgCharts.tsx').read_text()
assert 'NORTH_HOUSE_CENTERS' in SOURCE and 'compactNorthIndianHouseLabels' in SOURCE
coords={}
for match in re.finditer(r'(\d+): \{ x: (\d+), y: (\d+), rashiPos: \{ x: (\d+), y: (\d+) \} \}',SOURCE):
    house,x,y,rx,ry=map(int,match.groups())
    coords[house]=(x,y,rx,ry)
assert len(coords)==12

BASIC=['ल','सू','चं','मं','बु','गु','शु','श','रा','के']
EXTRA=['अरु','वरु','यम','गुलि','मां']
STATES={'off_off':[],'on_off':EXTRA[:3], 'off_on':EXTRA[3:], 'on_on':EXTRA}

def labels(items):
    # Matches the bounded 2-row policy used by chartLabelPresentation.mjs.
    drawn=items[:3]+[f'+{len(items)-3}'] if len(items)>4 else items
    return drawn if len(drawn)<=2 else [' '.join(drawn[:2]),' '.join(drawn[2:4])]

def svg_for(extras):
    # Worst-case: all actual nine-graha + approved extras in one house.
    # This is a synthetic worst-case geometry check, not a real birth chart.
    texts=[]
    for h,(x,y,rx,ry) in coords.items():
        rashi=h
        texts.append(f'<text x="{rx}" y="{ry}" font-size="9" fill="#b45309" text-anchor="middle">{rashi}</text>')
        if h==1:
            rows=labels(BASIC+extras)
            for index,row in enumerate(rows):
                yline=y+(index-(len(rows)-1)/2)*9
                texts.append(f'<text data-chart-row="{index}" x="{x}" y="{yline}" dominant-baseline="middle" font-size="7.5" font-weight="800" text-anchor="middle" fill="#163b39">{row}</text>')
    frame='<rect x="1" y="1" width="198" height="198" fill="#fff" stroke="#bc6b35"/>'
    lines=''.join(f'<line x1="{a}" y1="{b}" x2="{c}" y2="{d}" stroke="#bc6b35"/>' for a,b,c,d in [(0,0,200,200),(200,0,0,200),(100,0,200,100),(200,100,100,200),(100,200,0,100),(0,100,100,0)])
    return f'<svg viewBox="0 0 200 200" aria-label="नमूना घनी ग्रह स्थिति" role="img">{frame}{lines}{"".join(texts)}</svg>'

def html(extras,count=1):
    chart=svg_for(extras)
    pages=''.join(f'<section class="sheet"><h2>अभ्यास पृष्ठ {i+1}/{count} — वास्तविक ऐप रिपोर्ट नहीं</h2><div class="chart">{chart}</div><p>परीक्षण ग्रह: {", ".join(extras) if extras else "कोई अतिरिक्त नहीं"}</p></section>' for i in range(count))
    return f'''<!doctype html><html lang="hi"><meta charset="utf-8"><style>
    @page {{size:A4;margin:0}}
    * {{box-sizing:border-box}}
    body {{ margin:0;font-family:'Noto Sans Devanagari','sans-serif';color:#163b39}}
    .sheet {{width:min(100%,210mm);height:297mm;overflow:hidden;break-after:page;padding:12mm;display:flex;flex-direction:column;align-items:center;gap:6mm}}
    .sheet:last-child {{break-after:auto}}
    .chart {{width:min(100%,220px);max-width:100%;}}
    svg {{width:100%;display:block;aspect-ratio:1}}
    p {{overflow-wrap:anywhere;max-width:100%;font-size:12px}}
    h2 {{font-size:14px;max-width:100%;text-align:center}}
    @media print {{ .sheet {{width:210mm;}} }}
    </style>{pages}</html>'''

matrix=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':360,'height':830},device_scale_factor=1)
    for state,extras in STATES.items():
        page.set_content(html(extras))
        page.screenshot(path=str(OUT/f'layout_fixture_{state}.png'),full_page=False)
        for width in (320,360,375,412,768):
            page.set_viewport_size({'width':width,'height':830})
            metrics=page.evaluate('''() => ({
              scroll:document.documentElement.scrollWidth,
              vw:document.documentElement.clientWidth,
              rows:[...document.querySelectorAll('[data-chart-row]')].map(e=>({text:e.textContent,b:e.getBBox().width,box:{x:e.getBBox().x,y:e.getBBox().y,w:e.getBBox().width,h:e.getBBox().height}})),
              svg:document.querySelector('svg').getBoundingClientRect().width
            })''')
            assert metrics['scroll']<=metrics['vw']+1,(state,width,metrics)
            assert len(metrics['rows'])<=2
            assert all(r['b']<70 for r in metrics['rows']),(state,width,metrics)
            matrix.append({'state':state,'viewport':width,'visibleExtraIds':len(extras),'rows': [x['text'] for x in metrics['rows']], 'overflowPx':max(0,metrics['scroll']-metrics['vw']),'largestSvgTextPx':max((x['b'] for x in metrics['rows']),default=0)})
    for count in (18,46):
        page.set_content(html(STATES['on_on'],count))
        output=OUT/f'FIXTURE_ONLY_{count}_page_print_smoke.pdf'
        page.pdf(path=str(output),prefer_css_page_size=True,print_background=True)
        with fitz.open(output) as doc:
            assert doc.page_count==count,(count,doc.page_count)
            assert all(len(p.get_text().strip())>4 for p in doc)
    browser.close()
(OUT/'browser_layout_matrix.json').write_text(json.dumps({'limitations':'Synthetic layout fixtures; NOT a built Android app, customer kundli, or production PDF; browser uses installed system fonts.', 'results':matrix,'fixturePrintPageCounts':[18,46]},ensure_ascii=False,indent=2)+'\n')
print(f'PASS: {len(matrix)} synthetic viewport/state checks; A4 fixture page counts 18 and 46. NOT a production-app certification.')
