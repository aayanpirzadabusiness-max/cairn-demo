// Loads the in-page data generator in Node (no browser) so data tests run fast.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
export const INDEX = path.join(here, '..', 'site', 'index.html');

export function scriptById(html, id) {
  const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`));
  if (!m) throw new Error(`script #${id} not found`);
  return m[1];
}

export function loadCairn() {
  const html = readFileSync(INDEX, 'utf8');
  const ctx = { console };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(scriptById(html, 'cairn-data'), ctx);
  return { CAIRN: ctx.CAIRN, html };
}
