"""Overview hero relief: a high-resolution shaded relief of the northern Highlands in two themes.

Same extent as before (zoom-8 world pixels x0..x0+w/s, y0..y0+h/s from tile 122/75), now drawn at
3 output pixels per zoom-8 pixel from zoom-10 elevation where we have it (the operating region) and
zoom-8 elsewhere, lit from three directions, with the OpenStreetMap coastline and lochs.
Writes site/img/relief.webp; the light theme shows it through a CSS filter, the look HTS has already seen.
Usage: python3 tools/build-hero.py
"""
import json, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

DEM = 'tools/data/dem'                     # raw Terrarium tiles from fetch-dem.mjs
B = 'tools/data/build'
TX, TY, X0, Y0, W8, H8 = 122, 75, 216, 278, 983, 749   # zoom-8 window (W8 x H8 px)
S = 3                                       # output pixels per zoom-8 pixel
Z = 10; K = 4                               # work at zoom 10 (4 px per zoom-8 px)
gx0, gy0 = (TX * 256 + X0) * K, (TY * 256 + Y0) * K
GW, GH = W8 * K, H8 * K

def tile(z, x, y):
    p = f'{DEM}/{z}/{x}/{y}.png'
    if not os.path.exists(p): return None
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float32)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

def mosaic(z, f):
    """heights on the zoom-10 work grid from zoom-z tiles (f = 4 ** (10 - z) px per tile px)"""
    sc = 2 ** (Z - z)
    x0, y0 = gx0 // sc, gy0 // sc
    x1, y1 = (gx0 + GW) // sc + 1, (gy0 + GH) // sc + 1
    A = np.full((y1 - y0, x1 - x0), np.nan, np.float32)
    for tx in range(x0 // 256, x1 // 256 + 1):
        for ty in range(y0 // 256, y1 // 256 + 1):
            t = tile(z, tx, ty)
            if t is None: continue
            ax, ay = tx * 256 - x0, ty * 256 - y0
            sx0, sy0 = max(0, -ax), max(0, -ay)
            dx0, dy0 = max(0, ax), max(0, ay)
            wv = min(256 - sx0, A.shape[1] - dx0); hv = min(256 - sy0, A.shape[0] - dy0)
            if wv > 0 and hv > 0: A[dy0:dy0 + hv, dx0:dx0 + wv] = t[sy0:sy0 + hv, sx0:sx0 + wv]
    if sc > 1:
        A = ndimage.zoom(np.nan_to_num(A, nan=-9999), sc, order=1)
        A[A < -9000] = np.nan
    ox, oy = gx0 - x0 * sc, gy0 - y0 * sc
    return A[oy:oy + GH, ox:ox + GW]

print('elevation', flush=True)
H = mosaic(10, 1)
Hz8 = mosaic(8, 4)
H = np.where(np.isnan(H), Hz8, H)
H = np.nan_to_num(H, nan=-50.0)

# land mask: OSM coastline inside the operating region, elevation elsewhere
def wx(lon): return (lon + 180) / 360 * 256 * 2 ** Z - gx0
def wy(lat):
    r = math.radians(lat); return (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * 256 * 2 ** Z - gy0
land = Image.fromarray(((H > 0.5) * 255).astype(np.uint8))
REG = (-6.6, 56.6, -2.7, 58.75)
d = ImageDraw.Draw(land)
d.rectangle([wx(REG[0]), wy(REG[3]), wx(REG[2]), wy(REG[1])], fill=0)
def poly(feats, fill):
    for f in feats:
        g = f['geometry']; polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        for p in polys:
            d.polygon([(wx(a), wy(b)) for a, b in p[0]], fill=fill)
            for hole in p[1:]: d.polygon([(wx(a), wy(b)) for a, b in hole], fill=255 - fill)
poly(json.load(open(B + '/land.geojson'))['features'], 255)
poly(json.load(open(B + '/osm/water-big.geojson'))['features'], 0)
M = np.asarray(land) > 127
H = np.where(M, np.maximum(H, 0.5), 0.0)

print('shading', flush=True)
lat = 57.9; mpp = 40075016.686 * math.cos(math.radians(lat)) / (256 * 2 ** Z)
Hs = ndimage.gaussian_filter(H, 0.7) * 2.2          # vertical exaggeration
gy, gxx = np.gradient(Hs, mpp)
slope = np.arctan(np.hypot(gxx, gy)); aspect = np.arctan2(-gxx, gy)
def lit(az, alt):
    a, z = math.radians(360 - az + 90), math.radians(90 - alt)
    return np.clip(np.cos(z) * np.cos(slope) + np.sin(z) * np.sin(slope) * np.cos(a - aspect), 0, 1)
shade = 0.62 * lit(315, 42) + 0.22 * lit(270, 55) + 0.16 * lit(0, 60)
shade = np.where(M, shade, 1.0)
elev = np.clip(H / 900, 0, 1)
coast = M & ~ndimage.binary_erosion(M, iterations=2)
near = ndimage.distance_transform_edt(~M) if True else None   # distance into the sea (px)

def render(pal, path):
    land_lo, land_hi, sea_in, sea_out, coast_c = [np.array(c, np.float32) for c in pal['c']]
    t = elev[..., None] ** 0.8
    base = land_lo * (1 - t) + land_hi * t
    s = shade[..., None]
    lit_c = base * (pal['dark'] + (1 - pal['dark']) * s) + pal['spec'] * np.clip(s - 0.75, 0, 1) * 255
    k = np.clip(near / 140, 0, 1)[..., None]                       # sea darkens away from the shore
    sea = sea_in * (1 - k) + sea_out * k
    img = np.where(M[..., None], lit_c, sea)
    img = np.where(coast[..., None], img * 0.6 + coast_c * 0.4, img)
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), 'RGB').resize((W8 * S, H8 * S), Image.LANCZOS)
    im = im.filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))
    im.save(path, 'WEBP', quality=84, method=6)
    print(path, im.size, os.path.getsize(path) // 1024, 'KB', flush=True)

# render({'c': [(206, 216, 208), (240, 242, 238), (214, 228, 232), (196, 214, 222), (110, 140, 150)], 'dark': 0.5, 'spec': 0.10}, 'site/img/relief-light.webp')
# night palette matched to the original hero; the daylight theme shows this same image through the page's light filter
render({'c': [(6, 30, 38), (58, 112, 126), (4, 12, 15), (3, 10, 12), (40, 100, 115)], 'dark': 0.2, 'spec': 0.2}, 'site/img/relief.webp')
