<script id="cairn-app">
(function () {
'use strict';
var D = window.CAIRN.data, U = D.util, TODAY = D.meta.todayDay;

/* ---------- Formatting (British) ---------- */
var nf = new Intl.NumberFormat('en-GB');
var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function n(x) { return nf.format(Math.round(x)); }
function dShort(iso) { var p = iso.split('-'); return +p[2] + ' ' + MONTHS[+p[1] - 1]; }
function dLong(iso) { var p = iso.split('-'); return +p[2] + ' ' + MONTHS[+p[1] - 1] + ' ' + p[0]; }
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function $(sel, root) { return (root || document).querySelector(sel); }
function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } }
function plural(k, one, many) { return k === 1 ? one : (many || one + 's'); }
var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ======================================================================
   RULES: facts from the latest readings and the UK rules in CLAUDE.md.
   (Forecasts and the risk score come in the forecasting step.)
   ====================================================================== */
function tyreAgeYears(t) { return (TODAY - (U.day(t.dotYear + '-01-01') + (t.dotWeek - 1) * 7)) / 365.25; }
function lastReading(t) { return t.readings.length ? t.readings[t.readings.length - 1] : null; }
var ISSUE = {
  steer10:   { level: 'red',   rank: 1, title: 'Over 10 years old on a front steer axle', short: 'Steer tyre over 10 years', d: 'Banned on HGV front steered axles. Replace before the next run.' },
  legal:     { level: 'red',   rank: 2, title: 'Within 0.5 mm of the legal tread limit', short: 'Near legal limit', d: 'HGV 1 mm across three-quarters of the tread width; van and car 1.6 mm across the central three-quarters. Both all the way round.' },
  bulge:     { level: 'red',   rank: 3, title: 'Sidewall damage recorded', short: 'Sidewall damage', d: 'Recorded at the last tyre check. Off the road until checked.' },
  policy:    { level: 'amber', rank: 4, title: 'Within 0.6 mm of the replacement point', short: 'Near replacement point', d: 'Fleet policy is usually 3 mm on road tyres. Plan the change.' },
  pressure:  { level: 'amber', rank: 5, title: 'Repeat under-inflation', short: 'Repeat under-inflation', d: 'Low at two visits in a row. Opens an investigation: valve, puncture or rim.' },
  shoulder:  { level: 'amber', rank: 6, title: 'Uneven shoulder wear', short: 'Uneven shoulder wear', d: 'Inner or outer shoulder wearing faster: the wheel alignment needs checking. The workshop does laser alignment for cars and vans.' },
  retorque:  { level: 'amber', rank: 7, title: 'Re-torque check open', short: 'Re-torque check open', d: 'Wheel nuts to be re-checked after 30 min standing or 25 to 50 miles.' },
  steer9:    { level: 'amber', rank: 8, title: 'Steer tyre reaching 10 years', short: 'Steer tyre nearing 10 years', d: 'Plan the change before the 10-year ban applies.' },
  overdue:   { level: 'amber', rank: 9, title: 'Tyre check overdue', short: 'Tyre check overdue', d: 'Past the interval in the tyre plan. This is not the safety inspection on the operator licence, which the operator books separately.' }
};
var ISSUE_ORDER = ['steer10', 'legal', 'bulge', 'policy', 'pressure', 'shoulder', 'retorque', 'steer9', 'overdue'];

var FACTS = (function () {
  var byAsset = {}, byClient = {}, counts = {}, assetsFlagged = {};
  ISSUE_ORDER.forEach(function (k) { counts[k] = 0; assetsFlagged[k] = {}; });
  var openRetorque = {}; D.fittings.forEach(function (f) { if (!f.retorque) openRetorque[f.tyreId] = f; });
  function add(a, key, tyre, detail) {
    (byAsset[a.id] = byAsset[a.id] || []).push({ key: key, tyre: tyre, detail: detail, level: ISSUE[key].level, rank: ISSUE[key].rank });
    counts[key]++; assetsFlagged[key][a.id] = 1;
  }
  D.assets.forEach(function (a) {
    var c = D.clientById[a.clientId];
    a.tyreIds.forEach(function (tid) {
      var t = D.tyreById[tid], r = lastReading(t), age = tyreAgeYears(t);
      if (a.cls === 'HGV' && t.axle === 1 && t.role === 'steer') {
        if (age >= 10) add(a, 'steer10', t, 'DOT ' + t.dot + ', ' + age.toFixed(1) + ' years');
        else if (age >= 9) add(a, 'steer9', t, 'DOT ' + t.dot + ', ' + age.toFixed(1) + ' years');
      }
      if (r) {
        var min = Math.min.apply(null, r.tread);
        if (t.legalMm !== null && min <= t.legalMm + 0.5) add(a, 'legal', t, min.toFixed(1) + ' mm');
        else if (min <= t.policyMm + 0.6) add(a, 'policy', t, min.toFixed(1) + ' mm against ' + t.policyMm + ' mm');
        if (r.cond === 'Sidewall bulge') add(a, 'bulge', t, r.cond);
        var prev = t.readings.length > 1 ? t.readings[t.readings.length - 2] : null;
        if (prev && r.psi < t.targetPsi * 0.9 && prev.psi < t.targetPsi * 0.9) add(a, 'pressure', t, prev.psi + ' then ' + r.psi + ' psi, target ' + t.targetPsi);
        if ((t.role === 'steer' || t.role === 'front' || t.role === 'cfront') && Math.abs(r.tread[0] - r.tread[2]) >= 1.2) add(a, 'shoulder', t, (r.tread[0] < r.tread[2] ? 'Inner ' : 'Outer ') + 'shoulder ' + Math.abs(r.tread[0] - r.tread[2]).toFixed(1) + ' mm lower');
      }
      if (openRetorque[tid]) add(a, 'retorque', t, 'Fitted ' + dShort(openRetorque[tid].date) + ' at ' + openRetorque[tid].torqueNm + ' Nm');
    });
    var last = a.visitDays && a.visitDays.length ? a.visitDays[a.visitDays.length - 1] : null;
    var due = last !== null ? U.nextDue(a, last) : U.day(c.joined) + 21;
    a.inspectionDue = U.iso(due);
    a.lastInspection = last !== null ? U.iso(last) : null;
    if (due < TODAY) add(a, 'overdue', null, last !== null ? 'Last inspected ' + dShort(U.iso(last)) : 'Not yet inspected');
  });
  Object.keys(byAsset).forEach(function (id) { byAsset[id].sort(function (x, y) { return x.rank - y.rank; }); });
  D.clients.forEach(function (c) {
    var list = [];
    c.assetIds.forEach(function (id) { (byAsset[id] || []).forEach(function (f) { list.push({ assetId: id, f: f }); }); });
    list.sort(function (x, y) { return x.f.rank - y.f.rank; });
    byClient[c.id] = list;
  });
  var redAssets = D.assets.filter(function (a) { return byAsset[a.id] && byAsset[a.id][0].level === 'red'; });
  var amberAssets = D.assets.filter(function (a) { return byAsset[a.id] && byAsset[a.id][0].level === 'amber'; });
  var onSchedule = D.assets.filter(function (a) { return U.day(a.inspectionDue) >= TODAY; }).length;
  var awaiting = D.assets.filter(function (a) { return !a.visitDays.length; }).length;
  return { byAsset: byAsset, byClient: byClient, counts: counts, assetsFlagged: assetsFlagged, redAssets: redAssets, amberAssets: amberAssets, onSchedule: onSchedule, awaiting: awaiting, openRetorque: openRetorque };
})();
function worstOf(assetId) { var l = FACTS.byAsset[assetId]; return l && l.length ? l[0] : null; }
function levelOf(assetId) { var w = worstOf(assetId); return w ? w.level : 'green'; }

