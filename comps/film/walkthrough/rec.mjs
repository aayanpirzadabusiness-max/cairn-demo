/* Films the real app one frame at a time. The page's clock (timers, animation frames, CSS motion) only moves when we say, so every frame is
   exact however slow this machine is. node rec.mjs <scene> [test: only every nth frame] */
import { mkdirSync, copyFileSync, writeFileSync, rmSync, linkSync } from 'node:fs';
import { chromium, prepareContext, isRealError } from '/home/claude/cairn-demo/tests/browser.mjs'; import { startServer } from '/home/claude/cairn-demo/tests/server.mjs';
import { SCENES } from './scenes.mjs';
const [, , name, nth = '1', dprA = '2'] = process.argv, NTH = +nth, S = SCENES[name], OUT = `/tmp/w/walk/${NTH > 1 ? 'tst' : 'scr'}/${name}/`; rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
const { srv, url } = await startServer(); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const W = S.w || 1440, H = S.h || 900, ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +dprA, isMobile: !!S.phone, hasTouch: !!S.phone, serviceWorkers: 'block' }); await prepareContext(ctx, { now: S.now || '2026-12-22T11:05' });
await ctx.addInitScript(() => {
  localStorage.setItem('cairn-map3d', '3d'); localStorage.setItem('cairn-mapres', '2');
  const RN = performance.now.bind(performance), rR = window.requestAnimationFrame.bind(window), cR = window.cancelAnimationFrame.bind(window), sT = window.setTimeout.bind(window), cT = window.clearTimeout.bind(window), sI = window.setInterval.bind(window), cI = window.clearInterval.bind(window);
  let on = false, vt = 0, id = 1e7, raf = new Map(), tq = new Map(), muts = 0; const F = (window.__film = {});
  performance.now = () => (on ? vt : RN());
  window.requestAnimationFrame = (f) => { const k = ++id; if (on) raf.set(k, f); else { const r = rR((t) => { live.delete(k); if (on) raf.set(k, f); else f(t); }); live.set(k, r); } return k; }; const live = new Map();
  window.cancelAnimationFrame = (k) => { raf.delete(k); if (live.has(k)) { cR(live.get(k)); live.delete(k); } };
  window.setTimeout = (f, d = 0, ...a) => { if (!on || typeof f !== 'function') return sT(f, d, ...a); const k = ++id; tq.set(k, { t: vt + Math.max(0, +d || 0), f, a }); return k; }; window.clearTimeout = (k) => { tq.delete(k); cT(k); };
  window.setInterval = (f, d = 0, ...a) => { if (!on) return sI(f, d, ...a); const k = ++id; tq.set(k, { t: vt + d, f, a, e: Math.max(1, d) }); return k; }; window.clearInterval = (k) => { tq.delete(k); cI(k); };
  F.wait = (ms) => new Promise((r) => sT(r, ms)); F.on = () => { vt = RN(); on = true; F.t0 = vt; }; F.time = () => vt - F.t0; const known = new WeakSet();
  F.step = (dt) => {
    vt += dt; let g = 0; for (;;) { let n = null, nk; for (const [k, q] of tq) if (q.t <= vt && (!n || q.t < n.t)) { n = q; nk = k; } if (!n || g++ > 400) break; if (n.e) n.t += n.e; else tq.delete(nk); try { n.f(...n.a); } catch (e) { console.error('T ' + e.message); } }
    const q = [...raf.values()]; raf = new Map(); q.forEach((f) => { try { f(vt); } catch (e) { console.error('R ' + (e.stack || e.message).slice(0, 300)); } });
    let live2 = 0; document.getAnimations().forEach((a) => { if (a.timeline !== document.timeline) return; const end = a.effect ? a.effect.getComputedTiming().endTime : 0; if (!known.has(a)) { known.add(a); a.__b = vt - dt * 0.5; const c = a.currentTime; a.pause(); if (a.__late) a.__b = vt - (c || 0); } const t = vt - a.__b; if (t >= end && end !== Infinity) { if (a.playState !== 'finished') { live2++; try { a.finish(); } catch { a.cancel(); } } } else { a.currentTime = t; live2++; } });
    const m = muts; muts = 0; return { busy: q.length > 0 || live2 > 0 || m > 0 || !!F.busy, q: q.length, live2, m };
  };
  new MutationObserver((l) => { muts += l.length; }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  /* no makers' names in a film */
  const plain = (D) => { const N = { unit: 'Tractor unit', rigid: 'Rigid lorry', trailer: 'Trailer', van: 'Van', pickup: 'Pick-up', car: 'Car', tractor: 'Tractor', tele: 'Telehandler', tipper: 'Tipper', tanker: 'Tanker' }; D.assets.forEach((a) => { a.make = 'Registered ' + a.year; }); D.prospects.forEach((x) => x.vehicles.forEach((v) => { if (v.make) v.make = N[v.type] || 'Vehicle'; if (v.model) v.model = ''; })); D.tyres.forEach((t) => { ['brand', 'make', 'model', 'pattern'].forEach((k) => { if (typeof t[k] === 'string') t[k] = ''; }); }); };
  F.plain = () => plain(window.CAIRN.data);
  /* a finger on the glass */
  F.touches = []; F.tap = (x, y, t) => F.touches.push({ x, y, t }); F.finger = null;
  F.fx = () => { let e = document.getElementById('fxT'); if (!e) { e = document.createElement('div'); e.id = 'fxT'; e.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647'; document.documentElement.appendChild(e); }
    const t = F.time() / 1000, cl = (x) => Math.max(0, Math.min(1, x)), out = (k) => 1 - Math.pow(1 - k, 3); let h = '', any = 0; const top = document.querySelector('dialog[open]');
    F.touches.forEach((q) => { const a = cl((t - q.t + .46) / .26), z = cl((t - q.t - (q.hold || 0) - .10) / .30), k = out(cl((t - q.t + .08) / .1)) - out(cl((t - q.t - (q.hold || 0) - .04) / .16)); if (a <= 0 || z >= 1) return; any = 1; const p = q.path ? q.path(t - q.t) : [q.x, q.y], X = p[0] + 40 * (1 - out(a)), Y = p[1] + 54 * (1 - out(a)); h += `<div style="position:absolute;left:${X}px;top:${Y}px;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.36);box-shadow:0 0 0 1.5px rgba(255,255,255,.8),0 0 0 3px rgba(10,16,22,.28),0 6px 20px rgba(0,0,0,.35);opacity:${a * (1 - z)};transform:scale(${1.12 - .28 * k})"></div>`; });
    const G = F.finger; if (G) { any = 1; h += `<div style="position:absolute;left:${G.x}px;top:${G.y}px;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.36);box-shadow:0 0 0 1.5px rgba(255,255,255,.8),0 0 0 3px rgba(10,16,22,.28),0 6px 20px rgba(0,0,0,.35);opacity:${G.o ?? 1};transform:scale(${G.s ?? .86})"></div>`; }
    if (top && e.parentNode !== top) top.appendChild(e); else if (!top && e.parentNode !== document.documentElement) document.documentElement.appendChild(e); if (e.__h !== h) { e.__h = h; e.innerHTML = h; } F.busy = any; };
});
const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && isRealError(m.text()) && console.log('CON', m.text().slice(0, 300)));
await p.goto(url + (S.first || '/#/dashboard')); await p.waitForTimeout(1200); await p.evaluate(() => __film.plain()); const api = { p, url, sleep: (t) => p.waitForTimeout(t), go: (h) => p.evaluate((x) => { location.hash = x; }, h) };
await p.addStyleTag({ content: '*{caret-color:transparent!important} ::-webkit-scrollbar{display:none} .maplibregl-ctrl-attrib{opacity:.0!important} html{scrollbar-width:none} *:focus,*:focus-visible{outline:none!important}' + (S.css || '') });
await p.evaluate(async () => { const L = ['ops', 'north', 'west', 'yard', 'line', 'dawn'].map((n) => 'img/' + n + '.webp').concat(['unit', 'rigid', 'tanker', 'tipper', 'trailer', 'van', 'pickup', 'car', 'tractor', 'tele'].map((n) => 'img/v/' + n + '-white.webp')); await Promise.all(L.map((u) => new Promise((k) => { const i = new Image(); i.onload = i.onerror = k; i.src = './' + u; (window.__keep = window.__keep || []).push(i); }))); await CAIRN.ROAD.load(); });
await S.setup(api); await p.evaluate(() => { __film.on(); }); const T0 = Date.now(), N = Math.round(S.dur * 30), acts = (S.acts || []).slice().sort((x, y) => x[0] - y[0]); let dirty = true, ai = 0, last = null, shots = 0; const map = [];
/* taps are drawn by the page: work out where each one lands just before it is needed */
const spot = async (sel, dx = 0, dy = 0) => p.evaluate(([s, dx, dy]) => { const l = document.querySelectorAll(s.split('@@')[0]), i = +(s.split('@@')[1] || 0), e = l[i]; if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2 + dx, r.top + r.height / 2 + dy]; }, [sel, dx, dy]);
api.spot = spot; const taps = (S.taps || []).map((q) => ({ ...q, lead: 0 }));
for (let f = 0; f < N; f++) {
  const t = f / 30; for (const q of taps) if (!q.lead && t >= q.t - .5) { q.lead = 1; const s = await spot(q.sel, q.dx, q.dy); if (!s) { console.log('NO', q.sel); continue; } q.at = s; await p.evaluate(([x, y, tt, hold]) => { __film.touches.push({ x, y, t: tt, hold }); }, [s[0], s[1], q.t, q.hold || 0]); }
  for (const q of taps) if (q.lead === 1 && t >= q.t) { q.lead = 2; if (!q.nop) await p.evaluate((s) => { const e = document.querySelectorAll(s.split('@@')[0])[+(s.split('@@')[1] || 0)]; if (e) e.click(); }, q.sel); }
  while (ai < acts.length && acts[ai][0] <= t + 1e-6) { const r = acts[ai++]; if (typeof r[1] === 'string') await p.evaluate(r[1]); else await r[1](api); await p.evaluate(() => __film.wait(20)); }
  if (S.each) { const e = S.each(t); if (e) { await p.evaluate(e); dirty = true; } }
  const r = await p.evaluate(() => { const r = __film.step(1000 / 30); __film.fx(); return r; }); if (S.settle && r.busy) await p.evaluate(S.settle);
  dirty = dirty || r.busy || r.m > 0; if (f % NTH === 0) { if (dirty || !last) { dirty = false; last = String(f).padStart(4, '0'); await p.screenshot({ path: OUT + last + '.jpg', type: 'jpeg', quality: 91, animations: 'allow', caret: 'initial', timeout: 120000 }); shots++; } }
  map.push(last); if (f % 30 === 0) console.log(name, f, 'of', N, r.q, r.live2, r.m, ((Date.now() - T0) / Math.max(1, shots) / 1000).toFixed(2) + 's a shot'); 
}
writeFileSync(OUT + 'map.json', JSON.stringify(map)); console.log(name, 'done', shots, 'shots', ((Date.now() - T0) / 60000).toFixed(1), 'min'); await b.close(); srv.close();
