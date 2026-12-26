// Browser click-through: every built section loads without console errors at phone and desktop size,
// in both design directions, and passes an automated WCAG 2.2 AA scan (axe-core).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { startServer } from './server.mjs';
import { chromium, prepareContext, isRealError } from './browser.mjs';

const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const SIZES = [
  { name: 'phone', viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true },
  { name: 'desktop', viewport: { width: 1440, height: 900 } }
];

async function withPage(fn, opts = {}) {
  const { srv, url } = await startServer();
  const browser = await chromium.launch();
  try {
    for (const s of SIZES) {
      for (const dir of opts.dirs || ['firth']) {
        const ctx = await browser.newContext(s);
        await prepareContext(ctx);
        await ctx.addInitScript((d) => { try { localStorage.setItem('cairn-direction', d); } catch (e) {} }, dir);
        const page = await ctx.newPage();
        const errors = [];
        page.on('console', (m) => { if (m.type() === 'error' && isRealError(m.text())) errors.push(m.text()); });
        page.on('pageerror', (e) => errors.push(e.message));
        await fn(page, url, `${s.name}/${dir}`);
        assert.deepEqual(errors, [], `${s.name}/${dir} console errors`);
        await ctx.close();
      }
    }
  } finally { await browser.close(); srv.close(); }
}

async function axeScan(page, label) {
  // let entrance fades finish: mid-fade text is partly transparent and would be measured at the wrong contrast
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect && a.timeline === document.timeline && a.effect.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
  await page.addScriptTag({ content: AXE });
  const res = await page.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] });
    return r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
  });
  assert.deepEqual(res, [], `${label} axe violations`);
}

test('fleet register: actions, filters, palette, client sheet; no errors; WCAG AA scan', async () => {
  await withPage(async (page, url, label) => {
    await page.goto(url + '/#/register');
    await page.waitForSelector('#clientRows .crow');
    const facts = await page.evaluate(() => ({ red: CAIRN.facts.redAssets.length, clients: CAIRN.data.clients.length }));
    assert.equal((await page.textContent('[data-why="need-now"]')).trim(), String(facts.red));
    assert.equal(await page.$$eval('#clientRows .crow', (r) => r.length), facts.clients);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 0, `${label} horizontal overflow ${overflow}px`);
    // Every number explains itself
    await page.click('[data-why="on-schedule"]');
    await page.waitForSelector('#whyDialog[open]');
    assert.match(await page.textContent('#whyBody'), /operator licence/);
    await page.keyboard.press('Escape');
    // Show vehicles for an issue filters the list
    await page.click('[data-issue="steer10"]');
    await page.waitForTimeout(800); // smooth scroll to the list
    const n = await page.$$eval('#clientRows .crow', (r) => r.length);
    assert.ok(n >= 1 && n < facts.clients);
    await page.click('#clearIssue');
    // Palette finds a vehicle by registration and opens its client
    const reg = await page.evaluate(() => CAIRN.data.assets.find((a) => a.reg).reg);
    await page.keyboard.press('Control+k');
    await page.waitForSelector('#palette[open]');
    await page.fill('#paletteInput', reg.replace(' ', '').toLowerCase());
    await page.keyboard.press('Enter');
    await page.waitForSelector('#clientDialog[open] .asset-card.hl');
    await page.keyboard.press('Escape');
    await axeScan(page, label);
  }, { dirs: ['firth', 'granite'] });
});

test('live postcode map: stage renders, colours match the facts, panels are accessible', async () => {
  await withPage(async (page, url, label) => {
    await page.goto(url + '/#/map');
    await page.waitForFunction(() => window.CAIRN_MAP && window.CAIRN_MAP.loaded() && !document.getElementById('mapLoading'), null, { timeout: 60000 });
    const counts = await page.evaluate(() => {
      const f = window.CAIRN_MAP.getSource('assets')._data.features;
      return { red: f.filter((x) => x.properties.level === 'red').length, total: f.length, factsRed: CAIRN.facts.redAssets.length, assets: CAIRN.data.assets.length };
    });
    assert.equal(counts.total, counts.assets);
    assert.equal(counts.red, counts.factsRed);
    // The same figure appears on the map chip and on the register hero
    assert.equal((await page.textContent('.cr-strip [data-why="m-red"]')).trim(), String(counts.factsRed));
    await axeScan(page, label);
  });
});

test('map data engine: packs load lazily, every road tier decodes, elevation never blank, canvas fallback draws streets', async () => {
  await withPage(async (page, url, label) => {
    await page.goto(url + '/#/map');
    await page.waitForFunction(() => window.CAIRN_MAP && window.CAIRN_MAP.loaded(), null, { timeout: 60000 });
    const r = await page.evaluate(async () => {
      const { data: MAPDATA, decode: decodeMVT, dem: DEMTILE } = CAIRN.map;
      const idx = await MAPDATA.index();
      const base = CAIRN.data.base, z = 14, n = 2 ** z;
      const x = Math.floor((base.lon + 180) / 360 * n), lr = base.lat * Math.PI / 180;
      const y = Math.floor((1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2 * n);
      const yard = decodeMVT(await MAPDATA.tile('v', z, x, y));
      const over = decodeMVT(await MAPDATA.tile('v', 7, 62, 38).then((b) => b || new Uint8Array(0)));
      const dem = await DEMTILE.get(11, x >> 3, y >> 3);
      const outside = await DEMTILE.get(10, 495, 300);   // beyond the detailed region: upsampled from the overview
      const sea = await DEMTILE.get(11, 1006, 607);       // open Moray Firth: flat sea tile
      return { packs: idx.packs.length, layers: idx.layers, yardLayers: Object.keys(yard), overLayers: Object.keys(over),
        dem: dem.byteLength, outside: outside.byteLength, sea: sea.byteLength };
    });
    assert.ok(r.packs > 100, label + ' packs listed');
    assert.ok(r.yardLayers.includes('land'), label + ' yard tile has crisp coast/land');
    assert.ok(r.layers.includes('road') && r.layers.includes('contour'), label + ' road and contour layers built');
    assert.ok(r.dem > 500 && r.outside > 500 && r.sea > 100, label + ' elevation tiles always returned');
    // the 3D style carries every road tier with its own zoom range
    const tiers = await page.evaluate(() => ['road-t1', 'road-t2', 'road-t3', 'road-t4', 'road-track', 'road-name', 'road-shield'].filter((id) => window.CAIRN_MAP.getLayer(id)).length);
    assert.equal(tiers, 7, label + ' road tier layers present');
  });
});

test('2D canvas map (no WebGL): draws land, roads and vehicles and responds to zoom', async () => {
  const { srv, url } = await startServer();
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await prepareContext(ctx);
    await ctx.addInitScript(() => { try { localStorage.setItem('cairn-mapengine', 'canvas'); } catch (e) {} });
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && isRealError(m.text())) errors.push(m.text()); });
    await page.goto(url + '/#/map');
    await page.waitForFunction(() => !!window.CAIRN_FLAT, null, { timeout: 15000 });
    await page.click('[data-vc-close]'); await page.waitForTimeout(1500); // closing the decision takes the map home first
    await page.evaluate(() => window.CAIRN_FLAT.jumpTo(CAIRN.data.base.lon, CAIRN.data.base.lat, 12));
    await page.waitForTimeout(1500);
    const painted = await page.evaluate(() => {
      const c = document.querySelector('.flat-cv'), x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data, seen = new Set();
      for (let i = 0; i < d.length; i += 4 * 97) seen.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4));
      return seen.size;
    });
    assert.ok(painted > 6, 'canvas map paints more than a flat colour');
    await page.click('.flat-zoom [data-fz="1"]');
    const z = await page.evaluate(() => window.CAIRN_FLAT.view().zoom);
    assert.ok(z > 12.5, 'zoom button zooms in');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); srv.close(); }
});

/* reads every tyre and the meter on the vehicle showing, the way a technician would */
async function readVehicle(page) {
  await page.evaluate(() => { const q = (s) => document.querySelector(s); for (let i = q('.fm-twin').querySelectorAll('.ad-tyre').length; i > 0; i--) { q('[data-all="6"]').click(); q('[data-found]').click(); q('[data-cond="Good"]').click(); q('#fmNext').click(); } });
  if (await page.$('#fmUse')) await page.evaluate(() => { const last = +document.querySelector('.fm-meter label small').textContent.replace(/ on .*/, '').replace(/\D/g, '') || 1000, u = document.querySelector('#fmUse'); u.value = String(last + 5); u.dispatchEvent(new Event('change')); });
}

test('tablet: an unmeasured tyre can never be signed off', async () => {
  await withPage(async (page, url, label) => {
    await page.goto(url + '/#/inspect'); await page.evaluate(() => { localStorage.removeItem('cairn-fit'); localStorage.removeItem('cairn-queue'); }); await page.reload(); await page.waitForSelector('#tbStart'); await page.click('#tbStart');
    for (const b of await page.$$('[data-ck]')) await page.click(`[data-ck="${await b.getAttribute('data-ck')}"]`);
    await page.click('#tbSafeGo');
    assert.deepEqual(await page.$$eval('.fm-tread .fm-v, #fmP, #fmS', (l) => l.map((x) => x.textContent.replace(/\s/g, ''))), ['–mm', '–mm', '–mm', '–psi', '–psi'], label + ' readings start blank');
    assert.equal(await page.$('[data-cond][aria-pressed="true"]'), null, label + ' no condition chosen for them');
    for (let i = 0; i < 14; i++) await page.$eval('#fmFinish', (b) => b.click());
    assert.equal(await page.$('#tbSigner'), null, label + ' pressing Finish does not reach the signature');
    assert.match(await page.textContent('.fm-warn'), /no reading yet/);
    await page.$eval('#fmNext', (b) => b.click()); assert.match(await page.textContent('.fm-warn'), /Not saved yet/);
    // found low, left at target: both are kept
    await page.evaluate(() => { document.querySelector('[data-all="6"]').click(); document.querySelector('[data-found]').click(); for (let i = 0; i < 20; i++) document.querySelector('[data-psi="-1"]').click(); document.querySelector('[data-setto]').click(); });
    const psi = await page.evaluate(() => [parseInt(document.querySelector('#fmP').textContent, 10), parseInt(document.querySelector('#fmS').textContent, 10)]);
    assert.equal(psi[1] - psi[0], 20, label + ' found and left are separate figures'); assert.match(await page.textContent('.fm-rules'), /Found under-inflated/);
    await page.evaluate(() => { document.querySelector('[data-cond="Good"]').click(); document.querySelector('#fmNext').click(); });
    // one tyre cannot be reached: it needs a reason, and the sign-off says so
    await page.evaluate(() => document.querySelector('[data-skip="No safe access"]').click());
    await page.evaluate(() => { const q = (s) => document.querySelector(s); for (let i = q('.fm-twin').querySelectorAll('.ad-tyre').length - 2; i > 0; i--) { q('[data-all="6"]').click(); q('[data-found]').click(); q('[data-cond="Good"]').click(); q('#fmNext').click(); } q('#fmFinish').click(); });
    if (await page.$('#fmUse')) {
      assert.match(await page.textContent('.fm-warn'), /missing/, label + ' asks for the meter');
      await page.evaluate(() => { const u = document.querySelector('#fmUse'); u.value = '1'; u.dispatchEvent(new Event('change')); }); assert.match(await page.textContent('#fmUseSay'), /Lower than/);
      await page.$eval('#fmUnread', (b) => b.click()); await page.$eval('#fmFinish', (b) => b.click());
    }
    let guard = 0; while (!(await page.$('#tbSigner')) && guard++ < 12) { await readVehicle(page); await page.$eval('#fmFinish', (b) => b.click()); }
    assert.match(await page.textContent('.tb-sum'), /not checked: no safe access/); assert.match(await page.textContent('.tb-sum'), /Could not read/);
  });
});

