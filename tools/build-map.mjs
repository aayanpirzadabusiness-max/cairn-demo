// One-off: builds the lazy-loaded map packs in site/data/map/ from the terrain and OpenStreetMap layers
// in tools/data/build/. Each pack is one gzip file holding every vector tile (Mapbox Vector Tile) and
// elevation tile (Terrarium WebP) for one area, so a view needs one or two small requests:
//   w.json           zoom 6-8 for the whole Highlands (loaded with the map)
//   9-x-y.json       zoom 9-10 for one zoom-9 cell (~40 km)
//   11-x-y.json      zoom 11-14 for one zoom-11 cell (~10 km): every street, lane, track and alley
// Pack format (before gzip): "CPK1", uint32 LE index length, JSON index { "v/z/x/y": [offset, length],
// "d/z/x/y": [...] }, then the tile bytes. index.json lists the packs that exist.
// Usage: node --max-old-space-size=8000 tools/build-map.mjs
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import geojsonvt from 'geojson-vt';
import vtpbf from 'vt-pbf';

const B = 'tools/data/build';
const OUT = 'site/data/map';
const REGION = [-6.6, 56.6, -2.7, 58.75];
const MAXZ = 14;
const read = (f) => existsSync(path.join(B, f)) ? JSON.parse(readFileSync(path.join(B, f), 'utf8')) : null;

// layer name in the tile, source file, zoom range, simplification tolerance (geojson-vt units, default 3)
const SPECS = [
  { layer: 'land', file: 'land.geojson', min: 9, max: MAXZ, tol: 1.5 },
  { layer: 'water', file: 'osm/water-big.geojson', min: 8, max: 10, tol: 3 },
  { layer: 'water', file: 'osm/water.geojson', min: 11, max: MAXZ, tol: 1.5 },
  { layer: 'waterway', file: 'osm/rivers.geojson', min: 10, max: MAXZ, tol: 2 },
  { layer: 'waterway', file: 'osm/streams.geojson', min: 13, max: MAXZ, tol: 2 },
  { layer: 'landuse', file: 'osm/landuse.geojson', min: 11, max: MAXZ, tol: 1.5 },
  { layer: 'building', file: 'osm/buildings.geojson', min: 14, max: MAXZ, tol: 0.8 },
  { layer: 'contour', file: 'contours.geojson', min: 9, max: MAXZ, tol: 2, filter: (f, z) => z >= 11 || f.properties.idx === 1 },
  { layer: 'bathy', file: 'bathy.geojson', min: 8, max: 12, tol: 3 },
  { layer: 'road', file: 'osm/roads-t1.geojson', min: 6, max: MAXZ, tol: 1.5 },
  { layer: 'road', file: 'osm/roads-t2.geojson', min: 8, max: MAXZ, tol: 1.5 },
  { layer: 'road', file: 'osm/roads-t3.geojson', min: 11, max: MAXZ, tol: 1.2 },
  { layer: 'road', file: 'osm/roads-t4.geojson', min: 13, max: MAXZ, tol: 1 },
  { layer: 'steep', file: 'osm/steep.geojson', min: 10, max: MAXZ, tol: 1.5 },
  { layer: 'place', file: 'osm/places.geojson', min: 8, max: MAXZ, tol: 1, filter: (f, z) => z >= f.properties.minz },
  { layer: 'poi', file: 'osm/estates.geojson', min: 12, max: MAXZ, tol: 1 }
];

const lon2x = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z);
const lat2y = (lat, z) => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z); };
const packOf = (z, x, y) => z <= 8 ? 'w' : z <= 10 ? `9-${x >> (z - 9)}-${y >> (z - 9)}` : `11-${x >> (z - 11)}-${y >> (z - 11)}`;

const idx = [];
for (const s of SPECS) {
  const gj = read(s.file);
  if (!gj || !gj.features.length) { console.log('skip', s.file); continue; }
  idx.push({ ...s, vt: geojsonvt(gj, { maxZoom: s.max, indexMaxZoom: 6, indexMaxPoints: 50000, tolerance: s.tol, extent: 4096, buffer: 64 }) });
  console.log('indexed', s.file, gj.features.length);
}

const packs = new Map();
// each pack file holds the gzip below, base64-encoded in a small JSON wrapper
const put = (id, key, buf) => { if (!packs.has(id)) packs.set(id, []); packs.get(id).push([key, buf]); };
let nv = 0;
for (let z = 6; z <= MAXZ; z++) {
  const [w, s, e, n] = z <= 8 ? [-8.45, 55.77, -1.40, 59.54] : REGION;
  for (let x = lon2x(w, z); x <= lon2x(e, z); x++) for (let y = lat2y(n, z); y <= lat2y(s, z); y++) {
    const layers = {};
    for (const L of idx) {
      if (z < L.min || z > L.max) continue;
      const t = L.vt.getTile(z, x, y);
      if (!t || !t.features.length) continue;
      const feats = L.filter ? t.features.filter((f) => L.filter({ properties: f.tags }, z)) : t.features;
      if (!feats.length) continue;
      (layers[L.layer] = layers[L.layer] || { features: [] }).features.push(...feats);
    }
    if (!Object.keys(layers).length) continue;
    // a tile with nothing in it is open sea: the page draws the sea colour, so no tile is stored
    put(packOf(z, x, y), `v/${z}/${x}/${y}`, Buffer.from(vtpbf.fromGeojsonVt(layers, { version: 2, extent: 4096 })));
    nv++;
  }
  console.log('zoom', z, 'vector tiles so far', nv);
}

// elevation tiles
let nd = 0;
const D = path.join(B, 'dem');
for (const zs of readdirSync(D)) for (const xs of readdirSync(path.join(D, zs))) for (const f of readdirSync(path.join(D, zs, xs))) {
  const z = +zs, x = +xs, y = +f.split('.')[0];
  put(packOf(z, x, y), `d/${z}/${x}/${y}`, readFileSync(path.join(D, zs, xs, f)));
  nd++;
}
console.log('elevation tiles', nd);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const list = {};
let total = 0, biggest = ['', 0];
for (const [id, entries] of packs) {
  const index = {}; let off = 0;
  for (const [k, b] of entries) { index[k] = [off, b.length]; off += b.length; }
  const head = Buffer.from(JSON.stringify(index));
  const len = Buffer.alloc(4); len.writeUInt32LE(head.length);
  const raw = Buffer.concat([Buffer.from('CPK1'), len, head, ...entries.map((e) => e[1])]);
  const gz = gzipSync(raw, { level: 9 });
  // stored as JSON ({ gz: base64 }) so any static host, including the artifact viewer, serves it
  writeFileSync(path.join(OUT, id + '.json'), JSON.stringify({ gz: gz.toString('base64') }));
  list[id] = gz.length; total += gz.length;
  if (gz.length > biggest[1]) biggest = [id, gz.length];
}
const layersBuilt = [...new Set(idx.map((l) => l.layer))];
writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ v: Date.now().toString(36), region: REGION, maxzoom: MAXZ, layers: layersBuilt, packs: Object.keys(list).sort() }));
console.log(packs.size, 'packs', (total / 1048576).toFixed(1), 'MB; largest', biggest[0], (biggest[1] / 1024).toFixed(0), 'KB; w.pack', ((list.w || 0) / 1024).toFixed(0), 'KB');
