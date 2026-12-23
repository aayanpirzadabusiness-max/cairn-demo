// Loads the in-page data generator in Node (no browser) so data tests run fast.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
export const INDEX = process.env.CAIRN_INDEX || path.join(here, '..', 'site', 'index.html');

export function scriptById(html, id) {
  const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`));
  if (!m) throw new Error(`script #${id} not found`);
  return m[1];
}

/* the tests run as at 14 December 2026, 09:42, unless they ask for another day */
export const PINNED = '2026-12-14T09:42';
export function loadCairn(now = PINNED) {
  const html = readFileSync(INDEX, 'utf8');
  const ctx = { console, Intl, CAIRN_NOW: now };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(scriptById(html, 'cairn-data'), ctx);
  return { CAIRN: ctx.CAIRN, html };
}
