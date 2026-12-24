/* ======================================================================
   THE ROADS (tools/roads-fetch.py, roads-net.py, roads-pack.py)
   Every junction and stretch of road between the workshop, 51 postcode districts and every vehicle, from OpenStreetMap,
   with the time each stretch takes and the turns that may be made. CAIRN finds its own way through it, so a van that
   is half-way along a road turns off at the nearest junction, and nothing is asked of any server.
   Ferries are left out: a tyre van cannot count on one in winter. Junctions, times and turns are in the page;
   the bends of the roads load from data/roads.json, and until they do lines run straight from junction to junction.
   ====================================================================== */
var ROAD = (function () {
  var R = window.CAIRN_ROADS, G = null, bends = null, waiting = null, trees = {}, ways = {}, kept = 0;
  function reader(s) {
    var b = atob(s), i = 0;
    return function () { var v = 0, k = 1, c; do { c = b.charCodeAt(i++); v += (c & 127) * k; k *= 128; } while (c & 128); return v % 2 ? -(v + 1) / 2 : v / 2; };
  }
  /* each stretch has two numbers, one per direction: 2k the way it was drawn, 2k + 1 back again. Times in tenths of a second. */
  function graph() {
    if (G) return G;
    var r = reader(R.b), n = R.n, E = R.e * 2, x = 0, y = 0, i, k, last = 0;
    G = { x: [], y: [], a: new Int32Array(E).fill(-1), z: new Int32Array(E).fill(-1), t: new Float64Array(E), w: new Float64Array(E), m: new Float64Array(E), name: new Uint16Array(R.e), out: [], inn: [], next: [], cost: [], E: E };
    for (i = 0; i < n; i++) { x += r(); y += r(); G.x.push(x / 1e5); G.y.push(y / 1e5); G.out.push([]); G.inn.push([]); }
    for (k = 0; k < R.e; k++) {
      var a = last + r(), z = a + r(), nm = r(), m = r(), t = r(), w = t + r(), tb = r(); last = a;
      G.a[2 * k] = a; G.z[2 * k] = z; G.t[2 * k] = t; G.w[2 * k] = w; G.m[2 * k] = G.m[2 * k + 1] = m; G.name[k] = nm; G.out[a].push(2 * k); G.inn[z].push(2 * k);
      if (tb !== 1 << 20) { G.t[2 * k + 1] = t + tb; G.w[2 * k + 1] = t + tb + r(); G.a[2 * k + 1] = z; G.z[2 * k + 1] = a; G.out[z].push(2 * k + 1); G.inn[a].push(2 * k + 1); }
    }
    for (i = 0; i < n; i++) G.inn[i].forEach(function (e) { G.next[e] = []; G.cost[e] = []; G.out[i].forEach(function (o) { var c = r(); if (c >= 0) { G.next[e].push(o); G.cost[e].push(c); } }); });
    return G;
  }
  function at(k) { var v = R.at[k]; return v === undefined ? null : typeof v === 'number' ? [v] : v; }
  var TURN_ROUND = 275; /* tenths of a second to turn round in the road */
  /* the best ways out from a place, a vehicle, or a point part-way along a stretch { e, t }. The search spreads only as far as it has to
     and picks up where it left off, so a trip across town costs next to nothing and a second trip from the same spot is quicker still. */
  function spread(from) {
    var g = graph(), T = { D: new Float64Array(g.E).fill(Infinity), P: new Int32Array(g.E).fill(-1), done: new Uint8Array(g.E), hd: [], he: [] };
    function start(e, d) { if (d < T.D[e]) { T.D[e] = d; push(T, d, e); } }
    if (typeof from === 'string') at(from).forEach(function (n) { g.out[n].forEach(function (e) { start(e, g.w[e]); }); });
    else { var f = g.t[from.e] ? from.t / g.t[from.e] : 0; start(from.e, g.w[from.e] * (1 - f)); if (g.a[from.e ^ 1] >= 0) start(from.e ^ 1, g.w[from.e ^ 1] * f + TURN_ROUND); }
    return T;
  }
  function push(T, d, e) { var hd = T.hd, he = T.he, i = hd.length; while (i) { var p = (i - 1) >> 1; if (hd[p] <= d) break; hd[i] = hd[p]; he[i] = he[p]; i = p; } hd[i] = d; he[i] = e; }
  function pop(T) { var hd = T.hd, he = T.he, e = he[0], d = hd.pop(), l = he.pop(), n = hd.length, i = 0; if (n) { for (;;) { var c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hd[c + 1] < hd[c]) c++; if (hd[c] >= d) break; hd[i] = hd[c]; he[i] = he[c]; i = c; } hd[i] = d; he[i] = l; } return e; }
  /* the last stretch of the best way to a point */
  function reach(T, to) {
    var g = graph(), best = -1, goal = {}; at(to).forEach(function (n) { g.inn[n].forEach(function (e) { goal[e] = 1; if (T.done[e] && (best < 0 || T.D[e] < T.D[best])) best = e; }); });
    while (T.hd.length && (best < 0 || T.hd[0] < T.D[best])) {
      var e = pop(T); if (T.done[e]) continue; T.done[e] = 1;
      var nx = g.next[e], cs = g.cost[e]; for (var j = 0; j < nx.length; j++) { var o = nx[j], d = T.D[e] + cs[j] + g.w[o]; if (d < T.D[o]) { T.D[o] = d; T.P[o] = e; push(T, d, o); } }
      if (goal[e] && (best < 0 || T.D[e] < T.D[best])) best = e;
    }
    return best;
  }
  /* the way from one to the other: s seconds, m metres, and for each stretch when the van is on it */
  function way(from, to) {
    var key = typeof from === 'string' ? from + '>' + to : null, W = key && ways[key]; if (W) return W;
    if (!at(to) || typeof from === 'string' && !at(from)) return null;
    if (key && !trees[from] && ++kept > 160) { trees = {}; ways = {}; kept = 1; } /* enough for a day's planning, without filling a phone's memory */
    var g = graph(), T = key ? trees[from] || (trees[from] = spread(from)) : spread(from), here = key && at(from).some(function (n) { return at(to).indexOf(n) >= 0; });
    var L = []; for (var e = here ? -1 : reach(T, to); e >= 0; e = T.P[e]) L.unshift(e);
    var t = 0, m = 0; W = { from: from, to: to, on: [], skip: 0 };
    L.forEach(function (e, i) {
      var len = g.t[e], cut = 0;
      if (i) t += g.cost[L[i - 1]][g.next[L[i - 1]].indexOf(e)];
      else if (!key) { cut = e === from.e ? from.t : g.t[from.e] ? (1 - from.t / g.t[from.e]) * len : 0; if (e !== from.e) t += TURN_ROUND; }
      W.on.push({ e: e, cut: cut, t0: t, t1: t + len - cut, m0: m }); t += len - cut; m += len ? g.m[e] * (1 - cut / len) : g.m[e];
    });
    W.s = t / 10; W.m = m; if (key) ways[key] = W; return W;
  }
  /* where a van is after the share f of the time: the stretch, and how far along it in time */
  function spot(W, f) {
    if (!W.on.length) return null;
    var t = Math.max(0, Math.min(1, f)) * W.s * 10, i = 0; while (i < W.on.length - 1 && W.on[i + 1].t0 <= t) i++;
    var o = W.on[i]; return { e: o.e, t: o.cut + Math.max(0, Math.min(o.t1 - o.t0, t - o.t0)), i: i };
  }
  function metres(W, f) { var p = spot(W, f); if (!p) return 0; var o = W.on[p.i], len = graph().t[o.e]; return o.m0 + (len ? graph().m[o.e] * (p.t - o.cut) / len : 0); }
  function load() {
    return waiting || (waiting = fetch('data/roads.json').then(function (r) { if (!r.ok) throw new Error('roads'); return r.json(); }).then(function (j) { take(j); return true; }));
  }
  function take(j) {
    var g = graph(), r = reader(j.b), B = [];
    for (var k = 0; k < R.e; k++) { var c = r(), e = 2 * k, x = Math.round(g.x[g.a[e]] * 1e5), y = Math.round(g.y[g.a[e]] * 1e5), t = 0, L = []; while (c--) { x += r(); y += r(); t += r(); L.push([x / 1e5, y / 1e5, t]); } B.push(L); }
    bends = B; shaped = {};
  }
  /* a stretch as [lon, lat, tenths of a second along it] */
  var shaped = {};
  function shape(e) {
    if (shaped[e]) return shaped[e];
    var g = graph(), k = e >> 1, f = g.t[2 * k], b = g.t[e], S = [[g.x[g.a[2 * k]], g.y[g.a[2 * k]], 0]].concat(bends ? bends[k] : [], [[g.x[g.z[2 * k]], g.y[g.z[2 * k]], f]]);
    if (e & 1) S = S.map(function (p) { return [p[0], p[1], f ? b * (1 - p[2] / f) : 0]; }).reverse();
    return (shaped[e] = S);
  }
  function point(p) {
    var S = shape(p.e), i = 1; while (i < S.length - 1 && S[i][2] < p.t) i++;
    var a = S[i - 1], b = S[i], f = b[2] > a[2] ? Math.max(0, Math.min(1, (p.t - a[2]) / (b[2] - a[2]))) : 1; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }
  function where(W, f) { var p = spot(W, f); return p ? point(p) : null; }
  /* the road driven between two moments of a trip */
  function line(W, f0, f1) {
    var a = spot(W, Math.min(f0, f1)), b = spot(W, Math.max(f0, f1)); if (!a) return null;
    var out = [point(a)];
    for (var i = a.i; i <= b.i; i++) shape(W.on[i].e).forEach(function (q) { if ((i > a.i || q[2] > a.t) && (i < b.i || q[2] < b.t)) { var l = out[out.length - 1]; if (l[0] !== q[0] || l[1] !== q[1]) out.push([q[0], q[1]]); } });
    out.push(point(b)); return f0 <= f1 ? out : out.reverse();
  }
  /* the numbered roads a trip uses, in order, leaving out anything under two miles */
  function via(W) {
    var g = graph(), L = [];
    W.on.forEach(function (o, i) { var nm = R.names[g.name[o.e >> 1]], m = (i + 1 < W.on.length ? W.on[i + 1].m0 : W.m) - o.m0; if (!/^[AB]\d/.test(nm)) return; var l = L[L.length - 1]; if (l && l.n === nm) l.m += m; else L.push({ n: nm, m: m }); });
    return L.filter(function (l) { return l.m > 3200; }).reduce(function (o, l) { if (o[o.length - 1] !== l.n) o.push(l.n); return o; }, []);
  }
  return { way: way, spot: spot, metres: metres, where: where, line: line, via: via, load: load, take: take, has: function (k) { return at(k) !== null; }, get ready() { return !!bends; }, get meta() { return R.meta; } };
})();
if (window.CAIRN) { window.CAIRN.ROAD = ROAD; }
