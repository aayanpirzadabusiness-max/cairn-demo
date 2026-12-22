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
  var onSch = assets.filter(function (a) { return U.day(a.inspectionDue) >= TODAY; }).length, pct = Math.round(onSch / assets.length * 100);
  /* the next HTS visit is the earliest inspection still ahead; overdue ones are shown as overdue, not as a past date */
  var nextVisit = assets.map(function (a) { return a.inspectionDue; }).filter(function (d) { return U.day(d) >= TODAY; }).sort()[0] || D.meta.today;
  /* a visit is made on a working day, on or before the day it is due */
  nextVisit = (function (d) { while (!U.workday(d) && d > TODAY) d--; return U.iso(U.nextWorkday(d)); })(U.day(nextVisit));
  var planned = risk.rows.reduce(function (s, r) { return s + r.tyreCost; }, 0);
  var month = reportMonth(), monthName = MONTHS_FULL[+month.slice(5) - 1] + ' ' + month.slice(0, 4), R = reportRecords(c, month);
  why('pt-risk', 'Cost of doing nothing this month', '<p>Tyres on ' + esc(c.name) + ' vehicles that could reach the replacement point in the next 30 days, or already break a fixed rule, priced as if each one fails on the road: the tyre and fitting, an emergency callout and a day off the road. Uses your figures, which you can change.</p><table>' + risk.rows.map(function (r) { return '<tr><td>' + esc(r.a.ident) + ' · ' + r.hit.length + ' ' + plural(r.hit.length, 'tyre') + '</td><td>' + fmtGBP(r.v) + '</td></tr>'; }).join('') + '<tr><td>Total</td><td>' + fmtGBP(risk.total) + '</td></tr><tr><td>Same tyres changed on a planned visit</td><td>' + fmtGBP(planned) + '</td></tr></table>');
  var byRisk = assets.slice().sort(function (x, y) { return g.byAsset[y.id].score - g.byAsset[x.id].score; });
  var rdHTML = (function () { var rd = readiness(assets), lv = rd.pct >= 90 ? 'green' : rd.pct >= 70 ? 'amber' : 'red'; why('pt-ready', 'DVSA readiness', '<p>Vehicles with no tyre breaking a fixed safety rule and their safety inspection not overdue, against the whole fleet. Aligned with DVSA guidance.</p><table><tr><td>Ready</td><td>' + rd.ok + '</td></tr><tr><td>Fleet</td><td>' + rd.total + '</td></tr></table>'); return '<p class="pt-ready" data-lv="' + lv + '"><span>DVSA readiness</span> ' + sceneSegs(rd.total, rd.ok, { lv: lv }) + ' <span>' + whyBtn('pt-ready', '<b>' + rd.pct + '%</b>') + ', ' + rd.ok + ' of ' + rd.total + ' vehicles ready</span></p>'; })();
  var headHTML = '<header class="pt-head"><div class="sc-strip">' + rdHTML + '<p>Next HTS visit <b>' + dLong(nextVisit) + '</b></p><p>Aligned with DVSA guidance</p></div>' +
      '<div class="pt-id"><h1>' + esc(c.name) + '</h1><p class="stamp">' + esc(c.segmentLabel) + ', ' + esc(c.town) + '. HTS client since ' + dLong(c.joined) + '</p></div>' +
      '<div class="pt-switch"><label for="ptClient" class="label">Viewing as</label><select class="input" id="ptClient">' + D.clients.slice().sort(function (x, y) { return x.name.localeCompare(y.name); }).map(function (x) { return '<option value="' + x.id + '"' + (x.id === c.id ? ' selected' : '') + '>' + esc(x.name) + ' (' + x.assetIds.length + ')</option>'; }).join('') + '</select><button class="sc-btn pt-driver" id="ptDriver">Report a tyre problem</button></div></header>';
  var costHTML = '<div class="v3-glass pt-cost"><p class="sc-lab">Cost of doing nothing, next 30 days</p>' +
      '<p class="pt-big">' + whyBtn('pt-risk', fmtGBP(risk.total)) + '</p>' +
      (risk.tyres ? '<div class="pt-split" aria-hidden="true"><i class="ps-a" style="flex:' + planned + '"></i><i class="ps-b" style="flex:' + (risk.total - planned) + '"></i></div>' : '') +
      '<p class="pt-say">' + (risk.tyres ? risk.tyres + ' ' + plural(risk.tyres, 'tyre') + ' on ' + risk.vehicles + ' ' + plural(risk.vehicles, 'vehicle') + ' could fail on the road. Changed on a planned visit: <b>' + fmtGBP(planned) + '</b>.' : 'Nothing is due in the next 30 days.') + '</p>' +
      (risk.tyres ? '<div class="pt-approve" id="ptApprove"></div>' : '') +
      '<button class="btn-link" id="ptAssume">Change the figures behind this</button></div>';
  var hN = function (k, w) { return '<div data-lv="' + k + '"' + (cnt[k] ? '' : ' class="zero"') + '><b>' + cnt[k] + '</b>' + sceneMark(k, w) + '</div>'; };
  var dockHTML = '<div class="v3-dock"><div class="vd vd-h"><p class="sc-lab">Fleet health, ' + assets.length + ' ' + plural(assets.length, 'vehicle') + '</p><div class="vd-n">' + hN('red', 'act now') + hN('amber', 'to plan') + hN('green', 'all clear') + '</div>' + sceneSplit([[cnt.red, 'red'], [cnt.amber, 'amber'], [cnt.green, 'green']]) + '</div>' +
      '<div class="vd"><p class="sc-lab">Tyres due in 90 days</p><p class="vd-v"><b>' + due90 + '</b><span>most likely, of ' + tyres.length + ' tyres</span></p>' + sceneSegs(tyres.length, due90, { cls: 'thin', cap: 60 }) + '</div>' +
      '<div class="vd vd-a"><p class="sc-lab">Inspections on schedule</p><div class="vd-arc">' + sceneArc(pct, 100, { size: 78, inner: pct + '<small>%</small>' }) + '<span>' + onSch + ' of ' + assets.length + ' vehicles on schedule</span></div></div>' +
      '<button type="button" class="vd vd-r" id="ptReport" aria-label="Open the ' + monthName + ' compliance report"><span class="vd-qr" aria-hidden="true">' + qrSvg('CAIRN-VERIFY|' + c.id + '|' + month + '|' + R.fingerprint.slice(0, 32), 52) + '</span><span class="vd-rt"><span class="sc-lab">Compliance report</span><b>' + monthName + '</b><span>' + R.recs.length + ' records, fingerprint ' + fpShort(R.fingerprint).slice(0, 9) + '</span><span class="rm-ok">No changes since issue</span></span></button></div>';
  el.innerHTML = v3HTML(byRisk, { head: headHTML, cost: costHTML, dock: dockHTML }) +
    '<section class="panel pt-count" aria-labelledby="cdh"><div class="list-head"><h2 id="cdh">Tyre countdown</h2><span class="stamp">Soonest first. Bar shows the likely range; the dot is most likely.</span></div>' +
      (read.length ? countdownRows(read.slice(0, 10)) : '<p class="list-empty">No readings yet. Countdowns start after the first HTS inspection.</p>') +
      '<p class="cd-foot">' + (read.length > 10 ? read.length - 10 + ' more tyres with countdowns are on each vehicle below. ' : '') + (unread ? unread + ' ' + plural(unread, 'tyre') + ' awaiting a first HTS reading: their countdown starts after the first inspection.' : '') + '</p></section>' +

    (function () {
      var cnt = { red: 0, amber: 0, green: 0 }; assets.forEach(function (a) { cnt[levelOf(a.id)]++; });
      return '<section class="pane pt-veh" aria-labelledby="pvh"><div class="pane-h"><h2 id="pvh">Vehicles</h2><div class="seg pv-filter" role="group" aria-label="Show">' +
        [['all', 'All', assets.length], ['red', 'Act now', cnt.red], ['amber', 'Plan', cnt.amber], ['green', 'Clear', cnt.green]].map(function (f, i) { return '<button data-pvf="' + f[0] + '" aria-pressed="' + (i === 0) + '">' + f[1] + ' <b class="tnum">' + f[2] + '</b></button>'; }).join('') + '</div></div>' +
        '<div class="pane-b flush"><table class="dt pv-tbl" role="table"><thead role="rowgroup"><tr role="row"><th role="columnheader">Vehicle</th><th role="columnheader">At last inspection</th><th role="columnheader">Risk</th><th role="columnheader">Worst tyre or forecast</th><th role="columnheader">Next inspection</th><th role="columnheader">Last reading</th></tr></thead><tbody role="rowgroup">' +
        assets.slice().sort(function (x, y) { return g.byAsset[y.id].score - g.byAsset[x.id].score; }).map(function (a) {
          var w = worstOf(a.id), fa = g.byAsset[a.id], f = fa.worst, lv = levelOf(a.id), last = null;
          a.tyreIds.forEach(function (id) { var r = lastReading(D.tyreById[id]); if (r && (!last || r.date > last)) last = r.date; });
          var line = w ? ISSUE[w.key].short : (f && !f.none ? (f.p50 <= 0 ? 'Forecast at 3 mm by now: replace on the next visit' : 'Next tyre due in ' + daysTxt(f.p50) + ', ' + dateIn(f.p50)) : last ? 'No tyre due in the next 4 months' : 'Awaiting first HTS inspection');
          var od = U.day(a.inspectionDue) < TODAY;
          return '<tr class="pv-row" role="row" data-asset="' + a.id + '" data-lv="' + lv + '" tabindex="0"><td role="cell"><span class="pv-v"><span class="pv-thumb">' + vehicleArt(a.type, litFor(a.id), 96) + '</span><span>' + plate(a) + '<small>' + esc(a.typeLabel) + '</small></span></span></td>' +
            '<td role="cell" data-l="At last inspection">' + sPill(lv) + '</td><td role="cell" class="pv-rk" data-l="Risk">' + (fa.score ? sceneSegs(100, fa.score, { cap: 20, lv: lv === 'green' ? '' : lv }) + '<b>' + fa.score + '</b>' : last ? '<small>Low</small>' : '<small>n/a</small>') + '</td>' +
            '<td role="cell" class="pv-fc">' + (w ? statusWord(lv, line) : '<span class="pv-next' + (f && !f.none && f.p50 <= 0 ? ' due' : '') + '">' + esc(line) + '</span>') + '</td>' +
            '<td role="cell" class="tnum" data-l="Next inspection">' + (od ? '<span class="pv-od">Overdue</span><small>since ' + dShort(a.inspectionDue) + '</small>' : dShort(a.inspectionDue) + '<small>' + esc(a.interval.label.toLowerCase()) + '</small>') + '</td>' +
            '<td role="cell" class="tnum" data-l="Last reading">' + (last ? dShort(last) : '<small>None yet</small>') + '</td></tr>';
        }).join('') + '</tbody></table><p class="pv-empty" hidden>No vehicles in this group. Choose All to see the whole fleet.</p></div></section>';
    })();

  $('#ptClient').addEventListener('change', function (e) { location.hash = '#/portal?c=' + e.target.value; });
  portal3d(el, assets, q.v && D.assetById[q.v] && D.assetById[q.v].clientId === c.id ? q.v : byRisk[0].id);
  /* the fleet approves the planned changes: HTS drafts the job in Bookar for the next visit */
  function approvals() { try { return JSON.parse(store('cairn-approve') || '{}') || {}; } catch { return {}; } }
  function drawApprove() {
    var box = $('#ptApprove'); if (!box) return;
    var ok = approvals()[c.id];
    box.innerHTML = ok
      ? '<p class="pt-ok">' + statusWord('green', 'Approved ' + dShort(ok.day) + ' at ' + ok.time) + '</p><p class="pt-oks">HTS changes ' + ok.tyres + ' ' + plural(ok.tyres, 'tyre') + ' on the next planned visit, ' + dLong(nextVisit) + '. Job drafted in Bookar; live sync to be confirmed with Bookar.</p><button class="btn-link" id="ptUnapprove">Undo approval</button>'
      : '<button class="btn primary" id="ptApproveGo">Approve the ' + risk.tyres + ' tyre ' + plural(risk.tyres, 'change', 'changes') + ', about ' + fmtGBP(planned) + '</button>';
    var go = $('#ptApproveGo'); if (go) go.addEventListener('click', function () { var A = approvals(); A[c.id] = { tyres: risk.tyres, day: D.meta.today, time: hm(CLOCK.min) }; store('cairn-approve', JSON.stringify(A)); drawApprove(); var u = $('#ptUnapprove'); if (u) u.focus(); });
    var un = $('#ptUnapprove'); if (un) un.addEventListener('click', function () { var A = approvals(); delete A[c.id]; store('cairn-approve', JSON.stringify(A)); drawApprove(); var g2 = $('#ptApproveGo'); if (g2) g2.focus(); });
  }
  drawApprove();
  /* a driver reports a tyre problem: it lands on HTS's 24/7 callout line, already filled in */
  $('#ptDriver').addEventListener('click', function () {
    var mine = assets.slice().sort(function (x, y) { return (y.registered ? 1 : 0) - (x.registered ? 1 : 0) || x.ident.localeCompare(y.ident); });
    var body = '<form class="drv" id="drvForm" novalidate>' +
      '<label class="label" for="drvVeh">Vehicle</label><select class="input" id="drvVeh">' + mine.map(function (a) { return '<option value="' + a.id + '">' + esc(a.ident) + ', ' + esc(a.typeLabel) + '</option>'; }).join('') + '</select>' +
      '<span class="label" id="drvPbL">What is wrong?</span><div class="drv-pb" role="group" aria-labelledby="drvPbL">' + PROBLEMS.map(function (pb, i) { return '<button type="button" class="chip" data-dpb="' + esc(pb) + '" aria-pressed="' + (i === 0) + '">' + esc(pb) + '</button>'; }).join('') + '</div>' +
      '<span class="label" id="drvSafeL">Is it stopped somewhere safe?</span><div class="seg" role="group" aria-labelledby="drvSafeL"><button type="button" data-dsafe="safe" aria-pressed="true">Yes, off the road</button><button type="button" data-dsafe="unsafe" aria-pressed="false">No, in a live lane</button></div>' +
      '<label class="label" for="drvWhere">Where is it?</label><input class="input" id="drvWhere" value="' + esc(c.town) + '" autocomplete="off">' +
      '<label class="label" for="drvName">Your name</label><input class="input" id="drvName" autocomplete="name" placeholder="Driver or yard manager">' +
      '<p class="drv-note">Get yourself and the vehicle somewhere safe first. Have the tyre size ready if you can: it is on the sidewall.</p>' +
      '<button class="btn primary big" type="submit">Send to the HTS 24/7 line</button><p class="drv-note">Or phone the 24/7 callout line on <a href="tel:+447517278416">07517 278416</a>, day or night.</p></form>';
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
    $('.pv-empty', el).hidden = shown > 0;
  }); });
  if (q.v && D.assetById[q.v]) vehicleSheet(D.assetById[q.v]);
  if (q.report) reportSheet(c, month);
};