/* ======================================================================
   FORECAST ENGINE
   Wear rate per tyre blends its own readings with its cohort:
     rate = (n * own + K * cohort) / (n + K),  n = reading pairs, K = 2
   Likely range from the rate's spread (cohort spread shrinking as readings add up):
     earliest (P10) uses rate + 1.28 sd, latest (P90) uses rate - 1.28 sd.
   Road tyres in mm per 1,000 miles; tractors, telehandlers in mm per 100 engine hours.
   ====================================================================== */
/* Every drive in CAIRN comes from the road network in roads.js. Between places the time and distance are looked up; to or from a
   vehicle they are worked out on the spot. Whole minutes and whole miles, so the figures on a screen always add up. */
var PLACES = window.CAIRN_ROADS, MIDX = {}; PLACES.keys.forEach(function (k, i) { MIDX[k] = i; });
function wayMin(W) { return W ? Math.round(W.s * (1 + ASSUME.traffic / 100) / 60) : 0; }
function mMin(a, b) { if (a === b) return 0; var i = MIDX[a], j = MIDX[b]; return wayMin(i !== undefined && j !== undefined ? { s: PLACES.s[i][j] } : ROAD.way(a, b)); }
function milesTo(a, b) { if (a === b) return 0; var i = MIDX[a], j = MIDX[b], W = i !== undefined && j !== undefined ? { m: PLACES.m[i][j] } : ROAD.way(a, b); return W ? W.m / 1609.344 : 0; }
function mMi(a, b) { return Math.round(milesTo(a, b)); }
/* the drive from HTS to where a vehicle actually stands, not to the middle of its town */
function driveOf(a) { return { min: mMin('BASE', a.id), mi: mMi('BASE', a.id) }; }
/* one drive in a van's day: the road it takes, where the van is on it, and the miles */
function wayOf(g) { return g.way || ROAD.way(g.from, g.to); }
function legLine(g) { return ROAD.line(wayOf(g), g.f0, g.f1) || []; }
function legMiles(g, f0) { var W = wayOf(g); return Math.abs(ROAD.metres(W, g.f1) - ROAD.metres(W, f0 === undefined ? g.f0 : f0)) / 1609.344; }
var ASSUME_DEFAULT = { traffic: 5, dayOffRoad: { HGV: 800, TRL: 350, LCV: 450, AGRI: 600, PLANT: 550 }, callout: 180, mpg: 30, fuel: 1.45, workMin: 25, kCohort: 2,
  labour: 45, ecoPct: 3, vehMpg: { HGV: 8.5, LCV: 30 }, managedMargin: 10, fullUplift: 20, lifeLost: 10, alignPrice: 95 };
/* how each fleet pays, which decides who pays for a callout. Pay as you go and the managed contract pay for each one; the full contract has them included.
   Sample customers: set from their place in the list, so every screen says the same. The real ones come from the customer's agreement. */
