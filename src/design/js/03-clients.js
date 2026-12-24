/* ======================================================================
   VIEW: Fleet register
   ====================================================================== */
var REG = { group: 'All', q: '', issue: null, sort: 'need', stat: 'all' };
/* a client's status is its most urgent vehicle: act now, to plan, or all clear */
function clientLevel(c) { var l = FACTS.byClient[c.id]; return l && l.length ? l[0].f.level : 'green'; }
function regFilter() {
  var qq = REG.q.trim().toLowerCase();
  return D.clients.filter(function (c) {
    if (REG.group !== 'All' && c.group !== REG.group) return false;
    if (REG.stat !== 'all' && clientLevel(c) !== REG.stat) return false;
    if (REG.issue && !c.assetIds.some(function (id) { return FACTS.assetsFlagged[REG.issue][id]; })) return false;
    if (!qq) return true;
    return (c.name + ' ' + c.town + ' ' + c.district + ' ' + c.segmentLabel).toLowerCase().indexOf(qq) >= 0;
  });
}
/* the client list as a spreadsheet file, in the order on screen; job references are Bookar's */
function exportClients(list) {
  list = list || regFilter();
  var cell = function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  var W = { red: 'Act now', amber: 'To plan', green: 'All clear' };
  var rowsOut = [['Client', 'Type', 'Town', 'Postcode district', 'Area', 'Drive from Invergordon', 'Vehicles', 'Act now', 'To plan', 'All clear', 'Status', 'What needs doing first', 'Last planned visit', 'Bookar job']];
  list.forEach(function (c) {
    var cnt = { red: 0, amber: 0, green: 0 }; c.assetIds.forEach(function (id) { cnt[levelOf(id)]++; });
    var top = FACTS.byClient[c.id][0], jobs = D.jobs.filter(function (j) { return j.clientId === c.id && j.kind === 'planned'; }), last = jobs[jobs.length - 1];
    rowsOut.push([c.name, c.segmentLabel, c.town, c.district, c.zoneName, DRIVE.districts[c.districtKey] ? driveTxt(c.districtKey) : '', c.assetIds.length, cnt.red, cnt.amber, cnt.green, W[clientLevel(c)], top ? ISSUE[top.f.key].short : 'All clear', last ? last.date : '', last ? last.bookar : '']);
  });
  var csv = '\ufeff' + rowsOut.map(function (r) { return r.map(cell).join(','); }).join('\r\n');
  var name = 'TyrelogIQ clients ' + D.meta.today + ' sample data.csv';
  var plain = function () {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };
  /* inside the Claude artifact viewer a page may only hand over a file through its downloads capability */
  if (DL_CAP) DL_CAP.then(function (dl) { if (dl) return dl.save({ filename: name, data: csv }); plain(); }).catch(function () {}); else plain();
  return list.length;
}
var DL_CAP = null; try { if (window.claude && typeof window.claude.use === 'function') DL_CAP = window.claude.use('downloads'); } catch { DL_CAP = null; }
/* every client is a light at its true place on the land; search, a status or a job to plan puts the others out */
VIEWS.register = function (el, q) {
  registerActionWhys();
  var red = FACTS.redAssets, groups = ['Hauliers', 'Fuel distributors', 'Council-type fleet', 'Farms and agri contractors', 'Plant and construction', 'Other fleets'], cnt = { red: 0, amber: 0, green: 0 };
  D.clients.forEach(function (c) { cnt[clientLevel(c)]++; });
  var ns = D.clients.slice().sort(function (a, b) { return a.lat - b.lat; }), plan = ['steer10', 'legal', 'bulge', 'policy', 'pressure', 'shoulder', 'retorque', 'overdue'].map(function (k) { return { k: k, v: Object.keys(FACTS.assetsFlagged[k]).length }; }).filter(function (x) { return x.v; }).sort(function (x, y) { return (ISSUE[y.k].level === 'red') - (ISSUE[x.k].level === 'red') || y.v - x.v; });
  el.innerHTML = '<div class="world cl"><section class="cl-scene" aria-labelledby="clH"><div class="w-pic" data-pic="north"></div><div class="w-veil" aria-hidden="true"></div><canvas class="cl-lights" id="clLights" aria-hidden="true"></canvas><svg class="v3-lead" id="clLead" aria-hidden="true"></svg><div class="cl-tag" id="clTag" hidden></div>' +
      '<header class="cl-top"><h1 class="w-h1" id="clH">' + D.clients.length + ' fleets, ' + esc(ns[0].town) + ' to ' + esc(ns[ns.length - 1].town) + '.</h1>' +
        '<p class="w-sub">Each light is a client. ' + (red.length ? whyBtn('need-now', '<b>' + n(red.length) + '</b>') + ' ' + plural(red.length, 'vehicle', 'vehicles') + ' cannot go out until a tyre is changed; ' : whyBtn('need-now', '<b>0</b>') + ' vehicles are held off the road; ') + whyBtn('on-schedule', '<b>' + Math.round(100 * FACTS.onSchedule / D.assets.length) + '%</b>') + ' of tyre checks are on schedule.</p>' +
        '<div class="cl-find"><label class="sr-only" for="regq">Find a client</label><input id="regq" type="search" placeholder="Name, town or postcode" autocomplete="off" value="' + esc(REG.q) + '"></div>' +
        '<div class="cl-stat" role="group" aria-label="Client status">' + [['all', 'All', D.clients.length], ['red', 'Act now', cnt.red], ['amber', 'To plan', cnt.amber], ['green', 'All clear', cnt.green]].map(function (x) { return '<button type="button" data-st="' + x[0] + '" aria-pressed="' + (REG.stat === x[0]) + '"><i data-lv="' + x[0] + '" aria-hidden="true"></i>' + x[1] + ' <span class="tnum">' + x[2] + '</span></button>'; }).join('') + '</div></header>' +
      '<aside class="cl-card w-glass" id="clCard" aria-live="polite" aria-label="Client"></aside>' +
      '<div class="cl-plan"><p>What to plan</p><div role="group" aria-label="Show the clients with">' + plan.map(function (x) { return '<button type="button" data-issue="' + x.k + '" aria-pressed="' + (REG.issue === x.k) + '" data-lv="' + ISSUE[x.k].level + '"><b class="tnum">' + n(x.v) + '</b> ' + esc(ISSUE[x.k].short) + '</button>'; }).join('') + '</div></div></section>' +
    '<section class="cl-all w-in" aria-labelledby="clh"><div class="pv-h"><h2 class="w-h2" id="clh">Every client<span class="cl-count tnum" id="clCount"></span></h2><div class="w-row">' +
        '<label class="w-pick" for="clSec">Type<select id="clSec">' + ['All'].concat(groups).map(function (g) { return '<option' + (REG.group === g ? ' selected' : '') + '>' + esc(g) + '</option>'; }).join('') + '</select></label>' +
        '<label class="w-pick" for="clSort">First<select id="clSort">' + [['need', 'Most urgent'], ['name', 'Name'], ['drive', 'Nearest'], ['far', 'Furthest'], ['veh', 'Largest fleet'], ['visit', 'Longest since a visit']].map(function (o) { return '<option value="' + o[0] + '"' + (REG.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
        '<button type="button" class="w-btn sm" id="clExport">Export list</button></div></div><p class="sr-only" id="clExportMsg" role="status"></p><div id="issueBar"></div><div class="pv-l" id="clientRows"></div><button type="button" class="w-btn cl-long" id="clLong"></button><p class="w-note cl-foot">Job references come from your own job system. The live link is set up with you.</p></section></div>';
  var alive = true, sel = null, hov = null, pts = {}, cv = $('#clLights', el), scene = $('.cl-scene', el);
  var driveMin = function (c) { var d = DRIVE.districts[c.districtKey]; return d ? d.min : 0; }, lastJob = function (c) { var j = D.jobs.filter(function (x) { return x.clientId === c.id && x.kind === 'planned'; }); return j[j.length - 1]; };
  var rank = function (c) { var l = FACTS.byClient[c.id]; return l.length ? l[0].f.rank : 99; }, COL = { red: '255,72,58', amber: '255,176,54', green: '255,226,188' };

  /* the land */
  function place() { var w = cv.clientWidth, h = cv.clientHeight; pts = {}; D.clients.forEach(function (c) { var p = worldAt('north', c.lon, c.lat, w, h); if (p && p.x > 0 && p.x < w && p.y > 40 && p.y < h) { p.r = Math.max(2, Math.min(5, 2 + Math.sqrt(c.assetIds.length) * 0.42)); p.c = COL[clientLevel(c)]; if (clientLevel(c) === 'green') p.r *= 0.8; p.id = c.id; pts[c.id] = p; } });
    /* fleets in the same town are nudged a few pixels apart, so each has its own light to press */
    var L = Object.keys(pts).map(function (k) { return pts[k]; }), t, i, j; for (t = 0; t < 14; t++) for (i = 0; i < L.length; i++) for (j = i + 1; j < L.length; j++) { var dx = L[j].x - L[i].x || (i % 3 - 1) * 0.4 + 0.1, dy = L[j].y - L[i].y || (j % 3 - 1) * 0.3 + 0.1, d = Math.hypot(dx, dy), g = 15; if (d < g) { var k = (g - d) / d * 0.3; L[i].x -= dx * k; L[i].y -= dy * k * 0.7; L[j].x += dx * k; L[j].y += dy * k * 0.7; } }
    draw(); }
  function draw() {
    var on = {}; REG.shown.forEach(function (c) { on[c.id] = 1; }); var list = Object.keys(pts).map(function (k) { return pts[k]; }).sort(function (a, b) { return (on[a.id] || 0) - (on[b.id] || 0); });
    worldLights(cv, list, function (p) { return on[p.id] ? 1 : 0.10; });
    var lead = $('#clLead', el), p = sel && pts[sel], cr = $('#clCard', el).getBoundingClientRect(), R = scene.getBoundingClientRect();
    if (p && innerWidth >= 1000) sceneTether(lead, R.width, R.height, [{ a: [cr.left - R.left, cr.top - R.top + 40], b: [p.x + 5, p.y - 5], run: 40 }]); else lead.innerHTML = '';
    var h = hov && hov !== sel && pts[hov], tag = $('#clTag', el); tag.hidden = !h; if (h) { var c = D.clientById[hov]; tag.innerHTML = '<b>' + esc(c.name) + '</b><span>' + esc(c.town) + ', ' + c.assetIds.length + ' ' + plural(c.assetIds.length, 'vehicle') + '</span>'; tag.style.transform = 'translate(' + Math.round(Math.min(h.x + 14, R.width - tag.offsetWidth - 12)) + 'px,' + Math.round(cv.offsetTop + h.y - tag.offsetHeight - 10) + 'px)'; }
  }
  function near(e) { var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = null, bd = e.pointerType === 'touch' ? 30 : 20, on = {}; REG.shown.forEach(function (c) { on[c.id] = 1; }); Object.keys(pts).forEach(function (k) { var d = Math.hypot(pts[k].x - x, pts[k].y - y); if (on[k] && d < bd) { bd = d; best = k; } }); return best; }
  cv.addEventListener('pointermove', function (e) { var k = near(e); if (k !== hov) { hov = k; cv.style.cursor = k ? 'pointer' : ''; draw(); } });
  cv.addEventListener('pointerleave', function () { if (hov) { hov = null; draw(); } });
  cv.addEventListener('click', function (e) { var k = near(e); if (k) show(k); });

  /* one client: the vehicle that matters, why, and where to go next */
  function show(id) {
    sel = id; var c = D.clientById[id], card = $('#clCard', el); if (!c) { card.innerHTML = '<p class="cl-none">No clients match. Clear the filters or try a town such as Wick or Portree.</p>'; draw(); return; }
    var top = FACTS.byClient[id][0], a = D.assetById[top ? top.assetId : c.assetIds[0]], f = top && top.f, t = f && f.tyre, flagged = {}; FACTS.byClient[id].forEach(function (x) { flagged[x.assetId] = 1; }); var more = Object.keys(flagged).length - 1, last = lastJob(c);
    card.innerHTML = '<p class="cl-w">' + esc(c.segmentLabel) + ', ' + esc(c.town) + (DRIVE.districts[c.districtKey] ? ', a town ' + driveTxt(c.districtKey) + ' away' : '') + '</p><h2>' + esc(c.name) + '</h2><div class="cl-v">' + vehStill(a) + '</div><p class="cl-pl">' + plate(a) + '<span>' + esc(a.typeLabel) + '</span></p>' +
      (f ? '<p class="cl-say"><b data-lv="' + f.level + '">' + esc(ISSUE[f.key].short) + '.</b> ' + (t ? esc(t.posLabel) + (f.detail ? ', ' + esc(f.detail) : '') + '. ' : '') + esc(ISSUE[f.key].d) + '</p>' : '<p class="cl-say"><b data-lv="green">All clear</b> at the latest reading of every tyre.</p>') +
      '<p class="w-note">' + c.assetIds.length + ' ' + plural(c.assetIds.length, 'vehicle') + ' in all' + (more > 0 ? ', ' + more + ' more flagged' : '') + '. ' + (last ? 'Last visit ' + dShort(last.date) + ', job ' + esc(last.bookar) + '.' : 'First tyre check due ' + dShort(D.assetById[c.assetIds[0]].inspectionDue) + '.') + '</p>' +
      '<a class="w-go" href="#/portal?c=' + id + '">Open their Fleet Portal</a><button type="button" class="w-link" data-clopen="' + a.id + '" data-c="' + id + '">See all ' + c.assetIds.length + ' ' + plural(c.assetIds.length, 'vehicle') + '</button>';
    draw();
  }
  function rows() {
    var list = regFilter(), K = { name: function (a, b) { return a.name.localeCompare(b.name); }, drive: function (a, b) { return driveMin(a) - driveMin(b); }, far: function (a, b) { return driveMin(b) - driveMin(a); }, veh: function (a, b) { return b.assetIds.length - a.assetIds.length; }, need: function (a, b) { return rank(a) - rank(b); }, visit: function (a, b) { var x = lastJob(a), y = lastJob(b); return (x ? x.date : '') < (y ? y.date : '') ? -1 : 1; } };
    list.sort(function (a, b) { return (K[REG.sort] || K.need)(a, b) || a.name.localeCompare(b.name); }); REG.shown = list;
    $('#clCount').textContent = list.length === D.clients.length ? '' : ' ' + list.length + ' of ' + D.clients.length;
    $('#issueBar').innerHTML = REG.issue ? '<p class="cl-issue">' + statusWord(ISSUE[REG.issue].level, ISSUE[REG.issue].short) + '<span>' + esc(ISSUE[REG.issue].d) + '</span><button type="button" class="w-link" id="clearIssue">Show all clients</button></p>' : '';
    $('#clientRows').innerHTML = list.length ? list.map(function (c, at) {
      var is = FACTS.byClient[c.id], top = is[0], fl = {}; is.forEach(function (x) { fl[x.assetId] = 1; }); var k = Object.keys(fl).length, last = lastJob(c);
      return '<div class="crow"' + (at >= 10 && !REG.long ? ' hidden' : '') + ' data-c="' + c.id + '" tabindex="0" role="button" aria-label="' + esc(c.name) + '. Open client">' + vehStill(D.assetById[top ? top.assetId : c.assetIds[0]]) + '<div><b>' + esc(c.name) + '</b><small>' + esc(c.segmentLabel) + ', ' + esc(c.town) + '</small></div>' +
        '<div class="pv-say">' + (top ? statusWord(top.f.level, ISSUE[top.f.key].short) + (k > 1 ? '<small>and ' + (k - 1) + ' more ' + plural(k - 1, 'vehicle') + ' to look at</small>' : '') : statusWord('green', 'All clear')) + '</div><div class="pv-d">' + c.assetIds.length + ' ' + plural(c.assetIds.length, 'vehicle') + '<small>' + (DRIVE.districts[c.districtKey] ? driveTxt(c.districtKey) + ' away' : '') + '</small></div><div class="pv-d">' + (last ? 'Visited ' + dShort(last.date) + '<small>Job ' + esc(last.bookar) + '</small>' : 'Not visited yet<small>due ' + dShort(D.assetById[c.assetIds[0]].inspectionDue) + '</small>') + '</div></div>';
    }).join('') : '<p class="cl-none">No clients match. Clear the filters or try a town such as Wick or Portree.</p>';
    var lg = $('#clLong'); lg.hidden = list.length <= 10; lg.textContent = REG.long ? 'Show the first 10' : 'Show all ' + list.length;
    if (!list.some(function (c) { return c.id === sel; })) { var b = list.slice().sort(function (x, y) { return rank(x) - rank(y); })[0]; show(b ? b.id : null); } else draw();
  }
  var press = function (sel2, b) { $all(sel2, el).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); };
  $('#regq').addEventListener('input', function (e) { REG.q = e.target.value; rows(); });
  $('#clSec').addEventListener('change', function (e) { REG.group = e.target.value; rows(); });
  $('#clSort').addEventListener('change', function (e) { REG.sort = e.target.value; rows(); });
  $('#clExport').addEventListener('click', function () { var k = exportClients(REG.shown), b = this; $('#clExportMsg').textContent = 'Downloaded ' + k + ' ' + plural(k, 'client') + ' as a spreadsheet file.'; b.style.width = b.offsetWidth + 'px'; b.textContent = 'Exported'; b.classList.add('is-done'); clearTimeout(b._t); b._t = setTimeout(function () { b.textContent = 'Export list'; b.style.width = ''; b.classList.remove('is-done'); }, 2200); });
  el.addEventListener('click', function (e) {
    var b;
    if ((b = e.target.closest('[data-st]'))) { REG.stat = b.getAttribute('data-st'); press('[data-st]', b); rows(); }
    else if ((b = e.target.closest('[data-issue]'))) { var k = b.getAttribute('data-issue'); REG.issue = REG.issue === k ? null : k; press('[data-issue]', REG.issue ? b : null); rows(); }
    else if (e.target.closest('#clLong')) { REG.long = !REG.long; rows(); if (!REG.long) $('#clh').scrollIntoView({ block: 'start' }); }
    else if (e.target.closest('#clearIssue')) { REG.issue = null; press('[data-issue]', null); rows(); }
    else if ((b = e.target.closest('[data-clopen]'))) openClient(b.getAttribute('data-c'), b.getAttribute('data-clopen'));
    else if ((b = e.target.closest('.crow[data-c]'))) openClient(b.getAttribute('data-c'));
  });
  $('#clientRows').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { var tr = e.target.closest('.crow[data-c]'); if (tr) { e.preventDefault(); openClient(tr.getAttribute('data-c')); } } });
  var onSize = function () { place(); }; addEventListener('resize', onSize); var prev = LEAVE; LEAVE = function () { alive = false; removeEventListener('resize', onSize); if (prev) prev(); };
  rows(); place(); requestAnimationFrame(function () { if (alive) place(); });
  if (q.c) openClient(q.c, q.a);
};