test('monthly report prints every reading it promises and names every vehicle HTS did not check', async () => {
  await withPage(async (page, url, label) => {
    await page.goto(url + '/#/portal'); await page.waitForSelector('#ptReport'); await page.$eval('#ptReport', (b) => b.click()); await page.waitForSelector('#repDoc');
    const r = await page.evaluate(() => { const D = CAIRN.data, c = D.clientById.C001, V = D.visits.filter((v) => v.clientId === 'C001' && v.date.startsWith('2026-11')); const doc = document.querySelector('#repDoc').textContent; return { rows: document.querySelectorAll('.rep-read tbody tr').length, want: V.reduce((s, v) => s + v.readings.length, 0), missing: c.assetIds.map((i) => D.assetById[i]).filter((a) => !V.some((v) => v.assetId === a.id)).filter((a) => !document.querySelector('.rep-missed').textContent.includes(a.ident)).length, meter: V.every((v) => D.assetById[v.assetId].cls === 'TRL' || doc.includes(v.use.toLocaleString('en-GB'))) }; });
    assert.equal(r.rows, r.want, label + ' a row for every tyre read'); assert.equal(r.missing, 0, label + ' every vehicle not checked is named'); assert.ok(r.meter, label + ' mileage printed');
    assert.ok(!/ready for the road/i.test(await page.textContent('body')), label + ' never says ready for the road');
  });
});

test('free audit asks a sole trader first', async () => {
  await withPage(async (page, url, label) => {
    await page.goto(url + '/#/check'); await page.waitForSelector('[data-p="PR2"]'); await page.$eval('[data-p="PR2"]', (b) => b.click()); await page.waitForSelector('#ckPerm:not([hidden])');
    await page.$eval('#ckRun', (b) => b.click()); assert.match(await page.textContent('#ckNote'), /Ask first/); assert.equal(await page.$('.ck-res'), null, label + ' nothing read without a yes');
    await page.evaluate(() => { document.querySelector('#ckYes').click(); document.querySelector('#ckRun').click(); }); await page.waitForSelector('#ckAudit', { timeout: 15000 }); await page.$eval('#ckAudit', (b) => b.click());
    assert.match(await page.textContent('.rep-lede'), /permission for this check, recorded on/);
  });
});

test('fitter tablet: safety check, inspection, sign-off offline, then sync', async () => {
  await withPage(async (page, url, label) => {
    await page.goto(url + '/#/inspect');
    await page.evaluate(() => { localStorage.removeItem('cairn-fit'); localStorage.removeItem('cairn-queue'); });
    await page.reload(); await page.waitForSelector('#tbStart');
    await page.click('#tbSig');
    assert.equal(await page.getAttribute('.tb-net', 'data-s'), 'off', label + ' offline badge');
    await page.click('#tbStart');
    assert.ok(await page.$('#tbSafeGo[disabled]'), label + ' vehicles locked until every check is ticked');
    for (const b of await page.$$('[data-ck]')) await page.click(`[data-ck="${await b.getAttribute('data-ck')}"]`);
    await page.click('#tbSafeGo');
    // tap through each vehicle (DOM click: the phone tab bar may sit over the button at the scroll edge)
    let guard = 0; while (!(await page.$('#tbSigner')) && guard++ < 12) { await readVehicle(page); await page.$eval('#fmFinish', (b) => b.click()); }
    await page.fill('#tbSigner', 'Test Signer');
    await page.$eval('#tbDone', (b) => b.click());
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('cairn-queue')).filter((x) => x.pending && x.record).length);
    assert.ok(stored > 0, label + ' signed-off inspections stored on the tablet');
    assert.match(await page.textContent('.tb-flash'), /saved on this device/);
    await page.click('#tbSig');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('cairn-queue')).filter((x) => x.pending).length), 0, label + ' all synced');
    await axeScan(page, label + ' tablet');
  });
});

test('control room: strip, callout assignment, layers, vans card', async () => {
  await withPage(async (page, url, label) => {
    await page.goto(url + '/#/map');
    await page.evaluate(() => localStorage.removeItem('cairn-assign'));
    await page.reload(); await page.waitForSelector('.callcard [data-send]');
    // the waiting callout opens by itself with the answer first, and looking at another van changes the answer, the button and the road
    const says = (await page.textContent('#ccAns')).trim(), first = await page.getAttribute('.callcard [data-send]', 'data-send');
    assert.match(says, /^Van \d can be there at \d\d:\d\d/, label + ' the answer comes first');
    const other = await page.getAttribute(`[data-pick]:not([data-pick="${first}"])`, 'data-pick');
    await page.click(`[data-pick="${other}"]`);
    assert.equal(await page.getAttribute(`[data-pick="${other}"]`, 'aria-pressed'), 'true');
    assert.equal(await page.getAttribute('.callcard [data-send]', 'data-send'), other, label + ' the button follows the van being looked at');
    assert.notEqual((await page.textContent('#ccAns')).trim(), says);
    await page.click('[data-pick="V2"]');
    await page.click('[data-send="V2"]');
    assert.match(await page.textContent('#ccWhy'), /Sent to Van 2/);
    assert.match(await page.textContent('#cqCalls'), /Assigned to Van 2/, label + ' callout assigned');
    assert.equal((await page.textContent('.crs-k[data-alert] b')).trim(), '0', label + ' no callouts waiting');
    await page.click('[data-vc-close]');
    await page.click('#crLyrBtn');
    await page.check('[data-layer="signal"]');
    await page.waitForFunction(() => document.querySelector('#crLegend').textContent.includes('Ofcom'), null, { timeout: 8000 });
    await page.click('#crLyrBtn');
    await axeScan(page, label + ' control room');
  });
});

test('route planner: continuous van days, callout inserted where the van is, earliest arrival suggested, detour rule', async () => {
  const { srv, url } = await startServer();
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext(); await prepareContext(ctx);
    const page = await ctx.newPage();
    await page.goto(url + '/#/pitch');
    const r = await page.evaluate(async () => {
      const C = window.CAIRN; localStorage.removeItem('cairn-assign'); localStorage.removeItem('cairn-join'); C.OPS.reset();
      await C.ROAD.load().catch(() => {});
      const O = C.OPS.get(), call = O.openCall, S = C.OPS.suggest(call, call.dispatched);
      const days = (OO) => OO.vans.map((v) => {
        let t = 7 * 60, gaps = 0, jumps = 0, prev = null;
        v.tl.segs.forEach((g) => { if (Math.abs(g.t0 - t) > 0.05 || g.t1 < g.t0 - 0.01) gaps++; t = g.t1; });
        if (Math.abs(t - v.back) > 0.05) gaps++;
        for (let m = 420; m <= 1080; m++) { const q = C.OPS.vanAt(v, m); if (prev && Math.hypot((q.lon - prev.lon) * 31, (q.lat - prev.lat) * 69) > 3.5) jumps++; prev = q; }
        return { gaps, jumps };
      });
      const before = days(O);
      const sorted = S.every((x, i) => !i || x.arrive >= S[i - 1].arrive - 10);
      localStorage.setItem('cairn-assign', JSON.stringify({ [call.id]: S[0].v.id })); C.OPS.reset();
      const O1 = C.OPS.get(), v1 = O1.vans.find((v) => v.id === S[0].v.id), cj = v1.jobs.find((j) => j.kind === 'callout');
      const after = days(O1);
      const sig = (L) => L.map((x) => [x.v.id, Math.round(x.arrive), Math.round(x.back), x.deferred.length, x.why].join('|')).join(' ; ');
      const same = sig(S) === sig(C.OPS.suggest(call, call.dispatched));
      const joins = C.data.assets.map((a) => C.OPS.joinOption(a)).filter((j) => j && !j.on);
      localStorage.removeItem('cairn-assign'); C.OPS.reset();
      return { before, after, sorted, same, arrive: S[0].arrive, cjStart: cj.start, back: v1.back, sBack: S[0].back, maxBack: 16 * 60 + 30,
        joinsOk: joins.every((j) => j.add < 10 && j.back <= 16 * 60 + 30), nJoins: joins.length, others: O1.vans.filter((v) => v !== v1).every((v) => !v.jobs.some((j) => j.kind === 'callout')) };
    });
    r.before.concat(r.after).forEach((d) => { assert.equal(d.gaps, 0, 'timeline has no gaps or overlaps'); assert.equal(d.jumps, 0, 'vans never jump'); });
    assert.ok(r.sorted, 'suggestions ordered by arrival');
    assert.ok(r.same, 'suggestions read the same before and after assigning');
    assert.ok(Math.abs(r.cjStart - r.arrive) < 0.5, 'callout arrives when the suggestion said');
    assert.ok(Math.abs(r.back - r.sBack) < 0.5, 'van back when the suggestion said');
    assert.ok(r.back <= r.maxBack + 0.5, 'day kept to 30 minutes after closing by moving the last stops to tomorrow');
    assert.ok(r.joinsOk, 'joins respect the 10-minute detour and 16:30 limits');
    assert.ok(r.others, 'callout only on the assigned van');
    // every van count, every hour, a spread of vehicles: no gaps, no lost vehicles, arrival as promised
    const sw = await page.evaluate(() => {
      const C = window.CAIRN, res = { cases: 0, gaps: 0, lost: 0, late: 0, order: 0 };
      const assets = C.data.assets.filter((a, i) => i % 37 === 0);
      for (const nv of [1, 2, 3, 4]) {
        C.setVans(nv);
        for (const a of assets) {
          const call = { id: 'T', asset: a, clientId: a.clientId, district: C.districtOf(a), problem: 'Puncture', where: 'Yard' };
          for (let t = 420; t <= 960; t += 60) {
            const S = C.OPS.suggest(call, t);
            for (let i = 1; i < S.length; i++) if (S[i].arrive < S[i - 1].arrive - 10.01) res.order++;
            for (const s of S) {
              res.cases++;
              const stops = s.v.baseStops.map((x) => ({ kind: x.kind, clientId: x.clientId, district: x.district, assets: x.assets }));
              const w = C.OPS.withCallout(stops, call, t);
              let tt = 420, home = true, bad = 0;
              w.segs.forEach((g) => { const idle = g.t0 > tt + 0.05 && home && g.from === 'BASE'; if ((Math.abs(g.t0 - tt) > 0.05 && !idle) || g.t1 < g.t0 - 0.01) bad++; tt = g.t1; home = g.type === 'drive' && g.to === 'BASE' && g.f1 === 1; });
              if (bad || Math.abs(tt - w.back) > 0.05) res.gaps++;
              const nIn = stops.reduce((n, x) => n + x.assets.length, 0), nOut = w.stops.filter((x) => x.kind !== 'callout').concat(w.deferred).reduce((n, x) => n + x.assets.length, 0);
              if (nOut + (w.alsoDue ? 1 : 0) !== nIn) res.lost++;
              const cs = w.stops.find((x) => x.kind === 'callout'); if (!cs || Math.abs(cs.start - s.arrive) > 0.5 || s.arrive < t - 0.01) res.late++;
            }
          }
        }
      }
      C.setVans(3);
      return res;
    });
    assert.ok(sw.cases > 500, 'enough planner cases checked');
    assert.deepEqual({ gaps: sw.gaps, lost: sw.lost, late: sw.late, order: sw.order }, { gaps: 0, lost: 0, late: 0, order: 0 }, 'planner holds for every van count and hour');
  } finally { await browser.close(); srv.close(); }
});

