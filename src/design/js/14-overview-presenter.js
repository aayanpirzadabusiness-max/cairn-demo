/* ======================================================================
   VIEW: Pitch home + presenter mode
   ====================================================================== */
/* the relief picture, already toned for the scene, in two sizes: phones never download the large one */
function heroSrc() { return innerWidth <= 767 ? 'img/hero-s.webp' : 'img/hero.webp'; }
function heroXY(lon, lat) {
  var H = window.CAIRN_HERO, n = 256, lr = lat * Math.PI / 180;
  var X = (lon + 180) / 360 * n * 256 - 122 * 256 - H.x0, Y = (1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2 * n * 256 - 75 * 256 - H.y0;
  return [X * H.s, Y * H.s];
}
VIEWS.pitch = function (el) {
  var H = window.CAIRN_HERO, red = FACTS.redAssets, PL = PLAN.get(), O = OPS.get();
  /* the same counts, clock and van states as Clients and Live Operations */
  var amberN = FACTS.amberAssets.length, greenN = D.assets.length - red.length - amberN;
  var now = crNow(), vanOf = function (f) { return O.vans.filter(function (v) { return v.fitter.id === f.id; })[0]; };
  var stateOf = function (f) { var v = vanOf(f); return v ? OPS.vanAt(v, now).state : 'yard'; };
  var out = O.vans.filter(function (v) { return OPS.vanAt(v, now).state !== 'yard'; }).length;
  var call = O.openCall, callVan = call ? O.vans.filter(function (v) { return v.id === callAssign()[call.id]; })[0] : null;
  var ini = function (nm) { return nm.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2); };
  var STATE = { working: 'On site', driving: 'On the road', yard: 'In the yard' };
  var c1 = D.clientById['C001'], risk1 = FC.atRisk(c1.assetIds.map(function (id) { return D.assetById[id]; }), 30);
  var planned = D.jobs.filter(function (j) { return j.kind === 'planned'; }).length, share = Math.round(planned / (planned + D.callouts.length) * 100);
  var saved = PL.runs.reduce(function (s, r) { return s + r.savedMi; }, 0);
  var cnt1 = { red: 0, amber: 0, green: 0 }; c1.assetIds.forEach(function (id) { cnt1[levelOf(id)]++; });
  var pr1 = D.prospects.filter(function (x) { return x.id === 'PR1'; })[0], SV = savingsCalc(SAV_DEFAULT).T, svMax = Math.max(SV.payg, SV.managed, SV.full);
  /* jobs by week, worked out as on Performance & Analytics */
  var wkN = Math.ceil((TODAY - D.meta.openedDay + 1) / 7), WK = [];
  for (var wi = 0; wi < wkN; wi++) WK.push({ p: 0, e: 0 });
  D.jobs.forEach(function (j) { var k = Math.floor((j.day - D.meta.openedDay) / 7); if (WK[k] && j.kind === 'planned') WK[k].p++; });
  D.callouts.forEach(function (co) { var k = Math.floor((co.day - D.meta.openedDay) / 7); if (WK[k]) WK[k].e++; });
  var wkMax = Math.max.apply(null, WK.map(function (w) { return w.p + w.e; }).concat([1]));
  var stepView = [
    '<span class="pv-fleet">' + (pr1 ? pr1.mix.map(function (m) { return '<span>' + vehicleArt(m[0], null, 62) + '<span><b>' + m[1] + '</b>checked</span></span>'; }).join('') : '') + '</span>',
    '<span class="pv-big amber">' + fmtGBP(risk1.total) + '</span><span class="pv-cap">' + risk1.tyres + ' ' + plural(risk1.tyres, 'tyre') + ' on ' + risk1.vehicles + ' ' + plural(risk1.vehicles, 'vehicle') + ' could fail on the road</span><span class="statusbar"><i class="r" style="flex:' + cnt1.red + '"></i><i class="a" style="flex:' + cnt1.amber + '"></i><i class="g" style="flex:' + cnt1.green + '"></i></span>',
    '<span class="pv-rep"><span class="rm-page"><span class="rm-band"></span><span class="rm-l w1"></span><span class="rm-l w2"></span><span class="rm-tiles"><i></i><i></i><i></i><i></i></span><span class="rm-l w3"></span><span class="rm-l w2"></span></span><span class="pv-ticks"><span>Tread</span><span>Pressure</span><span>Tyre age</span><span>Torque</span></span></span>',
    '<span class="pv-pay">' + [['Pay as you go', SV.payg], ['Managed', SV.managed], ['Full outsourcing', SV.full]].map(function (x, i) { return '<span' + (i === 1 ? ' class="best"' : '') + '>' + x[0] + '<b>' + fmtGBP(x[1]) + '</b><i style="width:' + (x[1] / svMax * 100).toFixed(1) + '%"></i></span>'; }).join('') + '</span>'
  ];
  var opsView = {
    map: '<span class="pw-top"><span class="pw-big">' + PL.runs.length + '</span><span class="pw-cap">' + plural(PL.runs.length, 'run') + ' out ' + CLOCK.word + '</span></span><span class="pw-list">' + PL.runs.map(function (rn) { return '<span><em>' + esc(rn.zoneName) + '</em><b>' + rn.vehicles.length + ' ' + plural(rn.vehicles.length, 'vehicle') + '</b></span>'; }).join('') + '</span>',
    inspect: '<span class="pw-list">' + O.fitters.map(function (f) { var st = stateOf(f); return '<span><span class="pw-who"><span class="pw-av">' + esc(ini(f.name)) + '</span><em>' + esc(f.name) + '</em></span><span class="pw-st" data-on="' + (st !== 'yard') + '">' + STATE[st] + '</span></span>'; }).join('') + '</span>',
    triage: call ? '<span class="pw-call"><span class="pw-k">On the 24/7 line<b>' + hm(call.time) + '</b></span><span class="pw-p">' + esc(call.problem) + '</span><span class="pw-w">' + plate(call.asset) + '<span>' + esc(D.clientById[call.clientId].town) + '</span></span>' + (callVan ? statusWord('green', 'Assigned to ' + callVan.name) : statusWord('red', 'Not assigned')) + '</span>' : '<span class="pw-call">' + statusWord('green', 'No callout waiting') + '</span>',
    dashboard: '<span class="pw-top"><span class="pw-big">' + share + '%</span><span class="pw-cap">planned</span></span><span class="pw-bars">' + WK.map(function (w) { return '<span><i class="e" style="height:' + (w.e / wkMax * 100).toFixed(1) + '%"></i><i class="p" style="height:' + (w.p / wkMax * 100).toFixed(1) + '%"></i></span>'; }).join('') + '</span><span class="pw-leg"><span><i class="p"></i>Planned</span><span><i class="e"></i>Callouts</span></span>'
  };
  var jv = c1.assetIds.map(function (id) { return D.assetById[id]; }).sort(function (x, y) { return FC.asset(y.id).score - FC.asset(x.id).score; })[0];
  var dots = D.assets.map(function (a) { var p = heroXY(a.lon, a.lat), lv = levelOf(a.id); var at = '<circle cx="' + p[0].toFixed(0) + '" cy="' + p[1].toFixed(0) + '" r="'; return (lv === 'red' ? at + '15" class="hd-gl"/>' : '') + at + (lv === 'green' ? 4 : 6) + '" class="hd-' + lv + '"/>'; }).join('');
  /* today's van routes on the real roads once the road legs have loaded */
  var heroRoutes = function () { return OPS.get().vans.map(function (v) { var line = OPS.path(v); if (!line) return ''; var pts = line.map(function (c) { var p = heroXY(c[0], c[1]); return p[0].toFixed(0) + ',' + p[1].toFixed(0); }).join(' '); return '<polyline class="gl" points="' + pts + '"/><polyline points="' + pts + '"/>'; }).join(''); };
  var routes = LEGS.ready ? heroRoutes() : '';
  var base = heroXY(D.base.lon, D.base.lat), pin = red[0], pp = pin ? heroXY(pin.lon, pin.lat) : null;
  el.innerHTML =
    '<section class="ph-hero scene">' +
      '<div class="ph-stage" aria-hidden="true"><img id="phImg" src="' + heroSrc() + '" alt="" width="' + H.w + '" height="' + H.h + '" decoding="async" fetchpriority="high">' +
        '<svg viewBox="0 0 ' + H.w + ' ' + H.h + '" preserveAspectRatio="xMidYMid slice"><g class="hd-routes">' + routes + '</g><g class="hd-dots">' + dots + '</g>' +
          '<g class="hd-base" transform="translate(' + base[0].toFixed(0) + ' ' + base[1].toFixed(0) + ')"><circle r="16" class="hb-in"/><circle r="7" class="hb-dot"/></g>' +
          (pp ? '<g transform="translate(' + pp[0].toFixed(0) + ' ' + pp[1].toFixed(0) + ')"><circle r="9" class="hp-dot"/></g>' : '') + '</svg><i class="ph-pulse base" hidden></i><i class="ph-pulse pin" hidden></i></div>' +
      '<svg class="tether ph-lead" id="phLead" aria-hidden="true"></svg>' +
      '<div class="ph-base gx cut-sm" id="phBase" aria-hidden="true" hidden><span class="sc-lab">HTS workshop, Invergordon</span><b class="sc-fig sm">' + out + '<small>of ' + O.fitters.length + ' vans out</small></b></div>' +
      '<div class="ph-copy"><p class="ph-pre"><span class="ph-tag">Confidence in every journey</span><span class="ph-who">Highland Tyre Services, Invergordon</span></p>' +
        '<h1 class="ph-h">Your fleet\'s tyres, in sixty seconds.</h1>' +
        '<p class="ph-sub">Give us your registrations and we\'ll show you which tyres need attention, when your tests are due, and what doing nothing would cost. Then we look after every tyre from HGVs to telehandlers, wherever in the Highlands you work.</p>' +
        '<div class="ph-cta"><a class="btn primary big" href="#/check">Check a fleet now</a><button class="btn big" id="phTour">Start walkthrough</button></div>' +
        '<dl class="ph-figs"><div><dt>Fleet clients</dt><dd>' + D.clients.length + '</dd></div><div><dt>Vehicles looked after</dt><dd>' + D.assets.length + '</dd></div><div><dt>Tyre readings since October</dt><dd>' + n(D.totals.readings) + '</dd></div><div><dt>Jobs planned, not callouts</dt><dd>' + share + '%</dd></div></dl>' +
        '<p class="ph-mix"><span>Fleet mix</span>' + PROFILES.map(function (pf) { var c = D.assets.filter(function (x) { return pf.types.indexOf(x.type) >= 0; }).length; var nm = pf.name.charAt(1) === pf.name.charAt(1).toUpperCase() ? pf.name : pf.name.charAt(0).toLowerCase() + pf.name.slice(1); return c ? '<span class="mx"><b>' + n(c) + '</b> ' + esc(nm) + '</span>' : ''; }).filter(Boolean).join('') + '</p></div>' +
      '<aside class="ph-now gx" aria-label="Operations now, sample data">' +
        '<div class="pn-head"><span class="pn-live"><i aria-hidden="true"></i>Operations now</span><span class="pn-clock"><b id="pnClock">' + hm(CLOCK.min) + '</b><small>' + dayName(TODAY) + ' · sample data</small></span></div>' +
        '<div class="pn-body"><p class="sc-lab">Fleet status, ' + n(D.assets.length) + ' vehicles</p>' +
          sceneSplit([[red.length, 'red'], [amberN, 'amber'], [greenN, 'green']], { cls: 'tall', cap: 44 }) +
          '<div class="pn-split"><div><span class="rs-n r' + (+String(n(red.length)).replace(/,/g, '') ? '' : ' zero') + '">' + n(red.length) + '</span><span class="rs-l">act now</span></div><div><span class="rs-n a' + (+String(n(amberN)).replace(/,/g, '') ? '' : ' zero') + '">' + n(amberN) + '</span><span class="rs-l">to plan</span></div><div><span class="rs-n g' + (+String(n(greenN)).replace(/,/g, '') ? '' : ' zero') + '">' + n(greenN) + '</span><span class="rs-l">all clear</span></div></div></div>' +
        '<dl class="pn-rows"><div><dt>Vans out' + (CLOCK.live ? '' : ' at ' + hm(SHOW_AT)) + '</dt><dd><b>' + out + '</b> of ' + O.fitters.length + ' technicians</dd></div><div><dt>Runs ' + (CLOCK.word === 'today' ? 'today' : 'on ' + CLOCK.word) + '</dt><dd><b>' + PL.runs.length + '</b></dd></div><div><dt>Miles saved by planned runs</dt><dd><b>' + n(saved) + '</b></dd></div></dl>' +
        (pin ? '<div class="pn-pin" id="phPin">' + vehicleArt(pin.type, litFor(pin.id), 92) + '<span class="pn-pin-t">' + statusWord('red', 'Caught at inspection') + plate(pin) + '<span>' + esc(D.clientById[pin.clientId].town) + ' · ' + esc(ISSUE[worstOf(pin.id).key].short.toLowerCase()) + '</span></span></div>' : '') +
        '<a class="pn-go" href="#/map">Open Live Operations</a>' +
      '</aside>' +
      '<p class="ph-note">Real Highland relief from public elevation data. Every client, vehicle and reading is made up.</p>' +
    '</section>' +
    '<section class="ph-journey scene" id="phJourney" aria-labelledby="pjh">' +
      '<div class="pj-stage" id="pjStage" aria-hidden="true"><div class="pj-flat">' + vehicleArt(jv.type, litFor(jv.id), 640) + '</div></div><div class="sc-vignette" aria-hidden="true"></div>' +
      '<svg class="tether" id="pjLead" aria-hidden="true"></svg>' +
      '<div class="pj-head"><p class="ph-eye">Client view</p><h2 id="pjh" class="ph-h2">From assessment to compliance</h2><p class="pj-veh">' + plate(jv) + '<span>' + esc(jv.typeLabel) + ', ' + esc(c1.name) + '</span></p></div><ol class="pj-steps">' +
      [['#/check', 'Fleet Assessment', 'We read the public test history for your registrations before we meet.', 'Strathrory Haulage: 9 vehicles checked in under 2 seconds'],
       ['#/portal', 'Fleet Portal', 'Every vehicle and tyre, what is due and what doing nothing would cost.', c1.name + ': ' + fmtGBP(risk1.total) + ' at risk this month'],
       ['#/portal?report=1', 'Monthly compliance report', 'Tread, pressure, tyre age and torque, linked so any change shows.', 'Aligned with DVSA guidance, records kept 15 months'],
       ['#/savings', 'Savings Forecast', 'Pay as you go, managed contract or full outsourcing, priced for your fleet.', 'Example fleet of 22: ' + fmtGBP(savingsCalc(SAV_DEFAULT).T.saved) + ' a year saved on a managed contract']].map(function (s, i) {
        return '<li><span class="pj-node" aria-hidden="true">' + (i + 1) + '</span><a class="gx" href="' + s[0] + '"><span class="pj-k"><span class="sr-only">Step ' + (i + 1) + ' </span>' + ['Assess', 'Monitor', 'Prove', 'Decide'][i] + '</span><b>' + s[1] + '</b><span class="pj-d">' + s[2] + '</span><span class="pj-view" aria-hidden="true">' + stepView[i] + '</span><span class="pj-f">' + esc(s[3]) + '</span></a></li>';
      }).join('') + '</ol></section>' +
    '<section class="ph-ops scene" aria-labelledby="poh"><div class="sc-ground" aria-hidden="true"></div><p class="ph-eye">HTS operations</p><h2 id="poh" class="ph-h2">Live operations from Invergordon</h2><div class="po-row">' +
      [['#/map', 'Live Operations', PL.runs.length + ' runs out ' + CLOCK.word + ', ' + n(saved) + ' miles saved'], ['#/inspect', 'Inspections', 'Four technicians\' tablets, works with no signal'], ['#/triage', 'Callout Dispatch', 'Safety rules first, then distance'], ['#/dashboard', 'Performance & Analytics', share + '% of jobs planned since October']].map(function (s) {
        var id = s[0].slice(2);
        return '<a class="po-a gx" href="' + s[0] + '"><span class="po-top"><span class="po-ttl"><svg class="po-i" viewBox="0 0 24 24" aria-hidden="true">' + ICON[id] + '</svg><b>' + s[1] + '</b></span><svg class="po-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg></span><span class="po-view" aria-hidden="true">' + opsView[id] + '</span><span class="po-d">' + esc(s[2]) + '</span></a>';
      }).join('') + '</div></section>';
  $('#phTour').addEventListener('click', function () { presenter(0); });
  CLOCK.on = function () { var pc = $('#pnClock'); if (pc) pc.textContent = hm(CLOCK.min); };
  /* opening camera, first visit only: from low over the workshop at Invergordon out to the whole patch. Any input ends it. */
  (function () {
    var stg = $('.ph-stage', el), hb = $('.hd-base', el); if (!stg || !hb || !el.classList.contains('enter') || REDUCED) return;
    var sr = stg.getBoundingClientRect(), br = hb.getBoundingClientRect(); if (!sr.width || !sr.height) return;
    stg.style.setProperty('--fly-o', ((br.left + br.width / 2 - sr.left) / sr.width * 100).toFixed(1) + '% ' + ((br.top + br.height / 2 - sr.top) / sr.height * 100).toFixed(1) + '%');
    stg.classList.add('ph-fly');
    var ev = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
    var stop = function () { stg.getAnimations({ subtree: true }).forEach(function (a) { if (a.animationName === 'ph-fly') a.finish(); }); off(); };
    var off = function () { ev.forEach(function (t) { removeEventListener(t, stop, true); }); };
    ev.forEach(function (t) { addEventListener(t, stop, { capture: true, passive: true }); });
    setTimeout(function () { off(); stg.classList.remove('ph-fly'); }, 2800);
  })();
  /* the van routes are drawn on once the page has settled: their road data is large, and a phone hides them behind the text anyway */
  if (!LEGS.ready && innerWidth >= 768) setTimeout(function () { if (el.isConnected) LEGS.load().then(function () { var g = $('.hd-routes', el); if (g) g.innerHTML = heroRoutes(); }).catch(function () {}); }, 2900);
  /* the two pulsing rings are their own small layers, so the drawing under them is painted once and never again */
  function placePulses() {
    var stg = $('.ph-stage', el), S = stg.getBoundingClientRect(), k = stg.offsetWidth / (S.width || 1);
    [['.hb-in', '.ph-pulse.base'], ['.hp-dot', '.ph-pulse.pin']].forEach(function (q) { var c = $(q[0], stg), i = $(q[1], stg); if (!i) return; if (!c || c.classList.contains('hd-off')) { i.hidden = true; return; } var r = c.getBoundingClientRect(); i.hidden = false; i.style.left = ((r.left + r.width / 2 - S.left) * k).toFixed(1) + 'px'; i.style.top = ((r.top + r.height / 2 - S.top) * k).toFixed(1) + 'px'; });
  }
  /* the map stays full; only dots that would sit behind the headline, text, buttons or figures are hidden */
  var dotEls = null;
  function clearCopy() {
    var boxes = $all('.ph-pre, .ph-h, .ph-sub, .ph-cta, .ph-figs, .ph-mix, .ph-now', el).map(function (n) { return n.getBoundingClientRect(); }), sv = $('.ph-stage svg', el); if (!sv) return;
    /* where each dot lands is worked out from the drawing's own scale, not measured one by one: there are hundreds */
    var S = sv.getBoundingClientRect(), k = Math.max(S.width / H.w, S.height / H.h), ox = S.left + (S.width - H.w * k) / 2, oy = S.top + (S.height - H.h * k) / 2;
    if (!dotEls) dotEls = $all('.hd-dots circle, g[transform] circle', sv).map(function (c) { var g = c.parentNode.getAttribute('transform'), t = g ? g.match(/-?[\d.]+/g) : [c.getAttribute('cx'), c.getAttribute('cy')]; return { c: c, x: +t[0], y: +t[1], r: +c.getAttribute('r'), off: false }; });
    dotEls.forEach(function (d) {
      var x = ox + d.x * k, y = oy + d.y * k, r = d.r * k, hit = boxes.some(function (b) { return x + r > b.left - 10 && x - r < b.right + 10 && y + r > b.top - 8 && y - r < b.bottom + 8; });
      if (hit !== d.off) { d.off = hit; d.c.classList.toggle('hd-off', hit); }
    });
  }
  /* two guide lines on the terrain: the vehicle caught at inspection to its card, the workshop to its own tag */
  function heroLead() {
    var hero = $('.ph-hero', el), lead = $('#phLead', el), tagB = $('#phBase', el); if (!hero || !lead) return;
    var stg = $('.ph-stage', el);
    if (innerWidth < 1101 || stg.classList.contains('ph-fly')) { lead.innerHTML = ''; tagB.hidden = true; return; }
    var R = hero.getBoundingClientRect(), links = [], rc = function (q) { var x = $(q, el); return x ? x.getBoundingClientRect() : null; };
    var pd = $('.hp-dot', el), pn = rc('#phPin'), nw = rc('.ph-now');
    if (pd && pn && !pd.classList.contains('hd-off')) { var pr = pd.getBoundingClientRect(); links.push({ a: [nw.left - R.left, pn.top - R.top + pn.height / 2], b: [pr.left - R.left + pr.width / 2, pr.top - R.top + pr.height / 2], lv: 'red', run: 30 }); }
    var bd = rc('.hb-dot'), copy = $all('.ph-h, .ph-sub, .ph-cta, .ph-figs, .ph-mix, .ph-now', el).map(function (x) { return x.getBoundingClientRect(); });
    if (bd) {
      tagB.hidden = false;
      var w = tagB.offsetWidth, h = tagB.offsetHeight, bx = bd.left - R.left + bd.width / 2, by = bd.top - R.top + bd.height / 2, spots = [[bx + 64, by - h - 54], [bx - w - 64, by - h - 54], [bx + 64, by + 54], [bx - w - 64, by + 54]], put = null;
      spots.forEach(function (sp) {
        if (put || sp[0] < 12 || sp[1] < 12 || sp[0] + w > R.width - 12 || sp[1] + h > R.height - 12) return;
        var l = sp[0] + R.left, t = sp[1] + R.top;
        if (!copy.some(function (b) { return l + w > b.left - 12 && l < b.right + 12 && t + h > b.top - 12 && t < b.bottom + 12; })) put = sp;
      });
      if (put) { tagB.style.transform = 'translate(' + Math.round(put[0]) + 'px,' + Math.round(put[1]) + 'px)'; links.push({ a: [put[0] < bx ? put[0] + w : put[0], put[1] + h / 2], b: [bx, by], run: 22 }); } else tagB.hidden = true;
    }
    sceneTether(lead, R.width, R.height, links);
  }
  var both = function () { clearCopy(); heroLead(); if (!$('.ph-stage', el).classList.contains('ph-fly')) placePulses(); };
  requestAnimationFrame(both); setTimeout(both, 2900);
  var ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(both) : null; if (ro) ro.observe(el);
  /* the lorry: a drawing at first, so nothing heavy loads with the first view. The 3D model loads once the
     reader has scrolled down to it. Two of its tyres are tied to the steps that are about them. */
  (function () {
    var sec = $('#phJourney', el), stage = $('#pjStage', el), lead = $('#pjLead', el); if (!sec || !stage) return;
    var api = null, jpos = null, alive = true, seen = false, asked = false, wt = v3Worst(jv);
    function drawJ() {
      if (!alive) return;
      var p = jpos && jpos[wt];
      if (!p || innerWidth < 1101) { lead.innerHTML = ''; return; }
      var R = sec.getBoundingClientRect(), sr = stage.getBoundingClientRect(), ox = sr.left - R.left, oy = sr.top - R.top, links = [];
      var cards = $all('.pj-steps a', sec).map(function (x) { return x.getBoundingClientRect(); });
      if (cards[1]) links.push({ a: [cards[1].right - R.left, cards[1].top - R.top + 46], b: [ox + p.x, oy + p.topY - 5], lv: tyreState(D.tyreById[wt]).lv, run: 30, dim: !p.facing });
      var other = jv.tyreIds.filter(function (id) { var q = jpos[id]; return id !== wt && q && q.facing && !q.inner && D.tyreById[id].axle !== D.tyreById[wt].axle; }).sort(function (x, y) { return Math.abs(jpos[y].x - p.x) - Math.abs(jpos[x].x - p.x); })[0];
      if (other && cards[2]) { var q = jpos[other]; links.push({ a: [cards[2].left - R.left, cards[2].top - R.top + 46], b: [ox + q.x, oy + q.topY - 5], lv: tyreState(D.tyreById[other]).lv, run: 30 }); }
      sceneTether(lead, R.width, R.height, links);
    }
    function load() {
      if (asked || !alive) return; asked = true;
      v3Ready(still).then(function (m) { return new Promise(function (k) { still(function () { k(m); }); }); }).then(function (m) {
        if (!alive || !m.webglOK()) return;
        var t = D.tyreById[wt];
        api = v3Mount(m, stage, { baseX: function () { return 0; }, onSelect: function () {}, onFrame: function (ps) { jpos = ps; drawJ(); } });
        api.load({ type: jv.type, colors: V3COL, selected: wt, view: /NS/.test(t.pos) ? 'nearside' : 'offside', tyres: jv.tyreIds.map(function (id) { var x = D.tyreById[id]; return { id: id, axle: x.axle, side: /NS/.test(x.pos) ? 1 : -1, slot: tyreSlot(x), size: x.size, level: tyreState(x).lv }; }) }, true);
      }).catch(function () {});
    }
    var arm = function () { if (seen && scrollY > 40) load(); };
    var io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(function (es) { seen = es.some(function (e) { return e.isIntersecting; }); arm(); }, { threshold: 0.25 }) : null;
    if (io) io.observe(sec);
    addEventListener('scroll', arm, { passive: true }); addEventListener('resize', drawJ);
    var prevLeave = LEAVE;
    LEAVE = function () { alive = false; if (io) io.disconnect(); if (ro) ro.disconnect(); removeEventListener('scroll', arm); removeEventListener('resize', drawJ); if (api) { api.destroy(); api = null; } if (prevLeave) prevLeave(); };
  })();
};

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

