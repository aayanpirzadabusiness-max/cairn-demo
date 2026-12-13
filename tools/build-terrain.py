"""One-off terrain build for the CAIRN map.

Inputs (local, fetched once):
  tools/data/dem/{z}/{x}/{y}.png   Terrarium tiles (Terrain Tiles on AWS: SRTM + EU-DEM on land,
                                   ETOPO1/GEBCO bathymetry at sea), from tools/fetch-dem.mjs
  /tmp/geo/node_modules/@geo-maps/earth-lands-10m/map.geo.json
                                   OpenStreetMap land polygons at 10 m precision (ODbL)
Outputs (tools/data/build/):
  dem/{z}/{x}/{y}.webp   lossless Terrarium tiles, sea flattened to 0 m with the 10 m coastline,
                         heights rounded to 1 m (2 m below zoom 9) so they compress well
  land.geojson           land polygons clipped to the operating region (full 10 m detail)
  sea.geojson            sea polygons (region minus land), so coast and firths stay crisp at yard zoom
  contours.geojson       100 m contours from the zoom-11 mosaic (~41 m per pixel here), index every 500 m
  bathy.geojson          10, 20, 50 and 100 m depth lines in the firths and the Moray Firth
  steep.npz              zoom-11 height mosaic for road gradient sampling
Usage: python3 tools/build-terrain.py
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import shape, box, mapping, LineString, MultiLineString, Polygon, MultiPolygon
from shapely.ops import unary_union, transform
from shapely.validation import make_valid
from shapely.strtree import STRtree
from skimage import measure
from scipy import ndimage

SRC = 'tools/data/dem'
OUT = 'tools/data/build'
LANDS = '/tmp/geo/node_modules/@geo-maps/earth-lands-10m/map.geo.json'
WIDE = (-8.45, 55.77, -1.40, 59.54)
REGION = (-6.6, 56.6, -2.7, 58.75)
os.makedirs(OUT + '/dem', exist_ok=True)

def lon2x(lon, z): return (lon + 180) / 360 * 2 ** z
def lat2y(lat, z):
    r = math.radians(lat); return (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * 2 ** z
def x2lon(x, z): return x / 2 ** z * 360 - 180
def y2lat(y, z):
    n = math.pi - 2 * math.pi * y / 2 ** z; return math.degrees(math.atan(math.sinh(n)))

# ---------- land polygons ----------
print('loading land polygons')
gj = json.load(open(LANDS))
wide = box(*WIDE)
polys = []
for f in gj['features'] if 'features' in gj else [gj]:
    g = f['geometry'] if 'geometry' in f else f
    geoms = g['geometries'] if g['type'] == 'GeometryCollection' else [g]
    for gg in geoms:
        s = shape(gg)
        parts = list(s.geoms) if s.geom_type == 'MultiPolygon' else [s]
        for p in parts:
            if not p.intersects(wide): continue
            if not p.is_valid: p = make_valid(p)
            polys.append(p.intersection(wide))
del gj
land_wide = []
for p in polys:
    for q in (p.geoms if hasattr(p, 'geoms') else [p]):
        if q.geom_type == 'Polygon' and not q.is_empty: land_wide.append(q)
tree = STRtree(land_wide)
print(len(land_wide), 'land parts')

region = box(*REGION)
land_region = unary_union([p.intersection(region) for p in land_wide if p.intersects(region)])
sea_region = region.difference(land_region)
def fc(geoms, props=None):
    out = []
    for g in geoms:
        if g.is_empty: continue
        parts = list(g.geoms) if hasattr(g, 'geoms') else [g]
        for p in parts:
            if p.is_empty: continue
            out.append({'type': 'Feature', 'properties': props or {}, 'geometry': mapping(p)})
    return {'type': 'FeatureCollection', 'features': out}
json.dump(fc([land_region]), open(OUT + '/land.geojson', 'w'))
json.dump(fc([sea_region]), open(OUT + '/sea.geojson', 'w'))
print('land/sea written')

# ---------- DEM tiles ----------
def decode(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float64)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

def land_mask(z, x, y):
    t = box(x2lon(x, z), y2lat(y + 1, z), x2lon(x + 1, z), y2lat(y, z))
    img = Image.new('L', (256, 256), 0); d = ImageDraw.Draw(img)
    for i in tree.query(t):
        p = land_wide[i].intersection(t)
        if p.is_empty: continue
        for part in (p.geoms if hasattr(p, 'geoms') else [p]):
            if part.geom_type != 'Polygon': continue
            def px(ring): return [((lon2x(lo, z) - x) * 256, (lat2y(la, z) - y) * 256) for lo, la in ring.coords]
            d.polygon(px(part.exterior), fill=255)
            for h in part.interiors: d.polygon(px(h), fill=0)
    return np.asarray(img) > 127

def encode(h):
    v = h + 32768.0
    r = np.floor(v / 256); g = np.floor(v) - r * 256; b = np.floor((v - np.floor(v)) * 256)
    return Image.fromarray(np.dstack([r, g, b]).clip(0, 255).astype(np.uint8), 'RGB')

mos = {}   # zoom -> dict of tiles (heights land-masked, and raw)
count = 0
for z in sorted(int(d) for d in os.listdir(SRC) if int(d) <= 11):
    for xs in os.listdir(f'{SRC}/{z}'):
        x = int(xs)
        for fn in os.listdir(f'{SRC}/{z}/{x}'):
            y = int(fn[:-4])
            raw = decode(f'{SRC}/{z}/{x}/{fn}')
            # Sea is flattened to 0 m using the elevation data's own coastline (heights below 0.5 m),
            # which matches the terrain far better than a simplified land outline would.
            m = raw > 0.5
            h = np.where(m, raw, 0.0)
            step = 2 if z < 9 else 1
            h = np.round(h / step) * step
            os.makedirs(f'{OUT}/dem/{z}/{x}', exist_ok=True)
            if m.any():
                encode(h).save(f'{OUT}/dem/{z}/{x}/{y}.webp', 'WEBP', lossless=True, quality=100, method=4)
            if z in (9, 11):
                mos.setdefault(z, {})[(x, y)] = (h.astype(np.float32), raw.astype(np.float32), m)
            count += 1
    print('zoom', z, 'done', flush=True)
print(count, 'dem tiles')

def mosaic(z, which):
    keys = mos[z].keys()
    xs = [k[0] for k in keys]; ys = [k[1] for k in keys]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    A = np.full(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.nan, np.float32)
    for (x, y), t in mos[z].items():
        A[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = t[which]
    return A, x0, y0

def to_lonlat(cs, z, x0, y0):
    return [(x2lon(x0 + (c + .5) / 256, z), y2lat(y0 + (r + .5) / 256, z)) for r, c in cs]

def lines(A, levels, z, x0, y0, tol, minlen, prop):
    feats = []
    for lv in levels:
        for cs in measure.find_contours(A, lv):
            if len(cs) < 4: continue
            ls = LineString(to_lonlat(cs, z, x0, y0)).simplify(tol, preserve_topology=False)
            if ls.is_empty or ls.length < minlen: continue
            feats.append({'type': 'Feature', 'properties': prop(lv), 'geometry': mapping(ls)})
    return feats

# ---------- contours (zoom 11, ~41 m per pixel at 57.7 N) ----------
H, x0, y0 = mosaic(11, 0)
H = np.nan_to_num(H, nan=0.0)
Hs = ndimage.gaussian_filter(H, 1.2)
np.savez_compressed(OUT + '/steep.npz', h=H.astype(np.float32), x0=x0, y0=y0, z=11)
feats = lines(Hs, list(range(100, 1400, 100)), 11, x0, y0, 0.00012, 0.004, lambda lv: {'ele': int(lv), 'idx': 1 if lv % 500 == 0 else 0})
json.dump({'type': 'FeatureCollection', 'features': feats}, open(OUT + '/contours.geojson', 'w'))
print(len(feats), 'contours')

# ---------- bathymetry (zoom 9 raw, sea only) ----------
R, bx0, by0 = mosaic(9, 1)
M, _, _ = mosaic(9, 2)
R = np.where(np.nan_to_num(M, nan=0) > 0, 5.0, np.nan_to_num(R, nan=0.0))   # land pushed above 0
R = ndimage.gaussian_filter(R, 1.5)
bf = lines(-R, [10, 20, 50, 100], 9, bx0, by0, 0.0008, 0.02, lambda lv: {'depth': int(lv)})
json.dump({'type': 'FeatureCollection', 'features': bf}, open(OUT + '/bathy.geojson', 'w'))
print(len(bf), 'depth lines')