test('offline: after one visit the demo, road legs and signal data open with no network', async () => {
  const { srv, url } = await startServer();
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url + '/#/pitch');
    const cached = await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      for (let i = 0; i < 50; i++) {
        const keys = await caches.keys();
        for (const k of keys) { const c = await caches.open(k); if (await c.match('./data/roads.json') && await c.match('./data/signal.json')) return true; }
        await new Promise((r) => setTimeout(r, 200));
      }
      return false;
    });
    assert.ok(cached, 'road legs and signal data are cached on the first visit');
    await ctx.setOffline(true);
    await page.goto(url + '/#/map');
    await page.waitForSelector('#crStrip');
    const ok = await page.evaluate(async () => { const C = window.CAIRN; await C.ROAD.load(); return { legs: C.ROAD.ready, path: !!C.OPS.path(C.OPS.get().vans[0]), online: navigator.onLine }; });
    assert.equal(ok.online, false, 'browser is offline');
    assert.ok(ok.legs && ok.path, 'van routes draw from cached road legs');
    assert.deepEqual(errors, [], 'no page errors offline');
    await ctx.close();
  } finally { await browser.close(); srv.close(); }
});

test('callout dispatch: rules, ranked vans, dispatch reaches Live Operations and the fitter tablet, undo', async () => {
  await withPage(async (page, url, label) => {
    await page.goto(url + '/#/triage');
    await page.waitForSelector('#dxVerdict .dxv-v');
    assert.match(await page.textContent('#dxVerdict'), /Go now/);
    assert.ok((await page.textContent('#dxH')).length > 12, label + ' the heading says where the call is from');
    // it opens on the call Live Operations shows as waiting, at the time it came in, with the same first van and arrival
    const wait = await page.evaluate(() => { const C = window.CAIRN, c = C.OPS.get().openCall, x = C.OPS.suggest(c, c.dispatched)[0]; return { id: c.asset.id, ident: c.asset.ident, van: x.v.id, arrive: Math.round(x.arrive) }; });
    assert.equal(await page.inputValue('#trAsset'), wait.id, label + ' the waiting call is the one shown');
    const big = (await page.textContent('.dx-big')).trim().split(':');
    assert.equal(+big[0] * 60 + +big[1], wait.arrive, label + ' same arrival as Live Operations');
    assert.equal(await page.getAttribute('#dxGo', 'data-send'), wait.van, label + ' same van as Live Operations');
    // a live lane is a fixed safety rule
    await page.click('[data-where="unsafe"]');
    assert.match(await page.textContent('#dxVerdict'), /Safety rule applies/);
    await page.click('[data-where="safe"]');
    // the load: not asked yet counts as urgent and says so; pressing an answer sets it, pressing it again clears it
    assert.match(await page.textContent('#trLoad'), /time-critical/i, label + ' asks about the load');
    assert.equal(await page.locator('#trLoad [aria-pressed="true"]').count(), 0, label + ' the load starts unanswered');
    for (const v of ['rush', 'calm', 'none']) {
      await page.click(`#trLoad [data-load="${v}"]`);
      assert.equal(await page.getAttribute(`#trLoad [data-load="${v}"]`, 'aria-pressed'), 'true', label + ' load ' + v);
      if (v === 'rush') assert.match(await page.textContent('#dxVerdict'), /Go now/, label + ' a time-critical load goes now');
      await page.click(`#trLoad [data-load="${v}"]`);
      assert.equal(await page.locator('#trLoad [aria-pressed="true"]').count(), 0, label + ' pressed again, it clears');
    }
    // vans ranked by arrival, the best one first and highlighted
    const arr = await page.$$eval('.dxc .dxc-at', (b) => b.map((x) => x.textContent));
    assert.ok(arr.length >= 2, label + ' several vans timed');
    assert.deepEqual(arr, arr.slice().sort(), label + ' soonest first');
    const best = await page.getAttribute('.dxc.is-best', 'data-van');
    assert.equal((await page.textContent('.dx-big')).trim(), await page.textContent('.dxc.is-best .dxc-at'), label + ' the big time is the best van');
    assert.equal(await page.getAttribute('#dxGo', 'data-send'), best, label + ' the button sends the best van');
    await page.$eval('#dxGo', (b) => b.click());
    await page.waitForSelector('.dx-sent');
    assert.match(await page.textContent('.dx-sent'), /on its way|goes next, leaving about \d\d:\d\d/);
    const fitter = await page.evaluate((v) => window.CAIRN.OPS.get().vans.find((x) => x.id === v).fitter.id, best);
    // the control room shows it assigned, the fitter's tablet has the callout
    await page.goto(url + '/#/map');
    await page.waitForSelector('.cq-call', { state: 'attached' });
    assert.match(await page.textContent('.cq-call'), /Assigned/);
    await page.goto(url + '/#/inspect?f=' + fitter);
    await page.waitForSelector('.tb-job');
    assert.match(await page.textContent('#tbBody'), /Roadside callout/);
    // out of hours goes to the on-call fitter
    await page.goto(url + '/#/triage');
    await page.waitForSelector('.dx-sent');
    await page.click('#dxUndo');
    assert.equal(await page.locator('.dx-sent').count(), 0, 'undo clears the dispatch');
    await page.click('[data-qt="22:40"]');
    assert.match(await page.textContent('#dxMatchH'), /On-call technician|First van out/);
    await axeScan(page, label + ' callout dispatch');
  });
});

test('savings forecast: live figures, plan matrix, scenarios, client proposal', async () => {
  await withPage(async (page, url, label) => {
    await page.goto(url + '/#/savings');
    await page.waitForSelector('.sv-mx');
    const before = await page.textContent('#svKpis [data-why="sv-visits"]');
    await page.fill('#sv-HGV', '20'); await page.dispatchEvent('#sv-HGV', 'input');
    const after = await page.textContent('#svKpis [data-why="sv-visits"]');
    assert.notEqual(before, after, label + ' inspections follow the fleet size');
    // the three totals in the matrix match the bars
    const tot = await page.$$eval('.sv-tot td .why', (b) => b.map((x) => x.textContent));
    const bar = await page.$$eval('.sv-sv', (b) => b.map((x) => x.textContent));
    assert.deepEqual(tot, bar, label + ' matrix and bars agree');
    // the percentage under the headline belongs to the plan that is chosen, worked out again here from the totals on the cards
    const cardGBP = await page.$$eval('[data-plan]', (b) => Object.fromEntries(b.map((x) => [x.dataset.plan, +x.querySelector('.sv-sv').textContent.replace(/[^\d]/g, '')])));
    for (const plan of ['payg', 'managed', 'full']) {
      await page.click(`[data-plan="${plan}"]`);
      const text = (await page.$$eval('#svKpis .statline > span', (x) => x.map((e) => e.textContent))).join(' | '), m = text.match(/(\d+)% (less|more) than (pay as you go|a managed contract|full outsourcing)/);
      const other = m && { 'pay as you go': 'payg', 'a managed contract': 'managed', 'full outsourcing': 'full' }[m[3]];
      if (!m) { assert.match(text, /about the same as/, label + ' ' + plan); continue; }
      assert.notEqual(other, plan, label + ' never compares a plan with itself');
      assert.equal(m[2], cardGBP[plan] <= cardGBP[other] ? 'less' : 'more', `${label} ${plan} direction`);
      assert.ok(Math.abs(+m[1] - Math.abs(cardGBP[plan] - cardGBP[other]) / cardGBP[other] * 100) <= 0.51, `${label} ${plan} percentage`);
    }
    await page.click('[data-plan="managed"]');
    await page.fill('#svName', 'Test Haulage'); await page.dispatchEvent('#svName', 'input');
    await page.click('#svSave');
    assert.match(await page.textContent('#svScen'), /Test Haulage/);
    await page.click('#svProp');
    await page.waitForSelector('#propDoc');
    assert.match(await page.textContent('#propDoc'), /Test Haulage/);
    assert.match(await page.textContent('#propDoc'), /Not a quote/);
    await page.click('#propClose');
    await page.fill('#sv-HGV', '10'); await page.dispatchEvent('#sv-HGV', 'input');
    await page.evaluate(() => { localStorage.removeItem('cairn-sav-scen'); });
    await axeScan(page, label + ' savings');
  });
});

test('every section opens without errors and passes the WCAG AA scan', async () => {
  await withPage(async (page, url, label) => {
    for (const r of ['#/pitch', '#/check', '#/portal', '#/savings', '#/register', '#/map', '#/inspect', '#/triage', '#/dashboard']) {
      await page.goto(url + '/' + r);
      await page.waitForTimeout(700);
      const h = await page.$('main h1, main h2');
      assert.ok(h, label + ' ' + r + ' has a heading');
      await axeScan(page, label + ' ' + r);
    }
  });
});