var DEALS = { payg: { name: 'Pay as you go', callout: false }, managed: { name: 'Managed contract', callout: false }, full: { name: 'Full outsourcing', callout: true } };
function dealOf(clientId) { var i = -1; D.clients.some(function (c, k) { if (c.id === clientId) { i = k; return true; } return false; }); return DEALS[['managed', 'payg', 'managed', 'full', 'payg'][Math.max(0, i) % 5]]; }
var ASSUME = (function () {
  var d = JSON.parse(JSON.stringify(ASSUME_DEFAULT));
  try { var s = JSON.parse(store('cairn-assume') || 'null'); if (s && s.dayOffRoad) { Object.keys(d).forEach(function (k) { if (s[k] === undefined) s[k] = d[k]; }); return s; } } catch {}
  return d;
})();
function saveAssume() { store('cairn-assume', JSON.stringify(ASSUME)); FC.reset(); }
var AXLE_W = { steer: 1, drive: 0.85, lift: 0.7, rearsteer: 0.75, trailer: 0.7, front: 0.9, rear: 0.75, cfront: 0.9, crear: 0.75, agfront: 0.6, agrear: 0.6, tele: 0.65 };
var FC = (function () {
  var cache = null;
  var READ_MM = 0.2, USE_VAR = 0.15; /* one reading is usually within 0.2 mm; miles or hours usually within 15% of the yearly average */
  function sxxOf(p) { var m = p.reduce(function (q, x) { return q + x[0]; }, 0) / p.length; return p.reduce(function (q, x) { return q + (x[0] - m) * (x[0] - m); }, 0); }
  function unitPer(a) { return a.basis === 'hours' ? 100 : 1000; }
  function perDay(a) { return a.annualUse / 365 / unitPer(a); }
  function tyre(t) {
    var a = D.assetById[t.assetId], co = D.cohorts[t.role], K = ASSUME.kCohort;
    var cMu = (co.rate[0] + co.rate[1]) / 2, cSd = (co.rate[1] - co.rate[0]) / 4, per = unitPer(a), pd = perDay(a);
    var rs = t.readings;
    if (!rs.length) return { t: t, a: a, none: true, n: 0, rate: cMu, sd: cSd, per: per, pd: pd };
    var pts = rs.map(function (r) { return [r.use, Math.min.apply(null, r.tread)]; });
    var own = null, n = 0, span = pts[pts.length - 1][0] - pts[0][0];
    if (pts.length > 1 && span >= per * 0.25) {
      var mx = 0, my = 0; pts.forEach(function (p) { mx += p[0]; my += p[1]; }); mx /= pts.length; my /= pts.length;
      var sxy = 0, sxx = 0; pts.forEach(function (p) { sxy += (p[0] - mx) * (p[1] - my); sxx += (p[0] - mx) * (p[0] - mx); });
      own = Math.max(0, -(sxy / sxx) * per); n = pts.length - 1;
    }
    var rate = own === null ? cMu : (n * own + K * cMu) / (n + K);
    var sd = cSd * Math.sqrt(K / (n + K));
    var last = rs[rs.length - 1], since = Math.max(0, TODAY - last.day);
    var mmNow = Math.max(0, Math.min.apply(null, last.tread) - rate * pd * since);
    function daysTo(level, r) { var rem = mmNow - level; if (rem <= 0) return 0; return r > 0 ? rem / (r * pd) : 9999; }
    var early = rate + 1.2816 * sd, late = Math.max(rate * 0.35, rate - 1.2816 * sd);
    /* what we tell people is wider than the wear rate alone, because two more things move the date: a gauge can be READ_MM out, and mileage changes from week to week.
       A reading that is out also bends this tyre's own wear rate, most when its readings are close together, so the range still narrows with every visit. */
    var w = own === null ? 0 : n / (n + K), sdR = Math.sqrt(sd * sd + (own === null ? 0 : Math.pow(w * READ_MM * per / Math.sqrt(sxxOf(pts)), 2)));
    var rem = Math.max(0.05, mmNow - t.policyMm), rel = Math.sqrt(Math.pow(READ_MM / rem, 2) + Math.pow(rate > 0 ? sdR / rate : 0, 2) + USE_VAR * USE_VAR), spread = Math.exp(1.2816 * Math.sqrt(Math.log(1 + rel * rel)));
    return { t: t, a: a, n: n, own: own, cohort: cMu, rate: rate, sd: sd, per: per, pd: pd, mmNow: mmNow, last: last, since: since,
      p50: daysTo(t.policyMm, rate), p10: daysTo(t.policyMm, early), p90: daysTo(t.policyMm, late),
      lo: Math.min(daysTo(t.policyMm, early), daysTo(t.policyMm, rate) / spread), hi: Math.max(daysTo(t.policyMm, late), daysTo(t.policyMm, rate) * spread),
      legal50: t.legalMm === null ? null : daysTo(t.legalMm, rate),
      useLeft: rate > 0 ? Math.max(0, (mmNow - t.policyMm) / rate * per) : null };
  }
  function build() {
    var byTyre = {}, byAsset = {};
    D.tyres.forEach(function (t) { byTyre[t.id] = tyre(t); });
    D.assets.forEach(function (a) {
      var dr = driveOf(a), remote = dr ? Math.min(1, dr.min / 150) : 0.3;
      var flags = FACTS.byAsset[a.id] || [], red = flags.some(function (f) { return f.level === 'red'; });
      var best = { s: 0, tyre: null, why: [] };
      a.tyreIds.forEach(function (id) {
        var f = byTyre[id], t = f.t, w = AXLE_W[t.role] || 0.7, chance = 0, why = [];
        if (!f.none) { chance = Math.pow(Math.max(0, Math.min(1, 1 - f.p10 / 120)), 1.2); if (f.p10 < 120) why.push(f.p10 < 1 ? 'Estimated at the ' + t.policyMm + ' mm replacement point now, with wear since the last reading' : 'Could reach the ' + t.policyMm + ' mm replacement point in ' + daysTxt(f.p10) + (daysTxt(f.p50) === daysTxt(f.p10) ? '' : ' (likely ' + daysTxt(f.p50) + ')')); }
        var age = tyreAgeYears(t);
        if (a.cls === 'HGV' && t.role === 'steer' && age >= 8) { chance = Math.max(chance, Math.min(1, (age - 8) / 2)); why.push('Steer tyre ' + age.toFixed(1) + ' years old (limit 10)'); }
        var tf = flags.filter(function (x) { return x.tyre && x.tyre.id === id; });
        tf.forEach(function (x) { chance = Math.max(chance, x.level === 'red' ? 1 : 0.55); if (why.indexOf(ISSUE[x.key].short) < 0) why.unshift(ISSUE[x.key].short + (x.detail ? ' (' + x.detail + ')' : '')); });
        var s = chance * w;
        if (s > best.s) best = { s: s, tyre: f, why: why.concat(t.role === 'steer' ? ['Steer axle: worst place for a failure'] : []) };
      });
      if (flags.some(function (x) { return x.key === 'overdue'; })) { best.s = Math.max(best.s, 0.45); best.why.push('Tyre check overdue'); }
      var base = red ? 1 : best.s, score = Math.round(100 * (0.7 * base + 0.3 * base * remote));
      if (dr && base > 0.2) best.why.push(driveTxtMin(dr.min) + ' from Invergordon: a breakdown there costs more');
      byAsset[a.id] = { score: score, worst: best.tyre, why: best.why, remote: remote, red: red };
    });
    return { byTyre: byTyre, byAsset: byAsset };
  }
  function get() { return cache || (cache = build()); }
  /* Level of a vehicle 'off' days from today, from the forecast (for the time machine) */
  function levelAt(a, off, tyreOnly) {
    if (!off && !tyreOnly) return levelOf(a.id);
    var g = get(), lv = 'green';
    a.tyreIds.forEach(function (id) {
      var f = g.byTyre[id], t = f.t, age = tyreAgeYears(t) + off / 365.25;
      if (a.cls === 'HGV' && t.axle === 1 && t.role === 'steer') { if (age >= 10) lv = 'red'; else if (age >= 9 && lv === 'green') lv = 'amber'; }
      if (!f.none) {
        var mm = f.mmNow - f.rate * f.pd * off;
        if (t.legalMm !== null && mm <= t.legalMm + 0.5) lv = 'red';
        else if (mm <= t.policyMm + 0.6 && lv === 'green') lv = 'amber';
      }
    });
    (FACTS.byAsset[a.id] || []).forEach(function (x) { if (x.level === 'red') lv = 'red'; else if (lv === 'green' && (x.key === 'pressure' || x.key === 'shoulder')) lv = 'amber'; });
    return lv;
  }
  /* £ at risk for a set of vehicles in the next 'days': tyres that reach the replacement point or break a rule */
  function atRisk(assets, days) {
    var g = get(), tot = 0, tyres = 0, vehicles = 0, rows = [];
    assets.forEach(function (a) {
      var hit = a.tyreIds.map(function (id) { return g.byTyre[id]; }).filter(function (f) {
        var red = (FACTS.byAsset[a.id] || []).some(function (x) { return x.level === 'red' && x.tyre && x.tyre.id === f.t.id; });
        return red || (!f.none && f.p10 <= days);
      });
      if (!hit.length) return;
      var cls = a.cls in ASSUME.dayOffRoad ? a.cls : 'HGV';
      var tyreCost = hit.reduce(function (s, f) { var co = D.cohorts[f.t.role]; return s + co.price + co.fitting; }, 0);
      var v = tyreCost + ASSUME.callout + ASSUME.dayOffRoad[cls];
      tot += v; tyres += hit.length; vehicles++; rows.push({ a: a, hit: hit, tyreCost: tyreCost, v: v });
    });
    return { total: tot, tyres: tyres, vehicles: vehicles, rows: rows };
  }
  return { get: get, tyre: function (id) { return get().byTyre[id]; }, asset: function (id) { return get().byAsset[id]; }, levelAt: levelAt, atRisk: atRisk, reset: function () { cache = null; } };
})();
function fmtGBP(v) { return '£' + n(v); }
/* an estimate is shown at the precision it has: two significant figures from £10,000, three below */
function aboutGBP(v) { var d = Math.abs(v) >= 10000 ? 2 : 3, m = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.abs(v) || 1)) + 1 - d)); return fmtGBP(Math.round(v / m) * m); }
function daysTxt(d) { if (d <= 0) return 'now'; if (d < 1.5) return '1 day'; if (d < 60) return n(d) + ' days'; if (d < 730) return n(d / 30.4) + ' months'; return 'over 2 years'; }
function dateIn(d) { return dShort(U.iso(TODAY + Math.round(d))); }

/* ======================================================================
   ROUTE PLANNER
   Flagged vehicles grouped by area; each run starts and ends at the workshop. Towns are put in order nearest-first and
   improved by 2-opt; inside a town the van goes from vehicle to vehicle, one client at a time, the shortest way round.
   Every drive is counted, to the vehicle and between vehicles, so a run only takes on what fits a 9-hour day.
   A town next to a run is pulled in when it adds under 10 minutes of driving.
   ====================================================================== */
