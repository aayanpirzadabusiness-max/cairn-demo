// Browser click-through: every built section loads without console errors at phone and desktop size.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startServer } from './server.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');

const SIZES = [
  { name: 'phone', viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true },
  { name: 'desktop', viewport: { width: 1440, height: 900 } }
];

test('shell, register, palette and client sheet work with no console errors', async () => {
  const { srv, url } = await startServer();
  const browser = await chromium.launch();
  try {
    for (const s of SIZES) {
      const ctx = await browser.newContext(s);
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(url + '/#/register');
      await page.waitForSelector('#regTable tbody tr');
      // KPI figures agree with the data model
      const totals = await page.evaluate(() => CAIRN.data.totals);
      const clientsKpi = await page.textContent('[data-why="k-clients"]');
      assert.equal(clientsKpi.trim(), String(totals.clients));
      const rows = await page.$$eval('#regTable tbody tr', (r) => r.length);
      assert.equal(rows, 73);
      // No horizontal scroll at this width
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(overflow <= 0, `${s.name} horizontal overflow ${overflow}px`);
      // Tappable number explains itself
      await page.click('[data-why="k-assets"]');
      await page.waitForSelector('#whyDialog[open]');
      assert.match(await page.textContent('#whyBody'), /engine hours/);
      await page.keyboard.press('Escape');
      // Filter
      await page.fill('#regq', 'Tongue');
      assert.ok((await page.$$eval('#regTable tbody tr', (r) => r.length)) >= 1);
      await page.fill('#regq', '');
      // Command palette finds a vehicle by registration and opens its client
      const reg = await page.evaluate(() => CAIRN.data.assets.find((a) => a.reg).reg);
      await page.keyboard.press('Control+k');
      await page.waitForSelector('#palette[open]');
      await page.fill('#paletteInput', reg.replace(' ', '').toLowerCase());
      await page.keyboard.press('Enter');
      await page.waitForSelector('#clientDialog[open] .asset-card.hl');
      await page.keyboard.press('Escape');
      assert.deepEqual(errors, [], `${s.name} console errors`);
      await ctx.close();
    }
  } finally {
    await browser.close();
    srv.close();
  }
});
