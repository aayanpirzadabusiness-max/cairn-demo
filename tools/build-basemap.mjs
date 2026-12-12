// One-off: builds the embedded offline Highland basemap (land outline + main roads) and writes it
// into site/index.html between /*BASEMAP:start*/ and /*BASEMAP:end*/.
//   Land:  OpenStreetMap land polygons (via @geo-maps/earth-lands-10m, ODbL), clipped and simplified.
//   Roads: real road geometry from the public OSRM demo server, fetched ONCE politely (1 call per
//          second, ~20 calls) and cached in tools/data/roads-osrm.json. The page never calls OSRM.
// Usage: node --max-old-space-size=6000 tools/build-basemap.mjs <path to earth-lands map.geo.json>
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const BBOX = [-8.4, 55.9, -1.4, 59.4]; // W S E N: Highland, Skye, Caithness, Moray coast
const ROADS_CACHE = path.join(here, 'data', 'roads-osrm.json');

/* ---------- geometry helpers ---------- */
const kx = Math.cos(57.6 * Math.PI / 180) * 111.32, ky = 110.57; // km per degree near 57.6N
function perpDist(p, a, b) {
  const x = (p[0] - a[0]) * kx, y = (p[1] - a[1]) * ky, dx = (b[0] - a[0]) * kx, dy = (b[1] - a[1]) * ky;
  const L = dx * dx + dy * dy; if (!L) return Math.hypot(x, y);
  const t = Math.max(0, Math.min(1, (x * dx + y * dy) / L));
  return Math.hypot(x - t * dx, y - t * dy);
}
function simplify(pts, tolKm) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop(); let md = 0, mi = -1;
    for (let i = s + 1; i < e; i++) { const d = perpDist(pts[i], pts[s], pts[e]); if (d > md) { md = d; mi = i; } }
    const tol = typeof tolKm === 'function' ? tolKm(pts[mi] || pts[s]) : tolKm;
    if (md > tol) { keep[mi] = 1; stack.push([s, mi], [mi, e]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function clipRing(ring, [W, S, E, N]) {
  const edges = [
    (p) => p[0] >= W, (p) => p[0] <= E, (p) => p[1] >= S, (p) => p[1] <= N
  ];
  const inter = [
    (a, b) => { const t = (W - a[0]) / (b[0] - a[0]); return [W, a[1] + t * (b[1] - a[1])]; },
    (a, b) => { const t = (E - a[0]) / (b[0] - a[0]); return [E, a[1] + t * (b[1] - a[1])]; },
    (a, b) => { const t = (S - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), S]; },
    (a, b) => { const t = (N - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), N]; }
  ];
  let out = ring;
  for (let k = 0; k < 4; k++) {
    const inp = out; out = [];
    if (!inp.length) break;
    for (let i = 0; i < inp.length; i++) {
      const cur = inp[i], prev = inp[(i + inp.length - 1) % inp.length];
      const ci = edges[k](cur), pi = edges[k](prev);
      if (ci) { if (!pi) out.push(inter[k](prev, cur)); out.push(cur); }
      else if (pi) out.push(inter[k](prev, cur));
    }
  }
  return out;
}
function ringArea(r) { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += (p[0] * q[1] - q[0] * p[1]); } return Math.abs(a / 2) * kx * ky; }
const CORE = [-7.1, 56.55, -2.75, 58.78];
const inCore = (p) => p[0] >= CORE[0] && p[0] <= CORE[2] && p[1] >= CORE[1] && p[1] <= CORE[3];
// 4 decimals (about 10 m) inside the Highland core, 3 decimals (about 100 m) outside it
const q4 = (p) => inCore(p) ? [Math.round(p[0] * 1e4) / 1e4, Math.round(p[1] * 1e4) / 1e4] : [Math.round(p[0] * 1e3) / 1e3, Math.round(p[1] * 1e3) / 1e3];

/* ---------- land ---------- */
function buildLand(file) {
  console.log('reading land polygons…');
  const gj = JSON.parse(readFileSync(file, 'utf8'));
  const polys = [];
  const geoms = gj.type === 'FeatureCollection' ? gj.features.map((f) => f.geometry) : (gj.geometries || [gj]);
  for (const g of geoms) {
    const list = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const poly of list) {
      const outer = poly[0];
      let minx = 180, miny = 90, maxx = -180, maxy = -90;
      for (const p of outer) { if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0]; if (p[1] < miny) miny = p[1]; if (p[1] > maxy) maxy = p[1]; }
      if (maxx < BBOX[0] || minx > BBOX[2] || maxy < BBOX[1] || miny > BBOX[3]) continue;
      const rings = [];
      for (const ring of poly) {
        const c = clipRing(ring.slice(0, -1), BBOX);
        if (c.length < 3) continue;
        const core = c.some(inCore);
        const s = simplify([...c, c[0]], (p) => inCore(p) ? 0.1 : 0.5).map(q4);
        if (s.length < 4 || ringArea(s) < (core ? 0.6 : 4)) continue;
        rings.push(s);
      }
      if (rings.length) polys.push(rings);
    }
  }
  const pts = polys.reduce((n, p) => n + p.reduce((m, r) => m + r.length, 0), 0);
  console.log('land polygons', polys.length, 'points', pts);
  return polys;
}