var PLAN = (function () {
  var memo = null;
  function tourMin(seq) { var s = 0, p = 'BASE'; seq.forEach(function (k) { s += mMin(p, k); p = k; }); return s + mMin(p, 'BASE'); }
  function order(stops) {
    var left = stops.slice(), seq = [], p = 'BASE';
    while (left.length) { left.sort(function (x, y) { return mMin(p, x) - mMin(p, y); }); p = left.shift(); seq.push(p); }
    var improved = true;
    while (improved) {
      improved = false;
      for (var i = 0; i < seq.length - 1; i++) for (var j = i + 1; j < seq.length; j++) {
        var cand = seq.slice(0, i).concat(seq.slice(i, j + 1).reverse(), seq.slice(j + 1));
        if (tourMin(cand) < tourMin(seq)) { seq = cand; improved = true; }
      }
    }
    return seq;
  }
  /* miles from one vehicle to the next through a list, starting at p and heading on to q */
  function along(L, p, q) { var s = 0; L.forEach(function (a) { s += milesTo(p, a.id); p = a.id; }); return s + (q ? milesTo(p, q) : 0); }
  /* the shortest way through a few vehicles: nearest first, then turn stretches round while that saves miles */
  function through(L, p, q) {
    var left = L.slice(), out = [], at = p;
    while (left.length) { left.sort(function (x, y) { return milesTo(at, x.id) - milesTo(at, y.id) || (x.id < y.id ? -1 : 1); }); out.push(left.shift()); at = out[out.length - 1].id; }
    for (var better = true; better;) { better = false; for (var i = 0; i < out.length - 1; i++) for (var j = i + 1; j < out.length; j++) { var c = out.slice(0, i).concat(out.slice(i, j + 1).reverse(), out.slice(j + 1)); if (along(c, p, q) < along(out, p, q) - 0.01) { out = c; better = true; } } }
    return out;
  }
  /* the stops of a run, in driving order: one per client in each town, its vehicles in the order the van meets them */
  function stopsFor(seq, L) {
    var stops = [], p = 'BASE';
    seq.forEach(function (k, i) {
      var q = seq[i + 1] || 'BASE', by = {}, left = []; L.forEach(function (a) { if (districtOf(a) !== k) return; if (!by[a.clientId]) left.push(by[a.clientId] = []); by[a.clientId].push(a); });
      while (left.length) {
        var near = function (G) { return Math.min.apply(null, G.map(function (a) { return milesTo(p, a.id); })); };
        left.sort(function (x, y) { return near(x) - near(y) || (x[0].id < y[0].id ? -1 : 1); }); var G = through(left.shift(), p, left.length ? null : q);
        stops.push({ kind: 'planned', clientId: G[0].clientId, district: k, assets: G }); p = G[G.length - 1].id;
      }
    });
    return stops;
  }
  function drive(stops) { var p = 'BASE', t = 0, m = 0, go = function (to) { t += mMin(p, to); m += milesTo(p, to); p = to; }; stops.forEach(function (s) { s.assets.forEach(function (a) { go(a.id); }); }); go('BASE'); return { min: t, mi: m }; }
  function build() {
    var g = FC.get(), byD = {}, DAY = 540; /* a 9-hour working day: driving plus time at each vehicle */
    D.assets.forEach(function (a) {
      var lv = levelOf(a.id); if (lv === 'green') return;
      var k = D.clientById[a.clientId].districtKey; if (MIDX[k] === undefined) return;
      (byD[k] = byD[k] || []).push({ k: k, a: a, score: g.byAsset[a.id].score });
    });
    var zones = {};
    Object.keys(byD).forEach(function (k) {
      var z = D.districts.filter(function (d) { return d.key === k; })[0].zone;
      var zz = zones[z] || (zones[z] = { zone: z, all: [], score: 0 });
      byD[k].forEach(function (x) { zz.score += x.score; zz.all.push(x); });
    });
    var runs = [], used = {}, day = function (seq, L) { var S = stopsFor(seq, L.map(function (x) { return x.a; })), d = drive(S); return { seq: seq, pick: L, stops: S, min: d.min, mi: d.mi, total: d.min + L.length * ASSUME.workMin + (d.min + L.length * ASSUME.workMin > BREAK_AT - HOURS.open * 60 ? BREAK_MIN : 0) }; };
    Object.keys(zones).map(function (z) { return zones[z]; }).sort(function (x, y) { return y.score - x.score; }).some(function (z) {
      z.all.sort(function (x, y) { return y.score - x.score; });
      var best = day([], []);
      z.all.forEach(function (x) {
        if ((best.pick.length + 1) * ASSUME.workMin > DAY) return;
        var t = day(best.seq.indexOf(x.k) < 0 ? order(best.seq.concat([x.k])) : best.seq, best.pick.concat([x])); if (t.total <= DAY) best = t;
      });
      if (!best.pick.length) return false; /* nothing there fits a day at this traffic figure */
      best.seq.forEach(function (k) { used[k] = 1; });
      runs.push({ id: 'R' + (runs.length + 1), zone: z.zone, zoneName: D.zones[z.zone], day: best, pulled: [], waiting: z.all.length - best.pick.length }); return runs.length === 3;
    });
    /* pull in a flagged town nearby when all its vehicles add under 10 minutes of driving */
    Object.keys(byD).forEach(function (k) {
      if (used[k]) return;
      var best = null;
      runs.forEach(function (r) {
        for (var i = 0; i <= r.day.seq.length; i++) {
          var seq = r.day.seq.slice(0, i).concat([k], r.day.seq.slice(i)); if (tourMin(seq) - tourMin(r.day.seq) >= 10) continue;
          var t = day(seq, r.day.pick.concat(byD[k])), add = t.min - r.day.min; if (add < 10 && t.total <= DAY && (!best || add < best.add)) best = { r: r, t: t, add: add };
        }
      });
      if (best) { best.r.pulled.push({ key: k, add: best.add }); best.r.day = best.t; used[k] = 1; }
    });
    runs.forEach(function (r) {
      var d = r.day, apart = d.seq.map(function (k) { return drive(stopsFor([k], d.pick.filter(function (x) { return x.k === k; }).map(function (x) { return x.a; }))); });
      r.seq = d.seq; r.stops = d.stops; r.vehicles = d.stops.reduce(function (o, s) { return o.concat(s.assets); }, []);
      r.driveMin = d.min; r.mi = Math.round(d.mi); r.workMin = r.vehicles.length * ASSUME.workMin;
      r.separateMi = Math.round(apart.reduce(function (s, x) { return s + x.mi; }, 0)); r.separateMin = apart.reduce(function (s, x) { return s + x.min; }, 0);
      r.savedMi = Math.max(0, r.separateMi - r.mi);
      r.litres = r.savedMi / ASSUME.mpg * 4.546;
      r.fuelGBP = r.litres * ASSUME.fuel;
      r.bookar = 'BK-' + (24800 + runs.indexOf(r) * 7); delete r.day;
    });
    return { runs: runs, byD: byD };
  }
  return { get: function () { return memo || (memo = build()); }, reset: function () { memo = null; }, order: order, tourMin: tourMin, drive: drive };
})();
window.CAIRN.facts = FACTS; window.CAIRN.FC = FC; window.CAIRN.PLAN = PLAN;

/* ---------- The operations clock ----------
   Every clock face shows the real time in the Highlands. While the vans are out on a working day, the plan, the
   vans and the callout follow it. Outside those hours every van would be in the yard, so the operations screens
   show the plan part-way through the morning (09:42) and say so; at a weekend that is the next working day's plan. */
