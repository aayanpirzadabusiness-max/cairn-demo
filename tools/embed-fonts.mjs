// One-off: embeds the two typefaces (Archivo + Inter, latin subset, OFL) into site/index.html
// so the page is self-contained and works offline. Usage: node tools/embed-fonts.mjs <dir with .woff2 files>
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('usage: node tools/embed-fonts.mjs <font dir>'); process.exit(1); }
const b64 = (f) => readFileSync(path.join(dir, f)).toString('base64');
const range = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';
const css = `
/* Archivo (display) with IBM Plex Sans or IBM Plex Mono (interface, per direction), SIL Open Font License, latin subset */
@font-face { font-family: "Archivo"; font-style: normal; font-display: swap; font-weight: 100 900; font-stretch: 62% 125%; src: url(data:font/woff2;base64,${b64('archivo-latin-wdth-normal.woff2')}) format("woff2"); unicode-range: ${range}; }
@font-face { font-family: "IBM Plex Sans"; font-style: normal; font-display: swap; font-weight: 100 700; src: url(data:font/woff2;base64,${b64('ibm-plex-sans-latin-wght-normal.woff2')}) format("woff2"); unicode-range: ${range}; }
@font-face { font-family: "IBM Plex Mono"; font-style: normal; font-display: swap; font-weight: 400; src: url(data:font/woff2;base64,${b64('ibm-plex-mono-latin-400-normal.woff2')}) format("woff2"); unicode-range: ${range}; }
@font-face { font-family: "IBM Plex Mono"; font-style: normal; font-display: swap; font-weight: 500 700; src: url(data:font/woff2;base64,${b64('ibm-plex-mono-latin-500-normal.woff2')}) format("woff2"); unicode-range: ${range}; }
`;
const file = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'site', 'index.html');
let html = readFileSync(file, 'utf8');
html = html.replace(/\/\*FONTS:start\*\/[\s\S]*?\/\*FONTS:end\*\//, `/*FONTS:start*/${css}/*FONTS:end*/`);
writeFileSync(file, html);
console.log('fonts embedded', (css.length / 1024).toFixed(0), 'KB');
