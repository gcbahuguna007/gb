#!/usr/bin/env python3
"""Optional deep offline Noto font QA using fontTools and brotli.
Checks true variable axis, required Devanagari/Latin glyphs, and shaping tables.
Unlike the fast Node preflight this parses the *full* WOFF2 font.
"""
from pathlib import Path
from fontTools.ttLib import TTFont

ROOT=Path(__file__).resolve().parent.parent
specs=[
    ('public/fonts/NotoSansDevanagari-Regular.ttf', [0x915,0x93f,0x924],False),
    ('public/assets/fonts/NotoSansDevanagari-Variable.woff2',[0x915,0x93f,0x924],True),
    ('public/assets/fonts/NotoSansDevanagari-Latin-Variable.woff2',[0x41,0x61,0x30],True)
]

def main():
    for rel, required, variable in specs:
        file=ROOT/rel
        font=TTFont(str(file))
        cmap=font.getBestCmap()
        if not all(ch in cmap for ch in required):
            raise AssertionError(f"{rel}: missing glyphs")
        if variable:
            axes=[a for a in font['fvar'].axes if a.axisTag=='wght'] if 'fvar' in font else []
            if len(axes)!=1 or axes[0].minValue>100 or axes[0].maxValue<900:
                raise AssertionError(f"{rel}: missing genuine 100..900 wght variation")
        if 'GSUB' not in font or 'GPOS' not in font:
            raise AssertionError(f"{rel}: shaping/mark-positioning tables missing")
        print(f"PASS: {rel} - verified cmap, shaping, variable={variable}")
    print("Noto deep QA: 3/3")
if __name__=='__main__':
    main()
