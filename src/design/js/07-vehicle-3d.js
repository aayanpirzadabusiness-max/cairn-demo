/* ======================================================================
   3D VEHICLE VIEWER (Fleet Portal, DESIGN.md §24)
   Every vehicle built in code from its own axle layout, every tyre coloured by its own state.
   The 3D library (site/vendor/cairn3d.js) loads only when this screen opens; without WebGL
   the same vehicle shows as a drawing and the tyre list still drives the card.
   ====================================================================== */
var V3 = { mod: null, loading: null };
var V3COL = { red: 0xFF6B5E, amber: 0xF5B03E, green: 0x3FCF8A, none: 0x8C9297 };
var ROLE_WORD = { steer: 'steer', drive: 'drive', lift: 'lift', rearsteer: 'rear steer', trailer: 'trailer', front: 'front', rear: 'rear', cfront: 'front', crear: 'rear', agfront: 'front', agrear: 'rear', tele: '' };
function v3Lib() {
  if (V3.mod) return Promise.resolve(V3.mod);
  if (!V3.loading) V3.loading = import('./vendor/cairn3d.js').then(function (m) { V3.mod = m; return m; }, function (e) { V3.loading = null; throw e; });
  return V3.loading;
}
/* put the 3D view into a stage: the drawing already there stays until the first 3D frame is ready, then fades out.
   If the phone takes the graphics away in the background, the view is built again where it was. */
function v3Mount(m, stage, opts) {
  var inner = null, last = null, gone = false, sunny = function () { return !!opts.yard && document.documentElement.getAttribute('data-theme') === 'light'; }, onSky = function () { o.day = sunny(); if (inner.day) inner.day(o.day); };
  var o = Object.assign({}, opts, {
    onReady: function () { stage.classList.add('is-3d'); setTimeout(function () { if (!gone) $all('.pj-flat, .v3-wait, .v3-flat', stage).forEach(function (n) { n.remove(); }); }, REDUCED ? 0 : 280); },
    onLost: function () { if (gone) return; try { inner.destroy(); } catch {} inner = m.mount(stage, o); if (last) inner.load(last, false); }
  });
  o.day = sunny(); inner = m.mount(stage, o); addEventListener('cairn-theme', onSky);
  return {
    load: function (s, arrive) { last = s; inner.load(s, arrive); }, select: function (id) { if (last) last.selected = id; inner.select(id); },
    hover: function (id) { inner.hover(id); }, view: function (v) { if (last) last.view = v; inner.view(v); }, destroy: function () { gone = true; removeEventListener('cairn-theme', onSky); stage.classList.remove('is-3d'); inner.destroy(); }
  };
}
/* get the 3D engine ready while the page is quiet, so the first 3D screen opens at once. Never on a data-saving connection. */
(function () {
  var last = 0, nc = navigator.connection; if (nc && (nc.saveData || /2g/.test(nc.effectiveType || ''))) return;
  ['scroll', 'pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach(function (t) { addEventListener(t, function () { last = performance.now(); }, { passive: true, capture: true }); });
  var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 50); };
  function quiet(f) { idle(function () { if (performance.now() - last < 900 || document.hidden) setTimeout(function () { quiet(f); }, 700); else f(); }, { timeout: 4000 }); }
  /* it waits for the first tap, key or scroll: a page nobody is using has nothing to get ready for */
  var begun = false, ev = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'];
  function begin() { if (begun) return; begun = true; ev.forEach(function (t) { removeEventListener(t, begin, true); }); quiet(function () { v3Lib().then(function (m) { if (m.warm) m.warm(quiet).catch(function () {}); }).catch(function () {}); }); }
  ev.forEach(function (t) { addEventListener(t, begin, { passive: true, capture: true }); });
})();
/* the 3D engine, ready to show: if it has not been built yet it is built in steps, letting the page breathe in between.
   still(f) runs f once nothing has been scrolled for a moment, so the build never lands in the middle of a scroll. */