var SHOW_AT = 9 * 60 + 42;
var DEMO_NOW = SHOW_AT;
var CLOCK = (function () {
  var c = U.clock(), work = U.workday(TODAY), opsDay = U.nextWorkday(TODAY), held = false, T;
  var FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function out(min) { return work && min >= 7 * 60 + 5 && min < 15 * 60 + 30; }
  T = {
    min: c.min, live: out(c.min), opsDay: opsDay, stale: false, on: null,
    word: work ? 'today' : FULL[U.dow(opsDay)], poss: work ? 'today\'s' : FULL[U.dow(opsDay)] + '\'s',
    get held() { return held; },
    /* the simulated day always starts at 09:42 */
    hold: function () { held = true; DEMO_NOW = SHOW_AT; },
    release: function () { held = false; DEMO_NOW = T.live ? T.min : SHOW_AT; },
    key: function () { return D.meta.today + (T.live ? ' live' : ' shown'); },
    tick: function () {
      var t = U.clock();
      if (t.iso !== D.meta.today) { T.stale = true; return; }
      if (t.min === T.min) return;
      var was = T.live; T.min = t.min; T.live = out(t.min);
      if (!held) DEMO_NOW = T.live ? T.min : SHOW_AT;
      if (was !== T.live) freshDay();
      if (T.on) T.on(was !== T.live);
    }
  };
  DEMO_NOW = T.live ? T.min : SHOW_AT;
  /* what was assigned, added or signed off belongs to one day: a new day starts clean. Inspections waiting to sync are kept. */
  function freshDay() {
    if (store('cairn-day') === T.key()) return;
    store('cairn-day', T.key());
    try {
      ['cairn-assign', 'cairn-call', 'cairn-join', 'cairn-ct'].forEach(function (k) { localStorage.removeItem(k); });
      var f = JSON.parse(localStorage.getItem('cairn-fit') || 'null'); if (f) localStorage.setItem('cairn-fit', JSON.stringify({ fitter: f.fitter }));
    } catch {}
  }
  freshDay();
  if (!window.CAIRN_NOW) {
    (function next() { setTimeout(function () { T.tick(); next(); }, 60050 - Date.now() % 60000); })();
    /* back to a laptop left open overnight: start the new day */
    document.addEventListener('visibilitychange', function () { if (document.hidden) return; T.tick(); if (T.stale && !document.querySelector('dialog[open]')) location.reload(); });
  }
  return T;
})();
/* when the sample callout came in: 11 minutes before the day is first opened, then kept for an hour and a half */
function sampleCallAt() {
  if (CLOCK.held || !CLOCK.live) return SHOW_AT - 11;
  var s = null; try { s = JSON.parse(store('cairn-ct') || 'null'); } catch {}
  if (s !== null && DEMO_NOW >= s && DEMO_NOW - s < 90) return s;
  store('cairn-ct', String(DEMO_NOW - 11));
  return DEMO_NOW - 11;
}
function callId(min) { return 'C-' + hm(min).replace(':', ''); }
var ACCESS = {"IV1":[10,1],"IV2":[9,1],"IV3":[11,4],"IV4":[16,3],"IV5":[16,4],"IV6":[11,1],"IV8":[10,1],"IV9":[22,5],"IV10":[22,4],"IV14":[15,2],"IV15":[17,3],"IV17":[12,2],"IV21":[14,1],"IV26":[10,1],"IV27L":[16,2],"IV27T":[11,2],"IV28":[13,1],"IV36":[13,1],"IV40":[14,4],"IV54":[17,7],"IV63":[17,3],"KW8":[15,8],"KW9":[12,1],"KW10":[11,1],"PH32":[15,9],"PH33":[13,4],"PH41":[10,1]}; /* steepest climb within 4 km of each district: [grade %, stretches], tools/build-access.py */
function hm(min) { min = ((Math.round(min) % 1440) + 1440) % 1440; return ('0' + Math.floor(min / 60)).slice(-2) + ':' + ('0' + min % 60).slice(-2); }
var VANS = { count: Math.max(1, Math.min(4, +(store('cairn-vans') || 3))) };
var CALLOUT_MIN = 45; /* time at a roadside callout, minutes (assumption, shown wherever it is used) */
var BREAK_MIN = 30, BREAK_AT = 11 * 60 + 30; /* a half-hour break, taken after the first vehicle finished from 11:30 (assumption) */
var DETOUR_MAX = 10;  /* a vehicle joins a run when it adds under about 10 minutes of driving */
var OVERTIME_MAX = 30; /* ...and the van is back no more than 30 minutes after the workshop closes (assumption) */
function addedJoins() { try { return JSON.parse(store('cairn-join') || '{}'); } catch { return {}; } }

function placeOf(k) { var a = D.assetById[k]; if (a) return { lon: a.lon, lat: a.lat, town: D.clientById[a.clientId].town.replace(/ \(.*\)$/, '') }; if (k === 'BASE') return { lon: D.base.lon, lat: D.base.lat, town: 'Invergordon' }; var d = D.districts.filter(function (x) { return x.key === k; })[0]; return d ? { lon: d.lon, lat: d.lat, town: d.town.replace(/ \(.*\)$/, '') } : null; }

/* ======================================================================
   TODAY'S OPERATIONS (shared by the control room and the technicians' tablets)
   The clock is CLOCK above. HTS has four technicians; each van takes one
   of the planned runs and works it from 07:00 in the planned order. A van's day is a timeline of
   drives (on real roads, timed stretch by stretch) and stops (time at each vehicle). Every drive runs to the vehicle itself,
   and from one vehicle to the next. A callout assigned to a van is inserted where the van is when it is dispatched:
   a van at a job finishes the vehicle it is on and comes back later for the rest; a van on the road leaves it at the
   nearest junction that gets it there soonest, or turns round. Vehicles added to a run go in at the cheapest point. Fitters without a van work the
   two workshop bays.
   ====================================================================== */
