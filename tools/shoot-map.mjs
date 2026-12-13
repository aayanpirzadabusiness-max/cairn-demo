// Map audit screenshots at three zoom levels, desktop 1440 and phone 390, dark and light, for the
// 3D engine (MapLibre with terrain) and the 2D canvas engine.
// Usage: node tools/shoot-map.mjs <outdir> [engines=3d,canvas] [themes=dark,light] [sizes=desktop,phone] [views=region,town,yard]
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { startServer } from '../tests/server.mjs';
import { chromium, prepareContext, isRealError } from '../tests/browser.mjs';

const [out = 'shots/map', engines = '3d,canvas', themes = 'dark,light', sizesArg = 'desktop,phone', viewsArg = 'region,town,yard'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const SIZES = { desktop: { viewport: { width: 1440, height: 900 } }, phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
// Regional: A9 / A835 / A96 and Ben Wyvis. Town: Invergordon and Dingwall. Yard: Unit 2b, Inverbreakie Industrial Estate.
const VIEWS = {
  region: { desktop: { c: [-4.42, 57.66], z: 8.6, p: 52, b: -16 }, phone: { c: [-4.36, 57.64], z: 7.7, p: 45, b: -12 } },
  town: { desktop: { c: [-4.29, 57.655], z: 11.3, p: 48, b: -14 }, phone: { c: [-4.24, 57.68], z: 11.4, p: 42, b: -10 } },
  yard: { desktop: { c: [-4.1655, 57.6985], z: 16.2, p: 50, b: -18 }, phone: { c: [-4.1655, 57.6985], z: 16, p: 40, b: -12 } }
};
// keep the target clear of the command panel, telemetry strip and phone sheet
const PAD = { desktop: { left: 380, bottom: 260, top: 60, right: 0 }, phone: { top: 270, bottom: 330, left: 0, right: 0 } };
const { srv, url } = await startServer();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
for (const engine of engines.split(',')) for (const theme of themes.split(',')) for (const sz of sizesArg.split(',')) {
  const ctx = await browser.newContext({ ...SIZES[sz], colorScheme: theme });
  await prepareContext(ctx);
  await ctx.addInitScript(([th, en]) => {
    try { localStorage.setItem('cairn-theme', th); localStorage.setItem('cairn-map3d', en === '3d' ? '3d' : '2d'); if (en === 'canvas') localStorage.setItem('cairn-mapengine', 'canvas'); } catch (e) {}
  }, [theme, engine]);
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && isRealError(m.text())) errors.push(`${engine} ${sz} ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${engine} ${sz} ${e.message}`));
  await page.goto(url + '/#/map', { waitUntil: 'load' });
  await page.waitForFunction((en) => en === 'canvas' ? !!window.CAIRN_FLAT : !!(window.CAIRN_MAP && window.CAIRN_MAP.loaded()), engine, { timeout: 60000 });
  for (const v of viewsArg.split(',')) {
    const cam = VIEWS[v][sz];
    await page.evaluate(([cam, en, pad]) => {
      if (en === 'canvas') window.CAIRN_FLAT.jumpTo(cam.c[0], cam.c[1], cam.z, pad);
      else window.CAIRN_MAP.jumpTo({ center: cam.c, zoom: cam.z, pitch: cam.p, bearing: cam.b, padding: pad });
    }, [cam, engine, PAD[sz]]);
    await page.waitForTimeout(800);
    await page.waitForFunction((en) => en === 'canvas' ? window.CAIRN_FLAT.loaded() : (window.CAIRN_MAP.loaded() && window.CAIRN_MAP.areTilesLoaded()), engine, { timeout: 90000 }).catch(() => console.log('timeout waiting for tiles', engine, v));
    await page.waitForTimeout(engine === 'canvas' ? 600 : 2500);
    await page.evaluate(() => { const m = document.getElementById('mapMode'); if (m) m.hidden = true; });
    const ov = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth }));
    if (ov.sw > ov.w) console.log('OVERFLOW', engine, sz, theme, v, JSON.stringify(ov));
    const file = path.join(out, `${v}-${engine}-${sz}-${theme}.png`);
    await page.screenshot({ path: file });
    console.log(file);
  }
  await ctx.close();
}
await browser.close();
srv.close();
if (errors.length) { console.error('CONSOLE ERRORS:\n' + [...new Set(errors)].join('\n')); process.exitCode = 1; }
