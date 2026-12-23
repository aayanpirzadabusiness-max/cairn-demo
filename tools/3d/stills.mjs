// Stills of every vehicle in every client colour, taken from the real 3D viewer, so a phone or an old laptop sees the same vehicles.
// node tools/3d/stills.mjs [types,comma] -> /tmp/w/still/<type>-<colour>.png, then python3 tools/3d/stills.py trims them into site/img/v
import { chromium } from '../../tests/browser.mjs'; import { startServer } from '../../tests/server.mjs'; import fs from 'node:fs';
const AX = { unit: 'stt', rigid: 'st', tanker: 'stt', tipper: 'sstt', trailer: 'sss', van: 'ss', pickup: 'ss', car: 'ss', tractor: 'ss', tele: 'ss' };
const SZ = { unit: '315/80 R22.5', rigid: '295/80 R22.5', tanker: '315/80 R22.5', tipper: '315/80 R22.5', trailer: '385/65 R22.5', van: '235/65 R16', pickup: '265/65 R17', car: '205/55 R16', tele: '460/70 R24' };
const PAINT = { white: 0xd4d8da, navy: 0x1d3a5f, forest: 0x24493b, graphite: 0x59636b, cream: 0xd8cbb0, teal: 0x1c5a64 };
const types = (process.argv[2] || Object.keys(AX).join()).split(','); fs.mkdirSync('/tmp/w/still', { recursive: true });
const html = `<!doctype html><meta charset=utf8><body style="margin:0;background:transparent"><div id=h style="width:1100px;height:640px"></div><script type=module>import * as m from './vendor/cairn3d.js'; window.m = m; window.go = (spec) => new Promise((ok) => { if (window.api) window.api.destroy(); window.api = m.mount(document.getElementById('h'), { wet: false, still: true, near: 1.06, room: () => 1, onReady: ok, onFail: (e) => ok(String(e)) }); window.api.load(spec, false); }); window.can = 1;</script>`;
fs.writeFileSync(new URL('../../site/_still.html', import.meta.url), html);
const { srv, url } = await startServer(), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1100, height: 640 } });
p.on('pageerror', (e) => console.log('ERR', e.message)); await p.goto(url + '/_still.html'); await p.waitForFunction(() => window.can);
for (const t of types) for (const k of ['white']) { /* see-through: one drawing serves every client */
  const tyres = []; [...AX[t]].forEach((r, i) => [1, -1].forEach((s) => (r === 't' ? ['outer', 'inner'] : ['single']).forEach((z) => tyres.push({ id: i + z + s, axle: i + 1, side: s, slot: z, size: t === 'tractor' ? (i ? '580/70 R38' : '480/70 R28') : SZ[t], level: 'none' }))));
  const e = await p.evaluate((s) => window.go(s), { type: t, view: 'nearside', selected: null, colors: { none: 0x8c9297 }, paint: PAINT[k], tyres }); if (e) console.log(t, k, e); await p.waitForTimeout(500);
  await p.screenshot({ path: `/tmp/w/still/${t}-${k}.png`, omitBackground: true });
}
await b.close(); srv.close(); fs.unlinkSync(new URL('../../site/_still.html', import.meta.url));
