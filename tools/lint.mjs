// Lints the JavaScript inside site/index.html (the app, not the embedded data or the minified QR
// library) and site/sw.js with ESLint: undefined names, unused variables and common mistakes.
// Usage: npm run lint
import { readFileSync } from 'node:fs';
import { ESLint } from 'eslint';
import globals from 'globals';

const html = readFileSync('site/index.html', 'utf8');
const SKIP = new Set(['lib-qrcode', 'cairn-basemap', 'cairn-hero']);
const app = [...html.matchAll(/<script(?: id="([^"]*)")?[^>]*>([\s\S]*?)<\/script>/g)].filter((m) => !SKIP.has(m[1]) && m[2].trim()).map((m) => m[2]).join('\n');
const rules = { 'no-undef': 'error', 'no-unused-vars': ['error', { vars: 'local', args: 'none' }], 'no-redeclare': 'error', 'no-dupe-keys': 'error', 'no-unreachable': 'error', 'no-self-assign': 'error', 'no-cond-assign': ['error', 'except-parens'], 'no-func-assign': 'error', 'no-sparse-arrays': 'error', 'use-isnan': 'error', 'valid-typeof': 'error', 'no-dupe-else-if': 'error', 'no-unsafe-finally': 'error' };
const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: [
  { files: ['**/app.js'], languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: { ...globals.browser } }, rules },
  { files: ['**/sw.js'], languageOptions: { ecmaVersion: 2022, globals: { ...globals.serviceworker } }, rules }
] });
const res = [...await eslint.lintText(app, { filePath: 'app.js' }), ...await eslint.lintText(readFileSync('site/sw.js', 'utf8'), { filePath: 'sw.js' })];
const out = (await eslint.loadFormatter('stylish')).format(res);
const n = res.reduce((s, r) => s + r.errorCount + r.warningCount, 0);
console.log(n ? out : 'lint: no problems');
process.exitCode = n ? 1 : 0;
