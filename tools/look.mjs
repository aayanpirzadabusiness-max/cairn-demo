// Look at the page without opening it: one picture holding every screen asked for.
//   node tools/look.mjs portal                      desktop, dark
//   node tools/look.mjs portal,map phone light      phone, light
//   node tools/look.mjs all desktop dark full       whole pages, not just the first view
// Screens: pitch check portal savings register map inspect triage dashboard (or all). Writes out/look.jpg and prints page errors.
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium, prepareContext, isRealError } from '../tests/browser.mjs';
import { startServer } from '../tests/server.mjs';
const [what = 'portal', ...opt] = process.argv.slice(2), ALL = 'pitch,check,portal,savings,register,map,inspect,triage,dashboard';
const screens = (what === 'all' ? ALL : what).split(','), phone = opt.includes('phone'), theme = opt.includes('light') ? 'light' : 'dark', full = opt.includes('full');
const size = phone ? { width: 390, height: 844 } : { width: 1440, height: 900 };
mkdirSync('out', { recursive: true });
const { srv, url } = await startServer();
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: size, deviceScaleFactor: 1, locale: 'en-GB', timezoneId: 'Europe/London', reducedMotion: 'reduce' });
await prepareContext(ctx); await ctx.addInitScript((t) => { try { localStorage.setItem('cairn-theme', t); } catch {} }, theme);
const p = await ctx.newPage(), errs = [], shots = [];
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && isRealError(m.text()) && errs.push(m.text()));
for (const s of screens) {
  await p.goto(url + '/#/' + s); await p.waitForTimeout(s === 'map' ? 6000 : s === 'portal' ? 3500 : 1200);
  shots.push([s, (await p.screenshot({ type: 'jpeg', quality: 88, fullPage: full })).toString('base64')]);
}
const cols = Math.min(shots.length, phone ? 5 : shots.length > 1 ? 2 : 1), w = phone ? 300 : cols === 1 ? 1200 : 760;
const s = await b.newPage({ viewport: { width: cols * (w + 12) + 12, height: 400 } });
await s.setContent(`<body style="margin:12px;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:12px;align-items:start;background:#777;font:600 13px sans-serif">${shots.map(([n, d]) => `<div>${n}<img style="width:100%;display:block" src="data:image/jpeg;base64,${d}"></div>`).join('')}</body>`);
await s.waitForTimeout(300); await s.screenshot({ path: 'out/look.jpg', type: 'jpeg', quality: 84, fullPage: true });
console.log(errs.join('\n') || 'no page errors', '-> out/look.jpg'); await b.close(); srv.close();
