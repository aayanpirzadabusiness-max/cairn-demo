/* ======================================================================
   VIEW: Live Operations, the control room
   Map in the centre; dispatch queue on the left (callouts now, due this week, runs);
   whatever you select on the right (a van, a job, a vehicle). Every number opens its working.
   ====================================================================== */
var CR = { tab: 'calls', sim: null, layers: { vans: true, vehicles: true, cairns: false, runs: true, signal: false, steep: false, drive: false } };
(function () { try { var s = JSON.parse(store('cairn-layers') || 'null'); if (s) Object.keys(CR.layers).forEach(function (k) { if (typeof s[k] === 'boolean') CR.layers[k] = s[k]; }); } catch {} })();
var LAYER_INFO = {
  vans: ['Vans', 'Simulated positions from the day\'s plan'], vehicles: ['Client vehicles', 'Coloured by the worst tyre'], cairns: ['Vehicle columns (3D)', 'Vehicles stacked by place when zoomed out'], runs: ['The day\'s runs', 'Planned route for each van'],
  signal: ['Mobile signal', 'Ofcom measured 4G, 2024'], steep: ['Steep climbs', 'From elevation data, 9% and over'], drive: ['Drive time from Invergordon', 'Road time to each postcode district']
};
function dueSoon() {
  var lim = TODAY + 6, out = { overdue: [], week: [] };
  D.assets.forEach(function (a) { var d = U.day(a.inspectionDue); if (d < TODAY) out.overdue.push(a); else if (d <= lim) out.week.push(a); });
  var by = function (x, y) { return x.inspectionDue < y.inspectionDue ? -1 : x.inspectionDue > y.inspectionDue ? 1 : DRIVE.districts[districtOf(y)].min - DRIVE.districts[districtOf(x)].min; };
  out.overdue.sort(by); out.week.sort(by);
  return out;
}
/* on a laptop the map is kept between visits, so coming back to it is instant. Phones build it again: holding on to it costs them memory. */
var MAPKEEP = { map: null, node: null };
function crNow() { return CR.sim ? CR.sim.now : DEMO_NOW; }
/* the clock face: the real time, or the simulated time while a day is being simulated */
function faceNow() { return CR.sim ? CR.sim.now : CLOCK.min; }
function dayName(d) { return DAYS[U.dow(d)] + ' ' + dShort(U.iso(d)); }
function vanColour(i) { return ['#1F4FD1', '#7A3FC9', '#C2410C', '#0F766E'][i % 4]; }

