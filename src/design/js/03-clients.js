/* ======================================================================
   VIEW: Fleet register
   ====================================================================== */
var REG = { group: 'All', q: '', issue: null, sort: 'need', dir: 1, stat: 'all' };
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
  var name = 'CAIRN clients ' + D.meta.today + ' sample data.csv';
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
VIEWS.register = function (el, q) {
  registerActionWhys();
  var red = FACTS.redAssets;
  var pct = Math.round(100 * FACTS.onSchedule / D.assets.length);
  var groups = ['Hauliers', 'Fuel distributors', 'Council-type fleet', 'Farms and agri contractors', 'Plant and construction', 'Other fleets'];

  var greenN = D.assets.length - red.length - FACTS.amberAssets.length;
  el.innerHTML =
    /* the scene: the vehicles that cannot go out, one at a time in 3D, its failed tyre tied to the reason */
    '<section class="cl-scene scene" id="clScene" aria-label="What needs action">' +
      '<div class="cl-stage" id="clStage" aria-hidden="true"></div><div class="sc-vignette" aria-hidden="true"></div><svg class="tether" id="clLead" aria-hidden="true"></svg>' +
      '<header class="ws-head cl-top"><div><h1>Clients</h1><p class="ws-ctx"><span>' + n(D.clients.length) + ' fleets and ' + n(D.assets.length) + ' vehicles, readings since ' + dLong(D.meta.opened) + '</span></p></div>' +
        '<div class="ws-act"><button type="button" class="sc-btn" id="clExport"><span class="lbl-swap"><span>Export list</span><span>Exported</span></span></button><a class="sc-btn" href="#/map">Live Operations</a><a class="btn primary" href="#/check">Check a new fleet</a></div><p class="sr-only" id="clExportMsg" role="status"></p></header>' +
      '<div class="cl-ans">' + (red.length ? statusWord('red', 'Needs action now') + '<h2><span class="cl-big">' + whyBtn('need-now', n(red.length)) + '</span>' + plural(red.length, 'vehicle', 'vehicles') + ' cannot go out until a tyre is changed</h2>' : statusWord('green', 'Nothing grounded') + '<h2><span class="cl-big">' + whyBtn('need-now', '0') + '</span>vehicles are held off the road</h2>') + '</div>' +
      (red.length > 1 ? '<div class="cl-pick" role="group" aria-label="Vehicles that cannot go out">' + red.map(function (a, i) {
        return '<button type="button" class="gx cut-sm cl-p" data-clv="' + a.id + '" aria-pressed="' + (i === 0) + '"><span class="cl-pa" aria-hidden="true">' + vehicleArt(a.type, litFor(a.id), 92) + '</span><span class="cl-pt">' + plate(a) + '<span>' + esc(D.clientById[a.clientId].name) + '</span></span></button>';
      }).join('') + '</div>' : '') +
      '<div class="cl-side">' + (red.length ? '<aside class="gx gx-pad cl-why" id="clWhy" aria-live="polite" aria-label="Why this vehicle cannot go out"></aside>' : '') +
      '<div class="gx gx-pad cl-stat2"><p class="sc-lab">Fleet status, ' + n(D.assets.length) + ' vehicles</p>' + sceneSplit([[red.length, 'red'], [FACTS.amberAssets.length, 'amber'], [greenN, 'green']], { cap: 44 }) +
        '<div class="cl-three"><div><b>' + n(red.length) + '</b>' + sceneMark('red', 'act now') + '</div><div><b>' + n(FACTS.amberAssets.length) + '</b>' + sceneMark('amber', 'to plan') + '</div><div><b>' + n(greenN) + '</b>' + sceneMark('green', 'all clear') + '</div></div>' +
        '<div class="cl-sched">' + sceneArc(pct, 100, { size: 84, inner: whyBtn('on-schedule', pct + '<small>%</small>') }) + '<p class="sc-note"><b>Inspections on schedule</b><br>' + n(FACTS.onSchedule) + ' of ' + n(D.assets.length) + ' vehicles</p></div></div></div>' +
    '</section>' +
    /* three facts for the office, under the scene */
    (function () {
      var far = D.assets.filter(function (a) { return levelOf(a.id) !== 'green'; }).map(function (a) { return { a: a, d: DRIVE.districts[districtOf(a)] }; }).filter(function (x) { return x.d; }).sort(function (x, y) { return y.d.min - x.d.min; })[0];
      var retq = FACTS.counts.retorque;
      return '<dl class="rh-facts cl-facts">' +
        (far ? '<div><dt>Furthest flagged vehicle</dt><dd><b>' + driveTxt(districtOf(far.a)) + '</b> to ' + esc(D.clientById[far.a.clientId].town) + ', ' + far.d.mi + ' miles</dd></div>' : '') +
        '<div><dt>Re-torque checks open</dt><dd><b>' + n(retq) + '</b> ' + plural(retq, 'wheel') + ' fitted, check not yet recorded</dd></div>' +
        '<div><dt>Readings so far</dt><dd><b>' + n(D.tyres.reduce(function (s, x) { return s + x.readings.length; }, 0)) + '</b> since HTS opened on ' + dShort(D.meta.opened) + '</dd></div>' +
      '</dl>';
    })() +

    '<section class="panel plan-list" aria-labelledby="plh">' +
      '<div class="list-head"><h2 id="plh">What to plan</h2><span class="stamp">Ranked by how many vehicles each affects</span></div>' +
      (function () {
        var keys = ['steer10', 'legal', 'bulge', 'policy', 'pressure', 'shoulder', 'retorque', 'overdue'];
        var rowsA = keys.map(function (k) { return { k: k, v: Object.keys(FACTS.assetsFlagged[k]).length }; });
        var live = rowsA.filter(function (x) { return x.v; }).sort(function (x, y) { return (ISSUE[x.k].level === 'red' ? -1000 : 0) + y.v - x.v - (ISSUE[y.k].level === 'red' ? -1000 : 0); });
        var zero = rowsA.filter(function (x) { return !x.v; });
        var max = Math.max.apply(null, live.map(function (x) { return x.v; }).concat([1]));
        return '<div class="pl-rows" role="list">' + live.map(function (x) {
          var lv = ISSUE[x.k].level;
          return '<div class="pl-row" role="listitem"><span class="pl-n ' + lv + '">' + whyBtn('iss-' + x.k, n(x.v)) + '</span>' +
            '<span class="pl-t"><b>' + esc(ISSUE[x.k].short) + '</b><span>' + esc(ISSUE[x.k].d) + '</span></span>' +
            '<span class="pl-bar"><i class="' + lv + '" style="width:' + Math.max(2, x.v / max * 100) + '%"></i></span>' +
            '<button class="btn small" data-issue="' + x.k + '">Show ' + plural(x.v, 'vehicle') + '</button></div>';
        }).join('') + '</div>' +
        (zero.length ? '<p class="pl-zero">' + statusWord('green', 'None found') + ' ' + zero.map(function (x) { return esc(ISSUE[x.k].short.toLowerCase()); }).join(', ') + '.</p>' : '');
      })() +
    '</section>' +

    '<section class="pane cl-pane" aria-labelledby="clh">' +
      '<div class="list-head">' +
        '<h2 id="clh">Every client <span class="cl-count tnum" id="clCount"></span></h2>' +
        '<div class="filters">' +
          (function () { var cnt = { red: 0, amber: 0, green: 0 }; D.clients.forEach(function (c) { cnt[clientLevel(c)]++; }); return '<div class="seg cl-stat" role="group" aria-label="Client status">' + [['all', 'All', D.clients.length], ['red', 'Act now', cnt.red], ['amber', 'To plan', cnt.amber], ['green', 'All clear', cnt.green]].map(function (x) { return '<button type="button" data-st="' + x[0] + '" aria-pressed="' + (REG.stat === x[0]) + '">' + x[1] + ' <span class="tnum">' + x[2] + '</span></button>'; }).join('') + '</div>'; })() +
          '<label class="sr-only" for="regq">Filter clients</label><input class="input" id="regq" type="search" placeholder="Name, town or postcode" value="' + esc(REG.q) + '">' +
          '<div class="seg" role="group" aria-label="Sector">' + ['All'].concat(groups).map(function (g) { return '<button data-g="' + esc(g) + '" aria-pressed="' + (REG.group === g) + '">' + esc(g === 'Farms and agri contractors' ? 'Farms' : g === 'Plant and construction' ? 'Plant' : g === 'Council-type fleet' ? 'Council' : g === 'Fuel distributors' ? 'Fuel' : g === 'Other fleets' ? 'Other' : g) + '</button>'; }).join('') + '</div>' +
        '</div>' +
      '</div>' +
      '<div id="issueBar"></div>' +
      '<div class="pane-b flush"><table class="dt cl-tbl"><thead><tr>' +
        [['name', 'Client', ''], ['drive', 'Area and drive', 'c-area'], ['veh', 'Vehicles', 'num'], ['need', 'What needs doing', ''], ['visit', 'Last visit', 'c-last']].map(function (h) {
          return '<th scope="col" class="' + h[2] + '" aria-sort="' + (REG.sort === h[0] ? (REG.dir > 0 ? 'ascending' : 'descending') : 'none') + '"><button class="cl-sort" data-sort="' + h[0] + '">' + h[1] + '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 4l3-3 3 3"/><path d="M2 6l3 3 3-3"/></svg></button></th>';
        }).join('') +
      '</tr></thead><tbody id="clientRows"></tbody></table></div>' +
      '<p class="pane-f cl-foot">Job references come from Bookar. Live sync to be confirmed with Bookar.</p>' +
    '</section>';

  function rows() {
    var list = regFilter();
    // What needs action first: red, then amber, then clear
    var rank = function (c) { var l = FACTS.byClient[c.id]; return l.length ? l[0].f.rank : 99; };
    var lastVisit = function (c) { var j = D.jobs.filter(function (x) { return x.clientId === c.id && x.kind === 'planned'; }); return j.length ? j[j.length - 1].date : ''; };
    var driveMin = function (c) { var d = DRIVE.districts[c.districtKey]; return d ? d.min : 0; };
    var KEY = { name: function (a, b) { return a.name.localeCompare(b.name); }, drive: function (a, b) { return driveMin(a) - driveMin(b); }, veh: function (a, b) { return a.assetIds.length - b.assetIds.length; },
      need: function (a, b) { return rank(a) - rank(b); }, visit: function (a, b) { return lastVisit(a) < lastVisit(b) ? -1 : lastVisit(a) > lastVisit(b) ? 1 : 0; } };
    list.sort(function (a, b) { return REG.dir * KEY[REG.sort](a, b) || a.name.localeCompare(b.name); });
    REG.shown = list;
    $all('.cl-tbl th', el).forEach(function (th) { var k = th.querySelector('[data-sort]').getAttribute('data-sort'); th.setAttribute('aria-sort', k === REG.sort ? (REG.dir > 0 ? 'ascending' : 'descending') : 'none'); });
    $('#clCount').textContent = list.length === D.clients.length ? '' : list.length + ' of ' + D.clients.length;
    $('#issueBar').innerHTML = REG.issue ? '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;padding:12px 20px;border-bottom:1px solid var(--hair)">' + statusWord(ISSUE[REG.issue].level, 'Showing: ' + ISSUE[REG.issue].short) + '<button class="btn-link" id="clearIssue">Show all clients</button></div>' : '';
    var box = $('#clientRows');
    if (!list.length) { box.innerHTML = '<tr><td colspan="5"><div class="list-empty">No clients match. Clear the filters or try a town such as Wick or Portree.</div></td></tr>'; return; }
    box.innerHTML = list.map(function (c) {
      var issues = FACTS.byClient[c.id], top = issues[0];
      var flagged = {}; issues.forEach(function (x) { flagged[x.assetId] = 1; });
      var nFlag = Object.keys(flagged).length;
      var jobs = D.jobs.filter(function (j) { return j.clientId === c.id && j.kind === 'planned'; });
      var last = jobs[jobs.length - 1];
      var art = top ? vehicleArt(D.assetById[top.assetId].type, litFor(top.assetId), 84) : vehicleArt(D.assetById[c.assetIds[0]].type, null, 84);
      var st = top ? statusWord(top.f.level, ISSUE[top.f.key].short) + (nFlag > 1 ? '<span class="cl-more tnum" title="' + nFlag + ' vehicles flagged">+' + (nFlag - 1) + '</span>' : '') : statusWord('green', 'All clear');
      return '<tr class="crow" data-c="' + c.id + '" tabindex="0" aria-label="' + esc(c.name) + '. Open client">' +
        '<td><div class="nm">' + esc(c.name) + '</div><div class="sub">' + esc(c.segmentLabel) + ', ' + esc(c.town) + '</div></td>' +
        '<td class="c-area"><div class="sub cl-dk">' + c.district + ' ' + esc(c.zoneName) + '</div><div class="sub">' + (DRIVE.districts[c.districtKey] ? driveTxt(c.districtKey) + ' away' : 'Client since ' + dShort(c.joined)) + '</div></td>' +
        '<td class="num"><div class="vc"><span>' + c.assetIds.length + '<small>' + plural(c.assetIds.length, 'vehicle') + '</small></span>' + (function () { var cnt = { red: 0, amber: 0, green: 0 }; c.assetIds.forEach(function (id) { cnt[levelOf(id)]++; }); return '<span class="statusbar mini" aria-hidden="true"><i class="r" style="flex:' + cnt.red + '"></i><i class="a" style="flex:' + cnt.amber + '"></i><i class="g" style="flex:' + cnt.green + '"></i></span>'; })() + '</div>' +
        '<td><div class="c-status"><span class="c-art">' + art + '</span><span class="cl-st">' + st + '</span></div></td>' +
        '<td class="c-last">' + (last ? '<div class="sub cl-dk">' + dShort(last.date) + '</div><div class="bookar">Bookar <b>' + last.bookar + '</b></div>' : '<div class="sub">First inspection due ' + dShort(D.assetById[c.assetIds[0]].inspectionDue) + '</div>') + '</td>' +
      '</tr>';
    }).join('');
  }
  rows();
  $('#regq').addEventListener('input', function (e) { REG.q = e.target.value; rows(); });
  $all('[data-g]', el).forEach(function (b) {
    b.addEventListener('click', function () { REG.group = b.getAttribute('data-g'); $all('[data-g]', el).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); rows(); });
  });
  $all('[data-st]', el).forEach(function (b) {
    b.addEventListener('click', function () { REG.stat = b.getAttribute('data-st'); $all('[data-st]', el).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); rows(); });
  });
  $('#clExport').addEventListener('click', function () { var k = exportClients(REG.shown); $('#clExportMsg').textContent = 'Downloaded ' + k + ' ' + plural(k, 'client') + ' as a spreadsheet file.'; var b = this; b.classList.add('is-done'); clearTimeout(b._reset); b._reset = setTimeout(function () { b.classList.remove('is-done'); }, 2200); });
  el.addEventListener('click', function (e) {
    var so = e.target.closest('[data-sort]'); if (so) { var k = so.getAttribute('data-sort'); REG.dir = REG.sort === k ? -REG.dir : 1; REG.sort = k; rows(); return; }
    var ib = e.target.closest('[data-issue]'); if (ib) { REG.issue = ib.getAttribute('data-issue'); rows(); $('#clh').scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth' }); return; }
    if (e.target.closest('#clearIssue')) { REG.issue = null; rows(); return; }
    var hc = e.target.closest('[data-clopen]'); if (hc) { openClient(hc.getAttribute('data-c'), hc.getAttribute('data-clopen')); return; }
    var hp = e.target.closest('[data-clv]'); if (hp) { groundPick(hp.getAttribute('data-clv')); return; }
    var tr = e.target.closest('.crow[data-c]'); if (tr) openClient(tr.getAttribute('data-c'));
  });
  $('#clientRows').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { var tr = e.target.closest('.crow[data-c]'); if (tr) { e.preventDefault(); openClient(tr.getAttribute('data-c')); } } });
  /* the grounded vehicle on show: a drawing until the 3D library arrives, and for good where there is no WebGL */
  var G = { a: null, f: null }, gApi = null, gPos = null, gAlive = true;
  function groundLead() {
    var sc = $('#clScene'), lead = $('#clLead'), wy = $('#clWhy'), st = $('#clStage'); if (!gAlive || !sc || !wy) return;
    var p = gPos && G.f && G.f.tyre && gPos[G.f.tyre.id];
    if (!p || innerWidth < 1101) { lead.innerHTML = ''; return; }
    var R = sc.getBoundingClientRect(), w = wy.getBoundingClientRect(), t = st.getBoundingClientRect();
    sceneTether(lead, R.width, R.height, [{ a: [w.left - R.left, w.top - R.top + 58], b: [t.left - R.left + p.x, t.top - R.top + p.topY - 6], lv: G.f.level, run: 44, dim: !p.facing }]);
  }
  function groundSpec() {
    var t = G.f.tyre || D.tyreById[G.a.tyreIds[0]];
    return { type: G.a.type, colors: V3COL, selected: t.id, view: /NS/.test(t.pos) ? 'nearside' : 'offside', tyres: G.a.tyreIds.map(function (id) { var x = D.tyreById[id]; return { id: id, axle: x.axle, side: /NS/.test(x.pos) ? 1 : -1, slot: tyreSlot(x), size: x.size, level: tyreState(x).lv }; }) };
  }
  function groundPick(id) {
    var a = D.assetById[id], f = worstOf(id), c = D.clientById[a.clientId], dk = districtOf(a), t = f.tyre, yrs = t && f.key === 'steer10' ? tyreAgeYears(t) : null; G.a = a; G.f = f;
    $all('[data-clv]', el).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-clv') === id)); });
    $('#clWhy').innerHTML = '<p class="cl-id">' + plate(a) + '<span>' + esc(a.typeLabel) + '</span></p>' +
      (yrs !== null ? '<p class="sc-fig cl-yrs">' + yrs.toFixed(1) + '<small>years old</small></p>' + sceneSegs(24, Math.min(24, Math.round(yrs * 2)), { lv: 'red', cls: 'tall' }) + '<div><div class="ladder"><b class="lg" style="left:' + (10 / 12 * 100).toFixed(1) + '%"></b></div><div class="ladder-l"><span>New</span><span>Banned from 10 years</span></div></div>' : '') +
      statusWord(f.level, ISSUE[f.key].short) + '<p class="sc-note">' + (t ? '<b>' + esc(t.posLabel) + '</b>' + (f.detail ? ', ' + esc(f.detail) : '') + '. ' : '') + esc(ISSUE[f.key].d) + '</p>' +
      '<p class="sc-note cl-who"><b>' + esc(c.name) + '</b><br>' + esc(c.town) + (DRIVE.districts[dk] ? ', ' + driveTxt(dk) + ' from Invergordon' : '') + '</p>' +
      '<div class="cl-go"><button type="button" class="sc-btn" data-clopen="' + a.id + '" data-c="' + c.id + '">Open client</button><a class="sc-btn" href="#/portal?c=' + c.id + '">Fleet Portal</a></div>';
    if (gApi) { gPos = null; gApi.load(groundSpec()); } else { $('#clStage').innerHTML = '<div class="pj-flat">' + vehicleArt(a.type, litFor(a.id), 640) + '</div>'; }
    groundLead();
  }
  if (red.length) {
    groundPick(red[0].id);
    v3Lib().then(function (m) {
      var st = $('#clStage'); if (!gAlive || !st || !m.webglOK()) return;
      st.innerHTML = '';
      gApi = m.mount(st, { baseX: function () { return innerWidth >= 1101 ? -0.06 : 0; }, onSelect: function () {}, onFrame: function (p) { gPos = p; groundLead(); } });
      gApi.load(groundSpec(), true);
    }).catch(function () {});
    var gRO = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(groundLead) : null, gPrev = LEAVE; if (gRO) { gRO.observe($('#clScene')); gRO.observe($('#clWhy')); }
    LEAVE = function () { gAlive = false; if (gRO) gRO.disconnect(); if (gApi) { gApi.destroy(); gApi = null; } if (gPrev) gPrev(); };
  }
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
  dlg.innerHTML = '<div class="side-sheet"><header class="ss-head"><div><div class="eyebrow">' + esc(c.segmentLabel) + '</div><h2 id="cdTitle" tabindex="-1" autofocus>' + esc(c.name) + '</h2>' +
    '<a class="btn small cd-portal" href="#/portal?c=' + c.id + '">Open their Fleet Portal</a>' +
    '<p class="ac-sub" style="margin-top:6px">' + esc(c.town) + ' ' + c.district + ' · ' + esc(c.zoneName) + ' · Client since ' + dLong(c.joined) + ' · Contact ' + esc(c.contact) + '</p></div>' +
    '<button class="iconbtn" data-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>' +
    '<div class="ss-body">' + assets.map(function (a) {
      var tyres = a.tyreIds.map(function (t) { return D.tyreById[t]; });
      var nRead = tyres.reduce(function (s, t) { return s + t.readings.length; }, 0);
      var w = worstOf(a.id);
      var useTxt = a.basis === 'hours' ? n(a.annualUse) + ' engine hours a year' : n(a.annualUse) + ' miles a year';
      var test = a.dvsa ? 'Annual test due ' + dLong(a.dvsa.nextDue) : (a.basis === 'hours' ? 'No annual test' : 'First annual test at 3 years');
      return '<article class="asset-card" id="as-' + a.id + '">' + vehicleArt(a.type, litFor(a.id), 132) +
        '<div class="ac-top">' + plate(a) + '<span class="ac-sub">' + esc(a.typeLabel) + '</span></div>' +
        '<div class="ac-main">' + esc(a.make) + ' · ' + a.year + ' · fleet no. ' + esc(a.fleetNo) + '</div>' +
        '<div class="ac-sub">' + useTxt + ' · ' + test + ' · ' + (nRead ? n(nRead) + ' readings since ' + dShort(D.meta.opened) : 'Awaiting first HTS inspection') + '</div>' +
        '<div>' + (w ? statusWord(w.level, ISSUE[w.key].short + (w.tyre ? ', ' + w.tyre.posLabel.toLowerCase() : '') + (w.detail ? ': ' + w.detail : '')) : statusWord('green', 'All clear at the latest reading')) + '</div></article>';
    }).join('') + '</div></div>';
  openDialog(dlg, document.activeElement);
  if (focusAsset) { var t = $('#as-' + focusAsset, dlg); if (t) { t.classList.add('hl'); t.scrollIntoView({ block: 'center' }); } }
}