var OPS = (function () {
  var memo = null;
  function word(k) { return k === 1 ? 'one' : String(k); }
  function copy(s) { return { kind: s.kind, clientId: s.clientId, district: s.district, assets: s.assets.slice(), added: s.added, resumed: s.resumed }; }
  /* time a list of stops from 07:00 out of the yard, to every vehicle in turn, and back to the yard at the end */
  function timeline(stops, rested) {
    var segs = [], t = HOURS.open * 60, prev = 'BASE';
    function rest(s, a, i) { if (rested || t < BREAK_AT) return; rested = true; segs.push({ type: 'work', brk: true, stop: s, a: a, i: i, t0: t, t1: t + BREAK_MIN }); t += BREAK_MIN; }
    function go(to, s, i) { if (prev === to) return; var dr = mMin(prev, to); segs.push({ type: 'drive', from: prev, to: to, f0: 0, f1: 1, t0: t, t1: t + dr, stop: s, i: i }); t += dr; prev = to; }
    stops.forEach(function (s) {
      if (s.fixedArrive !== undefined) {
        /* a callout: the drive was worked out when it was dispatched */
        s.divert.forEach(function (d) { segs.push(d); });
        s.start = s.fixedArrive; s.end = t = s.start + CALLOUT_MIN; prev = s.assets[0].id; segs.push({ type: 'work', stop: s, a: s.assets[0], i: 0, t0: s.start, t1: s.end }); rest(s, s.assets[0], 0); return;
      }
      s.assets.forEach(function (a, i) { go(a.id, s, i); if (!i) s.start = t; segs.push({ type: 'work', stop: s, a: a, i: i, t0: t, t1: t + ASSUME.workMin }); s.end = t += ASSUME.workMin; rest(s, a, i); });
    });
    go('BASE', null, 0);
    return { segs: segs, back: t, stops: stops };
  }
  /* where a timeline stands at minute `now`: the stop it is at, or the leg it is on and how far along */
  function stateAt(tl, now) {
    for (var i = 0; i < tl.segs.length; i++) {
      var s = tl.segs[i];
      if (now < s.t0) return { kind: 'yard', seg: null, before: s };
      if (now < s.t1) {
        if (s.type === 'work') return { kind: 'work', seg: s, stop: s.stop, i: s.i, brk: !!s.brk };
        var f = s.f0 + (s.f1 - s.f0) * (now - s.t0) / Math.max(1, s.t1 - s.t0);
        return { kind: 'drive', seg: s, f: f, stop: s.i ? s.stop : null, i: s.i };
      }
    }
    return { kind: tl.segs.length ? 'home' : 'yard' };
  }
  /* how a van gets from where it is at `now` to a vehicle: when it can leave, the drive, and the road it takes */
  function divertTo(tl, now, to) {
    var st = stateAt(tl, now), go = function (from, o) { var W = ROAD.way(from, to); o.drive = wayMin(W); o.at = from; o.path = [{ type: 'drive', from: typeof from === 'string' ? from : o.off, to: to, way: W, f0: 0, f1: 1 }]; return o; };
    if (st.kind === 'work') {
      /* it finishes the vehicle it is on; any others at this stop wait until after the callout */
      return go(st.seg.a.id, { leave: st.seg.t1, on: (st.brk ? 'finishes its break at ' : 'finishes the vehicle it is on at ') + D.clientById[st.stop.clientId].name + ', ' + hm(st.seg.t1), split: { stop: st.stop, doneN: st.i + 1 } });
    }
    if (st.kind === 'drive') {
      var here = ROAD.spot(wayOf(st.seg), st.f), o = go(here, { leave: now, off: st.seg.from }), W = o.path[0].way, round = W.on.length && W.on[0].e !== here.e;
      o.on = (st.seg.to === 'BASE' ? 'on the way back to the yard' : 'on the road to ' + (st.stop ? 'the next vehicle at ' + D.clientById[st.stop.clientId].name : placeOf(st.seg.to).town)) + ', ' + (round ? 'turns round now' : 'goes straight there from where it is');
      if (st.stop) o.split = { stop: st.stop, doneN: st.i }; return o;
    }
    return go('BASE', { leave: Math.max(now, HOURS.open * 60), on: st.kind === 'home' ? 'back in the yard, leaves now' : 'in the yard, leaves now' });
  }
  /* put a callout into a van's day at the moment it is dispatched */
  function withCallout(stops, call, at) {
    var base = timeline(stops), st = stateAt(base, at), dv = divertTo(base, at, call.asset.id), arrive = dv.leave + dv.drive, sp = dv.split;
    var segs = dv.path.map(function (p) { return { type: 'drive', from: p.from, to: p.to, way: p.way, f0: 0, f1: 1, t0: dv.leave, t1: arrive, stop: null, i: 0 }; });
    var cs = { kind: 'callout', id: call.id, clientId: call.clientId, district: call.district, assets: [call.asset], problem: call.problem, where: call.where, fixedArrive: arrive, divert: segs, driveMin: dv.drive };
    /* what is finished stays as it was, to the minute; the callout goes next; the rest follow from there */
    var cut = 0; stops.forEach(function (s, i) { if (s.end <= dv.leave || sp && sp.stop === s) cut = i + 1; });
    var out = stops.slice(0, cut).map(copy), tail = stops.slice(cut).map(copy), left = sp ? sp.stop.assets.length - sp.doneN : 0;
    if (sp) { if (sp.doneN) out[out.length - 1].assets = sp.stop.assets.slice(0, sp.doneN); else out.pop(); }
    if (left) { var back = copy(sp.stop); back.assets = sp.stop.assets.slice(sp.doneN); back.resumed = true; tail.unshift(back); }
    /* a break not yet started waits until after the callout */
    var head = timeline(out).segs.filter(function (g) { return (st.kind === 'home' || g.to !== 'BASE') && !(g.brk && g.t0 >= dv.leave); });
    /* a van on the road keeps the part of the road it has already driven */
    if (st.kind === 'drive') head.push({ type: 'drive', from: st.seg.from, to: st.seg.to, way: wayOf(st.seg), f0: 0, f1: st.f, t0: st.seg.t0, t1: at, stop: null, i: 0 });
    /* if the broken-down vehicle was due an inspection later today, it is done at the callout, not twice */
    var alsoDue = false;
    tail.forEach(function (s) { if (s.assets.indexOf(call.asset) >= 0) { alsoDue = true; s.assets = s.assets.filter(function (a) { return a !== call.asset; }); } });
    tail = tail.filter(function (s) { return s.assets.length; });
    /* stops in the same town as the callout are done while the van is there */
    tail = tail.filter(function (s) { return s.district === call.district; }).concat(tail.filter(function (s) { return s.district !== call.district; }));
    /* keep the day to no more than 30 minutes past closing: planned vehicles move to tomorrow from the end of the day, then any that would
       still fit go back in, so no more move than have to */
    var had = head.some(function (g) { return g.brk; }), all = [], out2 = [], limit = HOURS.close * 60 + OVERTIME_MAX;
    tail.forEach(function (s) { s.assets.forEach(function (a) { all.push({ s: s, a: a }); }); });
    function stopsOf(L) { return tail.map(function (s) { var c = copy(s); c.assets = L.filter(function (x) { return x.s === s; }).map(function (x) { return x.a; }); c.of = s; return c; }).filter(function (s) { return s.assets.length; }); }
    function dayOf(L) { return timeline([cs].concat(stopsOf(L)), had); }
    var kept = all.slice(), tt = dayOf(kept);
    while (tt.back > limit && kept.length) { out2.unshift(kept.pop()); tt = dayOf(kept); }
    for (var again = true; again && out2.length;) {
      again = false; var best = null;
      out2.forEach(function (x) { var L = all.filter(function (y) { return y === x || kept.indexOf(y) >= 0; }), T = dayOf(L); if (T.back <= limit && (!best || T.back < best.T.back)) best = { L: L, T: T, x: x }; });
      if (best) { kept = best.L; out2.splice(out2.indexOf(best.x), 1); again = true; }
    }
    tt = dayOf(kept); var deferred = stopsOf(out2); deferred.forEach(function (d) { d.part = kept.some(function (x) { return x.s === d.of; }); }); tail = tt.stops.slice(1);
    var later = tail.filter(function (s) { return s.resumed; })[0], moved = deferred.filter(function (s) { return s.resumed; })[0];
    cs.alsoDue = alsoDue; cs.why = dv.on + (later ? ', then goes back for ' + (moved ? word(later.assets.length) + ' more there' : 'the other ' + word(later.assets.length)) : moved ? '; the other ' + word(moved.assets.length) + ' there ' + (moved.assets.length === 1 ? 'waits' : 'wait') + ' until tomorrow' : '');
    return { segs: head.concat(tt.segs), back: tt.back, stops: out.concat(tt.stops), callout: cs, before: base.back, base: base.segs, deferred: deferred, alsoDue: alsoDue, dv: dv };
  }
  /* the cheapest place to add a vehicle to a list of stops, after the one the van is at or already driving to */
  function cheapest(stops, a, now) {
    stops = stops.map(copy); var tl = timeline(stops), st = stateAt(tl, now), first = 0, best = null;
    if (st.kind === 'home' || st.kind === 'drive' && st.seg.to === 'BASE') return null;
    stops.forEach(function (s, i) { if (s.start <= now || st.kind === 'drive' && st.seg.stop === s) first = i + 1; });
    for (var i = first; i <= stops.length; i++) {
      var p = i ? stops[i - 1].assets[stops[i - 1].assets.length - 1].id : 'BASE', q = i < stops.length ? stops[i].assets[0].id : 'BASE', add = mMin(p, a.id) + mMin(a.id, q) - mMin(p, q);
      if (!best || add < best.add) best = { pos: i, add: add, after: p, join: i > 0 && stops[i - 1].clientId === a.clientId && stops[i - 1].district === districtOf(a), back: tl.back };
    }
    return best;
  }
  function build() {
    var runs = PLAN.get().runs, fitters = D.staff.filter(function (s) { return /technician/i.test(s.role); });
    var vans = [], jobs = [], yard = yardPlan(), seq = 0, joins = addedJoins(), asg = callAssign();
    var openCall = (function () {
      var cand = D.assets.filter(function (a) { return a.cls === 'HGV' && levelOf(a.id) !== 'green' && ROAD.has(a.id); }); /* never one a van is already due at today, and from a town no van is visiting if there is one, so there is a choice to make */
      [function (r, a) { return r.vehicles.indexOf(a) < 0; }, function (r, a) { return r.seq.indexOf(districtOf(a)) < 0; }].forEach(function (ok) { var spare = cand.filter(function (a) { return runs.every(function (r) { return ok(r, a); }); }); if (spare.length) cand = spare; });
      cand = cand.map(function (a) { return { a: a, s: ROAD.way('BASE', a.id).s }; }).sort(function (x, y) { return y.s - x.s; });
      /* the furthest lorry under two hours away on a clear road, so the traffic figure never changes who called */
      var pickd = cand.filter(function (x) { return x.s < 7200; })[0] || cand[0], a = pickd && pickd.a;
      var at = sampleCallAt(), id = callId(at);
      return a ? { id: id, kind: 'callout', asset: a, clientId: a.clientId, district: districtOf(a), problem: 'Tyre blown', where: 'Layby, loaded', time: at, dispatched: asg[id] && asg._at >= at ? asg._at : Math.max(DEMO_NOW, at) } : null;
    })();
    /* a callout dispatched from Callout Dispatch takes the place of the sample callout, so it reaches the map and the fitter's tablet */
    var sent = sentCall();
    if (sent) openCall = sent;
    /* a vehicle is only ever in one place: one that is already on a van's run is not added to another, unless a callout has moved it to tomorrow;
       and the vehicle that broke down comes off any other van that has not yet set off for it */
    var called = openCall && asg[openCall.id], onRun = {}, movedOn = {};
    runs.slice(0, VANS.count).forEach(function (r, i) { r.vehicles.forEach(function (a) { onRun[a.id] = 1; }); if (called === 'V' + (i + 1)) withCallout(r.stops.map(copy), openCall, openCall.dispatched).deferred.forEach(function (d) { d.assets.forEach(function (a) { movedOn[a.id] = 'V' + (i + 1); }); }); });
    function without(stops, a, from) {
      var tl = timeline(stops), g = tl.segs.filter(function (x) { return x.type === 'work' && x.a === a; })[0]; if (!g) return stops;
      var d = tl.segs[tl.segs.indexOf(g) - 1]; if ((d && d.type === 'drive' ? d.t0 : g.t0) <= from) return stops;
      return stops.map(function (s) { s = copy(s); s.assets = s.assets.filter(function (z) { return z !== a; }); return s; }).filter(function (s) { return s.assets.length; });
    }
    for (var i = 0; i < VANS.count; i++) vans.push({ id: 'V' + (i + 1), name: 'Van ' + (i + 1), fitter: fitters[i], run: runs[i] || null, jobs: [] });
    vans.forEach(function (v) {
      var stops = v.run ? v.run.stops.map(copy) : [];
      /* vehicles added to this van's run (detour under 10 minutes), at the cheapest point */
      Object.keys(joins).forEach(function (aid) {
        var jv = String(joins[aid]).split('@'); if (jv[0] !== v.id || !D.assetById[aid] || onRun[aid] && (!movedOn[aid] || movedOn[aid] === v.id)) return; /* worked out as at the minute it was added, so the day already driven never changes */
        var a = D.assetById[aid], c = stops.some(function (s) { return s.assets.indexOf(a) >= 0; }) ? null : cheapest(stops, a, jv[1] ? +jv[1] : DEMO_NOW); if (!c) return;
        if (c.join) stops[c.pos - 1].assets.push(a); else stops.splice(c.pos, 0, { kind: 'planned', clientId: a.clientId, district: districtOf(a), assets: [a], added: true });
      });
      if (called && called !== v.id) stops = without(stops, openCall.asset, openCall.dispatched);
      /* the van's own plan before any callout: suggestions are always timed against this, so they read the same after assigning */
      v.baseStops = stops.map(copy);
      var tl = openCall && asg[openCall.id] === v.id ? withCallout(stops, openCall, openCall.dispatched) : timeline(stops);
      v.tl = tl; v.back = tl.back; v.backBefore = tl.before; v.deferred = tl.deferred || [];
      tl.stops.forEach(function (s) {
        var j = { id: s.kind === 'callout' ? s.id : 'J' + (++seq), kind: s.kind, van: v, fitter: v.fitter, clientId: s.clientId, district: s.district, assets: s.assets, start: s.start, end: s.end, added: !!s.added, resumed: !!s.resumed, problem: s.problem, where: s.where, why: s.why };
        jobs.push(j); v.jobs.push(j);
      });
      v.mi = 0; tl.segs.forEach(function (g) { if (g.type === 'drive') v.mi += legMiles(g); });
      v.driveMin = 0; tl.segs.forEach(function (g) { if (g.type === 'drive') v.driveMin += g.t1 - g.t0; });
    });
    var bayFitters = fitters.slice(VANS.count);
    yard.forEach(function (y, i) {
      var st = +y.time.slice(0, 2) * 60 + +y.time.slice(3), f = bayFitters.length ? bayFitters[i % bayFitters.length] : null;
      jobs.push({ id: 'J' + (++seq), kind: 'yard', van: null, fitter: f, clientId: y.a.clientId, district: districtOf(y.a), assets: [y.a], bay: y.bay, start: st, end: st + 40 });
    });
    jobs.forEach(function (j) { j.status = j.end <= DEMO_NOW ? 'done' : j.start <= DEMO_NOW ? 'now' : 'next'; });
    return { at: DEMO_NOW, vans: vans, jobs: jobs, yard: yard, fitters: fitters, openCall: openCall, unassigned: runs.slice(VANS.count) };
  }
  function vanAt(v, now) {
    var st = stateAt(v.tl, now);
    if (st.kind === 'work') {
      var s = st.stop, a = st.seg.a;
      return { lon: a.lon, lat: a.lat, state: 'working', label: (st.brk ? 'On a break. ' : '') + (s.kind === 'callout' ? 'At the callout, ' : 'At ') + D.clientById[s.clientId].name, stop: s, job: v.jobs.filter(function (j) { return j.start === s.start && j.clientId === s.clientId; })[0] };
    }
    if (st.kind === 'drive') {
      var g = st.seg, pt = ROAD.where(wayOf(g), st.f) || [placeOf(g.to).lon, placeOf(g.to).lat];
      var nextStop = v.tl.stops.filter(function (x) { return x.start >= now; })[0];
      return { lon: pt[0], lat: pt[1], state: 'driving', label: g.to === 'BASE' && !nextStop ? 'Heading back to Invergordon' : st.stop ? 'Driving to the next vehicle at ' + D.clientById[st.stop.clientId].name : 'Driving to ' + (nextStop && nextStop.kind === 'callout' ? 'the callout at ' : '') + placeOf(nextStop ? nextStop.district : g.to).town, seg: g, f: st.f };
    }
    return { lon: D.base.lon, lat: D.base.lat, state: 'yard', label: st.kind === 'home' ? 'Back in the yard' : 'In the yard' };
  }
  /* the van's day as one line on the roads */
  function path(v) { var out = []; v.tl.segs.forEach(function (g) { if (g.type === 'drive') out = out.concat(legLine(g)); }); return out.length ? out : null; }
  /* which van should take a callout dispatched at `now`: every van, earliest arrival first */
  function suggest(call, now) {
    var O = get(), to = call.asset.id;
    return O.vans.map(function (v) {
      var stops = v.baseStops.map(copy), withC = withCallout(stops, call, now), dv = withC.dv, sp = dv.split;
      /* the extra miles: out of the way to the callout and on to where the van was going next, against a trip from the yard and back */
      var rest = sp && sp.doneN < sp.stop.assets.length ? sp.stop.assets[sp.doneN] : (stops.filter(function (s) { return s.start > dv.leave - 0.5 && !(sp && sp.stop === s); })[0] || { assets: [null] }).assets[0], q = rest ? rest.id : 'BASE';
      var sepMi = milesTo('BASE', to) + milesTo(to, 'BASE'), W = dv.path[0].way, straight = typeof dv.at === 'string' ? milesTo(dv.at, q) : ROAD.way(dv.at, q).m / 1609.344, addMi = Math.max(0, W.m / 1609.344 + milesTo(to, q) - straight), all = function (L) { return L.reduce(function (t, g) { return t + (g.type === 'drive' ? legMiles(g) : 0); }, 0); };
      if (!withC.deferred.length) addMi = Math.max(0, all(withC.segs) - all(withC.base)); /* nothing dropped: the day with it against the day without */
      return { v: v, path: dv.path, arrive: withC.callout.fixedArrive, leave: dv.leave, drive: dv.drive, why: withC.callout.why, back: withC.back, backBefore: withC.before, added: withC.back - withC.before, deferred: withC.deferred, moved: withC.deferred.reduce(function (t, d) { return t + d.assets.length; }, 0), alsoDue: withC.alsoDue, savedMi: Math.round(Math.max(0, sepMi - addMi)), sepMi: Math.round(sepMi), via: ROAD.via(W), mi: Math.round(W.m / 1609.344) };
    }).sort(function (a, b) { return a.arrive - b.arrive; }).map(function (x, i, S) { x.soon = x.arrive - S[0].arrive <= 10; return x; }).sort(function (a, b) { return b.soon - a.soon || (a.soon ? a.moved - b.moved : 0) || a.arrive - b.arrive; }).map(function (x, i) { x.best = i === 0; return x; });
  }
  /* can this vehicle join a van's run today for under 10 minutes of extra driving, and still be back by 16:30? */
  function joinOption(a) {
    var O = get(), best = null;
    O.vans.some(function (v) { if (v.run && v.jobs.some(function (j) { return j.assets.indexOf(a) >= 0; })) best = { v: v, add: 0, on: true }; return best; });
    if (!best && O.yard.some(function (y) { return y.a === a; })) return null; /* it is booked into a workshop bay */
    if (!best) O.vans.forEach(function (v) {
      if (!v.run || v.jobs.some(function (j) { return j.kind === 'callout'; })) return; /* its day has already been changed once */
      var c = cheapest(v.tl.stops.filter(function (s) { return s.kind !== 'callout'; }), a, DEMO_NOW); if (!c) return;
      var back = v.back + c.add + ASSUME.workMin;
      if (c.add < DETOUR_MAX && back <= HOURS.close * 60 + OVERTIME_MAX && (!best || c.add < best.add)) best = { v: v, add: c.add, after: c.after, back: back, late: Math.max(0, back - HOURS.close * 60) };
    });
    return best;
  }
  function get() { return memo || (memo = build()); }
  /* a new screen gets the plan as it stands now; the screen already open keeps the one it drew */
  return { get: get, reset: function () { memo = null; }, refresh: function () { if (memo && memo.at !== DEMO_NOW) memo = null; }, vanAt: vanAt, path: path, suggest: suggest, joinOption: joinOption, timeline: timeline, copy: copy, withCallout: withCallout, stateAt: stateAt };
})();
window.CAIRN.alignOffer = function (x) { return alignOffer(x); }; window.CAIRN.OPS = OPS; window.CAIRN.mMin = mMin; window.CAIRN.mMi = mMi; window.CAIRN.driveOf = driveOf; window.CAIRN.PLACES = PLACES; window.CAIRN.districtOf = districtOf; window.CAIRN.setVans = setVans;
/* the callout dispatched from Callout Dispatch today, if any: { id, assetId, problem, where, tyreId, at, van } */
function sentCallRaw() { try { var c = JSON.parse(store('cairn-call') || 'null'); return c && D.assetById[c.assetId] ? c : null; } catch { return null; } }
function sentCall() {
  var c = sentCallRaw(); if (!c || (CLOCK.held && CLOCK.live)) return null;
  var a = D.assetById[c.assetId], k = districtOf(a); if (MIDX[k] === undefined) return null;
  return { id: c.id, kind: 'callout', asset: a, clientId: a.clientId, district: k, problem: c.problem, where: c.where, tyreId: c.tyreId || null, time: c.at, dispatched: c.go || c.at, fromDispatch: true };
}
function sendCall(c) {
  store('cairn-call', JSON.stringify(c));
  var asg = { _at: c.go || c.at }; asg[c.id] = c.van; store('cairn-assign', JSON.stringify(asg));
  OPS.reset();
}
function clearSentCall() { try { localStorage.removeItem('cairn-call'); localStorage.removeItem('cairn-assign'); } catch {} OPS.reset(); }
function setVans(nv) {
  VANS.count = Math.max(1, Math.min(4, nv)); store('cairn-vans', String(VANS.count));
  /* a callout sent to a van that is no longer out goes back to waiting */
  var asg = callAssign(), gone = function (id) { return +String(id).slice(1) > VANS.count; }, c = sentCallRaw();
  if (c && gone(c.van)) clearSentCall(); else if (Object.keys(asg).some(function (k) { return k !== '_at' && gone(asg[k]); })) { try { localStorage.removeItem('cairn-assign'); } catch {} }
  OPS.reset();
}