test('interaction: buttons answer a mouse and sink on press, van cards drive the dispatch map', async () => {
  const { srv, url } = await startServer();
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await prepareContext(ctx);
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url + '/#/check'); await page.waitForSelector('#ckRun');
    const run = page.locator('#ckRun'), look = () => run.evaluate((e) => ({ t: getComputedStyle(e).transform, bg: getComputedStyle(e).backgroundColor }));
    const rest = await look(); assert.equal(rest.t, 'none', 'at rest');
    await run.hover(); await page.waitForTimeout(250); assert.notEqual((await look()).bg, rest.bg, 'brightens under the pointer');
    await page.mouse.down(); await page.waitForTimeout(180); assert.match((await look()).t, /matrix\(1, 0, 0, 1, 0, 1\)/, 'sinks on press'); await page.mouse.move(5, 5); await page.mouse.up();
    await page.goto(url + '/#/triage'); await page.waitForSelector('.dxc[data-van]');
    const second = page.locator('.dxc[data-van]').nth(1);
    await second.hover(); await page.waitForTimeout(150);
    assert.ok(await second.evaluate((e) => e.classList.contains('is-hover')), 'hovered van is marked for the map');
    await page.mouse.move(5, 5); await page.waitForTimeout(150);
    assert.equal(await page.locator('.dxc.is-hover').count(), 0, 'leaving clears it');
    assert.deepEqual(errors, []);
    await ctx.close();
    const touch = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await prepareContext(touch);
    const tp = await touch.newPage(); await tp.goto(url + '/#/check'); await tp.waitForSelector('#ckRun');
    await tp.locator('#ckRun').hover().catch(() => {}); await tp.waitForTimeout(250);
    assert.equal(await tp.locator('#ckRun').evaluate((e) => getComputedStyle(e).transform), 'none', 'no hover lift on touch');
    await touch.close();
  } finally { await browser.close(); srv.close(); }
});

test('HTS-only flows: driver report reaches Callout Dispatch, fleet approves changes, laser alignment only on cars and vans, pressure source on the tablet', async () => {
  const { srv, url } = await startServer();
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await prepareContext(ctx);
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && isRealError(m.text())) errors.push(m.text()); });
    // driver report from the portal
    await page.goto(url + '/#/portal'); await page.waitForSelector('#ptDriver');
    await page.click('#ptDriver');
    const veh = await page.$eval('#drvVeh', (s) => s.options[1].value); await page.selectOption('#drvVeh', veh);
    await page.click('[data-dpb="Tyre blown"]'); await page.click('[data-dsafe="unsafe"]');
    await page.fill('#drvName', 'Test Driver'); await page.fill('#drvWhere', 'A9 lay-by north of Alness');
    await page.click('#drvForm button[type="submit"]');
    await page.waitForSelector('.dx-rep');
    assert.match(await page.textContent('.dx-rep'), /Test Driver.*A9 lay-by/);
    assert.equal(await page.$eval('#trAsset', (s) => s.value), veh, 'reported vehicle selected');
    assert.equal(await page.getAttribute('[data-pb="Tyre blown"]', 'aria-pressed'), 'true');
    assert.equal(await page.getAttribute('[data-where="unsafe"]', 'aria-pressed'), 'true');
    // approval in the portal, kept after reload, undone
    await page.goto(url + '/#/portal?c=C001'); await page.waitForSelector('.pt-cost');
    if (await page.$('#ptApproveGo')) {
      await page.click('#ptApproveGo'); await page.waitForSelector('#ptUnapprove');
      assert.match(await page.textContent('#ptApprove'), /Job drafted for your job system/);
      await page.reload(); await page.waitForSelector('#ptUnapprove');
      await page.click('#ptUnapprove'); await page.waitForSelector('#ptApproveGo');
    }
    // no service HTS does not offer, on any screen
    for (const r of ['#/pitch', '#/check', '#/portal', '#/savings', '#/register', '#/map', '#/inspect', '#/triage', '#/dashboard']) {
      await page.goto(url + '/' + r); await page.waitForTimeout(600);
      const txt = await page.evaluate(() => document.body.innerText);
      assert.ok(!/retread|regroov/i.test(txt), r + ' mentions retreads or regrooving');
    }
    // laser alignment offered only for cars and vans
    const bad = await page.evaluate(() => {
      const D = window.CAIRN.data; const out = [];
      for (const a of D.assets) { if (a.cls === 'LCV') continue; const h = window.CAIRN.alignOffer ? window.CAIRN.alignOffer(a) : ''; if (/Laser/.test(h)) out.push(a.ident); }
      return out;
    });
    assert.deepEqual(bad, []);
    await page.goto(url + '/#/dashboard'); await page.waitForTimeout(800);
    const dash = await page.evaluate(() => document.body.innerText);
    assert.ok(!/Retread/.test(dash));
    assert.ok(/Laser alignment with new tyres/.test(dash), 'alignment upsell listed');
    assert.ok(!/\b0 tyres due|within over|NaN|undefined/.test(dash), 'extra work wording');
    // tablet: pressure read by gauge or TPMS
    await page.goto(url + '/#/inspect'); await page.waitForSelector('#tbStart'); await page.click('#tbStart');
    const nCk = await page.$$eval('[data-ck]', (x) => x.length);
    for (let i = 0; i < nCk; i++) await page.click(`[data-ck="${i}"]`);
    await page.click('#tbSafeGo'); await page.waitForSelector('[data-src="tpms"]');
    await page.click('[data-src="tpms"]');
    assert.equal(await page.getAttribute('[data-src="tpms"]', 'aria-pressed'), 'true');
    assert.deepEqual(errors, []);
    await ctx.close();
  } finally { await browser.close(); srv.close(); }
});

test('motion and controls: count-up ends on the exact figure, charts switch, filters and export work, palette runs actions', async () => {
  await withPage(async (page, url, label) => {
    // lead figure: the page text is exact at every moment; the rolling copy is drawn and then removed
    await page.goto(url + '/#/dashboard');
    const lead = page.locator('.lead [data-count]');
    const t0 = (await lead.innerText()).trim();
    await page.waitForTimeout(1200);
    assert.equal((await lead.innerText()).trim(), t0, label + ' lead figure unchanged by the count-up');
    assert.equal(await page.$$eval('.is-counting', (x) => x.length), 0, label + ' count-up finished');
    // one mark for every job, planned above the line and callouts below, read with the arrow keys
    const jobs = await page.evaluate(() => ({ p: document.querySelectorAll('#pfM i.p').length, e: document.querySelectorAll('#pfM i.e').length, wp: window.CAIRN.data.jobs.filter((j) => j.kind === 'planned').length, we: window.CAIRN.data.callouts.length }));
    assert.equal(jobs.p, jobs.wp, label + ' a mark for each planned visit'); assert.equal(jobs.e, jobs.we, label + ' a mark for each callout');
    await page.focus('#pfM'); await page.keyboard.press('End'); assert.match(await page.textContent('#pfCap'), /visit to|Callout at/); assert.equal(await page.$$eval('#pfM i.on', (x) => x.length), 1);
    // the client list grows week by week and ends on today's number
    const grow = await page.evaluate(() => { const r = document.querySelector('#pfW'), c = document.querySelector('#pfC'), o = []; for (let i = 0; i <= +r.max; i++) { r.value = i; r.dispatchEvent(new Event('input', { bubbles: true })); o.push(+c.textContent); } return { o, n: window.CAIRN.data.clients.length }; });
    assert.ok(grow.o.every((v, i) => !i || v >= grow.o[i - 1]), label + ' clients never go down'); assert.equal(grow.o.at(-1), grow.n);
    // extra-work cards open
    const sum = page.locator('.up-more2 summary').first();
    if (await sum.count()) { await sum.click(); assert.equal(await page.$eval('.up-more2', (d) => d.open), true); }
    // Callout Dispatch: the filter and the table agree
    await page.goto(url + '/#/triage'); await page.waitForSelector('#dxRecent li');
    const all = await page.$$eval('#dxRecent li', (x) => x.length);
    await page.click('[data-cof="ooh"]'); const ooh = await page.$$eval('#dxRecent li', (x) => x.length);
    await page.click('[data-cof="day"]'); const day = await page.$$eval('#dxRecent li', (x) => x.length);
    assert.equal(ooh + day, all, label + ' out of hours plus working hours is every callout');
    assert.equal(await page.$$eval('#dxRecent li', (r) => r.every((x) => /Working hours/.test(x.textContent))), true);
    assert.ok(await page.$$eval('.dx-tl-mark', (x) => x.length) > 0, 'callout strip drawn');
    // Fleet Assessment: tyre watch filter and open all
    await page.goto(url + '/#/check'); await page.click('#ckRun'); await page.waitForSelector('#ckOpenAll', { timeout: 8000 });
    const total = await page.$$eval('.ck-row', (x) => x.length);
    const hi = await page.$$eval('.ck-row[data-w="red"]', (x) => x.length);
    await page.click('[data-ckf="red"]');
    assert.equal(await page.$$eval('.ck-row:not([hidden])', (x) => x.length), hi);
    await page.click('#ckOpenAll');
    assert.equal(await page.$$eval('.ck-row:not([hidden]) .ck-tog[aria-expanded="true"]', (x) => x.length), hi);
    await page.click('[data-ckf="all"]');
    assert.equal(await page.$$eval('.ck-row:not([hidden])', (x) => x.length), total);
    // Clients: status counts add up, the filter narrows the table, export downloads that list
    await page.goto(url + '/#/register'); await page.waitForSelector('#clientRows .crow');
    const counts = await page.$$eval('[data-st] span', (x) => x.map((s) => +s.textContent));
    assert.equal(counts[1] + counts[2] + counts[3], counts[0], label + ' status counts add up');
    await page.click('[data-st="red"]');
    assert.equal(await page.$$eval('#clientRows .crow', (x) => x.length), counts[1]);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#clExport')]);
    assert.match(dl.suggestedFilename(), /^TyrelogIQ clients .*\.csv$/);
    await page.click('[data-st="all"]');
    // palette: actions run
    await page.keyboard.press('Control+k'); await page.waitForSelector('#palette[open]');
    await page.fill('#paletteInput', 'night'); await page.keyboard.press('Enter');
    const th = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    assert.equal(th, 'light', label + ' theme switched from the palette');
    await page.evaluate(() => document.querySelector('#themeBtn').click());
  });
});

