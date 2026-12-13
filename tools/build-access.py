"""Steepest climb near each postcode district centre, for job cards (from tools/data/build/osm/steep.geojson,
which is built from OpenStreetMap roads and the elevation data). Prints a JSON object to embed as CAIRN_ACCESS:
{ district: [max grade %, number of steep stretches within 4 km] }.
Usage: python3 tools/build-access.py > tools/data/access.json
"""
import json, math, re, sys
html = open('site/index.html').read()
m = re.search(r"var DISTRICTS = \[(.*?)\];", html, re.S)
rows = re.findall(r"\['([A-Z0-9]+)', '[A-Z0-9]+', '[^']*', ([\d.-]+), ([\d.-]+)", m.group(1))
steep = json.load(open('tools/data/build/osm/steep.geojson'))['features']
def km(a, b, c, d): return math.hypot((c - a) * 111.32 * math.cos(math.radians((b + d) / 2)), (d - b) * 110.57)
out = {}
for key, lat, lon in rows:
    lat, lon = float(lat), float(lon); best = 0; n = 0
    for f in steep:
        g = f['geometry']; lines = g['coordinates'] if g['type'] == 'MultiLineString' else [g['coordinates']]
        if any(km(lon, lat, x, y) <= 4 for ln in lines for x, y in ln):
            n += 1; best = max(best, f['properties']['g'])
    if n: out[key] = [best, n]
json.dump(out, sys.stdout, separators=(',', ':'))
