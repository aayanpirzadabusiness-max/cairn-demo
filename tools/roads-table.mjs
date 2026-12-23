// Second half of the pack: works out the place-to-place table with the app's own route finder (src/locked/js/roads.js), so the table
// and the routes can never disagree, then writes the roads into src/locked/data.html.   node tools/roads-table.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
const J = JSON.parse(readFileSync('tools/data/build/roads-page.json', 'utf8')), places = JSON.parse(readFileSync('tools/data/roads/table.json', 'utf8')).places;
const ctx = { atob, window: { CAIRN_ROADS: J } }; vm.createContext(ctx); vm.runInContext(readFileSync('src/locked/js/roads.js', 'utf8'), ctx); const { ROAD } = ctx;
const t0 = performance.now(), s = places.map((a) => places.map((b) => a === b ? 0 : Math.round(ROAD.way(a, b).s))), m = places.map((a) => places.map((b) => a === b ? 0 : Math.round(ROAD.way(a, b).m)));
console.log(`${places.length} places, every trip both ways, in ${(performance.now() - t0).toFixed(0)} ms`);
J.keys = places; J.s = s; J.m = m;
const f = 'src/locked/data.html', h = readFileSync(f, 'utf8'), block = `<script id="cairn-roads">\n/* The road network the app finds its way through (tools/roads-pack.py), and the time in seconds and distance in metres between every two places */\nwindow.CAIRN_ROADS = ${JSON.stringify(J)};\n</script>`;
const re = /<script id="cairn-(?:routes|roads)">[\s\S]*?<\/script>/; if (!re.test(h)) throw new Error('no place for the roads in data.html');
writeFileSync(f, h.replace(re, () => block)); console.log(`${(block.length / 1024).toFixed(0)} KB in the page`);
