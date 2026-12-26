/* ======================================================================
   VIEW: Overview, and the walkthrough
   The Live Operations map, with today's runs lit along the real roads and what needs doing now pinging red. Scrolling comes down to the yard at Invergordon,
   where one vehicle stands and four short chapters say what the software does for it.
   ====================================================================== */
VIEWS.pitch = function (el) {
  var O = OPS.get(), PL = PLAN.get(), now = crNow(), c1 = D.clientById['C001'], assets = c1.assetIds.map(function (id) { return D.assetById[id]; }), risk = FC.atRisk(assets, 30);
  var out = O.vans.filter(function (v) { return OPS.vanAt(v, now).state !== 'yard'; }).length, call = O.openCall;
  var planned = D.jobs.filter(function (j) { return j.kind === 'planned'; }).length, share = Math.round(planned / (planned + D.callouts.length) * 100);
  var jv = assets.slice().sort(function (x, y) { return FC.asset(y.id).score - FC.asset(x.id).score; })[0], wt = v3Worst(jv), f = FC.tyre(wt);
  var pr = D.prospects[0], SV = savingsCalc(SAV_DEFAULT).T, pic = innerWidth < 768 ? 'ops-p' : 'ops';
  var due = f.p50 <= 0 ? 'This one is due now.' : 'This one has ' + daysTxt(f.p50) + ' left.';
  var CH = [
    { t: 'We read your history before we meet.', s: 'Cars, vans, lorries and trailers have a public test record. It shows past tyre advisories, yearly mileage and the next test date, so the first conversation starts with your vehicles.', a: '#/check', l: 'Open Fleet Assessment', v: 'nearside', ty: null },
    { t: 'Every tyre, counted down.', s: due + ' ' + (risk.tyres ? 'Changed on a planned visit with ' + (risk.tyres > 1 ? 'the ' + (risk.tyres - 1) + ' other' + (risk.tyres > 2 ? 's' : '') + ' due, the bill is ' + fmtGBP(risk.rows.reduce(function (s2, r) { return s2 + r.tyreCost; }, 0)) : 'the rest, the bill is small') + '. If they all failed on the road, about ' + fmtGBP(risk.total) + '.' : ''), a: '#/portal', l: 'Open Fleet Portal', v: /NS/.test(D.tyreById[wt].pos) ? 'nearside' : 'offside', ty: wt },
    { t: 'One report that proves it.', s: 'Tread, pressure, tyre age and torque for every vehicle, every month. Each record is linked to the one before it, so any later change shows. Aligned with DVSA guidance.', a: '#/portal?report=1', l: 'See a monthly report', v: 'rear', ty: null },
    { t: 'The bill, before you sign.', s: 'For an example fleet of 22, a managed contract comes out ' + fmtGBP(SV.saved) + ' a year below paying as you go. Put in your own fleet and change any figure.', a: '#/savings', l: 'Open Savings Forecast', v: 'front', ty: null }
  ];
  /* what needs doing now: the caller waiting, then every vehicle that should not be on the road */
  var asg = call && callAssign()[call.id], cAt = call ? call.asset : null, reds = FACTS.redAssets.filter(function (a) { return !cAt || a.id !== cAt.id; }), saved = PL.runs.reduce(function (s2, r) { return s2 + r.savedMi; }, 0), town = function (a) { return D.clientById[a.clientId].town; };
  var NOW = (call ? [{ id: 'call', a: cAt, t: town(cAt), s: call.problem.split(',')[0] + (asg ? ', ' + O.vans.filter(function (v) { return v.id === asg; })[0].name + ' sent' : ', waiting since ' + hm(call.time)), h: '#/map' }] : []).concat(reds.map(function (a) { return { id: a.id, a: a, t: town(a), s: ISSUE[worstOf(a.id).key].short, h: '#/map?v=' + a.id }; }));
  var when = CLOCK.live ? 'Right now' : (CLOCK.opsDay === TODAY ? 'Today' : dayName(CLOCK.opsDay)) + ', ' + hm(now);
  var panel = '<aside class="ov-now w-glass" aria-labelledby="ovNowH"><div class="ov-now-h"><h2 id="ovNowH">' + when + '</h2><p>' + (CLOCK.live ? '' : 'Now ') + '<span id="pnClock">' + hm(CLOCK.min) + '</span>, ' + dayName(TODAY) + '</p></div><p class="ov-now-s">' + (out ? n(out) + ' ' + plural(out, 'van') + ' on the road' : 'Every van is in the yard') + (saved >= 1 ? ', and ' + n(saved) + ' miles saved by sharing runs.' : '.') + '</p><p class="ov-now-p">' + n(out) + ' ' + plural(out, 'van') + ' out' + (call && !asg ? ', 1 callout waiting' : '') + ', ' + n(reds.length) + ' ' + plural(reds.length, 'vehicle') + ' to act on now</p>' +
    (NOW.length ? '<ul>' + NOW.slice(0, 3).map(function (x) { return '<li><a href="' + x.h + '" data-ping="' + x.id + '"><i aria-hidden="true"></i><span><b>' + esc(x.t) + '</b>' + esc(x.s) + '</span></a></li>'; }).join('') + '</ul>' : '<p class="ov-now-ok">Nothing needs acting on.</p>') +
    '<a class="ov-now-go" href="#/map">Open Live Operations<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></aside>';
  var ROWS = [['#/map', 'Live Operations', out && CLOCK.live ? out + ' of ' + O.vans.length + ' ' + plural(O.vans.length, 'van') + ' out now' : PL.runs.length + ' ' + plural(PL.runs.length, 'run') + ' ' + CLOCK.word], ['#/inspect', 'Inspections', 'Works with no signal'], ['#/triage', 'Callout Dispatch', call ? 'One caller on the 24/7 line' : 'No callout waiting'], ['#/dashboard', 'Performance', share + '% of jobs planned']];
  el.innerHTML = '<div class="world ov"><div class="ov-stage"><div class="ov-yard" aria-hidden="true"><div class="w-pic" data-pic="yard"></div><div class="v3-stage" id="pjStage"><div class="v3-wait">' + vehStill(jv) + '</div></div><div class="w-veil"></div></div>' +
      '<div class="ov-land" id="ovLand" aria-hidden="true"><div class="w-pic" data-pic="ops"></div><canvas id="ovLights"></canvas></div>' +
      '<section class="ov-hero w-in" aria-labelledby="ovH"><div class="ov-live" id="ovLive"></div><div class="ov-copy"><h1 class="w-h1" id="ovH">Your fleet’s tyres, in sixty seconds.</h1>' +
        '<p class="w-sub">Type a registration. We show which tyres need attention, when the tests fall due and what waiting would cost.</p>' +
        '<form class="ov-reg" id="ovReg" novalidate><label class="sr-only" for="ovIn">Registration</label><input id="ovIn" value="' + esc(pr.vehicles[0].reg) + '" maxlength="60" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"><button class="w-go" type="submit">Check this fleet</button></form>' +
        '<div class="ov-alt"><span>A sample registration. Any other works once the DVSA link is live.</span><button type="button" class="w-link" id="phTour">Start the walkthrough</button></div></div>' +
        '<p class="ov-here" id="ovBase"><b>Workshop</b></p>' +
        '<p class="ov-proof"><b>' + D.clients.length + ' Highland fleets</b>, ' + n(D.assets.length) + ' vehicles, and ' + share + '% of the work planned before anything failed.<span>The lines are today’s runs on the real roads. Every client, vehicle and figure here is sample data.</span></p>' + panel + '</section></div>' +
    '<div class="ov-flow"><div class="ov-gap" aria-hidden="true"></div>' +
      CH.map(function (c, i) { return '<section class="ov-ch w-in" data-ch="' + i + '"><div><h2 class="w-h1">' + esc(c.t) + '</h2><p class="w-sub">' + esc(c.s) + '</p><a class="w-btn" href="' + c.a + '">' + c.l + '</a></div></section>'; }).join('') +
      '<section class="ov-ops"><div class="w-pic" data-pic="west"></div><div class="w-veil"></div><div class="w-in"><h2 class="w-h1">And the people who turn up.</h2><nav class="ov-rows" aria-label="Operations">' +
        ROWS.map(function (r) { return '<a href="' + r[0] + '"><b>' + r[1] + '</b><span>' + esc(r[2]) + '</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>'; }).join('') + '</nav>' +
        '<div class="ov-end"><a class="w-go" href="#/check">Check a fleet now</a><p>Or ring the 24/7 line on <a href="tel:+447700900118">07700 900118</a>. A sample number.</p></div>' +
        '<p class="w-note ov-src">Pictures drawn from real land and height data: contains modified Copernicus Sentinel data and ESA WorldCover. Hills are drawn taller than life.</p></div></section></div></div>';
  $('#phTour').addEventListener('click', function () { presenter(0); });
  $('#ovReg').addEventListener('submit', function (e) { e.preventDefault(); checkFrom($('#ovIn').value); });
  $('#ovIn').addEventListener('focus', function () { this.select(); });
  CLOCK.on = function () { var pc = $('#pnClock'); if (pc) pc.textContent = hm(CLOCK.min); };

  /* everything at its true place on the picture: the runs along their real roads, every vehicle that has something to plan, and what needs doing now */
  var land = $('#ovLand', el), cv = $('#ovLights', el), live = $('#ovLive', el), here = $('#ovBase', el), alive = true, lit = 0, dots = [], ways = [], base = null, W = 0, H = 0, runs = [], q0 = 0;
  function spot(lon, lat) { return worldAt(pic, lon, lat, W, H, 0); }
  /* a road as points on the picture, a pixel or more apart, with the distance along it */
  function trace(line) {
    var p = [], L = 0; line.forEach(function (c) { var q = spot(c[0], c[1]); if (!q) return; var l = p[p.length - 1], d = l ? Math.hypot(q.x - l.x, q.y - l.y) : 0; if (l && d < 1.2) return; L += d; p.push({ x: q.x, y: q.y, d: L }); });
    return p.length > 1 ? { p: p, L: L } : null;
  }
  function along(w, d) { var p = w.p, a = 0, b = p.length - 1; while (b - a > 1) { var m = (a + b) >> 1; if (p[m].d <= d) a = m; else b = m; } var k = Math.max(0, Math.min(1, (d - p[a].d) / Math.max(0.01, p[b].d - p[a].d))); return [p[a].x + (p[b].x - p[a].x) * k, p[a].y + (p[b].y - p[a].y) * k]; }
  function box(e, m) { return { x: e.offsetLeft - m, y: e.offsetTop - m, w: e.offsetWidth + m * 2, h: e.offsetHeight + m * 2 }; }
  function place() {
    pic = innerWidth < 768 ? 'ops-p' : 'ops'; W = land.offsetWidth; H = land.offsetHeight; base = spot(D.base.lon, D.base.lat);
    land.style.transformOrigin = base.x + 'px ' + base.y + 'px'; here.style.transform = 'translate(' + Math.round(base.x) + 'px,' + Math.round(base.y) + 'px)';
    ways = O.vans.map(function (v) { var l = OPS.path(v); return l && trace(l); }).filter(Boolean);
    var red = null; if (call && ROAD_IN) { var S = OPS.suggest(call, call.dispatched), x = S.filter(function (k) { return k.v.id === asg; })[0] || S[0], c = x && wayCoords(x); red = c && c.length > 1 ? trace(c) : null; if (red) red.red = true; }
    if (red) ways.push(red);
    var wide = W >= 1000, cb = $('.ov-copy', el), copy = { x: cb.offsetLeft - 14, y: cb.offsetTop - 10, w: Math.min(cb.offsetWidth, 640) + 28, h: cb.offsetHeight + 14 }, taken = [copy, box($('.ov-now', el), 10), box($('.ov-proof', el), 4)].filter(function (q) { return q.w > 40; }), inside = function (x, y) { return taken.some(function (q) { return x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h; }); };
    dots = D.assets.map(function (a) { var q = spot(a.lon, a.lat), lv = levelOf(a.id); if (!q || lv === 'red' || q.x < 0 || q.x > W || q.y < 0 || q.y > H || inside(q.x, q.y)) return null; return { x: q.x, y: q.y, am: lv === 'amber' && FC.asset(a.id).worst && !FC.asset(a.id).worst.none && FC.asset(a.id).worst.p50 <= 14, k: Math.hypot(q.x - base.x, q.y - base.y) }; }).filter(Boolean);
    here.hidden = inside(base.x + 60, base.y - 76);
    /* the pings, each with its place name where there is room for it */
    var names = wide ? [{ x: base.x + 9, y: base.y - 88, w: 112, h: 24 }, { x: base.x - 3, y: base.y - 78, w: 6, h: 66 }] : [];
    live.innerHTML = NOW.map(function (x, i) {
      var q = spot(x.a.lon, x.a.lat); if (!q || q.x < 12 || q.x > W - 12 || q.y < 60 || q.y > H - 12 || inside(q.x, q.y)) return '';
      var w = Math.max(x.t.length, wide ? x.s.length * 0.86 : 0) * 7.1 + 3, h = wide ? 40 : 20, free = function (bx) { return bx.x > 8 && bx.x + bx.w < W - 8 && bx.y > 66 && !taken.concat(names).some(function (r) { return bx.x < r.x + r.w && bx.x + bx.w > r.x && bx.y < r.y + r.h && bx.y + bx.h > r.y; }); };
      var side = [['r', { x: q.x + 18, y: q.y - h / 2, w: w, h: h }], ['l', { x: q.x - 18 - w, y: q.y - h / 2, w: w, h: h }], ['t', { x: q.x - 44, y: q.y - 20 - h, w: w, h: h }], ['b', { x: q.x - 10, y: q.y + 18, w: w, h: h }]].filter(function (o) { return free(o[1]); })[0];
      if (side) names.push(side[1]); names.push({ x: q.x - 16, y: q.y - 16, w: 32, h: 32 });
      return '<a class="ov-ping" href="' + x.h + '" tabindex="-1" aria-hidden="true" data-ping="' + x.id + '" data-side="' + (side ? side[0] : '') + '" style="transform:translate(' + q.x.toFixed(1) + 'px,' + q.y.toFixed(1) + 'px);--d:' + (i * 520) + 'ms"><i></i><i></i>' + (side ? '<span><b>' + esc(x.t) + '</b>' + (wide ? esc(x.s) : '') + '</span>' : '') + '</a>';
    }).join('') + (REDUCED ? '' : ways.map(function (w) { return '<div class="ov-run' + (w.red ? ' is-red' : '') + '">' + new Array(10).join('<i></i>') + '</div>'; }).join(''));
    runs = $all('.ov-run', live).map(function (e, i) { return { w: ways[i], el: $all('i', e), off: i * 0.31 }; });
    draw(lit);
  }
  function draw(t) {
    lit = t; var d = Math.min(2, window.devicePixelRatio || 1); if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    var g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round'; g.globalCompositeOperation = 'lighter';
    var small = W < 768 ? 0.8 : W > 1700 ? 1.25 : 1, far = t * 1.25 * W;
    dots.forEach(function (q) { var a = Math.max(0, Math.min(1, (far - q.k) / 120)); if (!a) return; if (q.am) { var r = 9 * small, gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, r); gr.addColorStop(0, 'rgba(255,176,60,' + 0.5 * a + ')'); gr.addColorStop(1, 'rgba(255,150,40,0)'); g.fillStyle = gr; g.fillRect(q.x - r, q.y - r, r * 2, r * 2); g.fillStyle = 'rgba(255,190,84,' + a + ')'; } else g.fillStyle = 'rgba(216,223,240,' + 0.42 * a + ')'; g.beginPath(); g.arc(q.x, q.y, (q.am ? 1.9 : 1.1) * small, 0, 7); g.fill(); });
    ways.forEach(function (w) {
      var end = w.L * t, c = w.red ? '43,89,255' : '176,216,240'; if (end < 1) return;
      [[13, 0.07], [6.5, 0.16], [3, 0.42], [1.35, 1]].forEach(function (s2, i) { g.strokeStyle = i === 3 ? (w.red ? 'rgba(226,233,255,1)' : 'rgba(244,250,253,.95)') : 'rgba(' + c + ',' + s2[1] * (w.red ? 1.5 : 1) + ')'; g.lineWidth = s2[0] * small; g.beginPath(); for (var k = 0; k < w.p.length && w.p[k].d <= end; k++) { if (k) g.lineTo(w.p[k].x, w.p[k].y); else g.moveTo(w.p[k].x, w.p[k].y); } g.stroke(); });
    });
  }
  /* one light runs each road, out and home again. Only these few dots move; the picture and the lines are never drawn twice. */
  function runOn(t) {
    q0 = 0; if (!alive || REDUCED || !runs.length || lit < 1 || document.hidden || scrollY > H * 0.5) return;
    runs.forEach(function (r) { var len = r.w.L, sp = Math.max(46, Math.min(84, len / 9)), d = ((t / 1000 * sp) + r.off * len) % (len + 120); r.el.forEach(function (e, i) { var x = d - i * 5.5, on = x >= 0 && x <= len, p = on ? along(r.w, x) : null; e.style.opacity = on ? (1 - i / 9).toFixed(2) : 0; if (on) e.style.transform = 'translate3d(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px,0) scale(' + (1 - i * 0.075).toFixed(2) + ')'; }); });
    q0 = requestAnimationFrame(runOn);
  }
  function runGo() { if (!q0 && alive) q0 = requestAnimationFrame(runOn); }
  var ROAD_IN = false, first = el.classList.contains('enter') && !REDUCED;
  function begin() {
    if (!alive) return; ROAD_IN = true; place();
    if (!first) { draw(1); live.classList.add('is-on'); runGo(); return; }
    var t0 = performance.now(), step = function (t) { if (!alive) return; var k = Math.min(1, Math.max(0, (t - t0) / 1600)); draw(1 - Math.pow(1 - k, 2)); if (k < 1) requestAnimationFrame(step); else runGo(); }; live.classList.add('is-on'); requestAnimationFrame(step);
  }
  place(); ROAD.load().then(begin, begin);
  document.addEventListener('visibilitychange', runGo);
  var onSize = function () { place(); }; addEventListener('resize', onSize);
  /* the fall to the yard follows the scroll. Browsers with scroll timelines do it off the main thread (CSS); others get the same thing from here. */
  var fall = null, css = window.CSS && CSS.supports && CSS.supports('animation-timeline: scroll()');
  function follow() { fall = null; $('.ov-stage', el).style.setProperty('--p', Math.max(0, Math.min(1, scrollY / (innerHeight * 0.95))).toFixed(4)); }
  var onFall = function () { runGo(); if (!fall) fall = requestAnimationFrame(follow); if (scrollY > 40 && !asked) load(); };
  if (!css) $('.ov-stage', el).classList.add('by-js');
  addEventListener('scroll', onFall, { passive: true }); if (!css) follow();

  /* the vehicle: a still at first, the 3D one once the reader starts to scroll. Each chapter turns it to face its own point. */
  var stage = $('#pjStage', el), api = null, asked = false, at = -1;
  function load() {
    if (asked || !alive) return; asked = true;
    v3Ready(still).then(function (m) { return new Promise(function (k) { still(function () { k(m); }); }); }).then(function (m) {
      if (!alive || !m.webglOK()) return;
      api = v3Mount(m, stage, { yard: true, baseX: function () { return innerWidth >= 1000 ? 0.17 : 0; }, baseY: function () { return innerWidth < 1000 ? 0.06 : -0.05; }, room: function () { return innerWidth < 1000 ? 1.05 : 0.56; }, still: true, onSelect: function () {}, onFail: function () { if (api) { try { api.destroy(); } catch {} api = null; } } });
      api.load({ type: jv.type, colors: V3COL, paint: livery(jv.clientId)[1], selected: null, view: 'nearside', tyres: jv.tyreIds.map(function (id) { var x = D.tyreById[id]; return { id: id, axle: x.axle, side: /NS/.test(x.pos) ? 1 : -1, slot: tyreSlot(x), size: x.size, level: 'none' }; }) }, false);
      if (at >= 0) turn(at);
    }).catch(function () {});
  }
  function turn(i) { at = i; if (!api) return; api.view(CH[i].v); api.select(CH[i].ty); }
  var io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { var i = +e.target.getAttribute('data-ch'); if (i !== at) turn(i); } }); }, { rootMargin: '-45% 0px -45% 0px' }) : null;
  if (io) $all('.ov-ch', el).forEach(function (x) { io.observe(x); });
  if (scrollY > 40) load();
  var prevLeave = LEAVE;
  LEAVE = function () { alive = false; if (io) io.disconnect(); removeEventListener('scroll', onFall); removeEventListener('resize', onSize); document.removeEventListener('visibilitychange', runGo); if (api) { api.destroy(); api = null; } if (prevLeave) prevLeave(); };
};
/* from the number plate on the Overview straight into the check: a sample registration brings its whole fleet */
function checkFrom(text) {
  var regs = text.split(/[\n,;]+/).map(function (r) { return r.trim().toUpperCase(); }).filter(Boolean), hit = null;
  regs.some(function (r) { var k = r.replace(/\s+/g, ''); return D.prospects.some(function (p) { if (p.vehicles.some(function (v) { return v.reg.replace(/\s+/g, '') === k; })) { hit = p; return true; } return false; }); });
  CHECK.ran = false; CHECK.go = true;
  if (hit && regs.length === 1) { CHECK.pid = hit.id; CHECK.regs = ''; } else if (regs.length) { CHECK.regs = regs.join('\n'); CHECK.name = hit ? hit.name : 'Your fleet'; } else { CHECK.regs = ''; }
  location.hash = '#/check';
}