function v3Ready(step) { return v3Lib().then(function (m) { return m.warm(step || function (f) { requestAnimationFrame(function () { setTimeout(f, 0); }); }).then(function () { return m; }); }); }
var lastScroll = 0; addEventListener('scroll', function () { lastScroll = performance.now(); }, { passive: true });
function still(f) { var w = lastScroll + 160 - performance.now(); if (w <= 0) requestAnimationFrame(function () { setTimeout(f, 0); }); else setTimeout(function () { still(f); }, w + 10); }
function tyreSlot(t) { return t.pos.length > 3 ? (/I$/.test(t.pos) ? 'inner' : 'outer') : 'single'; }
/* one tyre's state, from the same fixed rules and forecast as every other screen */
function tyreState(t) {
  var f = FC.tyre(t.id), fl = (FACTS.byAsset[t.assetId] || []).filter(function (x) { return x.tyre && x.tyre.id === t.id; });
  var red = fl.filter(function (x) { return x.level === 'red'; })[0];
  if (red) return { lv: 'red', word: ISSUE[red.key].short };
  if (!f.none && t.legalMm !== null && f.mmNow <= t.legalMm + 0.5) return { lv: 'red', word: 'Estimated near the legal limit' };
  if (fl.length) return { lv: 'amber', word: ISSUE[fl[0].key].short };
  if (f.none) return { lv: 'none', word: 'Awaiting a first reading' };
  if (f.p50 <= 0) return { lv: 'amber', word: 'Replace on the next visit' };
  if (f.p10 <= 30) return { lv: 'amber', word: 'Due soon' };
  return { lv: 'green', word: 'All clear' };
}
/* a vehicle's state in the viewer: its worst tyre, or an overdue inspection */
function v3VehState(a) {
  var rank = { red: 3, amber: 2, none: 1, green: 0 }, best = { lv: 'green', word: 'All clear' };
  a.tyreIds.forEach(function (id) { var st = tyreState(D.tyreById[id]); if (rank[st.lv] > rank[best.lv]) best = st; });
  if (best.lv === 'none' && a.tyreIds.some(function (id) { return !FC.tyre(id).none; })) best = { lv: 'green', word: 'All clear' };
  if (rank[best.lv] < 2 && (FACTS.byAsset[a.id] || []).some(function (x) { return x.key === 'overdue'; })) best = { lv: 'amber', word: 'Tyre check overdue' };
  return best;
}
function v3Worst(a) {
  var fa = FC.asset(a.id), w = worstOf(a.id);
  if (w && w.tyre) return w.tyre.id;
  if (fa.worst) return fa.worst.t.id;
  var read = a.tyreIds.map(function (id) { return FC.tyre(id); }).filter(function (f) { return !f.none; }).sort(function (x, y) { return x.p50 - y.p50; });
  return read.length ? read[0].t.id : a.tyreIds[0];
}
/* Every client's vehicles wear one colour, chosen by the client number, in the viewer and in the stills. */
var LIVERY = [['white', 0xd4d8da], ['navy', 0x1d3a5f], ['forest', 0x24493b], ['graphite', 0x59636b], ['cream', 0xd8cbb0], ['teal', 0x1c5a64]];
var STILL_H = { car: 250, pickup: 249, rigid: 319, tanker: 321, tele: 323, tipper: 317, tractor: 385, trailer: 206, unit: 363, van: 305 };
function livery(clientId) { return LIVERY[(+String(clientId).replace(/\D/g, '') * 5 + 1) % LIVERY.length]; }
function vehStill(a, cls) { return '<img class="still' + (cls ? ' ' + cls : '') + '" src="./img/v/' + a.type + '-white.webp" width="560" height="' + (STILL_H[a.type] || 304) + '" alt="" loading="lazy" decoding="async">'; }
/* The tread itself, cut across: five ribs at their real depth, inner edge on the left. o = { d: [inner, centre, outer], now, newMm, policyMm, legalMm } */
function treadArt(o) {
  var wide = o.wide, fy = wide ? 104 : 116, k = (wide ? 84 : 92) / o.newMm, X0 = 16, X1 = wide ? 344 : 262, W = X1 - X0;
  var dep = function (u) { var t = u < 0.5 ? (u - 0.17) / 0.33 : (u - 0.5) / 0.33, a = u < 0.5 ? o.d[0] : o.d[1], b = u < 0.5 ? o.d[1] : o.d[2]; t = Math.max(0, Math.min(1, t)); t = t * t * (3 - 2 * t); return a + (b - a) * t; };
  var crown = function (u) { return 5 * Math.pow(Math.abs(u - 0.5) * 2, 2.4); };
  var P = function (x, y) { return x.toFixed(1) + ' ' + y.toFixed(1); };
  var ribs = [[0, 0.175], [0.225, 0.385], [0.425, 0.575], [0.615, 0.775], [0.825, 1]].map(function (r) {
    var p = 'M' + P(X0 + r[0] * W - (r[0] ? 0 : 5), fy + 12), top = '', i, u; 
    for (i = 0; i <= 6; i++) { u = r[0] + (r[1] - r[0]) * i / 6; top += (i ? 'L' : 'M') + P(X0 + u * W + (i === 0 ? 2.5 : i === 6 ? -2.5 : 0), fy + crown(u) - Math.max(0.6, dep(u) * k)); }
    return { b: p + top.replace('M', 'L') + 'L' + P(X0 + r[1] * W + (r[1] === 1 ? 5 : 0), fy + 12) + 'Z', t: top };
  });
  var line = function (mm, dash, txt) { var y = fy - mm * k; return '<path d="M4 ' + y.toFixed(1) + (wide ? 'H360' : 'H284') + '" class="' + (dash ? 'tn' : 'tp') + '"/>' + (txt ? '<text x="' + (wide ? 366 : 291) + '" y="' + (y + 4.4).toFixed(1) + '">' + txt + '</text>' : ''); };
  var words = ['inner', 'centre', 'outer'];
  return '<svg class="tr-art" viewBox="0 0 ' + (wide ? '440 136' : '360 184') + '" role="img" aria-label="' + (o.blank ? 'Tread not read yet. ' : 'Tread across the tyre: inner ' + o.d[0].toFixed(1) + ', centre ' + o.d[1].toFixed(1) + ', outer ' + o.d[2].toFixed(1) + ' millimetres. ') + 'New is ' + o.newMm + ' millimetres; replaced at ' + o.policyMm + '.">' +
    '<defs><linearGradient id="trC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A3138"/><stop offset="1" stop-color="#0E1318"/></linearGradient><linearGradient id="trR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6B7780"/><stop offset=".28" stop-color="#3B444C"/><stop offset="1" stop-color="#2A3138"/></linearGradient></defs>' +
    '<path d="M' + P(X0 - 5, fy + 8) + 'Q' + P(X0 - 14, fy + 44) + ' ' + P(X0 + 6, wide ? 136 : 184) + 'H' + (X1 - 6) + 'Q' + P(X1 + 14, fy + 44) + ' ' + P(X1 + 5, fy + 8) + 'Q' + (X0 + X1) / 2 + ' ' + (fy - 2) + ' ' + P(X0 - 5, fy + 8) + 'Z" fill="url(#trC)"/>' +
    ribs.map(function (r) { return '<path d="' + r.b + '" fill="url(#trR)"/><path d="' + r.t + '" class="tt"/>'; }).join('') +
    line(o.newMm, 1, 'New ' + o.newMm) + line(o.policyMm, 0, 'Replace ' + o.policyMm) +
    (wide ? [] : [0.09, 0.5, 0.91]).map(function (u, i) { var x = [X0 + 16, (X0 + X1) / 2, X1 - 16][i], an = ['start', 'middle', 'end'][i]; return '<text class="big" x="' + x + '" y="154" text-anchor="' + an + '">' + o.d[i].toFixed(1) + '</text><text x="' + x + '" y="171" text-anchor="' + an + '" class="in">' + words[i] + '</text>'; }).join('') + '</svg>';
}
/* one tyre: how long it has left, the tread as it was measured, and why */
function v3Card(t) {
  var f = FC.tyre(t.id), st = tyreState(t), r = lastReading(t), nr = f.n ? f.n + 1 : 1, key = 'v3-' + t.id, role = ROLE_WORD[t.role];
  var h = '<p class="v3c-lab"><b>' + esc(t.posLabel) + '</b>' + (role ? ', ' + role + ' axle' : '') + '</p>';
  if (f.none) return h + '<p class="v3c-fig w-fig long" data-lv="none">Not read yet</p><p class="v3c-to">The countdown starts after the first tyre check.</p><p class="v3c-say">Until then this tyre is planned on the average for the same tyre on the same axle.</p><div class="v3c-act"><button type="button" class="w-link" data-v3pass="' + t.id + '">Tyre passport</button></div>';
  countdownWhy(f, key);
  var low = (t.targetPsi - r.psi) / t.targetPsi, due = f.p50 <= 0, a = D.assetById[t.assetId], unit = a.basis === 'hours' ? 'engine hours' : 'miles';
  var fig = due ? 'Due now' : daysTxt(f.p50), num = fig.match(/^([\d,]+) (.+)$/);
  h += '<p class="v3c-fig w-fig" data-lv="' + st.lv + '">' + whyBtn(key, num ? num[1] + '<small>' + num[2] + '</small>' : fig) + '</p>' +
    '<p class="v3c-to">' + (due ? 'At the ' + t.policyMm + ' mm replacement point' + (f.legal50 !== null && f.legal50 > 0 ? ', ' + daysTxt(f.legal50) + ' from the legal limit' : '') : 'left before ' + t.policyMm + ' mm, around ' + dateIn(f.p50)) + '</p>' +
    treadArt({ d: r.tread, now: f.mmNow, newMm: t.newMm, policyMm: t.policyMm, legalMm: t.legalMm }) +
    '<dl class="v3c-f"><div><dt>Tread today</dt><dd class="v3c-mm">' + f.mmNow.toFixed(1) + ' mm</dd></div><div' + (low >= 0.05 ? ' data-low' : '') + '><dt>Pressure</dt><dd>' + r.psi + ' psi</dd></div><div><dt>Age</dt><dd>' + tyreAgeYears(t).toFixed(1) + ' years</dd></div></dl>' +
    '<p class="v3c-say">Measured ' + dShort(r.date) + '. ' + (due ? '' : 'Likely between ' + dateIn(f.p10) + ' and ' + dateIn(f.p90) + (f.useLeft !== null ? ', or ' + n(f.useLeft) + ' ' + unit : '') + '. ') + 'Based on ' + nr + ' ' + plural(nr, 'reading') + ' and similar tyres.' + (low >= 0.05 ? ' Pressure is <b>' + Math.round(low * 100) + '% under</b> its ' + t.targetPsi + ' psi target.' : '') + '</p>' +
    '<div class="v3c-act">' + (st.lv === 'green' ? '' : statusWord(st.lv, st.word)) + '<button type="button" class="w-link" data-v3pass="' + t.id + '">Tyre passport</button></div>';
  return h;
}
/* The portal scene: the vehicle stands in the yard and everything else floats over it. x.head and x.cost come from the portal. */
function v3HTML(assets, x) {
  return '<section class="yard" id="v3" aria-labelledby="ptH"><div class="w-pic" data-pic="yard"></div>' +
    '<div class="v3-stage" id="v3Stage"></div><div class="w-veil" aria-hidden="true"></div><svg class="v3-lead" id="v3Lead" aria-hidden="true"></svg>' + x.head +
    '<div class="pt-veh"><div class="pt-plan" id="v3Rail" role="group" aria-label="Tyres on this vehicle, millimetres of tread"></div><div class="pt-vt"><div class="pt-id"><span id="v3Plate"></span><h2 id="v3h">Vehicle</h2></div><p id="v3Meta"></p>' +
      '<div class="v3-views" role="group" aria-label="View the vehicle from"><button type="button" data-v3view="nearside" aria-pressed="true"><span>Nearside</span></button><button type="button" data-v3view="offside" aria-pressed="false"><span>Offside</span></button><button type="button" data-v3view="above" aria-pressed="false"><span>From above</span></button></div></div></div>' +
    '<aside class="pt-card w-glass" aria-label="Selected tyre and what to do"><div class="v3-card" id="v3Card" aria-live="polite"></div>' + x.cost + '</aside>' +
    '<nav class="v3-strip" id="v3Strip" aria-label="Choose a vehicle">' + assets.map(function (a) {
      var st = v3VehState(a);
      return '<button type="button" class="v3-v" data-v3a="' + a.id + '" data-lv="' + st.lv + '" aria-pressed="false">' + vehStill(a) + plate(a) + statusWord(st.lv, st.word === 'Near replacement point' ? 'Change soon' : st.word) + '</button>';
    }).join('') + '</nav></section>';
}
function portal3d(el, assets, firstId) {
  var root = $('#v3', el); if (!root) return;
  var stage = $('#v3Stage', root), card = $('#v3Card', root), lead = $('#v3Lead', root), panel = $('.pt-card', root), api = null, pos = null, alive = true;
  var S = { a: null, t: null, view: 'nearside' };
  function spec(a) {
    return { type: a.type, colors: V3COL, paint: livery(a.clientId)[1], selected: S.t, view: S.view, tyres: a.tyreIds.map(function (id) { var t = D.tyreById[id]; return { id: id, axle: t.axle, side: /NS/.test(t.pos) ? 1 : -1, slot: tyreSlot(t), size: t.size, level: tyreState(t).lv }; }) };
  }
  /* the vehicle from above, front on the left like the picture: far side on top, near side underneath */
  function drawRail(a) {
    var ax = {}; a.tyreIds.forEach(function (id) { var t = D.tyreById[id]; (ax[t.axle] = ax[t.axle] || []).push(t); });
    var ord = function (t) { return tyreSlot(t) === 'outer' ? 0 : 1; };
    var tb = function (t) { var f = FC.tyre(t.id), st = tyreState(t), mm = f.none ? '–' : f.mmNow.toFixed(1); return '<button type="button" class="v3-tb" data-v3t="' + t.id + '" data-lv="' + st.lv + '" aria-pressed="' + (t.id === S.t) + '" aria-label="' + esc(t.posLabel) + ', ' + (f.none ? 'no reading yet' : mm + ' millimetres estimated') + ', ' + esc(st.word) + '"><b>' + mm + '</b></button>'; };
    $('#v3Rail', root).innerHTML = Object.keys(ax).sort(function (x, y) { return x - y; }).map(function (k, i) {
      var os = ax[k].filter(function (t) { return !/NS/.test(t.pos); }).sort(function (x, y) { return ord(x) - ord(y); }), ns = ax[k].filter(function (t) { return /NS/.test(t.pos); }).sort(function (x, y) { return ord(y) - ord(x); });
      return '<div class="pt-ax' + (i === 1 ? ' rear' : '') + '">' + os.map(tb).join('') + '<i></i>' + ns.map(tb).join('') + '</div>';
    }).join('');
  }
  function drawLead() {
    if (!alive || innerWidth < 1000) return;
    var p = pos && pos[S.t]; if (!p || !api) { lead.innerHTML = ''; return; }
    var R = root.getBoundingClientRect(), cr = panel.getBoundingClientRect(), dy = p.y - p.topY;
    sceneTether(lead, R.width, R.height, [{ a: [cr.left - R.left, cr.top - R.top + 34], b: [p.x + dy * 0.72, p.topY + dy * 0.3], run: 40, dim: !p.facing }]);
  }
  function pickTyre(id, turnTo) {
    var t = D.tyreById[id]; if (!t) return;
    var same = S.t === id && card.innerHTML; S.t = id;
    $all('[data-v3t]', root).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v3t') === id)); });
    if (!same) {
      var paint = function () { card.innerHTML = v3Card(t); card.classList.remove('swap'); drawLead(); };
      if (card.innerHTML && !REDUCED) { card.classList.add('swap'); setTimeout(function () { if (alive) paint(); }, 110); } else paint();
    }
    if (api) { api.select(id); if (turnTo && S.view !== 'above') { var want = /NS/.test(t.pos) ? 'nearside' : 'offside'; if (want !== S.view) setView(want); } }
  }
  function showView() { $all('[data-v3view]', root).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v3view') === S.view)); }); $('#v3Rail', root).classList.toggle('is-off', S.view === 'offside'); }
  function setView(name) { S.view = name; showView(); if (api) api.view(name); else { var f = $('.v3-wait, .v3-flat', stage); if (f) f.classList.toggle('flip', name === 'offside'); } }
  function pickAsset(id, first) {
    var a = D.assetById[id]; if (!a) return;
    S.a = a; S.t = v3Worst(a); if (S.view !== 'above') S.view = /NS/.test(D.tyreById[S.t].pos) ? 'nearside' : 'offside'; showView();
    $all('[data-v3a]', root).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v3a') === id)); });
    $('#v3Plate', root).innerHTML = plate(a);
    $('#v3h', root).textContent = a.typeLabel;
    $('#v3Meta', root).textContent = [a.make, a.fleetNo ? 'fleet no. ' + a.fleetNo : '', U.day(a.inspectionDue) < TODAY ? 'Tyre check overdue since ' + dShort(a.inspectionDue) : 'next tyre check ' + dShort(a.inspectionDue)].filter(Boolean).join(', ');
    drawRail(a); card.innerHTML = ''; pickTyre(S.t);
    if (api) api.load(spec(a), first ? true : undefined);
    else picture();
  }
  function flat() { V3.failed = true; pos = null; stage.classList.remove('is-3d'); picture(); }
  function picture() { stage.innerHTML = '<div class="' + (V3.failed ? 'v3-flat' : 'v3-wait') + (S.view === 'offside' ? ' flip' : '') + (/^(unit|rigid|tipper|tanker|trailer)$/.test(S.a.type) ? '' : ' low') + '">' + vehStill(S.a).replace(' loading="lazy"', '') + '</div>'; }
  root.addEventListener('click', function (e) {
    var b;
    if ((b = e.target.closest('[data-v3t]'))) pickTyre(b.getAttribute('data-v3t'), true);
    else if ((b = e.target.closest('[data-v3view]'))) setView(b.getAttribute('data-v3view'));
    else if ((b = e.target.closest('[data-v3a]'))) { if (b.getAttribute('data-v3a') !== (S.a && S.a.id)) pickAsset(b.getAttribute('data-v3a')); }
    else if ((b = e.target.closest('[data-v3pass]'))) vehicleSheet(S.a, b.getAttribute('data-v3pass'));
  });
  root.addEventListener('pointerover', function (e) { if (!api) return; var b = e.target.closest && e.target.closest('[data-v3t]'); api.hover(b ? b.getAttribute('data-v3t') : (e.target.closest && e.target.closest('#v3Card') ? S.t : null)); });
  root.addEventListener('focusin', function (e) { if (!api) return; var b = e.target.closest('[data-v3t]'); if (b) api.hover(b.getAttribute('data-v3t')); });
  var onWin = function () { drawLead(); };
  addEventListener('resize', onWin);
  var prevLeave = LEAVE;
  LEAVE = function () { alive = false; removeEventListener('resize', onWin); if (api) { api.destroy(); api = null; } if (prevLeave) prevLeave(); };
  pickAsset(firstId, true);
  var side = function () { return innerWidth >= 1000 ? panel.offsetWidth + 40 : 0; }, rail = railW;
  var go = function (m) {
    if (!alive) return;
    if (!m.webglOK()) { flat(); return; }
    try {
      api = v3Mount(m, stage, { yard: true, baseX: function () { return (rail() - side()) / 2 / stage.offsetWidth; }, baseY: function () { return innerWidth < 1000 ? 0.12 : -0.06; }, room: function () { return innerWidth < 1000 ? 1.12 : (innerHeight < 800 ? 0.80 : 0.94) * (stage.offsetWidth - side() - rail()) / stage.offsetWidth; },
        onSelect: function (id) { pickTyre(id); }, onFrame: function (p) { pos = p; drawLead(); }, onFail: function () { if (alive) { try { api.destroy(); } catch {} api = null; flat(); } } });
      api.load(spec(S.a), true);
    } catch { api = null; flat(); }
  };
  v3Ready().then(go, function () { if (alive) flat(); });
  return { tyre: function (assetId, tyreId) { if (assetId !== S.a.id) pickAsset(assetId); pickTyre(tyreId, true); } };
}
