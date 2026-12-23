import { chromium } from '/home/claude/cairn-demo/tests/browser.mjs'; import { readFileSync } from 'node:fs';
const V = '/tmp/w/vid/', let_ = readFileSync(V + 'letters.svg', 'utf8'), logo = readFileSync(V + 'logo-rev.svg', 'utf8'), f = (n) => 'data:font/woff2;base64,' + readFileSync(V + `set/${n}.woff2`).toString('base64'); const b = await chromium.launch();
const css = `<style>@font-face{font-family:A;src:url(${f('archivo')});font-weight:100 900}@font-face{font-family:X;src:url(${f('plex')});font-weight:100 700}body{margin:0;color:#fff}svg{display:block}</style>`;
const go = async (w, h, html, out) => { const p = await b.newPage({ viewport: { width: w, height: h } }); await p.setContent(css + html); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150); await p.screenshot({ path: V + out, omitBackground: true }); await p.close(); };
/* the big ghost letters behind the tablet, fading out downward */
const ghost = (w, h, W, y) => `<div style="position:absolute;left:${(w - W) / 2}px;top:${y}px;width:${W}px;-webkit-mask:linear-gradient(#000 0%,rgba(0,0,0,.75) 45%,transparent 96%)">${let_.replace('<svg', `<svg width="${W}"`)}</div>`;
await go(1080, 1920, ghost(1080, 1920, 960, 405), 'gv.png'); await go(1920, 1080, ghost(1920, 1080, 1560, 26), 'gw.png');
await go(300, 65, logo.replace('<svg', '<svg width="300"'), 'lrw.png');
await go(700, 150, '<p style="font:300 47px/1.2 A;letter-spacing:-.02em;margin:0">Every tyre counted down.<br>Every van in sight.</p>', 'capv.png'); await go(420, 84, '<p style="font:300 30px/1.25 A;letter-spacing:-.02em;margin:0;text-align:right">Every tyre counted down.<br>Every van in sight.</p>', 'capw.png');
await go(1400, 300, logo.replace('<svg', '<svg width="1400"'), 'lend.png'); await go(1200, 110, '<p style="font:300 80px/1.25 A;letter-spacing:-.015em;margin:0;text-align:center">Confidence in every journey</p>', 'tag.png'); await go(1000, 70, '<p style="font:400 46px/1.4 X;margin:0;text-align:center">highlandtyreservices.com</p>', 'web.png');
await b.close();
