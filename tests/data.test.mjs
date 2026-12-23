// Data generator checks: scale, determinism, made-up-only rules, dates and UK rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCairn } from './load-data.mjs';

const { CAIRN, html } = loadCairn();
const D = CAIRN.data;

test('scale matches the brief: 73 clients, roughly 400-600 assets', () => {
  assert.equal(D.clients.length, 73);
  assert.ok(D.assets.length >= 400 && D.assets.length <= 600, `assets ${D.assets.length}`);
  const types = new Set(D.assets.map((a) => a.cls));
  for (const k of ['HGV', 'LCV', 'AGRI', 'PLANT']) assert.ok(types.has(k), `missing ${k}`);
});

test('generator is deterministic (same seed, same data)', () => {
  const again = CAIRN.build();
  const sig = (d) => JSON.stringify([d.totals, d.assets.map((a) => a.ident + a.useAtToday), d.tyres.map((t) => t.dot + t.readings.map((r) => r.tread.join()).join('|'))]);
  assert.equal(sig(again), sig(D));
});

test('registrations look like UK plates, are unique, and carry a Q so none can be real', () => {
  const regs = D.assets.filter((a) => a.reg).map((a) => a.reg).concat(D.prospects.flatMap((p) => p.vehicles.map((v) => v.reg)));
  assert.equal(new Set(regs).size, regs.length);
  for (const r of regs) assert.match(r, /^[A-Y]{2}\d{2} (?=[A-Z]*Q)[A-HJ-Y]{3}$/);
  for (const a of D.assets.filter((x) => x.type === 'trailer')) assert.match(a.ident, /^C(?=\d*Q)[\dQ]{6}$/);
});

test('every client sits in a real IV, KW or PH district', () => {
  for (const c of D.clients) assert.match(c.district, /^(IV|KW|PH)\d{1,2}$/);
});

test('HTS records start when HTS opened (Oct 2026) and never pass the demo date', () => {
  for (const t of D.tyres) for (const r of t.readings) {
    assert.ok(r.day >= D.meta.openedDay && r.day < D.meta.todayDay, `${t.id} ${r.date}`);
  }
  for (const c of D.clients) assert.ok(c.joined >= D.meta.opened && c.joined <= D.meta.today);
});

test('tread limits follow UK rules by vehicle class', () => {
  for (const t of D.tyres) {
    const a = D.assetById[t.assetId];
    if (a.cls === 'HGV' || a.cls === 'TRL') assert.equal(t.legalMm, 1.0);
    if (a.cls === 'LCV') assert.equal(t.legalMm, 1.6);
  }
});

test('road assets forecast by miles, tractors and telehandlers by engine hours', () => {
  for (const a of D.assets) assert.equal(a.basis, a.cls === 'AGRI' || a.cls === 'PLANT' ? 'hours' : 'miles');
});

test('every fitting by HTS carries a torque value and a re-torque record or open follow-up', () => {
  assert.ok(D.fittings.length > 0);
  for (const f of D.fittings) {
    assert.ok(f.torqueNm > 0);
    assert.ok(f.retorque === null || f.retorque.nm > 0);
    if (f.retorque && /standing/.test(f.retorque.method)) assert.equal(f.retorque.date, f.date, 'a check after 30 min standing is made the same day');
    if (f.retorque && /miles/.test(f.retorque.method)) assert.notEqual(D.assetById[f.assetId].basis, 'hours', 'no miles on a vehicle that counts hours');
  }
});

test('pressure is kept as found and as left, and the operator safety inspection is separate from the HTS tyre check', () => {
  for (const t of D.tyres) for (const r of t.readings) assert.ok(r.psiSet >= r.psi && r.psiSet >= t.targetPsi, t.id);
  for (const a of D.assets) { assert.equal(!!a.safety, a.cls === 'HGV' || a.cls === 'TRL', a.ident); if (a.safety) assert.ok(a.safety.due > D.meta.today); }
});

test('no real HTS staff names anywhere in the page', () => {
  for (const name of ['Jordan Macdonald', 'Ashleigh Ross', 'Martin Murphy', 'Shane Macfarlane', 'Chris Mackay', 'George Cosgrove']) {
    assert.ok(!html.includes(name), `found ${name}`);
  }
});

test('no API keys or live DVSA calls in the page', () => {
  assert.ok(!/x-api-key|apikey=|api_key/i.test(html));
  assert.ok(!/history\.mot\.api\.gov\.uk|beta\.check-mot/i.test(html));
});

test('only services HTS offers: no retreads, regrooving or casing trade; old tyres go for recycling; cars are in the mix', () => {
  const text = JSON.stringify(D);
  assert.ok(!/retread|regroov/i.test(text), 'retread or regroove in the data');
  for (const t of D.tyres.filter((x) => x.status === 'removed')) assert.match(t.casing, /recycling/);
  const cars = D.assets.filter((a) => a.type === 'car');
  assert.ok(cars.length >= 3, 'cars in the fleet mix');
  for (const a of cars) for (const id of a.tyreIds) assert.equal(D.tyreById[id].legalMm, 1.6);
  const page = html.replace(/<style[\s\S]*?<\/style>/g, '');
  assert.ok(!/retread|regroov/i.test(page), 'retread or regroove in the page');
});

test('the made-up records hold together on any day the demo is opened', () => {
  for (const day of ['2026-12-22', '2026-12-26', '2027-01-01', '2027-02-28', '2027-06-14', '2027-12-06']) {
    const D = loadCairn(day + 'T10:00').CAIRN.data, U = D.util;
    assert.equal(D.meta.today, day); assert.equal(D.clients.length, 73);
    D.visits.forEach((v) => assert.ok(v.date < day && v.date >= D.meta.opened, day + ': visit on ' + v.date));
    D.callouts.forEach((c) => assert.ok(c.date < day, day + ': callout on ' + c.date));
    D.visits.forEach((v) => assert.ok(U.workday(U.day(v.date)), day + ': no planned visit on a day the workshop is shut (' + v.date + ')'));
    D.tyres.forEach((t) => t.readings.forEach((r) => assert.ok(Math.min(...r.tread) >= 0, 'tread is never below zero')));
  }
  assert.equal(loadCairn('2026-11-02T10:00').CAIRN.data.meta.today, '2026-12-14', 'never earlier than the first day the demo has records for');
});
