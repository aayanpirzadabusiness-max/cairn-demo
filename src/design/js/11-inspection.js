/* ======================================================================
   VIEW: Fleet inspection (field mode)
   ====================================================================== */
var INSP = { offline: false };
function inspQueue() { try { return JSON.parse(store('cairn-queue') || '[]'); } catch { return []; } }
function setQueue(q) { store('cairn-queue', JSON.stringify(q)); }
/* The fitter's tablet: what it remembers between visits (jobs signed off today, the open callout it took) */
var FIT = (function () {
  var s = {}; try { s = JSON.parse(store('cairn-fit') || '{}'); } catch {}
  return { fitter: s.fitter || 'F1', done: s.done || {}, records: s.records || {}, step: 'jobs', tab: 'jobs', job: null, asset: null, tyre: null, checks: {}, edits: {}, meter: {}, signer: '', flash: '', warn: '' };
})();
function saveFit() { store('cairn-fit', JSON.stringify({ fitter: FIT.fitter, done: FIT.done, records: FIT.records })); }
function callAssign() { try { return JSON.parse(store('cairn-assign') || '{}'); } catch { return {}; } }
var SAFETY = {
  callout: ['Vehicle off the live lane, hazard lights on', 'Van parked to protect the work area, beacons on', 'Cones and warning sign out behind the vehicle', 'Hi-vis on, driver and passengers out and somewhere safe', 'Wheels chocked, handbrake on, engine off'],
  planned: ['Signed in with the site or yard', 'Vehicle on firm, level ground', 'Engine off, keys out, wheels chocked'],
  yard: ['Vehicle in the bay, engine off, keys out', 'Wheels chocked']
};
/* the jobs on a fitter's tablet, in the order they will do them; the open callout goes first once it is theirs */
function fitterJobs(fid) {
  var O = OPS.get(), list = O.jobs.filter(function (j) { return j.fitter && j.fitter.id === fid; }).slice().sort(function (x, y) { return x.start - y.start; });
  list.forEach(function (j) { j.isDone = j.status === 'done' || !!FIT.done[j.id]; });
  return list;
}
function jobNeeds(j) {
  var sizes = {}, issues = 0;
  j.assets.forEach(function (a) { (FACTS.byAsset[a.id] || []).forEach(function (f) { if (f.tyre && /legal|policy|bulge|steer10|steer9/.test(f.key)) sizes[f.tyre.size] = (sizes[f.tyre.size] || 0) + 1; if (f.level !== 'green') issues++; }); });
  /* a breakdown: which tyre failed is not known until someone looks, so one of each size on that vehicle goes on the van */
  if (j.kind === 'callout' && !Object.keys(sizes).length) j.assets.forEach(function (a) { a.tyreIds.forEach(function (id) { sizes[D.tyreById[id].size] = 1; }); });
  return { sizes: Object.keys(sizes).map(function (s) { return { size: s, n: sizes[s] }; }), issues: issues };
}

