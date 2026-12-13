"""OpenStreetMap layers for the CAIRN map, from the Geofabrik Scotland extract (ODbL).

Input:  tools/data/osm/scotland-latest.osm.pbf   (download once from download.geofabrik.de)
        tools/data/build/steep.npz                (zoom-11 heights from build-terrain.py)
Output: tools/data/build/osm/*.geojson, and land.geojson / sea.geojson rebuilt from the OSM coastline
  roads-t1  motorway, trunk, primary (A9, A835, A96, A82 ...)
  roads-t2  secondary, tertiary (B9176 Struie, B817, B9163, B9090 ...)
  roads-t3  unclassified, residential, living streets, pedestrian streets
  roads-t4  service roads, yard and estate lanes, alleys, driveways, tracks
  steep     stretches of road climbing 9% or more, estimated from the elevation data
  water, water-big, rivers, streams, landuse (industrial, commercial, retail), buildings,
  places (towns to hamlets), estates (named industrial and business estates)
Usage: python3 tools/build-osm.py                 (extract and finish in one go)
       python3 tools/build-osm.py --extract-only  (stage 1: pbf -> osm/*.geojson + coastline.geojson)
       python3 tools/build-osm.py --from-geojson  (stage 2: land/sea and steep climbs from stage 1 output)
"""
import json, math, os, sys
import numpy as np
import osmium
from shapely.geometry import shape, box, mapping, Point, LineString
from shapely.ops import unary_union, polygonize, linemerge
from shapely.validation import make_valid

ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
EXTRACT_ONLY = '--extract-only' in sys.argv
FROM_GEOJSON = '--from-geojson' in sys.argv
PBF = ARGS[0] if ARGS else 'tools/data/osm/scotland-latest.osm.pbf'
OUT_SUFFIX = os.environ.get('OSM_OUT', '')
B = 'tools/data/build'
OUT = B + '/osm' + OUT_SUFFIX
REGION = (-6.6, 56.6, -2.7, 58.75)
os.makedirs(OUT, exist_ok=True)
x0r, y0r, x1r, y1r = REGION

TIER = {'motorway': 1, 'motorway_link': 1, 'trunk': 1, 'trunk_link': 1, 'primary': 1, 'primary_link': 1,
        'secondary': 2, 'secondary_link': 2, 'tertiary': 2, 'tertiary_link': 2,
        'unclassified': 3, 'residential': 3, 'living_street': 3, 'road': 3, 'pedestrian': 3, 'busway': 3,
        'service': 4, 'track': 4}
PLACE = {'city': (8, 1), 'town': (8, 2), 'village': (10, 3), 'suburb': (12, 4), 'hamlet': (12, 5), 'neighbourhood': (14, 6), 'locality': (13, 6), 'isolated_dwelling': (15, 7)}
WATER = {'water', 'reservoir', 'basin', 'riverbank'}
gf = osmium.geom.GeoJSONFactory()

def inside(lon, lat): return x0r <= lon <= x1r and y0r <= lat <= y1r