var PRES = { on: false, i: 0 };
var SAV_RESET = 0;
var PRES_STEPS = [
  { h: '#/pitch', t: 'Every tyre, before it becomes a problem', s: 'TyrelogIQ counts down every tyre on the fleet, plans the visits and keeps the proof.' },
  { h: '#/check', t: 'Start with your own vehicles', s: 'Give us your registrations. We read the public test history and show what it says about your tyres, before we have even met.', act: function () { var b = $('#ckRun'); if (b) b.click(); } },
  { h: '#/check', t: 'This is what you would log into tomorrow', s: 'Set up from your registrations in under a minute. The first inspection fills in every tyre.', act: function (live) { if (!CHECK.ran) { var b = $('#ckRun'); if (b) b.click(); } var n = 0; (function look() { if (!live()) return; var p = $('#ckPortal'); if (p) p.click(); else if (n++ < 90) setTimeout(look, 150); })(); } },
  { h: '#/portal?report=1', t: 'Proof for your records', s: 'Your monthly compliance report. Every record is linked to the one before it, so any later change shows. Aligned with DVSA guidance.', act: function () { var b = $('#repVerify'); if (b) b.click(); } },
  { h: '#/map', t: 'Planned runs, however far out', s: 'Every client vehicle across the Highlands. Remote jobs share a planned run instead of waiting for a breakdown.', act: function (live) { var b = $('[data-tab=runs]'); if (b) setTimeout(function () { if (live() && b.isConnected) b.click(); }, 900); } },
  { h: '#/triage', t: 'Every callout, matched to the right van', s: 'Fixed safety rules come first. Then every van is timed to the vehicle on real roads, and one tap sends the job to the technician\'s tablet.' },
  { h: '#/savings', t: 'What it is worth to you', s: 'Put in your own fleet and figures. This is the yearly saving from planned tyre care.' },
  /* the tour ends on what waiting costs: the figure a fleet manager takes away from the meeting */
  { h: '#/portal', t: 'What waiting would cost', s: 'Every tyre counted down, and what doing nothing would cost this month against changing the same tyres on a planned visit. Every figure behind it is yours to change.' }
];
function presenter(i) {
  var to = Math.max(0, Math.min(PRES_STEPS.length - 1, i)); PRES.cam = PRES.on && to !== PRES.i ? (to > PRES.i ? 'fwd' : 'back') : null;
  PRES.on = true; PRES.i = to;
  var st = PRES_STEPS[PRES.i], last = PRES.i === PRES_STEPS.length - 1;
  var dlg = $('#sheetDialog'); if (dlg && dlg.open) dlg.close();
  /* like a film: the menu goes, the scene has the whole screen, and the words sit in the letterbox bar underneath, covering nothing.
     The bar is drawn first, so each scene is laid out for the room that is left. */
  var bar = $('#presBar'), chev = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="' + d + '"/></svg>'; };
  if (!bar) { bar = document.createElement('div'); bar.id = 'presBar'; bar.className = 'pres'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Guided walkthrough'); document.body.appendChild(bar); PRES.bar = bar; }
  PRES.focus = bar.contains(document.activeElement);
  bar.innerHTML = '<div class="pres-steps">' + PRES_STEPS.map(function (x, k) { return '<button type="button" data-ps="' + k + '"' + (k === PRES.i ? ' aria-current="step"' : '') + (k < PRES.i ? ' class="done"' : '') + ' aria-label="Step ' + (k + 1) + ': ' + esc(x.t) + '" title="' + esc(x.t) + '"></button>'; }).join('') + '</div>' +
    '<div class="pres-say" role="status"><p class="pres-t">' + esc(st.t) + '</p><p class="pres-s">' + esc(st.s) + '</p></div>' +
    '<div class="pres-ctl"><button type="button" class="iconbtn" id="pbPrev" aria-label="Previous step"' + (PRES.i ? '' : ' disabled') + '>' + chev('m15 6-6 6 6 6') + '</button><button type="button" class="w-go" id="pbNext" aria-label="' + (last ? 'Finish the walkthrough' : 'Next step') + '">' + (last ? 'Finish' : 'Next') + '</button>' +
    '<button type="button" class="iconbtn full" id="pbFull" aria-label="Full screen">' + chev('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5') + '</button><button type="button" class="iconbtn" id="pbExit" aria-label="End the walkthrough">' + chev('M6 6l12 12M18 6 6 18') + '</button></div>';
  $('#pbPrev').onclick = function () { presenter(PRES.i - 1); };
  $('#pbNext').onclick = function () { if (last) endPresenter(); else presenter(PRES.i + 1); };
  $('#pbExit').onclick = endPresenter;
  $('#pbFull').onclick = function () { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {}); } catch {} };
  $all('[data-ps]', bar).forEach(function (b) { b.onclick = function () { presenter(+b.getAttribute('data-ps')); }; });
  document.body.classList.add('presenting'); presPlace(); document.body.style.setProperty('--pres-h', bar.offsetHeight + 'px');
  if (location.hash !== st.h) location.hash = st.h; else route();
  if (PRES.focus) { PRES.focus = false; $('#pbNext').focus({ preventScroll: true }); }
  clearTimeout(PRES.t); var gen = PRES.gen = (PRES.gen || 0) + 1, live = function () { return PRES.on && PRES.gen === gen; };
  if (st.act) PRES.t = setTimeout(function () { if (live()) st.act(live); }, REDUCED ? 30 : 450);
}
/* a document open over the page covers everything else, so the bar comes forward with it: Next is never out of reach */
function presPlace() { var bar = PRES.bar; if (!PRES.on || !bar) return; var to = $('dialog[open]') || document.body; if (bar.parentNode !== to) to.appendChild(bar); }
addEventListener('resize', function () { if (PRES.on && PRES.bar) document.body.style.setProperty('--pres-h', PRES.bar.offsetHeight + 'px'); });
document.addEventListener('close', function () { setTimeout(presPlace, 0); }, true);
document.addEventListener('click', function () { if (PRES.on) setTimeout(function () { if (PRES.bar && !PRES.bar.isConnected) presPlace(); }, 0); });
new MutationObserver(function () { if (PRES.on) presPlace(); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
function endPresenter() { PRES.on = false; clearTimeout(PRES.t); var b = $('#presBar'); if (b) b.remove(); PRES.bar = null; document.body.classList.remove('presenting'); document.body.style.removeProperty('--pres-h'); try { if (document.fullscreenElement) document.exitFullscreen(); } catch {} dispatchEvent(new Event('resize')); }
document.addEventListener('keydown', function (e) {
  if (!PRES.on || e.target.closest('input, textarea, select')) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); presenter(PRES.i + 1); }
  if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); presenter(PRES.i - 1); }
  if (e.key === 'Escape' && !$('dialog[open]')) endPresenter();
});

