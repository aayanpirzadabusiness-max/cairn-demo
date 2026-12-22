// The page's source lives in src/ as readable pieces; site/index.html is those pieces joined end to end, unchanged.
//   node tools/src.mjs join    write site/index.html from src/
//   node tools/src.mjs check   fail if site/index.html and src/ differ (part of npm run check)
import { readFileSync, writeFileSync } from 'node:fs';
const order = JSON.parse(readFileSync('src/order.json', 'utf8'));
const joined = order.map((f) => readFileSync('src/' + f, 'utf8')).join('');
const OUT = 'site/index.html';
if (process.argv[2] === 'join') { writeFileSync(OUT, joined); console.log(`joined ${order.length} files, ${(joined.length / 1e6).toFixed(2)} MB`); }
else if (readFileSync(OUT, 'utf8') !== joined) { console.error('site/index.html does not match src/. Edit src/, then run: npm run join'); process.exitCode = 1; }
else console.log('src: matches site/index.html');