test('phones: no section is wider than the screen (a wide table zooms the page out and hides the tab bar), and label changes keep button widths', async () => {
  const { srv, url } = await startServer();
  const browser = await chromium.launch();
  try {
    for (const width of [375, 390]) {
      const ctx = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true });
      await prepareContext(ctx);
      const page = await ctx.newPage();
      for (const r of ['pitch', 'check', 'portal', 'portal?report=1', 'savings', 'register', 'map', 'inspect', 'triage', 'dashboard']) {
        await page.goto(`${url}/#/${r}`); await page.waitForTimeout(900);
        const w = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, bar: document.querySelector('#tabbar').getBoundingClientRect().bottom, vh: innerHeight }));
        assert.ok(w.doc <= width, `${r} at ${width}px is ${w.doc}px wide`);
        assert.ok(w.bar <= w.vh + 1, `${r} at ${width}px: tab bar sits below the screen`);
      }
      await ctx.close();
    }
    // Save scenario and Export list swap their label without changing width, so the buttons beside them stay put
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await prepareContext(ctx);
    const page = await ctx.newPage();
    for (const [r, id] of [['savings', '#svSave'], ['register', '#clExport']]) {
      await page.goto(`${url}/#/${r}`); await page.waitForTimeout(900);
      const before = await page.locator(id).evaluate((b) => b.getBoundingClientRect().width);
      if (id === '#clExport') await Promise.all([page.waitForEvent('download'), page.click(id)]); else await page.click(id);
      await page.waitForTimeout(150);
      const after = await page.locator(id).evaluate((b) => ({ w: b.getBoundingClientRect().width, done: b.classList.contains('is-done'), name: b.innerText.trim() }));
      assert.ok(after.done, `${id} shows its done state`);
      assert.equal(Math.round(after.w), Math.round(before), `${id} keeps its width when the label changes`);
    }
    await ctx.close();
  } finally { await browser.close(); srv.close(); }
});

test('motion: entrances play on the first visit to a section only, never on a re-render, a revisit or a keyboard jump', async () => {
  const { srv, url } = await startServer();
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await prepareContext(ctx);
    const page = await ctx.newPage();
    const running = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && /^(view-in|rise-in|settle-in|draw-|fade-in|ph-rise)/.test(a.animationName || '')).length);
    await page.goto(`${url}/#/pitch`); await page.waitForTimeout(1800);
    await page.click('.navlink[data-sec="savings"]'); await page.waitForTimeout(60);
    assert.ok((await page.locator('#view').getAttribute('class')).includes('enter'), 'first visit to Savings is marked as an entrance');
    await page.waitForTimeout(1800);
    assert.ok(!(await page.locator('#view').getAttribute('class')).includes('enter'), 'the entrance class comes off once it has played');
    await page.locator('[data-from], .sv-vc button').first().click(); await page.waitForTimeout(60);
    assert.equal(await running(), 0, 'editing the fleet re-renders without replaying the entrance');
    await page.click('.navlink[data-sec="register"]'); await page.waitForTimeout(1800);
    await page.click('.navlink[data-sec="savings"]'); await page.waitForTimeout(60);
    assert.equal(await running(), 0, 'a revisit opens instantly');
    await page.keyboard.press('9'); await page.waitForTimeout(60);
    assert.equal(await running(), 0, 'a keyboard jump opens instantly');
    await ctx.close();
  } finally { await browser.close(); srv.close(); }
});

test('bad inputs never reach the figures: Savings snaps back with a note, Assumptions blocks a blank, the fleet check names what it skipped', async () => {
  const { srv, url } = await startServer();
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await prepareContext(ctx);
    const page = await ctx.newPage();
    await page.goto(`${url}/#/savings`); await page.waitForSelector('#su-HGV');
    const saved = await page.textContent('#svKpis [data-why="sv-saved"]');
    await page.fill('#su-HGV', ''); await page.dispatchEvent('#su-HGV', 'input'); await page.dispatchEvent('#su-HGV', 'change');
    assert.equal(await page.textContent('#svKpis [data-why="sv-saved"]'), saved, 'an empty miles box does not change the saving');
    assert.equal(await page.inputValue('#su-HGV'), '80000', 'the box shows the figure in use again');
    assert.match(await page.textContent('#svCfgNote'), /was empty/, 'the header says why');
    await page.fill('#su-HGV', '-500'); await page.dispatchEvent('#su-HGV', 'input'); await page.dispatchEvent('#su-HGV', 'change');
    assert.equal(await page.inputValue('#su-HGV'), '0', 'a negative figure is set to the minimum');
    assert.match(await page.textContent('#svCfgNote'), /can.t be below 0/);
    await page.goto(`${url}/#/portal`); await page.waitForTimeout(600);
    await page.click('#assumeBtn'); await page.fill('#asHGV', ''); await page.click('#asForm button[type=submit]');
    assert.ok(await page.evaluate(() => document.querySelector('#sheetDialog').open), 'Save is blocked while a figure is empty');
    assert.equal(await page.getAttribute('#asHGV', 'aria-invalid'), 'true');
    assert.match(await page.textContent('#asHGV-err'), /Enter a figure/);
    await page.keyboard.press('Escape');
    await page.goto(`${url}/#/check`); await page.waitForSelector('#ckRegs');
    await page.fill('#ckRegs', ''); await page.click('#ckRun');
    assert.match(await page.textContent('#ckOut'), /Add at least one registration/);
    await page.fill('#ckRegs', await page.evaluate(() => CAIRN.data.prospects[0].vehicles[0].reg) + '\nhello\n12345'); await page.click('#ckRun'); await page.waitForSelector('.ck-res', { timeout: 10000 });
    assert.match(await page.textContent('#ckOut'), /Not a UK registration: HELLO, 12345/);
    await ctx.close();
  } finally { await browser.close(); srv.close(); }
});

test('fleet portal 3D viewer: every vehicle in the strip, tyre card matches the forecast and the countdown, drawing when there is no WebGL', async () => {
  await withPage(async (page, url, label) => {
    await page.goto(url + '/#/portal?c=C001');
    await page.waitForSelector('#v3Card .v3c-lab');
    const n = await page.evaluate(() => ({ strip: document.querySelectorAll('[data-v3a]').length, table: document.querySelectorAll('.pv-row').length }));
    assert.equal(n.strip, n.table, label + ' strip shows every vehicle');
    const check = async () => page.evaluate(() => {
      const b = document.querySelector('[data-v3t][aria-pressed="true"]'), id = b.getAttribute('data-v3t'), f = window.CAIRN.FC.tyre(id), t = window.CAIRN.data.tyreById[id];
      const fig = document.querySelector('#v3Card .v3c-fig'), say = (document.querySelector('#v3Card .v3c-say') || {}).textContent || '';
      const cd = document.querySelector('[data-why="cd-' + id + '"]');
      return { id, lab: document.querySelector('#v3Card .v3c-lab b').textContent, pos: t.posLabel, fig: ((document.querySelector('#v3Card .v3c-mm') || {}).textContent || '–').replace('mm', '').trim(), big: fig.textContent.trim(), mm: f.none ? '–' : f.mmNow.toFixed(1), cd: cd ? cd.textContent : null, say, rail: b.querySelector('b').textContent };
    });
    let c = await check();
    assert.equal(c.lab, c.pos, label + ' card names the selected tyre');
    assert.equal(c.fig, c.mm, label + ' card tread is the forecast estimate');
    assert.equal(c.rail, c.mm, label + ' tyre list shows the same tread');
    if (c.cd && c.cd !== 'Now') assert.equal(c.big.replace(/\s/g, ''), c.cd.replace(/\s/g, ''), label + ' card countdown matches the countdown list');
    const btns = await page.$$('[data-v3t]');
    const lastId = await btns[btns.length - 1].getAttribute('data-v3t'); await btns[btns.length - 1].click();
    await page.waitForFunction((id) => document.querySelector('#v3Card .v3c-lab b').textContent === window.CAIRN.data.tyreById[id].posLabel && !document.querySelector('#v3Card.swap'), lastId);
    c = await check();
    assert.equal(c.lab, c.pos, label + ' choosing a tyre from the list opens its card');
    assert.equal(c.fig, c.mm, label + ' new card tread is the forecast estimate');
    const second = await page.$$eval('[data-v3a]', (bs) => bs[1].getAttribute('data-v3a'));
    await page.click('[data-v3a="' + second + '"]'); await page.waitForTimeout(250);
    const head = await page.evaluate((id) => ({ shown: document.querySelector('#v3Plate').textContent, ident: window.CAIRN.data.assetById[id].ident, pressed: document.querySelector('[data-v3a="' + id + '"]').getAttribute('aria-pressed') }), second);
    assert.equal(head.shown, head.ident, label + ' choosing a vehicle shows it');
    assert.equal(head.pressed, 'true', label + ' chosen vehicle is marked');
    await page.click('[data-v3pass]'); await page.waitForSelector('dialog[open] .pp-head');
    c = await check();
    assert.equal(await page.$eval('dialog[open] .pp-head b', (e) => e.textContent), c.pos, label + ' tyre passport opens on the same tyre');
    await page.keyboard.press('Escape');
  });
  /* no WebGL: the same vehicle as a drawing, and the tyre list still drives the card */
  const { srv, url } = await startServer(); const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await prepareContext(ctx);
    await ctx.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return /webgl/.test(k) ? null : g.call(this, k, o); }; });
    const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url + '/#/portal?c=C021'); await page.waitForSelector('.v3-flat img');
    const btns = await page.$$('[data-v3t]'); await btns[0].click(); await page.waitForTimeout(250);
    assert.ok(await page.$eval('[data-v3t][aria-pressed="true"]', (b) => b === document.querySelector('[data-v3t]')), 'first tyre chosen without WebGL');
    assert.deepEqual(errors, [], 'no errors without WebGL');
  } finally { await browser.close(); srv.close(); }
});

test('live operations: a tag is pinned to every van on the road, and it opens that van', async () => {
  const { srv, url } = await startServer();
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await prepareContext(ctx);
    const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url + '/#/map');
    await page.waitForFunction(() => !document.querySelector('#mapLoading') || document.querySelector('.flatmap, #vanTags:not([hidden])'), null, { timeout: 30000 });
    await page.waitForTimeout(1500);
    const r = await page.evaluate(() => {
      const box = document.querySelector('#vanTags');
      return { shown: !box.hidden, tags: [...document.querySelectorAll('.vt:not([hidden])')].map((b) => b.getAttribute('data-vt')), map: !!window.CAIRN_MAP };
    });
    if (r.map && r.shown) {
      assert.ok(r.tags.length >= 1, 'at least one van tag on the map');
      // while a van is being chosen, a tag chooses its van; with the decision closed it opens the van
      const tap = (id) => page.evaluate((v) => document.querySelector('.vt[data-vt="' + v + '"]').click(), id);
      await tap(r.tags[0]); assert.equal(await page.getAttribute('[data-pick="' + r.tags[0] + '"]', 'aria-pressed'), 'true');
      await page.click('[data-vc-close]'); await page.waitForTimeout(400); await tap(r.tags[0]);
      await page.waitForSelector('#mapRight .vancard');
    }
    assert.deepEqual(errors, [], 'no errors on Live Operations');
  } finally { await browser.close(); srv.close(); }
});

