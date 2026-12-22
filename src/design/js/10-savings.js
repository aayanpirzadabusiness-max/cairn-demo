/* ======================================================================
   VIEW: Savings calculator
   Every figure comes from inputs on the page or the shared "your figures".
   ====================================================================== */
var SAV_DEFAULT = { mix: { HGV: 10, TRL: 8, LCV: 4, AGRI: 0, PLANT: 0 }, use: { HGV: 80000, TRL: 62500, LCV: 22000, AGRI: 900, PLANT: 1050 }, rate: 0.3, prevent: 60, callouts: null };
var SAV = (function () { var d = JSON.parse(JSON.stringify(SAV_DEFAULT)); try { var s = JSON.parse(store('cairn-sav') || 'null'); if (s && s.mix) { Object.keys(d).forEach(function (k) { if (s[k] === undefined) s[k] = d[k]; }); return s; } } catch {} return d; })();
var SAV_LABEL = { HGV: 'HGVs', TRL: 'Trailers', LCV: 'Cars, vans and pick-ups', AGRI: 'Tractors', PLANT: 'Telehandlers' };
var SAV_LOWER = { HGV: 'HGVs', TRL: 'trailers', LCV: 'vans and pick-ups', AGRI: 'tractors', PLANT: 'telehandlers' };
var SAV_TYPE = { HGV: 'unit', TRL: 'trailer', LCV: 'van', AGRI: 'tractor', PLANT: 'tele' };
var SAV_TYRE = { HGV: 'steer', TRL: 'trailer', LCV: 'front', AGRI: 'agrear', PLANT: 'tele' };
/* Tyres a vehicle gets through in a year: for every wheel position, yearly use x the middle of the cohort wear
   rate, divided by the tread it can use (new depth down to the replacement point). */
