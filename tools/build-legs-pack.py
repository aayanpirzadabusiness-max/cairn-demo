"""Pack the routed road legs (tools/data/legs-raw.json from tools/build-legs.mjs) into site/data/legs.json.
Each leg is simplified (Douglas-Peucker, about 12 m) and stored as integer steps of 1/10,000 degree:
first point absolute, then differences. Keyed "i,j" (i < j) by position in the drive-time matrix keys.
Usage: python3 tools/build-legs-pack.py
"""
import json, math, re
html = open('site/index.html').read()
keys = json.loads(re.search(r'var MATRIX = (\{.*?\});\n', html).group(1))['keys']
raw = json.load(open('tools/data/legs-raw.json'))
TOL = 0.0002
def dp(pts):
    if len(pts) < 3: return pts
    k = math.cos(math.radians(pts[0][1]))
    def dist(p, a, b):
        ax, ay, bx, by, px, py = a[0] * k, a[1], b[0] * k, b[1], p[0] * k, p[1]
        dx, dy = bx - ax, by - ay
        if dx == dy == 0: return math.hypot(px - ax, py - ay)
        t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
        return math.hypot(px - ax - t * dx, py - ay - t * dy)
    keep = [False] * len(pts); keep[0] = keep[-1] = True; stack = [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop(); best, bi = 0, -1
        for m in range(i + 1, j):
            d = dist(pts[m], pts[i], pts[j])
            if d > best: best, bi = d, m
        if best > TOL: keep[bi] = True; stack += [(i, bi), (bi, j)]
    return [p for p, k2 in zip(pts, keep) if k2]
out = {}; npts = 0
for id_, v in raw.items():
    a, b = id_.split('|'); i, j = keys.index(a), keys.index(b)
    c = dp(v['c']); npts += len(c); px = py = 0; e = []
    for x, y in c:
        X, Y = round(x * 1e4), round(y * 1e4); e += [X - px, Y - py]; px, py = X, Y
    out['%d,%d' % (min(i, j), max(i, j))] = e
meta = {'source': 'Road routes from the OSRM public demo server (car profile) on OpenStreetMap data, December 2026', 'legs': len(out), 'points': npts}
json.dump({'meta': meta, 'k': keys, 'l': out}, open('site/data/legs.json', 'w'), separators=(',', ':'))
print(meta)
