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
  var inner = null, last = null, gone = false;
  var o = Object.assign({}, opts, {
    onReady: function () { stage.classList.add('is-3d'); setTimeout(function () { if (!gone) $all('.pj-flat, .v3-wait, .v3-flat', stage).forEach(function (n) { n.remove(); }); }, REDUCED ? 0 : 280); },
    onLost: function () { if (gone) return; try { inner.destroy(); } catch {} inner = m.mount(stage, o); if (last) inner.load(last, false); }
  });
  inner = m.mount(stage, o);
  return {
    load: function (s, arrive) { last = s; inner.load(s, arrive); }, select: function (id) { if (last) last.selected = id; inner.select(id); },
    hover: function (id) { inner.hover(id); }, view: function (v) { if (last) last.view = v; inner.view(v); }, destroy: function () { gone = true; stage.classList.remove('is-3d'); inner.destroy(); }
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
function tyreShort(t) { return (/NS/.test(t.pos) ? 'Near' : 'Off') + (t.pos.length > 3 ? (/I$/.test(t.pos) ? ' in' : ' out') : ''); }
/* one tyre's state, from the same fixed rules and forecast as every other screen */
function tyreState(t) {
  var f = FC.tyre(t.id), fl = (FACTS.byAsset[t.assetId] || []).filter(function (x) { return x.tyre && x.tyre.id === t.id; });
  var red = fl.filter(function (x) { return x.level === 'red'; })[0];
  if (red) return { lv: 'red', word: ISSUE[red.key].short };
  if (!f.none && t.legalMm !== null && f.mmNow <= t.legalMm + 0.5) return { lv: 'red', word: 'Estimated near the legal limit' };
  if (fl.length) return { lv: 'amber', word: ISSUE[fl[0].key].short };
  if (f.none) return { lv: 'none', word: 'Awaiting a first HTS reading' };
  if (f.p50 <= 0) return { lv: 'amber', word: 'Replace on the next visit' };
  if (f.p10 <= 30) return { lv: 'amber', word: 'Could be due within 30 days' };
  return { lv: 'green', word: 'All clear' };
}
/* a vehicle's state in the viewer: its worst tyre, or an overdue inspection */
function v3VehState(a) {
  var rank = { red: 3, amber: 2, none: 1, green: 0 }, best = { lv: 'green', word: 'All clear' };
  a.tyreIds.forEach(function (id) { var st = tyreState(D.tyreById[id]); if (rank[st.lv] > rank[best.lv]) best = st; });
  if (best.lv === 'none' && a.tyreIds.some(function (id) { return !FC.tyre(id).none; })) best = { lv: 'green', word: 'All clear' };
  if (rank[best.lv] < 2 && (FACTS.byAsset[a.id] || []).some(function (x) { return x.key === 'overdue'; })) best = { lv: 'amber', word: 'Inspection overdue' };
  return best;
}
function v3Worst(a) {
  var fa = FC.asset(a.id), w = worstOf(a.id);
  if (w && w.tyre) return w.tyre.id;
  if (fa.worst) return fa.worst.t.id;
  var read = a.tyreIds.map(function (id) { return FC.tyre(id); }).filter(function (f) { return !f.none; }).sort(function (x, y) { return x.p50 - y.p50; });
  return read.length ? read[0].t.id : a.tyreIds[0];
}
function v3Card(t) {
  var f = FC.tyre(t.id), a = D.assetById[t.assetId], st = tyreState(t), r = lastReading(t);
  var unit = a.basis === 'hours' ? 'engine hours' : 'miles', nr = f.n ? f.n + 1 : 1, key = 'v3-' + t.id;
  var role = ROLE_WORD[t.role];
  var h = '<p class="v3c-lab"><b>' + esc(t.posLabel) + '</b>' + (role ? ' · ' + role : '') + ' · ' + esc(t.model) + '</p>';
  if (f.none) {
    h += '<div class="v3c-row"><div><div class="v3c-fig">–</div><span class="v3c-sub">no HTS reading yet</span></div></div>' + statusWord('none', st.word) +
      '<p class="v3c-say">The countdown starts after the first HTS inspection. Until then this tyre is planned on the average for the same tyre on the same axle.</p>';
  } else {
    countdownWhy(f, key);
    var span = 540, pc = function (d) { return Math.max(0, Math.min(100, d / span * 100)); };
    var say = f.p50 <= 0
      ? 'Estimated at the ' + t.policyMm + ' mm replacement point now. ' + (f.legal50 !== null ? 'About <b>' + daysTxt(f.legal50) + '</b> to the ' + t.legalMm + ' mm legal limit, around ' + dateIn(f.legal50) + '. ' : '') + 'Based on ' + nr + ' ' + plural(nr, 'reading') + ' and similar tyres.'
      : '<b>' + daysTxt(f.p50) + '</b>' + (f.useLeft !== null ? ', about <b>' + n(f.useLeft) + ' ' + unit + '</b>,' : '') + ' to the ' + t.policyMm + ' mm replacement point: most likely ' + dateIn(f.p50) + ', between ' + dateIn(f.p10) + ' and ' + dateIn(f.p90) + '. Based on ' + nr + ' ' + plural(nr, 'reading') + ' and similar tyres.';
    var low = (t.targetPsi - r.psi) / t.targetPsi;
    h += '<div class="v3c-row"><div><div class="v3c-fig">' + whyBtn(key, f.mmNow.toFixed(1)) + '<small>mm</small></div><span class="v3c-sub">estimated today</span></div>' +
        '<div class="v3c-t3"><span class="v3c-sub">Measured ' + dShort(r.date) + '</span><div class="v3c-t3v">' + r.tread.map(function (v, i) { return '<span><b>' + v.toFixed(1) + '</b><small>' + ['inner', 'centre', 'outer'][i] + '</small></span>'; }).join('') + '</div></div></div>' +
      treadGauge(t, f.mmNow, st.lv) + statusWord(st.lv, st.word) + '<p class="v3c-say">' + say + '</p>' +
      (f.p50 > 0 ? '<div class="v3c-range" data-lv="' + st.lv + '" aria-hidden="true"><i class="tk"></i><i class="bd" style="left:' + pc(f.p10) + '%;width:' + Math.max(1, pc(f.p90) - pc(f.p10)) + '%"></i><i class="dt" style="left:' + pc(f.p50) + '%"></i></div><div class="v3c-axis" aria-hidden="true"><span>Today</span><span>6 months</span><span>12 months</span><span>18 months</span></div>' : '') +
      '<dl class="v3c-dl"><div><dt>Pressure</dt><dd>' + r.psi + ' psi' + (low >= 0.05 ? '<small>' + Math.round(low * 100) + '% under</small>' : '') + '</dd></div><div><dt>Target</dt><dd>' + t.targetPsi + ' psi</dd></div><div><dt>Tyre age</dt><dd>' + tyreAgeYears(t).toFixed(1) + ' years</dd></div></dl>';
  }
  var v = r ? D.visitById[r.visitId] : null;
  h += '<div class="v3c-end"><p class="v3c-foot">' + esc(t.size) + ', DOT ' + esc(t.dot) + '.' + (r ? ' Checked by ' + esc(v ? fitterName(v.fitter) : 'HTS') + '.' : '') + '</p>' +
    '<div class="v3c-act"><button type="button" data-v3pass="' + t.id + '">Tyre passport</button></div></div>';
  return h;
}
/* The portal scene: the vehicle fills the screen and everything else floats over it (DESIGN-BRIEF.md).
   x.head, x.cost and x.dock are the client's own panels, passed in by the portal. */
function v3HTML(assets, x) {
  return '<section class="v3 scene" id="v3" aria-labelledby="v3h">' +
    '<div class="v3-stage" id="v3Stage"><div class="v3-wait" id="v3Wait"><span>Loading the 3D view</span></div></div>' +
    '<div class="sc-vignette" aria-hidden="true"></div>' +
    '<svg class="v3-lead tether" id="v3Lead" aria-hidden="true"></svg>' +
    '<div class="v3-tags" id="v3Tags" aria-hidden="true"></div>' +
    x.head +
    '<div class="v3-head"><div class="v3-id"><span id="v3Plate"></span><h2 id="v3h">Vehicle</h2></div><p id="v3Meta"></p>' +
      '<div class="v3-views" role="group" aria-label="View the vehicle from"><button type="button" data-v3view="nearside" aria-pressed="true">Nearside</button><button type="button" data-v3view="offside" aria-pressed="false">Offside</button><button type="button" data-v3view="above" aria-pressed="false">From above</button></div></div>' +
    '<div class="v3-side"><aside class="v3-card" id="v3Card" aria-live="polite" aria-label="Selected tyre"></aside>' + x.cost + '</div>' +
    '<div class="v3-rail" id="v3Rail" role="group" aria-label="Tyres on this vehicle"></div>' +
    x.dock +
    '<nav class="v3-strip" id="v3Strip" aria-label="Choose a vehicle">' + assets.map(function (a) {
      var st = v3VehState(a);
      return '<button type="button" class="v3-v gx cut-sm" data-v3a="' + a.id + '" data-lv="' + st.lv + '" aria-pressed="false"><span class="va" aria-hidden="true">' + vehicleArt(a.type, null, 92) + '</span>' + plate(a) + statusWord(st.lv, st.word) + '</button>';
    }).join('') + '</nav>' +
  '</section>';
}
/* tread left as a segmented gauge, new on the right: every segment is a real slice of this tyre's depth */
function treadGauge(t, mm, lv) {
  var N = 32, on = Math.round(mm / t.newMm * N), pc = function (v) { return (v / t.newMm * 100).toFixed(1); }, seg = '';
  for (var i = 0; i < N; i++) seg += '<i' + (i < on ? ' class="on' + (i === on - 1 ? ' tip' : '') + '"' : '') + '></i>';
  return '<div class="v3-g" data-lv="' + lv + '" aria-hidden="true"><div class="v3-gs">' + seg + '</div>' +
    '<div class="ladder">' + (t.legalMm !== null ? '<b class="lg" style="left:' + pc(t.legalMm) + '%"></b>' : '') + '<b style="left:' + pc(t.policyMm) + '%"></b></div>' +
    '<div class="ladder-l"><span>' + (t.legalMm !== null ? 'Legal ' + t.legalMm + ' · replace ' + t.policyMm : 'Replace ' + t.policyMm) + ' mm</span><span>New ' + t.newMm + ' mm</span></div></div>';
}
function portal3d(el, assets, firstId) {
  var root = $('#v3', el); if (!root) return;
  var stage = $('#v3Stage', root), card = $('#v3Card', root), lead = $('#v3Lead', root), api = null, pos = null, alive = true;
  var S = { a: null, t: null, view: 'nearside' };
  function spec(a) {
    return { type: a.type, colors: V3COL, selected: S.t, view: S.view, tyres: a.tyreIds.map(function (id) { var t = D.tyreById[id]; return { id: id, axle: t.axle, side: /NS/.test(t.pos) ? 1 : -1, slot: tyreSlot(t), size: t.size, level: tyreState(t).lv }; }) };
  }
  function drawRail(a) {
    var ax = {}; a.tyreIds.forEach(function (id) { var t = D.tyreById[id]; (ax[t.axle] = ax[t.axle] || []).push(t); });
    var order = function (t) { return (/NS/.test(t.pos) ? 0 : 2) + (t.pos.length > 3 ? (/NS/.test(t.pos) ? (/O$/.test(t.pos) ? 0 : 1) : (/I$/.test(t.pos) ? 0 : 1)) : 0); };
    $('#v3Rail', root).innerHTML = Object.keys(ax).sort(function (x, y) { return x - y; }).map(function (k) {
      var list = ax[k].sort(function (x, y) { return order(x) - order(y); }), t0 = list[0], role = ROLE_WORD[t0.role];
      return '<div class="v3-ax"><span>Axle ' + k + (role ? ', ' + role : '') + (list.length > 2 ? ', twin' : '') + '</span><div>' + list.map(function (t) {
        var f = FC.tyre(t.id), st = tyreState(t), mm = f.none ? '–' : f.mmNow.toFixed(1);
        return '<button type="button" class="v3-tb" data-v3t="' + t.id + '" data-lv="' + st.lv + '" aria-pressed="' + (t.id === S.t) + '" aria-label="' + esc(t.posLabel) + ', ' + (f.none ? 'no reading yet' : mm + ' millimetres estimated') + ', ' + esc(st.word) + '"><b>' + mm + '</b><small>' + tyreShort(t) + '</small><i></i></button>';
      }).join('') + '</div></div>';
    }).join('');
  }
  var tagBox = $('#v3Tags', root), tagKey = '';
  /* up to two more tyres worth a label: the worst first, one per axle, on the side facing the camera */
  function tagPick() {
    if (!pos || !S.a || S.view === 'above') return [];
    var rank = { red: 3, amber: 2, green: 1, none: 0 }, ax = {}, out = [];
    ax[D.tyreById[S.t].axle] = 1;
    S.a.tyreIds.filter(function (id) { var p = pos[id]; return id !== S.t && p && p.facing && !p.inner; })
      .map(function (id) { var t = D.tyreById[id]; return { t: t, st: tyreState(t), f: FC.tyre(id) }; })
      .filter(function (x) { return !x.f.none; })
      .sort(function (x, y) { return rank[y.st.lv] - rank[x.st.lv] || x.f.mmNow - y.f.mmNow; })
      .forEach(function (x) { if (out.length < 2 && !ax[x.t.axle]) { ax[x.t.axle] = 1; out.push(x); } });
    return out.sort(function (x, y) { return pos[x.t.id].x - pos[y.t.id].x; });
  }
  function drawLead() {
    if (!alive) return;
    var p = pos && pos[S.t];
    if (!p || !api) { lead.innerHTML = ''; tagBox.innerHTML = ''; tagKey = ''; return; }
    var R = root.getBoundingClientRect(), sr = stage.getBoundingClientRect(), cr = card.getBoundingClientRect(), lv = tyreState(D.tyreById[S.t]).lv;
    var ox = sr.left - R.left, oy = sr.top - R.top, links = [];
    if (innerWidth < 1000) {
      /* phones: the card sits under the vehicle, so one line drops from the tyre to the card's top edge */
      tagBox.innerHTML = ''; tagKey = '';
      var by0 = oy + p.y + (p.y - p.topY) + 5, cy = cr.top - R.top;
      if (cy > by0 + 14) links.push({ a: [Math.max(26, Math.min(R.width - 26, ox + p.x + (p.x > sr.width / 2 ? -34 : 34))), cy], b: [ox + p.x, by0], lv: lv, v: true, run: Math.min(18, (cy - by0) / 2), dim: !p.facing });
      sceneTether(lead, R.width, R.height, links); return;
    }
    links.push({ a: [cr.left - R.left, cr.top - R.top + 58], b: [ox + p.x, oy + p.topY - 6], lv: lv, run: 44, dim: !p.facing });
    var picks = tagPick(), key = picks.map(function (x) { return x.t.id; }).join();
    if (key !== tagKey) {
      tagKey = key;
      tagBox.innerHTML = picks.map(function (x) {
        var role = ROLE_WORD[x.t.role];
        return '<div class="v3-tag gx cut-sm" data-lv="' + x.st.lv + '"><span class="sc-lab">Axle ' + x.t.axle + (role ? ' ' + role : '') + ' · ' + tyreShort(x.t).toLowerCase() + '</span><b class="sc-fig sm">' + x.f.mmNow.toFixed(1) + '<small>mm</small></b>' + sceneMark(x.st.lv, x.st.word) + '</div>';
      }).join('');
    }
    /* tags sit in a row under the vehicle in the same left-to-right order as their tyres, each line leaving
       from the tag's top edge, so two lines can never cross */
    var rail = $('#v3Rail', root).getBoundingClientRect(), sideL = $('.v3-side', root).getBoundingClientRect().left - R.left, prevR = 0;
    $all('.v3-tag', tagBox).forEach(function (el2, i) {
      var q = pos[picks[i].t.id], w = el2.offsetWidth, h = el2.offsetHeight, bx = ox + q.x, by = oy + q.y + (q.y - q.topY) + 5;
      var top = Math.min(by + 46 + i * 10, rail.top - R.top - h - 14);
      var left = i === 0 ? Math.max(20, bx - w - 6) : Math.max(prevR + 14, bx + 26);
      if (top < by + 12 || left + w > sideL - 16) { el2.style.visibility = 'hidden'; return; }
      prevR = left + w;
      el2.style.visibility = ''; el2.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.round(top) + 'px)';
      links.push({ a: [i === 0 ? Math.min(left + w - 30, Math.max(left + 14, bx - 22)) : Math.max(left + 14, Math.min(left + w - 30, bx + 22)), top], b: [bx, by], lv: picks[i].st.lv, v: true, run: Math.min(12, (top - by) / 3) });
    });
    sceneTether(lead, R.width, R.height, links);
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
  function setView(name) {
    S.view = name; $all('[data-v3view]', root).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v3view') === name)); });
    if (api) api.view(name);
  }
  function pickAsset(id, first) {
    var a = D.assetById[id]; if (!a) return;
    S.a = a; S.t = v3Worst(a); if (S.view !== 'above') S.view = /NS/.test(D.tyreById[S.t].pos) ? 'nearside' : 'offside';
    $all('[data-v3view]', root).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v3view') === S.view)); });
    $all('[data-v3a]', root).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v3a') === id)); });
    $('#v3Plate', root).innerHTML = plate(a);
    $('#v3h', root).textContent = a.typeLabel;
    $('#v3Meta', root).textContent = [a.make, a.fleetNo ? 'fleet no. ' + a.fleetNo : '', a.tyreIds.length + ' tyres', U.day(a.inspectionDue) < TODAY ? 'inspection overdue since ' + dShort(a.inspectionDue) : 'next HTS inspection ' + dShort(a.inspectionDue)].filter(Boolean).join(' · ');
    drawRail(a); card.innerHTML = ''; pickTyre(S.t);
    if (api) api.load(spec(a), first ? true : undefined);
    else if (V3.failed) flat();
    else { var w = $('#v3Wait', root); if (w) w.innerHTML = vehicleArt(a.type, null, 560) + '<span>Loading the 3D view</span>'; }
  }
  function flat() {
    var a = S.a; stage.innerHTML = '<div class="v3-flat">' + vehicleArt(a.type, litFor(a.id), 640) + '</div>';
  }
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
  var go = function (m) {
    if (!alive) return;
    if (!m.webglOK()) { V3.failed = true; flat(); return; }
    try {
      api = v3Mount(m, stage, { baseX: function () { return innerWidth >= 1000 ? -($('.v3-side', root).offsetWidth + 24) / 2 / root.offsetWidth : 0; }, onSelect: function (id) { pickTyre(id); }, onFrame: function (p) { pos = p; drawLead(); } });
      api.load(spec(S.a), true);
    } catch { api = null; V3.failed = true; flat(); }
  };
  v3Ready().then(go, function () { if (alive) { V3.failed = true; flat(); } });
}

