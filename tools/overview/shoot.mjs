/* Photographs the Live Operations map for the Overview: the same land, height and light, from a fixed camera, with no roads, labels or
   vehicles (the page draws those live on top). Also writes where any place falls on the picture.
   node tools/overview/shoot.mjs <tag> <W> <H> <DPR> '<camera JSON>' ['<camera JSON>' ...]   ->  /tmp/ov/<tag>-<n>.png + .json */
import { writeFileSync, mkdirSync } from 'node:fs'; import { chromium, prepareContext } from '../../tests/browser.mjs'; import { startServer } from '../../tests/server.mjs';
const [tag, W, H, DPR, ...cams] = process.argv.slice(2); mkdirSync('/tmp/ov', { recursive: true });
const { srv, url } = await startServer(); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: +DPR, serviceWorkers: 'block' }); await prepareContext(ctx, { now: '2026-12-22T11:05:00' });
await ctx.addInitScript(() => { localStorage.setItem('cairn-map3d', '3d'); let v; Object.defineProperty(window, 'maplibregl', { configurable: true, get() { return v; }, set(x) { const M = x.Map; const P = class extends M { constructor(o) { super({ ...o, maxPitch: 85, maxCanvasSize: [8192, 8192], maxBounds: null, pixelRatio: devicePixelRatio, canvasContextAttributes: { ...(o.canvasContextAttributes || {}), preserveDrawingBuffer: true } }); window.__m = this; } }; v = new Proxy(x, { get(t, k) { return k === 'Map' ? P : t[k]; } }); } }); });
const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); await p.goto(url + '/#/map'); await p.waitForFunction(() => window.__m && window.__m.loaded(), null, { timeout: 90000 }).catch(() => {}); await p.waitForTimeout(5000);
await p.evaluate(() => { const m = window.__m; m.stop(); m.getStyle().layers.forEach((l) => { if (l.type === 'symbol' || l.type === 'circle' || /^(call|sel|cairn|asset|spark|way|run|corridor|road|building|steep)/.test(l.id) || ['land', 'vland', 'rmask', 'contour', 'coast', 'vcoast', 'bathy'].includes(l.id)) m.setLayoutProperty(l.id, 'visibility', 'none'); });
  document.head.insertAdjacentHTML('beforeend', '<style>body *{visibility:hidden!important}canvas.maplibregl-canvas{visibility:visible!important}</style>'); });
for (let i = 0; i < cams.length; i++) {
  const cam = JSON.parse(cams[i]);
  await p.evaluate((c) => { const m = window.__m; m.setPadding({ left: c.pl || 0, top: c.pt || 0, right: 0, bottom: 0 }); m.jumpTo({ center: c.at, zoom: c.z, pitch: c.p, bearing: c.b }); if (c.sky) m.setSky(c.sky); }, cam);
  await p.waitForTimeout(1500); await p.waitForFunction(() => window.__m.areTilesLoaded(), null, { timeout: 120000 }).catch(() => console.log('tiles late')); await p.waitForTimeout(3000);
  await p.evaluate(() => { const m = window.__m; m.setPaintProperty('land-day', 'raster-fade-duration', 0); m.triggerRepaint(); }); await p.waitForTimeout(+DPR > 1 ? 9000 : 3500);
  await p.screenshot({ path: `/tmp/ov/${tag}-${i}.png`, timeout: 120000 });
  const g = await p.evaluate(() => { const m = window.__m, P = (lo, la) => { const q = m.project([lo, la]); return [+q.x.toFixed(2), +q.y.toFixed(2)]; }, lon0 = -7, lat0 = 56.6, dx = 0.025, dy = 0.0125, nx = 177, ny = 169, at = []; for (let j = 0; j < ny; j++) for (let k = 0; k < nx; k++) at.push(P(lon0 + k * dx, lat0 + j * dy)); return { lon0, lat0, dx, dy, nx, ny, at, places: Object.fromEntries([['Wick', -3.092, 58.443], ['Thurso', -3.52, 58.59], ['Dingwall', -4.43, 57.595], ['HTS', -4.17, 57.69], ['Inverness', -4.226, 57.479], ['Fort William', -5.11, 56.82], ['Ullapool', -5.16, 57.9], ['Aviemore', -3.83, 57.19]].map((q) => [q[0], P(q[1], q[2])])) }; });
  writeFileSync(`/tmp/ov/${tag}-${i}.json`, JSON.stringify(g)); console.log(i, JSON.stringify(g.places));
}
await b.close(); srv.close();
