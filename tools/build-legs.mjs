// Road geometry for every pair of places in the drive-time matrix (the HTS workshop and each postcode district),
// routed once with OSRM (public demo server, car profile, about one request a second) and embedded as data/legs.json.
// Any run or detour is then drawn by joining legs, so van positions follow real roads. Never called live from the page.
// node tools/build-legs.mjs   (resumes from tools/data/legs-raw.json if stopped)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { loadCairn } from '../tests/load-data.mjs';
const { CAIRN, html } = loadCairn();
const M = JSON.parse(html.match(/var MATRIX = (\{.*?\});\n/)[1]);
const pt = (k) => k === 'BASE' ? [CAIRN.data.base.lon, CAIRN.data.base.lat] : (() => { const d = CAIRN.data.districts.find((x) => x.key === k); return [d.lon, d.lat]; })();
const RAW = 'tools/data/legs-raw.json';
const raw = existsSync(RAW) ? JSON.parse(readFileSync(RAW, 'utf8')) : {};
const keys = M.keys; let done = 0;
for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
  const id = keys[i] + '|' + keys[j]; if (raw[id]) { done++; continue; }
  const a = pt(keys[i]), b = pt(keys[j]);
  const u = `https://router.project-osrm.org/route/v1/driving/${a[0].toFixed(5)},${a[1].toFixed(5)};${b[0].toFixed(5)},${b[1].toFixed(5)}?overview=full&geometries=geojson`;
  for (let tries = 0; tries < 4; tries++) {
    try { const r = await fetch(u); const j2 = await r.json(); if (j2.code === 'Ok') { raw[id] = { c: j2.routes[0].geometry.coordinates, s: j2.routes[0].duration, m: j2.routes[0].distance }; break; } } catch (e) {}
    await new Promise((s) => setTimeout(s, 3000));
  }
  done++; if (done % 25 === 0) { writeFileSync(RAW, JSON.stringify(raw)); console.log(done, 'legs'); }
  await new Promise((s) => setTimeout(s, 1000));
}
writeFileSync(RAW, JSON.stringify(raw)); console.log('done', Object.keys(raw).length);
