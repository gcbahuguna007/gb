"""Visual QA fixture. PDF content comes from the app's matching PDF report model.

Uses Pillow RAQM for Indic glyph shaping; the Android/Web app uses its own
offline Canvas PDF implementation. This fixture does NOT prove device output.
"""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, features
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'output' / 'pdf'
FONT = ROOT / 'public' / 'fonts' / 'NotoSansDevanagari-Regular.ttf'
LATIN_FONT = Path('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')
FONT_CODEPOINTS = set(TTFont(FONT).getBestCmap())
DATA = json.loads((OUTPUT / 'matching-sample-model.json').read_text('utf-8'))
assert features.check('raqm'), 'Indic font shaping support (RAQM) is required'

WIDTH, HEIGHT = 1240, 1754
LEFT, RIGHT = 80, WIDTH - 80
HEADER_H, FOOTER_Y = 138, HEIGHT - 105
INK = '#173a38'
TEAL = '#0f766e'
GOLD = '#b58a38'
MUTED = '#51706a'
FONTS = {
    'title': ImageFont.truetype(str(FONT), 43, layout_engine=ImageFont.Layout.RAQM),
    'section': ImageFont.truetype(str(FONT), 29, layout_engine=ImageFont.Layout.RAQM),
    'body': ImageFont.truetype(str(FONT), 23, layout_engine=ImageFont.Layout.RAQM),
    'small': ImageFont.truetype(str(FONT), 19, layout_engine=ImageFont.Layout.RAQM),
}
LATIN_FONTS = {
    kind: ImageFont.truetype(str(LATIN_FONT), f.size, layout_engine=ImageFont.Layout.RAQM)
    for kind, f in FONTS.items()
}
pages = []
current = None
draw = None
y = 0


def new_page():
    global current, draw, y
    if current is not None:
        pages.append(current)
    current = Image.new('RGB', (WIDTH, HEIGHT), '#ffffff')
    draw = ImageDraw.Draw(current)
    draw.rectangle((0, 0, WIDTH, HEADER_H), fill=TEAL)
    draw.text((LEFT, 36), 'ज्योतिषाचार्य गणेश बहुगुणा', font=FONTS['title'], fill='white', language='hi')
    draw.text((LEFT, 92), 'अष्टकूट मिलान  |  शास्त्रीय संदर्भ एवं परिहार', font=FONTS['small'], fill='#ddf4ed', language='hi')
    y = 178


def chunks(text):
    spans = []
    for char in text:
        use_deva = ord(char) in FONT_CODEPOINTS
        if spans and spans[-1][0] == use_deva:
            spans[-1] = (use_deva, spans[-1][1] + char)
        else:
            spans.append((use_deva, char))
    return spans


def measure(text, kind):
    return sum(draw.textlength(segment, font=FONTS[kind] if deva else LATIN_FONTS[kind], language='hi', direction='ltr') for deva, segment in chunks(text))


def draw_mixed(text, x, ypos, kind, color):
    for deva, segment in chunks(text):
        font = FONTS[kind] if deva else LATIN_FONTS[kind]
        draw.text((x, ypos), segment, font=font, fill=color, language='hi', direction='ltr')
        x += draw.textlength(segment, font=font, language='hi', direction='ltr')


def wrap(line, kind):
    words = line.split()
    rows, cur = [], ''
    for word in words:
        next_line = (cur + ' ' + word).strip()
        if measure(next_line, kind) > RIGHT - LEFT and cur:
            rows.append(cur)
            cur = word
        else:
            cur = next_line
        if measure(cur, kind) > RIGHT - LEFT:
            # Word-boundary fallback for long Latin URLs, never split Hindi words.
            if cur.startswith('http') or 'https://' in cur:
                while measure(cur, kind) > RIGHT - LEFT:
                    cut = max(20, int(len(cur) * (RIGHT - LEFT) / measure(cur, kind)) - 2)
                    rows.append(cur[:cut]); cur = cur[cut:]
    if cur:
        rows.append(cur)
    return rows or ['']


def add_line(line, kind='body'):
    global y
    if not line:
        y += 16
        return
    font_kind = 'section' if kind == 'section' else 'body'
    height = 48 if kind == 'section' else 37
    rows = wrap(line, font_kind)
    needed = len(rows) * height + (20 if kind == 'section' else 2)
    if y + needed > FOOTER_Y:
        new_page()
    if kind == 'section':
        draw.rounded_rectangle((LEFT - 12, y - 8, RIGHT + 12, y + len(rows) * height + 7), 10, fill='#eaf5f1')
        draw.rectangle((LEFT - 12, y - 8, LEFT - 5, y + len(rows) * height + 7), fill=GOLD)
        y += 9
    for row in rows:
        color = TEAL if kind == 'section' else ('#9d4e17' if row.startswith('नमूना:') else INK)
        draw_mixed(row, LEFT, y, font_kind, color)
        y += height
    if kind == 'section':
        y += 25


new_page()
add_line(DATA['title'], 'section')
for raw in DATA['lines']:
    if raw.startswith('## '):
        add_line(raw[3:], 'section')
    else:
        add_line(raw)
pages.append(current)

for index, img in enumerate(pages, start=1):
    d = ImageDraw.Draw(img)
    d.line((LEFT, HEIGHT - 92, RIGHT, HEIGHT - 92), fill='#c6dcd5', width=2)
    d.text((LEFT, HEIGHT - 72), 'नमूना / जाँच-प्रतिवेदन · विवाह-निर्णय का एकमात्र आधार नहीं', font=FONTS['small'], fill=MUTED, language='hi')
    d.text((RIGHT - 120, HEIGHT - 72), f'पृष्ठ {index}/{len(pages)}', font=FONTS['small'], fill=MUTED, language='hi')

target = OUTPUT / 'Kundli_Milan_Edition_Verification_SAMPLE_2026-11-07.pdf'
pages[0].save(target, 'PDF', save_all=True, append_images=pages[1:], resolution=150.0, quality=92)
print(f'{target} | {len(pages)} pages | {target.stat().st_size} bytes')
