// The date range on every tyre is honest: it holds the most likely date, allows for a gauge being out and mileage changing, and narrows as readings come in.
import test from 'node:test'; import assert from 'node:assert/strict';
import { chromium, prepareContext } from './browser.mjs'; import { startServer } from './server.mjs';
test('forecast range: holds the likely date, is never just a few days wide a month out, and narrows with more readings', async () => {
  const { srv, url } = await startServer(); const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext(); await prepareContext(ctx, { now: '2026-12-22T07:05' }); const page = await ctx.newPage(); await page.goto(url + '/#/portal'); await page.waitForSelector('.v3c-fig');
    const r = await page.evaluate(() => {
      const F = window.CAIRN.FC || window.CAIRN.forecast, T = window.CAIRN.data.tyres.map((t) => F.tyre(t.id)).filter((f) => !f.none && f.p50 > 0), mid = (n) => { const s = T.filter((f) => f.n === n && f.p50 > 60 && f.p50 < 200).map((f) => (f.hi - f.lo) / f.p50).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
      return { bad: T.filter((f) => !(f.lo <= f.p50 && f.p50 <= f.hi && f.lo <= f.p10 && f.hi >= f.p90 && isFinite(f.hi))).length, tight: T.filter((f) => f.p50 >= 21 && f.p50 <= 45 && f.hi - f.lo < 10).length, one: mid(1), two: mid(2), said: document.querySelector('.v3c-to').textContent };
    });
    assert.equal(r.bad, 0, 'every range holds its likely date'); assert.equal(r.tight, 0, 'nothing a month out is given to within a few days'); if (r.two !== null) assert.ok(r.two < r.one, 'more readings, narrower range'); assert.match(r.said, /likely (early |mid-|late )[A-Z]|replacement point/);
  } finally { await browser.close(); srv.close(); }
});