/* ---------- roads (real OSRM geometry, fetched once) ---------- */
const ROADS = [
  ['A9', [[-4.2247, 57.4778], [-4.0560, 57.8090], [-3.9850, 57.9720], [-3.6560, 58.1180], [-3.4300, 58.2500], [-3.5300, 58.5900]]],
  ['A99', [[-3.3700, 58.2870], [-3.1100, 58.4390], [-3.0700, 58.6390]]],
  ['A9', [[-4.2247, 57.4778], [-3.8280, 57.1950], [-4.0550, 57.0800], [-4.2400, 56.9380], [-3.9500, 56.7600]]],
  ['A82', [[-4.2247, 57.4778], [-4.4850, 57.3350], [-4.6800, 57.1450], [-5.1050, 56.8200], [-5.1400, 56.6800]]],
  ['A835', [[-4.2247, 57.4778], [-4.4300, 57.5960], [-4.6880, 57.6130], [-5.1580, 57.8960]]],
  ['A832', [[-4.6880, 57.6130], [-5.0800, 57.5800], [-5.6900, 57.7290]]],
  ['A890', [[-5.0800, 57.5800], [-5.4900, 57.4010], [-5.7120, 57.2810]]],
  ['A87', [[-4.7900, 57.0700], [-5.4200, 57.2000], [-5.7120, 57.2810], [-6.2000, 57.4120]]],
  ['A830', [[-5.1050, 56.8200], [-5.4400, 56.8700], [-5.8300, 57.0050]]],
  ['A86', [[-4.9220, 56.8900], [-4.4000, 56.9700], [-4.1200, 57.0650]]],
  ['A95', [[-3.8280, 57.1950], [-3.6100, 57.3300]]],
  ['A96', [[-4.2247, 57.4778], [-3.8780, 57.5750], [-3.6220, 57.6090], [-3.3180, 57.6470]]],
  ['A836', [[-4.3500, 57.8900], [-4.4000, 58.0200], [-4.4180, 58.4790], [-3.9200, 58.5500], [-3.5300, 58.5900]]],
  ['A838', [[-4.9800, 58.0600], [-4.7500, 58.5700], [-4.4180, 58.4790]]],
  ['A835', [[-5.1580, 57.8960], [-4.9800, 58.0600], [-5.2430, 58.1480]]],
  ['A897', [[-3.6560, 58.1180], [-3.9400, 58.2550], [-3.9200, 58.5500]]],
  ['A832', [[-4.3300, 57.5300], [-4.1380, 57.5820], [-4.0420, 57.6790]]],
  ['A862', [[-4.2247, 57.4778], [-4.4600, 57.4830], [-4.4620, 57.5170], [-4.4300, 57.5960]]],
  ['B817', [[-4.3350, 57.6630], [-4.2580, 57.6960], [-4.1700, 57.6920], [-4.0560, 57.8090]]],
  ['A949', [[-4.3500, 57.8900], [-4.0350, 57.8810]]],
  ['A939', [[-3.6100, 57.3300], [-3.8780, 57.5750]]]
];
async function fetchRoads() {
  if (existsSync(ROADS_CACHE)) return JSON.parse(readFileSync(ROADS_CACHE, 'utf8'));
  mkdirSync(path.dirname(ROADS_CACHE), { recursive: true });
  const out = [];
  for (const [ref, pts] of ROADS) {
    const coords = pts.map((p) => p.join(',')).join(';');
    const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`;
    const res = await fetch(url, { headers: { 'User-Agent': 'CAIRN demo basemap build (one-off, cached)' } });
    const j = await res.json();
    if (j.code !== 'Ok') throw new Error(ref + ' ' + j.code);
    out.push({ ref, coords: j.routes[0].geometry.coordinates, km: Math.round(j.routes[0].distance / 100) / 10 });
    console.log(ref, out.at(-1).coords.length, 'pts', out.at(-1).km, 'km');
    await new Promise((r) => setTimeout(r, 1100));
  }
  writeFileSync(ROADS_CACHE, JSON.stringify(out));
  return out;
}

const landFile = process.argv[2];
const land = buildLand(landFile);
const roads = (await fetchRoads()).map((r) => ({ ref: r.ref, c: simplify(r.coords, 0.05).map(q4) }));
console.log('road points', roads.reduce((n, r) => n + r.c.length, 0));
const payload = JSON.stringify({ land, roads });
console.log('basemap', (payload.length / 1024).toFixed(0), 'KB');
const file = path.join(here, '..', 'site', 'index.html');
let html = readFileSync(file, 'utf8');
html = html.replace(/\/\*BASEMAP:start\*\/[\s\S]*?\/\*BASEMAP:end\*\//, `/*BASEMAP:start*/window.CAIRN_BASEMAP=${payload};/*BASEMAP:end*/`);
writeFileSync(file, html);