function tyreYear(type, annual) {
  var L = D.layouts[type], per = L.basis === 'hours' ? 100 : 1000, tyres = 0, spend = 0;
  L.axles.forEach(function (ax) {
    var co = D.cohorts[ax[0]], n = ax[1] ? 4 : 2, rate = (co.rate[0] + co.rate[1]) / 2;
    var each = annual / per * rate / (co.newMm - co.policyMm);
    tyres += n * each; spend += n * each * (co.price + co.fitting);
  });
  return { tyres: tyres, spend: spend };
}
/* Inspection interval for a class at a given yearly use, using the same bands as every vehicle in CAIRN */
function intervalFor(k, annual) {
  if (k === 'LCV') return { days: 30, label: 'Monthly' };
  var bands = k === 'AGRI' || k === 'PLANT' ? D.intervals.hours : D.intervals.hgv;
  for (var i = 0; i < bands.length; i++) if (annual >= bands[i][0]) return { days: bands[i][1] * 7, label: 'Every ' + bands[i][1] + ' weeks' };
}
/* HTS's three ways to pay (their fleet tyre plan): pay as you go, managed contract, full outsourcing */
function savingsCalc(S) {
  var A = ASSUME, rows = [], T = { veh: 0, spend: 0, insp: 0, fails: 0, after: 0, failCost: 0, payg: 0, managed: 0, full: 0, managedFee: 0, fullFee: 0, downAfter: 0, calloutAfter: 0, visits: 0 };
  Object.keys(S.mix).forEach(function (k) {
    var nV = S.mix[k]; if (!nV) return;
    var use = S.use[k], ty = tyreYear(SAV_TYPE[k], use), iv = intervalFor(k, use);
    var visits = 365 / iv.days, inspCost = visits * A.workMin / 60 * A.labour;
    var co = D.cohorts[SAV_TYRE[k]], tyre = co.price + co.fitting;
    var fails = nV * S.rate, after = fails * (1 - S.prevent / 100);
    var failCost = tyre + A.callout + A.dayOffRoad[k];
    var costBasis = ty.spend + inspCost, mFee = Math.ceil(costBasis * (1 + A.managedMargin / 100) / 12 / 5) * 5, fFee = Math.ceil(mFee * (1 + A.fullUplift / 100) / 5) * 5;
    var r = { k: k, nV: nV, use: use, ty: ty, iv: iv, visits: visits, inspCost: inspCost, tyre: tyre, fails: fails, after: after, failCost: failCost, mFee: mFee, fFee: fFee,
      paygSpend: nV * ty.spend / (1 - A.lifeLost / 100),
      payg: nV * ty.spend / (1 - A.lifeLost / 100) + fails * failCost,
      managed: nV * mFee * 12 + after * (A.callout + A.dayOffRoad[k]),
      full: nV * fFee * 12 + after * A.dayOffRoad[k] };
    rows.push(r);
    T.veh += nV; T.spend += nV * ty.spend; T.paygSpend = (T.paygSpend || 0) + r.paygSpend; T.insp += nV * inspCost; T.fails += fails; T.after += after; T.visits += nV * visits;
    T.payg += r.payg; T.managed += r.managed; T.full += r.full; T.managedFee += nV * mFee * 12; T.fullFee += nV * fFee * 12;
    T.downAfter += after * A.dayOffRoad[k]; T.calloutAfter += after * A.callout; T.failCost += fails * failCost;
  });
  T.saved = T.payg - T.managed;
  return { rows: rows, T: T };
}
/* Vehicles by class and their average yearly use, rounded as the Fleet Assessment baseline does */
function fleetMixOf(vehicles, fallbackUse) {
  var mix = { HGV: 0, TRL: 0, LCV: 0, AGRI: 0, PLANT: 0 }, use = { HGV: 0, TRL: 0, LCV: 0, AGRI: 0, PLANT: 0 };
  vehicles.forEach(function (v) { var k = CLS_OF_TYPE[v.type]; mix[k]++; use[k] += v.annualUse; });
  Object.keys(mix).forEach(function (k) { use[k] = mix[k] ? Math.round(use[k] / mix[k] / (k === 'AGRI' || k === 'PLANT' ? 50 : 1000)) * (k === 'AGRI' || k === 'PLANT' ? 50 : 1000) : fallbackUse[k]; });
  return { mix: mix, use: use };
}
VIEWS.savings = function (el) {
  if (!SAV.name) SAV.name = 'Sample fleet';
  var SEG = [
    { k: 'tyres', name: 'Tyres and fitting' }, { k: 'insp', name: 'Planned inspections' }, { k: 'margin', name: 'Plan fee on top' },
    { k: 'callouts', name: 'Callouts' }, { k: 'down', name: 'Days off the road' }
  ];
  function scenarios() { try { return JSON.parse(store('cairn-sav-scen') || '[]'); } catch { return []; } }
  function breakdown(C) {
    var T = C.T, fT = 0, fD = 0;
    C.rows.forEach(function (r) { fT += r.fails * r.tyre; fD += r.fails * ASSUME.dayOffRoad[r.k]; });
    return {
      payg: { tyres: T.paygSpend + fT, insp: 0, margin: 0, callouts: T.fails * ASSUME.callout, down: fD },
      managed: { tyres: T.spend, insp: T.insp, margin: Math.max(0, T.managedFee - T.spend - T.insp), callouts: T.calloutAfter, down: T.downAfter },
      full: { tyres: T.spend, insp: T.insp, margin: Math.max(0, T.fullFee - T.spend - T.insp), callouts: 0, down: T.downAfter }
    };
  }
  /* how the yearly saving moves as one figure changes, holding the rest: for the small charts */
  function sweep(key, from, to, step) {
    var out = []; for (var x = from; x <= to + 1e-9; x += step) { var s = JSON.parse(JSON.stringify(SAV)); s[key] = Math.round(x * 100) / 100; out.push([s[key], savingsCalc(s).T.saved]); } return out;
  }
  function spark(id, pts, cur, unit, label) {
    var W = 520, H = 132, pl = 8, pr = 8, pt = 12, pb = 22, xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min(0, Math.min.apply(null, ys)), y1 = Math.max(0, Math.max.apply(null, ys)); if (y1 === y0) y1 = y0 + 1;
    var X = function (v) { return pl + (v - x0) / (x1 - x0) * (W - pl - pr); }, Y = function (v) { return pt + (1 - (v - y0) / (y1 - y0)) * (H - pt - pb); };
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); }).join(' ');
    var be = null; for (var i = 1; i < pts.length; i++) if ((pts[i - 1][1] < 0) !== (pts[i][1] < 0)) { var a = pts[i - 1], b = pts[i]; be = a[0] + (0 - a[1]) / (b[1] - a[1]) * (b[0] - a[0]); break; }
    var cy = savingsCalc(SAV).T.saved;
    return '<figure class="sv-spark" data-spark="' + id + '"><figcaption><span class="lab">' + esc(label) + '</span>' + (be !== null ? '<span class="sv-be">Breaks even at ' + (unit === '%' ? Math.round(be) + '%' : be.toFixed(2)) + '</span>' : '') + '</figcaption>' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label) + ': from ' + fmtGBP(ys[0]) + ' to ' + fmtGBP(ys[ys.length - 1]) + (be !== null ? ', breaking even at ' + (unit === '%' ? Math.round(be) + '%' : be.toFixed(2)) : '') + '">' +
        '<line class="sp-zero" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(0).toFixed(1) + '" y2="' + Y(0).toFixed(1) + '"/>' +
        (be !== null ? '<line class="sp-be" x1="' + X(be).toFixed(1) + '" x2="' + X(be).toFixed(1) + '" y1="' + pt + '" y2="' + (H - pb) + '"/>' : '') +
        '<path class="sp-line" d="' + d + '"/>' +
        '<circle class="sp-cur" cx="' + X(cur).toFixed(1) + '" cy="' + Y(cy).toFixed(1) + '" r="5"/>' +
        '<text class="sp-val" x="' + Math.min(W - pr, Math.max(pl, X(cur))).toFixed(1) + '" y="' + Math.max(12, Y(cy) - 10).toFixed(1) + '" text-anchor="' + (X(cur) > W * 0.7 ? 'end' : X(cur) < W * 0.3 ? 'start' : 'middle') + '">' + (cy >= 0 ? '' : '−') + fmtGBP(Math.abs(cy)) + '</text>' +
        '<text class="sp-ax" x="' + pl + '" y="' + (H - 6) + '">' + (unit === '%' ? x0 + '%' : x0) + '</text><text class="sp-ax" x="' + (W - pr) + '" y="' + (H - 6) + '" text-anchor="end">' + (unit === '%' ? x1 + '%' : x1) + '</text>' +
        '<text class="sp-ax" x="' + X(cur).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">now</text>' +
        '<g class="sp-hover" hidden><line class="sp-x" y1="' + pt + '" y2="' + (H - pb) + '"/><circle r="4"/></g>' +
        '<rect class="sp-hit" x="0" y="0" width="' + W + '" height="' + H + '" data-pts="' + esc(JSON.stringify(pts.map(function (p) { return [p[0], Math.round(p[1]), +X(p[0]).toFixed(1), +Y(p[1]).toFixed(1)]; }))) + '" data-unit="' + unit + '"/></svg>' +
      '<p class="sp-tip" aria-hidden="true" hidden></p></figure>';
  }
  /* While a slider is moving, draw at most once a frame and only the parts on screen; the rest catch up as soon as it stops.
     put() also leaves a part alone when nothing in it changed. */
  var seen = {}, lastR = -1e9, busy = false, frameQ = 0, restQ = 0, monthW = 0;
  function shown(id) { return !busy || seen[id] !== false; }
  function put(id, html) { var b = $('#' + id); if (b && (b._h !== html || !b.firstChild)) { b._h = html; b.innerHTML = html; } }
  function renderSoon() {
    if (performance.now() - lastR > 160 && !frameQ) { render(); return; }
    if (!frameQ) frameQ = requestAnimationFrame(function () { frameQ = 0; if (!el.isConnected) return; busy = true; render(); busy = false; });
    clearTimeout(restQ); restQ = setTimeout(function () { if (el.isConnected) render(); }, 180);
  }
  function render() {
    lastR = performance.now();
    var C = savingsCalc(SAV), T = C.T, R = C.rows, B = breakdown(C);
    var plans = [
      { id: 'payg', name: 'Pay as you go', say: 'You pay for each tyre and each callout when it happens, so bills can spike.', total: T.payg },
      { id: 'managed', name: 'Managed contract', say: 'A fixed monthly charge per vehicle for inspections, fitting, labour and planned replacements.', total: T.managed, fee: T.managedFee },
      { id: 'full', name: 'Full outsourcing', say: 'HTS runs the whole tyre programme, emergency callouts included. Least admin for you, highest monthly cost.', total: T.full, fee: T.fullFee }
    ];
    var best = plans.slice().sort(function (x, y) { return x.total - y.total; })[0], mx = Math.max.apply(null, plans.map(function (p) { return p.total; })) || 1;
    if (!plans.some(function (p) { return p.id === SAV.plan; })) SAV.plan = best.id;
    var sel = plans.filter(function (p) { return p.id === SAV.plan; })[0], payg = plans[0], vsP = sel.id === 'payg' ? plans.filter(function (p) { return p.id !== 'payg'; }).sort(function (x, y) { return x.total - y.total; })[0] : payg;
    var tbl = function (rows) { return '<table>' + rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('') + '</table>'; };
    why('sv-saved', 'Saved a year on a managed contract', '<p>Pay as you go against the managed contract, a year, for this fleet. Planned inspections catch ' + SAV.prevent + '% of tyre failures before they happen at the roadside (your figure).</p>' + tbl([['Pay as you go', fmtGBP(T.payg)], ['Managed contract', fmtGBP(T.managed)], ['Difference', fmtGBP(T.saved)]]));
    why('sv-avoid', 'Roadside failures avoided', '<p>' + T.veh + ' vehicles × ' + SAV.rate + ' failures each a year without planned checks = ' + T.fails.toFixed(1) + '. Inspections catch ' + SAV.prevent + '%, leaving ' + T.after.toFixed(1) + '.</p>');
    why('sv-visits', 'Planned inspections a year', '<p>From HTS\'s intervals: cars and vans monthly, HGVs and trailers every 4 to 13 weeks by mileage, tractors and telehandlers by engine hours.</p>' + tbl(R.map(function (r) { return [r.nV + ' ' + SAV_LOWER[r.k] + ', ' + r.iv.label.toLowerCase(), n(r.nV * r.visits)]; })));
    plans.forEach(function (p) {
      var b = B[p.id], rows = SEG.filter(function (s) { return b[s.k] > 0; }).map(function (s) { return [s.name, fmtGBP(b[s.k])]; });
      rows.push(['Total a year', fmtGBP(p.total)]);
      why('sv-' + p.id, p.name + ': a year for this fleet', '<p>' + esc(p.say) + '</p>' + tbl(rows) + (p.fee ? '<p>The monthly fee is an example built from the planned tyre spend and inspection time, plus ' + (p.id === 'managed' ? ASSUME.managedMargin + '%' : ASSUME.fullUplift + '% on top of the managed fee') + '. HTS sets the real price.</p>' : ''));
    });
    /* the line under the headline speaks for the plan that is chosen, against the plan it is compared with */
    var pct = vsP.total ? Math.round(Math.abs(sel.total - vsP.total) / vsP.total * 100) : 0, onPayg = sel.id === 'payg';
    /* the answer leads: one sentence from the plan comparison, the supporting figures in the line under it */
    /* a figure of six digits or more is set a little smaller, so it always fits its column */
    var fitN = function (v) { var len = fmtGBP(Math.abs(v)).length; return len > 7 ? ' style="--fit:' + (7 / len).toFixed(2) + '"' : ''; }, brief = function (v) { return v >= 1e6 ? '£' + (v / 1e6).toFixed(2) + 'm' : fmtGBP(v); };
    var dif = sel.total - vsP.total, savedBtn = whyBtn('sv-saved', fmtGBP(Math.abs(T.saved)));
    var lead = sel.id === 'managed' ? (T.saved >= 0 ? 'A managed contract saves <span class="lead-n"' + fitN(T.saved) + '>' + savedBtn + '</span> a year' : 'A managed contract costs <span class="lead-n"' + fitN(T.saved) + '>' + savedBtn + '</span> more a year than pay as you go')
      : sel.id === 'payg' ? (T.saved >= 0 ? 'Pay as you go costs <span class="lead-n"' + fitN(T.saved) + '>' + savedBtn + '</span> more a year than a managed contract' : 'Pay as you go is cheapest at these figures, by <span class="lead-n"' + fitN(T.saved) + '>' + savedBtn + '</span> a year')
      : 'Full outsourcing ' + (dif <= 0 ? 'saves <span class="lead-n"' + fitN(dif) + '>' + fmtGBP(-dif) + '</span> a year on pay as you go' : 'costs <span class="lead-n"' + fitN(dif) + '>' + fmtGBP(dif) + '</span> more a year than pay as you go, with callouts included') + '<span class="sr-only"> (managed contract against pay as you go: ' + savedBtn + ')</span>';
    put('svKpis', T.veh ?
      '<h2 class="lead-h">' + lead + '</h2>' +
      '<p class="statline"><span>' + esc(sel.name.toLowerCase()) + ' <b>' + fmtGBP(sel.total) + '</b> a year, ' + fmtGBP(sel.total / 12 / Math.max(1, T.veh)) + ' a vehicle a month</span>' + (sel.id !== best.id ? '<span>lowest is ' + esc(best.name.toLowerCase()) + ' at <b>' + fmtGBP(best.total) + '</b></span>' : '') +
        '<span>' + (pct ? '<b>' + pct + '%</b> ' + (sel.total <= vsP.total ? 'less' : 'more') + ' than ' : 'about the same as ') + (vsP.id === 'managed' ? 'a managed contract' : esc(vsP.name.toLowerCase())) + '</span>' +
        '<span><b>' + whyBtn('sv-avoid', (T.fails - T.after).toFixed(1)) + '</b> ' + (onPayg ? 'roadside failures a year that planned inspections would avoid' : 'roadside failures avoided a year') + ', at your failure rate</span>' +
        '<span><b>' + whyBtn('sv-visits', n(T.visits)) + '</b> planned inspections a year ' + (onPayg ? 'on a contract, none on pay as you go' : 'across ' + T.veh + ' vehicles') + '</span></p>'
      : '<h2 class="lead-h">Add vehicles to the fleet to see the three ways to pay</h2>');
    $all('[data-int]', el).forEach(function (c) { var k = c.getAttribute('data-int'), r = R.filter(function (x) { return x.k === k; })[0]; var tx = SAV.mix[k] ? (r ? r.iv.label : '') : 'None'; if (c.textContent !== tx) c.textContent = tx; });
    $all('[data-vc]', el).forEach(function (c) {
      var k = c.getAttribute('data-vc'), r = R.filter(function (x) { return x.k === k; })[0];
      c.classList.toggle('is-off', !SAV.mix[k]);
      var key = r ? r.nV + '|' + r.ty.tyres + '|' + r.failCost + '|' + r.tyre : ''; if (c._k === key) return; c._k = key;
      $('[data-ty]', c).textContent = r ? (r.ty.tyres * r.nV).toFixed(1) : 'None';
      $('[data-fc]', c).innerHTML = r ? fmtGBP(r.failCost) + '<small>vs ' + fmtGBP(r.tyre) + ' planned</small>' : 'None';
    });
    syncRanges();
    if (!T.veh) { $('#svMatrix').innerHTML = '<p class="sv-empty">Add the vehicles in the fleet on the left to compare the three plans.</p>'; $('#svMonth').innerHTML = '<p class="sv-empty">Add vehicles to see the year month by month.</p>'; $('#svLegend').innerHTML = ''; $('#svSpRate').innerHTML = ''; $('#svSpPrev').innerHTML = ''; $('#svPlans').innerHTML = ''; $('#svStacks').innerHTML = ''; svTether(); $('#svRows').innerHTML = ''; store('cairn-sav', JSON.stringify(SAV)); $all('#svMatrix, #svMonth, #svLegend, #svSpRate, #svSpPrev, #svPlans, #svStacks, #svRows', el).forEach(function (b) { b._h = null; }); return; }
    var col = function (p) { return p.id === sel.id ? ' class="is-best"' : ''; };
    var row = function (label, f) { return '<tr><th scope="row">' + label + '</th>' + plans.map(function (p) { return '<td' + col(p) + '>' + f(p) + '</td>'; }).join('') + '</tr>'; };
    var yes = '<span class="sv-y">Included</span>', no = '<span class="sv-n sv-x">Not included</span>';
    if (shown('svMatrix')) put('svMatrix', '<table class="sv-mx"><thead><tr><th scope="col"><span class="sr-only">Compare</span></th>' + plans.map(function (p) { return '<th scope="col"' + col(p) + '><span class="sv-pn">' + p.name + '</span>' + (p.id === best.id ? '<span class="sv-lowest">Lowest total</span>' : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
      '<tr class="sv-tot"><th scope="row">Total a year</th>' + plans.map(function (p) { return '<td' + col(p) + '>' + whyBtn('sv-' + p.id, fmtGBP(p.total)) + '<span class="sv-bar" aria-hidden="true"><i style="width:' + (p.total / mx * 100).toFixed(1) + '%"></i></span></td>'; }).join('') + '</tr>' +
      row('Per vehicle a month', function (p) { return '<span class="tnum">' + fmtGBP(p.total / 12 / T.veh) + '</span>' + (p.fee ? '<small>fee ' + fmtGBP(p.fee / 12 / T.veh) + ' <span class="sv-ex">example</span></small>' : '<small>varies month to month</small>'); }) +
      row('Per road mile', function (p) { var mi = R.reduce(function (s, r) { return s + (r.k === 'AGRI' || r.k === 'PLANT' ? 0 : r.nV * r.use); }, 0); return mi ? '<span class="tnum">' + (p.total / mi * 100).toFixed(1) + 'p</span>' : '<small>no road miles</small>'; }) +
      row('Planned inspections, ' + n(T.visits) + ' a year', function (p) { return p.id === 'payg' ? no : yes; }) +
      row('Planned replacements and fitting', function (p) { return p.id === 'payg' ? '<span class="sv-n">You ask, you pay</span>' : yes; }) +
      row('Roadside failures left a year', function (p) { return '<span class="tnum">' + (p.id === 'payg' ? T.fails : T.after).toFixed(1) + '</span>'; }) +
      row('Emergency callouts', function (p) { return p.id === 'full' ? yes : '<span class="sv-n">Charged each time</span>'; }) +
      row('Booking and admin', function (p) { return '<span class="sv-n">' + (p.id === 'payg' ? 'You book each job' : p.id === 'managed' ? 'Planned visits booked for you' : 'All handled by HTS') + '</span>'; }) +
      row('Old tyres collected for recycling', function () { return yes; }) +
      row('Monthly report and re-torque checks', function (p) { return p.id === 'payg' ? no : yes; }) +
      '</tbody></table>');
    var segsOf = function (p) { var bb = B[p.id]; return SEG.map(function (sg, i) { return { s: sg, i: i, v: bb[sg.k] }; }).filter(function (x) { return x.v > 0; }); };
    /* the columns: each is one way to pay, as tall as its yearly total against the dearest, split into the same
       parts as the key. The gap between the chosen plan and the one it is compared with is marked on the taller column. */
    (function () {
      var other = sel.id === 'payg' ? plans[1] : payg, hi = sel.total >= other.total ? sel : other, lo = hi === sel ? other : sel, gap = hi.total - lo.total;
      var WORD = { payg: 'Waiting', managed: 'Planning', full: 'Planning, callouts included' };
      if (shown('svStacks')) put('svStacks', !T.veh ? '' : '<div class="st-tag gx cut-sm" id="svGapTag"><span class="sc-lab">The gap, a year</span><b class="sc-fig md"' + fitN(gap) + '>' + fmtGBP(gap) + '</b><span class="sc-note">' + esc(lo.name) + ' under ' + esc(hi.name.toLowerCase()) + '</span></div>' +
        plans.map(function (p) {
          var b = B[p.id];
          return '<div class="st-col' + (p.id === sel.id ? ' is-on' : '') + '"><div class="st-barw"><div class="st-bar" style="height:' + (p.total / mx * 100).toFixed(2) + '%">' +
            SEG.map(function (sg, i) { return b[sg.k] > 0 ? '<i class="c' + (i + 1) + '" style="flex:' + Math.max(1, Math.round(b[sg.k])) + '" title="' + esc(sg.name + ': ' + fmtGBP(b[sg.k])) + '"></i>' : ''; }).join('') +
            (p === hi && gap > 0 ? '<b class="st-gap" id="svGap" style="bottom:' + (lo.total / hi.total * 100).toFixed(2) + '%;height:' + (gap / hi.total * 100).toFixed(2) + '%"></b>' : '') +
            '</div></div><span class="st-n" title="' + fmtGBP(p.total) + '">' + brief(p.total) + '</span><span class="st-l">' + esc(p.name) + '</span><span class="st-w">' + WORD[p.id] + '</span></div>';
        }).join(''));
      if (innerWidth >= 1101) requestAnimationFrame(svTether);
    })();
    put('svLegend', SEG.map(function (sg, i) { return '<span><i class="c' + (i + 1) + '" aria-hidden="true"></i>' + sg.name + '</span>'; }).join(''));
    if (shown('svPlans')) put('svPlans', plans.map(function (p) {
      var on = p.id === sel.id;
      return '<button type="button" class="sv-plan gx' + (on ? ' is-sel' : '') + (p.id === best.id ? ' is-best' : '') + '" role="radio" aria-checked="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-plan="' + p.id + '">' +
        '<span class="sv-p-top"><span class="sv-p-name">' + p.name + '</span>' + (p.id === best.id ? '<span class="sv-lowest">Lowest total</span>' : '') + '<span class="sv-p-tick" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7"/></svg></span></span>' +
        '<span class="sv-plan-t"><span class="sv-sv">' + fmtGBP(p.total) + '</span><small>a year, all in</small></span>' +
        '<span class="sv-st" aria-hidden="true">' + segsOf(p).map(function (x) { return '<i class="sv-seg c' + (x.i + 1) + '" style="width:' + (x.v / mx * 100).toFixed(2) + '%" title="' + esc(x.s.name + ': ' + fmtGBP(x.v)) + '"></i>'; }).join('') + '</span>' +
        '<span class="sv-p-facts"><span><b>' + fmtGBP(p.total / 12 / T.veh) + '</b> a vehicle a month</span><span><b>' + (p.id === 'payg' ? T.fails : T.after).toFixed(1) + '</b> roadside failures left</span></span>' +
        '<span class="sv-plan-say">' + esc(p.say) + '</span>' +
        '<span class="sr-only">' + segsOf(p).map(function (x) { return x.s.name + ' ' + fmtGBP(x.v); }).join(', ') + '</span>' +
      '</button>';
    }).join(''));
    if (painted) $('#svPlans').classList.add('is-live'); painted = true;
    if (shown('svMonth')) (function () {
    /* month by month: the same yearly totals spread across 2027. A contract is one monthly charge;
       pay as you go arrives as tyres wear out and failures happen. Seeded from the fleet, so it holds still while you edit other figures */
    var seed = 7; Object.keys(SAV.mix).forEach(function (k) { seed = (seed * 31 + SAV.mix[k] * 7 + Math.round(SAV.use[k] / 1000)) % 2147483647 || 11; });
    var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    var w = [], fw = []; for (var mi0 = 0; mi0 < 12; mi0++) { w.push(0.35 + rnd() * 1.65); fw.push(0); }
    var ws = w.reduce(function (x, y) { return x + y; }, 0), ev = Math.max(1, Math.round(T.fails));
    for (var e0 = 0; e0 < ev; e0++) fw[Math.floor(rnd() * 12)] += 1 / ev;
    var monthly = function (id) { var bb = B[id]; return w.map(function (wi, m) {
      return id === 'payg' ? bb.tyres * wi / ws + (bb.callouts + bb.down) * fw[m] : (bb.tyres + bb.insp + bb.margin) / 12 + (bb.callouts + bb.down) * fw[m]; }); };
    var mS = monthly(sel.id), mV = monthly(vsP.id), MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var top = Math.max.apply(null, mS.concat(mV)) || 1, step = top > 20000 ? 5000 : top > 8000 ? 2000 : top > 4000 ? 1000 : 500, yTop = Math.ceil(top / step) * step;
    var W = Math.round(Math.max(300, Math.min(760, monthW || (monthW = ($('#svMonth') && $('#svMonth').clientWidth) || 640)))), H = W < 480 ? 200 : 236, pl = W < 480 ? 40 : 52, pr = 8, pt = 12, pb = 28, gw = (W - pl - pr) / 12, bw = Math.min(18, gw * 0.3);
    var Y = function (v) { return pt + (1 - v / yTop) * (H - pt - pb); };
    var grid = ''; for (var gv = 0; gv <= yTop + 1; gv += step) grid += '<line class="mo-g" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(gv).toFixed(1) + '" y2="' + Y(gv).toFixed(1) + '"/><text class="mo-y" x="' + (pl - 8) + '" y="' + (Y(gv) + 4).toFixed(1) + '" text-anchor="end">' + (gv >= 1000 ? '£' + (gv / 1000) + 'k' : '£' + gv) + '</text>';
    var bars2 = MN.map(function (lab, m) {
      var cx = pl + gw * m + gw / 2, hS = Math.max(1, Y(0) - Y(mS[m])), hV = Math.max(1, Y(0) - Y(mV[m]));
      return '<g class="mo-m" data-m="' + m + '"><rect class="mo-hit" x="' + (pl + gw * m).toFixed(1) + '" y="' + pt + '" width="' + gw.toFixed(1) + '" height="' + (H - pt) + '"/>' +
        '<path class="mo-v" d="M' + (cx + 1).toFixed(1) + ' ' + Y(0).toFixed(1) + 'v-' + (hV - 3).toFixed(1) + 'q0 -3 3 -3h' + (bw - 6).toFixed(1) + 'q3 0 3 3v' + (hV - 3).toFixed(1) + '" style="--i:' + m + '"/>' +
        '<path class="mo-s" d="M' + (cx - bw - 1).toFixed(1) + ' ' + Y(0).toFixed(1) + 'v-' + (hS - 3).toFixed(1) + 'q0 -3 3 -3h' + (bw - 6).toFixed(1) + 'q3 0 3 3v' + (hS - 3).toFixed(1) + 'z" style="--i:' + m + '"/>' +
        '<text class="mo-x" x="' + cx.toFixed(1) + '" y="' + (H - 9) + '" text-anchor="middle">' + lab + '</text></g>';
    }).join('');
    var lo = function (a) { return fmtGBP(Math.min.apply(null, a)); }, hi = function (a) { return fmtGBP(Math.max.apply(null, a)); };
    put('svMonth', '<div class="mo-key"><span><i class="mo-ks" aria-hidden="true"></i>' + esc(sel.name) + '</span><span><i class="mo-kv" aria-hidden="true"></i>' + esc(vsP.name) + '</span></div>' +
      '<figure class="mo-fig"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(sel.name + ' by month in 2027, ' + lo(mS) + ' to ' + hi(mS) + '; ' + vsP.name + ', ' + lo(mV) + ' to ' + hi(mV)) + '">' + grid + '<line class="mo-base" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(0) + '" y2="' + Y(0) + '"/>' + bars2 + '</svg>' +
      '<p class="mo-tip" hidden></p></figure>' +
      '<p class="mo-sum"><span><b>' + esc(sel.name) + '</b> ' + (lo(mS) === hi(mS) ? lo(mS) + ' every month' : lo(mS) + ' to ' + hi(mS) + ' a month') + '</span><span><b>' + esc(vsP.name) + '</b> ' + lo(mV) + ' to ' + hi(mV) + ' a month</span></p>' +
      '<script type="application/json" id="svMonthData">' + JSON.stringify({ s: mS.map(Math.round), v: mV.map(Math.round), sn: sel.name, vn: vsP.name }).replace(/</g, '\\u003c') + '<\/script>');
    })();
    if (shown('svSpRate')) put('svSpRate', spark('rate', sweep('rate', 0, 1, 0.05), SAV.rate, '', 'Saving as the failure rate changes'));
    if (shown('svSpPrev')) put('svSpPrev', spark('prevent', sweep('prevent', 0, 100, 5), SAV.prevent, '%', 'Saving as more failures are caught'));
    if (shown('svRows')) put('svRows', R.map(function (r) { return '<tr data-row="' + r.k + '"><td>' + r.nV + ' ' + SAV_LOWER[r.k] + '<small>' + n(r.use) + (r.k === 'AGRI' || r.k === 'PLANT' ? ' engine hours' : ' miles') + ' a year each</small></td><td>' + r.iv.label + '</td><td class="num">' + (r.ty.tyres * r.nV).toFixed(1) + '</td><td class="num">' + r.fails.toFixed(1) + '</td><td class="num">' + (r.fails - r.after).toFixed(1) + '</td><td class="num">' + fmtGBP(r.failCost) + '<small>vs ' + fmtGBP(r.tyre) + ' planned</small></td></tr>'; }).join(''));
    if (!busy) store('cairn-sav', JSON.stringify(SAV));
  }
  function svTether() {
    var sc = $('#svScene'), lead = $('#svLead'), tg = $('#svGapTag'), gp = $('#svGap'); if (!sc || !lead) return;
    if (!tg || !gp || innerWidth < 1101) { lead.innerHTML = ''; return; }
    var R = sc.getBoundingClientRect(), t = tg.getBoundingClientRect(), g = gp.getBoundingClientRect();
    sceneTether(lead, R.width, R.height, [{ a: [t.right - R.left, t.top - R.top + 21], b: [g.left - R.left - 7, g.top - R.top + g.height / 2], run: 10 }]);
  }
  /* the line follows the scene when it changes size: a late font, a longer headline, a turned tablet */
  var svRO = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(svTether) : null, svPrevLeave = LEAVE;
  addEventListener('resize', svTether);
  LEAVE = function () { removeEventListener('resize', svTether); removeEventListener('resize', svWide); if (svIO) svIO.disconnect(); clearTimeout(restQ); if (svRO) svRO.disconnect(); if (svPrevLeave) svPrevLeave(); };
  function scenHTML() {
    var L = scenarios();
    return L.length ? L.map(function (s, i) { var c = savingsCalc(s).T; return '<li><button class="sv-scn" data-load="' + i + '"><b>' + esc(s.name) + '</b><span>' + c.veh + ' vehicles · ' + (c.saved >= 0 ? 'saves ' : 'costs ') + fmtGBP(Math.abs(c.saved)) + '</span></button><button class="iconbtn" data-del="' + i + '" aria-label="Delete ' + esc(s.name) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></li>'; }).join('') : '<li class="sv-none">No saved scenarios yet. Save this one to compare fleets side by side later.</li>';
  }
  var hrs = function (k) { return k === 'AGRI' || k === 'PLANT'; };
  var painted = false;
  var same = function (x, y) { return JSON.stringify(x) === JSON.stringify(y); };
  function setRng(r, v) { if (r._v === v && +r.value === v) return; r._v = v; if (+r.value !== v) r.value = v; var mn = +r.min, mx = +r.max; r.style.setProperty('--p', (Math.max(0, Math.min(1, (v - mn) / (mx - mn))) * 100).toFixed(1) + '%'); }
  function syncRanges() { Object.keys(SAV.mix).forEach(function (k) { setRng($('#sr-' + k), SAV.use[k]); }); setRng($('#svr-rate'), SAV.rate); setRng($('#svr-prev'), SAV.prevent); }
  /* the vehicle seen from above, from the same layout the tyre sums read */
  function axleMini(L) {
    var H = 14 + L.axles.length * 20, o = '<svg class="sv-top" viewBox="0 0 48 ' + H + '" width="48" height="' + H + '" aria-hidden="true"><rect class="tb" x="17" y="3" width="14" height="' + (H - 6) + '" rx="4"/>';
    L.axles.forEach(function (ax, i) {
      var y = 10 + i * 20; o += '<line class="ta" x1="6" x2="42" y1="' + (y + 6) + '" y2="' + (y + 6) + '"/>';
      (ax[1] ? [1, 7, 36, 42] : [5, 38]).forEach(function (x) { o += '<rect class="tt" x="' + x + '" y="' + y + '" width="5" height="12" rx="1.5"/>'; });
    });
    return o + '</svg>';
  }
  function vcard(k) {
    var L = D.layouts[SAV_TYPE[k]], tyres = L.axles.reduce(function (t, ax) { return t + (ax[1] ? 4 : 2); }, 0);
    var sizes = L.axles.map(function (ax) { return ax[2]; }).filter(function (x, i, a) { return a.indexOf(x) === i; }), unit = hrs(k) ? 'engine hours' : 'miles';
    return '<article class="sv-vc" data-vc="' + k + '">' +
      '<div class="sv-vc-top">' +
        '<div class="sv-vc-id"><h3>' + SAV_LABEL[k] + '</h3><p>' + esc(L.label) + ', ' + tyres + ' tyres</p></div>' +
        '<div class="qty" role="group" aria-label="How many ' + SAV_LOWER[k] + '"><button type="button" class="qty-b" data-qty="' + k + '" data-d="-1" aria-label="One fewer">−</button>' +
          '<input class="num-in" id="sv-' + k + '" type="number" inputmode="numeric" min="0" max="500" step="1" value="' + SAV.mix[k] + '" aria-label="How many ' + SAV_LOWER[k] + '">' +
          '<button type="button" class="qty-b" data-qty="' + k + '" data-d="1" aria-label="One more">+</button></div></div>' +
      '<div class="sv-vc-mid"><span class="sv-vc-art" aria-hidden="true">' + vehicleArt(SAV_TYPE[k], null, 132) + '</span>' +
        '<div class="sv-vc-use"><label for="sr-' + k + '">' + (hrs(k) ? 'Engine hours' : 'Miles') + ' a year, each</label>' +
        '<input class="num-in" id="su-' + k + '" type="number" inputmode="numeric" min="0" max="' + (hrs(k) ? 5000 : 200000) + '" step="' + (hrs(k) ? 50 : 1000) + '" value="' + SAV.use[k] + '" aria-label="' + SAV_LABEL[k] + ', ' + unit + ' a year each">' +
        '<input class="rng" id="sr-' + k + '" data-for="su-' + k + '" type="range" min="0" max="' + (hrs(k) ? 5000 : 200000) + '" step="' + (hrs(k) ? 50 : 1000) + '" value="' + SAV.use[k] + '"></div></div>' +
      '<div class="sv-vc-meta">' + axleMini(L) + '<dl><div><dt>Tyre size</dt><dd>' + sizes.map(esc).join('<br>') + '</dd></div><div><dt>Inspected</dt><dd class="sv-int" data-int="' + k + '"></dd></div>' +
        '<div><dt>Tyres a year</dt><dd data-ty></dd></div><div><dt>Cost of one failure</dt><dd data-fc></dd></div></dl></div>' +
    '</article>';
  }
  el.innerHTML = '<div class="ws sv">' +
    /* the scene: the money is the subject. Three columns stand on the ground, one for each way to pay,
       built from the same breakdown as the cards; the gap between waiting and planning is marked and named. */
    '<section class="sv-scene scene" id="svScene" aria-label="Three ways to pay">' +
    '<div class="sc-ground" aria-hidden="true"></div><div class="sc-vignette" aria-hidden="true"></div>' +
    '<header class="ws-head sv-top"><div><h1>Savings Forecast</h1><p class="ws-ctx"><span>HTS\'s three ways to pay, priced for one fleet</span>' + tag('proj') + '</p></div>' +
      '<div class="ws-act"><button class="btn small" id="svSave"><span class="lbl-swap"><span>Save scenario</span><span>Saved</span></span></button><button class="btn small primary" id="svProp">Generate client proposal</button></div></header>' +
    '<div class="sv-from" role="group" aria-label="Start from a fleet"><span class="lab">Start from</span>' +
      '<button class="chip" data-from="" aria-pressed="' + (same(SAV.mix, SAV_DEFAULT.mix) && same(SAV.use, SAV_DEFAULT.use)) + '">Sample fleet <b>' + savingsCalc(SAV_DEFAULT).T.veh + '</b></button>' +
      D.prospects.map(function (p) { var m = fleetMixOf(p.vehicles, SAV_DEFAULT.use); return '<button class="chip" data-from="' + p.id + '" aria-pressed="' + (same(SAV.mix, m.mix) && same(SAV.use, m.use)) + '">' + esc(p.name) + ' <b>' + p.vehicles.length + '</b></button>'; }).join('') +
      '<span class="subtle sv-from-n">Sample prospects from Fleet Assessment</span></div>' +
    '<section class="sv-lead" id="svKpis" aria-label="The answer for this fleet" aria-live="polite"></section>' +
    '<div class="sv-stacks" id="svStacks" aria-hidden="true"></div><svg class="tether" id="svLead" aria-hidden="true"></svg>' +
    '<section class="sv-choose" aria-label="Choose a way to pay"><div class="sv-choose-h"><h2>Choose a way to pay</h2><div class="sv-legend" id="svLegend"></div></div>' +
      '<div class="sv-plans" id="svPlans" role="radiogroup" aria-label="Three ways to pay, a year, for this fleet"></div></section>' +
    '</section>' +
    '<div class="sv-grid2">' +
      '<section class="pane inset sv-cfg" aria-label="The fleet"><div class="pane-h"><h2>Fleet profile</h2><span class="meta" id="svCfgNote" role="status">Change any figure: everything updates</span></div><div class="pane-b">' +
        '<div class="fld"><label class="lab" for="svName">Prepared for</label><input class="input" id="svName" maxlength="60" value="' + esc(SAV.name) + '"></div>' +
        '<div class="sv-vcs">' + Object.keys(SAV.mix).map(vcard).join('') + '</div>' +
        '<details class="sv-asm"><summary>HTS figures behind the plans</summary><dl>' +
          '<div><dt>A day off the road</dt><dd>' + fmtGBP(ASSUME.dayOffRoad.HGV) + ' HGV, ' + fmtGBP(ASSUME.dayOffRoad.LCV) + ' van</dd></div><div><dt>Callout charge</dt><dd>' + fmtGBP(ASSUME.callout) + '</dd></div><div><dt>Technician time</dt><dd>' + fmtGBP(ASSUME.labour) + ' an hour</dd></div>' +
          '<div><dt>Tyre life lost without checks</dt><dd>' + ASSUME.lifeLost + '%</dd></div><div><dt>Managed fee on top of cost</dt><dd>' + ASSUME.managedMargin + '% <span class="sv-ex">example</span></dd></div><div><dt>Full outsourcing on top</dt><dd>' + ASSUME.fullUplift + '% <span class="sv-ex">example</span></dd></div>' +
        '</dl><button class="btn small" id="svAssume">Change these figures</button></details>' +
        '<div class="sv-scen"><p class="lab">Saved scenarios</p><ul id="svScen">' + scenHTML() + '</ul></div>' +
      '</div></section>' +
      '<div class="sv-res">' +
        '<section class="pane sv-month"><div class="pane-h"><h2>Month by month in 2027</h2><span class="meta">Illustration: the same yearly totals, spread across the year</span></div><div class="pane-b" id="svMonth"></div></section>' +
        '<section class="pane"><div class="pane-h"><h2>What moves the answer</h2><span class="meta">Your figures, from the fleet manager. Drag either one.</span></div><div class="pane-b sv-sens" id="svSens">' +
          '<div class="sv-lever"><div class="sv-lv-h"><label for="svr-rate">Tyre failures on the road<small>per vehicle a year, without planned checks</small></label><input class="num-in" id="sv-rate" type="number" inputmode="decimal" min="0" max="5" step="0.05" value="' + SAV.rate + '" aria-label="Tyre failures on the road, per vehicle a year"></div>' +
            '<div id="svSpRate"></div><input class="rng" id="svr-rate" data-for="sv-rate" type="range" min="0" max="1" step="0.05" value="' + SAV.rate + '"></div>' +
          '<div class="sv-lever"><div class="sv-lv-h"><label for="svr-prev">Caught by planned inspections<small>per cent of those failures</small></label><input class="num-in" id="sv-prev" type="number" inputmode="numeric" min="0" max="100" step="5" value="' + SAV.prevent + '" aria-label="Caught by planned inspections, per cent"></div>' +
            '<div id="svSpPrev"></div><input class="rng" id="svr-prev" data-for="sv-prev" type="range" min="0" max="100" step="5" value="' + SAV.prevent + '"></div>' +
        '</div></section>' +
      '</div>' +
    '</div>' +
    '<section class="pane"><div class="pane-h"><h2>Three ways to pay</h2><span class="meta">A year, all in, for this fleet</span></div><div class="pane-b flush" id="svMatrix"></div></section>' +
    '<section class="pane"><div class="pane-h"><h2>Where it comes from</h2><span class="meta">A year, by vehicle type</span></div><div class="pane-b flush"><table class="dt sv-rows"><thead><tr><th>Vehicles</th><th>Inspections</th><th class="num">Tyres a year</th><th class="num">Failures on the road</th><th class="num">Caught</th><th class="num">Cost of one failure</th></tr></thead><tbody id="svRows"></tbody></table>' +
      '<p class="subtle sv-foot">Inspection intervals follow HTS\'s fleet tyre plan: cars and vans monthly, HGVs and trailers every 4 to 13 weeks depending on mileage. Tractors and telehandlers use engine-hour bands for HTS to confirm.</p></div></section>' +
    '</div>';
  if (svRO) { svRO.observe($('#svScene')); svRO.observe($('#svStacks')); }
  var svIO = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { es.forEach(function (e) { seen[e.target.id] = e.isIntersecting; }); }, { rootMargin: '80px' }) : null;
  if (svIO) ['svMatrix', 'svStacks', 'svPlans', 'svMonth', 'svSpRate', 'svSpPrev', 'svRows'].forEach(function (id) { var b = $('#' + id); if (b) svIO.observe(b); });
  var svWide = function () { var w = $('#svMonth').clientWidth; if (w !== monthW) { monthW = w; render(); } };
  addEventListener('resize', svWide);
  /* a typed figure or a button press shows at once; a slider or a dragged marker (moving) draws once a frame */
  function read(moving) {
    var num = function (id, prev, lo, hi, round) { var f = $('#' + id); if (!f || f.value.trim() === '' || !isFinite(+f.value)) return prev; var v = Math.max(lo, Math.min(hi, +f.value)); return round ? Math.round(v) : v; };
    Object.keys(SAV.mix).forEach(function (k) { var f = $('#su-' + k); SAV.mix[k] = num('sv-' + k, SAV.mix[k], 0, 500, true); SAV.use[k] = num('su-' + k, SAV.use[k], 0, f ? +f.max : 200000, true); });
    SAV.rate = num('sv-rate', SAV.rate, 0, 5); SAV.prevent = num('sv-prev', SAV.prevent, 0, 100, true);
    if (moving) renderSoon(); else { cancelAnimationFrame(frameQ); frameQ = 0; clearTimeout(restQ); render(); }
  }
  el.addEventListener('input', function (e) {
    if (e.target.matches('.rng[data-for]')) { $('#' + e.target.getAttribute('data-for')).value = e.target.value; read(true); return; }
    if (e.target.matches('.sv .num-in')) read(); if (e.target.id === 'svName') { SAV.name = e.target.value.trim() || 'Sample fleet'; store('cairn-sav', JSON.stringify(SAV)); } });
  el.addEventListener('change', function (e) {
    var f = e.target; if (!f.matches || !f.matches('.sv .num-in')) return;
    var id = f.id, k = id.slice(3), model = id === 'sv-rate' ? SAV.rate : id === 'sv-prev' ? SAV.prevent : id.indexOf('su-') === 0 ? SAV.use[k] : SAV.mix[k];
    if (model === undefined || (f.value.trim() !== '' && +f.value === model)) return;
    var what = id === 'sv-rate' ? 'Tyre failures on the road' : id === 'sv-prev' ? 'Caught by planned inspections' : SAV_LABEL[k] + (id.indexOf('su-') === 0 ? ': ' + (f.closest('.sv-vc-use') ? f.closest('.sv-vc-use').querySelector('label').textContent.toLowerCase() : 'use a year') : ': how many');
    var why = f.value.trim() === '' || !isFinite(+f.value) ? 'was empty, so it stays at ' : +f.value < +f.min ? 'can\'t be below ' + f.min + ', so it\'s set to ' : 'can\'t be above ' + n(+f.max) + ', so it\'s set to ';
    f.value = model; var r = $('[data-for="' + id + '"]', el); if (r) r.value = model;
    var note = $('#svCfgNote'); if (note) { note.textContent = what + ' ' + why + n(model) + '.'; note.classList.add('is-warn'); clearTimeout(note._t); note._t = setTimeout(function () { note.textContent = 'Change any figure: everything updates'; note.classList.remove('is-warn'); }, 5000); }
  });
  /* drag the marker on either chart: it moves the same figure as the slider above it */
  var drag = null;
  function dragTo(e) {
    var r = $('.sp-hit', drag); if (!r) return;
    var svg = r.ownerSVGElement, box = svg.getBoundingClientRect(), x = (e.clientX - box.left) / box.width * svg.viewBox.baseVal.width;
    var p = JSON.parse(r.getAttribute('data-pts')).reduce(function (a, c) { return Math.abs(c[2] - x) < Math.abs(a[2] - x) ? c : a; }), inp = $('.num-in', drag);
    if (+inp.value !== p[0]) { inp.value = p[0]; read(true); }
  }
  el.addEventListener('pointerdown', function (e) { var r = e.target.closest('.sv-lever .sp-hit'); if (!r) return; drag = r.closest('.sv-lever'); try { drag.setPointerCapture(e.pointerId); } catch {} dragTo(e); e.preventDefault(); });
  el.addEventListener('pointermove', function (e) { if (drag) dragTo(e); });
  ['pointerup', 'pointercancel'].forEach(function (ev) { el.addEventListener(ev, function () { drag = null; }); });
  /* a vehicle card and its row in "Where it comes from" light up together */
  el.addEventListener('pointerover', function (e) {
    var c = e.target.closest('[data-vc], [data-row]'); var k = c ? (c.getAttribute('data-vc') || c.getAttribute('data-row')) : null;
    $all('[data-vc], [data-row]', el).forEach(function (x) { x.classList.toggle('is-hot', !!k && (x.getAttribute('data-vc') || x.getAttribute('data-row')) === k); });
  });
  el.addEventListener('click', function (e) {
    var b;
    if ((b = e.target.closest('[data-qty]'))) { var qi = $('#sv-' + b.getAttribute('data-qty')); qi.value = Math.max(0, Math.min(500, (Math.round(+qi.value) || 0) + (+b.getAttribute('data-d')))); read(); }
    if ((b = e.target.closest('[data-from]'))) {
      var fid = b.getAttribute('data-from'), pr = D.prospects.filter(function (x) { return x.id === fid; })[0];
      if (pr) { var m = fleetMixOf(pr.vehicles, SAV_DEFAULT.use); SAV.mix = m.mix; SAV.use = m.use; SAV.name = pr.name; }
      else { var d0 = JSON.parse(JSON.stringify(SAV_DEFAULT)); SAV.mix = d0.mix; SAV.use = d0.use; SAV.rate = d0.rate; SAV.prevent = d0.prevent; SAV.name = 'Sample fleet'; }
      store('cairn-sav', JSON.stringify(SAV)); route(); var nb = $('[data-from="' + fid + '"]'); if (nb) nb.focus({ preventScroll: true });
    }
    if ((b = e.target.closest('[data-load]'))) { var s = scenarios()[+b.getAttribute('data-load')]; if (s) { Object.keys(s).forEach(function (k) { SAV[k] = JSON.parse(JSON.stringify(s[k])); }); route(); } }
    if ((b = e.target.closest('[data-del]'))) { var L = scenarios(); L.splice(+b.getAttribute('data-del'), 1); store('cairn-sav-scen', JSON.stringify(L)); $('#svScen').innerHTML = scenHTML(); }
    if (e.target.closest('#svSave')) {
      var L2 = scenarios().filter(function (x) { return x.name !== SAV.name; }); L2.unshift(JSON.parse(JSON.stringify(SAV))); store('cairn-sav-scen', JSON.stringify(L2.slice(0, 6))); $('#svScen').innerHTML = scenHTML();
      var sb = $('#svSave'); sb.classList.add('is-done'); clearTimeout(SAV_RESET); SAV_RESET = setTimeout(function () { sb.classList.remove('is-done'); }, 1600);
    }
    if ((b = e.target.closest('[data-plan]'))) { SAV.plan = b.getAttribute('data-plan'); render(); var nb2 = $('[data-plan="' + SAV.plan + '"]', el); if (nb2) nb2.focus({ preventScroll: true }); }
    if (e.target.closest('#svProp')) proposal();
    if (e.target.closest('#svAssume')) assumptionsSheet(function () { route(); });
  });
  el.addEventListener('keydown', function (e) {
    var b = e.target.closest('[data-plan]'); if (!b || ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].indexOf(e.key) < 0) return;
    var ids = ['payg', 'managed', 'full'], i = ids.indexOf(b.getAttribute('data-plan')), d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    SAV.plan = ids[(i + d + 3) % 3]; render(); $('[data-plan="' + SAV.plan + '"]', el).focus(); e.preventDefault();
  });
  el.addEventListener('pointerover', function (e) {
    var g = e.target.closest('.mo-m'), fig = e.target.closest('.mo-fig'); if (!fig) return;
    var tip = $('.mo-tip', fig); $all('.mo-m', fig).forEach(function (x) { x.classList.toggle('is-on', x === g); });
    fig.classList.toggle('has-on', !!g);
    if (!g) { tip.hidden = true; return; }
    var dd = JSON.parse($('#svMonthData').textContent), m = +g.getAttribute('data-m'), MN2 = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    tip.innerHTML = '<b>' + MN2[m] + ' 2027</b><span><i class="mo-ks"></i>' + esc(dd.sn) + ' <b>' + fmtGBP(dd.s[m]) + '</b></span><span><i class="mo-kv"></i>' + esc(dd.vn) + ' <b>' + fmtGBP(dd.v[m]) + '</b></span>';
    tip.hidden = false; var gb = g.getBoundingClientRect(), fb = fig.getBoundingClientRect(), right = gb.left - fb.left + gb.width / 2 < fb.width * 0.58;
    tip.classList.toggle('to-left', !right); tip.style.left = (right ? gb.right - fb.left + 4 : gb.left - fb.left - 4) + 'px';
  });
  el.addEventListener('pointerleave', function () { var fig = $('.mo-fig', el); if (fig) { fig.classList.remove('has-on'); $all('.mo-m', fig).forEach(function (x) { x.classList.remove('is-on'); }); $('.mo-tip', fig).hidden = true; } }, true);
  el.addEventListener('pointermove', function (e) {
    var r = e.target.closest('.sp-hit'); if (!r) return;
    var svg = r.ownerSVGElement, fig = svg.closest('.sv-spark'), box = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, x = (e.clientX - box.left) / box.width * vb.width;
    var pts = JSON.parse(r.getAttribute('data-pts')), p = pts.reduce(function (a, c) { return Math.abs(c[2] - x) < Math.abs(a[2] - x) ? c : a; }), g = $('.sp-hover', svg), tip = $('.sp-tip', fig);
    g.removeAttribute('hidden'); $('line', g).setAttribute('x1', p[2]); $('line', g).setAttribute('x2', p[2]); $('circle', g).setAttribute('cx', p[2]); $('circle', g).setAttribute('cy', p[3]);
    tip.hidden = false; tip.textContent = (r.getAttribute('data-unit') === '%' ? p[0] + '% caught: ' : p[0] + ' failures a vehicle: ') + (p[1] >= 0 ? 'saves ' : 'costs ') + fmtGBP(Math.abs(p[1]));
  });
  el.addEventListener('pointerout', function (e) { var r = e.target.closest('.sp-hit'); if (!r) return; var fig = r.ownerSVGElement.closest('.sv-spark'); $('.sp-hover', fig).setAttribute('hidden', ''); $('.sp-tip', fig).hidden = true; });
  render();
};

/* A client proposal from the Savings Forecast: shown on screen, then printed or saved as a PDF from the browser */
function proposal() {
  var C = savingsCalc(SAV), T = C.T, R = C.rows, today = dLong(D.meta.today);
  var plans = [['Pay as you go', T.payg, 'You pay for each tyre and callout when it happens.'], ['Managed contract', T.managed, 'Fixed monthly charge per vehicle: inspections, fitting, labour and planned replacements.'], ['Full outsourcing', T.full, 'HTS runs the whole tyre programme, emergency callouts included. Least admin for you, highest monthly cost.']];
  var best = plans.slice().sort(function (a, b) { return a[1] - b[1]; })[0];
  var dlg = $('#propDlg');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'propDlg'; dlg.className = 'prop-dlg'; dlg.setAttribute('aria-label', 'Client proposal'); document.body.appendChild(dlg); }
  dlg.innerHTML = '<div class="prop-bar"><b>Client proposal</b><span class="subtle">Print it, or choose Save as PDF in the print window.</span><button class="btn small primary" id="propPrint">Print or save as PDF</button><button class="btn small" id="propClose">Close</button></div>' +
    '<article class="prop-doc" id="propDoc">' +
      '<header class="pd-head"><div class="pd-brand"><i class="doc-logo" aria-hidden="true"></i><b>Highland Tyre Services</b><span>Unit 2b, Inverbreakie Industrial Estate, Invergordon IV18 0QR</span><span>Confidence in every journey</span></div><div class="pd-meta"><span>Tyre care proposal</span><b>' + esc(SAV.name) + '</b><span>' + today + '</span></div></header>' +
      '<section class="pd-sum"><p class="pd-k">Summary</p><h1>' + (T.saved >= 0 ? 'A managed contract would save about ' + fmtGBP(T.saved) + ' a year' : 'Pay as you go is cheapest at these figures') + '</h1>' +
        '<p>For ' + T.veh + ' vehicles, planned inspections catch about ' + (T.fails - T.after).toFixed(1) + ' of ' + T.fails.toFixed(1) + ' expected roadside tyre failures a year, each with its callout and time off the road. The lowest total is <b>' + best[0].toLowerCase() + '</b> at ' + fmtGBP(best[1]) + ' a year.</p></section>' +
      '<section><p class="pd-k">Your fleet</p><table class="pd-t"><thead><tr><th>Vehicles</th><th>Use a year, each</th><th>Inspected</th><th>Tyres a year</th></tr></thead><tbody>' + R.map(function (r) { return '<tr><td>' + r.nV + ' ' + SAV_LOWER[r.k] + '</td><td>' + n(r.use) + (r.k === 'AGRI' || r.k === 'PLANT' ? ' engine hours' : ' miles') + '</td><td>' + r.iv.label + '</td><td>' + (r.ty.tyres * r.nV).toFixed(1) + '</td></tr>'; }).join('') + '</tbody></table></section>' +
      '<section><p class="pd-k">Three ways to pay</p><table class="pd-t"><thead><tr><th>Plan</th><th>What it covers</th><th>A year</th><th>Per vehicle a month</th></tr></thead><tbody>' + plans.map(function (p) { return '<tr' + (p === best ? ' class="pd-best"' : '') + '><td><b>' + p[0] + '</b>' + (p === best ? '<br><span>Lowest total</span>' : '') + '</td><td>' + p[2] + '</td><td>' + fmtGBP(p[1]) + '</td><td>' + fmtGBP(p[1] / 12 / Math.max(1, T.veh)) + '</td></tr>'; }).join('') + '</tbody></table></section>' +
      '<section class="pd-two"><div><p class="pd-k">With a managed contract</p><ul><li>Inspections at the intervals above, aligned with DVSA guidance</li><li>Tread at three points, pressure and tyre age on every tyre</li><li>Re-torque check after every wheel fitting</li><li>A monthly compliance report with a tamper-evident record</li><li>A fleet portal showing every tyre and what is due</li></ul></div>' +
        '<div><p class="pd-k">Figures used</p><ul><li>Failures on the road: ' + SAV.rate + ' per vehicle a year without checks (your figure)</li><li>Caught by inspections: ' + SAV.prevent + '% (your figure)</li><li>A day off the road: ' + fmtGBP(ASSUME.dayOffRoad.HGV) + ' for an HGV</li><li>Callout charge ' + fmtGBP(ASSUME.callout) + ', technician time ' + fmtGBP(ASSUME.labour) + ' an hour</li><li>Plan fees are examples. HTS confirms the real price.</li></ul></div></section>' +
      '<footer class="pd-foot"><span>Highland Tyre Services · Invergordon IV18 0QR · 24/7 callout line</span><span>Estimate from the figures above. Not a quote.</span></footer>' +
    '</article>';
  $('#propPrint').onclick = function () { printDoc(); };
  $('#propClose').onclick = function () { dlg.close(); };
  openDialog(dlg, $('#svProp'));
}

