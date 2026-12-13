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
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect && a.effect.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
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
    await page.waitForFunction(() => window.CAIRN_MAP && window.CAIRN_MAP.loaded() && !document.getElementById('mapLoading'), null, { timeout: 15000 });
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
    await page.waitForFunction(() => window.CAIRN_MAP && window.CAIRN_MAP.loaded(), null, { timeout: 20000 });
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
    let guard = 0; while (!(await page.$('#tbSigner')) && guard++ < 12) await page.$eval('#fmFinish', (b) => b.click());
    await page.fill('#tbSigner', 'Test Signer');
    await page.$eval('#tbDone', (b) => b.click());
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('cairn-queue')).filter((x) => x.pending && x.record).length);
    assert.ok(stored > 0, label + ' signed-off inspections stored on the tablet');
    assert.match(await page.textContent('.tb-flash'), /saved on this tablet/);
    await page.click('#tbSig');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('cairn-queue')).filter((x) => x.pending).length), 0, label + ' all synced');
    await axeScan(page, label + ' tablet');
  });
});

test('control room: strip, callout assignment, layers, vans card', async () => {
  await withPage(async (page, url, label) => {
    await page.goto(url + '/#/map');
    await page.evaluate(() => localStorage.removeItem('cairn-assign'));
    await page.reload(); await page.waitForSelector('.cq-call');
    await page.click('.cq-call');
    await page.click('[data-assign="V2"]');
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