/* Ofcom's measured 4G signal (2024), loaded only when a screen needs it */
var SIGNAL = (function () {
  var data = null, grid = null, p = null;
  function load() {
    return p || (p = fetch('data/signal.json').then(function (r) { if (!r.ok) throw new Error('signal'); return r.json(); }).then(function (j) {
      data = j; grid = {};
      for (var i = 0; i < j.c.length; i += 3) grid[j.c[i] + ',' + j.c[i + 1]] = j.c[i + 2];
      return j;
    }));
  }
  /* cells measured within r km of a point: how many had no usable network, one only, or two or more */
  function near(lon, lat, rKm) {
    if (!data) return null;
    var ix = Math.floor((lon - data.x0) / data.dx), iy = Math.floor((lat - data.y0) / data.dy);
    var rx = Math.ceil(rKm / (111.32 * Math.cos(lat * Math.PI / 180) * data.dx)), ry = Math.ceil(rKm / (110.57 * data.dy));
    var out = { cells: 0, none: 0, one: 0, good: 0, nets: {} };
    for (var x = ix - rx; x <= ix + rx; x++) for (var y = iy - ry; y <= iy + ry; y++) {
      var c = grid[x + ',' + y]; if (c === undefined) continue;
      out.cells++; if (c === 0) out.none++; else if (c === 5) out.good++; else { out.one++; out.nets[data.nets[c - 1]] = (out.nets[data.nets[c - 1]] || 0) + 1; }
    }
    return out;
  }
  function verdict(s) {
    if (!s || !s.cells) return { level: 'unknown', text: 'Signal not measured by Ofcom here' };
    if (s.none / s.cells >= 0.4) return { level: 'none', text: 'No usable 4G measured here: readings save on the tablet' };
    if ((s.none + s.one) / s.cells >= 0.4) { var top = Object.keys(s.nets).sort(function (a, b) { return s.nets[b] - s.nets[a]; })[0]; return { level: 'one', text: 'Weak: only ' + (top || 'one network') + ' measured here' }; }
    return { level: 'good', text: 'Good 4G measured here' };
  }
  return { load: load, near: near, verdict: verdict, get data() { return data; } };
})();

