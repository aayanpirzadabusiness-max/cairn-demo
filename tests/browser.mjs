// Shared browser setup for tests and screenshots.
// - MapLibre (loaded from unpkg on the real site) is served from node_modules, so tests run offline.
// - Every other external host is blocked, which also proves the page copes without tiles.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
export const { chromium } = require('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/* The page runs on the real clock. Tests and pictures pin it to 14 December 2026, 09:42; pass { now } for another time or { now: null } for the real one. */
export async function prepareContext(ctx, { now = '2026-12-14T09:42' } = {}) {
  if (now) await ctx.addInitScript((t) => { window.CAIRN_NOW = t; }, now);
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => {
    const u = route.request().url();
    const m = u.match(/unpkg\.com\/maplibre-gl@[\d.]+\/dist\/(maplibre-gl\.(js|css))$/);
    if (m) {
      const body = readFileSync(path.join(root, 'node_modules', 'maplibre-gl', 'dist', m[1]));
      return route.fulfill({ status: 200, body, contentType: m[2] === 'js' ? 'text/javascript' : 'text/css', headers: { 'access-control-allow-origin': '*' } });
    }
    return route.abort('blockedbyclient');
  });
}

// Network failures for blocked external hosts are expected in this sandbox; anything else is a real error.
export function isRealError(text) {
  return !/net::ERR_BLOCKED_BY_CLIENT|Failed to load resource/.test(text);
}
