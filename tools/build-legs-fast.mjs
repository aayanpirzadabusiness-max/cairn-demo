// Fills any legs missing from tools/data/legs-raw.json with fewer requests: one OSRM route through a chain of
// places (a, b, a, c, a, d ...), splitting the turn-by-turn geometry back into legs. Same data as build-legs.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { loadCairn } from '../tests/load-data.mjs';
const { CAIRN, html } = loadCairn();
const M = JSON.parse(html.match(/var MATRIX = (\{.*?\});\n/)[1]);
const pt = (k) => k === 'BASE' ? [CAIRN.data.base.lon, CAIRN.data.base.lat] : (() => { const d = CAIRN.data.districts.find((x) => x.key === k); return [d.lon, d.lat]; })();
const RAW = 'tools/data/legs-raw.json', raw = JSON.parse(readFileSync(RAW, 'utf8')), keys = M.keys;
const todo = []; for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) if (!raw[keys[i] + '|' + keys[j]]) todo.push([keys[i], keys[j]]);
console.log('missing', todo.length);
// group by first place, chains of up to 10 pairs: a, b1, a, b2, ...
const byA = {}; todo.forEach(([a, b]) => (byA[a] = byA[a] || []).push(b));
const chains = []; Object.keys(byA).forEach((a) => { const bs = byA[a]; for (let i = 0; i < bs.length; i += 10) chains.push([a, bs.slice(i, i + 10)]); });
let n = 0;
for (const [a, bs] of chains) {
  const wps = []; bs.forEach((b) => { wps.push(a, b); }); wps.push(a);
  const u = 'https://router.project-osrm.org/route/v1/driving/' + wps.map((k) => pt(k).map((x) => x.toFixed(5)).join(',')).join(';') + '?overview=false&steps=true&geometries=geojson';
  let ok = false;
  for (let tries = 0; tries < 4 && !ok; tries++) {
    try {
      const j = await (await fetch(u)).json();
      if (j.code === 'Ok') {
        j.routes[0].legs.forEach((leg, li) => {
          const from = wps[li], to = wps[li + 1]; if (from !== a || li % 2) return; // keep a -> b legs
          const c = []; leg.steps.forEach((s) => s.geometry.coordinates.forEach((p) => { const l = c[c.length - 1]; if (!l || l[0] !== p[0] || l[1] !== p[1]) c.push(p); }));
          const [x, y] = keys.indexOf(from) < keys.indexOf(to) ? [from, to] : [to, from];
          raw[x + '|' + y] = { c: keys.indexOf(from) < keys.indexOf(to) ? c : c.slice().reverse(), s: leg.duration, m: leg.distance };
        });
        ok = true;
      }
    } catch (e) {}
    if (!ok) await new Promise((s) => setTimeout(s, 3000));
  }
  n++; if (n % 5 === 0) { writeFileSync(RAW, JSON.stringify(raw)); console.log(n, '/', chains.length, 'chains'); }
  await new Promise((s) => setTimeout(s, 1100));
}
writeFileSync(RAW, JSON.stringify(raw)); console.log('done', Object.keys(raw).length);
