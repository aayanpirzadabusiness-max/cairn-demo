# Builds site/data/terrain.json: Highland contours (100 m) simplified for page-header use.
# Source: tools/data/build/contours.geojson (from the project's own elevation tiles).
# Format: {"o":[lon0,lat0], "u":[lonStep,latStep], "l":[[ele, x0,y0, dx,dy, dx,dy, ...], ...]}
# Coordinates are integers on a grid of u degrees; each line starts absolute, then deltas.
import json, math, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'tools/data/build/contours.geojson'
OUT = ROOT / 'site/data/terrain.json'
LAT0 = 57.6
K = math.cos(math.radians(LAT0))
TOL = 0.0022          # simplification tolerance in latitude degrees (about 245 m)
U = [0.0016 / K, 0.0016]   # grid: about 180 m each way
MIN_LEN = 0.012       # drop tiny closed rings shorter than this (degrees, scaled)

def rdp(pts, tol):
    if len(pts) < 3: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        ax, ay = pts[a]; bx, by = pts[b]
        dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy)
        best, bi = -1, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            # closed rings start and end on the same point: measure from that point instead of a zero-length chord
            d = abs(dy * px - dx * py + bx * ay - by * ax) / L if L > 1e-9 else math.hypot(px - ax, py - ay)
            if d > best: best, bi = d, i
        if best > tol: keep[bi] = True; stack.append((a, bi)); stack.append((bi, b))
    return [p for p, k in zip(pts, keep) if k]

d = json.load(open(SRC))
lon0 = min(c[0] for f in d['features'] for c in f['geometry']['coordinates'])
lat0 = min(c[1] for f in d['features'] for c in f['geometry']['coordinates'])
lines = []; npts = 0
for f in d['features']:
    e = f['properties']['ele']
    pts = [(x * K, y) for x, y in f['geometry']['coordinates']]
    length = sum(math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) for i in range(1, len(pts)))
    if length < MIN_LEN: continue
    s = rdp(pts, TOL)
    q = []
    for x, y in s:
        gx = round((x / K - lon0) / U[0]); gy = round((y - lat0) / U[1])
        if not q or (gx, gy) != q[-1]: q.append((gx, gy))
    if len(q) < 3: continue
    row = [e, q[0][0], q[0][1]]
    for i in range(1, len(q)): row += [q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]]
    lines.append(row); npts += len(q)
out = {'o': [round(lon0, 5), round(lat0, 5)], 'u': [round(U[0], 7), U[1]], 'l': lines,
       'note': '100 m contours for page headers, simplified from the project elevation data'}
OUT.write_text(json.dumps(out, separators=(',', ':')))
print(f'{len(lines)} lines, {npts} points, {OUT.stat().st_size // 1024} KB')