class H(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.roads = {1: [], 2: [], 3: [], 4: []}; self.coast = []; self.rivers = []; self.streams = []
        self.water = []; self.landuse = []; self.buildings = []; self.places = []; self.estates = []
    def node(self, n):
        p = n.tags.get('place')
        if p in PLACE and 'name' in n.tags and inside(n.location.lon, n.location.lat):
            mz, r = PLACE[p]
            self.places.append({'type': 'Feature', 'properties': {'name': n.tags['name'], 'k': p, 'minz': mz, 'r': r}, 'geometry': {'type': 'Point', 'coordinates': [round(n.location.lon, 6), round(n.location.lat, 6)]}})
    def way(self, w):
        t = w.tags
        hw, ww, nat = t.get('highway'), t.get('waterway'), t.get('natural')
        if not (hw in TIER or ww in ('river', 'canal', 'stream') or nat == 'coastline'): return
        try:
            locs = [(nd.lon, nd.lat) for nd in w.nodes]
        except osmium.InvalidLocationError:
            return
        if not any(inside(lo, la) for lo, la in locs[::max(1, len(locs) // 8)] + [locs[-1]]): return
        if len(locs) < 2: return
        g = {'type': 'LineString', 'coordinates': [[round(lo, 6), round(la, 6)] for lo, la in locs]}
        if nat == 'coastline': self.coast.append(locs); return
        if ww: (self.rivers if ww != 'stream' else self.streams).append({'type': 'Feature', 'properties': {'k': ww}, 'geometry': g}); return
        if t.get('area') == 'yes' or t.get('access') == 'no' and hw == 'track': return
        tier = TIER[hw]
        cls = 'track' if hw == 'track' else ('alley' if t.get('service') == 'alley' else ('service' if hw == 'service' else hw.replace('_link', '')))
        p = {'tier': tier, 'cls': cls}
        if 'name' in t: p['name'] = t['name']
        if 'ref' in t: p['ref'] = t['ref'].replace(' ', '')
        if t.get('bridge') not in (None, 'no'): p['br'] = 1
        if t.get('tunnel') not in (None, 'no'): p['tn'] = 1
        self.roads[tier].append({'type': 'Feature', 'properties': p, 'geometry': g})
    def area(self, a):
        t = a.tags
        kind = None
        if t.get('natural') == 'water' or t.get('waterway') == 'riverbank' or t.get('landuse') in ('reservoir', 'basin'): kind = 'water'
        elif t.get('landuse') in ('industrial', 'commercial', 'retail'): kind = 'landuse'
        elif 'building' in t and t.get('building') != 'no': kind = 'building'
        if not kind: return
        try:
            g = json.loads(gf.create_multipolygon(a))
        except Exception:
            return
        c = g['coordinates'][0][0][0]
        if not inside(c[0], c[1]): return
        s = shape(g)
        if not s.is_valid: s = make_valid(s)
        if kind == 'building':
            self.buildings.append({'type': 'Feature', 'properties': {}, 'geometry': mapping(s.simplify(0.000004))}); return
        if kind == 'water':
            km2 = s.area * 111.32 * 111.32 * math.cos(math.radians(57.7))
            self.water.append(({'type': 'Feature', 'properties': {}, 'geometry': mapping(s)}, km2)); return
        nm = t.get('name')
        self.landuse.append({'type': 'Feature', 'properties': {'k': t.get('landuse')}, 'geometry': mapping(s)})
        if nm and t.get('landuse') == 'industrial' or (nm and any(w in nm for w in ('Estate', 'Business Park', 'Industrial', 'Trading'))):
            rp = s.representative_point()
            self.estates.append({'type': 'Feature', 'properties': {'name': nm}, 'geometry': {'type': 'Point', 'coordinates': [round(rp.x, 6), round(rp.y, 6)]}})

def dump(name, feats): json.dump({'type': 'FeatureCollection', 'features': feats}, open(f'{OUT}/{name}.geojson', 'w')); print(name, len(feats), flush=True)
if FROM_GEOJSON:
    class Loaded: pass
    h = Loaded()
    h.roads = {t: json.load(open(f'{OUT}/roads-t{t}.geojson'))['features'] for t in (1, 2, 3, 4)}
    h.coast = [f['geometry']['coordinates'] for f in json.load(open(f'{OUT}/coastline.geojson'))['features']]
else:
    h = H()
    print('reading', PBF, flush=True)
    h.apply_file(PBF, locations=True, idx='flex_mem')
    for t in (1, 2, 3, 4): dump(f'roads-t{t}', h.roads[t])
    dump('rivers', h.rivers); dump('streams', h.streams)
    dump('water', [f for f, a in h.water]); dump('water-big', [f for f, a in h.water if a > 0.4])
    dump('landuse', h.landuse); dump('buildings', h.buildings); dump('places', h.places); dump('estates', h.estates)
    dump('coastline', [{'type': 'Feature', 'properties': {}, 'geometry': {'type': 'LineString', 'coordinates': [[round(x, 6), round(y, 6)] for x, y in c]}} for c in h.coast])
    if EXTRACT_ONLY: sys.exit(0)

# ---------- land and sea from the OSM coastline ----------
d = np.load(B + '/steep.npz'); HZ, hx0, hy0, hz = d['h'], int(d['x0']), int(d['y0']), int(d['z'])
def mpx(lon, lat):
    x = (lon + 180) / 360 * 2 ** hz; r = math.radians(lat); y = (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * 2 ** hz
    return (x - hx0) * 256, (y - hy0) * 256
def height(lon, lat):
    X, Y = mpx(lon, lat)
    if X < 0 or Y < 0 or X >= HZ.shape[1] - 1 or Y >= HZ.shape[0] - 1: return 0.0
    xi, yi = int(X), int(Y); tx, ty = X - xi, Y - yi
    return float((HZ[yi, xi] * (1 - tx) + HZ[yi, xi + 1] * tx) * (1 - ty) + (HZ[yi + 1, xi] * (1 - tx) + HZ[yi + 1, xi + 1] * tx) * ty)
region = box(*REGION)
lines = [LineString(c) for c in h.coast if len(c) > 1]
print('coastline ways', len(lines), flush=True)
noded = unary_union([unary_union(lines).intersection(region), region.boundary])
land, sea = [], []
rng = np.random.default_rng(1)
for poly in polygonize(noded):
    minx, miny, maxx, maxy = poly.bounds
    pts, tries = [], 0
    while len(pts) < 40 and tries < 4000:
        tries += 1
        p = Point(rng.uniform(minx, maxx), rng.uniform(miny, maxy))
        if poly.contains(p): pts.append(p)
    if not pts: pts = [poly.representative_point()]
    (land if np.mean([height(p.x, p.y) > 0.5 for p in pts]) >= 0.5 else sea).append(poly)
def fc(polys): return {'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': {}, 'geometry': mapping(p)} for p in polys]}
if land and not OUT_SUFFIX and len(lines) > 100:
    json.dump(fc(land), open(B + '/land.geojson', 'w')); json.dump(fc(sea), open(B + '/sea.geojson', 'w'))
    print('land parts', len(land), 'sea parts', len(sea), flush=True)

# ---------- steep climbs: grade from the elevation data, sampled every ~40 m ----------
def metres(a, b):
    return math.hypot((b[0] - a[0]) * 111320 * math.cos(math.radians((a[1] + b[1]) / 2)), (b[1] - a[1]) * 110540)
steep = []
for t in (1, 2):                      # trunk, primary, B and tertiary roads: where HGVs climb
    for f in h.roads[t]:
        p = f['properties']
        if p.get('br') or p.get('tn'): continue
        cs = f['geometry']['coordinates']
        pts = [cs[0]]
        for a, b in zip(cs, cs[1:]):
            L = metres(a, b); n = max(1, int(L // 40))
            for i in range(1, n + 1): pts.append([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n])
        if len(pts) < 6: continue
        dist = [0.0]
        for a, b in zip(pts, pts[1:]): dist.append(dist[-1] + metres(a, b))
        hts = [height(*q) for q in pts]
        run = []
        for i in range(len(pts)):
            j = i
            while j < len(pts) - 1 and dist[j] - dist[i] < 160: j += 1
            g = abs(hts[j] - hts[i]) / max(1.0, dist[j] - dist[i]) * 100 if dist[j] - dist[i] >= 120 else 0
            if g >= 9: run.append((i, j, g))
            elif run:
                a0, a1 = run[0][0], run[-1][1]
                gmax = max(r[2] for r in run)
                if dist[a1] - dist[a0] >= 200 and gmax <= 25:   # over 25% is an elevation artefact (cliff or shore), not a road
                    steep.append({'type': 'Feature', 'properties': {'g': int(round(gmax)), 'tier': t}, 'geometry': {'type': 'LineString', 'coordinates': [[round(x, 6), round(y, 6)] for x, y in pts[a0:a1 + 1]]}})
                run = []
dump('steep', steep)
