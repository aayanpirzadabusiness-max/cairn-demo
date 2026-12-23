// The roads: every drive time, distance and line in CAIRN comes from one network. These tests hold it to the road service it was
// built from, to itself, and to common sense. No browser needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { loadCairn, scriptById } from './load-data.mjs';

const { CAIRN, html } = loadCairn(), D = CAIRN.data;
const ctx = { atob, window: {} }; vm.createContext(ctx);
vm.runInContext(scriptById(html, 'cairn-roads'), ctx);
vm.runInContext(readFileSync(new URL('../src/locked/js/roads.js', import.meta.url), 'utf8'), ctx);
const { ROAD } = ctx, R = ctx.window.CAIRN_ROADS, K = R.keys;
ROAD.take(JSON.parse(readFileSync(new URL('../site/data/roads.json', import.meta.url), 'utf8')));
const gap = (a, b) => Math.hypot((a[0] - b[0]) * Math.cos(a[1] * Math.PI / 180), a[1] - b[1]) * 111195;
const long = (L) => L.reduce((s, p, i) => i ? s + gap(p, L[i - 1]) : 0, 0);
const placeAt = Object.fromEntries([['BASE', [D.base.lon, D.base.lat]]].concat(D.districts.map((d) => [d.key, [d.lon, d.lat]])));

test('roads: match the road service they were built from, to the second and the metre', () => {
  const { trips } = JSON.parse(readFileSync(new URL('./roads-reference.json', import.meta.url), 'utf8')); assert.ok(trips.length > 600);
  trips.forEach(([a, b, s, m]) => { const W = ROAD.way(a, b); assert.ok(W && Math.abs(W.s - s) <= 7 && Math.abs(W.m - m) <= 125, `${a} to ${b}: ${W && W.s.toFixed(0)} s, ${W && W.m.toFixed(0)} m, service ${s} s, ${m} m`); });
});
test('roads: the place table is the route finder\'s own answer, and every place and vehicle can be reached both ways', () => {
  assert.equal(K.length, D.districts.length + 1);
  K.forEach((a, i) => K.forEach((b, j) => { if (a === b) return; const W = ROAD.way(a, b); assert.equal(R.s[i][j], Math.round(W.s), a + b); assert.equal(R.m[i][j], Math.round(W.m), a + b); assert.ok(Math.abs(R.s[i][j] - R.s[j][i]) < 300, `${a} and ${b}: there and back differ by ${R.s[i][j] - R.s[j][i]} s`); }));
  D.assets.forEach((a) => { ['BASE', D.clientById[a.clientId].districtKey].forEach((k) => { const W = ROAD.way(k, a.id), B = ROAD.way(a.id, k); assert.ok(W && B && isFinite(W.s) && isFinite(B.s), a.id); }); });
});
test('roads: no ferry is ever used, and the trips that needed one now go round by road', () => {
  assert.ok(!R.names.some((n) => /mallaig - armadale|ferry \(|cromarty - /i.test(n)));
  const min = (a, b) => ROAD.way(a, b).s / 60;
  assert.ok(min('IV11', 'IV20') > 45, 'Cromarty to Fearn goes by the Cromarty Bridge'); assert.ok(min('IV51', 'PH41') > 190, 'Portree to Mallaig goes by the Skye Bridge');
});
test('roads: every vehicle stands within 60 m of the road, none on top of another', () => {
  const seen = {};
  D.assets.forEach((a) => { const p = ROAD.line(ROAD.way('BASE', a.id), 0, 1).pop(), d = gap(p, [a.lon, a.lat]); assert.ok(d <= 61, `${a.id} is ${d.toFixed(0)} m from the road`); const k = a.lon.toFixed(5) + a.lat.toFixed(5); assert.ok(!seen[k], a.id + ' and ' + seen[k]); seen[k] = a.id; });
});
test('roads: a line starts and ends where it should, never breaks, and is as long as the miles say', () => {
  K.forEach((a, i) => K.forEach((b, j) => {
    if (a === b || (i + j) % 3) return; const W = ROAD.way(a, b), L = ROAD.line(W, 0, 1);
    assert.ok(gap(L[0], placeAt[a]) < 160 && gap(L[L.length - 1], placeAt[b]) < 160, `${a} to ${b} ends in the right place`);
    const len = long(L); assert.ok(Math.abs(len - W.m) < Math.max(60, W.m * 0.012), `${a} to ${b}: line ${len.toFixed(0)} m, road ${W.m.toFixed(0)} m`);
    L.forEach((p, n) => { if (n) assert.ok(gap(p, L[n - 1]) < 3500, `${a} to ${b} breaks at ${p}`); });
  }));
});
test('roads: a van moves along its road at a van\'s speed, and the parts of a trip add up to the whole', () => {
  [['BASE', 'IV51'], ['IV2', 'IV12'], ['KW1', 'BASE'], ['IV27T', 'IV27L'], ['PH33', 'IV63']].forEach(([a, b]) => {
    const W = ROAD.way(a, b); let prev = ROAD.where(W, 0), m0 = 0;
    for (let k = 1; k <= 400; k++) { const f = k / 400, p = ROAD.where(W, f), m = ROAD.metres(W, f), mph = (m - m0) / (W.s / 400) * 2.237; assert.ok(m >= m0 - 0.5 && mph < 62, `${a} to ${b} at ${f}: ${mph.toFixed(0)} mph`); assert.ok(gap(p, prev) <= W.s / 400 * 62 / 2.237 + 30, `${a} to ${b} jumps ${gap(p, prev).toFixed(0)} m at ${f}`); prev = p; m0 = m; }
    assert.ok(Math.abs(m0 - W.m) < 1); const h = long(ROAD.line(W, 0, 0.4)) + long(ROAD.line(W, 0.4, 1)); assert.ok(Math.abs(h - long(ROAD.line(W, 0, 1))) < 2);
    const back = ROAD.line(W, 0.7, 0.2), fwd = ROAD.line(W, 0.2, 0.7); assert.deepEqual(back.slice().reverse(), fwd);
  });
});
test('roads: from the middle of a road a van is never sent the long way, and never through a turn that is not allowed', () => {
  let s = 5; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, pick = (L) => L[Math.floor(rnd() * L.length)];
  let sooner = 0;
  for (let n = 0; n < 400; n++) {
    const a = pick(K), b = pick(K), v = pick(D.assets).id; if (a === b) continue; const W = ROAD.way(a, b), f = 0.05 + 0.9 * rnd(), X = ROAD.way(ROAD.spot(W, f), v);
    const on = W.s * (1 - f) + ROAD.way(b, v).s; assert.ok(X.s <= on + 90, `${a} to ${b} at ${f.toFixed(2)}, call at ${v}: ${X.s.toFixed(0)} s, by the far end ${on.toFixed(0)} s`);
    if (X.s < Math.min(on, W.s * f + ROAD.way(a, v).s) - 60) sooner++;
    assert.ok(gap(ROAD.line(X, 0, 1)[0], ROAD.where(W, f)) < 2, 'sets off from where it is');
  }
  assert.ok(sooner > 20, 'turning off part-way is quicker than going to either end: ' + sooner);
});
