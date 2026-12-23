// Removes styles nothing uses any more. node tools/prune-css.mjs [regex of class names to drop outright, except in 15-world.css and later]
// Needs postcss (npm i postcss somewhere, path in PC). A selector goes if one of its classes or ids appears nowhere in the page's HTML or JS.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const req = createRequire((process.env.PC || '/tmp/w/pc') + '/x.js'), postcss = req('postcss'); const root = path.resolve(import.meta.dirname, '..');
const order = JSON.parse(fs.readFileSync(root + '/src/order.json')), css = order.filter((f) => f.endsWith('.css')), code = order.filter((f) => !f.endsWith('.css')).map((f) => fs.readFileSync(root + '/src/' + f, 'utf8')).join('\n');
const words = new Set(code.match(/[A-Za-z][\w-]*/g)), pre = [...new Set(code.match(/[A-Za-z][\w-]*-(?=['"`]\s*\+)/g) || [])], drop = process.argv[2] ? new RegExp(process.argv[2]) : null;
const live = (c) => words.has(c) || pre.some((p) => c.startsWith(p)) || /^(maplibregl|is-|has-)/.test(c); let gone = 0, before = 0, after = 0;
for (const f of css) {
  const p = root + '/src/' + f, t = fs.readFileSync(p, 'utf8'), tree = postcss.parse(t), late = parseInt(path.basename(f)) >= 15; before += t.length;
  tree.walkRules((r) => { if (r.parent.type === 'atrule' && /keyframes/.test(r.parent.name)) return; const keep = r.selectors.filter((s) => { const plain = s.replace(/\[[^\]]*\]/g, '').replace(/:not\([^)]*\)/g, ''), cs = [...plain.matchAll(/[.#]([A-Za-z][\w-]*)/g)].map((m) => m[1]); if (drop && !late && cs.some((c) => drop.test(c))) return false; return cs.every(live); }); if (!keep.length) { gone++; r.remove(); } else if (keep.length < r.selectors.length) r.selectors = keep; });
  tree.walkAtRules((a) => { if (/media|supports|container/.test(a.name) && a.nodes && !a.nodes.some((x) => x.type !== 'comment')) a.remove(); });
  const o = tree.toString(); after += o.length; if (o !== t) fs.writeFileSync(p, o);
}
console.log('rules removed', gone, 'bytes', before, '->', after);
