#!/usr/bin/env python3
"""Independent native HarfBuzz regression checks for bundled Devanagari font.
Verification-only: does not imply browser runtime uses HarfBuzz directly.
"""
import ctypes as C
from pathlib import Path
hb=C.CDLL('libharfbuzz.so.0')
hb.hb_blob_create_from_file_or_fail.argtypes=[C.c_char_p]; hb.hb_blob_create_from_file_or_fail.restype=C.c_void_p
hb.hb_face_create.argtypes=[C.c_void_p,C.c_uint];hb.hb_face_create.restype=C.c_void_p
hb.hb_font_create.argtypes=[C.c_void_p];hb.hb_font_create.restype=C.c_void_p
hb.hb_ot_font_set_funcs.argtypes=[C.c_void_p]
hb.hb_buffer_create.restype=C.c_void_p
hb.hb_buffer_add_utf8.argtypes=[C.c_void_p,C.c_char_p,C.c_int,C.c_uint,C.c_int]
hb.hb_buffer_guess_segment_properties.argtypes=[C.c_void_p]
hb.hb_shape.argtypes=[C.c_void_p,C.c_void_p,C.c_void_p,C.c_uint]
hb.hb_buffer_get_length.argtypes=[C.c_void_p];hb.hb_buffer_get_length.restype=C.c_uint
hb.hb_buffer_get_glyph_infos.argtypes=[C.c_void_p,C.c_void_p];hb.hb_buffer_get_glyph_infos.restype=C.c_void_p
hb.hb_buffer_destroy.argtypes=[C.c_void_p]
hb.hb_font_destroy.argtypes=[C.c_void_p]
hb.hb_face_destroy.argtypes=[C.c_void_p]
hb.hb_blob_destroy.argtypes=[C.c_void_p]
class Info(C.Structure):_fields_=[('codepoint',C.c_uint),('mask',C.c_uint),('cluster',C.c_uint),('var1',C.c_uint),('var2',C.c_uint)]
fontpath=Path(__file__).resolve().parents[1]/'public/fonts/NotoSansDevanagari-Regular.ttf'
assert fontpath.exists(),fontpath
blob=hb.hb_blob_create_from_file_or_fail(str(fontpath).encode());assert blob
face=hb.hb_face_create(blob,0);font=hb.hb_font_create(face);hb.hb_ot_font_set_funcs(font)
samples=['कर्म','प्रार्थना','क्षेत्र','हिन्दी','ज्योतिषाचार्य','श्री गणेश','संयुक्ताक्षर','कुंडली मिलान']
for sample in samples:
 buf=hb.hb_buffer_create();b=sample.encode('utf-8');hb.hb_buffer_add_utf8(buf,b,len(b),0,len(b));hb.hb_buffer_guess_segment_properties(buf);hb.hb_shape(font,buf,None,0)
 n=hb.hb_buffer_get_length(buf);assert n>0
 infos=C.cast(hb.hb_buffer_get_glyph_infos(buf,None),C.POINTER(Info))
 gids=[infos[i].codepoint for i in range(n)];assert all(gid>0 for gid in gids),(sample,gids)
 print(f'PASS {sample}: {len(sample)} codepoints -> {n} shaped glyphs')
 hb.hb_buffer_destroy(buf)
hb.hb_font_destroy(font);hb.hb_face_destroy(face);hb.hb_blob_destroy(blob)
print('PASS native HarfBuzz shaping regression: 8 samples')
