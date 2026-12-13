// Screenshots for review: node tools/shoot.mjs <outdir> <route> [route...]
// Each route is "#/view" optionally followed by "|action" where action is a small script run in the page.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { startServer } from '../tests/server.mjs';
import { chromium, prepareContext, isRealError } from '../tests/browser.mjs';

const [out = 'shots', ...routes] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { srv, url } = await startServer();
const browser = await chromium.launch();
const errors = [];
const sizes = [
  { name: 'phone', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { name: 'tablet', viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1, hasTouch: true },
  { name: 'desktop', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }
].filter((s) => !process.env.SIZES || process.env.SIZES.split(',').includes(s.name));
for (const theme of (process.env.THEMES || 'dark').split(',')) {
  for (const s of sizes) {
    const ctx = await browser.newContext({ ...s, colorScheme: theme, locale: 'en-GB', timezoneId: 'Europe/London' });
    await prepareContext(ctx);
    const th = process.env.LIGHT ? 'light' : 'dark';
    await ctx.addInitScript((t) => { try { localStorage.setItem('cairn-theme', t); } catch (e) {} }, th);
    if (process.env.MAP3D) await ctx.addInitScript(() => { try { localStorage.setItem('cairn-map3d', '3d'); } catch (e) {} });
    if (process.env.DIR) await ctx.addInitScript((d) => { try { localStorage.setItem('cairn-direction', d); } catch (e) {} }, process.env.DIR);
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error' && isRealError(m.text())) errors.push(`${s.name} ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`${s.name} ${e.message}`));
    for (const r of routes.length ? routes : ['#/register']) {
      const [hash, action] = r.split('|');
      await page.goto('about:blank');
      await page.goto(url + '/' + hash, { waitUntil: 'load' });
      await page.waitForTimeout(hash.includes('map') ? 4500 : 400);
      if (action) { await page.evaluate(action); await page.waitForTimeout(+(process.env.WAIT || 400)); }
      const slug = (hash.replace(/[#/?=&]+/g, '-').replace(/^-|-$/g, '') || 'home') + (action ? '-' + action.replace(/\W+/g, '').slice(0, 20) : '');
      const file = path.join(out, `${slug}-${process.env.DIR || 'firth'}-${s.name}-${theme}.png`);
      const ov = await page.evaluate(() => { const w = document.documentElement.clientWidth; const bad = []; document.querySelectorAll('body *').forEach((el) => { const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1 && getComputedStyle(el).position !== 'fixed' && !el.closest('.maplibregl-map, [data-hscroll], .ml-list, .map-ctrls, .tr-chips, .seg, .table-wrap, .flat')) bad.push((el.className || el.tagName).toString().slice(0, 40) + ' ' + Math.round(r.right)); }); return { sw: document.documentElement.scrollWidth, w, bad: bad.slice(0, 6) }; });
      if (ov.sw > ov.w || ov.bad.length) console.log('OVERFLOW', s.name, theme, hash, JSON.stringify(ov));
      await page.screenshot({ path: file, fullPage: process.env.FULL === '1' });
      console.log(file);
    }
    await ctx.close();
  }
}
await browser.close();
srv.close();
if (errors.length) { console.error('CONSOLE ERRORS:\n' + errors.join('\n')); process.exit(1); }
