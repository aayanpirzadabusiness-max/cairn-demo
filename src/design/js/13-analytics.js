/* ======================================================================
   VIEW: Business dashboard
   ====================================================================== */
VIEWS.dashboard = function (el) {
  var weeks = Math.ceil((TODAY - D.meta.openedDay + 1) / 7), W = [];
  for (var i = 0; i < weeks; i++) W.push({ planned: 0, emergency: 0, clients: 0, start: D.meta.openedDay + i * 7 });
  D.jobs.forEach(function (j) { var k = Math.floor((j.day - D.meta.openedDay) / 7); if (W[k] && j.kind === 'planned') W[k].planned++; });
  D.callouts.forEach(function (co) { var k = Math.floor((co.day - D.meta.openedDay) / 7); if (W[k]) W[k].emergency++; });
  D.clients.forEach(function (c) { var k = Math.floor((U.day(c.joined) - D.meta.openedDay) / 7); if (W[k]) W[k].clients++; });
  var planned = D.jobs.filter(function (j) { return j.kind === 'planned'; }), emerg = D.callouts;
  var share = Math.round(planned.length / (planned.length + emerg.length) * 100);
  var miP = planned.reduce(function (s, j) { return s + 2 * mMi('BASE', D.clientById[j.clientId].districtKey); }, 0), miE = emerg.reduce(function (s, co) { return s + 2 * mMi('BASE', D.clientById[co.clientId].districtKey); }, 0);
  var perP = planned.reduce(function (s, j) { return s + j.assets; }, 0);
  var income = D.fittings.reduce(function (s, f) { var co = D.cohorts[D.tyreById[f.tyreId].role]; return s + co.price + co.fitting; }, 0);
  var upsell = [];
  D.assets.forEach(function (a) { (FACTS.byAsset[a.id] || []).forEach(function (x) { if (x.key === 'shoulder' && laserFor(a)) upsell.push({ kind: 'Laser wheel alignment', a: a, d: x.detail + ', ' + laserFor(a), v: ASSUME.alignPrice }); }); });
  var g = FC.get();
  /* new tyres due on a car or van: offer the alignment at the same visit */
  D.assets.forEach(function (a) { if (!laserFor(a) || (FACTS.byAsset[a.id] || []).some(function (x) { return x.key === 'shoulder'; })) return; var due = a.tyreIds.map(function (id) { return g.byTyre[id]; }).filter(function (f) { return !f.none && f.p50 <= 60; }); if (!due.length) return; var mx = Math.max.apply(null, due.map(function (f) { return f.p50; })); upsell.push({ kind: 'Laser alignment with new tyres', a: a, d: due.length + ' ' + plural(due.length, 'tyre') + (mx <= 0 ? ' due now' : ' due within ' + daysTxt(mx)) + ', ' + laserFor(a) + ' alignment', v: ASSUME.alignPrice }); });
  D.assets.forEach(function (a) { if (a.cls !== 'HGV' && a.cls !== 'LCV') return; var soon = a.tyreIds.some(function (id) { var f = g.byTyre[id]; return !f.none && f.p50 <= 45; }); if (soon) upsell.push({ kind: 'Eco tyres at the next change', a: a, d: n(a.annualUse) + ' miles a year: low rolling resistance tyres save fuel', v: Math.round(a.annualUse / ASSUME.vehMpg[a.cls] * 4.546 * ASSUME.fuel * ASSUME.ecoPct / 100) }); });
  D.clients.filter(function (c) { return c.segment === 'agri'; }).forEach(function (c) { upsell.push({ kind: 'Farm tyre advice', a: D.assetById[c.assetIds[0]], d: 'The right tyre for each of ' + c.assetIds.length + ' machines and the ground it works', v: 0 }); });
  var byKind = {}; upsell.forEach(function (u) { (byKind[u.kind] = byKind[u.kind] || []).push(u); });
  var mx = Math.max.apply(null, W.map(function (w) { return w.planned + w.emergency; }).concat([1]));
  why('db-share', 'Planned share of jobs', '<p>Planned visits against emergency callouts since HTS opened. Planned work is cheaper to run and is what the forecasts aim to grow.</p><table><tr><td>Planned visits</td><td>' + planned.length + '</td></tr><tr><td>Emergency callouts</td><td>' + emerg.length + '</td></tr></table>');
  why('db-miles', 'Miles per job', '<p>Return road distance from the HTS workshop to each client\'s postcode district, routed with OSRM. Planned visits cover several vehicles in one trip.</p><table><tr><td>Per planned visit</td><td>' + n(miP / planned.length) + ' miles, ' + (perP / planned.length).toFixed(1) + ' vehicles</td></tr><tr><td>Per vehicle on planned visits</td><td>' + n(miP / perP) + ' miles</td></tr><tr><td>Per callout</td><td>' + n(miE / emerg.length) + ' miles, 1 vehicle</td></tr></table>');
  why('db-income', 'Tyre sales and fitting', '<p>Tyres fitted by HTS for fleet clients since ' + dLong(D.meta.opened) + ', at the list price and fitting charge in CAIRN for each tyre type. An estimate: real figures come from Bookar invoices.</p><table><tr><td>Tyres fitted</td><td>' + D.fittings.length + '</td></tr><tr><td>Estimated value</td><td>' + fmtGBP(income) + '</td></tr></table>');
  var mP = n(miP / perP), mE = n(miE / emerg.length);
  var UPU = { 'Laser wheel alignment': 'cars and vans', 'Laser alignment with new tyres': 'cars and vans', 'Eco tyres at the next change': 'vehicles', 'Farm tyre advice': 'farm clients' };
  function upItem(u) { return '<li><span class="up-who"><span class="reg' + (u.a.reg ? '' : ' id') + '">' + esc(u.a.ident) + '</span><span>' + esc(D.clientById[u.a.clientId].name) + '</span></span><span class="up-d">' + esc(u.d) + '</span></li>'; }
  el.innerHTML =
    '<header class="ws-head db-head"><div><h1>Performance &amp; Analytics</h1><p class="ws-ctx"><span>The ' + weeks + ' weeks since HTS opened on ' + dLong(D.meta.opened) + '</span><span class="db-watch">Jobs, callouts and sign-ups from the sample data</span></p></div></header>' +
    /* the answer leads, from the same figures the chart below breaks down by week */
    '<section class="lead" aria-label="The answer so far"><h2 class="lead-h"><span class="lead-n" data-count>' + whyBtn('db-share', share + '%') + '</span> of jobs were planned visits, not callouts</h2>' +
      '<p class="statline"><span><b>' + planned.length + '</b> planned visits and <b>' + emerg.length + '</b> callouts</span>' +
        '<span><b>' + whyBtn('db-miles', mP) + '</b> miles per vehicle on a planned visit, against <b>' + mE + '</b> on a callout</span>' +
        '<span><b>' + whyBtn('db-income', fmtGBP(income)) + '</b> tyre sales and fitting, estimated at list prices</span>' +
        '<span><b>' + D.clients.length + '</b> fleet clients, ' + D.assets.length + ' vehicles and machines</span></p></section>' +
    '<section class="db-grid"><div class="panel db-chart"><div class="list-head db-ch"><h2 id="dbJh">Jobs by week</h2><div class="seg" role="group" aria-label="What the weekly chart shows"><button type="button" data-dbm="jobs" aria-pressed="true">Jobs</button><button type="button" data-dbm="share" aria-pressed="false">Planned share</button><button type="button" data-dbm="clients" aria-pressed="false">Clients signed</button></div></div>' +
      '<div class="db-leg" id="dbLeg"></div><div class="dbc-wrap"><div class="dbc" id="dbJobs" tabindex="0" role="group" aria-labelledby="dbJh" aria-describedby="dbJobsTip"></div><div class="dbc-tip" id="dbJobsTip" role="status" aria-live="polite"></div></div></div>' +
      '<div class="panel db-chart"><div class="list-head db-ch"><h2 id="dbCh">Fleet clients signed</h2><span class="stamp">Running total</span></div>' +
      '<div class="dbc-wrap"><div class="dbc" id="dbClients" tabindex="0" role="group" aria-labelledby="dbCh" aria-describedby="dbClientsTip"></div><div class="dbc-tip" id="dbClientsTip" role="status" aria-live="polite"></div></div></div></section>' +
    '<section class="panel db-up"><div class="list-head"><h2>Extra work spotted</h2><span class="stamp">From readings and forecasts. Values are estimates.</span></div><div class="up-cards">' +
      Object.keys(byKind).map(function (k) {
        var L = byKind[k], val = L.reduce(function (s, u) { return s + u.v; }, 0);
        return '<article class="up-card"><div class="up-top">' + vehicleArt(L[0].a.type, null, 128) + '<div><h3>' + esc(k) + '</h3><p><b class="tnum">' + L.length + '</b> ' + (UPU[k] || 'vehicles') + (val ? ' · about <b class="tnum">' + aboutGBP(val) + '</b> of work' : ' · builds trust with farm clients') + '</p></div></div>' +
          '<ul class="up-list2">' + L.slice(0, 3).map(upItem).join('') + '</ul>' +
          (L.length > 3 ? '<details class="up-more2"><summary>Show the other ' + (L.length - 3) + '</summary><ul class="up-list2">' + L.slice(3).map(upItem).join('') + '</ul></details>' : '') + '</article>';
      }).join('') + '</div></section>';
  /* weekly charts: one renderer, three measures, a crosshair under the pointer or the arrow keys */
  var cumW = []; W.reduce(function (s, w) { cumW.push(s + w.clients); return s + w.clients; }, 0);
  var MODES = {
    jobs: { leg: '<span><i class="p"></i>Planned</span><span><i class="e"></i>Callouts</span>', max: mx, segs: function (w) { return [['e', w.emergency], ['p', w.planned]]; }, lab: function (w) { return String(w.planned + w.emergency); },
      tip: function (w) { return w.planned + ' planned, ' + w.emergency + ' ' + plural(w.emergency, 'callout'); } },
    share: { leg: '<span><i class="p"></i>Planned share of the week\'s jobs</span>', max: 100, segs: function (w) { var t = w.planned + w.emergency; return [['p', t ? w.planned / t * 100 : 0]]; }, lab: function (w) { var t = w.planned + w.emergency; return t ? Math.round(w.planned / t * 100) + '%' : '–'; },
      tip: function (w) { var t = w.planned + w.emergency; return t ? Math.round(w.planned / t * 100) + '% planned: ' + w.planned + ' of ' + t + ' jobs' : 'No jobs yet'; } },
    clients: { leg: '<span><i class="c"></i>New fleet clients that week</span>', max: Math.max.apply(null, W.map(function (w) { return w.clients; }).concat([1])), segs: function (w) { return [['c', w.clients]]; }, lab: function (w) { return String(w.clients); },
      tip: function (w) { return w.clients + ' new ' + plural(w.clients, 'client'); } }
  };
  function wkLab(i) { return i === W.length - 1 ? 'Week so far' : dShort(U.iso(W[i].start)); }
  function cols(rows, max, last) { return rows.map(function (r, i) { return '<div class="dbc-col' + (i === last ? ' is-now' : '') + '" style="--i:' + Math.min(i, 10) + '"><span class="dbc-bar">' + r.segs.map(function (s) { return '<i class="' + s[0] + '" style="height:' + (s[1] / max * 100) + '%"></i>'; }).join('') + '</span><span class="dbc-n">' + r.lab + '</span><span class="dbc-x">' + r.x + '</span></div>'; }).join(''); }
  var mode = 'jobs';
  function drawJobs() { var M = MODES[mode]; $('#dbLeg').innerHTML = M.leg; $('#dbJobs').innerHTML = cols(W.map(function (w, i) { return { segs: M.segs(w), lab: M.lab(w), x: wkLab(i) }; }), M.max, W.length - 1); $('#dbJobs').setAttribute('data-mode', mode); hot($('#dbJobs'), -1); }
  $('#dbClients').innerHTML = cols(W.map(function (w, i) { return { segs: [['c', cumW[i]]], lab: String(cumW[i]), x: dShort(U.iso(w.start)) }; }), D.clients.length, W.length - 1);
  function tipFor(box, i) {
    if (box.id === 'dbJobs') return '<b>' + (i === W.length - 1 ? 'Week so far' : 'Week of ' + dShort(U.iso(W[i].start))) + '</b>' + MODES[mode].tip(W[i]);
    return '<b>Week of ' + dShort(U.iso(W[i].start)) + '</b>' + cumW[i] + ' fleet ' + plural(cumW[i], 'client') + (W[i].clients ? ', ' + W[i].clients + ' new' : '');
  }
  function hot(box, i) {
    var cs = $all('.dbc-col', box), tip = box.parentNode.querySelector('.dbc-tip');
    cs.forEach(function (c, k) { c.classList.toggle('is-hot', k === i); });
    box._hot = i;
    if (i < 0 || !cs[i]) { tip.classList.remove('on'); return; }
    var wr = box.parentNode.getBoundingClientRect(), cr = cs[i].getBoundingClientRect(), bar = cs[i].querySelector('.dbc-bar').getBoundingClientRect();
    tip.innerHTML = tipFor(box, i);
    var x = cr.left - wr.left + cr.width / 2, tw = tip.offsetWidth, lx = Math.max(4, Math.min(wr.width - tw - 4, x - tw / 2));
    tip.style.transform = 'translate(' + lx + 'px,' + Math.max(0, bar.top - wr.top - 6) + 'px) translateY(-100%)';
    tip.classList.add('on');
  }
  [$('#dbJobs'), $('#dbClients')].forEach(function (box) {
    box.addEventListener('pointermove', function (e) { var r = box.getBoundingClientRect(), cs = box.children.length, i = Math.floor((e.clientX - r.left) / r.width * cs); i = Math.max(0, Math.min(cs - 1, i)); if (i !== box._hot) hot(box, i); });
    box.addEventListener('pointerleave', function () { hot(box, -1); });
    box.addEventListener('blur', function () { hot(box, -1); });
    box.addEventListener('keydown', function (e) {
      var cs = box.children.length, i = box._hot == null || box._hot < 0 ? cs - 1 : box._hot;
      if (e.key === 'ArrowLeft') i = Math.max(0, i - 1); else if (e.key === 'ArrowRight') i = Math.min(cs - 1, i + 1); else if (e.key === 'Home') i = 0; else if (e.key === 'End') i = cs - 1; else return;
      e.preventDefault(); hot(box, i);
    });
  });
  el.addEventListener('click', function (e) { var b = e.target.closest('[data-dbm]'); if (!b || b.getAttribute('data-dbm') === mode) return; mode = b.getAttribute('data-dbm'); $all('[data-dbm]', el).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); drawJobs(); });
  drawJobs();
};