VIEWS.map = function (el, q) {
  registerActionWhys();
  var O = OPS.get(), PL = PLAN.get(), YARD = O.yard;
  var red = FACTS.redAssets.length, amber = FACTS.amberAssets.length, green = D.assets.length - red - amber;
  var DUE = dueSoon(), call = O.openCall;
  why('m-red', 'Act now', '<p>Vehicles with a tyre that breaks a fixed safety rule at the latest reading. Each one stays off the road until it is fixed.</p><table><tr><td>Vehicles</td><td>' + n(red) + '</td></tr></table>');
  why('m-amber', 'Plan it', '<p>Vehicles with something to plan: near the replacement point, repeat under-inflation, uneven shoulder wear, an open re-torque check, a steer tyre nearing 10 years, or an overdue inspection.</p><table><tr><td>Vehicles</td><td>' + n(amber) + '</td></tr></table>');
  why('m-green', 'All clear', '<p>Vehicles with nothing flagged at their latest reading.</p><table><tr><td>Vehicles</td><td>' + n(green) + '</td></tr></table>');
  why('m-due', 'Inspections due this week', '<p>Vehicles whose next inspection falls by Sunday, plus any overdue. Intervals follow HTS\'s fleet tyre plan: cars and vans monthly, HGVs and trailers every 4 to 13 weeks by mileage.</p><table><tr><td>Overdue</td><td>' + DUE.overdue.length + '</td></tr><tr><td>Due by Sunday</td><td>' + DUE.week.length + '</td></tr></table>');
  PL.runs.forEach(function (rn, i) {
    why('run-' + i, 'Miles saved on the ' + rn.zoneName + ' run', '<p>One run from the yard at Invergordon through ' + rn.seq.length + ' postcode districts and back, against a separate trip to each district. Road distances routed with OSRM. Fuel uses your assumptions.</p><table><tr><td>This run</td><td>' + n(rn.mi) + ' miles</td></tr><tr><td>Separate trips</td><td>' + n(rn.separateMi) + ' miles</td></tr><tr><td>Saved</td><td>' + n(rn.savedMi) + ' miles, ' + n(rn.litres) + ' litres, ' + fmtGBP(rn.fuelGBP) + '</td></tr></table>');
  });
  var seg = function (v, cls) { return '<i class="' + cls + '" style="flex:' + v + '"></i>'; };
  function joinChip(a) {
    var jo = OPS.joinOption(a); if (!jo) return '';
    if (jo.on) return '<span class="mi-join" data-on="true">On ' + esc(jo.v.name) + '\'s run today</span>';
    return '<span class="mi-join">' + (Math.round(jo.add) ? 'Fits ' + esc(jo.v.name) + '\'s run: +' + Math.round(jo.add) + ' min' : esc(jo.v.name) + ' is there today') + '</span>';
  }
  function itemFor(a, meta) {
    var w = worstOf(a.id), c = D.clientById[a.clientId], dk = districtOf(a), lv = w ? w.level : 'green';
    return '<button class="map-item" data-asset="' + a.id + '" data-lv="' + lv + '">' + vehicleArt(a.type, litFor(a.id), 84) +
      '<span class="mi-text"><span class="mi-top">' + plate(a) + '<span class="mi-town">' + esc(c.town) + '</span></span>' +
      '<span class="mi-client">' + esc(c.name) + '</span>' + (w ? statusWord(lv, ISSUE[w.key].short) : '<span class="status green">All clear at the last reading</span>') +
      '<span class="mi-meta">' + meta + (DRIVE.districts[dk] ? '<b>' + driveTxt(dk) + '</b>' : '') + (corridorOf(dk) ? '<i>' + corridorOf(dk) + '</i>' : '') + '</span></span></button>';
  }
  function dueItems() {
    var due = function (a) { return '<span class="mi-due">' + (U.day(a.inspectionDue) < TODAY ? 'Overdue since ' + dShort(a.inspectionDue) : 'Due ' + DAYS[U.dow(U.day(a.inspectionDue))] + ' ' + dShort(a.inspectionDue)) + ', ' + a.interval.label.toLowerCase() + '</span>' + joinChip(a); };
    var cap = 24, list = DUE.overdue.concat(DUE.week), more = Math.max(0, list.length - cap);
    return (DUE.overdue.length ? '<p class="cq-sub">Overdue <b>' + DUE.overdue.length + '</b></p>' + DUE.overdue.slice(0, cap).map(function (a) { return itemFor(a, due(a)); }).join('') : '') +
      (DUE.week.length && DUE.overdue.length < cap ? '<p class="cq-sub">Due by Sunday <b>' + DUE.week.length + '</b></p>' + DUE.week.slice(0, cap - Math.min(cap, DUE.overdue.length)).map(function (a) { return itemFor(a, due(a)); }).join('') : '') +
      (more ? '<p class="ml-foot">' + more + ' more due this week. Search a client or registration with Ctrl K.</p>' : '') +
      (YARD.length ? '<p class="cq-sub">Workshop bays ' + CLOCK.word + ' <b>' + YARD.length + '</b></p><ol class="yd-list">' + YARD.map(function (y) { return '<li><span class="yd-t">' + y.time + '</span><span class="yd-b">Bay ' + y.bay + '</span><span class="yd-v">' + plate(y.a) + '<small>' + esc(D.clientById[y.a.clientId].name) + ' · ' + esc(y.job) + '</small></span></li>'; }).join('') + '</ol>' : '') +
      (!list.length && !YARD.length ? '<p class="ml-empty">Nothing due this week.</p>' : '');
  }
  function callItems() {
    var asg = callAssign(), html = '';
    if (call) {
      var a = call.asset, c = D.clientById[call.clientId], v = O.vans.filter(function (x) { return x.id === asg[call.id]; })[0];
      html += '<article class="cq-call" data-sel="call" tabindex="0" aria-label="Open callout ' + call.id + '"><div class="cqc-top"><span class="cqc-k">On the 24/7 line</span><span class="cqc-t">' + hm(call.time) + '</span></div>' +
        '<p class="cqc-p">' + esc(call.problem) + '</p><p class="cqc-w">' + plate(a) + '<span>' + esc(c.name) + ', ' + esc(c.town) + ' · ' + driveTxt(call.district) + ' from the workshop</span></p>' +
        '<p class="cqc-s">' + (v ? '<span class="status green">Assigned to ' + esc(v.name) + ', ' + esc(v.fitter.name) + ': arrives about ' + hm(v.jobs.filter(function (j) { return j.kind === 'callout'; })[0].start) + '</span>' : (function () { var s0 = OPS.suggest(call, call.dispatched)[0]; return '<span class="status red">Not assigned</span><button class="btn small primary cq-assign" data-qassign="' + s0.v.id + '">Assign ' + esc(s0.v.name) + '<span class="cq-eta">arrives ' + hm(s0.arrive) + '</span></button>'; })()) + '</p></article>';
    }
    var recent = D.callouts.slice().reverse().slice(0, 3);
    html += '<p class="cq-sub">Earlier callouts</p><ol class="cq-past">' + recent.map(function (co) { var ca = D.assetById[co.assetId]; return '<li><span class="tnum">' + dShort(co.date) + ' ' + co.time + '</span><span>' + esc(D.clientById[co.clientId].name) + '<small>' + esc(co.problem) + (co.outOfHours ? ', out of hours' : '') + '</small></span><span class="reg' + (ca.reg ? '' : ' id') + '">' + esc(ca.ident) + '</span></li>'; }).join('') + '</ol>' +
      '<a class="btn small cq-more" href="#/triage">Open Callout Dispatch</a>';
    return html;
  }
  function runItems() {
    return PL.runs.map(function (rn, i) {
      var v = O.vans.filter(function (x) { return x.run === rn; })[0], towns = rn.seq.map(function (k) { return D.districts.filter(function (d) { return d.key === k; })[0].town.replace(/ \(.*\)$/, ''); });
      return '<div class="run-card" data-run="' + i + '"><div class="rc-top"><span class="rc-name">' + esc(rn.zoneName) + '</span><span class="rc-veh">' + rn.vehicles.length + ' ' + plural(rn.vehicles.length, 'vehicle') + '</span></div>' +
        '<p class="rc-van">' + (v ? '<span class="rc-dot" style="background:' + vanColour(O.vans.indexOf(v)) + '"></span>' + esc(v.name) + ' · ' + esc(v.fitter.name) + ' · back about ' + hm(v.back) : '<span class="status amber">Waiting for a van</span>') + '</p>' +
        '<ol class="rc-stops">' + towns.map(function (tw, j) { return '<li><span>' + (j + 1) + '</span>' + esc(tw) + '</li>'; }).join('') + '</ol>' +
        '<div class="rc-nums">' + (rn.savedMi < 5
          ? '<div class="rc-near"><span class="rc-l">Close to the workshop: one trip covers these stops, so there is little driving to save.</span></div>'
          : '<div><span class="rc-v">' + whyBtn('run-' + i, n(rn.savedMi)) + '</span><span class="rc-l">' + plural(Math.round(rn.savedMi), 'mile') + ' saved</span></div><div><span class="rc-v">' + fmtGBP(rn.fuelGBP) + '</span><span class="rc-l">fuel saved ' + tag('proj') + '</span></div>') +
        '<div><span class="rc-v">' + driveTxtMin(rn.driveMin) + '</span><span class="rc-l">driving</span></div></div>' +
        (rn.pulled.length ? '<p class="rc-note">Pulled in ' + rn.pulled.map(function (x) { return esc(x.key) + ' (+' + x.add + ' min)'; }).join(', ') + ': close enough to add.</p>' : '') +
        '<div class="rc-actions"><button class="btn small" data-show-run="' + i + '">Show route</button><button class="btn small primary" data-run-bookar="' + i + '">Create run in Bookar</button></div><p class="rc-done" hidden></p></div>';
    }).join('') + '<p class="ml-foot">Runs leave the yard at Unit 2b, Inverbreakie at 07:00 and return there. Stops in road drive-time order, up to a 9-hour day with ' + ASSUME.workMin + ' minutes at each vehicle.</p>';
  }
  function stripHTML() {
    var now = crNow(), open = CR.sim ? true : inHours(TODAY, Math.floor(CLOCK.min / 60)), shown = !CLOCK.live && !CR.sim, out = O.vans.filter(function (v) { var p = OPS.vanAt(v, now); return p.state !== 'yard'; }).length;
    var asg = callAssign(), waitCalls = call && !asg[call.id] ? 1 : 0, sync = syncWaiting();
    if (shown) why('cr-shown', 'Why the vans are shown at ' + hm(SHOW_AT), '<p>The vans are in the yard outside working hours, so this map would be empty. CAIRN shows ' + (CLOCK.opsDay === TODAY ? 'today\'s plan' : 'the plan for ' + dayName(CLOCK.opsDay)) + ' as it stands at ' + hm(SHOW_AT) + '. Between 07:05 and 15:30 on a working day the vans follow the real time.</p>');
    return '<div class="crs-clock"><b class="tnum" id="crClock">' + hm(faceNow()) + '</b><span id="crDay">' + (CR.sim ? 'Simulated day' : dayName(TODAY) + ', ' + (open ? 'workshop open' : 'callout line only')) + '</span></div>' +
      '<div class="crs-k"><span class="crs-l">' + (shown ? whyBtn('cr-shown', 'Vans out' + (CLOCK.opsDay === TODAY ? '' : ', ' + dayName(CLOCK.opsDay).slice(0, 3)) + ' ' + hm(SHOW_AT)) : 'Vans out') + '</span><span class="crs-v"><b class="tnum">' + out + '</b> of ' + O.fitters.length + ' technicians<span class="crs-step"><button class="iconbtn sm" data-vans="-1" aria-label="One van fewer"' + (VANS.count <= 1 ? ' disabled' : '') + '>−</button><button class="iconbtn sm" data-vans="1" aria-label="One van more"' + (VANS.count >= O.fitters.length ? ' disabled' : '') + '>+</button></span></span></div>' +
      '<div class="crs-k" data-alert="' + (waitCalls ? 'red' : '') + '"><span class="crs-l">Callouts waiting</span><span class="crs-v"><b class="tnum">' + waitCalls + '</b></span></div>' +
      '<div class="crs-k" data-alert="' + (sync ? 'amber' : '') + '"><span class="crs-l">Waiting to sync</span><span class="crs-v"><b class="tnum" id="crSync">' + sync + '</b><span class="crs-u"> ' + plural(sync, 'inspection') + '</span></span></div>' +
      '<div class="crs-fleet"><div class="crs-l" id="tmLabel">' + n(D.assets.length) + ' client vehicles</div><div class="statusbar" id="tmBar" aria-hidden="true">' + seg(red, 'r') + seg(amber, 'a') + seg(green, 'g') + '</div>' +
        '<div class="sb-nums" id="tmNums"><span class="r">' + whyBtn('m-red', n(red)) + ' act now</span><span class="a">' + whyBtn('m-amber', n(amber)) + ' plan</span><span class="g">' + whyBtn('m-green', n(green)) + ' clear</span></div></div>' +
      '<div class="crs-act"><a class="btn small" href="#/check">Fleet Assessment</a><button class="btn small" id="crSim">' + (CR.sim ? 'Stop<span class="crs-more">&nbsp;the day</span>' : 'Simulate<span class="crs-more">&nbsp;a day</span>') + '</button></div>';
  }
  function syncWaiting() { if (CR.sim) return CR.sim.pending; return inspQueue().filter(function (x) { return x.pending; }).length; }
  var calls = call ? 1 : 0, dueN = DUE.overdue.length + DUE.week.length;
  el.innerHTML =
    '<div class="map-stage cr" id="mapStage"><div id="map" role="region" aria-label="Map of HTS vans, client vehicles and runs across the Highlands"></div><div class="map-veil"></div>' +
    '<div class="van-tags" id="vanTags" hidden><svg aria-hidden="true"></svg></div>' +
    '<div class="map-loading" id="mapLoading"><span class="ml-spin" aria-hidden="true"></span>Loading the Highland map</div>' +
    '<div class="map-ui">' +
      '<h1 class="sr-only">Live Operations</h1>' +
      '<header class="cr-strip panel" id="crStrip" aria-label="Today at a glance">' + stripHTML() + '</header>' +
      '<aside class="map-left panel" aria-label="Dispatch queue">' +
        '<div class="ml-top"><span class="sc-lab">Dispatch queue</span><button type="button" class="ml-fold" id="mlFold" aria-expanded="true">Hide</button></div>' +
        '<div class="ml-tabs" role="tablist" aria-label="Dispatch queue">' +
          '<button role="tab" aria-selected="' + (CR.tab === 'calls') + '" data-tab="calls">Callouts <b>' + calls + '</b></button>' +
          '<button role="tab" aria-selected="' + (CR.tab === 'due') + '" data-tab="due">Due this week <b>' + n(dueN) + '</b></button>' +
          '<button role="tab" aria-selected="' + (CR.tab === 'runs') + '" data-tab="runs">Runs <b>' + PL.runs.length + '</b></button></div>' +
        '<div class="ml-list" data-pane="calls"' + (CR.tab === 'calls' ? '' : ' hidden') + ' id="cqCalls">' + callItems() + '</div>' +
        '<div class="ml-list" data-pane="due"' + (CR.tab === 'due' ? '' : ' hidden') + '>' + dueItems() + '</div>' +
        '<div class="ml-list" data-pane="runs"' + (CR.tab === 'runs' ? '' : ' hidden') + '>' + runItems() + '</div>' +
        '<div class="ml-list cr-log" data-pane="log" hidden id="crLog"></div>' +
      '</aside>' +
      '<div class="map-ctrls" role="toolbar" aria-label="Map controls">' +
        '<div class="seg corr" role="group" aria-label="Corridor"><button data-corr="" aria-pressed="true">All roads</button>' + Object.keys(CORRIDORS).map(function (k) { return '<button data-corr="' + k + '" aria-pressed="false" title="' + esc(CORRIDORS[k].name) + '">' + k + '</button>'; }).join('') + '</div>' +
        '<div class="seg" role="group" aria-label="Map view"><button data-view="3d" aria-pressed="true">3D</button><button data-view="2d" aria-pressed="false">2D</button></div>' +
        '<div class="cr-lyr"><button class="btn small" id="crLyrBtn" aria-expanded="false" aria-controls="crLyr">Layers</button><div class="cr-lyrpop panel" id="crLyr" hidden><p class="crl-h">Show on the map</p>' +
          Object.keys(LAYER_INFO).map(function (k) { return '<label class="crl-row"><input type="checkbox" data-layer="' + k + '"' + (CR.layers[k] ? ' checked' : '') + '><span><b>' + LAYER_INFO[k][0] + '</b><small>' + LAYER_INFO[k][1] + '</small></span></label>'; }).join('') + '</div></div></div>' +
      '<div class="map-right" id="mapRight"></div>' +
      '<div class="cr-legend panel" id="crLegend" aria-label="Map key"></div>' +
      '<div class="map-mode" id="mapMode" role="status" hidden></div>' +
    '</div></div>';
  /* the queue folds away to a title bar, so the map is one tap from clear */
  $('#mlFold').addEventListener('click', function () { var open = this.getAttribute('aria-expanded') === 'true'; this.setAttribute('aria-expanded', String(!open)); this.textContent = open ? 'Show' : 'Hide'; $('.map-left', el).classList.toggle('is-folded', open); });

  var map = null, alive = true, raf = 0, flat = null, mode = (store('cairn-map3d') || store('cairn-map3dauto')) === '2d' ? '2d' : '3d', curRun = -1, lvNow = null, corr = null, curSel = null, lookOff = 0, tmQ = 0, mapReady = false, offs = [];
  LEAVE = function () { alive = false; cancelAnimationFrame(raf); stopSim(); window.CAIRN_MAP_RESTYLE = null;
    if (map && mapReady && !small && !flat) { offs.forEach(function (f) { f(); }); offs = []; map.stop(); MAPKEEP.map = map; MAPKEEP.node = $('#map'); MAPKEEP.node.remove(); window.CAIRN_MAP = null; map = null; }
    if (map) { try { map.remove(); } catch {} map = null; } if (flat) { try { flat.destroy(); } catch {} flat = null; } };
  var geo = mapGeo(); geo.cairns = cairnGeo();
  var right = $('#mapRight');
  var small = window.innerWidth < 768;
  var home = { center: small ? [-4.7, 57.62] : [-4.45, 57.75], zoom: small ? 6.2 : 6.9, pitch: REDUCED || mode === '2d' ? 0 : (small ? 40 : 52), bearing: REDUCED || mode === '2d' ? 0 : -14 };
  function note(txt) { var m = $('#mapMode'); if (!m) return; m.textContent = txt; m.hidden = !txt; clearTimeout(note.t); if (txt) note.t = setTimeout(function () { m.hidden = true; }, 6000); }
  function setModeButtons() { $all('[data-view]', el).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-view') === mode ? 'true' : 'false'); }); }
  function padding() { var wide = window.innerWidth >= 1200; return wide ? { top: 120, bottom: 70, left: 400, right: right.classList.contains('has-card') ? 400 : 60 } : small ? { top: 140, bottom: 300, left: 24, right: 24 } : { top: 130, bottom: 60, left: 360, right: 40 }; }

  /* ----- live layers: vans, signal, drive times ----- */
  function vansGeo() {
    var now = crNow();
    /* vans at the same spot (the yard, one site) fan out side by side instead of sitting on top of each other */
    var pos = O.vans.map(function (v) { return OPS.vanAt(v, now); }), seen = {};
    return { type: 'FeatureCollection', features: O.vans.map(function (v, i) {
      var p = pos[i], key = p.lon.toFixed(3) + ',' + p.lat.toFixed(3), same = pos.filter(function (q) { return q.lon.toFixed(3) + ',' + q.lat.toFixed(3) === key; }).length, k = seen[key] = (seen[key] || 0) + 1;
      return { type: 'Feature', properties: { id: v.id, img: 'van-' + v.id, col: vanColour(i), state: p.state, off: [(k - 1 - (same - 1) / 2) * 60, -8] }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } };
    }) };
  }
  function signalGeo() {
    var S = SIGNAL.data; if (!S) return { type: 'FeatureCollection', features: [] };
    var f = []; for (var i = 0; i < S.c.length; i += 3) { var c = S.c[i + 2]; f.push({ type: 'Feature', properties: { c: c === 0 ? 0 : c === 5 ? 2 : 1 }, geometry: { type: 'Point', coordinates: [S.x0 + (S.c[i] + 0.5) * S.dx, S.y0 + (S.c[i + 1] + 0.5) * S.dy] } }); }
    return { type: 'FeatureCollection', features: f };
  }
  function driveGeo() {
    return { type: 'FeatureCollection', features: D.districts.filter(function (d) { return DRIVE.districts[d.key]; }).map(function (d) { var m = DRIVE.districts[d.key].min; return { type: 'Feature', properties: { t: driveTxtMin(m), band: m < 30 ? 0 : m < 60 ? 1 : m < 120 ? 2 : 3 }, geometry: { type: 'Point', coordinates: [d.lon, d.lat] } }; }) };
  }
  function vanImages() {
    if (!map) return;
    O.vans.forEach(function (v, i) {
      var dpr = 2, c = document.createElement('canvas'), w = 64, h = 30; c.width = w * dpr; c.height = h * dpr; var x = c.getContext('2d'); x.scale(dpr, dpr);
      x.fillStyle = vanColour(i); x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); if (x.roundRect) x.roundRect(2, 2, w - 4, h - 4, 8); else x.rect(2, 2, w - 4, h - 4); x.fill(); x.stroke();
      x.fillStyle = '#fff'; x.font = '600 13px "IBM Plex Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(v.name, w / 2, h / 2 + 0.5);
      addImg(map, 'van-' + v.id, { width: w * dpr, height: h * dpr, data: x.getImageData(0, 0, w * dpr, h * dpr).data, pixelRatio: dpr });
    });
  }
  function addLive() {
    if (!map) return;
    var light = mapLight();
    if (!map.getSource('signal')) map.addSource('signal', { type: 'geojson', data: signalGeo(), attribution: 'Mobile signal: Ofcom open data (2024)' });
    if (!map.getSource('drive')) map.addSource('drive', { type: 'geojson', data: driveGeo() });
    if (!map.getSource('vans')) map.addSource('vans', { type: 'geojson', data: vansGeo() });
    var before = map.getLayer('asset-halo') ? 'asset-halo' : undefined;
    if (!map.getLayer('signal')) map.addLayer({ id: 'signal', type: 'circle', source: 'signal', paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, ['match', ['get', 'c'], 2, 0.8, 1.6], 10, ['match', ['get', 'c'], 2, 2, 4], 14, ['match', ['get', 'c'], 2, 5, 9]],
      'circle-color': ['match', ['get', 'c'], 0, light ? '#C2312A' : '#FF6B5E', 1, light ? '#B76E00' : '#F5B03E', light ? '#2E8B57' : '#3FCF8A'],
      'circle-opacity': ['match', ['get', 'c'], 2, 0.35, 0.9] } }, before);
    if (!map.getLayer('drive')) map.addLayer({ id: 'drive', type: 'symbol', source: 'drive', layout: { 'text-field': ['get', 't'], 'text-font': ['PlexSemiBold'], 'text-size': 12, 'text-allow-overlap': false, 'text-padding': 4 },
      paint: { 'text-color': ['match', ['get', 'band'], 0, light ? '#1C7545' : '#45D18C', 1, light ? '#40474C' : '#8A969E', 2, light ? '#955900' : '#F5B03E', light ? '#C2312A' : '#FF6B5E'], 'text-halo-color': light ? '#FFFFFF' : '#0F1112', 'text-halo-width': 2 } });
    vanImages();
    if (!map.getLayer('vans')) map.addLayer({ id: 'vans', type: 'symbol', source: 'vans', layout: { 'icon-image': ['get', 'img'], 'icon-anchor': 'bottom', 'icon-offset': ['get', 'off'], 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'symbol-sort-key': 1 } });
    applyLayers();
  }
  function applyLayers() {
    store('cairn-layers', JSON.stringify(CR.layers));
    var vis = function (on) { return on ? 'visible' : 'none'; };
    if (map) {
      /* without the columns, every vehicle shows as a dot at every zoom */
      var cz = CR.layers.cairns, fade = function (a, b) { return cz ? ['interpolate', ['linear'], ['zoom'], 7.8, a, 8.6, b] : b; };
      if (map.getLayer('asset')) { map.setPaintProperty('asset', 'circle-opacity', fade(0, 1)); map.setPaintProperty('asset', 'circle-stroke-opacity', fade(0, 1)); }
      if (map.getLayer('asset-halo')) map.setPaintProperty('asset-halo', 'circle-opacity', fade(0, 0.18));
      [['vans', 'vans'], ['signal', 'signal'], ['drive', 'drive'], ['steep', 'steep'], ['steep', 'steep-label'], ['vehicles', 'asset'], ['vehicles', 'asset-halo'], ['cairns', 'cairns'], ['cairns', 'cairn-foot'], ['runs', 'run-glow'], ['runs', 'run-line'], ['runs', 'run-stop'], ['runs', 'run-stop-no']].forEach(function (p) { if (map.getLayer(p[1])) map.setLayoutProperty(p[1], 'visibility', vis(CR.layers[p[0]])); });
    }
    if (CR.layers.signal && !SIGNAL.data) SIGNAL.load().then(function () { if (map && map.getSource('signal')) map.getSource('signal').setData(signalGeo()); if (flat) flat.redraw(); legend(); }).catch(function () { note('The signal layer needs one visit with signal to download.'); });
    if (CR.layers.runs && curRun < 0 && PL.runs.length) showRunsAll();
    if (!CR.layers.runs) clearRun();
    if (flat) flat.redraw();
    legend();
  }
  function legend() {
    var L = CR.layers, parts = [];
    if (L.vans) parts.push('<span class="lg-i"><i class="lg-van"></i>' + (CLOCK.live || CR.sim ? 'Vans (simulated)' : 'Vans as at ' + (CLOCK.opsDay === TODAY ? '' : dayName(CLOCK.opsDay).slice(0, 3) + ' ') + hm(SHOW_AT) + ' (simulated)') + '</span>');
    if (L.vehicles) parts.push('<span class="lg-i"><i class="lg-dot r"></i>Act now</span><span class="lg-i"><i class="lg-dot a"></i>Plan</span><span class="lg-i"><i class="lg-dot g"></i>Clear</span><span class="crs-look"><label for="tmRange">Look ahead</label><input type="range" id="tmRange" min="0" max="90" step="1" value="' + (lookOff || 0) + '" aria-valuetext="' + (lookOff ? '+' + lookOff + ' days' : 'Today') + '"><output id="tmOut" for="tmRange">' + (lookOff ? '+' + lookOff + ' days, ' + dateIn(lookOff) : 'Today') + '</output></span>');
    if (L.signal) parts.push('<span class="lg-i"><i class="lg-sq s0"></i>No usable 4G</span><span class="lg-i"><i class="lg-sq s1"></i>One network only</span><span class="lg-i"><i class="lg-sq s2"></i>Good</span><span class="lg-src">Ofcom measured, 2024; blank roads were not measured</span>');
    if (L.drive) parts.push('<span class="lg-i"><b class="lg-t t0">30</b>under 30 min</span><span class="lg-i"><b class="lg-t t2">1 h+</b>over an hour</span><span class="lg-i"><b class="lg-t t3">2 h+</b>over two hours from Invergordon</span>');
    var lg = $('#crLegend'); if (lg) { lg.innerHTML = '<div class="lg-dock" id="crDock" aria-live="off">' + dockHTML() + '</div>' + parts.join(''); lg.hidden = false; var tr = $('#tmRange'); if (tr) tr.addEventListener('input', function () { if (!tmQ) tmQ = requestAnimationFrame(applyTM); }); }
  }

  /* three figures along the bottom of the map for the rest of today (reference B): next job, miles left, last van back */
  function dockHTML() {
    var now = crNow(), next = null, miles = 0, back = 0;
    O.vans.forEach(function (v) {
      v.jobs.forEach(function (j) { if (j.kind !== 'yard' && j.start > now && (!next || j.start < next.start)) next = j; });
      v.tl.segs.forEach(function (g) { if (g.type !== 'drive' || g.t1 <= now) return; var f = (g.t1 - Math.max(g.t0, now)) / Math.max(0.01, g.t1 - g.t0); miles += f * Math.abs(g.f1 - g.f0) * mMi(g.from, g.to); });
      back = Math.max(back, v.back);
    });
    return '<div class="dk"><span class="dk-l">Next job' + (next && next.van ? ', ' + esc(next.van.name) : '') + '</span><b class="dk-v">' + (next ? hm(next.start) : 'None left') + '</b><span class="dk-s" title="' + (next ? esc(D.clientById[next.clientId].name) : '') + '">' + (next ? esc(D.clientById[next.clientId].name) : 'Every job is done') + '</span></div>' +
      '<div class="dk"><span class="dk-l">Miles left ' + CLOCK.word + '</span><b class="dk-v">' + n(miles) + '</b><span class="dk-s">across ' + O.vans.length + ' ' + plural(O.vans.length, 'van') + ', on real roads</span></div>' +
      '<div class="dk"><span class="dk-l">Last van back</span><b class="dk-v">' + hm(back) + '</b><span class="dk-s">' + (back > HOURS.close * 60 ? (back - HOURS.close * 60 <= OVERTIME_MAX ? 'within the 30-minute allowance' : 'after closing') : 'before the workshop closes') + '</span></div>';
  }
  function pulse() {
    cancelAnimationFrame(raf); if (REDUCED || !map) return;
    var t0 = performance.now();
    (function step(t) {
      if (!map || !alive || !right.classList.contains('has-card')) return;
      var p = Math.max(0, Math.min(1, (((t - t0) % 1800) + 1800) % 1800 / 1800));
      if (map.getLayer('sel-ring')) { map.setPaintProperty('sel-ring', 'circle-radius', 14 + p * 12); map.setPaintProperty('sel-ring', 'circle-stroke-opacity', 1 - p); }
      raf = requestAnimationFrame(step);
    })(t0);
  }
  function selPoint(lon, lat) {
    if (map && map.getSource('sel')) map.getSource('sel').setData({ type: 'FeatureCollection', features: lon === null ? [] : [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [lon, lat] } }] });
    if (flat) flatDraw();
  }
  function flyTo(lon, lat, z) {
    if (flat) { flat.flyTo(lon, lat, z); return; }
    if (map) map.flyTo({ center: [lon, lat], zoom: z, pitch: REDUCED || mode === '2d' ? 0 : 58, bearing: REDUCED || mode === '2d' ? 0 : -20, duration: REDUCED ? 0 : 1800, essential: true, padding: padding() });
  }
  function select(id, fly) {
    var a = D.assetById[id]; if (!a) return;
    curSel = { kind: 'asset', id: id };
    right.innerHTML = vehicleCard(a); right.classList.add('has-card');
    $all('.map-item', el).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-asset') === id ? 'true' : 'false'); });
    selPoint(a.lon, a.lat); pulse();
    if (fly !== false) flyTo(a.lon, a.lat, 13.2);
  }
  function vanCardHTML(v) {
    var i = O.vans.indexOf(v), now = crNow(), p = OPS.vanAt(v, now), jobsDone = v.jobs.filter(function (j) { return j.end <= now; }).length;
    var nextJ = v.jobs.filter(function (j) { return j.start > now; })[0], curJ = p.job || null;
    var s = SIGNAL.data ? SIGNAL.verdict(SIGNAL.near(p.lon, p.lat, 0.8)) : null;
    var simV = CR.sim && CR.sim.vans[v.id], pend = simV ? simV.pending : inspQueue().filter(function (x) { return x.pending && x.fitter === v.fitter.id; }).length;
    var off = simV ? simV.off : (s && s.level === 'none');
    var mi = v.mi || 0;
    why('vc-van-mi', 'Miles today for ' + v.name, '<p>Every drive on the day\'s plan from the yard and back, including any callout or added vehicle, with road distances and times from OSRM.</p><table><tr><td>Run</td><td>' + (v.run ? esc(v.run.zoneName) : 'None') + '</td></tr><tr><td>Miles</td><td>' + n(mi) + '</td></tr><tr><td>Driving</td><td>' + driveTxtMin(v.driveMin || 0) + '</td></tr><tr><td>Stops</td><td>' + v.jobs.length + '</td></tr></table>');
    return '<div class="vcard panel vancard"><div class="vc-head"><div class="vc-id"><span class="van-chip" style="background:' + vanColour(i) + '">' + esc(v.name) + '</span><span class="vc-type">' + esc(v.fitter.name) + ', ' + esc(v.fitter.role.toLowerCase()) + '</span></div>' +
      '<button class="iconbtn" data-vc-close aria-label="Close van"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>' +
      '<p class="vk-now">' + esc(p.label) + '</p>' +
      (curJ && p.state === 'working' ? '<p class="vk-job">' + esc(D.clientById[curJ.clientId].name) + ' · ' + curJ.assets.length + ' ' + plural(curJ.assets.length, 'vehicle') + ' · until ' + hm(curJ.end) + '</p>' : '') +
      '<div class="vk-sync" data-off="' + !!off + '"><b>' + (off ? 'No signal here' : 'In signal') + '</b><span>' + (off ? (pend ? pend + ' ' + plural(pend, 'inspection') + ' stored on the tablet. They sync on their own when the van is back in signal.' : 'Readings save on the tablet until the van is back in signal.') : (pend ? pend + ' waiting to sync' : 'Tablet synced')) + (s ? '. Ofcom measured: ' + esc(s.text.split(':')[0].toLowerCase()) : '') + '</span></div>' +
      '<dl class="vc-facts"><div><dt>Next</dt><dd>' + (nextJ ? (nextJ.kind === 'callout' ? 'Callout: ' : '') + esc(D.clientById[nextJ.clientId].name) + '<small>ETA ' + hm(nextJ.start) + '</small>' : 'Back to the yard') + '</dd></div><div><dt>Jobs today</dt><dd>' + jobsDone + ' of ' + v.jobs.length + ' done</dd></div>' +
        '<div><dt>Miles today</dt><dd>' + whyBtn('vc-van-mi', n(mi)) + '</dd></div><div><dt>Back in the yard</dt><dd>' + (v.run ? hm(v.back) + (v.backBefore && Math.round(v.backBefore) !== Math.round(v.back) ? '<small>was ' + hm(v.backBefore) + ' before the callout</small>' : '') : '–') + '</dd></div></dl>' +
      (v.deferred && v.deferred.length ? '<p class="vk-moved">Moved to tomorrow after the callout: ' + v.deferred.map(function (s) { return esc(D.clientById[s.clientId].name) + ' (' + s.assets.length + ')'; }).join(', ') + '</p>' : '') +
      '<ol class="vk-day">' + v.jobs.map(function (j) { var st = j.end <= now ? 'done' : j.start <= now ? 'now' : 'next'; return '<li data-s="' + st + '"' + (j.kind === 'callout' ? ' data-k="callout"' : '') + '><span class="tnum">' + hm(j.start) + '</span><span>' + (j.kind === 'callout' ? 'Callout: ' : '') + esc(D.clientById[j.clientId].name) + (j.added ? ' <em>added</em>' : '') + '</span><small>' + j.assets.length + '</small></li>'; }).join('') + '</ol>' +
      '<div class="vc-actions"><a class="btn primary" href="#/inspect" data-open-tablet="' + v.fitter.id + '">Open ' + esc(v.fitter.name.split(' ')[0]) + '\'s tablet</a>' + (v.run ? '<button class="btn" data-show-run="' + PL.runs.indexOf(v.run) + '">Show route</button>' : '') + '</div></div>';
  }
  function selectVan(id, fly) {
    var v = O.vans.filter(function (x) { return x.id === id; })[0]; if (!v) return;
    curSel = { kind: 'van', id: id };
    right.innerHTML = vanCardHTML(v); right.classList.add('has-card');
    var p = OPS.vanAt(v, crNow()); selPoint(p.lon, p.lat); pulse();
    if (fly !== false) flyTo(p.lon, p.lat, 11);
  }
  function callCardHTML() {
    var a = call.asset, c = D.clientById[call.clientId], asg = callAssign(), cur = asg[call.id], S = OPS.suggest(call, call.dispatched), best = S[0];
    S.forEach(function (x) {
      why('cc-' + x.v.id, x.v.name + ' for callout ' + call.id, '<p>Worked out at ' + hm(call.dispatched) + ' from where ' + esc(x.v.name) + ' is on the day\'s plan, with road drive times from the matrix (OSRM). A van at a job finishes that job first; a van on the road turns off at once, by whichever end of the road it is on is quicker.</p><table>' +
        '<tr><td>Where it is</td><td>' + esc(x.why.charAt(0).toUpperCase() + x.why.slice(1)) + '</td></tr><tr><td>Leaves</td><td>' + hm(x.leave) + '</td></tr><tr><td>Drive to the callout</td><td>' + driveTxtMin(x.drive) + '</td></tr><tr><td>Arrives about</td><td>' + hm(x.arrive) + '</td></tr>' +
        '<tr><td>Time at the callout</td><td>' + CALLOUT_MIN + ' min (assumption)</td></tr><tr><td>Back in the yard</td><td>' + hm(x.back) + ' instead of ' + hm(x.backBefore) + '</td></tr>' +
        (x.deferred.length ? '<tr><td>Moved to tomorrow, to keep the day to ' + hm(HOURS.close * 60 + OVERTIME_MAX) + '</td><td>' + x.deferred.map(function (s) { return esc(D.clientById[s.clientId].name) + ' (' + s.assets.length + ')'; }).join(', ') + '</td></tr>' : '') +
        '<tr><td>Against a separate trip from Invergordon</td><td>' + n(x.sepMi) + ' miles there and back; this saves about ' + n(x.savedMi) + ' miles</td></tr></table>');
    });
    var opts = S.map(function (x) {
      var i = O.vans.indexOf(x.v);
      return '<button class="cc-van" data-assign="' + x.v.id + '" aria-pressed="' + (cur === x.v.id) + '"><span class="van-chip" style="background:' + vanColour(i) + '">' + esc(x.v.name) + '</span><span><b>' + esc(x.v.fitter.name) + (x.best ? ' <em class="cc-best">Suggested</em>' : '') + '</b><small>' + esc(x.why.charAt(0).toUpperCase() + x.why.slice(1)) + '</small><small class="cc-num"><span>Arrives ' + hm(x.arrive) + '</span><span>back ' + hm(x.back) + '</span>' + (x.deferred.length ? '<span>' + x.deferred.length + ' ' + plural(x.deferred.length, 'stop') + ' to tomorrow</span>' : '') + '</small></span></button>';
    }).join('');
    why('cc-why-best', 'Why ' + best.v.name, '<p>Every van is timed to the callout from where it is now. A van at a job finishes the vehicle it is on; a van on the road turns off at once. The suggestion is the earliest arrival; within 10 minutes, the van that moves fewer stops to tomorrow wins. Days are kept to ' + hm(HOURS.close * 60 + OVERTIME_MAX) + ', ' + OVERTIME_MAX + ' minutes after the workshop closes.</p><table>' + S.map(function (x) { return '<tr><td>' + esc(x.v.name) + '</td><td>arrives ' + hm(x.arrive) + ', back ' + hm(x.back) + (x.deferred.length ? ', ' + x.deferred.length + ' ' + plural(x.deferred.length, 'stop') + ' to tomorrow' : '') + '</td></tr>'; }).join('') + '</table>');
    return '<div class="vcard panel callcard"><div class="vc-head"><div class="vc-id"><span class="cqc-k">Callout ' + call.id + '</span><span class="vc-type">Called in ' + hm(call.time) + '</span></div>' +
      '<button class="iconbtn" data-vc-close aria-label="Close callout"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>' +
      '<h2 class="cc-p">' + esc(call.problem) + '</h2><p class="vc-client">' + esc(c.name) + '<span>' + esc(c.town) + ' · ' + esc(call.where) + ' · ' + driveTxt(call.district) + ' from the workshop</span></p>' +
      '<div class="vc-art">' + vehicleArt(a.type, litFor(a.id), 300) + '</div>' +
      '<div class="cc-sug"><p class="cc-h">' + whyBtn('cc-why-best', 'Suggested: ' + esc(best.v.name)) + '</p><p>' + esc(best.v.fitter.name.split(' ')[0]) + ' ' + esc(best.why) + ', then ' + driveTxtMin(best.drive) + ' by road: arrives about <b>' + hm(best.arrive) + '</b>. ' + (best.alsoDue ? 'Its inspection due later today is done at the same visit. ' : '') + (best.deferred.length ? best.deferred.length + ' planned ' + plural(best.deferred.length, 'stop moves', 'stops move') + ' to tomorrow. ' : '') + (best.savedMi > 0 ? 'Saves about ' + n(best.savedMi) + ' miles against a separate trip from Invergordon.' : '') + '</p></div>' +
      '<p class="cc-h">' + (cur ? 'Assigned. Change the van:' : 'Send a van') + '</p><div class="cc-vans" id="ccVans">' + opts + '</div><p class="cc-why" id="ccWhy" role="status"></p>' +
      '<div class="vc-actions"><button class="btn primary" data-bookar="BK-C0942">Create job in Bookar</button><a class="btn" href="#/triage?v=' + a.id + '">Open in Callout Dispatch</a></div><p class="vc-note" hidden></p></div>';
  }
  function selectCall(fly) {
    if (!call) return;
    curSel = { kind: 'call' };
    right.innerHTML = callCardHTML(); right.classList.add('has-card');
    selPoint(call.asset.lon, call.asset.lat); pulse();
    if (fly !== false) flyTo(call.asset.lon, call.asset.lat, 10.5);
  }
  function deselect() {
    curSel = null; right.innerHTML = ''; right.classList.remove('has-card');
    $all('.map-item', el).forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    selPoint(null);
  }
  function refreshSel() { if (!curSel) return; if (curSel.kind === 'van') selectVan(curSel.id, false); else if (curSel.kind === 'call') selectCall(false); }
  right.addEventListener('click', function (e) {
    if (e.target.closest('[data-vc-close]')) { deselect(); if (map) map.flyTo({ center: home.center, zoom: home.zoom, pitch: mode === '2d' ? 0 : home.pitch, bearing: mode === '2d' ? 0 : home.bearing, duration: REDUCED ? 0 : 1600 }); else if (flat) flat.flyTo(home.center[0], home.center[1], home.zoom); return; }
    var b = e.target.closest('[data-bookar]');
    if (b) { var nt = $('.vc-note', right); nt.hidden = false; nt.textContent = 'Job ' + b.getAttribute('data-bookar') + ' drafted for Bookar with the vehicle, tyre and reading attached. Live sync to be confirmed with Bookar.'; b.textContent = 'Job drafted'; b.disabled = true; return; }
    var jn = e.target.closest('[data-join]');
    if (jn) { var jj = addedJoins(); jj[jn.getAttribute('data-join')] = jn.getAttribute('data-van'); store('cairn-join', JSON.stringify(jj)); replan(); select(jn.getAttribute('data-join'), false); var nt2 = $('.vc-note', right); if (nt2) { nt2.hidden = false; nt2.textContent = 'Added to the day\'s plan and to the technician\'s tablet. Bookar job to follow once live sync is confirmed.'; } return; }
    var al = e.target.closest('[data-align]');
    if (al) { al.textContent = 'Alignment added to the job'; al.disabled = true; return; }
    var ot = e.target.closest('[data-open-tablet]');
    if (ot) { FIT.fitter = ot.getAttribute('data-open-tablet'); FIT.step = 'jobs'; FIT.job = null; saveFit(); return; }
    var as = e.target.closest('[data-assign]');
    if (as) { assignCall(as.getAttribute('data-assign')); return; }
  });
  function assignCall(vid) {
    var asg = callAssign(); asg[call.id] = vid; asg._at = DEMO_NOW; store('cairn-assign', JSON.stringify(asg));
    replan();
    var v = O.vans.filter(function (x) { return x.id === vid; })[0], cj = v.jobs.filter(function (j) { return j.kind === 'callout'; })[0];
    $('#cqCalls').innerHTML = callItems(); strip(); selectCall(false);
    var w = $('#ccWhy'); if (w) w.textContent = 'Sent to ' + v.name + ': arrives about ' + hm(cj.start) + ', back in the yard ' + hm(v.back) + '. It is next on ' + v.fitter.name.split(' ')[0] + '\'s tablet, with the roadside safety check.';
  }
  /* rebuild today's plan after a change (callout assigned, vehicle added to a run) and redraw it */
  function replan() {
    OPS.reset(); O = OPS.get(); call = O.openCall;
    if (map && map.getSource('vans')) map.getSource('vans').setData(vansGeo());
    if (CR.layers.runs) { if (curRun >= 0) showRun(curRun); else showRunsAll(); }
    if (flat) flatDraw();
    var dp = $('[data-pane="due"]', el); if (dp) { dp.innerHTML = dueItems(); bindItems(); }
    var rp = $('[data-pane="runs"]', el); if (rp) rp.innerHTML = runItems();
  }
  function strip() { var s = $('#crStrip'); if (s) { s.innerHTML = stripHTML(); bindStrip(); if (lookOff) applyTM(); } var dk = $('#crDock'); if (dk) dk.innerHTML = dockHTML(); }

  /* each minute: the clock face, the vans and what is next move on; the queue too, unless someone is using it */
  CLOCK.on = function (dayTurned) {
    if (!alive || CR.sim) return;
    if (dayTurned) { route(); return; }
    var lp = $('.map-left', el); if (!curSel && !(lp && lp.contains(document.activeElement))) { replan(); $('#cqCalls').innerHTML = callItems(); }
    else if (map && map.getSource('vans')) map.getSource('vans').setData(vansGeo());
    var sp = $('#crStrip'); if (!(sp && sp.contains(document.activeElement))) strip(); else { var ck = $('#crClock'); if (ck) ck.textContent = hm(faceNow()); }
    if (flat) flatDraw(); tagsSoon();
    if (curSel && curSel.kind === 'van' && !right.contains(document.activeElement)) refreshSel();
  };

  /* ----- 2D / 3D and automatic fallback ----- */
  function to2D(why) { mode = '2d'; setModeButtons(); if (map) { /* end any movement first: the map library still needs the terrain while the camera is moving over it */ try { map.stop(); map.setTerrain(null); } catch {} map.easeTo({ pitch: 0, bearing: 0, duration: REDUCED ? 0 : 700 }); } if (why) note(why); }
  function to3D() { mode = '3d'; setModeButtons(); note(''); if (map) { tryTerrain(map); map.easeTo({ pitch: REDUCED ? 0 : 52, bearing: REDUCED ? 0 : -14, duration: REDUCED ? 0 : 900 }); } }
  $all('[data-view]', el).forEach(function (b) {
    b.addEventListener('click', function () {
      var v = b.getAttribute('data-view'); store('cairn-map3d', v);
      if (flat) { note('3D needs graphics this device does not offer. Showing the flat map.'); return; }
      if (v === '2d') to2D(''); else to3D();
    });
  });
  /* does 3D run smoothly here? A gentle drift is timed. If frames are slow the map first draws at normal sharpness, then goes flat,
     and the answer is remembered so the next visit opens smoothly straight away. Pressing 3D always overrides it. */
  function guardFPS(again) {
    if (store('cairn-map3d') === '3d' || mode === '2d' || !map) return;
    var times = [], last = 0, done = false, M = map;
    function onRender() { var t = performance.now(); if (last) times.push(t - last); last = t; }
    M.on('render', onRender); offs.push(function () { M.off('render', onRender); });
    map.easeTo({ bearing: home.bearing + (again ? 0 : 6), duration: 1600 });
    setTimeout(function () {
      if (map !== M || done) return; done = true; M.off('render', onRender);
      times.sort(function (x, y) { return x - y; });
      var med = times.length ? times[Math.floor(times.length / 2)] : 0;
      if (times.length >= 6 && med <= 26) return;
      if (!again && map.getPixelRatio() > 1) { map.setPixelRatio(1); guardFPS(true); return; }
      if (times.length >= 6 && med <= 32) return;
      store('cairn-map3dauto', '2d'); to2D('Switched to the flat map for smoother running on this device. Press 3D to try it again.');
    }, 2000);
  }
  /* Flat fallback: a 2D canvas map drawing every road tier from the same packs, with vans, vehicles, runs and signal. */
  function renderFlat(reason) {
    var vtb = $('#vanTags'); if (vtb) vtb.hidden = true;
    /* the 3D map can report a lost context after the screen has been left: nothing to draw then */
    if (!alive || !$('#map')) return;
    if (map) { try { map.remove(); } catch {} map = null; }
    if (flat) { try { flat.destroy(); } catch {} flat = null; }
    window.CAIRN_MAP = null;
    var host = $('#map'); host.innerHTML = '<div class="flat" id="flatHost"></div>';
    var l = $('#mapLoading'); if (l) l.remove();
    mode = '2d'; setModeButtons(); note(reason);
    var lvl = function (a) { return lvNow ? lvNow[a.id] : levelOf(a.id); };
    var COL = light2() ? { red: '#D63B30', amber: '#C98500', green: '#2E9A5E' } : { red: '#FF6E61', amber: '#F6B23C', green: '#45D18C' };
    flat = FlatMap($('#flatHost'), {
      center: home.center, zoom: small ? 6.3 : 6.9, land: geo.land,
      hide: function (k) { return k === 'steep' && !CR.layers.steep; },
      corridor: function () { return corr ? CORRIDORS[corr].refs : null; },
      overlay: function (ctx, px, z) {
        var P = mapPalette();
        if (CR.layers.signal && SIGNAL.data) {
          var S = SIGNAL.data, r0 = z < 9 ? 1.2 : z < 12 ? 2.5 : 5;
          var cols = light2() ? ['#C2312A', '#B76E00', 'rgba(46,139,87,.35)'] : ['#FF6B5E', '#F5B03E', 'rgba(63,207,138,.35)'];
          for (var si = 0; si < S.c.length; si += 3) { var cc = S.c[si + 2], k = cc === 0 ? 0 : cc === 5 ? 2 : 1; var sp = px(S.x0 + (S.c[si] + 0.5) * S.dx, S.y0 + (S.c[si + 1] + 0.5) * S.dy); ctx.fillStyle = cols[k]; ctx.fillRect(sp[0] - r0 / 2, sp[1] - r0 / 2, r0, r0); }
        }
        if (CR.layers.runs) PL.runs.forEach(function (rn, ri) {
          if (curRun >= 0 && curRun !== ri) return;
          var vi = -1; O.vans.forEach(function (v, i) { if (v.run === rn) vi = i; });
          var line = runLine(rn);
          ctx.lineJoin = 'round'; ctx.lineCap = 'round';
          [[9, 0.2], [3, 0.95]].forEach(function (s) { ctx.strokeStyle = vi >= 0 ? vanColour(vi) : P.accent; ctx.globalAlpha = s[1]; ctx.lineWidth = s[0]; ctx.beginPath(); line.forEach(function (c, i) { var p = px(c[0], c[1]); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.stroke(); });
          ctx.globalAlpha = 1;
        });
        if (CR.layers.vehicles) {
          var r = z < 9 ? 2.6 : z < 12 ? 4 : 6;
          ['green', 'amber', 'red'].forEach(function (lv) {
            D.assets.forEach(function (a) {
              if (lvl(a) !== lv) return;
              if (corr && CORRIDORS[corr].keys.indexOf(districtOf(a)) < 0) return;
              var p = px(a.lon, a.lat); ctx.fillStyle = COL[lv]; ctx.strokeStyle = P.halo; ctx.lineWidth = 1.2;
              ctx.beginPath(); ctx.arc(p[0], p[1], lv === 'green' ? r : r + 1.4, 0, 7); ctx.fill(); ctx.stroke();
            });
          });
        }
        if (CR.layers.drive) D.districts.forEach(function (d) { var dd = DRIVE.districts[d.key]; if (!dd) return; var p = px(d.lon, d.lat), m = dd.min; ctx.font = '600 12px "IBM Plex Sans", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = P.halo; ctx.strokeText(driveTxtMin(m), p[0], p[1] - 10); ctx.fillStyle = m < 30 ? COL.green : m < 60 ? P.accent : m < 120 ? COL.amber : COL.red; ctx.fillText(driveTxtMin(m), p[0], p[1] - 10); });
        var b = px(D.base.lon, D.base.lat);
        ctx.strokeStyle = P.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b[0], b[1], 13, 0, 7); ctx.stroke();
        ctx.fillStyle = P.accent; ctx.beginPath(); ctx.arc(b[0], b[1], 5, 0, 7); ctx.fill();
        if (CR.layers.vans) O.vans.forEach(function (v, i) {
          var vp = OPS.vanAt(v, crNow()), q = px(vp.lon, vp.lat), w = 52, h = 24;
          ctx.fillStyle = vanColour(i); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(q[0] - w / 2, q[1] - h / 2, w, h, 7); else ctx.rect(q[0] - w / 2, q[1] - h / 2, w, h); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.font = '600 12px "IBM Plex Sans", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(v.name, q[0], q[1] + 0.5);
        });
        var sp2 = curSel ? (curSel.kind === 'asset' ? D.assetById[curSel.id] : curSel.kind === 'call' ? call.asset : OPS.vanAt(O.vans.filter(function (v) { return v.id === curSel.id; })[0], crNow())) : null;
        if (sp2) { var qq = px(sp2.lon, sp2.lat); ctx.strokeStyle = P.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(qq[0], qq[1], 18, 0, 7); ctx.stroke(); }
      },
      reserve: function (boxes) {
        var fh = $('#flatHost'); if (!fh) return;
        var hr = fh.getBoundingClientRect();
        $all('.map-left, .cr-strip, .cr-legend:not([hidden]), .map-ctrls, .map-right.has-card, .flat-zoom, .flat-attr, #mapMode:not([hidden])', $('#mapStage') || document).forEach(function (nd) {
          var r = nd.getBoundingClientRect(); if (!r.width) return;
          boxes.push([r.left - hr.left - 4, r.top - hr.top - 4, r.right - hr.left + 4, r.bottom - hr.top + 4]);
        });
      },
      labels: function (text, px) { var P = mapPalette(), b = px(D.base.lon, D.base.lat); text('HTS workshop', b[0] + 62, b[1], '650 13px Archivo, sans-serif', P.accent, P.halo); },
      onClick: function (lon, lat, x, y, px) {
        if (CR.layers.vans) { var hit = null; O.vans.forEach(function (v) { var vp = OPS.vanAt(v, crNow()), p = px(vp.lon, vp.lat); if (Math.abs(p[0] - x) < 28 && Math.abs(p[1] - y) < 14) hit = v; }); if (hit) { selectVan(hit.id, false); return; } }
        var best = null, bd = 1e9;
        D.assets.forEach(function (a) { var p = px(a.lon, a.lat), d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y); if (d < bd) { bd = d; best = a; } });
        if (best && bd < 400) select(best.id, false);
      }
    });
    window.CAIRN_FLAT = flat;
    applyLayers();
  }
  function light2() { return mapLight(); }
  function flatDraw() { if (flat) flat.redraw(); }
  /* telemetry tags pinned to each van on the road: where it is, its jobs, what its run saves (DESIGN.md §25) */
  var tagQ = 0, tagEls = {};
  function tagsSoon() { if (!tagQ && alive) tagQ = requestAnimationFrame(drawTags); }
  function drawTags() {
    tagQ = 0; var box = $('#vanTags'); if (!alive || !box) return;
    if (!map || !CR.layers.vans) { box.hidden = true; return; }
    box.hidden = false;
    var now = crNow(), W = box.clientWidth, H = box.clientHeight, small = W < 768, tw = small ? 156 : 200, placed = [], lines = '', seen = {};
    /* panels over the map: tags stay below the strip and clear of the dock and the map controls */
    var bR = box.getBoundingClientRect(), stp = $('#crStrip'), top = stp ? stp.getBoundingClientRect().bottom - bR.top + 8 : 8;
    $all('#mapStage .cr-legend, #mapStage .map-ctrls, #mapStage .map-left').forEach(function (e) { var r = e.getBoundingClientRect(); if (r.width && getComputedStyle(e).visibility !== 'hidden') placed.push({ x: r.left - bR.left, y: r.top - bR.top, w: r.width, h: r.height }); });
    /* every van's own map label is kept clear, so a tag never hides another van */
    var pts = O.vans.map(function (v) { var q = OPS.vanAt(v, now), pp = map.project([q.lon, q.lat]); return { v: v, p: q, pt: pp }; });
    pts.forEach(function (o) { placed.push({ x: o.pt.x - 40, y: o.pt.y - 40, w: 80, h: 44 }); });
    /* north to south, so one van's tag does not take the only clear space beside another */
    O.vans.map(function (_, i) { return i; }).sort(function (a, b) { return pts[a].pt.y - pts[b].pt.y; }).forEach(function (i) {
      var v = O.vans[i], th = (tagEls[v.id] && tagEls[v.id].offsetHeight) || (small ? 46 : v.run && v.run.savedMi >= 5 ? 108 : 74);
      var p = pts[i].p; if (p.state === 'yard') return;
      var pt = pts[i].pt; if (pt.x < 0 || pt.x > W || pt.y < top || pt.y > H) return;
      /* try the corners and sides of the van, near then further out, and take the first that is clear */
      var x = 0, y = 0, ok = false;
      [24, 48, 80, 120].some(function (d) { return [[26, -th - d], [26, d], [32 + d, -th / 2], [-26 - tw, -th - d], [-26 - tw, d], [-32 - d - tw, -th / 2]].some(function (c) {
        x = pt.x + c[0]; y = pt.y + c[1];
        ok = x >= 8 && x + tw <= W - 8 && y >= top && y + th <= H - 8 && !placed.some(function (r) { return x < r.x + r.w + 6 && x + tw + 6 > r.x && y < r.y + r.h + 6 && y + th + 6 > r.y; });
        return ok;
      }); });
      if (!ok) return;
      placed.push({ x: x, y: y, w: tw, h: th }); seen[v.id] = 1;
      var done = v.jobs.filter(function (j) { return j.end <= now; }).length, nextJ = v.jobs.filter(function (j) { return j.start > now; })[0];
      var html = '<span class="vt-h"><i></i>' + esc(v.name) + '<small>' + esc(v.fitter.name) + '</small></span><span class="vt-l">' + esc(p.label) + '</span>' +
        '<span class="vt-n"><b>' + done + '</b> of <b>' + v.jobs.length + '</b> jobs done' + (nextJ ? ', next <b>' + hm(nextJ.start) + '</b>' : '') + '</span>' +
        (v.run && v.run.savedMi >= 5 ? '<span class="vt-n"><b>' + n(v.run.savedMi) + '</b> ' + plural(Math.round(v.run.savedMi), 'mile') + ' saved on the ' + esc(v.run.zoneName) + ' run</span>' : '');
      var b = tagEls[v.id];
      if (!b) { b = tagEls[v.id] = document.createElement('button'); b.type = 'button'; b.className = 'vt'; b.setAttribute('data-vt', v.id); b.style.setProperty('--c', vanColour(i)); box.appendChild(b); }
      if (b._h !== html) { b._h = html; b.innerHTML = html; b.setAttribute('aria-label', v.name + ', ' + p.label + '. Open the van'); }
      b.hidden = false; b.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
      var ex = x > pt.x ? x : x + tw, ey = y > pt.y ? y : y + th;
      lines += '<path d="M' + ex + ' ' + ey + 'L' + pt.x + ' ' + (pt.y - 10) + '"/><circle class="nd" cx="' + pt.x + '" cy="' + (pt.y - 10) + '" r="3"/>';
    });
    Object.keys(tagEls).forEach(function (id) { if (!seen[id]) tagEls[id].hidden = true; });
    box.querySelector('svg').innerHTML = lines;
  }

  /* first visit: pictures, street packs and live layers. A kept map only needs today's data, the opening view and a clean slate. */
  function ready(kept) {
    if (!map) return;
    if (!kept) { addImages(map, geo); addShields(map); useStreetPacks(map); }
    else {
      map.getSource('assets').setData(geo.assets); map.getSource('cairns').setData(geo.cairns); selPoint(null);
      ['corridor-osm', 'corridor-osm-glow', 'corridor', 'corridor-glow'].forEach(function (id) { if (map.getLayer(id)) map.setFilter(id, ['==', ['get', 'ref'], '__none__']); });
      map.stop(); if (mode === '2d') { try { map.setTerrain(null); } catch {} } map.getCanvas().style.cursor = '';
      map.jumpTo({ center: home.center, zoom: home.zoom, pitch: home.pitch, bearing: home.bearing });
    }
    addLive(); mapReady = true;
    var l = $('#mapLoading'); if (l) l.remove();
    var at = $('.maplibregl-ctrl-attrib', el); if (at && small) at.classList.remove('maplibregl-compact-show');
    if (mode === '3d') { tryTerrain(map); if (!kept) setTimeout(guardFPS, 400); } else if (!kept) note('');
    tagsSoon();
  }
  function wire() {
    var on = function (t, l, f) { if (f) { map.on(t, l, f); offs.push(function () { map.off(t, l, f); }); } else { map.on(t, l); offs.push(function () { map.off(t, l); }); } };
    on('click', 'asset', function (e) { select(e.features[0].properties.id); });
    on('click', 'vans', function (e) { selectVan(e.features[0].properties.id); });
    on('render', tagsSoon);
      /* the panels can change size after the map has settled: place the tags again when they do */
      if (typeof ResizeObserver !== 'undefined') { var tagRO = new ResizeObserver(tagsSoon); $all('#crStrip, #mapStage .cr-legend, #mapStage .map-ctrls, #mapStage .map-left').forEach(function (e) { tagRO.observe(e); }); offs.push(function () { tagRO.disconnect(); }); }
      $('#vanTags').addEventListener('click', function (e) { var b = e.target.closest('[data-vt]'); if (b) selectVan(b.getAttribute('data-vt')); });
    on('click', 'cairns', function (e) {
        var key = e.features[0].properties.key, d = D.districts.filter(function (x) { return x.key === key; })[0];
        map.flyTo({ center: [d.lon, d.lat], zoom: 10, pitch: REDUCED || mode === '2d' ? 0 : 55, duration: REDUCED ? 0 : 1800 });
      });
      ['asset', 'cairns', 'vans'].forEach(function (lr) {
      on('mouseenter', lr, function () { map.getCanvas().style.cursor = 'pointer'; });
      on('mouseleave', lr, function () { map.getCanvas().style.cursor = ''; });
      });
      window.CAIRN_MAP_RESTYLE = function () { if (!map) return; map.setStyle(buildStyle(geo)); map.once('styledata', function () { addImages(map, geo); addShields(map); useStreetPacks(map); addLive(); if (curRun >= 0) showRun(curRun); else if (CR.layers.runs) showRunsAll(); if (mode === '3d') tryTerrain(map); }); };
  }
  function start() {
    if (MAPKEEP.map && !small) { var kept = MAPKEEP.map; $('#map').replaceWith(MAPKEEP.node); MAPKEEP.map = MAPKEEP.node = null; map = kept; map.resize(); window.CAIRN_MAP = map; wire(); ready(true); return; }
    if (!webglOK() || store('cairn-mapengine') === 'canvas') { renderFlat('3D needs graphics this device does not offer. Showing the flat map, with every road and vehicle.'); return; }
    loadMapLibre().then(function (ml) {
      if (!alive) return;
      registerMapProtocols(ml);
      try {
        map = new ml.Map({
          container: 'map', style: buildStyle(geo), attributionControl: { compact: small },
          center: home.center, zoom: home.zoom, pitch: home.pitch, bearing: home.bearing, maxPitch: 70, maxZoom: 18.5,
          maxBounds: [[-9.5, 55.4], [-0.5, 60.2]], fadeDuration: 0, pixelRatio: Math.min(window.devicePixelRatio || 1, 2)
        });
        /* phones: MapLibre opens the attribution the moment its text arrives; close it in that same update, before it is drawn */
        if (small) { var shut = function () { var a = $('.maplibregl-ctrl-attrib', el); if (a && a.classList.contains('maplibregl-compact')) { a.classList.remove('maplibregl-compact-show'); map.off('styledata', shut); map.off('sourcedata', shut); } }; map.on('styledata', shut); map.on('sourcedata', shut); }
      } catch { renderFlat('3D could not start on this device. Showing the flat map.'); return; }
      window.CAIRN_MAP = map;
      map.on('styleimagemissing', function () {});
      var mine = map;
      map.getCanvas().addEventListener('webglcontextlost', function () { if (MAPKEEP.map === mine) { MAPKEEP.map = MAPKEEP.node = null; try { mine.remove(); } catch {} } else renderFlat('The 3D map stopped on this device. Showing the flat map.'); });
      map.on('load', function () { ready(false); });
      wire();
    }).catch(function () { renderFlat('Offline: showing the flat map. The 3D map needs one visit with signal.'); });
  }
  setModeButtons();
  legend(); /* the map key is there from the first frame, not when the map arrives */
  start();
  LEGS.load().then(function () { if (!alive) return; if (map && map.getSource('vans')) map.getSource('vans').setData(vansGeo()); if (CR.layers.runs) { if (curRun >= 0) showRun(curRun); else showRunsAll(); } if (flat) flatDraw(); }).catch(function () {});
  window.CAIRN_SELECT = select;
  if (q && q.v && D.assetById[q.v]) setTimeout(function () { if (alive) select(q.v); }, 60);
  legend();

  /* ----- Dispatch queue ----- */
  function bindItems() { $all('.map-item', el).forEach(function (b) { if (b.dataset.bound) return; b.dataset.bound = 1; b.addEventListener('click', function () { select(b.getAttribute('data-asset')); }); }); }
  bindItems();
  $all('.ml-tabs [role=tab]', el).forEach(function (b) {
    b.addEventListener('click', function () {
      CR.tab = b.getAttribute('data-tab');
      $all('.ml-tabs [role=tab]', el).forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
      $all('[data-pane]', el).forEach(function (p) { p.hidden = p.getAttribute('data-pane') !== CR.tab; });
      if (CR.tab === 'runs') showRun(0); else if (CR.layers.runs) showRunsAll(); else clearRun();
    });
  });
  el.addEventListener('click', function (e) {
    var qa = e.target.closest('[data-qassign]'); if (qa) { assignCall(qa.getAttribute('data-qassign')); var nb = $('.cq-call'); if (nb) nb.focus(); return; }
    var c = e.target.closest('.cq-call'); if (c) selectCall();
  });
  /* pointing at the callout marks the vehicle on the map without opening the card */
  el.addEventListener('pointerover', function (e) { var c = e.target.closest('.cq-call'); if (c && call && !(curSel && curSel.kind === 'call')) { selPoint(call.asset.lon, call.asset.lat); pulse(); } });
  el.addEventListener('pointerout', function (e) { var c = e.target.closest('.cq-call'); if (c && !c.contains(e.relatedTarget) && !curSel) selPoint(null); });
  el.addEventListener('keydown', function (e) { var c = e.target.closest('.cq-call'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selectCall(); } });
  function runFeatures(list) {
    return list.map(function (rn) {
      var vi = -1; O.vans.forEach(function (v, i) { if (v.run === rn) vi = i; });
      return { type: 'Feature', properties: { col: vi >= 0 ? vanColour(vi) : (light2() ? '#87898A' : '#6D7073') }, geometry: { type: 'LineString', coordinates: runLine(rn) } };
    });
  }
  /* the line for a run: the van's actual day on the roads when it has a van, else the planned tour */
  function runLine(rn) {
    var v = O.vans.filter(function (x) { return x.run === rn; })[0], p = v ? OPS.path(v) : null;
    if (p) return p;
    var seq = ['BASE'].concat(rn.seq, ['BASE']), out = [];
    seq.forEach(function (k, i) { if (!i) return; var c = LEGS.part(seq[i - 1], k, 0, 1); if (!c) { var A = placeOf(seq[i - 1]), B = placeOf(k); c = [[A.lon, A.lat], [B.lon, B.lat]]; } out = out.concat(c); });
    return out;
  }
  function clearRun() {
    curRun = -1;
    if (map && map.getSource('run')) { map.getSource('run').setData({ type: 'FeatureCollection', features: [] }); map.getSource('runstops').setData({ type: 'FeatureCollection', features: [] }); }
    $all('.run-card', el).forEach(function (c) { c.removeAttribute('data-on'); });
    if (flat) flatDraw();
  }
  function showRunsAll() {
    curRun = -1;
    $all('.run-card', el).forEach(function (c) { c.removeAttribute('data-on'); });
    if (map && map.getSource('run')) { map.getSource('run').setData({ type: 'FeatureCollection', features: runFeatures(PL.runs) }); map.getSource('runstops').setData({ type: 'FeatureCollection', features: [] }); colourRuns(); }
    if (flat) flatDraw();
  }
  function colourRuns() { if (map && map.getLayer('run-line')) { map.setPaintProperty('run-line', 'line-color', ['get', 'col']); map.setPaintProperty('run-glow', 'line-color', ['get', 'col']); map.setPaintProperty('run-glow', 'line-opacity', 0.22); } }
  function showRun(i) {
    var rn = PL.runs[i]; if (!rn) return; curRun = i;
    if (!CR.layers.runs) { CR.layers.runs = true; var cb = $('[data-layer="runs"]', el); if (cb) cb.checked = true; applyLayers(); curRun = i; }
    $all('.run-card', el).forEach(function (c) { if (+c.getAttribute('data-run') === i) c.setAttribute('data-on', 'true'); else c.removeAttribute('data-on'); });
    var pts = [[D.base.lon, D.base.lat]].concat(rn.seq.map(function (k) { var d = D.districts.filter(function (x) { return x.key === k; })[0]; return [d.lon, d.lat]; }));
    var line = runLine(rn);
    if (flat) { flat.fitBounds(line, 70); flatDraw(); return; }
    if (!map || !map.getSource('run')) return;
    map.getSource('run').setData({ type: 'FeatureCollection', features: runFeatures([rn]) }); colourRuns();
    map.getSource('runstops').setData({ type: 'FeatureCollection', features: pts.slice(1).map(function (c, j) { return { type: 'Feature', properties: { img: 'stop-' + (j + 1) }, geometry: { type: 'Point', coordinates: c } }; }) });
    var bb = new window.maplibregl.LngLatBounds(); line.forEach(function (c) { bb.extend(c); });
    map.fitBounds(bb, { padding: padding(), pitch: REDUCED || mode === '2d' ? 0 : 45, duration: REDUCED ? 0 : 1400, maxZoom: 11 });
  }
  /* Corridors: highlight the trunk road and frame its districts */
  $all('[data-corr]', el).forEach(function (b) {
    b.addEventListener('click', function () {
      corr = b.getAttribute('data-corr') || null;
      $all('[data-corr]', el).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      if (flat) {
        if (corr) { var cp = [[D.base.lon, D.base.lat]]; D.districts.forEach(function (d) { if (CORRIDORS[corr].keys.indexOf(d.key) >= 0) cp.push([d.lon, d.lat]); }); flat.fitBounds(cp, 70); }
        flatDraw(); return;
      }
      if (!map) return;
      var REF1 = ['slice', ['concat', ['get', 'ref'], ';'], 0, ['index-of', ';', ['concat', ['get', 'ref'], ';']]];
      ['corridor-osm', 'corridor-osm-glow'].forEach(function (id) { if (map.getLayer(id)) map.setFilter(id, corr ? ['in', REF1, ['literal', CORRIDORS[corr].refs]] : ['==', ['get', 'ref'], '__none__']); });
      ['corridor', 'corridor-glow'].forEach(function (id) { if (map.getLayer(id)) map.setFilter(id, corr ? ['in', ['get', 'ref'], ['literal', CORRIDORS[corr].refs]] : ['==', ['get', 'ref'], '__none__']); });
      if (corr) {
        var bb = new window.maplibregl.LngLatBounds(); bb.extend([D.base.lon, D.base.lat]);
        D.districts.forEach(function (d) { if (CORRIDORS[corr].keys.indexOf(d.key) >= 0) bb.extend([d.lon, d.lat]); });
        map.fitBounds(bb, { padding: padding(), duration: REDUCED ? 0 : 1400, maxZoom: 10 });
      } else map.flyTo({ center: home.center, zoom: home.zoom, duration: REDUCED ? 0 : 1200 });
    });
  });
  /* Layers popover */
  var lyrBtn = $('#crLyrBtn'), lyrPop = $('#crLyr');
  lyrBtn.addEventListener('click', function () { var open = lyrPop.hidden; lyrPop.hidden = !open; lyrBtn.setAttribute('aria-expanded', String(open)); });
  document.addEventListener('click', function closeLyr(e) { if (!alive) { document.removeEventListener('click', closeLyr); return; } if (!lyrPop.hidden && !e.target.closest('.cr-lyr')) { lyrPop.hidden = true; lyrBtn.setAttribute('aria-expanded', 'false'); } });
  lyrPop.addEventListener('change', function (e) { var k = e.target.getAttribute('data-layer'); if (!k) return; CR.layers[k] = e.target.checked; applyLayers(); });
  el.addEventListener('click', function (e) {
    var s = e.target.closest('[data-show-run]'); if (s) { showRun(+s.getAttribute('data-show-run')); return; }
    var bk = e.target.closest('[data-run-bookar]');
    if (bk) { var i = +bk.getAttribute('data-run-bookar'), rn = PL.runs[i], card = bk.closest('.run-card'), done = $('.rc-done', card);
      done.hidden = false; done.textContent = 'Run ' + rn.bookar + ' drafted for Bookar: ' + rn.vehicles.length + ' vehicles in stop order, each with its tyre readings attached. Live sync to be confirmed with Bookar.';
      bk.textContent = 'Run drafted'; bk.disabled = true; }
  });
  /* Top strip: vans and the simulation; look ahead sits with the vehicle key */
  function applyTM() {
    tmQ = 0; var tmR = $('#tmRange'); if (!tmR) return; var off = +tmR.value, cnt = { red: 0, amber: 0, green: 0 }; lookOff = off;
    var lv = {}; D.assets.forEach(function (a) { var l = off ? FC.levelAt(a, off, true) : levelOf(a.id); lv[a.id] = l; cnt[l]++; });
    lvNow = off ? lv : null;
    var txt = off ? '+' + off + ' days, ' + dateIn(off) : 'Today';
    $('#tmOut').textContent = txt; tmR.setAttribute('aria-valuetext', txt);
    $('#tmLabel').textContent = off ? 'If nothing is done, ' + dShort(U.iso(TODAY + off)) : n(D.assets.length) + ' client vehicles';
    $('#tmBar').innerHTML = seg(cnt.red, 'r') + seg(cnt.amber, 'a') + seg(cnt.green, 'g');
    $('#tmNums').innerHTML = off ? '<span class="r"><b class="tmn">' + n(cnt.red) + '</b> act now</span><span class="a"><b class="tmn">' + n(cnt.amber) + '</b> plan</span><span class="g"><b class="tmn">' + n(cnt.green) + '</b> clear</span>'
      : '<span class="r">' + whyBtn('m-red', n(red)) + ' act now</span><span class="a">' + whyBtn('m-amber', n(amber)) + ' plan</span><span class="g">' + whyBtn('m-green', n(green)) + ' clear</span>';
    if (flat) flatDraw();
    if (map && map.getSource('assets')) {
      geo.assets.features.forEach(function (f) { f.properties.level = lv[f.properties.id]; f.properties.o = { red: 3, amber: 2, green: 1 }[f.properties.level]; });
      geo.assets.features.sort(function (x, y) { return x.properties.o - y.properties.o; });
      map.getSource('assets').setData(geo.assets);
      map.getSource('cairns').setData(cairnGeo(lv));
    }
  }
  function bindStrip() {
    $all('[data-vans]', el).forEach(function (b) { b.addEventListener('click', function () { if (CR.sim) stopSim(); setVans(VANS.count + +b.getAttribute('data-vans')); route(); }); });
    $('#crSim').addEventListener('click', function () { if (CR.sim) stopSim(true); else startSim(); });
  }
  bindStrip();

  /* ----- Simulate a day: the clock runs from now to 15:00 in about a minute and a half.
     Vans move along today's plan; each finished job adds inspections; a van in a stretch Ofcom measured
     with no usable 4G holds them on the tablet until it is back in signal, then they sync. ----- */
  function logLine(t, txt, kind) {
    var lg = $('#crLog'); if (!lg) return;
    lg.insertAdjacentHTML('afterbegin', '<p class="cl-l" data-k="' + (kind || '') + '"><span class="tnum">' + hm(t) + '</span><span>' + txt + '</span></p>');
  }
  function startSim() {
    SIGNAL.load().catch(function () {}).then(function () {
      if (!alive) return;
      /* the simulated day starts at 09:42 whatever the real time is, then the map goes back to the clock */
      CLOCK.hold(); replan(); $('#cqCalls').innerHTML = callItems();
      var S = { now: DEMO_NOW, pending: 0, synced: 0, vans: {}, done: {}, called: false, end: 15 * 60, t0: performance.now(), raf: 0 };
      O.vans.forEach(function (v) { S.vans[v.id] = { off: false, pending: 0, offSince: null }; });
      CR.sim = S;
      $all('[data-pane]', el).forEach(function (p) { p.hidden = p.getAttribute('data-pane') !== 'log'; });
      $all('.ml-tabs [role=tab]', el).forEach(function (x) { x.setAttribute('aria-selected', 'false'); });
      $('#crLog').innerHTML = '<p class="cl-h">Simulated day <span>Clock runs to 15:00. Van positions and signal from the day\'s plan and Ofcom\'s measurements.</span></p>';
      logLine(S.now, 'Three runs out since 07:00. Callout ' + (call ? call.id : '') + ' waiting on the 24/7 line.', 'call');
      strip(); deselect();
      if (map) map.flyTo({ center: home.center, zoom: home.zoom, duration: REDUCED ? 0 : 1200 });
      tickSim();
    });
  }
  function tickSim() {
    var S = CR.sim; if (!S || !alive) return;
    var real = (performance.now() - S.t0) / 1000, now = Math.min(S.end, DEMO_NOW + real * ((S.end - DEMO_NOW) / 85));
    var prev = S.now; S.now = now;
    /* the callout goes to the suggested van unless someone has already chosen one */
    if (call && !S.called && now >= DEMO_NOW + 4) {
      S.called = true; var asg = callAssign();
      if (!asg[call.id]) { var sg = OPS.suggest(call, call.dispatched)[0]; asg[call.id] = sg.v.id; store('cairn-assign', JSON.stringify(asg)); replan(); $('#cqCalls').innerHTML = callItems(); }
      var av = O.vans.filter(function (v) { return v.id === asg[call.id]; })[0], cj = av.jobs.filter(function (j) { return j.kind === 'callout'; })[0];
      S.callJob = cj; S.callVan = av;
      logLine(now, 'Callout ' + call.id + ' sent to ' + esc(av.name) + ' (' + esc(av.fitter.name) + '): ' + esc(cj.why) + ', arrives about ' + hm(cj.start) + '.', 'call');
      Object.keys(S.vans).forEach(function (id) { if (!O.vans.some(function (v) { return v.id === id; })) delete S.vans[id]; });
    }
    if (S.callJob && !S.callArrived && now >= S.callJob.start) { S.callArrived = true; logLine(S.callJob.start, esc(S.callVan.name) + ' at the callout, ' + esc(D.clientById[S.callJob.clientId].name) + ', ' + esc(placeOf(S.callJob.district).town) + '. Roadside safety check done on the tablet.', 'call'); }
    O.vans.forEach(function (v) {
      var st = S.vans[v.id], p = OPS.vanAt(v, now), sg = SIGNAL.data ? SIGNAL.verdict(SIGNAL.near(p.lon, p.lat, 0.8)) : null, off = sg && sg.level === 'none';
      if (off && !st.off) { st.off = true; st.offSince = now; logLine(now, esc(v.name) + ' out of signal near ' + esc(p.label.replace(/^(Driving to|At) /, '')) + ' (Ofcom measured no usable 4G).', 'off'); }
      if (!off && st.off) { st.off = false; if (st.pending) { logLine(now, esc(v.name) + ' back in signal: ' + st.pending + ' ' + plural(st.pending, 'inspection') + ' synced to HTS, client portals updated.', 'ok'); S.synced += st.pending; S.pending -= st.pending; st.pending = 0; } else logLine(now, esc(v.name) + ' back in signal.', 'ok'); }
      v.jobs.forEach(function (j) {
        if (S.done[j.id] || j.end > now || j.end <= DEMO_NOW) return;
        S.done[j.id] = 1; var k = j.assets.length, cn = (j.kind === 'callout' ? 'the callout at ' : '') + D.clientById[j.clientId].name;
        if (st.off) { st.pending += k; S.pending += k; logLine(j.end, esc(v.name) + ' signed off ' + esc(cn) + ': ' + k + ' ' + plural(k, 'inspection') + ' stored on the tablet.', 'off'); }
        else { S.synced += k; logLine(j.end, esc(v.name) + ' signed off ' + esc(cn) + ': ' + k + ' ' + plural(k, 'inspection') + ' synced.', ''); }
      });
    });
    if (Math.floor(now) !== Math.floor(prev)) {
      var ck = $('#crClock'); if (ck) ck.textContent = hm(now);
      var sy = $('#crSync'); if (sy) sy.textContent = S.pending;
      if (map && map.getSource('vans')) map.getSource('vans').setData(vansGeo());
      if (flat) flatDraw();
      if (curSel && curSel.kind === 'van' && Math.floor(now) % 3 === 0) refreshSel();
    }
    if (now >= S.end) { logLine(now, 'End of the simulation: ' + S.synced + ' inspections synced, ' + S.pending + ' still on tablets, nothing typed twice.', 'ok'); stopSim(false, true); return; }
    S.raf = requestAnimationFrame(tickSim);
  }
  function stopSim(byUser, finished) {
    var S = CR.sim; if (!S) return;
    cancelAnimationFrame(S.raf); CR.sim = null;
    CLOCK.release(); OPS.refresh();
    if (byUser) logLine(S.now, 'Simulation stopped.', '');
    if (!alive) return;
    if (CLOCK.live) { replan(); $('#cqCalls').innerHTML = callItems(); }
    strip(); if (map && map.getSource('vans')) map.getSource('vans').setData(vansGeo()); if (flat) flatDraw();
  }
};

