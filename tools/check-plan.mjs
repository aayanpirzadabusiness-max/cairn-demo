// Route planner checks in the browser: every van's day is a continuous timeline, the callout is inserted where the
// van is when dispatched, the suggestion is the earliest arrival, and vans never jump. node tools/check-plan.mjs
import { chromium, prepareContext } from '../tests/browser.mjs';
import { startServer } from '../tests/server.mjs';
const { srv, url } = await startServer(); const b = await chromium.launch();
const ctx = await b.newContext(); await prepareContext(ctx);
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(url + '/#/pitch'); await p.waitForTimeout(400);
const r = await p.evaluate(async () => {
  const out = [];
  const W = window; // app internals are exposed for checks
  const O0 = W.CAIRN.OPS.get(), call = O0.openCall;
  const sug = W.CAIRN.OPS.suggest(call, call.dispatched);
  out.push('suggest: ' + sug.map((x) => x.v.name + ' arrive ' + Math.round(x.arrive) + ' leave ' + Math.round(x.leave) + ' drive ' + Math.round(x.drive) + ' +' + Math.round(x.added) + ' | ' + x.why).join(' || '));
  const check = (O, label) => {
    O.vans.forEach((v) => {
      let t = 7 * 60, bad = 0;
      v.tl.segs.forEach((g) => { if (Math.abs(g.t0 - t) > 0.05) bad++; if (g.t1 < g.t0 - 0.01) bad++; t = g.t1; });
      if (Math.abs(t - v.back) > 0.05) bad++;
      let jump = 0, prev = null;
      for (let m = 7 * 60; m <= 18 * 60; m += 1) { const q = W.CAIRN.OPS.vanAt(v, m); if (prev) { const d = Math.hypot((q.lon - prev.lon) * 31, (q.lat - prev.lat) * 69); if (d > 3.5) jump++; } prev = q; }
      out.push(label + ' ' + v.name + ': ' + v.jobs.length + ' stops, back ' + Math.round(v.back) + ', gaps/overlaps ' + bad + ', jumps>3.5mi/min ' + jump + (v.jobs.some((j) => j.kind === 'callout') ? ', callout at ' + Math.round(v.jobs.find((j) => j.kind === 'callout').start) : ''));
    });
  };
  check(O0, 'plan');
  await W.CAIRN.ROAD.load(); check(W.CAIRN.OPS.get(), 'legs');
  localStorage.setItem('cairn-assign', JSON.stringify({ [call.id]: sug[0].v.id })); W.CAIRN.OPS.reset();
  const O1 = W.CAIRN.OPS.get(); check(O1, 'assigned');
  const v1 = O1.vans.find((v) => v.id === sug[0].v.id), cj = v1.jobs.find((j) => j.kind === 'callout');
  out.push('callout job start ' + Math.round(cj.start) + ' expected ' + Math.round(sug[0].arrive) + ' back ' + Math.round(v1.back) + ' expected ' + Math.round(sug[0].back));
  const due = W.CAIRN.data.assets.filter((a) => W.CAIRN.OPS.joinOption(a) && !W.CAIRN.OPS.joinOption(a).on).slice(0, 5).map((a) => { const j = W.CAIRN.OPS.joinOption(a); return a.ident + ' ' + a.clientId + ' -> ' + j.v.name + ' +' + Math.round(j.add) + ' back ' + Math.round(j.back); });
  out.push('joins: ' + due.join(' ; '));
  localStorage.removeItem('cairn-assign'); W.CAIRN.OPS.reset();
  return out.join('\n');
});
console.log(r); if (errs.length) console.log('ERRORS', errs);
await b.close(); srv.close();
