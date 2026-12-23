/* ======================================================================
   VIEW: Overview, and the walkthrough
   First light over the Highlands with every client a light on the land. Scrolling comes down to the yard at Invergordon,
   where one vehicle stands and four short chapters say what HTS does for it.
   ====================================================================== */
VIEWS.pitch = function (el) {
  var O = OPS.get(), PL = PLAN.get(), now = crNow(), c1 = D.clientById['C001'], assets = c1.assetIds.map(function (id) { return D.assetById[id]; }), risk = FC.atRisk(assets, 30);
  var out = O.vans.filter(function (v) { return OPS.vanAt(v, now).state !== 'yard'; }).length, call = O.openCall;
  var planned = D.jobs.filter(function (j) { return j.kind === 'planned'; }).length, share = Math.round(planned / (planned + D.callouts.length) * 100);
  var jv = assets.slice().sort(function (x, y) { return FC.asset(y.id).score - FC.asset(x.id).score; })[0], wt = v3Worst(jv), f = FC.tyre(wt);
  var pr = D.prospects[0], SV = savingsCalc(SAV_DEFAULT).T, phone = innerWidth < 768, pic = phone ? 'dawn-p' : 'dawn';
  var due = f.p50 <= 0 ? 'This one is due now.' : 'This one has ' + daysTxt(f.p50) + ' left.';
  var CH = [
    { t: 'We read your history before we meet.', s: 'Every registration has a public test record. It shows past tyre advisories, yearly mileage and the next test date, so the first conversation starts with your vehicles.', a: '#/check', l: 'Open Fleet Assessment', v: 'nearside', ty: null },
    { t: 'Every tyre, counted down.', s: due + ' ' + (risk.tyres ? 'Changed on a planned visit with ' + (risk.tyres > 1 ? 'the ' + (risk.tyres - 1) + ' other' + (risk.tyres > 2 ? 's' : '') + ' due, the bill is ' + fmtGBP(risk.rows.reduce(function (s2, r) { return s2 + r.tyreCost; }, 0)) : 'the rest, the bill is small') + '. Left to fail on the road, about ' + fmtGBP(risk.total) + '.' : ''), a: '#/portal', l: 'Open Fleet Portal', v: /NS/.test(D.tyreById[wt].pos) ? 'nearside' : 'offside', ty: wt },
    { t: 'One report that proves it.', s: 'Tread, pressure, tyre age and torque for every vehicle, every month. Each record is linked to the one before it, so any later change shows. Aligned with DVSA guidance.', a: '#/portal?report=1', l: 'See a monthly report', v: 'rear', ty: null },
    { t: 'The bill, before you sign.', s: 'For an example fleet of 22, a managed contract comes out ' + fmtGBP(SV.saved) + ' a year below paying as you go. Put in your own fleet and change any figure.', a: '#/savings', l: 'Open Savings Forecast', v: 'front', ty: null }
  ];
  var ROWS = [['#/map', 'Live Operations', out ? out + ' of ' + O.fitters.length + ' vans out now' : PL.runs.length + ' ' + plural(PL.runs.length, 'run') + ' ' + CLOCK.word], ['#/inspect', 'Inspections', 'Works with no signal'], ['#/triage', 'Callout Dispatch', call ? 'One caller on the 24/7 line' : 'No callout waiting'], ['#/dashboard', 'Performance', share + '% of jobs planned']];
  el.innerHTML = '<div class="world ov"><div class="ov-stage"><div class="ov-yard" aria-hidden="true"><div class="w-pic" data-pic="yard"></div><div class="v3-stage" id="pjStage"><div class="v3-wait">' + vehStill(jv) + '</div></div><div class="w-veil"></div></div>' +
      '<div class="ov-land" id="ovLand" aria-hidden="true"><div class="w-pic" data-pic="dawn"></div><canvas id="ovLights"></canvas></div>' +
      '<section class="ov-hero w-in" aria-labelledby="ovH"><div class="ov-copy"><h1 class="w-h1" id="ovH">Your fleet\'s tyres, in sixty seconds.</h1>' +
        '<p class="w-sub">Type a registration. We show which tyres need attention, when the tests fall due and what waiting would cost.</p>' +
        '<form class="ov-reg" id="ovReg" novalidate><label class="sr-only" for="ovIn">Registration</label><input id="ovIn" value="' + esc(pr.vehicles[0].reg) + '" maxlength="60" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"><button class="w-go" type="submit">Check this fleet</button></form>' +
        '<div class="ov-alt"><span>A sample registration. Any other works once HTS is live with the DVSA.</span><button type="button" class="w-link" id="phTour">Start the walkthrough</button></div></div>' +
        '<p class="ov-here" id="ovHere"><b>HTS, Invergordon</b><span><span id="pnClock">' + hm(CLOCK.min) + '</span>, ' + dayName(TODAY) + '</span></p>' +
        '<p class="ov-proof"><b>' + D.clients.length + ' Highland fleets</b>, ' + n(D.assets.length) + ' vehicles, and ' + share + '% of the work planned before anything failed.<span>Each light is a vehicle HTS looks after. Every client, vehicle and figure here is sample data.</span></p></section></div>' +
    '<div class="ov-flow"><div class="ov-gap" aria-hidden="true"></div>' +
      CH.map(function (c, i) { return '<section class="ov-ch w-in" data-ch="' + i + '"><div><h2 class="w-h1">' + esc(c.t) + '</h2><p class="w-sub">' + esc(c.s) + '</p><a class="w-btn" href="' + c.a + '">' + c.l + '</a></div></section>'; }).join('') +
      '<section class="ov-ops"><div class="w-pic" data-pic="west"></div><div class="w-veil"></div><div class="w-in"><h2 class="w-h1">And the people who turn up.</h2><nav class="ov-rows" aria-label="HTS operations">' +
        ROWS.map(function (r) { return '<a href="' + r[0] + '"><b>' + r[1] + '</b><span>' + esc(r[2]) + '</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>'; }).join('') + '</nav>' +
        '<div class="ov-end"><a class="w-go" href="#/check">Check a fleet now</a><p>Or ring the 24/7 line on <a href="tel:+447517278416">07517 278416</a>. HTS, Unit 2b, Inverbreakie, Invergordon.</p></div>' +
        '<p class="w-note ov-src">Pictures drawn from real land and height data: contains modified Copernicus Sentinel data and ESA WorldCover. Hills are drawn taller than life.</p></div></section></div></div>';
  $('#phTour').addEventListener('click', function () { presenter(0); });
  $('#ovReg').addEventListener('submit', function (e) { e.preventDefault(); checkFrom($('#ovIn').value); });
  $('#ovIn').addEventListener('focus', function () { this.select(); });
  CLOCK.on = function () { var pc = $('#pnClock'); if (pc) pc.textContent = hm(CLOCK.min); };

  /* every client at its true place on the picture; they come on outwards from Invergordon, once */
  var land = $('#ovLand', el), cv = $('#ovLights', el), here = $('#ovHere', el), pts = [], alive = true, lit = 0;
  function place() {
    var w = land.offsetWidth, h = land.offsetHeight, b = worldAt(pic, D.base.lon, D.base.lat, w, h), cb = $('.ov-copy', el), copy = { left: cb.offsetLeft, right: cb.offsetLeft + cb.offsetWidth, top: cb.offsetTop, bottom: cb.offsetTop + cb.offsetHeight }, top = 0;
    pts = D.assets.map(function (a) { var q = worldAt(pic, a.lon, a.lat, w, h); if (!q || q.x < 0 || q.x > w || q.y < 0 || q.y > h) return null; q.r = Math.max(0.9, Math.min(2.6, 8 / q.far)); q.k = Math.hypot(q.x - b.x, q.y - b.y); if (q.x < copy.right - 40 && q.y > copy.top - top - 20 && q.y < copy.bottom - top + 14 && q.x > copy.left) return null; return q; }).filter(Boolean);
    b.r = 4.2; b.c = '255,240,214'; b.k = 0; pts.push(b); land.style.transformOrigin = b.x + 'px ' + b.y + 'px'; here.style.transform = 'translate(' + Math.round(b.x) + 'px,' + Math.round(b.y) + 'px)';
    draw(lit);
  }
  function draw(t) { lit = t; worldLights(cv, pts, t >= 1 ? null : function (q) { return Math.max(0, Math.min(1, (t * 1.35 - q.k / 1100) * 5)); }); }
  place();
  if (el.classList.contains('enter') && !REDUCED) { var t0 = performance.now(), step = function (t) { if (!alive) return; var k = Math.min(1, (t - t0) / 1500); draw(k); if (k < 1) requestAnimationFrame(step); }; lit = 0; requestAnimationFrame(step); } else draw(1);
  var onSize = function () { place(); }; addEventListener('resize', onSize);
  /* the fall to the yard follows the scroll. Browsers with scroll timelines do it off the main thread (CSS); others get the same thing from here. */
  var fall = null, css = window.CSS && CSS.supports && CSS.supports('animation-timeline: scroll()');
  function follow() { fall = null; $('.ov-stage', el).style.setProperty('--p', Math.max(0, Math.min(1, scrollY / (innerHeight * 0.95))).toFixed(4)); }
  var onFall = function () { if (!fall) fall = requestAnimationFrame(follow); if (scrollY > 40 && !asked) load(); };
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
  LEAVE = function () { alive = false; if (io) io.disconnect(); removeEventListener('scroll', onFall); removeEventListener('resize', onSize); if (api) { api.destroy(); api = null; } if (prevLeave) prevLeave(); };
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
  { h: '#/pitch', t: 'Highland Tyre Services, Invergordon', s: 'We look after 73 fleets from Unit 2b, Inverbreakie. CAIRN shows every tyre on your fleet before it becomes a problem.' },
  { h: '#/check', t: 'Start with your own vehicles', s: 'Give us your registrations. We read the public test history and show what it says about your tyres, before we have even met.', act: function () { var b = $('#ckRun'); if (b) b.click(); } },
  { h: '#/check', t: 'This is what you would log into tomorrow', s: 'Set up from your registrations in under a minute. The first inspection fills in every tyre.', act: function (live) { var b = $('#ckRun'); if (b) b.click(); setTimeout(function () { if (!live()) return; var p = $('#ckPortal'); if (p) p.click(); }, REDUCED ? 50 : 2000); } },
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
  if (PRES.open === undefined) PRES.open = true;
  var st = PRES_STEPS[PRES.i], last = PRES.i === PRES_STEPS.length - 1;
  var dlg = $('#sheetDialog'); if (dlg && dlg.open) dlg.close();
  if (location.hash !== st.h) location.hash = st.h; else route();
  /* the tour sits in the top bar as a pill, with the talking point in a small popover under it */
  var bar = $('#presBar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'presBar'; bar.className = 'pres'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Guided tour'); var tb = $('.topbar'), sp = $('.topbar .spacer'); tb.insertBefore(bar, sp); PRES.bar = bar; }
  presPlace();
  var chev = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  bar.innerHTML = '<button class="pres-pill" id="pbPill" aria-expanded="' + PRES.open + '" aria-controls="presPop"><span class="pres-dots" aria-hidden="true">' + PRES_STEPS.map(function (_, k) { return '<i' + (k === PRES.i ? ' class="on"' : k < PRES.i ? ' class="done"' : '') + '></i>'; }).join('') + '</span><span class="pres-n">' + (PRES.i + 1) + '/' + PRES_STEPS.length + '</span><b>' + esc(st.t) + '</b>' + chev + '</button>' +
    '<button class="iconbtn" id="pbPrev" aria-label="Previous step"' + (PRES.i ? '' : ' disabled') + '><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 6-6 6 6 6"/></svg></button>' +
    '<button class="iconbtn go" id="pbNext" aria-label="' + (last ? 'Finish the tour' : 'Next step') + '">' + (last ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m5 12 5 5 9-10"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg>') + '</button>' +
    '<button class="iconbtn full" id="pbFull" aria-label="Full screen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>' +
    '<button class="iconbtn" id="pbExit" aria-label="End the tour"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
    '<div class="pres-pop" id="presPop"' + (PRES.open ? '' : ' hidden') + '><span class="pres-n">Step ' + (PRES.i + 1) + ' of ' + PRES_STEPS.length + '</span><b>' + esc(st.t) + '</b><p>' + esc(st.s) + '</p><span class="pres-keys">Arrow keys move between steps. Esc ends the tour.</span></div>';
  $('#pbPill').onclick = function () { PRES.open = !PRES.open; this.setAttribute('aria-expanded', PRES.open); $('#presPop').hidden = !PRES.open; };
  $('#pbPrev').onclick = function () { presenter(PRES.i - 1); };
  $('#pbNext').onclick = function () { if (last) endPresenter(); else presenter(PRES.i + 1); };
  $('#pbExit').onclick = endPresenter;
  $('#pbFull').onclick = function () { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {}); } catch {} };
  document.body.classList.add('presenting');
  clearTimeout(PRES.t); var gen = PRES.gen = (PRES.gen || 0) + 1, live = function () { return PRES.on && PRES.gen === gen; };
  if (st.act) PRES.t = setTimeout(function () { if (live()) st.act(live); }, REDUCED ? 30 : 450);
}
/* a document open over the page covers the top bar, so the walkthrough's controls come forward with it: Next is never out of reach */
function presPlace() {
  var bar = PRES.bar; if (!PRES.on || !bar) return;
  var d = $('dialog[open]'), tb = $('.topbar');
  if (d) { if (bar.parentNode !== d) d.appendChild(bar); bar.classList.add('over'); }
  else { if (bar.parentNode !== tb) tb.insertBefore(bar, $('.topbar .spacer')); bar.classList.remove('over'); }
}
document.addEventListener('close', function () { setTimeout(presPlace, 0); }, true);
document.addEventListener('click', function () { if (PRES.on) setTimeout(function () { if (PRES.bar && !PRES.bar.isConnected) presPlace(); }, 0); });
new MutationObserver(function () { if (PRES.on) presPlace(); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
function endPresenter() { PRES.on = false; clearTimeout(PRES.t); var b = $('#presBar'); if (b) b.remove(); PRES.bar = null; document.body.classList.remove('presenting'); }
document.addEventListener('keydown', function (e) {
  if (!PRES.on || e.target.closest('input, textarea, select')) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); presenter(PRES.i + 1); }
  if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); presenter(PRES.i - 1); }
  if (e.key === 'Escape' && !$('dialog[open]')) endPresenter();
});

