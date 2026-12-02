import json,html,pathlib
HERE=pathlib.Path(__file__).resolve().parent
lines=json.load(open(HERE/'pdf_lines.json'))
chunks=[]
for l in lines:
 if l.startswith('## '):chunks.append('<h2>'+html.escape(l[3:])+'</h2>')
 elif l.startswith('apa-'):
  chunks.append('<div class="item">'+html.escape(l)+'</div>')
 else: chunks.append('<p>'+html.escape(l)+'</p>')
css='''
@page { size: A4; margin: 17mm 16mm 17mm 16mm; }
html,body {margin:0;padding:0;background:#fff;color:#162b2d;font-family:"Noto Sans Devanagari",sans-serif;}
header {border-bottom:2px solid #14675d;margin-bottom:12pt;padding-bottom:5pt;}
h1 {font-size:18pt;line-height:1.5;color:#124a43;margin:0 0 5pt;}
.subtitle{font-size:9pt;color:#6b4838}
h2 {font-size:12pt;color:#075d52;margin:13pt 0 5pt;break-after:avoid;page-break-after:avoid}
p{font-size:9pt;line-height:1.75;margin:3pt 0;overflow-wrap:anywhere}
.item{font-size:8.15pt;line-height:1.7;border-bottom:1px solid #dbe6e2;padding:3pt 0;break-inside:avoid;page-break-inside:avoid;overflow-wrap:anywhere}
h2:nth-of-type(3){break-before:page;page-break-before:always;}
footer{font-size:8pt;color:#687976;border-top:1px solid #e5ece9;margin-top:15pt;padding-top:7pt}
'''
html_text='<html lang="hi"><head><meta charset="utf-8"><title>JGB Phase332 PDF Display Test</title><style>'+css+'</style></head><body><header><h1>JGB — ग्रह-पीड़ा स्रोत-प्रमाण</h1><div class="subtitle">दृश्य-जाँच • काल्पनिक परीक्षण-कुंडली • यह वास्तविक जातक की रिपोर्ट नहीं है</div></header>'+''.join(chunks)+'<footer>Phase332 • स्रोत-परिसर: APA 3503 + KP 83 • फलादेश प्रकाशित: 0</footer></body></html>'
(HERE/'pdf_preview.html').write_text(html_text)