test('live operations: every button in the top strip stays on screen, and no van tag sits under a panel', async () => {
  const { srv, url } = await startServer();
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    for (const width of [820, 1024, 1180, 1280, 1366, 1440, 1920]) {
      const ctx = await browser.newContext({ viewport: { width, height: 860 } }); await prepareContext(ctx); await ctx.addInitScript(() => localStorage.setItem('cairn-map3d', '3d'));
      const settled = async () => { await page.waitForFunction(() => window.CAIRN_MAP && !document.querySelector('#mapLoading') && !window.CAIRN_MAP.isMoving(), null, { timeout: 60000 }); await page.waitForTimeout(900); };
      const page = await ctx.newPage(); await page.goto(url + '/#/map'); await page.waitForSelector('.callcard [data-send]'); await page.waitForTimeout(3500); await settled();
      for (const open of [true, false]) {
      if (!open) { await page.click('[data-vc-close]'); await page.waitForTimeout(2500); await settled(); assert.ok(await page.isVisible('#crSim') && await page.isVisible('#tsEach'), 'the day can be played and opened at ' + width); }
      const r = await page.evaluate(() => {
        const box = (e) => e.getBoundingClientRect(), strip = box(document.querySelector('#crStrip'));
        const off = [...document.querySelectorAll('#crStrip button, #crStrip a')].filter((e) => box(e).width && box(e).right > strip.right).map((e) => e.textContent.trim());
        const panels = [...document.querySelectorAll('#crStrip, #mapStage .cr-legend, #mapStage .map-left, #mapStage .lo-bar, #mapStage .vcard')].filter((e) => box(e).width && getComputedStyle(e).visibility !== 'hidden');
        const hit = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1, cover = [];
        document.querySelectorAll('.vt:not([hidden])').forEach((t) => panels.forEach((p) => { if (hit(box(t), box(p))) cover.push(t.getAttribute('data-vt') + ' under ' + (p.id || p.className)); }));
        for (let i = 0; i < panels.length; i++) for (let j = i + 1; j < panels.length; j++) if (hit(box(panels[i]), box(panels[j]))) cover.push(panels[i].className + ' over ' + panels[j].className);
        const vans = document.querySelector('#vanTags').hidden ? 3 : document.querySelectorAll('.vt:not([hidden])').length; if (innerWidth >= 1280 && vans < 3) cover.push('only ' + vans + ' of 3 vans have a tag');
        return { off, cover };
      });
      assert.deepEqual(r, { off: [], cover: [] }, 'at ' + width + ' px' + (open ? ' with the decision open' : ''));
      }
      await ctx.close();
    }
  } finally { await browser.close(); srv.close(); }
});

test('form boxes are readable in both themes', async () => {
  const { srv, url } = await startServer(); const browser = await chromium.launch();
  try {
    for (const theme of ['light', 'dark']) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await prepareContext(ctx);
      await ctx.addInitScript((t) => { try { localStorage.setItem('cairn-theme', t); } catch (e) {} }, theme);
      const page = await ctx.newPage();
      for (const hash of ['check', 'portal', 'savings', 'triage', 'register']) {
        await page.goto(url + '/#/' + hash); await page.waitForTimeout(700);
        const bad = await page.evaluate(() => {
          const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
          const over = (list) => { cv.fillStyle = '#000'; cv.fillRect(0, 0, 1, 1); list.forEach((c) => { cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); }); return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3); };
          const lum = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
          return [...document.querySelectorAll('#view input:not([type=range]):not([type=checkbox]):not([type=radio]), #view select, #view textarea')].filter((e) => e.offsetWidth > 20).map((e) => {
            const bgs = []; for (let x = e; x; x = x.parentElement) bgs.unshift(getComputedStyle(x).backgroundColor);
            const a = lum(over(bgs)), b = lum(over([...bgs, getComputedStyle(e).color])), r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
            return r < 4.5 ? (e.id || e.className) + ' ' + r.toFixed(1) : null;
          }).filter(Boolean);
        });
        assert.deepEqual(bad, [], theme + ' ' + hash);
      }
      await ctx.close();
    }
  } finally { await browser.close(); srv.close(); }
});

test('callout dispatch: the red tag ends on the stranded vehicle, whichever vehicle is chosen, and dragging the hour changes the answer', async () => {
  const { srv, url } = await startServer(); const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }); await prepareContext(ctx); await ctx.addInitScript(() => localStorage.setItem('cairn-mapengine', 'canvas'));
    const page = await ctx.newPage(); await page.goto(url + '/#/triage'); await page.waitForSelector('#dxMap .flat-cv');
    const ids = await page.$$eval('#trAsset option', (o) => o.map((x) => x.value).filter(Boolean)); let drawn = 0;
    for (const id of [ids[0], ids[Math.floor(ids.length / 3)], ids[Math.floor(ids.length / 2)], ids[ids.length - 1]]) {
      await page.selectOption('#trAsset', id); await page.waitForTimeout(700);
      const r = await page.evaluate((v) => {
        const pin = document.querySelector('.dx-tags circle.pin'), cv = document.querySelector('#dxMap .flat-cv'), tag = document.querySelector('.dx-tc'); if (!pin || tag.hidden) return null;
        const q = pin.getBoundingClientRect(), c = cv.getBoundingClientRect(), k = cv.width / c.width, d = cv.getContext('2d').getImageData((q.left + q.width / 2 - c.left - 30) * k, (q.top + q.height / 2 - c.top - 30) * k, 60 * k, 60 * k).data;
        let red = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i] > d[i + 1] * 1.7 && d[i] > d[i + 2] * 1.7) red++;
        return { red, maps: document.querySelectorAll('#dxMap .flat-cv').length, name: tag.querySelector('b').textContent, want: window.CAIRN.data.assetById[v].ident };
      }, id);
      if (!r) continue; drawn++;
      assert.equal(r.maps, 1, 'one map, not a stack'); assert.equal(r.name, r.want, 'the tag names the vehicle'); assert.ok(r.red > 40, id + ': the red marker is where the tag ends (' + r.red + ' red pixels)');
    }
    assert.ok(drawn >= 1, 'the tag is drawn');
    const say = async (m) => { await page.evaluate((v) => { const e = document.querySelector('#dxHour'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, m); await page.waitForTimeout(150); return page.textContent('.dxv-k'); };
    assert.match(await say(11 * 60), /Safety rule applies/, 'a blown tyre on a lorry outranks the clock'); await page.click('[data-pb="Puncture, tyre deflating"]');
    assert.match(await say(11 * 60), /Workshop open/); assert.match(await say(22 * 60 + 40), /Out of hours/); assert.equal(await page.textContent('#dxAt'), '22:40');
  } finally { await browser.close(); srv.close(); }
});
test('clock: real Highland time on every screen; vans follow it while they are out, and are shown at 09:42 otherwise', async () => {
  const { srv, url } = await startServer(); const browser = await chromium.launch();
  const cases = [
    ['2026-12-22T15:20', { day: 'Tue 22 Dec, workshop open', shown: '', call: '15:09', report: 'November 2026', vans: true }],
    ['2026-12-22T19:24', { day: 'Tue 22 Dec, callout line only', shown: 'Vans out 09:42', call: '09:31', report: 'November 2026', vans: false }],
    ['2026-12-25T10:00', { day: 'Fri 25 Dec, callout line only', shown: 'Vans out, Mon 09:42', call: '09:31', report: 'November 2026', vans: false }],
    ['2027-01-04T10:30', { day: 'Mon 4 Jan, workshop open', shown: '', call: '10:19', report: 'December 2026', vans: true }]
  ];
  try {
    for (const [now, want] of cases) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'America/New_York' }); await prepareContext(ctx, { now });
      const page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
      const at = now.slice(11);
      await page.goto(url + '/#/pitch'); assert.equal(await page.textContent('#pnClock'), at, now + ' Overview clock');
      await page.evaluate(() => { location.hash = '#/map'; }); await page.waitForSelector('#crClock');
      assert.equal(await page.textContent('#crClock'), at, now + ' Live Operations clock'); assert.equal(await page.textContent('#crDay'), want.day);
      const lab = (await page.textContent('.crs-k .crs-l')).trim(); assert.equal(lab, want.shown || 'Vans out', now);
      assert.ok((await page.textContent('.cq-call')).includes(want.call), now + ' callout time');
      await page.evaluate(() => { location.hash = '#/triage'; }); await page.waitForSelector('#dxGo');
      assert.equal(await page.textContent('#dxAt'), want.vans ? want.call : at, now + ' Callout Dispatch opens on the waiting call, at the time it came in');
      assert.equal(await page.$$eval('.dxc', (x) => x.length), want.vans ? 3 : 0, now + ': three vans to choose from in working hours, the on-call technician outside them');
      if (!want.vans) { await page.click('[data-qt="09:42"]'); await page.waitForTimeout(150); assert.equal(await page.$$eval('.dxc', (x) => x.length), 3, now + ': the working-hours button shows the vans'); }
      await page.evaluate(() => { location.hash = '#/portal'; }); await page.waitForSelector('#ptReport');
      assert.ok((await page.textContent('#ptReport')).includes(want.report), now + ' report month');
      assert.deepEqual(errors, [], now); await ctx.close();
    }
    /* the real clock, ticking, with the laptop set to another time zone; a new day starts when someone comes back to the page */
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'America/New_York' }); await prepareContext(ctx, { now: null });
    const page = await ctx.newPage(); await page.clock.setFixedTime(new Date('2027-06-15T22:50:00Z')); await page.goto(url + '/#/pitch');
    assert.equal(await page.textContent('#pnClock'), '23:50', 'British Summer Time');
    await page.clock.setFixedTime(new Date('2027-06-16T07:10:00Z')); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(1500);
    assert.match(await page.textContent('.ov-now-h p'), /08:10, Wed 16 Jun/); await ctx.close();
  } finally { await browser.close(); srv.close(); }
});

