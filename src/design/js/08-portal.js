/* ======================================================================
   VIEW: Client portal
   ====================================================================== */
var PORTAL = { c: 'C001' };
VIEWS.portal = function (el, q) {
  if (q.c && D.clientById[q.c]) PORTAL.c = q.c;
  var c = D.clientById[PORTAL.c], assets = c.assetIds.map(function (id) { return D.assetById[id]; });
  var g = FC.get(), risk = FC.atRisk(assets, 30);
  var tyres = []; assets.forEach(function (a) { a.tyreIds.forEach(function (id) { tyres.push(g.byTyre[id]); }); });
  var read = tyres.filter(function (f) { return !f.none; }).sort(function (x, y) { return x.p50 - y.p50; }), unread = tyres.length - read.length;
  var due90 = read.filter(function (f) { return f.p50 <= 90; }).length;
  var cnt = { red: 0, amber: 0, green: 0 }; assets.forEach(function (a) { cnt[levelOf(a.id)]++; });

  /* the next visit is the earliest inspection still ahead; overdue ones are shown as overdue, not as a past date */
  var nextVisit = assets.map(function (a) { return a.inspectionDue; }).filter(function (d) { return U.day(d) >= TODAY; }).sort()[0] || D.meta.today;
  /* a visit is made on a working day, on or before the day it is due */
  nextVisit = (function (d) { while (!U.workday(d) && d > TODAY) d--; return U.iso(U.nextWorkday(d)); })(U.day(nextVisit));
  /* a visit on today's plan comes before any date in the diary */
  var onPlan = null; OPS.get().vans.forEach(function (v) { v.jobs.forEach(function (j) { if (j.clientId === c.id && j.kind === 'planned' && (!onPlan || j.start < onPlan.start)) onPlan = j; }); });
  var planDay = CLOCK.opsDay === TODAY ? 'today' : 'on ' + dayName(CLOCK.opsDay), visitTxt = !onPlan ? 'Your next visit is on <b>' + dLong(nextVisit) + '</b>.' : CLOCK.opsDay === TODAY && CLOCK.min >= onPlan.end ? 'Your visit was <b>today</b>, ' + hm(onPlan.start) + ' to ' + hm(onPlan.end) + '.' : CLOCK.live && onPlan.status === 'now' ? 'Your visit is on <b>now</b>, until about ' + hm(onPlan.end) + '.' : 'Your next visit is <b>' + planDay + '</b>, from about ' + hm(onPlan.start) + '.';
  var planned = risk.rows.reduce(function (s, r) { return s + r.tyreCost; }, 0);
  var month = reportMonth(), monthName = MONTHS_FULL[+month.slice(5) - 1] + ' ' + month.slice(0, 4);
  why('pt-risk', 'Cost of doing nothing this month', '<p>Tyres on ' + esc(c.name) + ' vehicles that could reach the replacement point in the next 30 days, or already break a fixed rule, priced as if each one fails on the road: the tyre and fitting, an emergency callout and a day off the road. Uses your figures, which you can change.</p><table>' + risk.rows.map(function (r) { return '<tr><td>' + esc(r.a.ident) + ', ' + r.hit.length + ' ' + plural(r.hit.length, 'tyre') + '</td><td>' + fmtGBP(r.v) + '</td></tr>'; }).join('') + '<tr><td>Total</td><td>' + fmtGBP(risk.total) + '</td></tr><tr><td>Same tyres changed on a planned visit</td><td>' + fmtGBP(planned) + '</td></tr></table>');
  var byRisk = assets.slice().sort(function (x, y) { return g.byAsset[y.id].score - g.byAsset[x.id].score; });
  var rd = readiness(assets);
  why('pt-ready', 'Vehicles no tyre is stopping', '<p>Vehicles whose tyres broke no fixed safety rule at the last check, with that check still in date. It covers tyres only: brakes, lights and the rest are for the operator\'s own safety inspection. Aligned with DVSA guidance.</p><table><tr><td>No tyre stopping them</td><td>' + rd.ok + '</td></tr><tr><td>Fleet</td><td>' + rd.total + '</td></tr></table>');
  var headHTML = '<header class="pt-head"><h1 class="w-h1" id="ptH">' + esc(c.name) + '</h1>' +
      '<p class="w-sub">No tyre is stopping ' + whyBtn('pt-ready', '<b>' + rd.ok + ' of ' + rd.total + ' vehicles</b>') + '. ' + visitTxt + '</p>' +
      '<div class="w-row"><label class="w-pick" for="ptClient">Client<select id="ptClient">' + D.clients.slice().sort(function (x, y) { return x.name.localeCompare(y.name); }).map(function (x) { return '<option value="' + x.id + '"' + (x.id === c.id ? ' selected' : '') + '>' + esc(x.name) + ' (' + x.assetIds.length + ')</option>'; }).join('') + '</select></label>' +
      '<button type="button" class="w-btn sm" id="ptReport">' + monthName + ' report</button><button type="button" class="w-btn sm" id="ptDriver">Report a tyre problem</button></div></header>';
  var costHTML = '<div class="pt-cost">' + (risk.tyres
      ? '<p class="pt-ask">' + risk.tyres + ' ' + (risk.tyres === 1 ? 'tyre in this fleet is' : 'tyres in this fleet are') + ' due in the next 30 days. ' + (risk.tyres === 1 ? 'If it failed on the road' : risk.tyres === 2 ? 'If both failed on the road' : 'If all ' + risk.tyres + ' failed on the road') + (risk.vehicles > 1 ? ' and stopped ' + risk.vehicles + ' vehicles' : '') + ', about <b class="pt-big">' + whyBtn('pt-risk', fmtGBP(risk.total)) + '</b>. On a planned visit, <b>' + fmtGBP(planned) + '</b>.</p><div class="pt-approve" id="ptApprove"></div>'
      : '<p class="pt-ask">Nothing in this fleet is due in the next 30 days. Left alone it costs <b class="pt-big">' + whyBtn('pt-risk', fmtGBP(risk.total)) + '</b>.</p>') +
      '<button type="button" class="w-link" id="ptAssume">Change the figures behind this</button></div>';
  /* the year ahead: one mark for one tyre, on the fortnight it is most likely due */
  var COLS = 26, cols = [], far = 0, i; for (i = 0; i <= COLS; i++) cols.push([]);
  read.forEach(function (f) { if (f.p50 <= 0) cols[0].push(f); else if (f.p50 <= 364) cols[1 + Math.floor((f.p50 - 0.01) / 14)].push(f); else far++; });
  var tall = cols.reduce(function (m, x) { return Math.max(m, x.length); }, 1), phone = innerWidth < 768, side = tall > 30 ? 5 : tall > 18 ? 7 : phone ? 8 : 12;
  var mk = function (f) { var lv = tyreState(f.t).lv; return '<i data-yr="' + f.t.id + '"' + (lv === 'red' || lv === 'amber' ? ' data-lv="' + lv + '"' : '') + ' title="' + esc(f.a.ident + ', ' + f.t.posLabel + ': ' + (f.p50 <= 0 ? 'due now' : dateIn(f.p50))) + '"></i>'; };
  var tick = assets.map(function (a) { return U.day(a.inspectionDue) - TODAY; }).filter(function (d, k, L) { return d >= 0 && d <= 364 && L.indexOf(d) === k; });
  var base = new Date(U.iso(TODAY) + 'T12:00:00Z'), months = ''; for (i = 0; i < 13; i++) { var md = new Date(base); md.setUTCDate(1); md.setUTCMonth(base.getUTCMonth() + i); months += i === 0 ? '<span class="now">Now</span>' : '<span>' + MONTHS[md.getUTCMonth()] + '</span>'; }
  var next = read.slice(0, 6);
  var yearHTML = '<section aria-labelledby="cdh"><h2 class="w-h2" id="cdh">What falls due, and when</h2><p class="w-sub">' + (read.length
      ? 'One mark for each of the ' + n(read.length) + ' tyres read so far, on the fortnight it is most likely due. ' + (due90 ? '<b>' + n(due90) + '</b> ' + (due90 === 1 ? 'comes' : 'come') + ' round in the next 90 days.' : 'None comes round in the next 90 days.') + (far ? ' ' + n(far) + ' more ' + (far === 1 ? 'has' : 'have') + ' over a year left.' : '')
      : 'No readings yet. The countdowns start after the first tyre check.') + (unread ? ' ' + n(unread) + ' ' + plural(unread, 'tyre') + ' ' + (unread === 1 ? 'is' : 'are') + ' waiting for a first reading.' : '') + (tick.length ? ' The ticks under the line are tyre checks.' : '') + '</p>' +
      (read.length ? '<div class="yr" style="--m:' + side + 'px;--h:' + Math.min(230, Math.max(72, Math.ceil(tall / Math.max(1, Math.floor((phone ? 11 : 44) / (side + 3)))) * (side + 3) + 26)) + 'px" aria-hidden="true"><div class="yr-c">' + cols.map(function (x) { return '<div class="yr-w">' + x.map(mk).join('') + '</div>'; }).join('') + '</div>' + tick.map(function (d) { return '<b class="yr-in" style="left:' + ((1 + d / 14) / (COLS + 1) * 100).toFixed(2) + '%" title="Tyre check ' + dateIn(d) + '"></b>'; }).join('') + '<div class="yr-x">' + months + '</div></div>' +
      '<ol class="nx">' + next.map(function (f) { countdownWhy(f, 'cd-' + f.t.id); return '<li>' + plate(f.a) + '<span class="nx-p">' + esc(f.t.posLabel) + '<small>' + esc(f.a.typeLabel) + ', based on ' + (f.n + 1) + ' ' + plural(f.n + 1, 'reading') + '</small></span><span class="nx-v">' + whyBtn('cd-' + f.t.id, f.p50 <= 0 ? 'Now' : daysTxt(f.p50)) + '<small>' + (f.p50 <= 0 ? 'replace on next visit' : dateIn(f.p50)) + '</small></span></li>'; }).join('') + '</ol>' : '') + '</section>';
  var vehHTML = '<section class="pt-list" aria-labelledby="pvh"><div class="pv-h"><h2 class="w-h2" id="pvh">Every vehicle</h2><div class="pv-filter" role="group" aria-label="Show">' +
      [['all', 'All', assets.length], ['red', 'Act now', cnt.red], ['amber', 'Plan', cnt.amber], ['green', 'Clear', cnt.green]].map(function (f, k) { return '<button type="button" data-pvf="' + f[0] + '" aria-pressed="' + (k === 0) + '">' + f[1] + '<b class="tnum">' + f[2] + '</b></button>'; }).join('') + '</div></div>' + (function () { var act = [], park = []; byRisk.forEach(function (a) { var f = g.byAsset[a.id].worst; (worstOf(a.id) || U.day(a.inspectionDue) < TODAY || (f && !f.none && f.p50 <= 45) ? act : park).push(a); }); if (!act.length) { act = park; park = []; } return [act, park]; })().map(function (list, part) { return !list.length ? '' : (part ? '<h3 class="pv-t">Nothing needed yet</h3>' : '') + '<div class="pv-l' + (part ? ' park' : '') + '">' + list.map(function (a) {
        var w = worstOf(a.id), f = g.byAsset[a.id].worst, lv = levelOf(a.id), last = null, od = U.day(a.inspectionDue) < TODAY;
        a.tyreIds.forEach(function (id) { var r = lastReading(D.tyreById[id]); if (r && (!last || r.date > last)) last = r.date; });
        var line = w ? ISSUE[w.key].short : (f && !f.none ? (f.p50 <= 0 ? 'Forecast at 3 mm by now: replace on the next visit' : 'Next tyre due in ' + daysTxt(f.p50) + ', ' + dateIn(f.p50)) : last ? 'No tyre due in the next 4 months' : 'Awaiting first tyre check');
        return '<div class="pv-row" data-asset="' + a.id + '" data-lv="' + lv + '" tabindex="0" role="button" aria-label="' + esc(a.ident + ', ' + a.typeLabel + '. ' + line) + '">' + vehStill(a) + '<div>' + plate(a) + '<small>' + esc(a.typeLabel) + '</small></div><div class="pv-say">' + (w ? statusWord(lv, line) : esc(line)) + '</div>' +
          '<div class="pv-d' + (od ? ' od' : '') + '">' + (od ? 'Tyre check overdue<small>since ' + dShort(a.inspectionDue) + '</small>' : 'Tyre check ' + dShort(a.inspectionDue) + '<small>' + (last ? 'last read ' + dShort(last) : 'not read yet') + '</small>') + (a.safety ? '<small class="pv-own">safety inspection ' + dShort(a.safety.due) + '</small>' : '') + '</div></div>';
      }).join('') + '</div>'; }).join('') + '<p class="pv-empty w-sub" hidden>No vehicles in this group. Choose All to see the whole fleet.</p></section>';
  el.innerHTML = '<div class="world pt">' + v3HTML(byRisk, { head: headHTML, cost: costHTML }) + '<div class="pt-more w-in">' + yearHTML + vehHTML + '</div></div>';

  $('#ptClient').addEventListener('change', function (e) { location.hash = '#/portal?c=' + e.target.value; });
  var yard = portal3d(el, assets, q.v && D.assetById[q.v] && D.assetById[q.v].clientId === c.id ? q.v : byRisk[0].id);
  /* the fleet approves the planned changes: the workshop drafts the job for the next visit */
  function approvals() { try { return JSON.parse(store('cairn-approve') || '{}') || {}; } catch { return {}; } }
  function drawApprove() {
    var box = $('#ptApprove'); if (!box) return;
    var ok = approvals()[c.id], ins = risk.rows.map(function (r) { return '<b>' + esc(r.a.ident) + '</b>'; }); ins = ins.length > 1 ? ins.slice(0, -1).join(', ') + ' and ' + ins[ins.length - 1] : ins[0] || '';
    box.innerHTML = ok
      ? '<p class="pt-ok">' + statusWord('green', 'Approved ' + dShort(ok.day) + ' at ' + ok.time) + '</p><p class="pt-day">' + ({ Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' })[DAYS[U.dow(U.day(nextVisit))]] + ' ' + (+nextVisit.slice(8)) + ' ' + MONTHS_FULL[+nextVisit.slice(5, 7) - 1] + '</p><p class="pt-oks">' + ok.tyres + ' ' + plural(ok.tyres, 'tyre') + ' changed on one visit. Have ' + ins + ' parked up for us.</p><p class="w-note">Job drafted for your job system. The live link is set up with you.</p><button type="button" class="w-link" id="ptUnapprove">Undo approval</button>'
      : '<button type="button" class="w-go" id="ptApproveGo">Approve ' + (risk.tyres === 1 ? 'the change' : risk.tyres + ' changes') + ', ' + fmtGBP(planned) + '</button>';
    var go = $('#ptApproveGo'); if (go) go.addEventListener('click', function () { var A = approvals(); A[c.id] = { tyres: risk.tyres, day: D.meta.today, time: hm(CLOCK.min) }; store('cairn-approve', JSON.stringify(A)); drawApprove(); var u = $('#ptUnapprove'); if (u) u.focus(); });
    var un = $('#ptUnapprove'); if (un) un.addEventListener('click', function () { var A = approvals(); delete A[c.id]; store('cairn-approve', JSON.stringify(A)); drawApprove(); var g2 = $('#ptApproveGo'); if (g2) g2.focus(); });
  }
  drawApprove();
  /* a driver reports a tyre problem: it lands on the workshop's callout line, already filled in */
  $('#ptDriver').addEventListener('click', function () {
    var mine = assets.slice().sort(function (x, y) { return (y.registered ? 1 : 0) - (x.registered ? 1 : 0) || x.ident.localeCompare(y.ident); });
    var body = '<form class="drv" id="drvForm" novalidate>' +
      '<label class="label" for="drvVeh">Vehicle</label><select class="input" id="drvVeh">' + mine.map(function (a) { return '<option value="' + a.id + '">' + esc(a.ident) + ', ' + esc(a.typeLabel) + '</option>'; }).join('') + '</select>' +
      '<span class="label" id="drvPbL">What is wrong?</span><div class="drv-pb" role="group" aria-labelledby="drvPbL">' + PROBLEMS.map(function (pb, i) { return '<button type="button" class="chip" data-dpb="' + esc(pb) + '" aria-pressed="' + (i === 0) + '">' + esc(pb) + '</button>'; }).join('') + '</div>' +
      '<span class="label" id="drvSafeL">Is it stopped somewhere safe?</span><div class="seg" role="group" aria-labelledby="drvSafeL"><button type="button" data-dsafe="safe" aria-pressed="true">Yes, off the road</button><button type="button" data-dsafe="unsafe" aria-pressed="false">No, in a live lane</button></div>' +
      '<label class="label" for="drvWhere">Where is it?</label><input class="input" id="drvWhere" value="' + esc(c.town) + '" autocomplete="off">' +
      '<label class="label" for="drvName">Your name</label><input class="input" id="drvName" autocomplete="name" placeholder="Driver or yard manager">' +
      '<p class="drv-note">Get yourself and the vehicle somewhere safe first. Have the tyre size ready if you can: it is on the sidewall.</p>' +
      '<button class="btn primary big" type="submit">Send to the 24/7 line</button><p class="drv-note">Or phone the 24/7 callout line on <a href="tel:+447700900118">07700 900118</a>, day or night.</p></form>';
    var dlg = sheet('Report a tyre problem', esc(c.name), body, 'is-sheet');
    var pb = PROBLEMS[0], safe = 'safe';
    $all('[data-dpb]', dlg).forEach(function (b) { b.addEventListener('click', function () { pb = b.getAttribute('data-dpb'); $all('[data-dpb]', dlg).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); }); });
    $all('[data-dsafe]', dlg).forEach(function (b) { b.addEventListener('click', function () { safe = b.getAttribute('data-dsafe'); $all('[data-dsafe]', dlg).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); }); });
    $('#drvForm', dlg).addEventListener('submit', function (ev) {
      ev.preventDefault();
      var aid = $('#drvVeh', dlg).value;
      TRI.asset = aid; TRI.tyre = null; TRI.problem = pb; TRI.where = safe; TRI.set = false;
      TRI.reported = { asset: aid, by: $('#drvName', dlg).value.trim() || 'The driver', at: hm(CLOCK.min), where: $('#drvWhere', dlg).value.trim() || c.town, client: c.name };
      try { dlg.close(); } catch {}
      location.hash = '#/triage';
    });
  });
  /* press a mark: that tyre, on its vehicle, in the yard */
  el.addEventListener('click', function (e) { var m = e.target.closest('[data-yr]'); if (!m) return; var t = D.tyreById[m.getAttribute('data-yr')]; yard.tyre(t.assetId, t.id); scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' }); });
  $('#ptAssume').addEventListener('click', function () { assumptionsSheet(function () { route(); }); });
  $('#ptReport').addEventListener('click', function () { reportSheet(c, month); });
  $all('.pv-row', el).forEach(function (b) {
    b.addEventListener('click', function () { vehicleSheet(D.assetById[b.getAttribute('data-asset')]); });
    b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); vehicleSheet(D.assetById[b.getAttribute('data-asset')]); } });
  });
  $all('[data-pvf]', el).forEach(function (b) { b.addEventListener('click', function () {
    var f = b.getAttribute('data-pvf'), shown = 0;
    $all('[data-pvf]', el).forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
    $all('.pv-row', el).forEach(function (r) { var on = f === 'all' || r.getAttribute('data-lv') === f; r.hidden = !on; if (on) shown++; });
    $('.pv-empty', el).hidden = shown > 0; $all('.pv-t', el).forEach(function (h) { h.hidden = !$('.pv-row:not([hidden])', h.nextElementSibling); });
  }); });
  if (q.v && D.assetById[q.v]) vehicleSheet(D.assetById[q.v]);
  if (q.report) reportSheet(c, month);
};


