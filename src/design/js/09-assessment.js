/* ======================================================================
   VIEW: Free fleet tyre check
   Registrations in; public MOT test history read (sample responses in the demo);
   tyre risk preview, a portal preview and a branded audit out.
   ====================================================================== */
var CHECK = { pid: 'PR1', ran: false, name: '', regs: '', now: '', callouts: '' };
/* HTS's fleet tyre plan starts from four baseline figures: tyre spend per vehicle, replacement frequency by axle,
   current inspection intervals, and emergency callouts over the past year. The first two are estimated from the
   test-history mileage and typical wear; the last two come from the fleet manager. */
var AXLE_GROUP = { steer: 'Steer', drive: 'Drive', lift: 'Lift and rear steer', rearsteer: 'Lift and rear steer', trailer: 'Trailer', front: 'Van front', rear: 'Van rear', cfront: 'Car front', crear: 'Car rear', agfront: 'Tractor front', agrear: 'Tractor rear', tele: 'Telehandler' };
var CLS_OF_TYPE = { unit: 'HGV', rigid: 'HGV', tanker: 'HGV', tipper: 'HGV', trailer: 'TRL', van: 'LCV', pickup: 'LCV', car: 'LCV', tractor: 'AGRI', tele: 'PLANT' };
function baseline(list) {
  var spend = 0, groups = {}, plan = {};
  list.forEach(function (x) {
    var v = x.v, L = D.layouts[v.type], per = L.basis === 'hours' ? 100 : 1000;
    spend += tyreYear(v.type, v.annualUse).spend;
    L.axles.forEach(function (ax) {
      var co = D.cohorts[ax[0]], rate = (co.rate[0] + co.rate[1]) / 2, months = (co.newMm - co.policyMm) / rate / (v.annualUse / per) * 12;
      var g = AXLE_GROUP[ax[0]]; (groups[g] = groups[g] || []).push(months);
    });
    var iv = intervalFor(CLS_OF_TYPE[v.type], v.annualUse).label; plan[iv] = (plan[iv] || 0) + 1;
  });
  var freq = Object.keys(groups).map(function (g) { var a = groups[g]; return { g: g, months: a.reduce(function (s, m) { return s + m; }, 0) / a.length }; }).sort(function (x, y) { return x.months - y.months; });
  var order = ['Monthly', 'Every 4 weeks', 'Every 6 weeks', 'Every 8 weeks', 'Every 10 weeks', 'Every 13 weeks'];
  var planList = Object.keys(plan).sort(function (x, y) { return order.indexOf(x) - order.indexOf(y); }).map(function (k) { return { label: k, n: plan[k] }; });
  var dvsaFails = list.reduce(function (s, x) { return s + x.i.adv.filter(function (a) { return a.fail && TODAY - U.day(a.date) <= 365; }).length; }, 0);
  return { spendPer: list.length ? spend / list.length : 0, spend: spend, freq: freq, plan: planList, dvsaFails: dvsaFails };
}
function prospectVehicle(reg) {
  var key = reg.replace(/\s+/g, '').toUpperCase(), hit = null;
  D.prospects.forEach(function (p) { p.vehicles.forEach(function (v) { if (v.reg.replace(/\s+/g, '') === key) hit = v; }); });
  return hit;
}
function testInsight(v) {
  var tests = v.dvsa ? v.dvsa.tests : [], adv = [], miles = [];
  tests.forEach(function (t, i) {
    t.advisories.concat(t.failures.map(function (f) { return { tyre: f.tyre, text: f.text, fail: true }; })).forEach(function (a) { if (a.tyre) adv.push({ date: t.date, text: a.text, fail: !!a.fail }); });
    if (i) { var p = tests[i - 1], days = U.day(t.date) - U.day(p.date); if (days > 200) miles.push({ y: t.date.slice(0, 4), mi: (t.odometer - p.odometer) / days * 365 }); }
  });
  var recent = adv.filter(function (a) { return TODAY - U.day(a.date) <= 730; });
  var edge = adv.some(function (a) { return /edge/.test(a.text); }), limit = adv.some(function (a) { return /legal limit/.test(a.text); }), dmg = adv.some(function (a) { return /damage|perishing/.test(a.text); });
  var due = v.dvsa ? U.day(v.dvsa.nextDue) - TODAY : null;
  var pts = recent.length * 2 + adv.length + (edge ? 2 : 0) + (limit ? 3 : 0) + (dmg ? 2 : 0) + (due !== null && due <= 90 ? 2 : 0) + (v.annualUse > 80000 ? 2 : v.annualUse > 50000 ? 1 : 0);
  var watch = pts >= 7 ? 'red' : pts >= 3 ? 'amber' : 'green';
  var notes = [];
  if (limit) notes.push('A tyre ran close to the legal limit before a past test');
  if (edge) notes.push('Edge wear seen at test: worth an alignment check');
  if (dmg) notes.push('Tyre damage or perishing recorded at test');
  if (due !== null && due <= 90) notes.push('Annual test in ' + daysTxt(due) + ': tyres checked before then');
  if (v.annualUse > 80000) notes.push('High mileage: ' + n(v.annualUse) + ' miles a year wears tyres fast');
  if (!notes.length) notes.push('Nothing tyre-related in recent tests');
  var axleHit = null; adv.slice().reverse().some(function (a) { var m = a.text.match(/Axle (\d)/); if (m) { axleHit = +m[1]; return true; } return false; });
  return { tests: tests, adv: adv, recent: recent, miles: miles, due: due, watch: watch, notes: notes, axle: axleHit, edge: edge };
}
function checkFindings(list) {
  var withAdv = list.filter(function (x) { return x.i.adv.length; }).length;
  var due90 = list.filter(function (x) { return x.i.due !== null && x.i.due <= 90; }).length;
  var edge = list.filter(function (x) { return x.i.edge; }).length;
  var edgeLcv = list.filter(function (x) { return x.i.edge && CLS_OF_TYPE[x.v.type] === 'LCV'; }).length;
  var advTotal = list.reduce(function (s, x) { return s + x.i.adv.length; }, 0);
  var avg = list.reduce(function (s, x) { return s + x.v.annualUse; }, 0) / Math.max(1, list.length);
  var hi = list.filter(function (x) { return x.i.watch === 'red'; }).length;
  return { withAdv: withAdv, due90: due90, edge: edge, edgeLcv: edgeLcv, advTotal: advTotal, avg: avg, hi: hi };
}
VIEWS.check = function (el) {
  var P = D.prospects.filter(function (p) { return p.id === CHECK.pid; })[0] || D.prospects[0];
  if (!CHECK.regs) { CHECK.name = P.name; CHECK.regs = P.vehicles.map(function (v) { return v.reg; }).join('\n'); }
  el.innerHTML =
    '<div class="ws ck">' +
    /* the scene: the prospect's own vehicles stand on the ground, the form and the result float at the edges */
    '<section class="ck-scene scene" id="ckScene" aria-label="Fleet Assessment">' +
      '<div class="sc-ground" aria-hidden="true"></div><div class="sc-vignette" aria-hidden="true"></div>' +
      '<div class="ck-yard' + (CHECK.ran ? '' : ' sc-open') + '" id="ckYard" aria-hidden="true"></div>' +
      '<svg class="tether" id="ckLead" aria-hidden="true"></svg><div class="ck-tags" id="ckTags" aria-hidden="true"></div>' +
      '<header class="ws-head ck-top"><div class="sc-strip"><p><b>Public MOT test history</b></p><p>Sample responses here. Live checks use the free DVSA MOT History API.</p></div>' +
        '<div><h1>Fleet Assessment</h1><p class="ws-ctx"><span>Tyre risk from a fleet\'s public MOT test history, before the first visit</span></p></div></header>' +
      '<section class="gx ck-input" aria-label="The prospect"><div class="ck-form"><label class="sc-lab" for="ckName">Fleet name</label><input class="input" id="ckName" value="' + esc(CHECK.name) + '" autocomplete="off">' +
        '<label class="sc-lab" for="ckRegs">Registrations, one per line</label><textarea class="input" id="ckRegs" rows="4" spellcheck="false">' + esc(CHECK.regs) + '</textarea>' +
        '<div class="ck-samples"><span class="sc-lab">Sample prospects</span>' + D.prospects.map(function (p) { return '<button class="chip" data-p="' + p.id + '" aria-pressed="' + (p.id === CHECK.pid) + '">' + esc(p.name) + ' <b>' + p.vehicles.length + '</b></button>'; }).join('') + '</div>' +
        '<button class="btn primary big" id="ckRun">Run the check</button>' +
      '</div></section>' +
      '<section id="ckOut" class="ck-out" aria-live="polite"></section>' +
    '</section>' +
    '<div class="ck-what"><p class="ck-what-h">For every registration</p><ol class="ck-steps"><li><b>Test history</b><span>Every annual test, pass or fail, with the odometer reading</span></li><li><b>Tyre advisories and failures</b><span>Edge wear, damage, tyres near the limit</span></li><li><b>Mileage a year</b><span>From odometer readings between tests</span></li><li><b>Next test due</b><span>So tyres are checked before it</span></li></ol></div>' +
    '<div id="ckMore" class="ck-below"></div></div>';
  $all('.chip[data-p]', el).forEach(function (b) { b.addEventListener('click', function () { CHECK.pid = b.getAttribute('data-p'); CHECK.regs = ''; CHECK.ran = false; route(); }); });
  $('#ckRun').addEventListener('click', run);
  function regList() { return $('#ckRegs').value.split(/[\n,;]+/).map(function (s) { return s.trim().toUpperCase(); }).filter(Boolean).slice(0, 40); }
  var regKey = function (r) { return r.replace(/\s+/g, '').toUpperCase(); }, lastList = null, alive = true;
  /* one outline per registration the records know, in the order typed: the first ones stand at the front.
     Outlines wait dim, light up as each record is read, then take the colour of their tyre watch. */
  function drawYard(regs) {
    var vs = []; regs.forEach(function (r) { var v = prospectVehicle(r); if (v && vs.indexOf(v) < 0) vs.push(v); });
    var shown = vs.slice(0, 27), n = shown.length, sizes = n <= 4 ? [n] : n <= 10 ? [Math.max(2, Math.floor(n * 0.45))] : [Math.round(n * 0.27), Math.round(n * 0.33)];
    sizes.push(n - sizes.reduce(function (t, x) { return t + x; }, 0));
    var at = 0, rows = sizes.filter(Boolean).map(function (k) { var part = shown.slice(at, at + k); at += k; return '<div class="cy-row">' + part.map(function (v) { return '<span class="cy-v" data-reg="' + esc(regKey(v.reg)) + '" data-s="wait">' + vehicleArt(v.type, null, 200) + '<i></i></span>'; }).join('') + '</div>'; });
    var yd = $('#ckYard'); yd.style.setProperty('--w', (n <= 5 ? 236 : n <= 10 ? 190 : 150) + 'px');
    yd.innerHTML = rows.reverse().join('');
    $('#ckTags').innerHTML = ''; $('#ckLead').innerHTML = ''; lastList = null; $('#ckScene').classList.remove('is-folded');
  }
  /* up to three vehicles are named on the rail under the yard, each tied to its own outline by a guide line.
     They are picked worst first and far enough apart that the lines run straight up and cannot cross. */
  function yardTags() {
    var sc = $('#ckScene'), box = $('#ckTags'), lead = $('#ckLead'); if (!alive || !sc || !lastList) return;
    if (innerWidth < 900) { box.innerHTML = ''; lead.innerHTML = ''; return; }
    var R = sc.getBoundingClientRect(), o = { red: 0, amber: 1, green: 2 }, W = { red: 'High tyre watch', amber: 'Medium tyre watch', green: 'Low tyre watch' }, picks = [];
    lastList.slice().sort(function (x, y) { return o[x.i.watch] - o[y.i.watch] || (x.i.due === null ? 1e9 : x.i.due) - (y.i.due === null ? 1e9 : y.i.due); }).forEach(function (x) {
      if (picks.length >= 3) return;
      var y = $('#ckYard [data-reg="' + regKey(x.v.reg) + '"]'); if (!y) return;
      var r = y.getBoundingClientRect(), cx = r.left - R.left + r.width / 2;
      if (cx < 60 || cx > R.width - 60 || picks.some(function (q) { return Math.abs(q.cx - cx) < 250; })) return;
      picks.push({ x: x, cx: cx, by: r.bottom - R.top });
    });
    picks.sort(function (x, y) { return x.cx - y.cx; });
    box.innerHTML = picks.map(function (q) {
      return '<div class="ck-tag gx cut-sm" style="left:' + Math.round(Math.max(20, Math.min(R.width - 256, q.cx - 118))) + 'px">' + plate(q.x.v) + sceneMark(q.x.i.watch, W[q.x.i.watch]) + '<span class="sc-note">' + esc(q.x.i.notes[0]) + '</span></div>';
    }).join('');
    sceneTether(lead, R.width, R.height, $all('.ck-tag', box).map(function (t, i) {
      var tr = t.getBoundingClientRect(), q = picks[i], l = tr.left - R.left;
      return { a: [Math.max(l + 14, Math.min(l + tr.width - 26, q.cx)), tr.top - R.top], b: [q.cx, q.by - 3], lv: q.x.i.watch, v: true, run: 6 };
    }));
  }
  var onWin = function () { yardTags(); }, prevLeave = LEAVE;
  addEventListener('resize', onWin);
  LEAVE = function () { alive = false; removeEventListener('resize', onWin); if (prevLeave) prevLeave(); };
  $('#ckYard').addEventListener('animationend', function (e) { if (e.target === this) { this.classList.remove('sc-open'); yardTags(); } });
  function ready() {
    var regs = regList();
    drawYard(regs); $('#ckMore').innerHTML = '';
    $('#ckOut').innerHTML = '<div class="ck-run gx"><div class="ck-run-h"><p class="sc-lab">Run the check to read each test history</p><h2><b class="sc-fig md">' + regs.length + '</b> ' + plural(regs.length, 'registration') + ' ready</h2></div><ol class="ck-prog" tabindex="0" aria-label="Registrations">' + regs.map(function (r) { return '<li><span class="reg">' + esc(r) + '</span><span class="ck-st">Ready</span></li>'; }).join('') + '</ol></div>';
  }
  $('#ckRegs').addEventListener('input', function () { if (!CHECK.ran) ready(); });
  if (CHECK.ran) run(true); else ready();

  function isUKReg(r) { var x = r.replace(/\s+/g, ''); return /^[A-Z]{2}[0-9]{2}[A-Z]{3}$/.test(x) || /^[A-Z][0-9]{1,3}[A-Z]{3}$/.test(x) || /^[A-Z]{3}[0-9]{1,3}[A-Z]$/.test(x) || /^[0-9]{1,4}[A-Z]{1,3}$/.test(x) || /^[A-Z]{1,3}[0-9]{1,4}$/.test(x); }
  function run(instant) {
    CHECK.name = $('#ckName').value.trim() || 'Prospect'; CHECK.regs = $('#ckRegs').value;
    var regs = CHECK.regs.split(/[\n,;]+/).map(function (s) { return s.trim().toUpperCase(); }).filter(Boolean).slice(0, 40);
    var out = $('#ckOut'), t0 = performance.now();
    if (!regs.length) { drawYard([]); $('#ckMore').innerHTML = ''; out.innerHTML = '<div class="gx gx-pad list-empty" role="status">Add at least one registration, one per line, or pick a sample prospect.</div>'; $('#ckRegs').focus(); return; }
    drawYard(regs); $('#ckMore').innerHTML = '';
    out.innerHTML = '<div class="ck-run gx is-live"><div class="ck-run-h"><p class="sc-lab">Reading test history</p><h2><b class="sc-fig md tnum" id="ckClock">0.0 s</b></h2></div><ol class="ck-prog" tabindex="0" aria-label="Registrations">' + regs.map(function (r, i) { return '<li id="ckp' + i + '"><span class="reg">' + esc(r) + '</span><span class="ck-st">Waiting</span></li>'; }).join('') + '</ol></div>';
    var found = [], i = 0, step = instant === true || REDUCED ? 0 : 170;
    var clock = setInterval(function () { var c = $('#ckClock'); if (c) c.textContent = ((performance.now() - t0) / 1000).toFixed(1) + ' s'; }, 100);
    (function next() {
      if (i >= regs.length) { clearInterval(clock); var secs = (performance.now() - t0) / 1000; CHECK.ran = true; results(found, regs, secs); return; }
      var li = $('#ckp' + i), v = prospectVehicle(regs[i]);
      if (li) { li.setAttribute('data-s', v ? 'ok' : 'none'); $('.ck-st', li).textContent = v ? v.make + ', ' + v.year + ' · ' + (v.dvsa ? v.dvsa.tests.length + ' tests' : 'no annual test') : isUKReg(regs[i]) ? 'No record in the sample data' : 'Not a UK registration'; }
      if (v) { found.push({ v: v, i: testInsight(v) }); var yv = $('#ckYard [data-reg="' + regKey(v.reg) + '"]'); if (yv) yv.setAttribute('data-s', 'ok'); }
      i++; if (step) setTimeout(next, step); else next();
    })();
  }

  /* risk at a glance: one bar by tyre watch, a filter with counts, and open or close every row */
  function ckBar(list) {
    var c = { red: 0, amber: 0, green: 0 }; list.forEach(function (x) { c[x.i.watch]++; });
    var W = { red: 'High', amber: 'Medium', green: 'Low' };
    return '<div class="ck-bar"><div class="ck-risk" role="img" aria-label="Tyre watch: ' + c.red + ' high, ' + c.amber + ' medium, ' + c.green + ' low">' + ['red', 'amber', 'green'].map(function (k) { return c[k] ? '<i class="' + k + '" style="flex:' + c[k] + '"></i>' : ''; }).join('') + '</div>' +
      '<div class="seg" role="group" aria-label="Show vehicles by tyre watch"><button type="button" data-ckf="all" aria-pressed="true">All <span class="tnum">' + list.length + '</span></button>' + ['red', 'amber', 'green'].map(function (k) { return '<button type="button" data-ckf="' + k + '" aria-pressed="false"' + (c[k] ? '' : ' disabled') + '>' + W[k] + ' <span class="tnum">' + c[k] + '</span></button>'; }).join('') + '</div>' +
      '<button type="button" class="btn small" id="ckOpenAll" aria-pressed="false">Open all</button></div>';
  }
  function results(list, regs, secs) {
    var out = $('#ckOut');
    var short = function (r) { return esc(r.length > 14 ? r.slice(0, 13) + '…' : r); };
    var badFmt = regs.filter(function (r) { return !isUKReg(r); }), noRec = regs.filter(function (r) { return isUKReg(r) && !prospectVehicle(r); });
    var skipped = (badFmt.length ? '<p class="ck-skip">Not a UK registration: ' + badFmt.map(short).join(', ') + '.</p>' : '') + (noRec.length ? '<p class="ck-skip">No record in the sample data: ' + noRec.map(short).join(', ') + '.</p>' : '');
    if (!list.length) { out.innerHTML = '<div class="gx gx-pad list-empty">None of these could be checked. Pick a sample prospect above to see the check.' + skipped + '</div>'; return; }
    var F = checkFindings(list), name = esc(CHECK.name);
    var head = F.withAdv + ' of ' + list.length + ' vehicles have had tyre advisories at test' + (F.due90 ? '. ' + F.due90 + ' ' + plural(F.due90, 'test is', 'tests are') + ' due in the next 90 days.' : '.');
    var c = { red: 0, amber: 0, green: 0 }; list.forEach(function (x) { c[x.i.watch]++; });
    var more = $('#ckMore');
    out.innerHTML =
      '<section class="ck-res gx">' +
        '<div class="ck-find"><div class="ck-find-b"><p class="ck-time">Checked ' + list.length + ' of ' + regs.length + ' registrations' + (secs >= 0.1 ? ' in ' + secs.toFixed(1) + ' seconds' : '') + '</p>' + skipped +
          '<p class="sc-lab">High tyre watch</p><p class="sc-fig ck-hi"><span id="ckHi">' + F.hi + '</span><small>of ' + list.length + ' ' + plural(list.length, 'vehicle') + ' to see first</small></p>' +
          sceneSplit([[c.red, 'red'], [c.amber, 'amber'], [c.green, 'green']], { cls: 'tall' }) +
          '<p class="ck-key">' + sceneMark('red', c.red + ' high') + sceneMark('amber', c.amber + ' medium') + sceneMark('green', c.green + ' low') + '</p>' +
          '<h2 class="ck-h">' + head + '</h2>' +
          '<div class="ck-cta"><button class="btn primary" id="ckPortal">Show ' + name + '\'s portal</button><button class="sc-btn" id="ckAudit">Open the audit report</button></div></div></div>' +
      '</section>';
    /* the yard takes its colours: each outline by its own tyre watch, the axle named at test lit */
    list.forEach(function (x) { var yv = $('#ckYard [data-reg="' + regKey(x.v.reg) + '"]'); if (yv) { yv.setAttribute('data-s', 'ok'); yv.setAttribute('data-w', x.i.watch); yv.innerHTML = vehicleArt(x.v.type, x.i.axle ? { axle: x.i.axle, level: x.i.watch === 'green' ? 'amber' : x.i.watch } : null, 200) + '<i></i>'; } });
    lastList = list; yardTags();
    more.innerHTML =
          '<div class="kpis ck-kpis">' +
          '<div class="kpi"><span class="kpi-l">Tyre items at test</span><span class="kpi-v">' + F.advTotal + '</span><span class="kpi-s">advisories and failures</span></div>' +
            '<div class="kpi"><span class="kpi-l">Edge wear</span><span class="kpi-v">' + F.edge + '</span><span class="kpi-s">' + plural(F.edge, 'vehicle', 'vehicles') + ': alignment worth checking</span></div>' +
            '<div class="kpi"><span class="kpi-l">Tests within 90 days</span><span class="kpi-v">' + F.due90 + '</span><span class="kpi-s">tyres checked before each</span></div>' +
            '<div class="kpi"><span class="kpi-l">Average mileage</span><span class="kpi-v">' + n(Math.round(F.avg / 100) * 100) + '</span><span class="kpi-s">miles a year, from tests</span></div>' +
          '</div>' +
        '<section class="pane ck-vehs"><div class="pane-h"><h2>Vehicle by vehicle</h2><span class="meta">Highest tyre watch first · open a row for its test history</span></div>' + ckBar(list) + '<div class="pane-b flush"><table class="dt ck-tbl"><thead><tr><th>Vehicle</th><th>Tyre watch</th><th>What the test history shows</th><th>Next annual test</th><th>Miles a year</th><th><span class="sr-only">Open</span></th></tr></thead><tbody>' +
          list.slice().sort(function (x, y) { var o = { red: 0, amber: 1, green: 2 }; return o[x.i.watch] - o[y.i.watch] || (x.i.due === null ? 1e9 : x.i.due) - (y.i.due === null ? 1e9 : y.i.due); }).map(function (x, k) {
            var v = x.v, I = x.i, mx = Math.max.apply(null, I.miles.map(function (m) { return m.mi; }).concat([1]));
            return '<tr class="ck-row" data-w="' + I.watch + '" data-k="' + k + '"><td><span class="ck-pl">' + plate(v) + '</span><small>' + esc(v.make) + ', ' + v.year + '</small></td>' +
              '<td>' + statusWord(I.watch, I.watch === 'red' ? 'High' : I.watch === 'amber' ? 'Medium' : 'Low') + '</td>' +
              '<td class="ck-note">' + esc(I.notes[0] || 'No tyre items at test') + (I.notes.length > 1 ? '<span class="ck-more">+' + (I.notes.length - 1) + ' more</span>' : '') + '</td>' +
              '<td class="tnum">' + (v.dvsa ? dShort(v.dvsa.nextDue) + ' ' + v.dvsa.nextDue.slice(0, 4) : 'Not required') + (I.due !== null ? '<small' + (I.due <= 30 ? ' class="ck-soon"' : '') + '>' + (I.due <= 0 ? 'Overdue' : 'in ' + daysTxt(I.due)) + '</small>' : '') + '</td>' +
              '<td>' + (I.miles.length > 1 ? '<span class="ck-spark" role="img" aria-label="' + I.miles.slice(-6).map(function (m) { return m.y + ': ' + n(m.mi); }).join(', ') + ' miles">' + I.miles.slice(-6).map(function (m) { return '<i style="height:' + Math.max(12, m.mi / mx * 100) + '%"></i>'; }).join('') + '</span><span class="tnum ck-mi">' + n(I.miles.slice(-1)[0].mi) + '</span>' : I.miles.length ? '<span class="tnum">' + n(I.miles[0].mi) + '</span><small>one year of tests</small>' : '<small>Not tested</small>') + '</td>' +
              '<td class="ck-chev"><button type="button" class="ck-tog" aria-expanded="false" aria-controls="ckd' + k + '" aria-label="Test history for ' + esc(v.ident || v.reg) + '"><svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg></button></td></tr>' +
              '<tr class="ck-detail" id="ckd' + k + '" hidden><td colspan="6"><div class="ckd">' +
                '<div class="ckd-art">' + vehicleArt(v.type, I.axle ? { axle: I.axle, level: I.watch === 'green' ? 'amber' : I.watch } : null, 240) + '</div>' +
                '<div><p class="lab">From the test history</p><ul class="cv-notes">' + I.notes.map(function (tx) { return '<li>' + esc(tx) + '</li>'; }).join('') + '</ul></div>' +
                '<div><p class="lab">Tyre items at test</p>' + (I.adv.length ? '<ol class="cv-adv">' + I.adv.slice().reverse().map(function (a) { return '<li><span>' + dShort(a.date) + ' ' + a.date.slice(0, 4) + '</span>' + esc(a.text) + (a.fail ? ' <b>Fail</b>' : '') + '</li>'; }).join('') + '</ol>' : '<p class="subtle">None recorded</p>') + '</div>' +
              '</div></td></tr>';
          }).join('') + '</tbody></table></div></section>' +
        '<div id="ckBase"></div>' +
        '<div id="ckPrev"></div>';
    /* the line-up folds down and the same vehicles open as the fleet's own portal */
    $('#ckPortal').addEventListener('click', function () { $('#ckScene').classList.add('is-folded'); portalPreview(list); });
    if (secs > 0.05) countUp($('#ckHi'));
    var tog = function (tr) { return $('.ck-tog', tr); }, isOpen = function (tr) { return tog(tr).getAttribute('aria-expanded') === 'true'; };
    var setRow = function (tr, open) { tog(tr).setAttribute('aria-expanded', open); tr.classList.toggle('is-open', open); $('#' + tog(tr).getAttribute('aria-controls')).hidden = !open; };
    var syncAll = function () { var vis = $all('.ck-row', more).filter(function (r) { return !r.hidden; }), all = vis.length && vis.every(isOpen), b = $('#ckOpenAll'); if (b) { b.textContent = all ? 'Close all' : 'Open all'; b.setAttribute('aria-pressed', !!all); } };
    $('#ckOpenAll').addEventListener('click', function () { var open = this.getAttribute('aria-pressed') !== 'true'; $all('.ck-row', more).forEach(function (r) { if (!r.hidden) setRow(r, open); }); syncAll(); });
    $all('[data-ckf]', more).forEach(function (b) { b.addEventListener('click', function () {
      var f = b.getAttribute('data-ckf'); $all('[data-ckf]', more).forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      $all('.ck-row', more).forEach(function (r) { r.hidden = f !== 'all' && r.getAttribute('data-w') !== f; if (r.hidden) setRow(r, false); });
      syncAll();
    }); });
    /* the whole row is a target for a mouse or a thumb; the button in it is what the keyboard and screen readers use */
    $all('.ck-row', more).forEach(function (tr) { tr.addEventListener('click', function () { setRow(tr, !isOpen(tr)); syncAll(); }); });
    $('#ckAudit').addEventListener('click', function () { auditSheet(list, F); });
    baselineBox(list);
  }

  function baselineBox(list) {
    var B = baseline(list), box = $('#ckBase'), name = esc(CHECK.name), nowOpts = ['Not on a schedule', 'Driver walkround only', 'Every 6 weeks', 'Every 8 weeks', 'Every 13 weeks', 'Every 6 months'];
    var cal = CHECK.callouts === '' ? null : Math.max(0, +CHECK.callouts || 0);
    why('ck-b-spend', 'Tyre spend per vehicle, estimated', '<p>For each vehicle: miles a year from its MOT odometer readings, times the average wear for each tyre type across HTS readings, gives the tyres it gets through in a year at planned wear. Priced at HTS sample tyre and fitting prices. Replace with the fleet\'s own invoices when you have them.</p><table><tr><td>Vehicles</td><td>' + list.length + '</td></tr><tr><td>Fleet total a year</td><td>' + fmtGBP(B.spend) + '</td></tr><tr><td>Per vehicle a year</td><td>' + fmtGBP(B.spendPer) + '</td></tr></table>');
    why('ck-b-freq', 'Replacement frequency by axle, estimated', '<p>Months a tyre lasts on each axle: the tread it can use (new depth down to the replacement point) divided by its wear at this fleet\'s mileage. Drive tyres wear fastest, trailers slowest.</p><table>' + B.freq.map(function (f) { return '<tr><td>' + esc(f.g) + '</td><td>every ' + Math.round(f.months) + ' months</td></tr>'; }).join('') + '</table>');
    box.innerHTML = '<section class="panel ck-base" aria-labelledby="ckbh"><div class="ckb-head"><div><h2 id="ckbh">' + name + '\'s baseline</h2><p>The four figures HTS audits before any fleet tyre plan. Two come from the test history, two from a conversation with the fleet manager.</p></div><span class="ckb-src">HTS fleet tyre plan</span></div>' +
      '<div class="ckb-grid">' +
        '<div class="ckb-f"><p class="ckb-k"><span>1</span>Tyre spend per vehicle</p><p class="ckb-v">' + whyBtn('ck-b-spend', fmtGBP(B.spendPer)) + '<small>a year, estimated</small></p><p class="ckb-d">' + fmtGBP(B.spend) + ' a year across ' + list.length + ' vehicles at planned wear.</p></div>' +
        '<div class="ckb-f"><p class="ckb-k"><span>2</span>Replacement frequency by axle</p><ul class="ckb-axles">' + B.freq.slice(0, 4).map(function (f) { return '<li><span>' + esc(f.g) + '</span><b>' + whyBtn('ck-b-freq', Math.round(f.months) + ' months') + '</b></li>'; }).join('') + '</ul></div>' +
        '<div class="ckb-f"><p class="ckb-k"><span>3</span>Current inspection intervals</p><label class="ckb-ask" for="ckNow">Ask: how often are tyres checked now?<select class="input" id="ckNow"><option value="">Choose an answer</option>' + nowOpts.map(function (o) { return '<option' + (CHECK.now === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></label>' +
          '<p class="ckb-d">HTS plan for this fleet: ' + B.plan.map(function (p) { return '<b>' + p.n + '</b> ' + p.label.toLowerCase(); }).join(', ') + '. Vans monthly, HGVs every 4 to 13 weeks by mileage.</p></div>' +
        '<div class="ckb-f"><p class="ckb-k"><span>4</span>Emergency callouts, past year</p><label class="ckb-ask" for="ckCall">Ask: how many roadside tyre callouts last year?<input class="input" id="ckCall" type="number" inputmode="numeric" min="0" max="999" value="' + esc(CHECK.callouts) + '" placeholder="Number of callouts"></label>' +
          '<p class="ckb-d">' + (cal === null ? 'The test history shows ' + B.dvsaFails + ' tyre ' + plural(B.dvsaFails, 'failure', 'failures') + ' at MOT in the past year.' : 'About ' + fmtGBP(cal * (ASSUME.callout + ASSUME.dayOffRoad.HGV)) + ' a year in callouts and days off the road, at ' + fmtGBP(ASSUME.callout) + ' a callout and ' + fmtGBP(ASSUME.dayOffRoad.HGV) + ' a day off the road.') + '</p></div>' +
      '</div>' +
      '<div class="ckb-foot"><p>Review against this baseline every six months.</p><button class="btn" id="ckPlans">Price the three plans for ' + name + '</button></div></section>';
    $('#ckNow').addEventListener('change', function (e) { CHECK.now = e.target.value; });
    $('#ckCall').addEventListener('change', function (e) { CHECK.callouts = e.target.value; baselineBox(list); $('#ckCall').focus(); });
    $('#ckPlans').addEventListener('click', function () {
      var fm = fleetMixOf(list.map(function (x) { return x.v; }), SAV.use);
      SAV.mix = fm.mix; SAV.use = fm.use; if (cal !== null && list.length) SAV.rate = Math.round(cal / list.length * 20) / 20;
      store('cairn-sav', JSON.stringify(SAV)); location.hash = '#/savings';
    });
  }

  function portalPreview(list) {
    var box = $('#ckPrev'), name = esc(CHECK.name), cnt = { red: 0, amber: 0, green: 0 };
    list.forEach(function (x) { cnt[x.i.watch]++; });
    var demo = list.slice().sort(function (x, y) { return y.v.annualUse - x.v.annualUse; }).slice(0, 4).map(function (x) {
      var role = x.v.type === 'van' || x.v.type === 'pickup' ? 'front' : x.v.type === 'car' ? 'cfront' : 'steer', co = D.cohorts[role], rate = (co.rate[0] + co.rate[1]) / 2;
      var mm = (co.newMm + co.policyMm) / 2, perDay = x.v.annualUse / 365 / 1000, days = (mm - co.policyMm) / (rate * perDay);
      return { v: x.v, days: days, lo: days * 0.75, hi: days * 1.3 };
    });
    box.innerHTML = '<section class="ck-portal" tabindex="-1" id="ckPortalBox">' +
      '<div class="cp-frame"><div class="cp-bar"><span></span><span></span><span></span><b>' + name + ' · CAIRN client portal</b></div>' +
      '<div class="cp-body"><p class="pt-pre">This is what ' + name + ' would log into tomorrow</p><h2 class="cp-name">' + name + '</h2>' +
        '<div class="cp-row"><div class="cp-health"><p class="label">Tyre watch from test history</p><div class="statusbar big" aria-hidden="true"><i class="r" style="flex:' + cnt.red + '"></i><i class="a" style="flex:' + cnt.amber + '"></i><i class="g" style="flex:' + cnt.green + '"></i></div>' +
          '<div class="rh-split"><div><span class="rs-n r' + (+String(cnt.red).replace(/,/g, '') ? '' : ' zero') + '">' + cnt.red + '</span><span class="rs-l">high</span></div><div><span class="rs-n a' + (+String(cnt.amber).replace(/,/g, '') ? '' : ' zero') + '">' + cnt.amber + '</span><span class="rs-l">medium</span></div><div><span class="rs-n g' + (+String(cnt.green).replace(/,/g, '') ? '' : ' zero') + '">' + cnt.green + '</span><span class="rs-l">low</span></div></div></div>' +
          '<div class="cp-cd"><p class="label">Example tyre countdown, next 12 months</p><div class="cpc-row cpc-axis" aria-hidden="true"><span></span><span class="cpc-ax"><i>Today</i><i>6 months</i><i>12 months</i></span><span></span></div>' + demo.map(function (d) {
            var pct = function (v) { return Math.max(0, Math.min(100, v / 365 * 100)); };
            return '<div class="cpc-row"><span class="reg">' + esc(d.v.reg) + '</span><span class="cd-track"><span class="cd-grid"></span><span class="cd-band" style="left:' + pct(d.lo) + '%;width:' + (pct(d.hi) - pct(d.lo)) + '%"></span><span class="cd-dot" style="left:' + pct(d.days) + '%"></span></span><span class="cpc-v">' + daysTxt(d.days) + '</span></div>';
          }).join('') + '<p class="cp-note">Example only: assumes front tyres are half worn, with typical wear for each vehicle\'s mileage from its tests. The first HTS inspection replaces this with real readings.</p></div></div>' +
        '<div class="cp-grid">' + list.map(function (x) { return '<div class="cp-v">' + vehicleArt(x.v.type, x.i.axle ? { axle: x.i.axle, level: x.i.watch === 'green' ? 'amber' : x.i.watch } : null, 170) + '<span>' + plate(x.v) + '</span>' + statusWord(x.i.watch, x.i.watch === 'red' ? 'Check first' : x.i.watch === 'amber' ? 'Check soon' : 'Low risk') + '</div>'; }).join('') + '</div>' +
        '<p class="cp-foot">Set up from ' + list.length + ' registrations in under a minute. Monthly compliance reports start after the first inspection.</p>' +
      '</div></div></section>';
    var pb = $('#ckPortalBox'); pb.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' }); pb.focus({ preventScroll: true });
  }

  function auditSheet(list, F) {
    var name = esc(CHECK.name), recs = [];
    if (F.edgeLcv) recs.push('Laser wheel alignment at our Invergordon workshop for the ' + F.edgeLcv + ' ' + plural(F.edgeLcv, 'car or van', 'cars and vans') + ' with edge wear at test, to stop uneven wear eating tyres early');
    if (F.edge - F.edgeLcv) recs.push('An axle alignment check for the ' + (F.edge - F.edgeLcv) + ' ' + plural(F.edge - F.edgeLcv, 'heavier vehicle', 'heavier vehicles') + ' with edge wear at test');
    if (F.due90) recs.push('Tyre inspection before the ' + F.due90 + ' annual ' + plural(F.due90, 'test', 'tests') + ' due in the next 90 days');
    if (F.hi) recs.push('First visit to the ' + F.hi + ' high tyre-watch ' + plural(F.hi, 'vehicle', 'vehicles') + ' within two weeks');
    recs.push('Inspections on our fleet tyre plan (vans monthly, HGVs every 4 to 13 weeks by mileage) with a monthly compliance report, aligned with DVSA guidance');
    var body = '<article class="rep">' +
      '<header class="rep-head"><div class="rep-brand"><span><i class="doc-logo" aria-hidden="true"></i><b>Highland Tyre Services</b><small>Unit 2b Inverbreakie Industrial Estate, Invergordon</small></span></div><div class="rep-title"><b>Fleet assessment</b><small>' + name + ' · ' + dLong(D.meta.today) + '</small></div></header>' +
      '<p class="rep-lede">We read the public MOT test history for ' + list.length + ' of your vehicles. Here is what it says about your tyres, and what we would do first. No cost and no obligation.</p>' +
      '<div class="rep-tiles"><div><span>' + list.length + '</span><small>vehicles checked</small></div><div><span>' + F.withAdv + '</span><small>with tyre advisories at test</small></div><div><span>' + F.advTotal + '</span><small>tyre advisories and failures</small></div><div><span>' + F.due90 + '</span><small>tests due in 90 days</small></div><div><span>' + n(F.avg) + '</span><small>average miles a year</small></div></div>' +
      '<table class="rep-table stack"><thead><tr><th>Vehicle</th><th>Next test</th><th>What the test history shows</th><th>Tyre watch</th></tr></thead><tbody>' +
        list.map(function (x) { return '<tr><td>' + esc(x.v.reg) + ' · ' + esc(x.v.make) + '</td><td>' + (x.v.dvsa ? dShort(x.v.dvsa.nextDue) + ' ' + x.v.dvsa.nextDue.slice(0, 4) : 'Not required') + '</td><td>' + esc(x.i.notes.join('. ')) + '</td><td>' + (x.i.watch === 'red' ? 'High' : x.i.watch === 'amber' ? 'Medium' : 'Low') + '</td></tr>'; }).join('') +
      '</tbody></table>' +
      (function () { var B = baseline(list); return '<div class="rep-base"><b>Your baseline</b><table><tr><td>Tyre spend per vehicle</td><td>' + fmtGBP(B.spendPer) + ' a year (estimated from mileage)</td></tr><tr><td>Replacement frequency by axle</td><td>' + B.freq.slice(0, 4).map(function (f) { return esc(f.g) + ' every ' + Math.round(f.months) + ' months'; }).join(', ') + '</td></tr><tr><td>Current inspection intervals</td><td>' + (CHECK.now ? esc(CHECK.now) : 'To confirm with you') + '. Our plan: ' + B.plan.map(function (p) { return p.n + ' ' + p.label.toLowerCase(); }).join(', ') + '</td></tr><tr><td>Emergency callouts, past year</td><td>' + (CHECK.callouts !== '' ? esc(CHECK.callouts) : 'To confirm with you') + '</td></tr></table></div>'; })() +
      '<div class="rep-recs"><b>What we would do first</b><ol>' + recs.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ol></div>' +
      '<p class="rep-sample">Prepared by Highland Tyre Services from public MOT test records. Sample data for the CAIRN demo.</p>' +
    '</article><div class="rep-actions"><button class="btn primary" id="auPrint">Print or save as PDF</button><button class="btn" id="auCopy">Copy summary</button></div>';
    var dlg = sheet('Audit report', name + ' · free fleet tyre check', body, 'is-sheet wide');
    $('#auPrint', dlg).addEventListener('click', printDoc);
    $('#auCopy', dlg).addEventListener('click', function () {
      var txt = 'Fleet assessment for ' + CHECK.name + ' by Highland Tyre Services\n' + list.length + ' vehicles checked, ' + F.withAdv + ' with tyre advisories at test, ' + F.due90 + ' tests due in 90 days.\n' + recs.map(function (r, i) { return (i + 1) + '. ' + r; }).join('\n');
      try { navigator.clipboard.writeText(txt).then(function () { $('#auCopy', dlg).textContent = 'Copied'; }, function () { $('#auCopy', dlg).textContent = 'Copy not allowed here'; }); } catch { $('#auCopy', dlg).textContent = 'Copy not allowed here'; }
    });
  }
};