test('top bar: the search box keeps to one line and nothing overlaps or is cut off, 320 to 1920 wide', async () => {
  const { srv, url } = await startServer(); const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 800 }, reducedMotion: 'reduce' }); await prepareContext(ctx); const page = await ctx.newPage(); await page.goto(url + '/#/pitch');
    for (const w of [320, 375, 430, 767, 768, 900, 1024, 1099, 1100, 1181, 1220, 1280, 1366, 1400, 1440, 1920]) {
      await page.setViewportSize({ width: w, height: 800 });
      for (const h of ['pitch', 'map', 'dashboard']) {
        await page.evaluate((x) => { location.hash = '#/' + x; }, h); await page.waitForTimeout(120);
        const bad = await page.evaluate(() => {
          const T = document.querySelector('.topbar'), t = T.getBoundingClientRect(), out = [], sb = document.querySelector('.search-btn'), l = sb.querySelector('.lbl').getBoundingClientRect(), q = sb.getBoundingClientRect();
          T.querySelectorAll('*').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && (r.right > innerWidth + 0.5 || r.top < t.top - 0.5 || r.bottom > t.bottom + 0.5)) out.push('outside the bar: ' + (e.id || e.className || e.tagName)); });
          const s = [...T.children].filter((e) => !e.classList.contains('spacer') && e.getBoundingClientRect().width).map((e) => e.getBoundingClientRect()); for (let i = 1; i < s.length; i++) if (s[i].left < s[i - 1].right - 0.5) out.push('overlap at item ' + i);
          if (l.width && (l.top < q.top || l.bottom > q.bottom || l.height > 26)) out.push('search text leaves its box');
          const tt = document.querySelector('#topTitle'); if (tt.offsetWidth && (tt.scrollWidth > tt.clientWidth + 1 || tt.scrollHeight > tt.clientHeight + 2)) out.push('title cut: ' + tt.textContent);
          return out;
        });
        assert.deepEqual(bad, [], w + 'px ' + h);
      }
    }
  } finally { await browser.close(); srv.close(); }
});

test('speed: one 3D engine is reused across screens, and a dragged slider ends on the same figures as typing them', async () => {
  const { srv, url } = await startServer(); const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await prepareContext(ctx);
    await ctx.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext, made = new Set(); window.__gl = made; HTMLCanvasElement.prototype.getContext = function (t, ...a) { const c = g.call(this, t, ...a); if (c && /webgl/.test(t) && this.getAttribute('aria-hidden') === null) made.add(this); return c; }; });
    const page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message)); await page.goto(url + '/#/portal'); await page.waitForSelector('#v3Stage.is-3d canvas', { timeout: 20000 });
    await page.evaluate(() => { document.querySelector('#v3Stage canvas').dataset.first = '1'; });
    await page.evaluate(() => { location.hash = '#/pitch'; }); await page.waitForSelector('#pjStage', { state: 'attached' }); await page.waitForTimeout(300); await page.evaluate(() => scrollTo(0, innerHeight * 1.5)); await page.waitForSelector('#pjStage.is-3d canvas', { timeout: 20000 });
    assert.equal(await page.getAttribute('#pjStage canvas', 'data-first'), '1', 'the Overview shows the engine the Fleet Portal built');
    await page.evaluate(() => { location.hash = '#/portal'; }); await page.waitForSelector('#v3Stage.is-3d canvas', { timeout: 20000 }); assert.equal(await page.getAttribute('#v3Stage canvas', 'data-first'), '1');
    await page.evaluate(() => { location.hash = '#/savings'; }); await page.waitForSelector('#svMatrix .sv-mx');
    const read = () => page.evaluate(() => ['svKpis', 'svMatrix', 'svPlans', 'svYear', 'svSpRate', 'svRows'].map((id) => document.getElementById(id).textContent));
    await page.evaluate(async () => { const s = document.querySelector('#sr-UNIT') || document.querySelector('#view .rng'); for (let i = 0; i < 25; i++) { s.value = +s.min + (+s.max - +s.min) * i / 40; s.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((k) => requestAnimationFrame(k)); } });
    await page.waitForTimeout(1500); const dragged = await read(); await page.reload(); await page.waitForSelector('#svMatrix .sv-mx'); assert.deepEqual(await read(), dragged, 'every part of the page caught up after the drag');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); srv.close(); }
});

test('documents: the proposal, compliance report and audit report print as real pages with the HTS logo, and fit a phone', async () => {
  const { srv, url } = await startServer(); const browser = await chromium.launch();
  try {
    for (const size of [{ width: 1280, height: 900 }, { width: 375, height: 812 }]) {
      const ctx = await browser.newContext({ viewport: size, reducedMotion: 'reduce' }); await prepareContext(ctx); await ctx.addInitScript(() => { window.print = () => { window.__printed = [document.body.className, document.querySelector('#printRoot .doc-logo') ? 'logo' : 'no logo', document.querySelector('#printRoot').textContent.length]; }; });
      const page = await ctx.newPage();
      const open = { proposal: async () => { await page.goto(url + '/#/savings'); await page.click('#svProp'); return '#propPrint'; }, report: async () => { await page.goto(url + '/#/portal?report=1'); await page.waitForSelector('#repPrint'); return '#repPrint'; }, audit: async () => { await page.goto(url + '/#/check'); await page.click('#ckRun'); await page.click('#ckAudit'); return '#auPrint'; } };
      for (const [name, go] of Object.entries(open)) {
        await page.goto('about:blank'); const btn = await go(); await page.waitForTimeout(250);
        const spill = await page.evaluate(() => { const d = document.querySelector('dialog[open] .rep, dialog[open] .prop-doc'), r = d.getBoundingClientRect(); return [...d.querySelectorAll('p,h1,b,small,td,th,span')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && q.right > r.right + 1 && !e.closest('section, table'); }).length; });
        assert.equal(spill, 0, `${size.width}px ${name}: text stays on its page`);
        await page.click(btn); const p = await page.evaluate(() => window.__printed); assert.equal(p[0], 'printing-doc'); assert.equal(p[1], 'logo'); assert.ok(p[2] > 300, name + ' has its text');
        await page.waitForFunction(() => !document.querySelector('#printRoot') && !document.body.classList.contains('printing-doc'), null, { timeout: 5000 });
        const pages = (await page.pdf({ format: 'A4' })).toString('latin1').match(/\/Type\s*\/Page\b/g).length; assert.ok(pages >= 1 && pages <= 3, `${name}: ${pages} pages`);
      }
      await ctx.close();
    }
  } finally { await browser.close(); srv.close(); }
});

test('worst case: a huge fleet, a very long name and junk registrations never make a page wider than the screen', async () => {
  const { srv, url } = await startServer(); const browser = await chromium.launch();
  try {
    for (const width of [375, 1440]) {
      const ctx = await browser.newContext({ viewport: { width, height: 812 }, reducedMotion: 'reduce' }); await prepareContext(ctx); const page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
      const wide = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      await page.goto(url + '/#/savings'); await page.fill('#svName', 'Donaudampfschifffahrtsgesellschaft'.repeat(4));
      for (const k of ['HGV', 'TRL', 'LCV', 'AGRI', 'PLANT']) await page.fill('#sv-' + k, '500');
      await page.click('#svSave'); assert.ok(await wide() <= 0, width + 'px Savings');
      const spill = await page.evaluate(() => { const n = document.querySelector('.lead-n .why').getBoundingClientRect(); return n.right - innerWidth; }); assert.ok(spill <= 0, width + 'px headline figure');
      await page.evaluate(() => { location.hash = '#/check'; }); await page.waitForSelector('#ckRegs'); await page.fill('#ckName', 'Donaudampfschifffahrtsgesellschaft'.repeat(4)); await page.fill('#ckRegs', Array.from({ length: 60 }, (_, i) => 'SY' + (10 + i) + ' ABC').join('\n') + '\n<b>x</b>\n!!!!'); await page.click('#ckRun'); await page.waitForTimeout(500);
      assert.ok(await wide() <= 0, width + 'px Fleet Assessment'); assert.deepEqual(errors, []); await ctx.close();
    }
  } finally { await browser.close(); srv.close(); }
});

test('walkthrough: Next is always within reach, on a phone and a laptop, also while the compliance report is open', async () => {
  const { srv, url } = await startServer(); const browser = await chromium.launch();
  try {
    for (const s of SIZES) {
      const ctx = await browser.newContext({ ...s, reducedMotion: 'reduce' }); await prepareContext(ctx, { now: '2026-12-22T19:30' }); const page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(url + '/#/pitch'); await page.click('#phTour'); const seen = [];
      for (let i = 0; i < 8; i++) { await page.waitForTimeout(700); seen.push(await page.evaluate(() => document.querySelector('#view').dataset.sec + (document.querySelector('dialog[open]') ? '+report' : ''))); await page.click('#pbNext', { timeout: 15000 }); }
      assert.deepEqual(seen, ['pitch', 'check', 'check', 'portal+report', 'map', 'triage', 'savings', 'portal'], s.name);
      assert.equal(await page.locator('#presBar').count(), 0, 'the last step ends the walkthrough'); assert.deepEqual(errors, []); await ctx.close();
    }
  } finally { await browser.close(); srv.close(); }
});

test('callout dispatch: the map looks the same in both themes, and after hours nothing says the vans are out', async () => {
  const { srv, url } = await startServer(); const browser = await chromium.launch(); const bright = {};
  try {
    for (const theme of ['light', 'dark']) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }); await prepareContext(ctx, { now: '2026-12-22T17:22' }); await ctx.addInitScript((t) => { try { localStorage.setItem('cairn-theme', t); } catch (e) {} }, theme);
      await ctx.addInitScript(() => localStorage.setItem('cairn-mapengine', 'canvas')); const page = await ctx.newPage(); await page.goto(url + '/#/triage'); await page.waitForSelector('#dxMap .flat-cv'); await page.waitForTimeout(2500);
      bright[theme] = await page.evaluate(() => { const c = document.querySelector('#dxMap .flat-cv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 16) s += d[i]; return s / (d.length / 16); });
      await page.click('[data-pb="Puncture, tyre deflating"]'); await page.waitForTimeout(200);
      const line = await page.textContent('#dxVerdict'); assert.ok(/Out of hours/.test(line) && /On-call technician|First van out/.test(line) && !/Send Van/.test(line), line);
      await page.evaluate(() => localStorage.removeItem('cairn-mapengine'));
      await page.evaluate(() => { location.hash = '#/map'; }); await page.waitForSelector('#crLegend .lg-i'); assert.match(await page.textContent('#crLegend'), /Vans as at 09:42/); await ctx.close();
    }
    assert.ok(Math.abs(bright.light - bright.dark) < 1, `average brightness ${bright.light.toFixed(1)} and ${bright.dark.toFixed(1)}`);
  } finally { await browser.close(); srv.close(); }
});

