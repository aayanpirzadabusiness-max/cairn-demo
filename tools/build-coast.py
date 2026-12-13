"""Interim crisp coastline: land and sea polygons traced from the zoom-11 elevation mosaic (~41 m per
pixel here), replacing the simplified 1:10m land outline for zoom 9 and closer. When the OpenStreetMap
extract is available, build-osm.py writes land.geojson / sea.geojson from the OSM coastline instead.
Usage: python3 tools/build-coast.py
"""
import json, math
import numpy as np
from skimage import measure
from scipy import ndimage
from shapely.geometry import Polygon, box, mapping
from shapely.ops import unary_union
from shapely.validation import make_valid

B = 'tools/data/build'
REGION = (-6.6, 56.6, -2.7, 58.75)
d = np.load(B + '/steep.npz')
H, x0, y0, z = d['h'], int(d['x0']), int(d['y0']), int(d['z'])
def x2lon(x): return x / 2 ** z * 360 - 180
def y2lat(y):
    n = math.pi - 2 * math.pi * y / 2 ** z; return math.degrees(math.atan(math.sinh(n)))

m = ndimage.gaussian_filter((H > 0.5).astype(np.float32), 0.8)
m = np.pad(m, 1)
rings = []
for cs in measure.find_contours(m, 0.5):
    if len(cs) < 8: continue
    pts = [(x2lon(x0 + (c - 1 + .5) / 256), y2lat(y0 + (r - 1 + .5) / 256)) for r, c in cs]
    p = Polygon(pts)
    if not p.is_valid: p = make_valid(p)
    if p.area < 2e-7: continue           # drop specks under ~2 pixels
    rings.append(p.simplify(0.00006))
rings.sort(key=lambda p: -p.area)
land = None
for p in rings:                           # even-odd: nested rings alternate land / water
    land = p if land is None else land.symmetric_difference(p)
region = box(*REGION)
land = make_valid(land).intersection(region)
sea = region.difference(land)
def fc(g):
    parts = list(g.geoms) if hasattr(g, 'geoms') else [g]
    return {'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': {}, 'geometry': mapping(p)} for p in parts if p.geom_type == 'Polygon' and not p.is_empty]}
json.dump(fc(land), open(B + '/land.geojson', 'w'))
json.dump(fc(sea), open(B + '/sea.geojson', 'w'))
print(len(rings), 'rings', len(fc(land)['features']), 'land parts')
