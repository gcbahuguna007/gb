#!/usr/bin/env python3
"""Independent Poppler and MuPDF compatibility smoke checks for a PDF fixture."""
import sys, subprocess
from pathlib import Path
import fitz

path = Path(sys.argv[1])
assert path.is_file(), f'Missing PDF: {path}'
doc = fitz.open(path)
assert not doc.is_encrypted and len(doc)>0
assert all(abs(p.rect.width-595.28)<1 and abs(p.rect.height-841.89)<1 for p in doc)
mu='\n'.join(p.get_text() for p in doc)
po=subprocess.run(['pdftotext','-enc','UTF-8',str(path),'-'],capture_output=True,text=True,check=True).stdout
for token in ('ज्योतिष','ग्रह','कुंडली','हिंदी'):
 assert token in mu, f'MuPDF missing {token}'
 assert token in po, f'Poppler missing {token}'
fonts=set()
for page in doc:
 for f in page.get_fonts(): fonts.add(f[3])
assert any('Jyotish' in f for f in fonts),f'Embedded font not found: {fonts}'
print(f'PASS: {len(doc)} A4 page(s), Unicode Hindi extraction by MuPDF and Poppler, font reference {sorted(fonts)}')
