/* ======================================================================
   VIEW: Free fleet tyre check
   Registrations in; public MOT test history read (sample responses in the demo);
   tyre risk preview, a portal preview and a branded audit out.
   ====================================================================== */
var CHECK = { pid: 'PR1', ran: false, name: '', regs: '', now: '', callouts: '', who: '', yes: false };
/* The sample farm is a partnership; the other two are limited companies */
var CHECK_WHO = { PR1: 'company', PR2: 'sole', PR3: 'company' };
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
/* a lorry's or trailer's test runs out at the end of its month, a car's or van's on the day */
function monthEnd(v) { return CLS_OF_TYPE[v.type] === 'HGV' || CLS_OF_TYPE[v.type] === 'TRL'; }
function testEnds(v) { var d = v.dvsa.nextDue; return monthEnd(v) ? U.iso(U.day(U.iso(U.day(d.slice(0, 8) + '01') + 31).slice(0, 8) + '01') - 1) : d; }
function testBy(v) { var d = testEnds(v); return monthEnd(v) ? 'by the end of ' + MONTHS_FULL[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4) : dLong(d); }
function testInsight(v) {
  var tests = v.dvsa ? v.dvsa.tests : [], adv = [], miles = [];
  tests.forEach(function (t, i) {
    t.advisories.concat(t.failures.map(function (f) { return { tyre: f.tyre, text: f.text, fail: true }; })).forEach(function (a) { if (a.tyre) adv.push({ date: t.date, text: a.text, fail: !!a.fail }); });
    if (i) { var p = tests[i - 1], days = U.day(t.date) - U.day(p.date); if (days > 200) miles.push({ y: t.date.slice(0, 4), mi: (t.odometer - p.odometer) / days * 365 }); }
  });
  var recent = adv.filter(function (a) { return TODAY - U.day(a.date) <= 730; });
  var edge = adv.some(function (a) { return /edge/.test(a.text); }), limit = adv.some(function (a) { return /legal limit/.test(a.text); }), dmg = adv.some(function (a) { return /damage|perishing/.test(a.text); });
  var due = v.dvsa ? U.day(testEnds(v)) - TODAY : null;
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
  if (!CHECK.regs) { CHECK.name = P.name; CHECK.regs = P.vehicles.map(function (v) { return v.reg; }).join('\n'); CHECK.who = ''; CHECK.yes = false; }
  if (!CHECK.who) CHECK.who = CHECK_WHO[P.id] || 'company';
  var WORD = { red: 'See first', amber: 'See soon', green: 'Nothing flagged' }, LEN = { car: 4.4, pickup: 5.2, van: 5.6, unit: 6, rigid: 8.2, tanker: 8.4, tipper: 8.8, trailer: 12, tractor: 4.6, tele: 5 };
  el.innerHTML = '<div class="world ck"><section class="ck-scene" id="ckScene" aria-labelledby="ckH"><div class="w-pic" data-pic="line" id="ckPic"></div><div class="w-veil" aria-hidden="true"></div>' +
      '<div class="ck-line" id="ckLine"></div>' +
      '<header class="ck-top"><h1 class="w-h1" id="ckH">Bring us your registrations.</h1><p class="w-sub" id="ckSay">Cars, vans, lorries and trailers have a public test record. We read past tyre advisories, yearly mileage and the next test date before we have even met.</p></header>' +
      '<div class="ck-cap" id="ckCap" aria-live="polite"></div>' +
      '<aside class="ck-panel w-glass" aria-label="The check"><div class="ck-form" id="ckForm"><label for="ckName">Fleet name</label><input class="ck-in" id="ckName" value="' + esc(CHECK.name) + '" autocomplete="off">' +
        '<label for="ckRegs">Registrations, one per line</label><textarea class="ck-in" id="ckRegs" rows="6" spellcheck="false" autocapitalize="characters">' + esc(CHECK.regs) + '</textarea>' +
        '<div class="ck-samples" role="group" aria-label="Sample fleets"><span>Or a sample fleet</span>' + D.prospects.map(function (p) { return '<button type="button" class="ck-s" data-p="' + p.id + '" aria-pressed="' + (p.id === CHECK.pid) + '">' + esc(p.name) + '</button>'; }).join('') + '</div>' +
        '<div class="ck-samples ck-who" role="group" aria-label="Who runs this fleet"><span>Who runs it</span>' + [['company', 'Limited company'], ['sole', 'Sole trader or partnership']].map(function (w) { return '<button type="button" class="ck-s" data-who="' + w[0] + '" aria-pressed="' + (CHECK.who === w[0]) + '">' + w[1] + '</button>'; }).join('') + '</div>' +
        '<div class="ck-perm" id="ckPerm"' + (CHECK.who === 'sole' ? '' : ' hidden') + '><label><input type="checkbox" id="ckYes"' + (CHECK.yes ? ' checked' : '') + '> They have said yes to this check</label><p class="w-note" id="ckNote" role="status">A sole trader’s registrations can count as personal details, so ask first. The audit says that you did.</p></div>' +
        '<button type="button" class="w-go" id="ckRun">Read the history</button><p class="w-note">This demo answers from sample records. Live checks use the free DVSA MOT History service.</p></div>' +
      '<div id="ckOut" class="ck-out" aria-live="polite"></div></aside></section>' +
    '<div id="ckMore" class="ck-more w-in"></div><div id="ckPrev"></div></div>';
  var scene = $('#ckScene'), line = $('#ckLine'), pic = $('#ckPic'), cap = $('#ckCap'), form = $('#ckForm'), out = $('#ckOut'), more = $('#ckMore'), alive = true, items = [], lastList = null, sel = -1;
  $all('.ck-s', el).forEach(function (b) { b.addEventListener('click', function () { CHECK.pid = b.getAttribute('data-p'); CHECK.regs = ''; CHECK.ran = false; route(); }); });
  $('#ckRun').addEventListener('click', run);
  $all('[data-who]', el).forEach(function (b) { b.addEventListener('click', function () { CHECK.who = b.getAttribute('data-who'); $all('[data-who]', el).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); $('#ckPerm').hidden = CHECK.who !== 'sole'; out.innerHTML = ''; }); });
  $('#ckYes').addEventListener('change', function (e) { CHECK.yes = e.target.checked; if (CHECK.yes) out.innerHTML = ''; });
  var regKey = function (r) { return r.replace(/\s+/g, '').toUpperCase(); };
  function regList() { return $('#ckRegs').value.split(/[\n,;]+/).map(function (s) { return s.trim().toUpperCase(); }).filter(Boolean).slice(0, 40); }
  function isUKReg(r) { var x = r.replace(/\s+/g, ''); return /^[A-Z]{2}[0-9]{2}[A-Z]{3}$/.test(x) || /^[A-Z][0-9]{1,3}[A-Z]{3}$/.test(x) || /^[A-Z]{3}[0-9]{1,3}[A-Z]$/.test(x) || /^[0-9]{1,4}[A-Z]{1,3}$/.test(x) || /^[A-Z]{1,3}[0-9]{1,4}$/.test(x); }

  /* THE LINE. Every vehicle the records know stands in the dark in the yard, in the order typed. The view moves along the line
     as each history is read and each vehicle lights up; then it steps back to show them all. */
  function park(regs) {
    items = []; sel = -1; lastList = null; cap.innerHTML = '';
    regs.forEach(function (r) { var v = prospectVehicle(r); if (v && !items.some(function (x) { return x.v === v; })) items.push({ v: v }); });
    line.innerHTML = items.map(function (x, k) { var im = vehStill({ type: x.v.type, clientId: CHECK.pid }).replace(' loading="lazy"', ''); return '<button type="button" class="ck-v" data-k="' + k + '" data-reg="' + esc(regKey(x.v.reg)) + '" data-s="wait" style="--len:' + (LEN[x.v.type] || 6) + '" aria-label="' + esc(x.v.reg + ', ' + x.v.make) + '"><span class="ck-im">' + im + im + '</span><i></i>' + '<span class="ck-pl">' + plate(x.v) + '</span></button>'; }).join('');
    frame(-1, true);
  }
  /* k = -1: the fleet photograph, near to far across the yard, each vehicle overlapping the next. Otherwise vehicle k stands in the middle of the clear part
     of the picture with its neighbours either side. Every vehicle moves for itself, so going from one to the other is one flowing move. */
  function frame(k, now) {
    var W = scene.offsetWidth, H = innerWidth >= 1000 ? scene.offsetHeight : 560, wide = innerWidth >= 1000, L = railW(), free = W - L - (wide ? 450 : 0), mid = L + free / 2, N = items.length; if (!N || !W) return;
    var len = items.map(function (x) { return LEN[x.v.type] || 6; }), near = Math.min(H / 13, free / 8.6), pos = [], q;
    if (k < 0) {
      var ov = N > 12 ? 0.42 : N > 6 ? 0.55 : N > 3 ? 0.74 : 1.06, r = N > 1 ? Math.pow(N > 6 ? (wide ? 0.42 : 0.74) : 0.62, 1 / (N - 1)) : 1, sum = 0;
      /* each one shows at least 26 px past the one in front, so a short van behind a long lorry can still be tapped */
      var walk = function (s) { var x = 0; return len.map(function (l, q) { var at = x, m = s * Math.pow(r, q), nx = len[q + 1] * m * r; x += Math.max(l * m * ov, q < N - 1 ? l * m + 26 - nx : 0); return [at, m, at + l * m]; }); };
      len.forEach(function (l, q) { sum += l * Math.pow(r, q) * (q === N - 1 ? 1 : ov); }); var s0 = Math.min(near * 1.05, (free - 50) / sum), at0 = walk(s0), yn = wide ? 0.70 : 0.66, yf = 0.535, end = function () { return Math.max.apply(null, at0.map(function (o) { return o[2]; })); };
      for (q = 0; q < 6 && end() > free - 49; q++) { s0 *= (free - 50) / end(); at0 = walk(s0); }
      var x0 = mid - end() / 2;
      at0.forEach(function (o) { var m = o[1], t = N > 1 ? (m / s0 - Math.pow(r, N - 1)) / (1 - Math.pow(r, N - 1)) : 1; pos.push([x0 + o[0], (yf + (yn - yf) * t * (N > 3 ? 1 : 0.7)) * H, m]); });
    } else {
      var c = 0; for (q = 0; q < k; q++) c += len[q] + 1.6; c += len[k] / 2; var at = 0; len.forEach(function (l) { pos.push([mid + (at - c) * near, (wide ? 0.66 : 0.64) * H, near]); at += l + 1.6; });
    }
    line.classList.toggle('still-now', !!now); line.classList.toggle('is-all', k < 0); line.style.setProperty('--m', near.toFixed(2) + 'px');
    $all('.ck-v', line).forEach(function (b, q) { var o = pos[q], m = o[2] / near; b.style.zIndex = N - q; b.style.transform = 'translate3d(' + o[0].toFixed(1) + 'px,' + o[1].toFixed(1) + 'px,0) scale(' + m.toFixed(4) + ') translateY(-100%)'; b.style.setProperty('--inv', (1 / m).toFixed(3)); });
    pic.style.transform = 'scale(1.09) translate3d(' + (k < 0 || N < 2 ? 0 : (0.5 - k / (N - 1)) * 3.4).toFixed(2) + '%,0,0)';
  }
  function caption(x) {
    if (!x) { cap.innerHTML = ''; return; }
    var v = x.v, I = x.i;
    cap.innerHTML = '<div class="ck-ch">' + plate(v) + '<b>' + esc(v.make) + ', ' + v.year + '</b>' + statusWord(I.watch, WORD[I.watch]) + '</div><ul class="ck-why">' + I.notes.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul><p class="ck-c2">' + (v.dvsa ? 'Next test ' + testBy(v) + (I.due <= 0 ? ', overdue' : ', in ' + daysTxt(I.due)) : 'No annual test needed') + '. About ' + n(Math.round(v.annualUse / 100) * 100) + (D.layouts[v.type].basis === 'hours' ? ' engine hours' : ' miles') + ' a year.</p>' + (items.length > 1 ? '<button type="button" class="w-link" id="ckAll">See the whole line</button>' : '');
    var all = $('#ckAll'); if (all) all.addEventListener('click', function () { pick(-1); });
  }
  function pick(k) {
    sel = k; $all('.ck-v', line).forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === k)); }); frame(k); line.classList.toggle('has-sel', k >= 0);
    if (k >= 0) caption(items[k]); else cap.innerHTML = '<p>Press a vehicle to read what its history shows.</p>';
  }
  line.addEventListener('click', function (e) { var b = e.target.closest('.ck-v'); if (!b || !lastList) return; var k = +b.getAttribute('data-k'); pick(k === sel ? -1 : k); });
  var onWin = function () { frame(sel, true); }, prevLeave = LEAVE;
  addEventListener('resize', onWin); LEAVE = function () { alive = false; clearInterval(clock); removeEventListener('resize', onWin); if (prevLeave) prevLeave(); };

  function ready() { park(regList()); more.innerHTML = ''; out.innerHTML = ''; form.hidden = false; $('#ckPrev').innerHTML = ''; }
  var typing = 0, clock = 0;
  $('#ckRegs').addEventListener('input', function () { clearTimeout(typing); typing = setTimeout(function () { if (alive) park(regList()); }, 220); });
  ready();
  if (CHECK.ran) run(true); else if (CHECK.go) { CHECK.go = false; setTimeout(function () { if (alive) run(); }, REDUCED ? 0 : 500); }

  function run(instant) {
    clearTimeout(typing); clearInterval(clock); CHECK.name = $('#ckName').value.trim() || 'Your fleet'; CHECK.regs = $('#ckRegs').value;
    var regs = regList(), t0 = performance.now(); more.innerHTML = ''; $('#ckPrev').innerHTML = '';
    if (!regs.length) { park([]); out.innerHTML = '<p class="ck-err" role="status">Add at least one registration, one per line, or pick a sample fleet.</p>'; $('#ckRegs').focus(); return; }
    if (CHECK.who === 'sole' && !CHECK.yes) { park(regs); var nt = $('#ckNote'); nt.className = 'ck-err'; nt.textContent = 'Ask first. Tick the box once ' + CHECK.name + ' has said yes, then read the history.'; $('#ckYes').focus({ preventScroll: true }); return; }
    park(regs);
    var quick = instant === true || REDUCED, order = regs.map(function (r) { var v = prospectVehicle(r); return { r: r, v: v, k: v ? items.map(function (x) { return x.v; }).indexOf(v) : -1 }; }), found = [], i = 0, step = quick ? 0 : Math.max(70, Math.min(430, 3400 / order.length)), calm = order.length > 14;
    if (!quick) { form.hidden = true; out.innerHTML = '<div class="ck-live"><p class="ck-lab">Reading the test records</p><p class="w-fig ck-clock"><span id="ckClock">0.0</span><small>seconds</small></p><p class="ck-lab" id="ckN">0 of ' + regs.length + '</p></div>'; clock = setInterval(function () { var c = $('#ckClock'); if (c) c.textContent = ((performance.now() - t0) / 1000).toFixed(1); }, 100); if (!calm) frame(0); }
    (function next() {
      if (!alive) return;
      if (i >= order.length) { clearInterval(clock); CHECK.ran = true; results(found, regs, (performance.now() - t0) / 1000); return; }
      var o = order[i];
      if (o.v && !found.some(function (x) { return x.v === o.v; })) { var x = items[o.k]; x.i = testInsight(o.v); found.push(x); var b = $('[data-k="' + o.k + '"]', line); b.setAttribute('data-s', 'ok'); b.setAttribute('data-w', x.i.watch); if (step && !calm) { frame(o.k); cap.innerHTML = '<div class="ck-ch">' + plate(o.v) + '<b>' + esc(o.v.make) + ', ' + o.v.year + '</b></div><p>' + (!o.v.dvsa ? 'No annual test for this type. ' + esc(x.i.notes[0]) + '.' : !o.v.dvsa.tests.length ? 'Too new for its first annual test.' : o.v.dvsa.tests.length + ' annual ' + plural(o.v.dvsa.tests.length, 'test') + ' read. ' + esc(x.i.notes[0]) + '.') + '</p>'; } }
      i++; var nn = $('#ckN'); if (nn) nn.textContent = i + ' of ' + regs.length; if (step) setTimeout(next, step); else next();
    })();
  }

  function results(list, regs, secs) {
    var short = function (r) { return esc(r.length > 14 ? r.slice(0, 13) + '…' : r); };
    var badFmt = regs.filter(function (r) { return !isUKReg(r); }), noRec = regs.filter(function (r) { return isUKReg(r) && !prospectVehicle(r); });
    var skipped = (badFmt.length ? '<p class="ck-skip">Not a UK registration: ' + badFmt.map(short).join(', ') + '.</p>' : '') + (noRec.length ? '<p class="ck-skip">No record in the sample data: ' + noRec.map(short).join(', ') + '.</p>' : '');
    if (!list.length) { form.hidden = false; out.innerHTML = '<div class="ck-err">None of these could be checked. Pick a sample fleet to see how it works.' + skipped + '</div>'; return; }
    var F = checkFindings(list), name = esc(CHECK.name), rank = { red: 0, amber: 1, green: 2 };
    var sorted = list.slice().sort(function (x, y) { return rank[x.i.watch] - rank[y.i.watch] || (x.i.due === null ? 1e9 : x.i.due) - (y.i.due === null ? 1e9 : y.i.due); });
    lastList = list; form.hidden = true; $('#ckH').textContent = CHECK.name; $('#ckSay').innerHTML = 'Checked ' + list.length + ' of ' + regs.length + ' ' + plural(regs.length, 'registration') + (secs >= 0.1 ? ' in ' + secs.toFixed(1) + ' seconds' : '') + ', from sample test records.';
    out.innerHTML = '<div class="ck-res"><p class="w-fig ck-hi"><span id="ckHi">' + F.hi + '</span><small>of ' + list.length + '</small></p><p class="ck-hl">' + (F.hi === 1 ? 'vehicle needs' : 'vehicles need') + ' looking at first</p>' +
        '<p class="ck-say">' + F.withAdv + ' ' + (F.withAdv === 1 ? 'has' : 'have') + ' had tyre advisories at test' + (F.edge ? ', ' + F.edge + ' for edge wear' : '') + '. ' + (F.due90 ? F.due90 + ' ' + plural(F.due90, 'test falls', 'tests fall') + ' due within 90 days.' : 'No test falls due within 90 days.') + '</p>' + skipped +
        '<button type="button" class="w-go" id="ckPortal">Show ' + name + '’s portal</button><button type="button" class="w-btn" id="ckAudit">Open the audit report</button><button type="button" class="w-link" id="ckAgain">Check another fleet</button></div>';
    pick(-1);
    var total = function (k) { return list.filter(function (x) { return x.i.watch === k; }).length; };
    more.innerHTML = '<section aria-labelledby="ckLh"><div class="pv-h"><h2 class="w-h2" id="ckLh">What each history says</h2><div class="pv-filter" role="group" aria-label="Show">' + [['all', 'All', list.length], ['red', 'See first', total('red')], ['amber', 'See soon', total('amber')], ['green', 'Clear', total('green')]].map(function (f, k) { return '<button type="button" data-ckf="' + f[0] + '" aria-pressed="' + (k === 0) + '"' + (f[2] ? '' : ' disabled') + '>' + f[1] + '<b class="tnum">' + f[2] + '</b></button>'; }).join('') + '<button type="button" id="ckOpenAll" aria-pressed="false">Open all</button></div></div><ul class="pv-l">' +
      sorted.map(function (x, k) {
        var v = x.v, I = x.i;
        return '<li class="ck-row" data-w="' + I.watch + '">' + vehStill({ type: v.type, clientId: CHECK.pid }) + '<div>' + plate(v) + '<small>' + esc(v.make) + ', ' + v.year + '</small></div><div class="pv-say">' + statusWord(I.watch, WORD[I.watch]) + '<span>' + esc(I.notes[0]) + '</span></div><div class="pv-d">' + (v.dvsa ? 'Test ' + dShort(testEnds(v)) + ' ' + testEnds(v).slice(0, 4) + '<small>' + (I.due <= 0 ? 'overdue' : 'in ' + daysTxt(I.due)) + '</small>' : 'No annual test') + '</div>' +
          '<button type="button" class="w-btn sm ck-tog" aria-expanded="false" aria-controls="ckd' + k + '">History<span class="sr-only"> of ' + esc(v.reg) + '</span></button>' +
          '<div class="ckd" id="ckd' + k + '" hidden><ol>' + (v.dvsa ? v.dvsa.tests.slice().reverse().slice(0, 6).map(function (t, q, A) { var p = A[q + 1], it = t.advisories.concat(t.failures.map(function (f) { return { tyre: f.tyre, text: f.text, fail: 1 }; })).filter(function (a) { return a.tyre; }); return '<li><b>' + dShort(t.date) + ' ' + t.date.slice(0, 4) + '</b><span>' + n(t.odometer) + ' miles' + (p ? ', ' + n(t.odometer - p.odometer) + ' since the last' : '') + '</span><p>' + (it.length ? it.map(function (a) { return (a.fail ? '<em>Failed:</em> ' : '') + esc(a.text); }).join('. ') : 'No tyre items') + '</p></li>'; }).join('') : '<li><p>Tractors and telehandlers usually have no annual test, so there is nothing public to read. The first tyre check starts their record.</p></li>') + '</ol></div></li>';
      }).join('') + '</ul></section><div id="ckBase"></div>';
    $('#ckAgain').addEventListener('click', function () { CHECK.ran = false; $('#ckH').textContent = 'Bring us your registrations.'; ready(); $('#ckRegs').focus(); });
    $('#ckPortal').addEventListener('click', function () { portalPreview(sorted); });
    $('#ckAudit').addEventListener('click', function () { auditSheet(list, F); });
    if (secs > 0.05) countUp($('#ckHi'));
    var tog = function (li) { return $('.ck-tog', li); }, isOpen = function (li) { return tog(li).getAttribute('aria-expanded') === 'true'; }, setRow = function (li, open) { tog(li).setAttribute('aria-expanded', open); $('.ckd', li).hidden = !open; };
    var syncAll = function () { var vis = $all('.ck-row', more).filter(function (r) { return !r.hidden; }), all = vis.length && vis.every(isOpen), b = $('#ckOpenAll'); b.textContent = all ? 'Close all' : 'Open all'; b.setAttribute('aria-pressed', !!all); };
    $('#ckOpenAll').addEventListener('click', function () { var open = this.getAttribute('aria-pressed') !== 'true'; $all('.ck-row', more).forEach(function (r) { if (!r.hidden) setRow(r, open); }); syncAll(); });
    $all('[data-ckf]', more).forEach(function (b) { b.addEventListener('click', function () { var f = b.getAttribute('data-ckf'); $all('[data-ckf]', more).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); $all('.ck-row', more).forEach(function (r) { r.hidden = f !== 'all' && r.getAttribute('data-w') !== f; if (r.hidden) setRow(r, false); }); syncAll(); }); });
    $all('.ck-tog', more).forEach(function (b) { b.addEventListener('click', function () { var li = b.closest('.ck-row'); setRow(li, !isOpen(li)); syncAll(); }); });
    baselineBox(list);
  }

  /* the four figures the workshop starts a tyre plan from: two read from the history, two asked */
  function baselineBox(list) {
    var B = baseline(list), box = $('#ckBase'), name = esc(CHECK.name), nowOpts = ['Not on a schedule', 'Driver walkround only', 'Every 6 weeks', 'Every 8 weeks', 'Every 13 weeks', 'Every 6 months'];
    var cal = CHECK.callouts === '' ? null : Math.max(0, +CHECK.callouts || 0), far = Math.max.apply(null, B.freq.map(function (f) { return f.months; }).concat([1]));
    why('ck-b-spend', 'Tyre spend per vehicle, estimated', '<p>For each vehicle: miles a year from its MOT odometer readings, times the average wear for each tyre type across every reading, gives the tyres it gets through in a year at planned wear. Priced at sample tyre and fitting prices. Replace with the fleet\'s own invoices when you have them.</p><table><tr><td>Vehicles</td><td>' + list.length + '</td></tr><tr><td>Fleet total a year</td><td>' + fmtGBP(B.spend) + '</td></tr><tr><td>Per vehicle a year</td><td>' + fmtGBP(B.spendPer) + '</td></tr></table>');
    why('ck-b-freq', 'Replacement frequency by axle, estimated', '<p>Months a tyre lasts on each axle: the tread it can use (new depth down to the replacement point) divided by its wear at this fleet\'s mileage. Drive tyres wear fastest, trailers slowest.</p><table>' + B.freq.map(function (f) { return '<tr><td>' + esc(f.g) + '</td><td>every ' + Math.round(f.months) + ' months</td></tr>'; }).join('') + '</table>');
    box.innerHTML = '<section class="ckb" aria-labelledby="ckbh"><h2 class="w-h2" id="ckbh">Where ' + name + ' starts from</h2><p class="w-sub">Four figures set the plan. The history gives two; a short talk with the fleet manager gives the others. We look at them again every six months.</p>' +
      '<div class="ckb-g"><div><p class="ckb-v w-fig">' + whyBtn('ck-b-spend', fmtGBP(B.spendPer)) + '</p><p class="ckb-k">a year in tyres for each vehicle, worked out from its mileage. ' + fmtGBP(B.spend) + ' across the fleet at planned wear.</p>' +
          '<p class="ckb-t">How long a tyre lasts on each axle</p><ul class="ckb-axles">' + B.freq.slice(0, 5).map(function (f) { return '<li><span>' + esc(f.g) + '</span><i style="--w:' + (f.months / far * 100).toFixed(1) + '%"></i><b>' + whyBtn('ck-b-freq', Math.round(f.months) + ' months') + '</b></li>'; }).join('') + '</ul></div>' +
        '<div><label class="ckb-t" for="ckNow">How often are tyres checked now?</label><span class="w-pick full"><select id="ckNow"><option value="">Choose an answer</option>' + nowOpts.map(function (o) { return '<option' + (CHECK.now === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></span>' +
          '<p class="ckb-k">The plan checks ' + B.plan.map(function (p) { return p.n + ' ' + p.label.toLowerCase(); }).join(', ') + '.</p>' +
          '<label class="ckb-t" for="ckCall">How many roadside tyre callouts last year?</label><input class="ck-in" id="ckCall" type="number" inputmode="numeric" min="0" max="999" value="' + esc(CHECK.callouts) + '" placeholder="Number of callouts">' +
          '<p class="ckb-k">' + (cal === null ? 'The history shows ' + B.dvsaFails + ' tyre ' + plural(B.dvsaFails, 'failure', 'failures') + ' at test in the past year.' : 'About <b>' + fmtGBP(cal * (ASSUME.callout + ASSUME.dayOffRoad.HGV)) + '</b> a year, at ' + fmtGBP(ASSUME.callout) + ' a callout and ' + fmtGBP(ASSUME.dayOffRoad.HGV) + ' a day off the road.') + '</p>' +
          '<button type="button" class="w-btn" id="ckPlans">Price three plans for ' + name + '</button></div></div></section>';
    $('#ckNow').addEventListener('change', function (e) { CHECK.now = e.target.value; });
    $('#ckCall').addEventListener('change', function (e) { CHECK.callouts = e.target.value; baselineBox(list); $('#ckCall').focus(); });
    $('#ckPlans').addEventListener('click', function () {
      var fm = fleetMixOf(list.map(function (x) { return x.v; }), SAV.use);
      SAV.mix = fm.mix; SAV.use = fm.use; if (cal !== null && list.length) SAV.rate = Math.round(cal / list.length * 20) / 20;
      store('cairn-sav', JSON.stringify(SAV)); location.hash = '#/savings';
    });
  }

  /* the climax of a meeting: the prospect's own vehicles, standing in the yard, in the portal they would log into tomorrow */
  function portalPreview(list) {
    var box = $('#ckPrev'), name = esc(CHECK.name), at = 0, hrs = function (x) { return D.layouts[x.v.type].basis === 'hours'; };
    var card = function (x) {
      var v = x.v, I = x.i, nx = v.dvsa && v.dvsa.nextDue;
      return '<p class="v3c-lab"><b>' + esc(v.reg) + '</b>, ' + esc(v.make) + '</p><p class="v3c-fig w-fig long">Not measured yet</p><p class="v3c-to">The first tyre check puts a date on every tyre.</p>' +
        '<dl class="v3c-f"><div><dt>A year</dt><dd>' + n(Math.round(v.annualUse / 100) * 100) + (hrs(x) ? ' hours' : ' miles') + '</dd></div>' + (nx ? '<div><dt>Annual test</dt><dd>' + dShort(nx) + '</dd></div>' : '') + '</dl>' +
        '<p class="ck-pn">' + statusWord(I.watch, WORD[I.watch]) + ' <span>' + esc(I.notes[0]) + '.</span></p>';
    };
    box.innerHTML = '<section class="yard ck-portal" tabindex="-1" id="ckPortalBox" aria-labelledby="ckPh"><div class="w-pic" data-pic="yard"></div><div class="w-veil" aria-hidden="true"></div><div class="ck-big" id="ckBig"></div>' +
      '<header class="pt-head"><h2 class="w-h1" id="ckPh">' + name + '</h2><p class="w-sub">What you would log into tomorrow, from ' + list.length + ' ' + plural(list.length, 'registration') + '. Trailers join at the first tyre check.</p><div class="w-row"><a class="w-btn sm" href="#/portal">See a fleet once it is measured</a></div></header>' +
      '<aside class="pt-card w-glass" aria-label="What is known so far"><div class="v3-card" id="ckCard" aria-live="polite"></div></aside>' +
      '<nav class="v3-strip" aria-label="Choose a vehicle">' + list.map(function (x, k) { return '<button type="button" class="v3-v" data-pk="' + k + '" aria-pressed="false">' + vehStill({ type: x.v.type, clientId: CHECK.pid }) + plate(x.v) + statusWord(x.i.watch, WORD[x.i.watch]) + '</button>'; }).join('') + '</nav></section>';
    var show = function (k) { at = k; $all('[data-pk]', box).forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === k)); }); $('#ckBig').innerHTML = (function (im) { return im + im; })(vehStill({ type: list[k].v.type, clientId: CHECK.pid }).replace(' loading="lazy"', '')); $('#ckCard').innerHTML = card(list[k]); };
    $all('[data-pk]', box).forEach(function (b) { b.addEventListener('click', function () { if (+b.getAttribute('data-pk') !== at) show(+b.getAttribute('data-pk')); }); }); show(0);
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
      '<header class="rep-head"><div class="rep-brand"><span><i class="doc-logo" role="img" aria-label="TyrelogIQ"></i>' + madeBy() + '</span></div><div class="rep-title"><b>Fleet assessment</b><small>' + name + ', ' + dLong(D.meta.today) + '</small></div></header>' +
      '<p class="rep-lede">We read the public MOT test history for ' + list.length + ' of your vehicles. Here is what it says about your tyres, and what we would do first. No cost and no obligation.' + (CHECK.who === 'sole' ? ' You gave permission for this check, recorded on ' + dLong(D.meta.today) + '.' : '') + ' We looked up vehicles, not people.</p>' +
      '<h3 class="rep-big">' + (F.withAdv ? (F.withAdv === list.length && F.withAdv > 1 ? 'All ' + list.length + ' of your vehicles ' : F.withAdv + ' of your ' + list.length + ' vehicles ') + (F.withAdv === 1 ? 'has' : 'have') + ' had a tyre warning at test.' : 'No tyre warnings at test on your ' + list.length + ' vehicles.') + '</h3>' +
      '<dl class="rep-led">' + [['Tyre advisories and failures', F.advTotal], ['Annual tests due in 90 days', F.due90], ['Average miles a year', n(F.avg)], ['Vehicles checked', list.length]].map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>'; }).join('') + '</dl>' +
      '<table class="rep-table stack"><thead><tr><th>Vehicle</th><th>Next test</th><th>What the test history shows</th><th>Tyre watch</th></tr></thead><tbody>' +
        list.map(function (x) { return '<tr><td>' + esc(x.v.reg) + ', ' + esc(x.v.make) + '</td><td>' + (x.v.dvsa ? dShort(testEnds(x.v)) + ' ' + testEnds(x.v).slice(0, 4) : 'Not required') + '</td><td>' + esc(x.i.notes.join('. ')) + '</td><td>' + (x.i.watch === 'red' ? 'High' : x.i.watch === 'amber' ? 'Medium' : 'Low') + '</td></tr>'; }).join('') +
      '</tbody></table>' +
      (function () { var B = baseline(list); return '<div class="rep-base"><b>Your baseline</b><table><tr><td>Tyre spend per vehicle</td><td>' + fmtGBP(B.spendPer) + ' a year (estimated from mileage)</td></tr><tr><td>Replacement frequency by axle</td><td>' + B.freq.slice(0, 4).map(function (f) { return esc(f.g) + ' every ' + Math.round(f.months) + ' months'; }).join(', ') + '</td></tr><tr><td>Current inspection intervals</td><td>' + (CHECK.now ? esc(CHECK.now) : 'To confirm with you') + '. Our plan: ' + B.plan.map(function (p) { return p.n + ' ' + p.label.toLowerCase(); }).join(', ') + '</td></tr><tr><td>Emergency callouts, past year</td><td>' + (CHECK.callouts !== '' ? esc(CHECK.callouts) : 'To confirm with you') + '</td></tr></table></div>'; })() +
      '<div class="rep-recs"><b>What we would do first</b><ol>' + recs.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ol></div>' +
      '<p class="rep-sample">Prepared from public MOT test records. Sample data.</p>' +
    '</article><div class="rep-actions"><button class="btn primary" id="auPrint">Print or save as PDF</button><button class="btn" id="auCopy">Copy summary</button></div>';
    var dlg = sheet('Audit report', name + ', free fleet tyre check', body, 'is-sheet wide');
    $('#auPrint', dlg).addEventListener('click', printDoc);
    $('#auCopy', dlg).addEventListener('click', function () {
      var txt = 'Fleet assessment for ' + CHECK.name + ' by TyrelogIQ\n' + list.length + ' vehicles checked, ' + F.withAdv + ' with tyre advisories at test, ' + F.due90 + ' tests due in 90 days.\n' + recs.map(function (r, i) { return (i + 1) + '. ' + r; }).join('\n');
      try { navigator.clipboard.writeText(txt).then(function () { $('#auCopy', dlg).textContent = 'Copied'; }, function () { $('#auCopy', dlg).textContent = 'Copy not allowed here'; }); } catch { $('#auCopy', dlg).textContent = 'Copy not allowed here'; }
    });
  }
};