/* Client sheet: every vehicle, its outline and what needs doing */
function openClient(cid, focusAsset) {
  var c = D.clientById[cid]; if (!c) return;
  var dlg = $('#clientDialog');
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.id = 'clientDialog'; dlg.setAttribute('aria-labelledby', 'cdTitle');
    document.body.appendChild(dlg);
    dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
    dlg.addEventListener('close', function () { if (dlg._opener && dlg._opener.focus) dlg._opener.focus(); if (/[?&]c=/.test(location.hash)) history.replaceState(null, '', '#/register'); });
  }
  var assets = c.assetIds.map(function (id) { return D.assetById[id]; });
  assets.sort(function (a, b) { var wa = worstOf(a.id), wb = worstOf(b.id); return (wa ? wa.rank : 99) - (wb ? wb.rank : 99); });
  dlg.innerHTML = '<div class="side-sheet"><header class="ss-head"><div><h2 id="cdTitle" tabindex="-1" autofocus>' + esc(c.name) + '</h2><p class="ac-sub">' + esc(c.segmentLabel) + ' in ' + esc(c.town) + ', ' + c.district + '. Client since ' + dLong(c.joined) + '. Contact: ' + esc(c.contact) + '.</p><a class="btn small cd-portal" href="#/portal?c=' + c.id + '">Open their Fleet Portal</a></div>' +
    '<button class="iconbtn" data-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>' +
    '<div class="ss-body">' + assets.map(function (a) {
      var w = worstOf(a.id), nRead = a.tyreIds.reduce(function (s, id) { return s + D.tyreById[id].readings.length; }, 0), test = a.dvsa ? 'Annual test due ' + dLong(a.dvsa.nextDue) : (a.basis === 'hours' ? 'No annual test' : 'First annual test at 3 years');
      return '<article class="asset-card" id="as-' + a.id + '">' + vehStill(a) + '<div><p class="ac-top">' + plate(a) + '<span>' + esc(a.typeLabel) + '</span></p><p class="ac-main">' + (w ? statusWord(w.level, ISSUE[w.key].short + (w.tyre ? ', ' + w.tyre.posLabel.toLowerCase() : '') + (w.detail ? ': ' + w.detail : '')) : statusWord('green', 'All clear at the latest reading')) + '</p>' +
        '<p class="ac-sub">' + esc(a.make) + ', ' + a.year + ', fleet no. ' + esc(a.fleetNo) + '. About ' + n(a.annualUse) + (a.basis === 'hours' ? ' engine hours' : ' miles') + ' a year. ' + test + '. ' + (nRead ? n(nRead) + ' readings since ' + dShort(D.meta.opened) : 'Awaiting first tyre check') + '.</p></div></article>';
    }).join('') + '</div></div>';
  openDialog(dlg, document.activeElement);
  if (focusAsset) { var t = $('#as-' + focusAsset, dlg); if (t) { t.classList.add('hl'); t.scrollIntoView({ block: 'center' }); } }
}

