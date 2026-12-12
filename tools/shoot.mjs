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
  { name: 'phone', viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { name: 'desktop', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }
];
for (const theme of (process.env.THEMES || 'dark').split(',')) {
  for (const s of sizes) {
    const ctx = await browser.newContext({ ...s, colorScheme: theme });
    await prepareContext(ctx);
    if (process.env.LIGHT) await ctx.addInitScript(() => { try { localStorage.setItem('cairn-theme', 'light'); } catch (e) {} });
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
      await page.screenshot({ path: file, fullPage: process.env.FULL === '1' });
      console.log(file);
    }
    await ctx.close();
  }
}
await browser.close();
srv.close();
if (errors.length) { console.error('CONSOLE ERRORS:\n' + errors.join('\n')); process.exit(1); }