VIEWS.inspect = function (el, q) {
  if (q && q.v && D.assetById[q.v]) {
    /* deep link from a vehicle: open its job on the right tablet, or a one-off check if it is on no job today */
    var hit = null; OPS.get().jobs.forEach(function (j) { if (!hit && j.assets.some(function (a) { return a.id === q.v; })) hit = j; });
    if (hit && hit.fitter) { FIT.fitter = hit.fitter.id; FIT.job = hit.id; } else FIT.job = 'X-' + q.v;
    FIT.asset = q.v; FIT.tyre = null; FIT.step = 'inspect';
  }
  if (q && q.f && D.staff.some(function (s) { return s.id === q.f; })) { FIT.fitter = q.f; FIT.step = 'jobs'; FIT.tab = 'jobs'; FIT.job = null; }
  if (!navigator.onLine) INSP.offline = true;
  function fitter() { return D.staff.filter(function (s) { return s.id === FIT.fitter; })[0] || OPS.get().fitters[0]; }
  function van() { return OPS.get().vans.filter(function (v) { return v.fitter.id === FIT.fitter; })[0] || null; }
  function jobs() { return fitterJobs(FIT.fitter); }
  function jobById(id) {
    if (id && id.indexOf('X-') === 0) { var a = D.assetById[id.slice(2)]; return { id: id, kind: 'planned', fitter: fitter(), clientId: a.clientId, district: districtOf(a), assets: [a], start: DEMO_NOW, end: DEMO_NOW + ASSUME.workMin, status: 'now', extra: true }; }
    return jobs().filter(function (j) { return j.id === id; })[0] || null;
  }
  function current() { return jobs().filter(function (j) { return !j.isDone; })[0] || null; }
  function place(j) { var d = D.districts.filter(function (x) { return x.key === j.district; })[0]; return d ? d.town.replace(/ \(.*\)$/, '') : j.district; }
  function initials(nm) { return nm.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2); }
  function sig(j) { var a = j.assets[0], v = SIGNAL.verdict(SIGNAL.near(a.lon, a.lat, 0.8)); return v; }

  el.innerHTML = '<div class="tb" id="tb"><header class="tb-bar" id="tbBar"></header><div class="tb-body" id="tbBody"></div></div>';
  SIGNAL.load().then(function () { if (FIT.step === 'jobs' && $('#tbBody')) draw(); }).catch(function () {});

  function bar() {
    var f = fitter(), v = van(), qd = inspQueue().filter(function (x) { return x.pending; }).length, cur = current();
    var net = INSP.offline ? '<span class="tb-net" data-s="off" role="status"><i></i><b>Offline' + (qd ? '<em>, ' + qd + ' stored</em>' : '') + '</b><span>' + (qd ? qd + ' ' + plural(qd, 'inspection') + ' stored on this device' : 'Ready: readings save on this device') + '</span></span>'
      : '<span class="tb-net" data-s="on" role="status"><i></i><b>Online</b><span>' + (inspQueue().length ? 'Everything synced' : 'Readings go straight to the office') + '</span></span>';
    $('#tbBar').innerHTML =
      '<div class="tb-who"><span class="tb-av" aria-hidden="true">' + esc(initials(f.name)) + '</span><label class="tb-pick"><span class="sr-only">Technician</span><select id="tbFitter" class="tb-sel">' + OPS.get().fitters.map(function (x) { var vv = OPS.get().vans.filter(function (w) { return w.fitter.id === x.id; })[0]; var nm = x.name.split(' '); return '<option value="' + x.id + '"' + (x.id === f.id ? ' selected' : '') + '>' + esc(nm[0]) + ', ' + (vv ? vv.name : 'Workshop') + '</option>'; }).join('') + '</select></label>' +
        '<span class="tb-run">' + (v && v.run ? esc(v.run.zoneName) + ' run' : v ? 'No run ' + CLOCK.word : 'Workshop bays') + (CLOCK.live ? '' : ', as at ' + hm(SHOW_AT)) + '</span></div>' +
      '<div class="tb-right">' + net + '<button class="btn tb-sigbtn" id="tbSig" aria-pressed="' + INSP.offline + '">' + (INSP.offline ? 'Signal back' : '<span class="tb-long">Try with no signal</span><span class="tb-short">No signal</span>') + '</button>' +
        (cur && cur.kind !== 'yard' ? '<a class="btn tb-nav" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&amp;destination=' + cur.assets[0].lat.toFixed(5) + ',' + cur.assets[0].lon.toFixed(5) + '">Navigate to ' + esc(place(cur)) + '</a>' : '') + '</div>';
    $('#tbFitter').addEventListener('change', function (e) { FIT.fitter = e.target.value; FIT.step = 'jobs'; FIT.job = null; FIT.tab = 'jobs'; saveFit(); draw(); });
    $('#tbSig').addEventListener('click', function () {
      INSP.offline = !INSP.offline;
      if (!INSP.offline) { var qq = inspQueue(), n0 = qq.filter(function (x) { return x.pending; }).length; qq.forEach(function (x) { x.pending = false; }); setQueue(qq); if (n0) FIT.flash = n0 + ' ' + plural(n0, 'inspection') + ' synced: the control room, client portal and monthly report now have ' + (n0 === 1 ? 'it' : 'them') + '.'; }
      draw();
    });
  }

  function jobCard(j, big) {
    var c = D.clientById[j.clientId], need = jobNeeds(j), acc = ACCESS[j.district], dr = DRIVE.districts[j.district], s = sig(j);
    var kind = j.kind === 'callout' ? 'Roadside callout' : j.kind === 'yard' ? 'Workshop bay ' + j.bay : 'Planned visit';
    return '<article class="tb-job' + (big ? ' is-big' : '') + '" data-kind="' + j.kind + '">' +
      '<div class="tbj-top"><span class="tbj-kind">' + kind + '</span><span class="tbj-time">' + (j.kind === 'callout' ? 'Arrive about ' + hm(j.start) : hm(j.start) + ' to ' + hm(j.end)) + '</span></div>' +
      '<h3 class="tbj-client">' + esc(c.name) + '</h3>' +
      '<p class="tbj-where">' + esc(place(j)) + ' <span>' + esc(j.district) + '</span>' + (j.kind === 'yard' ? '' : dr ? '<span>' + driveTxtMin(driveOf(j.assets[0]).min) + ' from the workshop</span>' : '') + '</p>' +
      (j.kind === 'callout' ? '<p class="tbj-problem">' + esc(j.problem) + '. ' + esc(j.where) + '. Called in ' + hm(OPS.get().openCall ? OPS.get().openCall.time : DEMO_NOW - 11) + '.</p>' : '') + (j.added ? '<p class="tbj-added">Added to your run by the office</p>' : '') +
      '<div class="tbj-regs' + (big ? ' pics' : '') + '">' + j.assets.slice(0, big ? 6 : 12).map(function (a) { return big ? '<span>' + vehStill(a) + plate(a) + '</span>' : plate(a); }).join('') + (j.assets.length > (big ? 6 : 12) ? '<em>and ' + (j.assets.length - (big ? 6 : 12)) + ' more</em>' : '') + '</div>' +
      (big ? '<dl class="tbj-facts"><div><dt>Tyres to take</dt><dd>' + (need.sizes.length ? need.sizes.map(function (x) { return x.n + ' × ' + esc(x.size); }).join('<br>') + '<small>Check van stock before you leave</small>' : 'Inspection only') + '</dd></div>' +
        '<div><dt>Access</dt><dd>' + (j.kind === 'yard' ? 'In the workshop' : acc ? 'Steep climb within 4 km: ' + acc[0] + '%' : 'No steep climbs nearby') + '<small>From elevation data</small></dd></div>' +
        '<div><dt>Signal</dt><dd data-sig="' + s.level + '">' + esc(s.text) + '<small>' + (s.level === 'unknown' ? 'Not on an Ofcom test route' : 'Ofcom measured, 2024') + '</small></dd></div></dl>' : '') +
      '</article>';
  }

  function drawJobs() {
    var L = jobs(), cur = current(), next = L.filter(function (j) { return !j.isDone && j !== cur; }), done = L.filter(function (j) { return j.isDone; });
    var f = fitter(), v = van();
    var flash = FIT.flash ? '<p class="tb-flash" role="status">' + esc(FIT.flash) + '</p>' : ''; FIT.flash = '';
    $('#tbBody').innerHTML = flash +
      '<div class="tb-tabs" role="tablist" aria-label="Show"><button role="tab" aria-selected="' + (FIT.tab === 'jobs') + '" data-tab="jobs">My jobs <b>' + (L.length - done.length) + ' <span>to do</span></b></button><button role="tab" aria-selected="' + (FIT.tab === 'map') + '" data-tab="map">Route map</button></div>' +
      (FIT.tab === 'map' ? '<section class="panel tb-map"><div id="tbMap" class="tb-maphost"></div><p class="tb-mapnote">' + (v && v.jobs.length ? (v.run ? esc(v.run.zoneName) + ' run: ' : 'Callout: ') + v.jobs.length + ' ' + plural(v.jobs.length, 'stop') + ', back at Invergordon about ' + hm(v.back) : 'Workshop bays today: no route') + '</p></section>' :
      '<div class="tb-grid">' +
        '<section class="tb-now" aria-labelledby="tbNowH"><h2 class="tb-h" id="tbNowH">' + (cur ? 'Current job' : 'All done for today') + '</h2>' +
          (cur ? jobCard(cur, true) + '<div class="tb-go"><button class="btn primary tb-big" id="tbStart">' + (FIT.job === cur.id && FIT.step !== 'jobs' ? 'Carry on with this job' : 'Start job') + '</button>' + (cur.kind !== 'yard' ? '<a class="btn tb-big tb-nav2" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&amp;destination=' + cur.assets[0].lat.toFixed(5) + ',' + cur.assets[0].lon.toFixed(5) + '">Navigate</a>' : '') + '</div>'
            : '<div class="panel tb-empty"><p>' + esc(f.name.split(' ')[0]) + ', every job on your tablet is signed off.' + (inspQueue().some(function (x) { return x.pending; }) ? ' Some readings are still stored on this device: they sync when you are back in signal.' : '') + '</p></div>') +
          (next[0] ? '<h2 class="tb-h">Next up</h2>' + jobCard(next[0], false) : '') + '</section>' +
        '<section class="tb-day panel" aria-labelledby="tbDayH"><div class="tbd-head"><h2 class="tb-h" id="tbDayH">' + CLOCK.word.charAt(0).toUpperCase() + CLOCK.word.slice(1) + ', ' + L.length + ' ' + plural(L.length, 'job') + '</h2><span>' + (v && v.jobs.length ? 'Back about ' + hm(v.back) : 'Workshop 07:00 to 16:00') + '</span></div>' +
          (function () { var dn = L.filter(function (j) { return j.isDone; }).length; return '<div class="tbd-prog"><b class="tbd-fig">' + dn + '<small>of ' + L.length + ' done</small></b>' + sceneSegs(L.length, dn, { cls: 'tall', lv: 'green' }) + '</div>'; })() +
          '<ol class="tbd-list">' + L.map(function (j) { var st = j.isDone ? 'done' : j === cur ? 'now' : 'next'; return '<li data-s="' + st + '"><span class="tbd-t">' + hm(j.start) + '</span><span class="tbd-m" aria-hidden="true"></span><span class="tbd-x"><b>' + esc(D.clientById[j.clientId].name) + '</b><small>' + esc(place(j)) + ', ' + j.assets.length + ' ' + plural(j.assets.length, 'vehicle') + (j.kind === 'callout' ? ', callout' : j.kind === 'yard' ? ', bay ' + j.bay : '') + '</small></span><span class="tbd-s">' + (st === 'done' ? (FIT.records[j.id] ? 'Signed off' : 'Done') : st === 'now' ? 'Now' : '') + '</span></li>'; }).join('') + '</ol>' + (v && v.deferred && v.deferred.length ? '<p class="tbd-moved">Moved to tomorrow by the office: ' + v.deferred.map(function (s2) { return esc(D.clientById[s2.clientId].name); }).join(', ') + '</p>' : '') + '</section>' +
      '</div>');
    $all('[data-tab]', el).forEach(function (b) { b.addEventListener('click', function () { FIT.tab = b.getAttribute('data-tab'); draw(); }); });
    var st = $('#tbStart'); if (st) st.addEventListener('click', function () { if (FIT.job !== cur.id) { FIT.job = cur.id; FIT.checks = {}; FIT.asset = null; FIT.tyre = null; FIT.edits = {}; FIT.meter = {}; FIT.step = 'safety'; } else if (FIT.step === 'jobs') FIT.step = 'safety'; draw(); });
    if (FIT.tab === 'map') routeMap(v);
  }

  function routeMap(v) {
    var host = $('#tbMap'); if (!host) return;
    if (!ROAD.ready) ROAD.load().then(function () { if (FIT.tab === 'map' && $('#tbMap')) draw(); }).catch(function () {});
    var stops = v && v.run ? v.jobs : jobs(), pos = v ? OPS.vanAt(v, DEMO_NOW) : null;
    var pts = [[D.base.lon, D.base.lat]].concat(stops.map(function (j) { return [j.assets[0].lon, j.assets[0].lat]; }));
    if (routeMap.fm) routeMap.fm.destroy();
    var fm = routeMap.fm = FlatMap(host, { center: [D.base.lon, D.base.lat], zoom: 8, land: mapGeo().land,
      overlay: function (ctx, px) {
        var P = mapPalette(), line = (v && OPS.path(v)) || pts.concat([pts[0]]);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        [[9, 0.22], [3.5, 1]].forEach(function (s) { ctx.strokeStyle = P.accent; ctx.globalAlpha = s[1]; ctx.lineWidth = s[0]; ctx.beginPath(); line.forEach(function (c, i) { var p = px(c[0], c[1]); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.stroke(); });
        ctx.globalAlpha = 1;
        stops.forEach(function (j, i) { var p = px(j.assets[0].lon, j.assets[0].lat); ctx.fillStyle = j.isDone ? P.halo : P.accent; ctx.strokeStyle = P.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], 12, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = j.isDone ? P.accent : P.halo; ctx.font = '600 12px "IBM Plex Sans", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), p[0], p[1] + 0.5); });
        var b = px(D.base.lon, D.base.lat); ctx.fillStyle = P.accent; ctx.beginPath(); ctx.arc(b[0], b[1], 6, 0, 7); ctx.fill();
        if (pos) { var q = px(pos.lon, pos.lat); ctx.fillStyle = P.halo; ctx.beginPath(); ctx.arc(q[0], q[1], 11, 0, 7); ctx.fill(); ctx.fillStyle = '#0B57D0'; ctx.beginPath(); ctx.arc(q[0], q[1], 7, 0, 7); ctx.fill(); }
      },
      labels: function (text, px) { var P = mapPalette(), b = px(D.base.lon, D.base.lat); text('Workshop', b[0] + 58, b[1], '650 13px Archivo, sans-serif', P.accent, P.halo); }
    });
    fm.fitBounds(pts, 50);
  }

  /* where the fitter is in the job: a real sequence, so it is numbered */
  function rail(cur) {
    return '<ol class="tb-rail" aria-label="Job steps">' + ['Safety check', 'Vehicles', 'Sign off'].map(function (s, i) {
      return '<li data-s="' + (i < cur ? 'done' : i === cur ? 'now' : 'next') + '"' + (i === cur ? ' aria-current="step"' : '') + '><span class="tr-n tnum">' + (i < cur ? '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.2 5 8.6 9.5 3.6"/></svg>' : i + 1) + '</span>' + s + '</li>';
    }).join('') + '</ol>';
  }
  function drawSafety() {
    var j = jobById(FIT.job); if (!j) { FIT.step = 'jobs'; return drawJobs(); }
    var list = SAFETY[j.kind] || SAFETY.planned, all = list.every(function (_, i) { return FIT.checks[i]; });
    var tyreN = j.assets.reduce(function (s, a) { return s + a.tyreIds.length; }, 0);
    var onJob = '<aside class="panel tb-onjob" aria-labelledby="tbOjH"><h3 class="tb-h" id="tbOjH">On this job</h3><p class="tbo-sum tnum">' + j.assets.length + ' ' + plural(j.assets.length, 'vehicle') + ', ' + tyreN + ' tyres</p><ul>' +
      j.assets.map(function (a) { return '<li><span class="tbo-art">' + vehStill(a) + '</span><span class="tbo-m">' + plate(a) + '<small>' + esc(a.typeLabel) + ', ' + a.tyreIds.length + ' tyres</small></span></li>'; }).join('') + '</ul></aside>';
    $('#tbBody').innerHTML = rail(0) + '<div class="tb-safe-grid"><section class="tb-step panel"><div class="tbs-head"><button class="btn tb-back" id="tbBack">Back to jobs</button><p class="tbs-k">' + (j.kind === 'callout' ? 'Roadside safety check' : j.kind === 'yard' ? 'Bay safety check' : 'Site safety check') + '</p></div>' +
      '<h2 class="tbs-h">' + esc(D.clientById[j.clientId].name) + '<span>' + esc(place(j)) + '</span></h2>' +
      '<p class="tbs-sub">Tap each one when it is done. Vehicles open once every check is ticked.</p>' +
      '<ul class="tb-checks">' + list.map(function (x, i) { return '<li><button class="tb-check" data-ck="' + i + '" aria-pressed="' + !!FIT.checks[i] + '"><span class="tbc-box" aria-hidden="true"></span><span>' + esc(x) + '</span></button></li>'; }).join('') + '</ul>' +
      '<button class="btn primary tb-big" id="tbSafeGo"' + (all ? '' : ' disabled') + '>' + (all ? 'Open the vehicles' : (list.length - list.filter(function (_, i) { return FIT.checks[i]; }).length) + ' checks to go') + '</button></section>' + onJob + '</div>';
    $('#tbBack').addEventListener('click', function () { FIT.step = 'jobs'; draw(); });
    $all('[data-ck]', el).forEach(function (b) { b.addEventListener('click', function () { var i = +b.getAttribute('data-ck'); FIT.checks[i] = !FIT.checks[i]; draw(); var nb = $('[data-ck="' + i + '"]', el); if (nb) nb.focus(); }); });
    $('#tbSafeGo').addEventListener('click', function () { FIT.step = 'inspect'; FIT.asset = j.assets[0].id; FIT.tyre = null; draw(); });
  }

  /* Every reading starts empty. Nothing from last time is copied in, so a tyre nobody measured can never look measured. */
  function edits(t) { return FIT.edits[t.id] || (FIT.edits[t.id] = { tread: [null, null, null], psi: null, set: null, cond: '', dot: t.dot, fitted: false, skip: '', src: 'gauge' }); }
  var SKIPS = ['No safe access', 'Wheel trim in the way', 'Vehicle left before the end'];
  function gaps(e) { var g = []; if (e.tread.some(function (x) { return x === null; })) g.push('tread'); if (e.psi === null) g.push('pressure'); if (!e.cond) g.push('condition'); return g; }
  function measured(e) { return !!e && !e.skip && !gaps(e).length; }
  function tyreDone(id) { var e = FIT.edits[id]; return !!e && (!!e.skip || measured(e)); }
  /* the mileage or engine hours at this visit: the tyre life forecast is worked out from it. Trailers have no meter. */
  function hasMeter(a) { return a.cls !== 'TRL'; }
  function lastMeter(a) { var v = D.visits.filter(function (x) { return x.assetId === a.id; }).pop(); return v ? { use: v.use, date: v.date } : null; }
  function meterState(a) {
    if (!hasMeter(a)) return { ok: true };
    var m = FIT.meter[a.id] || {}, L = lastMeter(a);
    if (m.unread) return { ok: true, unread: true };
    if (!m.v) return { ok: false, say: '' };
    if (L && +m.v < L.use) return { ok: false, say: 'Lower than ' + n(L.use) + ' on ' + dShort(L.date) + '. Check the number.' };
    if (L && +m.v > L.use + a.annualUse) return { ok: false, say: 'More than a year of use since ' + dShort(L.date) + '. Check the number.' };
    return { ok: true, use: +m.v };
  }
  function rules(t, e, a) {
    var got = e.tread.filter(function (x) { return x !== null; }), out = [], min = got.length ? Math.min.apply(null, got) : null, wk = +e.dot.slice(0, 2), yr = 2000 + +e.dot.slice(2), age = (TODAY - (U.day(yr + '-01-01') + (wk - 1) * 7)) / 365.25;
    if (e.skip) return { list: out, age: age };
    if (min === null) { /* no tread yet: nothing to judge */ }
    else if (t.legalMm !== null && min < t.legalMm) out.push(['red', 'Below the ' + t.legalMm + ' mm legal limit: vehicle off the road until changed']);
    else if (min <= t.policyMm) out.push(['amber', 'At or below the ' + t.policyMm + ' mm replacement point: change it today or book it']);
    if (got.length === 3 && Math.max.apply(null, got) - min >= 1.2) out.push(['amber', laserFor(a) ? 'Uneven wear across the tread: laser wheel alignment (' + laserFor(a) + ') added to the job' : 'Uneven wear across the tread: tell the operator the axle alignment needs checking']);
    if (e.psi !== null && e.psi < t.targetPsi * 0.9) out.push(['amber', 'Found under-inflated: ' + e.psi + ' against ' + t.targetPsi + ' psi. Check valve, rim and for a puncture']);
    if (a.cls === 'HGV' && t.role === 'steer' && age >= 10) out.push(['red', 'Steer tyre over 10 years old (' + age.toFixed(1) + '): banned on this axle']);
    if (/bulge|Cut/.test(e.cond)) out.push(['red', e.cond + ': off the road until checked']);
    if (e.fitted) out.push(['info', 'Re-torque reminder set: check at ' + (D.torque[a.cls] || 600) + ' Nm after 30 min standing or 25 to 50 miles']);
    if (e.fitted && laserFor(a)) out.push(['info', 'New tyres fitted: offer a laser wheel alignment (' + laserFor(a) + ') so they wear evenly']);
    return { list: out, age: age };
  }
  function tyresLeft(a) { return a.tyreIds.filter(function (id) { return !tyreDone(id); }); }
  function vehDone(a) { return !tyresLeft(a).length && meterState(a).ok; }

  function drawInspect() {
    var j = jobById(FIT.job); if (!j) { FIT.step = 'jobs'; return drawJobs(); }
    if (!FIT.asset || !j.assets.some(function (a) { return a.id === FIT.asset; })) FIT.asset = j.assets[0].id;
    var a = D.assetById[FIT.asset], c = D.clientById[a.clientId], tyres = a.tyreIds.map(function (id) { return D.tyreById[id]; });
    if (!FIT.tyre || a.tyreIds.indexOf(FIT.tyre) < 0) FIT.tyre = tyres[0].id;
    var t = D.tyreById[FIT.tyre], e = edits(t), R = rules(t, e, a), doneN = tyres.filter(function (x) { return tyreDone(x.id); }).length, L = lastReading(t), M = meterState(a), mt = FIT.meter[a.id] || {}, LM = lastMeter(a), unit = a.basis === 'hours' ? 'Engine hours' : 'Mileage', need = gaps(e);
    var allDone = j.assets.every(vehDone);
    var tread = function (i, lab) { return '<div class="fm-step"><span class="fm-l">' + lab + '</span><button class="fm-b" data-tr="' + i + '" data-d="-0.1" aria-label="' + lab + ' tread down">−</button><output class="fm-v" id="fmT' + i + '">' + (e.tread[i] === null ? '<i class="fm-none">–</i><small>mm</small>' : e.tread[i].toFixed(1) + '<small>mm</small>') + '</output><button class="fm-b" data-tr="' + i + '" data-d="0.1" aria-label="' + lab + ' tread up">+</button></div>'; };
    $('#tbBody').innerHTML = (j.extra ? '' : rail(1)) +
      '<div class="tbs-head tb-ihead"><button class="btn tb-back" id="tbBack">' + (j.extra ? 'Back to jobs' : 'Job list') + '</button><p class="tbs-k">' + esc(c.name) + ', ' + esc(place(j)) + '</p>' + (j.extra ? '' : '<button class="btn' + (allDone ? ' primary' : '') + ' tb-sign" id="tbToSign"' + (allDone ? '' : ' disabled') + '>' + (allDone ? 'Complete and sign off' : j.assets.filter(vehDone).length + ' of ' + j.assets.length + ' vehicles done') + '</button>') + '</div>' +
      (j.assets.length > 1 ? '<div class="tb-vehs" role="tablist" aria-label="Vehicles on this job">' + j.assets.map(function (x) { var dn = vehDone(x); return '<button role="tab" class="tb-veh" data-a="' + x.id + '" aria-selected="' + (x.id === a.id) + '">' + plate(x) + '<span>' + (dn ? 'Done' : x.tyreIds.filter(tyreDone).length + ' of ' + x.tyreIds.length + ' tyres') + '</span></button>'; }).join('') + '</div>' : '') +
      '<div class="panel fm-veh"><div class="fm-vtop"><div>' + plate(a) + '<p class="fm-client">' + esc(a.typeLabel) + '</p><p class="stamp">' + doneN + ' of ' + tyres.length + ' tyres done, tyre check ' + a.interval.label.toLowerCase() + '</p>' + sceneSegs(tyres.length, doneN, { cls: 'tall', lv: 'green' }) + '</div>' + vehStill(a) + '</div>' +
        (hasMeter(a) ? '<div class="fm-meter" data-ok="' + M.ok + '"><label for="fmUse">' + unit + ' now<small>' + (LM ? n(LM.use) + ' on ' + dShort(LM.date) : 'First check') + '</small></label><input class="input" id="fmUse" inputmode="numeric" maxlength="8" autocomplete="off" placeholder="From the dash" value="' + esc(mt.unread ? '' : mt.v || '') + '"' + (mt.unread ? ' disabled' : '') + (M.say ? ' aria-invalid="true" aria-describedby="fmUseSay"' : '') + '><button type="button" class="chip big" id="fmUnread" aria-pressed="' + !!mt.unread + '">Cannot read it</button><p id="fmUseSay" role="status">' + (M.say || '') + '</p></div>' : '') +
        '<div class="fm-body"><div class="fm-twin">' + axleDiagram(a, t.id, function (x) { return measured(FIT.edits[x.id]) ? FIT.edits[x.id] : null; }) + '<p class="fm-tip">Fills in as you read each tyre</p></div>' +
        '<div class="fm-edit"><p class="fm-pos">' + esc(t.posLabel) + '<small>' + esc(t.size) + ', ' + esc(t.model) + '</small><small class="fm-last">' + (L ? 'Last time, ' + dShort(L.date) + ': ' + L.tread.map(function (x) { return x.toFixed(1); }).join(', ') + ' mm, ' + L.psi + ' psi' : 'No earlier reading') + '</small></p>' +
          (e.skip ? '<div class="fm-skipped"><p><b>Not checked.</b> ' + esc(e.skip) + '. The report will say so.</p><button class="btn big" id="fmUnskip">Check it after all</button></div>' : '<div class="fm-tyre" data-empty="' + (e.tread.indexOf(null) >= 0) + '">' + treadArt({ d: e.tread.map(function (x) { return x === null ? 0 : x; }), blank: e.tread.indexOf(null) >= 0, newMm: t.newMm, policyMm: t.policyMm, legalMm: t.legalMm, wide: true }) + '<div class="fm-tread">' + tread(0, 'Inner') + tread(1, 'Centre') + tread(2, 'Outer') + '</div></div>' +
          '<div class="fm-quick" role="group" aria-label="Set all three to"><span>All three</span>' + [8, 6, 4, 3, 2].filter(function (x) { return x <= t.newMm; }).map(function (x) { return '<button class="chip big" data-all="' + x + '">' + x + ' mm</button>'; }).join('') + '</div>' +
          '<div class="fm-step fm-psi"><span class="fm-l">Pressure found</span><button class="fm-b" data-psi="-1" aria-label="Pressure found down">−</button><output class="fm-v" id="fmP">' + (e.psi === null ? '<i class="fm-none">–</i><small>psi</small>' : e.psi + '<small>psi</small>') + '</output><button class="fm-b" data-psi="1" aria-label="Pressure found up">+</button><button class="chip big fm-target" data-found="' + t.targetPsi + '" aria-label="Found at the target, ' + t.targetPsi + ' psi">At target, ' + t.targetPsi + '</button></div>' +
          '<div class="fm-step fm-psi"><span class="fm-l">Left at</span><button class="fm-b" data-set="-1" aria-label="Pressure left at, down"' + (e.psi === null ? ' disabled' : '') + '>−</button><output class="fm-v" id="fmS">' + (e.set === null ? '<i class="fm-none">–</i><small>psi</small>' : e.set + '<small>psi</small>') + '</output><button class="fm-b" data-set="1" aria-label="Pressure left at, up"' + (e.psi === null ? ' disabled' : '') + '>+</button><button class="chip big fm-target" data-setto="' + t.targetPsi + '"' + (e.psi === null ? ' disabled' : '') + '>Set to ' + t.targetPsi + '</button></div>' +
          '<div class="fm-src" role="group" aria-label="Pressure read by"><span>Pressure read by</span>' + [['gauge', 'Gauge'], ['tpms', 'TPMS sensor']].map(function (x) { return '<button class="chip big" data-src="' + x[0] + '" aria-pressed="' + (e.src === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
          '<div class="fm-cond" role="group" aria-label="Condition">' + ['Good', 'Uneven wear', 'Cut', 'Sidewall bulge', 'Puncture repaired'].map(function (x) { return '<button class="chip big" data-cond="' + x + '" aria-pressed="' + (e.cond === x) + '">' + x + '</button>'; }).join('') + '</div>' +
          '<div class="fm-row"><label class="fm-dot" for="fmDot">DOT date code<input class="input" id="fmDot" inputmode="numeric" maxlength="4" value="' + esc(e.dot) + '"><small>' + R.age.toFixed(1) + ' years old</small></label>' +
            '<label class="fm-fit"><input type="checkbox" id="fmFit"' + (e.fitted ? ' checked' : '') + '> New tyre fitted today</label></div>' +
          '<ul class="fm-rules">' + (R.list.length ? R.list.map(function (x) { return '<li data-lv="' + x[0] + '">' + esc(x[1]) + '</li>'; }).join('') : (need.length ? '<li data-lv="info">Still to read: ' + need.join(', ') + '</li>' : '<li data-lv="ok">Within limits</li>')) + '</ul>') +
          (FIT.warn ? '<p class="fm-warn" role="alert">' + esc(FIT.warn) + '</p>' : '') +
          '<div class="fm-actions"><button class="btn big primary" id="fmNext">Save tyre, next</button><button class="btn big" id="fmFinish">' + (j.extra ? 'Save this vehicle' : j.assets.filter(function (x) { return x !== a && !vehDone(x); }).length ? 'Finish vehicle, next' : 'Finish vehicle, sign off') + '</button></div>' +
          (e.skip ? '' : '<details class="fm-skip"><summary>This tyre cannot be checked</summary><div role="group" aria-label="Why not">' + SKIPS.map(function (x) { return '<button class="chip big" data-skip="' + x + '">' + x + '</button>'; }).join('') + '</div></details>') +
        '</div></div></div>';
    FIT.warn = '';
    $('#tbBack').addEventListener('click', function () { FIT.step = 'jobs'; if (j.extra) FIT.job = null; draw(); });
    var ts = $('#tbToSign'); if (ts) ts.addEventListener('click', function () { FIT.step = 'sign'; draw(); });
    $all('.tb-veh', el).forEach(function (b) { b.addEventListener('click', function () { FIT.asset = b.getAttribute('data-a'); FIT.tyre = null; draw(); }); });
    $all('.ad-tyre', el).forEach(function (g) { var go = function () { FIT.tyre = g.getAttribute('data-tyre'); draw(); }; g.addEventListener('click', go); g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(); } }); });
    $all('[data-tr]', el).forEach(function (b) { b.addEventListener('click', function () { var i = +b.getAttribute('data-tr'); var from = e.tread[i] !== null ? e.tread[i] + +b.getAttribute('data-d') : e.tread.filter(function (x) { return x !== null; })[0]; e.tread[i] = Math.max(0, Math.round((from === undefined ? (L && !e.fitted ? L.tread[i] : t.newMm) : from) * 10) / 10); draw(); }); });
    $all('[data-all]', el).forEach(function (b) { b.addEventListener('click', function () { var v = +b.getAttribute('data-all'); e.tread = [v, v, v]; draw(); }); });
    $all('[data-psi]', el).forEach(function (b) { b.addEventListener('click', function () { var same = e.set === e.psi; e.psi = e.psi === null ? t.targetPsi : Math.max(0, e.psi + +b.getAttribute('data-psi')); if (same || e.set === null) e.set = e.psi; draw(); }); });
    $all('[data-found]', el).forEach(function (b) { b.addEventListener('click', function () { e.psi = e.set = +b.getAttribute('data-found'); draw(); }); });
    $all('[data-set]', el).forEach(function (b) { b.addEventListener('click', function () { e.set = Math.max(0, e.set + +b.getAttribute('data-set')); draw(); }); });
    $all('[data-setto]', el).forEach(function (b) { b.addEventListener('click', function () { e.set = +b.getAttribute('data-setto'); draw(); }); });
    $all('[data-skip]', el).forEach(function (b) { b.addEventListener('click', function () { e.skip = b.getAttribute('data-skip'); nextTyre(); draw(); }); });
    var un = $('#fmUnskip'); if (un) un.addEventListener('click', function () { e.skip = ''; draw(); });
    var us = $('#fmUse'); if (us) us.addEventListener('change', function () { FIT.meter[a.id] = { v: us.value.replace(/[^0-9]/g, '') }; draw(); });
    var ur = $('#fmUnread'); if (ur) ur.addEventListener('click', function () { FIT.meter[a.id] = mt.unread ? {} : { unread: true }; draw(); });
    $all('[data-cond]', el).forEach(function (b) { b.addEventListener('click', function () { e.cond = b.getAttribute('data-cond'); draw(); }); });
    $all('[data-src]', el).forEach(function (b) { b.addEventListener('click', function () { e.src = b.getAttribute('data-src'); draw(); }); });
    var dt = $('#fmDot'), ft = $('#fmFit'); if (dt) dt.addEventListener('change', function (ev) { if (/^\d{4}$/.test(ev.target.value)) { e.dot = ev.target.value; draw(); } });
    if (ft) ft.addEventListener('change', function (ev) { e.fitted = ev.target.checked; draw(); });
    function nextTyre() { var i = a.tyreIds.indexOf(t.id), order = a.tyreIds.slice(i + 1).concat(a.tyreIds.slice(0, i + 1)); FIT.tyre = order.filter(function (id) { return !tyreDone(id); })[0] || order[0]; }
    $('#fmNext').addEventListener('click', function () { if (!e.skip && need.length) { FIT.warn = 'Not saved yet. Read the ' + need.join(' and the ').replace(' and the ', need.length > 2 ? ', the ' : ' and the ') + ', or say why it cannot be checked.'; draw(); return; } nextTyre(); draw(); });
    $('#fmFinish').addEventListener('click', function () {
      var left = tyresLeft(a);
      if (left.length) { FIT.warn = left.length + ' ' + plural(left.length, 'tyre has', 'tyres have') + ' no reading yet. Read ' + (left.length === 1 ? 'it' : 'them') + ', or say why not.'; FIT.tyre = left[0]; draw(); return; }
      if (!meterState(a).ok) { FIT.warn = (a.basis === 'hours' ? 'Engine hours are' : 'Mileage is') + ' missing. Type it in, or press “Cannot read it”.'; draw(); var mu = $('#fmUse'); if (mu) mu.focus(); return; }
      if (j.extra) { queueVehicle(j, a); FIT.flash = a.ident + ' saved' + (INSP.offline ? ' on this device. It syncs when you are back in signal.' : ' and synced.'); FIT.step = 'jobs'; FIT.job = null; draw(); return; }
      if (j.assets.every(vehDone)) { FIT.step = 'sign'; draw(); window.scrollTo({ top: 0, behavior: 'auto' }); return; }
      var nx = j.assets.filter(function (x) { return !vehDone(x); })[0]; FIT.asset = nx.id; FIT.tyre = null; draw(); window.scrollTo({ top: 0, behavior: 'auto' });
    });
  }

  function queueVehicle(j, a, rec) {
    var q = inspQueue().filter(function (x) { return !(x.asset === a.id && x.job === j.id); });
    var flags = []; a.tyreIds.forEach(function (id) { var t = D.tyreById[id]; rules(t, edits(t), a).list.forEach(function (r) { if (r[0] !== 'info') flags.push(r[1]); }); });
    q.push({ asset: a.id, ident: a.ident, job: j.id, fitter: FIT.fitter, tyres: a.tyreIds.filter(function (id) { return measured(FIT.edits[id]); }).length, unread: a.tyreIds.filter(function (id) { return !measured(FIT.edits[id]); }).length, use: meterState(a).use || null, flags: flags.length, time: hm(CLOCK.min), pending: INSP.offline, record: rec || null });
    setQueue(q);
  }

  function drawSign() {
    var j = jobById(FIT.job); if (!j) { FIT.step = 'jobs'; return drawJobs(); }
    var c = D.clientById[j.clientId], rows = j.assets.map(function (a) {
      var mins = [], skipped = [], flags = [], fitted = 0, put = [];
      a.tyreIds.forEach(function (id) { var t = D.tyreById[id], e = edits(t); if (measured(e)) mins.push(Math.min.apply(null, e.tread)); else skipped.push([t.posLabel, e.skip]); if (e.fitted && !e.skip) { fitted++; put.push(t.posLabel); } rules(t, e, a).list.forEach(function (r) { if (r[0] !== 'info') flags.push(r); }); });
      return { a: a, n: mins.length, skipped: skipped, meter: meterState(a), low: mins.length ? Math.min.apply(null, mins) : null, flags: flags, fitted: fitted, put: put, align: a.tyreIds.some(function (id) { var t = D.tyreById[id]; return rules(t, edits(t), a).list.some(function (f) { return /laser wheel alignment/.test(f[1]); }); }) };
    });
    var retq = rows.reduce(function (s, r) { return s + r.fitted; }, 0), align = rows.filter(function (r) { return r.align; }).length;
    $('#tbBody').innerHTML = rail(2) + '<section class="tb-step panel tb-signoff"><div class="tbs-head"><button class="btn tb-back" id="tbBack">Back to vehicles</button><p class="tbs-k">Complete and sign off</p></div>' +
      '<h2 class="tbs-h">' + esc(c.name) + '<span>' + esc(place(j)) + ', ' + j.assets.length + ' ' + plural(j.assets.length, 'vehicle') + '</span></h2>' +
      '<table class="tb-sum stack"><thead><tr><th>Vehicle</th><th>Tyres</th><th>Meter</th><th>Lowest tread</th><th>Found</th></tr></thead><tbody>' + rows.map(function (r) {
        return '<tr><td>' + plate(r.a) + '</td><td>' + r.n + ' of ' + r.a.tyreIds.length + ' checked' + (r.fitted ? ', ' + r.fitted + ' fitted' : '') + '</td><td class="tnum">' + (!hasMeter(r.a) ? 'None' : r.meter.unread ? 'Could not read' : n(r.meter.use) + (r.a.basis === 'hours' ? ' h' : ' miles')) + '</td><td class="tnum">' + (r.low === null ? '–' : r.low.toFixed(1) + ' mm') + '</td><td>' + r.skipped.map(function (s) { return '<span class="status amber">' + esc(s[0] + ' not checked: ' + s[1].toLowerCase()) + '</span>'; }).join('') + r.put.map(function (s) { return '<span class="status amber">' + esc(s) + ' replaced</span>'; }).join('') + (r.flags.length ? r.flags.map(function (f) { return '<span class="status ' + (f[0] === 'red' ? 'red' : 'amber') + '">' + esc(f[1].split(':')[0]) + '</span>'; }).join('') : r.n ? '<span class="status green">' + (r.skipped.length || r.put.length ? 'The rest within limits' : 'Within limits') + '</span>' : '') + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<ul class="tb-follow">' + (retq ? '<li>Re-torque check booked for ' + retq + ' ' + plural(retq, 'wheel') + ': after 30 min standing or 25 to 50 miles</li>' : '') + (align ? '<li>Laser wheel alignment offered for ' + align + ' ' + plural(align, 'vehicle') + ', added to the job</li>' : '') + '<li>Readings go to the ' + esc(c.name) + ' portal and its monthly compliance report</li></ul>' +
      '<label class="tb-signer" for="tbSigner">Signed for by<input class="input" id="tbSigner" autocomplete="off" placeholder="Driver or yard manager" value="' + esc(FIT.signer) + '"></label>' +
      '<div class="tb-pad"><canvas id="tbPad" aria-label="Signature pad: sign with a finger" role="img"></canvas><button class="btn small" id="tbClear">Clear</button><span class="tb-padh">Sign here</span></div>' +
      '<button class="btn primary tb-big" id="tbDone">Complete and sign off</button><p class="tb-padnote">Signing creates the compliance record for this visit, linked to the one before it so any later change shows.</p></section>';
    $('#tbBack').addEventListener('click', function () { FIT.step = 'inspect'; draw(); });
    $('#tbSigner').addEventListener('input', function (e) { FIT.signer = e.target.value; });
    var cv = $('#tbPad'), ctx = cv.getContext('2d'), dpr = window.devicePixelRatio || 1, drawn = false;
    var r0 = cv.getBoundingClientRect(); cv.width = r0.width * dpr; cv.height = r0.height * dpr; ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#141517';
    var down = false, pt = function (e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', function (e) { down = true; cv.setPointerCapture(e.pointerId); var p = pt(e); ctx.beginPath(); ctx.moveTo(p[0], p[1]); });
    cv.addEventListener('pointermove', function (e) { if (!down) return; var p = pt(e); ctx.lineTo(p[0], p[1]); ctx.stroke(); drawn = true; cv.parentNode.classList.add('is-signed'); });
    cv.addEventListener('pointerup', function () { down = false; });
    $('#tbClear').addEventListener('click', function () { ctx.clearRect(0, 0, cv.width, cv.height); drawn = false; cv.parentNode.classList.remove('is-signed'); });
    $('#tbDone').addEventListener('click', function () {
      if (!FIT.signer.trim()) { $('#tbSigner').focus(); $('#tbSigner').setAttribute('aria-invalid', 'true'); return; }
      var prev = (Object.keys(FIT.records).map(function (k) { return FIT.records[k]; }).sort(function (x, y) { return x.at < y.at ? 1 : -1; })[0] || {}).hash || sha256('CAIRN|' + FIT.fitter + '|' + D.meta.today);
      var payload = rows.map(function (r) { return r.a.ident + ':' + (r.meter.unread ? 'meter not read' : r.meter.use || 'no meter') + ':' + r.a.tyreIds.map(function (id) { var e = edits(D.tyreById[id]); return e.skip ? 'not checked, ' + e.skip : e.tread.join('/') + 'mm,' + e.psi + 'psi found,' + e.set + ' set' + (e.src === 'tpms' ? '(TPMS)' : '') + ',' + e.cond + ',' + e.dot; }).join(';'); }).join('|');
      var hash = sha256(prev + '|' + j.id + '|' + FIT.signer + '|' + (drawn ? 'signed' : 'name') + '|' + payload);
      var at = new Date().toISOString();
      FIT.records[j.id] = { hash: hash, prev: prev, at: at, signer: FIT.signer.trim() };
      j.assets.forEach(function (a) { queueVehicle(j, a, hash); });
      FIT.done[j.id] = at; saveFit();
      FIT.flash = 'Signed off by ' + FIT.signer.trim() + '. Record ' + fpShort(hash) + (INSP.offline ? ' saved on this device: it syncs when you are back in signal.' : ' synced.');
      FIT.signer = ''; FIT.step = 'jobs'; FIT.job = null; FIT.tab = 'jobs';
      draw(); window.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
    });
  }

  function draw() {
    bar(); netState();
    if (FIT.step === 'safety') drawSafety();
    else if (FIT.step === 'inspect') drawInspect();
    else if (FIT.step === 'sign') drawSign();
    else drawJobs();
  }
  function onNet() { INSP.offline = !navigator.onLine; if (!INSP.offline) { var qq = inspQueue(); qq.forEach(function (x) { x.pending = false; }); setQueue(qq); } if ($('#tb')) draw(); }
  window.addEventListener('online', onNet); window.addEventListener('offline', onNet);
  LEAVE = function () { window.removeEventListener('online', onNet); window.removeEventListener('offline', onNet); setTimeout(netState, 0); if (routeMap.fm) { routeMap.fm.destroy(); routeMap.fm = null; } };
  draw();
};

