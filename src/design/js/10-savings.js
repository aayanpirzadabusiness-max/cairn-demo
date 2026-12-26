/* ======================================================================
   VIEW: Savings Forecast
   The year's tyre bill as land: a contract is a flat road, paying as you go is a mountain range.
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
      { id: 'full', name: 'Full outsourcing', say: 'We run the whole tyre programme, emergency callouts included. Least admin for you, highest monthly cost.', total: T.full, fee: T.fullFee }
    ];
    var best = plans.slice().sort(function (x, y) { return x.total - y.total; })[0];
    if (!plans.some(function (p) { return p.id === SAV.plan; })) SAV.plan = best.id;
    var sel = plans.filter(function (p) { return p.id === SAV.plan; })[0], payg = plans[0], vsP = sel.id === 'payg' ? plans.filter(function (p) { return p.id !== 'payg'; }).sort(function (x, y) { return x.total - y.total; })[0] : payg;
    var tbl = function (rows) { return '<table>' + rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('') + '</table>'; };
    why('sv-saved', 'Saved a year on a managed contract', '<p>Pay as you go against the managed contract, a year, for this fleet. Planned inspections catch ' + SAV.prevent + '% of tyre failures before they happen at the roadside (your figure).</p>' + tbl([['Pay as you go', fmtGBP(T.payg)], ['Managed contract', fmtGBP(T.managed)], ['Difference', fmtGBP(T.saved)]]));
    why('sv-avoid', 'Roadside failures avoided', '<p>' + T.veh + ' vehicles × ' + SAV.rate + ' failures each a year without planned checks = ' + T.fails.toFixed(1) + '. Inspections catch ' + SAV.prevent + '%, leaving ' + T.after.toFixed(1) + '.</p>');
    why('sv-visits', 'Planned inspections a year', '<p>From the tyre plan: cars and vans monthly, HGVs and trailers every 4 to 13 weeks by mileage, tractors and telehandlers by engine hours.</p>' + tbl(R.map(function (r) { return [r.nV + ' ' + SAV_LOWER[r.k] + ', ' + r.iv.label.toLowerCase(), n(r.nV * r.visits)]; })));
    plans.forEach(function (p) {
      var b = B[p.id], rows = SEG.filter(function (s) { return b[s.k] > 0; }).map(function (s) { return [s.name, fmtGBP(b[s.k])]; });
      rows.push(['Total a year', fmtGBP(p.total)]);
      why('sv-' + p.id, p.name + ': a year for this fleet', '<p>' + esc(p.say) + '</p>' + tbl(rows) + (p.fee ? '<p>The monthly fee is an example built from the planned tyre spend and inspection time, plus ' + (p.id === 'managed' ? ASSUME.managedMargin + '%' : ASSUME.fullUplift + '% on top of the managed fee') + '. We agree the real price with you.</p>' : ''));
    });
    /* the line under the headline speaks for the plan that is chosen, against the plan it is compared with */
    var pct = vsP.total ? Math.round(Math.abs(sel.total - vsP.total) / vsP.total * 100) : 0, onPayg = sel.id === 'payg';
    /* a figure of six digits or more is set a little smaller, so it always fits its column */
    var fitN = function (v) { var len = fmtGBP(Math.abs(v)).length; return len > 7 ? ' style="--fit:' + (7 / len).toFixed(2) + '"' : ''; };
    var dif = sel.total - vsP.total, savedBtn = whyBtn('sv-saved', fmtGBP(Math.abs(T.saved)));
    var lead = sel.id === 'managed' ? (T.saved >= 0 ? 'A managed contract saves <span class="lead-n"' + fitN(T.saved) + '>' + savedBtn + '</span> a year' : 'A managed contract costs <span class="lead-n"' + fitN(T.saved) + '>' + savedBtn + '</span> more a year than pay as you go')
      : sel.id === 'payg' ? (T.saved >= 0 ? 'Pay as you go costs <span class="lead-n"' + fitN(T.saved) + '>' + savedBtn + '</span> more a year than a managed contract' : 'Pay as you go is cheapest at these figures, by <span class="lead-n"' + fitN(T.saved) + '>' + savedBtn + '</span> a year')
      : 'Full outsourcing ' + (dif <= 0 ? 'saves <span class="lead-n"' + fitN(dif) + '>' + fmtGBP(-dif) + '</span> a year on pay as you go' : 'costs <span class="lead-n"' + fitN(dif) + '>' + fmtGBP(dif) + '</span> more a year than pay as you go, with callouts included') + '<span class="sr-only"> (managed contract against pay as you go: ' + savedBtn + ')</span>';
    put('svKpis', T.veh ? '<h2 class="sv-lead">' + lead + '</h2><p class="statline"><span>' + esc(sel.name) + ' comes to <b>' + fmtGBP(sel.total) + '</b> a year, or ' + fmtGBP(sel.total / 12 / Math.max(1, T.veh)) + ' a vehicle a month: </span><span>' + (pct ? pct + '% ' + (sel.total <= vsP.total ? 'less' : 'more') + ' than ' : 'about the same as ') + (vsP.id === 'managed' ? 'a managed contract' : esc(vsP.name.toLowerCase())) + '. </span>' +
        '<span><b>' + whyBtn('sv-visits', n(T.visits)) + '</b> planned inspections ' + (onPayg ? 'would avoid ' : 'a year avoid ') + '<b>' + whyBtn('sv-avoid', (T.fails - T.after).toFixed(1)) + '</b> roadside failures, at your failure rate.</span></p>' : '<h2 class="sv-lead">Add vehicles to the fleet to see the three ways to pay</h2>');
    $all('[data-vc]', el).forEach(function (c) {
      var k = c.getAttribute('data-vc'), x = R.filter(function (q) { return q.k === k; })[0]; c.classList.toggle('is-off', !SAV.mix[k]);
      var say = x ? 'Inspected ' + (x.iv.label === 'Monthly' ? 'monthly' : x.iv.label.toLowerCase()) + '. About ' + (x.ty.tyres * x.nV).toFixed(1) + ' tyres a year. One failure on the road costs ' + fmtGBP(x.failCost) + ', against ' + fmtGBP(x.tyre) + ' planned.' : 'None in this fleet.', b = $('[data-say]', c); if (b.textContent !== say) b.textContent = say;
    });
    syncRanges();
    if (!T.veh) { ['svMatrix', 'svYear', 'svSpRate', 'svSpPrev', 'svPlans', 'svRows'].forEach(function (id) { var b = $('#' + id); b.innerHTML = ''; b._h = null; }); $('#svCap').textContent = ''; store('cairn-sav', JSON.stringify(SAV)); return; }
    var col = function (p) { return p.id === sel.id ? ' class="is-best"' : ''; };
    var row = function (label, f) { return '<tr><th scope="row">' + label + '</th>' + plans.map(function (p) { return '<td' + col(p) + '>' + f(p) + '</td>'; }).join('') + '</tr>'; };
    var yes = '<span class="sv-y">Included</span>', no = '<span class="sv-n sv-x">Not included</span>';
    if (shown('svMatrix')) put('svMatrix', '<table class="sv-mx"><thead><tr><th scope="col"><span class="sr-only">Compare</span></th>' + plans.map(function (p) { return '<th scope="col"' + col(p) + '>' + p.name + '</th>'; }).join('') + '</tr></thead><tbody>' +
      '<tr class="sv-tot"><th scope="row">Total a year</th>' + plans.map(function (p) { return '<td' + col(p) + '>' + whyBtn('sv-' + p.id, fmtGBP(p.total)) + (p.id === best.id ? '<small>lowest</small>' : '') + '</td>'; }).join('') + '</tr>' +
      row('Each vehicle, each month', function (p) { return fmtGBP(p.total / 12 / T.veh) + (p.fee ? '<small>fee ' + fmtGBP(p.fee / 12 / T.veh) + ', an example</small>' : '<small>varies month to month</small>'); }) +
      row('Failures left on the road', function (p) { return (p.id === 'payg' ? T.fails : T.after).toFixed(1) + '<small>a year</small>'; }) +
      row('Emergency callouts', function (p) { return p.id === 'full' ? yes : no.replace('Not included', 'Charged each time'); }) +
      row('Planned inspections', function (p) { return p.id === 'payg' ? no : yes; }) +
      row('Planned replacements and fitting', function (p) { return p.id === 'payg' ? no.replace('Not included', 'You ask, you pay') : yes; }) +
      row('Monthly report and re-torque checks', function (p) { return p.id === 'payg' ? no : yes; }) +
      row('Booking and admin', function (p) { return p.id === 'payg' ? 'You book each job' : p.id === 'managed' ? 'Visits booked for you' : 'All handled for you'; }) +
      row('Old tyres collected for recycling', function () { return yes; }) + '</tbody></table>');
    if (shown('svPlans')) put('svPlans', plans.map(function (p) { var on = p.id === sel.id; return '<button type="button" class="sv-plan" role="radio" aria-checked="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-plan="' + p.id + '"><i aria-hidden="true"></i><span>' + p.name + (p.id === best.id ? '<em>Lowest</em>' : '') + '</span><b class="sv-sv tnum">' + fmtGBP(p.total) + '</b></button>'; }).join(''));
    if (shown('svYear')) drawYear(B, T, sel, vsP);
    if (shown('svSpRate')) put('svSpRate', spark('rate', sweep('rate', 0, 1, 0.05), SAV.rate, '', 'Saving as the failure rate changes'));
    if (shown('svSpPrev')) put('svSpPrev', spark('prevent', sweep('prevent', 0, 100, 5), SAV.prevent, '%', 'Saving as more failures are caught'));
    if (shown('svRows')) put('svRows', R.map(function (r) { return '<tr data-row="' + r.k + '"><td>' + r.nV + ' ' + SAV_LOWER[r.k] + '<small>' + n(r.use) + (r.k === 'AGRI' || r.k === 'PLANT' ? ' engine hours' : ' miles') + ' a year each</small></td><td>' + r.iv.label + '</td><td class="num">' + (r.ty.tyres * r.nV).toFixed(1) + '</td><td class="num">' + r.fails.toFixed(1) + '</td><td class="num">' + (r.fails - r.after).toFixed(1) + '</td><td class="num">' + fmtGBP(r.failCost) + '<small>vs ' + fmtGBP(r.tyre) + ' planned</small></td></tr>'; }).join(''));
    if (!busy) store('cairn-sav', JSON.stringify(SAV));
  }
  /* THE YEAR. The same yearly totals spread across 52 weeks: a contract is one steady charge; pay as you go rises when tyres are bought
     and spikes in the week something fails. The weeks are an example, seeded from the fleet so they hold still while other figures change.
     Height is that week's bill, and the weeks of each line add up to its yearly total. */
  var YR = null, over = -1, NW = 52;
  function drawYear(B, T, sel, vsP) {
    var seed = 7; Object.keys(SAV.mix).forEach(function (k) { seed = (seed * 31 + SAV.mix[k] * 7 + Math.round(SAV.use[k] / 1000)) % 2147483647 || 11; });
    var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, w = [], q; for (q = 0; q < NW; q++) w.push(0.12 + Math.pow(rnd(), 2.3) * 2.6);
    var ws = w.reduce(function (x, y) { return x + y; }, 0), slots = []; for (q = 0; q < NW; q++) slots.push([rnd(), q]); slots.sort(function (a, b) { return a[0] - b[0]; }); slots = slots.map(function (x) { return x[1]; });
    /* so many failures in so many weeks; the ones a contract still has are among the same weeks */
    var put2 = function (total) { var k = Math.round(total), a = [], z; for (z = 0; z < NW; z++) a.push(0); if (total > 0 && !k) k = 1; for (z = 0; z < k; z++) a[slots[z % NW]]++; return a; };
    var con = sel.id === 'payg' ? vsP : sel, bill = function (id, f) { var bb = B[id], n2 = f.reduce(function (x, y) { return x + y; }, 0) || 1; return w.map(function (wi, z) { return (id === 'payg' ? bb.tyres * wi / ws : (bb.tyres + bb.insp + bb.margin) / NW) + (bb.callouts + bb.down) * f[z] / n2; }); };
    var fp = put2(T.fails), fc = put2(T.after), P = bill('payg', fp), C = bill(con.id, fc), host = $('#svYear'), W = host.clientWidth || 1200, H = host.clientHeight || 420, phone = W < 700, pb = 34, top = Math.max.apply(null, P.concat(C)) * 1.12 || 1;
    var X = function (z) { return W * (z + 0.5) / NW; }, Y = function (v) { return (1 - v / top) * (H - pb); };
    var ridge = function (a) { return 'M0 ' + Y(a[0]).toFixed(1) + a.map(function (v, z) { return 'L' + X(z).toFixed(1) + ' ' + Y(v).toFixed(1); }).join('') + 'L' + W + ' ' + Y(a[NW - 1]).toFixed(1); }, close = 'L' + W + ' ' + H + 'L0 ' + H + 'Z';
    var mk = function (a, f, cls) { return f.map(function (k, z) { return k ? '<rect class="' + cls + '" x="' + (X(z) - 5.5).toFixed(1) + '" y="' + (Y(a[z]) - 19).toFixed(1) + '" width="11" height="11"/>' : ''; }).join(''); };
    var dP = ridge(P), dC = ridge(C), hi = P.indexOf(Math.max.apply(null, P)), onP = sel.id === 'payg'; YR = { p: P, c: C, cn: con.name, fp: fp, fc: fc, X: X, Y: Y, H: H, pb: pb };
    var ms = ''; for (q = 0; q < 12; q++) ms += '<text x="' + (W * (q + 0.5) / 12).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle">' + (phone ? MONTHS[q].charAt(0) : MONTHS[q]) + '</text>';
    put('svYear', '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc('The bill week by week. Pay as you go runs from ' + fmtGBP(Math.min.apply(null, P)) + ' to ' + fmtGBP(P[hi]) + '. ' + con.name + ' runs from ' + fmtGBP(Math.min.apply(null, C)) + ' to ' + fmtGBP(Math.max.apply(null, C)) + '.') + '"><defs><linearGradient id="yrP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8F98AC"/><stop offset=".4" stop-color="#4C556B"/><stop offset="1" stop-color="#1C1A22"/></linearGradient><linearGradient id="yrC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4E5F86"/><stop offset=".6" stop-color="#1E2840"/><stop offset="1" stop-color="#0A0F1A"/></linearGradient></defs>' +
      '<path d="' + dP + close + '" fill="url(#yrP)" opacity=".93"/><path d="' + dP + '" fill="none" stroke="' + (onP ? '#fff' : '#FFC2B0') + '" stroke-width="' + (onP ? 3 : 1.6) + '" stroke-linejoin="round"/>' + mk(P, fp, 'f') +
      '<path d="' + dC + close + '" fill="url(#yrC)" opacity=".96"/><path d="' + dC + '" fill="none" stroke="' + (onP ? '#C0CBE5' : '#fff') + '" stroke-width="' + (onP ? 1.6 : 3) + '" stroke-linejoin="round"/><path d="' + dP + '" fill="none" stroke="' + (onP ? '#fff' : '#FFC2B0') + '" stroke-width="' + (onP ? 3 : 1.6) + '" stroke-linejoin="round"/>' + mk(C, fc, 'g') +
      '<line id="yrL" y1="0" y2="' + (H - pb) + '" x1="-9" x2="-9"/><circle id="yrA" r="5" cx="-9"/><circle id="yrB" r="5" cx="-9"/>' + ms + '</svg>');
    readWeek(over >= 0 ? over : hi);
  }
  function readWeek(m) {
    if (!YR) return; var fp = YR.fp[m], fc = YR.fc[m];
    $('#svCap').innerHTML = '<b>Week of ' + dShort(U.iso(U.day('2027-01-04') + m * 7)) + '</b><span class="sv-k" data-k="p">Pay as you go <b>' + fmtGBP(YR.p[m]) + '</b></span><span class="sv-k" data-k="c">' + esc(YR.cn) + ' <b>' + fmtGBP(YR.c[m]) + '</b></span><span class="sv-kw">' + (fp && fc ? 'A tyre failed on the road that week under both.' : fp ? 'A tyre failed on the road. On the contract it was changed first.' : fc ? 'A tyre failed on the road that week.' : 'Nothing failed on the road that week.') + '</span>';
    var l = $('#yrL', el), a = $('#yrA', el), b = $('#yrB', el); if (!l) return; l.setAttribute('x1', YR.X(m)); l.setAttribute('x2', YR.X(m)); a.setAttribute('cx', YR.X(m)); a.setAttribute('cy', YR.Y(YR.p[m])); b.setAttribute('cx', YR.X(m)); b.setAttribute('cy', YR.Y(YR.c[m]));
  }
  function scenHTML() {
    var L = scenarios();
    return L.length ? L.map(function (s, i) { var c = savingsCalc(s).T; return '<li><button type="button" class="sv-scn" data-load="' + i + '"><b>' + esc(s.name) + '</b><span>' + c.veh + ' vehicles, ' + (c.saved >= 0 ? 'saves ' : 'costs ') + fmtGBP(Math.abs(c.saved)) + '</span></button><button class="iconbtn" data-del="' + i + '" aria-label="Delete ' + esc(s.name) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></li>'; }).join('') : '<li class="sv-none">None saved yet. Save this fleet to compare it with others later.</li>';
  }
  var hrs = function (k) { return k === 'AGRI' || k === 'PLANT'; };
  var same = function (x, y) { return JSON.stringify(x) === JSON.stringify(y); };
  function setRng(r, v) { if (r._v === v && +r.value === v) return; r._v = v; if (+r.value !== v) r.value = v; var mn = +r.min, mx = +r.max; r.style.setProperty('--p', (Math.max(0, Math.min(1, (v - mn) / (mx - mn))) * 100).toFixed(1) + '%'); }
  function syncRanges() { Object.keys(SAV.mix).forEach(function (k) { setRng($('#sr-' + k), SAV.use[k]); }); setRng($('#svr-rate'), SAV.rate); setRng($('#svr-prev'), SAV.prevent); }
  function vcard(k) {
    var L = D.layouts[SAV_TYPE[k]], tyres = L.axles.reduce(function (t, ax) { return t + (ax[1] ? 4 : 2); }, 0), unit = hrs(k) ? 'engine hours' : 'miles';
    return '<div class="sv-vc" data-vc="' + k + '">' + vehStill({ type: SAV_TYPE[k], clientId: 'C001' }) + '<div class="sv-vn"><h3>' + SAV_LABEL[k] + '</h3><p>' + tyres + ' tyres each</p></div>' +
      '<div class="qty" role="group" aria-label="How many ' + SAV_LOWER[k] + '"><button type="button" class="qty-b" data-qty="' + k + '" data-d="-1" aria-label="One fewer">−</button><input class="num-in" id="sv-' + k + '" type="number" inputmode="numeric" min="0" max="500" step="1" value="' + SAV.mix[k] + '" aria-label="How many ' + SAV_LOWER[k] + '"><button type="button" class="qty-b" data-qty="' + k + '" data-d="1" aria-label="One more">+</button></div>' +
      '<div class="sv-vc-use"><label for="sr-' + k + '">' + (hrs(k) ? 'Engine hours' : 'Miles') + ' a year, each</label><input class="num-in" id="su-' + k + '" type="number" inputmode="numeric" min="0" max="' + (hrs(k) ? 5000 : 200000) + '" step="' + (hrs(k) ? 50 : 1000) + '" value="' + SAV.use[k] + '" aria-label="' + SAV_LABEL[k] + ', ' + unit + ' a year each"><input class="rng" id="sr-' + k + '" data-for="su-' + k + '" type="range" min="0" max="' + (hrs(k) ? 5000 : 200000) + '" step="' + (hrs(k) ? 50 : 1000) + '" value="' + SAV.use[k] + '"></div><p class="sv-say" data-say></p></div>';
  }
  el.innerHTML = '<div class="world sv"><section class="sv-scene" id="svScene" aria-labelledby="svH"><div class="w-pic" data-pic="west"></div><div class="w-veil" aria-hidden="true"></div>' +
      '<header class="sv-top"><h1 class="w-h1" id="svH">A steadier road, or a mountain range.</h1><p class="w-sub">An example 2027 for this fleet, week by week. A contract spreads the cost and catches more before they fail. Paying as you go climbs with every tyre and spikes with every failure.</p>' +
        '<div class="sv-from" role="group" aria-label="Start from a fleet"><button type="button" class="ck-s" data-from="" aria-pressed="' + (same(SAV.mix, SAV_DEFAULT.mix) && same(SAV.use, SAV_DEFAULT.use)) + '">Sample fleet of ' + savingsCalc(SAV_DEFAULT).T.veh + '</button>' +
        D.prospects.map(function (p) { var m = fleetMixOf(p.vehicles, SAV_DEFAULT.use); return '<button type="button" class="ck-s" data-from="' + p.id + '" aria-pressed="' + (same(SAV.mix, m.mix) && same(SAV.use, m.use)) + '">' + esc(p.name) + '</button>'; }).join('') + '</div><p class="sv-cap" id="svCap" aria-live="polite"></p></header>' +
      '<aside class="sv-panel w-glass" aria-label="Three ways to pay"><div class="sv-plans" id="svPlans" role="radiogroup" aria-label="Three ways to pay, a year, for this fleet"></div><div id="svKpis" aria-live="polite"></div><button type="button" class="w-go" id="svProp">Make the client proposal</button><button type="button" class="w-btn" id="svSave"><span class="lbl-swap"><span>Save this fleet</span><span>Saved</span></span></button></aside>' +
      '<div class="sv-year"><div id="svYear" class="sv-land"></div></div></section>' +
    '<section class="sv-fleet w-in" aria-labelledby="svFh"><div class="pv-h"><div><h2 class="w-h2" id="svFh">The fleet</h2><p class="w-sub" id="svCfgNote" role="status">Change any figure: everything updates</p></div><label class="sv-name" for="svName">Prepared for<input class="ck-in" id="svName" maxlength="60" value="' + esc(SAV.name) + '"></label></div><div class="sv-vcs">' + Object.keys(SAV.mix).map(vcard).join('') + '</div></section>' +
    '<section class="sv-what w-in" aria-labelledby="svWh"><h2 class="w-h2" id="svWh">What moves the answer</h2><p class="w-sub">Two figures only the fleet manager knows. Drag either one.</p><div class="sv-sens" id="svSens">' +
        '<div class="sv-lever"><div class="sv-lv-h"><label for="svr-rate">Failures on the road<small>for each vehicle a year, without planned checks</small></label><input class="num-in" id="sv-rate" type="number" inputmode="decimal" min="0" max="5" step="0.05" value="' + SAV.rate + '" aria-label="Tyre failures on the road, per vehicle a year"></div><div id="svSpRate"></div><input class="rng" id="svr-rate" data-for="sv-rate" type="range" min="0" max="1" step="0.05" value="' + SAV.rate + '"></div>' +
        '<div class="sv-lever"><div class="sv-lv-h"><label for="svr-prev">Caught by planned inspections<small>per cent of those failures</small></label><input class="num-in" id="sv-prev" type="number" inputmode="numeric" min="0" max="100" step="5" value="' + SAV.prevent + '" aria-label="Caught by planned inspections, per cent"></div><div id="svSpPrev"></div><input class="rng" id="svr-prev" data-for="sv-prev" type="range" min="0" max="100" step="5" value="' + SAV.prevent + '"></div></div></section>' +
    '<section class="sv-cmp w-in" aria-labelledby="svMh"><h2 class="w-h2" id="svMh">What each one covers</h2><div class="sv-scroll" id="svMatrix"></div>' +
      '<details class="sv-det"><summary>Where the figures come from</summary><div><table class="sv-rows"><thead><tr><th>Vehicles</th><th>Inspections</th><th>Tyres a year</th><th>Failures</th><th>Caught</th><th>Cost of one failure</th></tr></thead><tbody id="svRows"></tbody></table><p class="w-note">Intervals follow the tyre plan: cars and vans monthly, HGVs and trailers every 4 to 13 weeks by mileage. Tractors and telehandlers use engine-hour bands for the workshop to confirm. ' +
        'A day off the road is ' + fmtGBP(ASSUME.dayOffRoad.HGV) + ' for an HGV and ' + fmtGBP(ASSUME.dayOffRoad.LCV) + ' for a van; a callout ' + fmtGBP(ASSUME.callout) + '; technician time ' + fmtGBP(ASSUME.labour) + ' an hour; ' + ASSUME.lifeLost + '% of tyre life is lost without checks. The contract fees are examples: cost plus ' + ASSUME.managedMargin + '%, then ' + ASSUME.fullUplift + '% more for full outsourcing. We agree the real price with you.</p><button type="button" class="w-btn sm" id="svAssume">Change these figures</button></div></details>' +
      '<div class="sv-scen"><h3>Saved fleets</h3><ul id="svScen">' + scenHTML() + '</ul></div></section></div>';
  var svIO = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { es.forEach(function (e) { seen[e.target.id] = e.isIntersecting; }); }, { rootMargin: '80px' }) : null;
  if (svIO) ['svMatrix', 'svPlans', 'svYear', 'svSpRate', 'svSpPrev', 'svRows'].forEach(function (id) { var b = $('#' + id); if (b) svIO.observe(b); });
  var svWide = function () { var y = $('#svYear', el), w = y ? y.clientWidth : 0; if (w && w !== monthW) { monthW = w; render(); } };
  addEventListener('resize', svWide); LEAVE = function () { removeEventListener('resize', svWide); if (svIO) svIO.disconnect(); };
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
    var what = id === 'sv-rate' ? 'Tyre failures on the road' : id === 'sv-prev' ? 'Caught by planned inspections' : SAV_LABEL[k] + (id.indexOf('su-') === 0 ? ': ' + f.closest('.sv-vc-use').querySelector('label').textContent.toLowerCase() : ': how many');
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
  /* move along the year to read each week */
  $('.sv-year', el).addEventListener('pointermove', function (e) { var r2 = $('#svYear').getBoundingClientRect(), m = Math.max(0, Math.min(NW - 1, Math.floor((e.clientX - r2.left) / r2.width * NW))); if (m !== over) { over = m; readWeek(m); } });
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
  var plans = [['Pay as you go', T.payg, 'You pay for each tyre and callout when it happens.'], ['Managed contract', T.managed, 'Fixed monthly charge per vehicle: inspections, fitting, labour and planned replacements.'], ['Full outsourcing', T.full, 'We run the whole tyre programme, emergency callouts included. Least admin for you, highest monthly cost.']];
  var best = plans.slice().sort(function (a, b) { return a[1] - b[1]; })[0];
  var dlg = $('#propDlg');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'propDlg'; dlg.className = 'prop-dlg'; dlg.setAttribute('aria-label', 'Client proposal'); document.body.appendChild(dlg); }
  dlg.innerHTML = '<div class="prop-bar"><b>Client proposal</b><span class="subtle">Print it, or choose Save as PDF in the print window.</span><button class="btn small primary" id="propPrint">Print or save as PDF</button><button class="btn small" id="propClose">Close</button></div>' +
    '<article class="prop-doc" id="propDoc">' +
      '<header class="pd-head"><div class="pd-brand"><i class="doc-logo" role="img" aria-label="TyrelogIQ"></i>' + madeBy() + '</div><div class="pd-meta"><span>Tyre care proposal</span><b>' + esc(SAV.name) + '</b><span>' + today + '</span></div></header>' +
      '<section class="pd-sum"><p class="pd-k">Summary</p><h1>' + (T.saved >= 0 ? 'A managed contract would save about ' + fmtGBP(T.saved) + ' a year' : 'Pay as you go is cheapest at these figures') + '</h1>' +
        '<p>For ' + T.veh + ' vehicles, planned inspections catch about ' + (T.fails - T.after).toFixed(1) + ' of ' + T.fails.toFixed(1) + ' expected roadside tyre failures a year, each with its callout and time off the road. The lowest total is <b>' + best[0].toLowerCase() + '</b> at ' + fmtGBP(best[1]) + ' a year.</p></section>' +
      '<section><p class="pd-k">Your fleet</p><table class="pd-t"><thead><tr><th>Vehicles</th><th>Use a year, each</th><th>Inspected</th><th>Tyres a year</th></tr></thead><tbody>' + R.map(function (r) { return '<tr><td>' + r.nV + ' ' + SAV_LOWER[r.k] + '</td><td>' + n(r.use) + (r.k === 'AGRI' || r.k === 'PLANT' ? ' engine hours' : ' miles') + '</td><td>' + r.iv.label + '</td><td>' + (r.ty.tyres * r.nV).toFixed(1) + '</td></tr>'; }).join('') + '</tbody></table></section>' +
      '<section><p class="pd-k">Three ways to pay</p><table class="pd-t"><thead><tr><th>Plan</th><th>What it covers</th><th>A year</th><th>Per vehicle a month</th></tr></thead><tbody>' + plans.map(function (p) { return '<tr' + (p === best ? ' class="pd-best"' : '') + '><td><b>' + p[0] + '</b>' + (p === best ? '<br><span>Lowest total</span>' : '') + '</td><td>' + p[2] + '</td><td>' + fmtGBP(p[1]) + '</td><td>' + fmtGBP(p[1] / 12 / Math.max(1, T.veh)) + '</td></tr>'; }).join('') + '</tbody></table></section>' +
      '<section class="pd-two"><div><p class="pd-k">With a managed contract</p><ul><li>Inspections at the intervals above, aligned with DVSA guidance</li><li>Tread at three points, pressure and tyre age on every tyre</li><li>Re-torque check after every wheel fitting</li><li>A monthly compliance report with a tamper-evident record</li><li>A fleet portal showing every tyre and what is due</li></ul></div>' +
        '<div><p class="pd-k">Figures used</p><ul><li>Failures on the road: ' + SAV.rate + ' per vehicle a year without checks (your figure)</li><li>Caught by inspections: ' + SAV.prevent + '% (your figure)</li><li>A day off the road: ' + fmtGBP(ASSUME.dayOffRoad.HGV) + ' for an HGV</li><li>Callout charge ' + fmtGBP(ASSUME.callout) + ', technician time ' + fmtGBP(ASSUME.labour) + ' an hour</li><li>Plan fees are examples. We confirm the real price with you.</li></ul></div></section>' +
      '<footer class="pd-foot"><span>' + (ASSUME.company ? esc(ASSUME.company) : 'TyrelogIQ') + '</span><span>Estimate from the figures above. Not a quote.</span></footer>' +
    '</article>';
  $('#propPrint').onclick = function () { printDoc(); };
  $('#propClose').onclick = function () { dlg.close(); };
  openDialog(dlg, $('#svProp'));
}

