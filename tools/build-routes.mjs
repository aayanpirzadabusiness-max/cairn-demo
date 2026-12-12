// Builds road geometry for the suggested runs: plans runs in the page, then routes each once with OSRM.
// node tools/build-routes.mjs  -> writes tools/data/routes.json (embedded into site/index.html as CAIRN_ROUTES)
import { writeFileSync } from 'node:fs';
import { startServer } from '../tests/server.mjs';
import { chromium, prepareContext } from '../tests/browser.mjs';
const { srv, url } = await startServer();
const b = await chromium.launch(); const ctx = await b.newContext(); await prepareContext(ctx);
const p = await ctx.newPage(); await p.goto(url + '/#/register');
const runs = await p.evaluate(() => CAIRN.PLAN.get().runs.map((r) => ({ seq: r.seq, coords: [['BASE', CAIRN.data.base.lon, CAIRN.data.base.lat]].concat(r.seq.map((k) => { const d = CAIRN.data.districts.find((x) => x.key === k); return [k, d.lon, d.lat]; })) })));
await b.close(); srv.close();
const out = {};
for (const r of runs) {
  const pts = r.coords.concat([r.coords[0]]).map((c) => c[1].toFixed(5) + ',' + c[2].toFixed(5)).join(';');
  const res = await fetch('https://router.project-osrm.org/route/v1/driving/' + pts + '?overview=simplified&geometries=geojson');
  const j = await res.json();
  if (j.code !== 'Ok') { console.log('fail', r.seq, j.code); continue; }
  out[r.seq.join('-')] = j.routes[0].geometry.coordinates.map((c) => [Math.round(c[0] * 1e4) / 1e4, Math.round(c[1] * 1e4) / 1e4]);
  console.log(r.seq.join('-'), out[r.seq.join('-')].length, 'points', Math.round(j.routes[0].distance / 1609), 'mi');
  await new Promise((s) => setTimeout(s, 1100));
}
writeFileSync('tools/data/routes.json', JSON.stringify(out));
