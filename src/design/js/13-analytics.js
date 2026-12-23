/* ======================================================================
   VIEW: Performance & Analytics
   One mark for one job, over the weeks since opening: planned work stands up, callouts hang down in red.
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
  why('db-share', 'Planned share of jobs', '<p>Planned visits against emergency callouts since HTS opened. Planned work is cheaper to run and is what the forecasts aim to grow.</p><table><tr><td>Planned visits</td><td>' + planned.length + '</td></tr><tr><td>Emergency callouts</td><td>' + emerg.length + '</td></tr></table>');
  why('db-miles', 'Miles per job', '<p>Return road distance from the HTS workshop to each client\'s postcode district, on real roads with no ferries. Planned visits cover several vehicles in one trip.</p><table><tr><td>Per planned visit</td><td>' + n(miP / planned.length) + ' miles, ' + (perP / planned.length).toFixed(1) + ' vehicles</td></tr><tr><td>Per vehicle on planned visits</td><td>' + n(miP / perP) + ' miles</td></tr><tr><td>Per callout</td><td>' + n(miE / emerg.length) + ' miles, 1 vehicle</td></tr></table>');
  why('db-income', 'Tyre sales and fitting', '<p>Tyres fitted by HTS for fleet clients since ' + dLong(D.meta.opened) + ', at the list price and fitting charge in CAIRN for each tyre type. An estimate: real figures come from Bookar invoices.</p><table><tr><td>Tyres fitted</td><td>' + D.fittings.length + '</td></tr><tr><td>Estimated value</td><td>' + fmtGBP(income) + '</td></tr></table>');
  var mP = n(miP / perP), mE = n(miE / emerg.length);
  var UPU = { 'Laser wheel alignment': 'cars and vans', 'Laser alignment with new tyres': 'cars and vans', 'Eco tyres at the next change': 'vehicles', 'Farm tyre advice': 'farm clients' };
  function upItem(u) { return '<li>' + plate(u.a) + '<span><b>' + esc(D.clientById[u.a.clientId].name) + '</b><small>' + esc(u.d) + '</small></span></li>'; }
  var days = TODAY - D.meta.openedDay + 1, byDay = {}, hi = 1, lo = 1, JOB = [];
  planned.forEach(function (j) { (byDay[j.day] = byDay[j.day] || { p: [], e: [] }).p.push(j); }); emerg.forEach(function (c) { (byDay[c.day] = byDay[c.day] || { p: [], e: [] }).e.push(c); });
  Object.keys(byDay).forEach(function (d) { hi = Math.max(hi, byDay[d].p.length); lo = Math.max(lo, byDay[d].e.length); });
  var marks = ''; for (var d = 0; d < days; d++) { var B = byDay[D.meta.openedDay + d]; if (!B) continue; [['p', B.p], ['e', B.e]].forEach(function (q) { q[1].forEach(function (j, k) { marks += '<i class="' + q[0] + '" data-j="' + JOB.length + '" style="--x:' + d + ';--y:' + k + '"></i>'; JOB.push({ k: q[0], j: j, d: d }); }); }); }
  var wk = ''; for (var w0 = 0; w0 < weeks; w0++) wk += '<span style="--x:' + (w0 * 7) + '">' + dShort(U.iso(W[w0].start)) + '</span>';
  var cum = []; W.reduce(function (t, w) { cum.push(t + w.clients); return t + w.clients; }, 0);
  el.innerHTML = '<div class="world pf"><section class="pf-scene" aria-labelledby="pfH"><div class="w-pic" data-pic="west"></div><div class="w-veil" aria-hidden="true"></div>' +
      '<div class="pf-lead lead"><h1 id="pfH"><span class="w-fig pf-n" data-count>' + whyBtn('db-share', share + '%') + '</span><span class="pf-t">of the work was planned.</span></h1>' +
        '<p class="w-sub"><b>' + planned.length + ' visits</b> made before anything failed. <b class="pf-red">' + emerg.length + ' callouts</b> after it did. One mark is one job, since ' + dLong(D.meta.opened) + '.</p></div>' +
      '<div class="pf-strip"><p class="pf-cap" id="pfCap" aria-live="polite">Move along the weeks to read each job.</p><div class="pf-m" id="pfM" tabindex="0" role="group" aria-label="Every job by day. Use the left and right arrow keys." style="--n:' + days + ';--hi:' + hi + ';--lo:' + lo + '"><b class="pf-base"></b><u id="pfHot" hidden></u>' + marks + '</div><div class="pf-x" style="--n:' + days + '" aria-hidden="true">' + wk + '</div></div></section>' +
    '<section class="pf-road w-in" aria-labelledby="pfR"><h2 class="w-h2" id="pfR">A planned visit costs ' + whyBtn('db-miles', mP + ' miles') + ' a vehicle. A callout costs ' + mE + '.</h2><p class="w-sub">On a planned visit one van sees ' + (perP / planned.length).toFixed(1) + ' vehicles on average, so the drive is shared. The roads below are to scale.</p>' +
      '<div class="pf-r" style="--w:' + Math.max(8, (miP / perP) / (miE / emerg.length) * 100).toFixed(1) + '%"><div class="pf-ln"></div>' + vehStill({ type: 'van', clientId: 'C003' }) + '<p><b>' + mP + ' miles</b> planned</p></div><div class="pf-r red" style="--w:100%"><div class="pf-ln"></div>' + vehStill({ type: 'van', clientId: 'C003' }) + '<p><b>' + mE + ' miles</b> called out</p></div></section>' +
    '<section class="pf-grow" aria-labelledby="pfG"><div class="w-pic" data-pic="north"></div><div class="w-veil" aria-hidden="true"></div><canvas id="pfLights" aria-hidden="true"></canvas><div class="w-in pf-gt"><h2 class="w-h1" id="pfG"><span class="w-fig" id="pfC">' + D.clients.length + '</span> fleets in ' + weeks + ' weeks.</h2><p class="w-sub">Each light is a client, lit in the week it joined.</p></div>' +
      '<div class="w-in pf-gs"><button type="button" class="w-btn" id="pfPlay">Play the weeks</button><label class="sr-only" for="pfW">Week</label><input type="range" id="pfW" min="0" max="' + (weeks - 1) + '" value="' + (weeks - 1) + '"><b id="pfWl"></b></div></section>' +
    '<section class="pf-up w-in" aria-labelledby="pfU"><h2 class="w-h1" id="pfU">The next jobs, already spotted.</h2><p class="w-sub">Found in readings and forecasts. HTS has sold and fitted about ' + whyBtn('db-income', '<b>' + fmtGBP(income) + '</b>') + ' of tyres so far, estimated at list prices.</p><div class="pf-ul">' +
      Object.keys(byKind).map(function (k) { var L = byKind[k], val = L.reduce(function (t, u) { return t + u.v; }, 0); return '<details class="up-more2"><summary>' + vehStill(L[0].a) + '<span><b>' + esc(k) + '</b><small>' + L.length + ' ' + (UPU[k] || 'vehicles') + '</small></span><em>' + (/Eco/.test(k) ? 'Could save clients about ' + aboutGBP(val) + ' of fuel a year' : val ? 'About ' + aboutGBP(val) + ' of work' : 'Free advice') + '</em><i aria-hidden="true"></i></summary><ul>' + L.map(upItem).join('') + '</ul></details>'; }).join('') + '</div></section></div>';

  /* read any job: the day under the pointer, or the arrow keys */
  var M = $('#pfM', el), cap = $('#pfCap', el), hotB = $('#pfHot', el), at = -1, alive = true;
  function say(k) {
    var x = JOB[k]; if (!x) return; at = k; $all('i.on', M).forEach(function (m) { m.classList.remove('on'); }); var m = $('[data-j="' + k + '"]', M); m.classList.add('on'); hotB.hidden = false; hotB.style.setProperty('--x', x.d);
    var c = D.clientById[x.j.clientId]; cap.innerHTML = '<b>' + dayName(D.meta.openedDay + x.d) + '.</b> ' + (x.k === 'p' ? 'Planned visit to ' + esc(c.name) + ', ' + esc(c.town) + ': ' + x.j.assets + ' ' + plural(x.j.assets, 'vehicle') + ' checked' + (x.j.tyresFitted ? ', ' + x.j.tyresFitted + ' ' + plural(x.j.tyresFitted, 'tyre') + ' fitted' : '') + '.' : 'Callout at ' + x.j.time + ' to ' + esc(c.name) + ', ' + esc(c.town) + ': ' + esc(x.j.problem.charAt(0).toLowerCase() + x.j.problem.slice(1)) + '.');
  }
  M.addEventListener('pointermove', function (e) { var r = M.getBoundingClientRect(), dd = Math.max(0, Math.min(days - 1, Math.floor((e.clientX - r.left) / r.width * days))), up = e.clientY < $('.pf-base', M).getBoundingClientRect().top, best = -1, bd = 1e9; JOB.forEach(function (x, k) { var q = Math.abs(x.d - dd) * 10 + ((x.k === 'p') === up ? 0 : 4); if (q < bd) { bd = q; best = k; } }); var hit = e.target.getAttribute && e.target.getAttribute('data-j'); if (hit) best = +hit; if (best !== at) say(best); });
  M.addEventListener('keydown', function (e) { var k = e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowLeft' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? JOB.length - 1 : null; if (k === null) return; e.preventDefault(); say(Math.max(0, Math.min(JOB.length - 1, k))); });
  M.addEventListener('click', function (e) { var x = JOB[at]; if (!x) return; location.hash = x.k === 'e' ? '#/triage?v=' + x.j.assetId : '#/portal?c=' + x.j.clientId; });

  /* how the client list grew: the same land as Clients, a week at a time */
  var cv = $('#pfLights', el), wkI = $('#pfW', el), pts = [], timer = 0;
  function place() { var w = cv.clientWidth, h = cv.clientHeight; pts = D.clients.map(function (c) { var q = worldAt('north', c.lon, c.lat, w, h); if (!q) return null; q.r = Math.max(2, Math.min(4.6, 2 + Math.sqrt(c.assetIds.length) * 0.4)); q.w = Math.max(0, Math.floor((U.day(c.joined) - D.meta.openedDay) / 7)); return q; }).filter(Boolean); week(); }
  function week() { var k = +wkI.value; worldLights(cv, pts, function (q) { return q.w <= k ? 1 : 0.05; }); $('#pfC', el).textContent = cum[k]; $('#pfWl', el).textContent = k === weeks - 1 ? 'Today' : 'Week of ' + dShort(U.iso(W[k].start)); wkI.setAttribute('aria-valuetext', $('#pfWl', el).textContent + ', ' + cum[k] + ' clients'); }
  function stop() { clearInterval(timer); timer = 0; $('#pfPlay', el).textContent = 'Play the weeks'; }
  wkI.addEventListener('input', function () { if (timer) stop(); week(); });
  $('#pfPlay', el).addEventListener('click', function () { if (timer) { stop(); return; } wkI.value = 0; week(); this.textContent = 'Stop'; timer = setInterval(function () { if (!alive || +wkI.value >= weeks - 1) { stop(); return; } wkI.value = +wkI.value + 1; week(); }, 420); });
  place(); requestAnimationFrame(function () { if (alive) place(); }); addEventListener('resize', place);
  var prev = LEAVE; LEAVE = function () { alive = false; stop(); removeEventListener('resize', place); if (prev) prev(); };
};