test('live operations: dragging the day past sunset brings the dusk, and one press comes back to now', async () => {
  const { srv, url } = await startServer(); const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await prepareContext(ctx, { now: '2026-12-22T13:05' });
    const page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url + '/#/map'); await page.waitForSelector('#tlRange'); await page.waitForTimeout(500);
    const dark = () => page.evaluate(() => +getComputedStyle(document.querySelector('#mapStage')).getPropertyValue('--dark'));
    const drag = (m) => page.evaluate((v) => { const e = document.querySelector('#tlRange'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, m);
    assert.equal(await dark(), 0, 'daylight at 13:05');
    await drag(17 * 60); await page.waitForTimeout(200);
    assert.equal(await dark(), 1, 'dark at 17:00'); assert.equal(await page.textContent('#crClock'), '17:00');
    await page.click('#tlBack'); await page.waitForTimeout(200);
    assert.equal(await dark(), 0); assert.equal(await page.textContent('#crClock'), '13:05'); assert.equal(await page.isVisible('#tlBack'), false);
    await page.click('#tsEach'); assert.equal(await page.isVisible('#tlLanes'), true, 'one press opens each van'); await page.click('#tsEach'); assert.equal(await page.isVisible('#tlLanes'), false);
    // every menu icon carries its name in view, and its full name for a screen reader
    const menu = await page.$$eval('#sideNav a', (a) => a.map((x) => { const v = x.querySelector('.sh'), q = v.getBoundingClientRect(); return { seen: q.width > 10 && q.height > 8 && getComputedStyle(v).display !== 'none', full: x.querySelector('.nm').textContent === x.dataset.name }; }));
    assert.ok(menu.length >= 9 && menu.every((m) => m.seen && m.full), 'menu names');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); srv.close(); }
});

test('the lit land: every picture the index lists is there, and the overview goes in with the page for offline', async () => {
  const { srv, url } = await startServer();
  try {
    const idx = await (await fetch(url + '/data/land/index.json')).json(), names = Object.keys(idx.p); assert.ok(names.reduce((n, k) => n + idx.p[k].length, 0) > 250, 'tiles listed');
    const { readdirSync } = await import('node:fs'); const root = new URL('../site/data/land/', import.meta.url);
    assert.deepEqual(readdirSync(root).filter((f) => f.endsWith('.webp')).sort(), names.map((n) => n + '.webp').sort(), 'index and folder agree');
    for (const n of names) { const b = readFileSync(new URL(n + '.webp', root)), l = idx.p[n]; assert.equal(l.at(-1)[1] + l.at(-1)[2], b.length, n + ' is whole'); l.forEach((t) => assert.equal(b.toString('latin1', t[1], t[1] + 4) + b.toString('latin1', t[1] + 8, t[1] + 12), 'RIFFWEBP', t[0])); }
    assert.match(readFileSync(new URL('../site/sw.js', import.meta.url), 'utf8'), /data\/land\/index\.json/);
  } finally { srv.close(); }
});

test('memory: going round every screen again and again leaves nothing behind, and only one 3D engine is ever built', async () => {
  const { srv, url } = await startServer(); const browser = await chromium.launch({ args: ['--js-flags=--expose-gc'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await prepareContext(ctx, { now: '2026-12-22T13:05' });
    await ctx.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext, made = new Set(); window.__three = made; HTMLCanvasElement.prototype.getContext = function (t, ...a) { const c = g.call(this, t, ...a); if (c && /webgl/.test(t) && this.dataset.engine) made.add(this); return c; }; });
    const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page); await cdp.send('Performance.enable'); await page.goto(url + '/#/pitch');
    const round = async () => { for (const s of ['check', 'portal', 'savings', 'register', 'map', 'inspect', 'triage', 'pitch', 'dashboard']) { await page.evaluate((h) => { location.hash = '#/' + h; }, s); await page.waitForTimeout(s === 'map' || s === 'portal' ? 2400 : 700); } await page.evaluate(async () => { for (let i = 0; i < 3; i++) { window.gc(); await new Promise((r) => setTimeout(r, 120)); } }); const m = (await cdp.send('Performance.getMetrics')).metrics; return { listeners: m.find((x) => x.name === 'JSEventListeners').value, heap: m.find((x) => x.name === 'JSHeapUsedSize').value / 1048576 }; };
    await round(); const a = await round(); await round(); const z = await round();
    assert.ok(z.listeners - a.listeners < 60, `listeners ${a.listeners} then ${z.listeners}`); assert.ok(z.heap - a.heap < 6, `memory ${a.heap.toFixed(1)} MB then ${z.heap.toFixed(1)} MB`);
    assert.ok(await page.evaluate(() => window.__three.size) <= 1, 'one 3D engine');
  } finally { await browser.close(); srv.close(); }
});

test('Overview: the Live Operations map behind it, today\'s runs lit, what needs doing pinging, and one press opens it', async () => {
  const { srv, url } = await startServer(); const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    for (const [width, height] of [[1440, 900], [1366, 768], [390, 844]]) {
      const small = width < 768, ctx = await browser.newContext({ viewport: { width, height }, isMobile: small, hasTouch: small }); await prepareContext(ctx, { now: '2026-12-22T11:05' });
      const page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message)); await page.goto(url + '/#/pitch'); await page.waitForSelector('.ov-live.is-on'); await page.waitForTimeout(2200);
      const s = await page.evaluate(() => { const pings = [...document.querySelectorAll('.ov-ping')].map((e) => { const r = e.getBoundingClientRect(); return { id: e.getAttribute('data-ping'), x: r.x + 22, y: r.y + 22 }; }); const runs = [...document.querySelectorAll('.ov-run')].map((e) => +getComputedStyle(e.firstElementChild).opacity); return { pings, runs, vans: CAIRN.OPS.get().vans.length, wide: document.documentElement.scrollWidth - innerWidth, card: document.querySelector('.ov-now').getBoundingClientRect().toJSON() }; });
      assert.ok(s.pings.some((p) => p.id === 'call') && s.pings.length === 3, `${width}: the caller and both vehicles to act on ping (${s.pings.map((p) => p.id)})`);
      assert.ok(s.pings.every((p) => !(p.x > s.card.left && p.x < s.card.right && p.y > s.card.top && p.y < s.card.bottom)), `${width}: no ping under the panel`);
      assert.equal(s.runs.length, s.vans + 1, `${width}: a light on every run, and one on the road to the callout`); assert.equal(s.wide, 0);
      await page.click('.ov-ping[data-ping=call]'); await page.waitForSelector('#mapStage'); assert.deepEqual(errors, []); await ctx.close();
    }
  } finally { await browser.close(); srv.close(); }
});

test('live map: no drawing at rest, tags never trail their vans, and the land is painted once a frame', async () => {
  const { srv, url } = await startServer(); const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); await prepareContext(ctx, { now: '2026-12-22T11:05' }); const page = await ctx.newPage(); await page.goto(url + '/#/map');
    await page.waitForSelector('#map.is-in', { timeout: 90000 }); await page.waitForTimeout(9000);
    const rest = await page.evaluate(() => new Promise((ok) => { let n = 0; const m = window.CAIRN_MAP, f = () => n++; m.on('render', f); setTimeout(() => { m.off('render', f); ok(n); }, 3000); })); assert.ok(rest <= 1, `at rest the map drew ${rest} times in 3 s`);
    const order = await page.evaluate(() => { const m = window.CAIRN_MAP, on = { background: 1, fill: 1, line: 1, raster: 1, hillshade: 1 }; let up = false, bad = []; m.getLayersOrder().forEach((id) => { if (!on[m.getLayer(id).type]) up = true; else if (up) bad.push(id); }); return bad; }); assert.deepEqual(order, [], 'layers on the land come before layers above it');
    const lag = await page.evaluate(() => new Promise((ok) => { const m = window.CAIRN_MAP, O = CAIRN.OPS.get(); let worst = 0, n = 0; const f = () => { const c = [...document.querySelectorAll('#vanTags circle')].map((e) => [+e.getAttribute('cx'), +e.getAttribute('cy')]); O.vans.forEach((v) => { const t = document.querySelector('[data-vt="' + v.id + '"]'); if (!t || t.hidden) return; const q = CAIRN.OPS.vanAt(v, 665), s = m.project([q.lon, q.lat]); worst = Math.max(worst, Math.min(...c.map((k) => Math.hypot(k[0] - s.x, k[1] - s.y)))); n++; }); }; m.on('render', f); m.easeTo({ bearing: m.getBearing() + 8, duration: 5000 }); setTimeout(() => { m.off('render', f); ok({ worst, n }); }, 6500); }));
    assert.ok(lag.n > 3 && lag.worst < 0.5, `tags within half a pixel while the map turns (${lag.worst.toFixed(2)} over ${lag.n})`); await ctx.close();
  } finally { await browser.close(); srv.close(); }
});

test('maps: opening one while the camera is already moving never stops it', async () => {
  const { srv, url } = await startServer(); const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); await prepareContext(ctx, { now: '2026-12-22T11:05' });
    /* the library swallows an error thrown while it draws, so listen at the source */
    await ctx.addInitScript(() => { window.__bad = []; let v; Object.defineProperty(window, 'maplibregl', { configurable: true, get() { return v; }, set(x) { v = x; const r = x.Map.prototype._render; x.Map.prototype._render = function (t) { try { return r.call(this, t); } catch (e) { window.__bad.push(e.message); throw e; } }; } }); });
    const page = await ctx.newPage(); await page.goto(url + '/#/map'); const id = await page.evaluate(() => CAIRN.data.assets[40].id);
    for (const h of ['#/triage', '#/map?v=' + id]) { await page.goto(url + '/'); await page.goto(url + '/' + h); await page.waitForSelector(h === '#/triage' ? '#dxMap.is-on' : '#map.is-in', { timeout: 90000 }); await page.waitForTimeout(6000); assert.deepEqual(await page.evaluate(() => window.__bad), [], h); }
  } finally { await browser.close(); srv.close(); }
});

test('3D vehicle: sits where it should on a sharp screen, not only on an ordinary one', async () => {
  const { srv, url } = await startServer(); const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    for (const [width, height, deviceScaleFactor] of [[1440, 900, 2], [390, 844, 3]]) {
      const small = width < 768, ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor, isMobile: small, hasTouch: small }); await prepareContext(ctx); const page = await ctx.newPage(); await page.goto(url + '/#/portal'); await page.waitForSelector('.v3-stage.is-3d canvas', { timeout: 60000 }); await page.waitForTimeout(1500);
      const s = await page.evaluate(() => { const c = document.querySelector('.v3-stage canvas'), h = c.closest('.v3-stage'); return { w: c.offsetWidth - h.clientWidth, h: c.offsetHeight - h.clientHeight, wide: document.documentElement.scrollWidth - innerWidth, px: c.width / c.offsetWidth }; });
      assert.ok(Math.abs(s.w) <= 1 && Math.abs(s.h) <= 1, `${width}: the picture fills its stage exactly`); assert.equal(s.wide, 0); assert.ok(s.px > 0.9); await ctx.close();
    }
  } finally { await browser.close(); srv.close(); }
});
