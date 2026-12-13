// One-off: fetch Terrarium elevation tiles (Terrain Tiles on AWS: SRTM, EU-DEM and ETOPO1/GEBCO
// bathymetry merged by Mapzen) for the HTS operating region, politely (6 at a time), into a local
// cache at tools/data/dem/{z}/{x}/{y}.png. The page never calls this host; build-terrain.py packs them.
// Usage: node tools/fetch-dem.mjs
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const HOST = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium';
const OUT = path.resolve('tools/data/dem');
// Wide context (low zoom), the operating region (all client districts), and the core round Invergordon.
export const AREAS = [
  { zooms: [6, 7, 8], bbox: [-8.45, 55.77, -1.40, 59.54] },
  { zooms: [9, 10, 11], bbox: [-6.6, 56.6, -2.7, 58.75] },
  { zooms: [12], bbox: [-4.95, 57.30, -3.40, 58.00] }
];
const lon2x = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z);
const lat2y = (lat, z) => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z); };

const jobs = [];
for (const a of AREAS) for (const z of a.zooms) {
  const [w, s, e, n] = a.bbox;
  for (let x = lon2x(w, z); x <= lon2x(e, z); x++) for (let y = lat2y(n, z); y <= lat2y(s, z); y++) jobs.push([z, x, y]);
}
console.log(jobs.length, 'tiles');
let done = 0, got = 0;
async function worker() {
  while (jobs.length) {
    const [z, x, y] = jobs.shift();
    const f = path.join(OUT, String(z), String(x), y + '.png');
    if (!existsSync(f)) {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const r = await fetch(`${HOST}/${z}/${x}/${y}.png`);
          if (!r.ok) throw new Error(r.status);
          mkdirSync(path.dirname(f), { recursive: true });
          writeFileSync(f, Buffer.from(await r.arrayBuffer()));
          got++;
          break;
        } catch (e) { await new Promise((res) => setTimeout(res, 1500)); }
      }
    }
    if (++done % 100 === 0) console.log(done);
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
console.log('fetched', got);
