"""One-off: SDF glyph ranges for map labels in IBM Plex Sans (SIL OFL), so street names, road
numbers and place names on the map use the same typeface as the rest of CAIRN and need no font server.
Format matches MapLibre / sdf-glyph-foundry: 24 px em, 3 px border, radius 8, cutoff 0.25.
Usage: python3 tools/build-glyphs.py /tmp/fonts/node_modules/@fontsource/ibm-plex-sans/files
Writes site/data/glyphs.json: { "<stack>/<start>-<end>": base64 glyph PBF } (served as JSON; the page's
cairnglyph:// protocol hands each range to MapLibre)
"""
import io, os, sys, math
import numpy as np
import freetype
from fontTools.ttLib import TTFont
from scipy import ndimage

SRC = sys.argv[1]
OUT = 'site/data/glyphs.json'
import base64, json
BUNDLE = {}
STACKS = {'PlexMedium': '500', 'PlexSemiBold': '600'}
RANGES = [(0, 255), (256, 511), (8192, 8447)]
SIZE, BUF, RAD, CUT, OS = 24, 3, 8, 0.25, 4

def ttf(path):
    f = TTFont(path); f.flavor = None
    b = io.BytesIO(); f.save(b); return b.getvalue()

def varint(n):
    out = bytearray()
    while True:
        b = n & 0x7F; n >>= 7
        if n: out.append(b | 0x80)
        else: out.append(b); return bytes(out)
def zz(n): return (n << 1) ^ (n >> 63)
def field_v(tag, n): return varint(tag << 3) + varint(n)
def field_s(tag, n): return varint(tag << 3) + varint(zz(n))
def field_b(tag, b): return varint(tag << 3 | 2) + varint(len(b)) + b

def glyph(face, cp):
    if face.get_char_index(cp) == 0: return None
    face.load_char(cp, freetype.FT_LOAD_RENDER | freetype.FT_LOAD_TARGET_NORMAL)
    g = face.glyph; bm = g.bitmap
    adv = round(g.advance.x / 64 / OS)
    if bm.width == 0 or bm.rows == 0:
        return dict(id=cp, bitmap=b'', width=0, height=0, left=0, top=-26, advance=adv)
    a = np.array(bm.buffer, np.uint8).reshape(bm.rows, bm.pitch)[:, :bm.width]
    w, h = math.ceil(bm.width / OS), math.ceil(bm.rows / OS)
    W, H = (w + 2 * BUF) * OS, (h + 2 * BUF) * OS
    hi = np.zeros((H, W), np.uint8)
    hi[BUF * OS:BUF * OS + bm.rows, BUF * OS:BUF * OS + bm.width] = a
    inside = hi > 127
    d = (ndimage.distance_transform_edt(~inside) - ndimage.distance_transform_edt(inside)) / OS
    d = d.reshape(h + 2 * BUF, OS, w + 2 * BUF, OS).mean(axis=(1, 3))
    v = np.clip(np.round(255 - 255 * (d / RAD + CUT)), 0, 255).astype(np.uint8)
    left = round(g.bitmap_left / OS); top = round(g.bitmap_top / OS) - 26
    return dict(id=cp, bitmap=v.tobytes(), width=w, height=h, left=left, top=top, advance=adv)

def encode(stack, start, end, glyphs):
    body = field_b(1, stack.encode()) + field_b(2, f'{start}-{end}'.encode())
    for g in glyphs:
        gb = field_v(1, g['id']) + (field_b(2, g['bitmap']) if g['bitmap'] else b'') + field_v(3, g['width']) + field_v(4, g['height']) + field_s(5, g['left']) + field_s(6, g['top']) + field_v(7, g['advance'])
        body += field_b(3, gb)
    return field_b(1, body)

for stack, wt in STACKS.items():
    faces = []
    for sub in ('latin', 'latin-ext'):
        face = freetype.Face(io.BytesIO(ttf(f'{SRC}/ibm-plex-sans-{sub}-{wt}-normal.woff2')))
        face.set_pixel_sizes(0, SIZE * OS); faces.append(face)
    for s, e in RANGES:
        gl = []
        for cp in range(s, e + 1):
            for face in faces:
                g = glyph(face, cp)
                if g: gl.append(g); break
        BUNDLE[f'{stack}/{s}-{e}'] = base64.b64encode(encode(stack, s, e, gl)).decode()
        print(stack, s, e, len(gl), 'glyphs')

json.dump(BUNDLE, open(OUT, 'w'), separators=(',', ':'))
