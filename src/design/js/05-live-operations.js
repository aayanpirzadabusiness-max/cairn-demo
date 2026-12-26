/* ======================================================================
   VIEW: Live Operations
   The Highlands fill the screen, lit by a low winter sun. One decision at a time sits on the right (who takes the
   callout, or whatever you select). The queue, the map view and each van's day are one tap away. The strip along the
   bottom is the day: drag it and the vans, their jobs and the daylight move together. Every number opens its working.
   ====================================================================== */
var CR = { tab: 'calls', open: false, scrub: null, each: false, flown: false, sim: null, layers: { vans: true, vehicles: true, cairns: false, runs: true, signal: false, steep: false, drive: false } };
(function () { try { var s = JSON.parse(store('cairn-layers') || 'null'); if (s) Object.keys(CR.layers).forEach(function (k) { if (typeof s[k] === 'boolean') CR.layers[k] = s[k]; }); } catch {} })();
var LAYER_INFO = {
  vans: ['Vans', 'Simulated positions from the day\'s plan'], vehicles: ['Client vehicles', 'Coloured by the worst tyre; every one shows as you zoom in'], cairns: ['Vehicle columns (3D)', 'Vehicles stacked by place when zoomed out'], runs: ['The day\'s runs', 'Planned route for each van'],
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
function crNow() { return CR.sim ? CR.sim.now : CR.scrub !== null ? CR.scrub : DEMO_NOW; }
/* the clock face: the real time, or the time being looked at while the day is played or dragged */
function faceNow() { return CR.sim ? CR.sim.now : CR.scrub !== null ? CR.scrub : CLOCK.min; }
/* sunrise and sunset at the workshop, in local minutes: the land goes dark when it really does */
var SUNS = {};
function sunTimes(day) {
  if (SUNS[day]) return SUNS[day];
  var iso = U.iso(day), y = +iso.slice(0, 4), noon = Date.UTC(y, +iso.slice(5, 7) - 1, +iso.slice(8, 10), 12), rad = Math.PI / 180, N = Math.round((noon - Date.UTC(y, 0, 1, 12)) / 864e5) + 1, B = 2 * Math.PI * (N - 81) / 364;
  var dec = 23.44 * rad * Math.sin(2 * Math.PI * (N + 284) / 365), la = D.base.lat * rad, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  var c = (Math.sin(-0.833 * rad) - Math.sin(la) * Math.sin(dec)) / (Math.cos(la) * Math.cos(dec)), half = Math.acos(Math.max(-1, Math.min(1, c))) / rad * 4;
  var off = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', hourCycle: 'h23' }).format(new Date(noon)) * 60 - 720, mid = 720 - 4 * D.base.lon - eot + off;
  return (SUNS[day] = { rise: Math.round(mid - half), set: Math.round(mid + half) });
}
/* 0 in daylight, 1 after dark, easing over the half hour or so of dusk */
function darkAt(t) {
  var s = sunTimes(CLOCK.opsDay), ease = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  return Math.max(1 - ease((t - s.rise + 34) / 44), ease((t - s.set + 14) / 52));
}
/* the real road a van would take to a callout, from where it is when it leaves */
function wayCoords(x) { return (x.path || []).reduce(function (o, g) { return o.concat(legLine(g)); }, []); }
/* day to night on the land pictures: k = 0 in daylight, 1 in full dark */
function landDark(map, k) {
  if (!map || !map.getLayer('land-day')) return;
  var mix = function (a, b) { var h = function (c, i) { return parseInt(c.slice(i, i + 2), 16); }; return '#' + [1, 3, 5].map(function (i) { return ('0' + Math.round(h(a, i) + (h(b, i) - h(a, i)) * k).toString(16)).slice(-2); }).join(''); };
  map.setPaintProperty('land-day', 'raster-brightness-max', 1 - 0.7 * k); map.setPaintProperty('land-day', 'raster-saturation', -0.4 * k); map.setPaintProperty('land-day', 'raster-contrast', 0.1 * k);
  map.setPaintProperty('land-lights', 'raster-opacity', landFade(k)); map.setPaintProperty('sea', 'background-color', mix(SKY.sea[0], SKY.sea[1]));
  var sky = {}; Object.keys(SKY.day).forEach(function (n2) { var a = SKY.day[n2], b = SKY.night[n2]; sky[n2] = typeof a === 'string' ? mix(a, b) : a + (b - a) * k; }); if (map.setSky) map.setSky(sky);
}
function dayName(d) { return DAYS[U.dow(d)] + ' ' + dShort(U.iso(d)); }
/* Callout Dispatch tells its vans apart by colour. On Live Operations every van is white and the one that matters is red. */

VIEWS.map = function (el, q) {
  registerActionWhys();
  var O = OPS.get(), PL = PLAN.get(), YARD = O.yard;
  var red = FACTS.redAssets.length, amber = FACTS.amberAssets.length, green = D.assets.length - red - amber;
  var DUE = dueSoon(), call = O.openCall, small = window.innerWidth < 768, curSel = null, tagged = {};
  /* the van being looked at for the callout: the suggested one until someone picks another */
  var pick = call && !callAssign()[call.id] ? OPS.suggest(call, call.dispatched)[0].v.id : null;
  CR.scrub = null;
  why('m-red', 'Act now', '<p>Vehicles with a tyre that breaks a fixed safety rule at the latest reading. Each one stays off the road until it is fixed.</p><table><tr><td>Vehicles</td><td>' + n(red) + '</td></tr></table>');
  why('m-amber', 'Plan it', '<p>Vehicles with something to plan: near the replacement point, repeat under-inflation, uneven shoulder wear, an open re-torque check, a steer tyre nearing 10 years, or an overdue tyre check.</p><table><tr><td>Vehicles</td><td>' + n(amber) + '</td></tr></table>');
  why('m-green', 'All clear', '<p>Vehicles with nothing flagged at their latest reading.</p><table><tr><td>Vehicles</td><td>' + n(green) + '</td></tr></table>');
  why('m-due', 'Tyre checks due this week', '<p>Vehicles whose next tyre check falls by Sunday, plus any overdue. Intervals follow the tyre plan: cars and vans monthly, HGVs and trailers every 4 to 13 weeks by mileage.</p><table><tr><td>Overdue</td><td>' + DUE.overdue.length + '</td></tr><tr><td>Due by Sunday</td><td>' + DUE.week.length + '</td></tr></table>');
  PL.runs.forEach(function (rn, i) {
    why('run-' + i, 'Miles saved on the ' + rn.zoneName + ' run', '<p>One run from the yard at Invergordon through ' + rn.seq.length + ' postcode districts, to every vehicle on it, and back, against a separate trip to each district for the same vehicles. Fuel uses your assumptions. ' + roadsSay() + '</p><table><tr><td>This run</td><td>' + n(rn.mi) + ' miles</td></tr><tr><td>Separate trips</td><td>' + n(rn.separateMi) + ' miles</td></tr><tr><td>Saved</td><td>' + n(rn.savedMi) + ' miles, ' + n(rn.litres) + ' litres, ' + fmtGBP(rn.fuelGBP) + '</td></tr></table>');
  });
  var seg = function (v, cls) { return '<i class="' + cls + '" style="flex:' + v + '"></i>'; };
  function joinChip(a) {
    var jo = OPS.joinOption(a); if (!jo) return '';
    if (jo.on) return '<span class="mi-join" data-on="true">On ' + esc(jo.v.name) + '\'s run today</span>';
    return '<span class="mi-join">' + (Math.round(jo.add) ? 'Fits ' + esc(jo.v.name) + '\'s run: +' + Math.round(jo.add) + ' min' : esc(jo.v.name) + ' is there today') + '</span>';
  }
  function itemFor(a, meta) {
    var w = worstOf(a.id), c = D.clientById[a.clientId], lv = w ? w.level : 'green';
    return '<button class="map-item" data-asset="' + a.id + '" data-lv="' + lv + '">' + vehStill(a) +
      '<span class="mi-text"><span class="mi-top">' + plate(a) + '<span class="mi-town">' + esc(c.town) + '</span></span>' +
      '<span class="mi-client">' + esc(c.name) + '</span>' + (w ? statusWord(lv, ISSUE[w.key].short) : '<span class="status green">All clear at the last reading</span>') +
      '<span class="mi-meta">' + meta + '<b>' + driveTxtMin(driveOf(a).min) + '</b>' + (function (r) { return r ? '<i>' + r + '</i>' : ''; })(ROAD.via(ROAD.way('BASE', a.id)).slice(-1)[0]) + '</span></span></button>';
  }
  function dueItems() {
    var due = function (a) { return '<span class="mi-due">' + (U.day(a.inspectionDue) < TODAY ? 'Overdue since ' + dShort(a.inspectionDue) : 'Due ' + DAYS[U.dow(U.day(a.inspectionDue))] + ' ' + dShort(a.inspectionDue)) + ', ' + a.interval.label.toLowerCase() + '</span>' + joinChip(a); };
    var cap = 24, list = DUE.overdue.concat(DUE.week), more = Math.max(0, list.length - cap);
    return (DUE.overdue.length ? '<p class="cq-sub">Overdue <b>' + DUE.overdue.length + '</b></p>' + DUE.overdue.slice(0, cap).map(function (a) { return itemFor(a, due(a)); }).join('') : '') +
      (DUE.week.length && DUE.overdue.length < cap ? '<p class="cq-sub">Due by Sunday <b>' + DUE.week.length + '</b></p>' + DUE.week.slice(0, cap - Math.min(cap, DUE.overdue.length)).map(function (a) { return itemFor(a, due(a)); }).join('') : '') +
      (more ? '<p class="ml-foot">' + more + ' more due this week. Search a client or registration with Ctrl K.</p>' : '') +
      (YARD.length ? '<p class="cq-sub">Workshop bays ' + CLOCK.word + ' <b>' + YARD.length + '</b></p><ol class="yd-list">' + YARD.map(function (y) { return '<li><span class="yd-t">' + y.time + '</span><span class="yd-b">Bay ' + y.bay + '</span><span class="yd-v">' + plate(y.a) + '<small>' + esc(D.clientById[y.a.clientId].name) + ', ' + esc(y.job) + '</small></span></li>'; }).join('') + '</ol>' : '') +
      (!list.length && !YARD.length ? '<p class="ml-empty">Nothing due this week.</p>' : '');
  }
  function callItems() {
    var asg = callAssign(), html = '';
    if (call) {
      var a = call.asset, c = D.clientById[call.clientId], v = O.vans.filter(function (x) { return x.id === asg[call.id]; })[0];
      html += '<article class="cq-call" data-sel="call" tabindex="0" aria-label="Open callout ' + call.id + '"><div class="cqc-top"><span class="cqc-k">On the 24/7 line</span><span class="cqc-t">' + hm(call.time) + '</span></div>' +
        '<p class="cqc-p">' + esc(call.problem) + '</p><p class="cqc-w">' + plate(a) + '<span>' + esc(c.name) + ', ' + esc(c.town) + ', ' + driveTxtMin(driveOf(a).min) + ' from the workshop</span></p>' +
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
        '<p class="rc-van">' + (v ? esc(v.name) + ', ' + esc(v.fitter.name) + ', back about ' + hm(v.back) : '<span class="status amber">Waiting for a van</span>') + '</p>' +
        '<ol class="rc-stops">' + towns.map(function (tw, j) { return '<li><span>' + (j + 1) + '</span>' + esc(tw) + '</li>'; }).join('') + '</ol>' +
        '<div class="rc-nums">' + (rn.savedMi < 5
          ? '<div class="rc-near"><span class="rc-l">Close to the workshop: one trip covers these stops, so there is little driving to save.</span></div>'
          : '<div><span class="rc-v">' + whyBtn('run-' + i, n(rn.savedMi)) + '</span><span class="rc-l">' + plural(Math.round(rn.savedMi), 'mile') + ' saved</span></div><div><span class="rc-v">' + fmtGBP(rn.fuelGBP) + '</span><span class="rc-l">fuel saved ' + tag('proj') + '</span></div>') +
        '<div><span class="rc-v">' + driveTxtMin(rn.driveMin) + '</span><span class="rc-l">driving</span></div></div>' +
        (v && v.jobs.some(function (j) { return j.kind === 'callout'; }) ? '<p class="rc-note">With the callout: ' + v.jobs.reduce(function (t, j) { return t + j.assets.length; }, 0) + ' vehicles, ' + n(v.mi) + ' miles and ' + driveTxtMin(v.driveMin) + ' driving. ' + (function (m) { return m ? m + ' planned ' + plural(m, 'vehicle moves', 'vehicles move') + ' to tomorrow.' : 'Nothing moves to tomorrow.'; })(v.deferred.reduce(function (t, d) { return t + d.assets.length; }, 0)) + '</p>' : '') +
        (rn.pulled.length ? '<p class="rc-note">Pulled in ' + rn.pulled.map(function (x) { return esc(x.key) + ' (+' + x.add + ' min)'; }).join(', ') + ': close enough to add.</p>' : '') +
        '<div class="rc-actions"><button class="btn small" data-show-run="' + i + '">Show route</button><button class="btn small primary" data-run-bookar="' + i + '">Create run in your job system</button></div><p class="rc-done" hidden></p></div>';
    }).join('') + '<p class="ml-foot">Runs leave the workshop at 07:00 and return there. Vehicles in the order the van meets them, up to a 9-hour day with ' + ASSUME.workMin + ' minutes at each one and a ' + BREAK_MIN + '-minute break after 11:30.</p>';
  }
  /* what is going on, in one line under the title */
  function sumHTML() {
    var now = crNow(), shown = !CLOCK.live && !CR.sim && CR.scrub === null, out = O.vans.filter(function (v) { return OPS.vanAt(v, now).state !== 'yard'; }).length;
    var id = call && callAssign()[call.id], v = id && O.vans.filter(function (x) { return x.id === id; })[0], cj = v && v.jobs.filter(function (j) { return j.kind === 'callout'; })[0];
    return n(out) + ' ' + plural(out, 'van') + ' out' + (shown ? ' at ' + hm(SHOW_AT) : '') + ', ' +
      (!call ? 'no callouts waiting' : !v ? '1 callout waiting' : cj && now >= cj.end ? 'callout done' : esc(v.name) + ' on the callout') + ', ' + n(red) + ' ' + plural(red, 'vehicle') + ' to act on now';
  }
  /* ----- the day: one thin strip, 07:00 to the last van home. Drag it, or open it to see each van. ----- */
  var TL = { a: HOURS.open * 60, z: 18 * 60 };
  function tlSpan() { TL.z = Math.max(18 * 60, Math.ceil((Math.max.apply(null, O.vans.map(function (v) { return v.back; })) + 12) / 30) * 30); }
  function tp(t) { return (Math.max(0, Math.min(1, (t - TL.a) / (TL.z - TL.a))) * 100).toFixed(2) + '%'; }
  /* the van in red: the one sent, or the one being looked at while the decision is open */
  function wayPick() { var asg = call ? callAssign()[call.id] : null; return asg || (choosing() ? pick : null); }
  function tlJob(j, now) {
    return '<i class="tl-s" data-s="' + (j.kind === 'callout' ? 'call' : j.end <= now ? 'done' : j.start <= now ? 'now' : 'next') + '" data-t="' + j.start.toFixed(1) + '" data-c="' + j.clientId + '" style="left:' + tp(j.start) + '" title="' + esc((j.van ? j.van.name + ', ' : '') + hm(j.start) + ': ' + D.clientById[j.clientId].name) + '"></i>';
  }
  /* where the callout would land in the day, for the van being looked at */
  function tlCall() {
    if (!call) return null;
    var id = wayPick(), x = id && OPS.suggest(call, call.dispatched).filter(function (k) { return k.v.id === id; })[0];
    return x ? { id: id, t: x.arrive, town: D.clientById[call.clientId].town, sent: !!callAssign()[call.id] } : null;
  }
  function tlLane(v, now, c) {
    var first = v.jobs[0] ? v.jobs[0].start : TL.a, mine = c && c.id === v.id && !c.sent;
    return '<div class="tl-lane" data-van="' + v.id + '"><span class="tl-n">' + esc(v.name) + '</span><div class="tl-tr"><span class="tl-in"><b class="tl-rest" style="left:' + tp(first) + ';right:calc(100% - ' + tp(v.back) + ')"></b><b class="tl-done" style="left:' + tp(first) + ';right:calc(100% - ' + tp(Math.max(first, Math.min(now, v.back))) + ')"></b>' +
      v.jobs.map(function (j) { return tlJob(j, now); }).join('') + (mine ? '<i class="tl-s" data-s="call" style="left:' + tp(c.t) + '"></i>' : '') + '<u class="tl-now" style="left:' + tp(now) + '"></u></span></div><span class="tl-b">Back ' + hm(v.back) + '</span></div>';
  }
  function tlTrack(now) {
    var c = tlCall(), sn = sunTimes(CLOCK.opsDay), step = small ? 180 : 60, hrs = '';
    for (var h = TL.a; h <= TL.z - (small ? 60 : 0); h += step) hrs += '<span style="left:' + tp(h) + '"' + (Math.abs(h - sn.set) < 34 ? ' class="near"' : '') + '>' + hm(h) + '</span>';
    return '<span class="tl-in"><b class="tl-night" style="left:' + tp(sn.set - 14) + ';right:0"></b>' + (sn.rise > TL.a ? '<b class="tl-night am" style="left:0;right:calc(100% - ' + tp(sn.rise + 10) + ')"></b>' : '') +
      '<b class="tl-rest" style="left:0;right:0"></b><b class="tl-done" id="tlDone" style="left:0;right:calc(100% - ' + tp(now) + ')"></b>' +
      O.vans.map(function (v) { return v.jobs.filter(function (j) { return j.kind !== 'callout'; }).map(function (j) { return '<i class="tl-k" data-t="' + j.start.toFixed(1) + '" data-on="' + (j.start <= now) + '" style="left:' + tp(j.start) + '"></i>'; }).join(''); }).join('') +
      (c ? '<i class="tl-s" data-s="call" style="left:' + tp(c.t) + '"></i>' : '') + '</span>' +
      '<input type="range" class="tl-range" id="tlRange" min="' + TL.a + '" max="' + TL.z + '" step="1" value="' + Math.round(Math.max(TL.a, Math.min(TL.z, now))) + '" aria-label="Time of day: drag to see the day ahead" aria-valuetext="' + hm(now) + '">' +
      '<span class="tl-in tl-h" aria-hidden="true">' + hrs + (sn.set < TL.z ? '<span class="tl-sun" style="left:' + tp(sn.set) + '">Sunset ' + hm(sn.set) + '</span>' : '') + '</span>';
  }
  function dayLabel() { return CR.sim ? 'Playing the day' : CR.scrub !== null ? 'Looking ' + (CR.scrub >= DEMO_NOW ? 'ahead' : 'back') : dayName(TODAY) + ', ' + (inHours(TODAY, Math.floor(CLOCK.min / 60)) ? 'workshop open' : 'callout line only'); }
  function stripHTML() {
    tlSpan();
    var now = crNow(), shown = !CLOCK.live && !CR.sim, out = O.vans.filter(function (v) { return OPS.vanAt(v, now).state !== 'yard'; }).length, c = tlCall();
    var asg = callAssign(), waitCalls = call && !asg[call.id] ? 1 : 0, sync = syncWaiting();
    if (shown) why('cr-shown', 'Why the vans are shown at ' + hm(SHOW_AT), '<p>The vans are in the yard outside working hours, so this map would be empty. TyrelogIQ shows ' + (CLOCK.opsDay === TODAY ? 'today\'s plan' : 'the plan for ' + dayName(CLOCK.opsDay)) + ' as it stands at ' + hm(SHOW_AT) + '. Between 07:05 and 15:30 on a working day the vans follow the real time.</p>');
    return '<div class="ts-more" id="tsMore"' + (CR.each ? '' : ' hidden') + '><div class="tl-lanes" id="tlLanes">' + O.vans.map(function (v) { return tlLane(v, now, c); }).join('') + '</div>' +
      '<div class="ts-figs"><div class="crs-k"><span class="crs-l">' + (shown ? whyBtn('cr-shown', 'Vans out' + (CLOCK.opsDay === TODAY ? '' : ', ' + dayName(CLOCK.opsDay).slice(0, 3)) + ' ' + hm(SHOW_AT)) : 'Vans out') + '</span><span class="crs-v"><b class="tnum" id="crOut">' + out + '</b> of ' + O.fitters.length + ' technicians<span class="crs-step"><button class="iconbtn sm" data-vans="-1" aria-label="One van fewer"' + (VANS.count <= 1 ? ' disabled' : '') + '>−</button><button class="iconbtn sm" data-vans="1" aria-label="One van more"' + (VANS.count >= O.fitters.length ? ' disabled' : '') + '>+</button></span></span></div>' +
      '<div class="crs-k" data-alert="' + (waitCalls ? 'red' : '') + '"><span class="crs-l">Callouts waiting</span><span class="crs-v"><b class="tnum">' + waitCalls + '</b></span></div>' +
      '<div class="crs-k" data-alert="' + (sync ? 'amber' : '') + '"><span class="crs-l">Waiting to sync</span><span class="crs-v"><b class="tnum" id="crSync">' + sync + '</b><span class="crs-u"> ' + plural(sync, 'inspection') + '</span></span></div>' +
      '<div class="ts-dock" id="crDock">' + dockHTML() + '</div>' +
      '<div class="crs-fleet"><div class="crs-l" id="tmLabel">' + n(D.assets.length) + ' client vehicles</div><div class="statusbar" id="tmBar" aria-hidden="true">' + seg(red, 'r') + seg(amber, 'a') + seg(green, 'g') + '</div>' +
        '<div class="sb-nums" id="tmNums"><span class="r">' + whyBtn('m-red', n(red)) + ' act now</span><span class="a">' + whyBtn('m-amber', n(amber)) + ' plan</span><span class="g">' + whyBtn('m-green', n(green)) + ' clear</span></div></div></div></div>' +
      '<div class="ts-row"><div class="crs-clock"><b class="tnum" id="crClock">' + hm(faceNow()) + '</b><span id="crDay">' + dayLabel() + '</span><button type="button" class="ts-back" id="tlBack"' + (CR.scrub === null ? ' hidden' : '') + '>Back to now</button></div>' +
      '<div class="tl-tr tl-main" id="tlMain">' + tlTrack(now) + '</div>' +
      '<div class="crs-act"><button class="btn small" id="crSim">' + (CR.sim ? 'Stop' : 'Play the day') + '</button><button class="btn small ts-each" id="tsEach" aria-expanded="' + CR.each + '" aria-controls="tsMore">' + (CR.each ? 'Close' : 'Each van') + '</button></div></div>';
  }
  function syncWaiting() { if (CR.sim) return CR.sim.pending; return inspQueue().filter(function (x) { return x.pending; }).length; }
  var calls = call ? 1 : 0, dueN = DUE.overdue.length + DUE.week.length;
  var TABS = [['calls', 'Callouts', calls], ['due', 'Due<span class="lw"> this week</span>', dueN], ['runs', 'Runs', PL.runs.length]];
  el.innerHTML =
    '<div class="map-stage cr" id="mapStage"><div id="map" role="region" aria-label="Map of the vans, client vehicles and runs across the Highlands"></div><div class="map-veil" aria-hidden="true"><i></i></div>' +
    '<div class="map-pingbox" aria-hidden="true"><i class="map-ping" id="mapPing" hidden></i></div><div class="van-tags" id="vanTags" hidden><svg aria-hidden="true"></svg></div>' +
    '<div class="map-loading" id="mapLoading"><span class="ml-spin" aria-hidden="true"></span>Loading the Highland map</div>' +
    '<div class="map-ui">' +
      '<div class="lo-left">' +
        '<header class="lo-head"><h1>Live Operations</h1><p id="loSum">' + sumHTML() + '</p></header>' +
        '<div class="lo-bar"><div class="ml-tabs" role="group" aria-label="Dispatch queue">' + TABS.map(function (t) { return '<button type="button" data-tab="' + t[0] + '" aria-expanded="' + (CR.open && CR.tab === t[0]) + '" aria-controls="mlBox">' + t[1] + ' <b>' + n(t[2]) + '</b></button>'; }).join('') + '</div>' +
          '<div class="cr-lyr"><button type="button" class="lo-chip" id="crLyrBtn" aria-expanded="false" aria-controls="crLyr">Map view</button><div class="cr-lyrpop panel" id="crLyr" hidden>' +
            '<div class="lyr-g"><p class="crl-h" id="lyrV">View</p><div class="seg" role="group" aria-labelledby="lyrV"><button data-view="3d" aria-pressed="true">3D</button><button data-view="2d" aria-pressed="false">2D, from above</button></div></div>' +
            '<div class="lyr-g"><p class="crl-h" id="lyrR">Follow a road</p><div class="seg corr" role="group" aria-labelledby="lyrR"><button data-corr="" aria-pressed="true">All roads</button>' + Object.keys(CORRIDORS).map(function (k) { return '<button data-corr="' + k + '" aria-pressed="false" title="' + esc(CORRIDORS[k].name) + '">' + k + '</button>'; }).join('') + '</div></div>' +
            '<div class="lyr-g"><p class="crl-h">Show on the map</p>' + Object.keys(LAYER_INFO).map(function (k) { return '<label class="crl-row"><input type="checkbox" data-layer="' + k + '"' + (CR.layers[k] ? ' checked' : '') + '><span><b>' + LAYER_INFO[k][0] + '</b><small>' + LAYER_INFO[k][1] + '</small></span></label>'; }).join('') + '</div>' +
            '<div class="lyr-g crs-look"><label class="crl-h" for="tmRange">Look ahead if nothing is done</label><input type="range" id="tmRange" min="0" max="90" step="1" value="0" aria-valuetext="Today"><output id="tmOut" for="tmRange">Today</output></div></div></div></div>' +
        '<aside class="map-left panel" id="mlBox" aria-label="Dispatch queue"' + (CR.open ? '' : ' hidden') + '>' +
          '<div class="ml-top"><span class="sc-lab" id="mlTitle">' + TABS.filter(function (t) { return t[0] === CR.tab; })[0][1].replace(/<[^>]*>/g, '') + '</span><button type="button" class="iconbtn" id="mlFold" aria-label="Close the queue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>' +
          '<div class="ml-list" data-pane="calls"' + (CR.tab === 'calls' ? '' : ' hidden') + ' id="cqCalls">' + callItems() + '</div>' +
          '<div class="ml-list" data-pane="due"' + (CR.tab === 'due' ? '' : ' hidden') + '>' + dueItems() + '</div>' +
          '<div class="ml-list" data-pane="runs"' + (CR.tab === 'runs' ? '' : ' hidden') + '>' + runItems() + '</div>' +
          '<div class="ml-list cr-log" data-pane="log" hidden id="crLog"></div>' +
        '</aside>' +
      '</div>' +
      '<div class="map-right" id="mapRight"></div>' +
      '<div class="lo-foot"><div class="cr-legend" id="crLegend" aria-label="Map key"></div>' +
        '<section class="cr-strip panel" id="crStrip" aria-label="The day">' + stripHTML() + '</section></div>' +
      '<div class="map-mode" id="mapMode" role="status" hidden></div>' +
    '</div></div>';
  /* the queue opens under its button and closes again, so the land stays clear */
  function openQueue(tab) {
    CR.open = !!tab; if (tab && tab !== 'log') CR.tab = tab;
    $('#mlBox').hidden = !tab; stage.classList.toggle('has-queue', !!tab);
    $all('.ml-tabs [data-tab]', el).forEach(function (x) { x.setAttribute('aria-expanded', String(!!tab && x.getAttribute('data-tab') === tab)); });
    if (tab) { $all('[data-pane]', el).forEach(function (p) { p.hidden = p.getAttribute('data-pane') !== tab; }); $('#mlTitle').textContent = tab === 'log' ? 'The day as it happens' : TABS.filter(function (t) { return t[0] === tab; })[0][1].replace(/<[^>]*>/g, ''); }
    if (tab === 'log') CR.open = false;
    tagsSoon();
  }
  var stage = $('#mapStage'); stage.classList.toggle('has-queue', CR.open);
  $('#mlFold').addEventListener('click', function () { var t = CR.tab; openQueue(null); if (curRun >= 0) { clearRun(); if (CR.layers.runs) showRunsAll(); goHome(); } var b = $('.ml-tabs [data-tab="' + t + '"]', el); if (b) b.focus(); });

  var map = null, alive = true, flat = null, mode = store('cairn-map3d') === '2d' ? '2d' : '3d', curRun = -1, lvNow = null, corr = null, lookOff = 0, tmQ = 0, mapReady = false, offs = [], closeLyr = null;
  LEAVE = function () { alive = false; if (closeLyr) document.removeEventListener('click', closeLyr); dropLorry(); stopSim(); window.CAIRN_MAP_RESTYLE = null;
    if (map && mapReady && !small && !flat) { offs.forEach(function (f) { f(); }); offs = []; map.stop(); MAPKEEP.map = map; MAPKEEP.node = $('#map'); MAPKEEP.node.remove(); window.CAIRN_MAP = null; map = null; }
    if (map) { try { map.remove(); } catch {} map = null; } if (flat) { try { flat.destroy(); } catch {} flat = null; } };
  var geo = mapGeo(); geo.cairns = cairnGeo();
  var right = $('#mapRight');
  /* the opening view: north over the Black Isle and Invergordon to Thurso, with the open sea on the right for the decision */
  function homeView() {
    var W = innerWidth, flatView = mode === '2d';
    if (flatView) return { center: small ? [-4.35, 57.75] : [-4.0, 57.85], zoom: small ? 6.6 : 7.7 + Math.log2(Math.min(Math.max(W, 900) / 1600, Math.max(innerHeight, 600) / 1000)), pitch: 0, bearing: 0 };
    return small ? { center: [-4.06, 57.5], zoom: 7.6 + Math.log2(W / 390), pitch: 60, bearing: 12 }
      /* worked out so Dingwall, Thurso and Wick are all in the clear between the menu, the buttons and the panel */
      : Object.assign({ bearing: 13, pitch: W < 1000 ? 66 : 68, zoom: 9.55 + Math.log2(Math.max(W, 900) / 1600) - (W < 1000 ? 0 : W < 1150 ? 0.45 : W < 1200 ? 0.24 : 0) }, { center: W < 1000 ? [-3.93, 57.79] : W < 1150 ? [-3.72, 57.84] : W < 1200 ? [-3.88, 57.65] : W < 1400 ? [-3.92, 57.66] : [-3.93, 57.7] });
  }
  var home = homeView();
  var EASE = function (t) { return 1 - Math.pow(1 - t, 3); };
  function camTo(o, ms) { if (!map) return; map.easeTo(Object.assign({ pitch: home.pitch, bearing: home.bearing, duration: REDUCED ? 0 : ms || 1700, easing: EASE, essential: true }, o)); }
  function goHome(ms) { if (flat) { flat.flyTo(home.center[0], home.center[1], small ? 6.3 : 6.9); return; } camTo(home, ms); }
  function note(txt) { var m = $('#mapMode'); if (!m) return; m.textContent = txt; m.hidden = !txt; clearTimeout(note.t); if (txt) note.t = setTimeout(function () { m.hidden = true; }, 6000); }
  function setModeButtons() { $all('[data-view]', el).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-view') === mode ? 'true' : 'false'); }); }
  function padding() {
    var card = right.classList.contains('has-card'), q = CR.open, f = $('#crStrip'), fh = f ? f.offsetHeight : 80;
    return small ? { top: 130, bottom: card ? Math.min(innerHeight - 330, right.offsetHeight + 90) : fh + 90, left: 44, right: 44 }
      : { top: 190, bottom: fh + 60, left: (q ? 378 : 38) + railW(), right: card ? 500 : 70 };
  }

  /* ----- live layers: vans, signal, drive times ----- */
  function vansGeo() {
    var now = crNow();
    /* vans at the same spot (the yard, one site) fan out side by side instead of sitting on top of each other */
    var pos = O.vans.map(function (v) { return OPS.vanAt(v, now); }), seen = {};
    var hot = wayPick();
    return { type: 'FeatureCollection', features: O.vans.map(function (v, i) {
      var p = pos[i], key = p.lon.toFixed(3) + ',' + p.lat.toFixed(3), same = pos.filter(function (q) { return q.lon.toFixed(3) + ',' + q.lat.toFixed(3) === key; }).length, k = seen[key] = (seen[key] || 0) + 1, on = v.id === hot;
      return { type: 'Feature', properties: { id: v.id, img: tagged[v.id] ? (on ? 'van-dot-on' : 'van-dot') : 'van-' + v.id + (on ? '-on' : ''), anc: tagged[v.id] ? 'center' : 'bottom', state: p.state, off: tagged[v.id] ? [0, 0] : [(k - 1 - (same - 1) / 2) * 60, -8] }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } };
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
    var draw = function (name, w, h, f) { var c = document.createElement('canvas'), dpr = 2; c.width = w * dpr; c.height = h * dpr; var x = c.getContext('2d'); x.scale(dpr, dpr); f(x); addImg(map, name, { width: w * dpr, height: h * dpr, data: x.getImageData(0, 0, w * dpr, h * dpr).data, pixelRatio: dpr }); };
    [['', '#F4F5F7', '#0B0C0F'], ['-on', '#2B59FF', '#FFFFFF']].forEach(function (k) {
      draw('van-dot' + k[0], 30, 30, function (x) { x.fillStyle = k[0] ? 'rgba(43,89,255,.30)' : 'rgba(255,255,255,.24)'; x.beginPath(); x.arc(15, 15, 14, 0, 7); x.fill(); x.fillStyle = k[1]; x.strokeStyle = k[0] ? '#fff' : '#0B0E16'; x.lineWidth = 2; x.beginPath(); x.arc(15, 15, 6.2, 0, 7); x.fill(); x.stroke(); });
      O.vans.forEach(function (v) { draw('van-' + v.id + k[0], 58, 26, function (x) { x.fillStyle = k[1]; x.fillRect(1, 1, 56, 24); x.fillStyle = k[2]; x.font = '600 13px "IBM Plex Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(v.name, 29, 13.5); }); });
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
      paint: { 'text-color': ['match', ['get', 'band'], 0, light ? '#1C7545' : '#45D18C', 1, light ? '#40444C' : '#8A909E', 2, light ? '#955900' : '#F5B03E', light ? '#C2312A' : '#FF6B5E'], 'text-halo-color': light ? '#FFFFFF' : '#0F1012', 'text-halo-width': 2 } });
    vanImages();
    if (!map.getLayer('vans')) map.addLayer({ id: 'vans', type: 'symbol', source: 'vans', layout: { 'icon-image': ['get', 'img'], 'icon-anchor': ['get', 'anc'], 'icon-offset': ['get', 'off'], 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'symbol-sort-key': 1 } });
    onceOver(map); applyLayers();
  }
  function applyLayers() {
    store('cairn-layers', JSON.stringify(CR.layers));
    var vis = function (on) { return on ? 'visible' : 'none'; };
    if (map) {
      /* from far away only what needs doing shows, and while a van is being chosen nothing competes with the choice */
      var cz = CR.layers.cairns, busy = choosing(), lvl = function (rr, a, g) { return ['match', ['get', 'level'], 'red', rr, 'amber', a, g]; };
      var op = busy ? 0 : cz ? ['interpolate', ['linear'], ['zoom'], 7.8, 0, 8.6, 1] : ['interpolate', ['linear'], ['zoom'], 9.8, lvl(1, 0.8, lookOff ? 0.35 : 0), 10.6, 1];
      if (map.getLayer('asset')) { map.setPaintProperty('asset', 'circle-opacity', op); map.setPaintProperty('asset', 'circle-stroke-opacity', op); }
      if (map.getLayer('asset-halo')) map.setPaintProperty('asset-halo', 'circle-opacity', busy ? 0 : ['interpolate', ['linear'], ['zoom'], 9.4, 0, 10.4, 0.18]);
      [['vans', 'vans'], ['signal', 'signal'], ['drive', 'drive'], ['steep', 'steep'], ['steep', 'steep-label'], ['vehicles', 'asset'], ['vehicles', 'asset-halo'], ['cairns', 'cairns'], ['cairns', 'cairn-foot'], ['runs', 'run-glow'], ['runs', 'run-line'], ['runs', 'run-stop'], ['runs', 'run-stop-no']].forEach(function (p) { if (map.getLayer(p[1])) map.setLayoutProperty(p[1], 'visibility', vis(CR.layers[p[0]] && !(busy && p[0] === 'runs'))); });
    }
    if (CR.layers.signal && !SIGNAL.data) SIGNAL.load().then(function () { if (map && map.getSource('signal')) map.getSource('signal').setData(signalGeo()); if (flat) flat.redraw(); legend(); }).catch(function () { note('The signal layer needs one visit with signal to download.'); });
    if (CR.layers.runs && curRun < 0 && PL.runs.length) showRunsAll();
    if (!CR.layers.runs) clearRun();
    if (flat) flat.redraw();
    legend();
  }
  /* the key is one quiet line, and only covers what is showing */
  function legend() {
    var L = CR.layers, parts = [];
    if (L.vans) parts.push('<span class="lg-i"><i class="lg-van"></i>' + (CR.scrub !== null ? 'Vans planned for ' + hm(CR.scrub) : CLOCK.live || CR.sim ? 'Van positions are simulated' : 'Vans as at ' + (CLOCK.opsDay === TODAY ? '' : dayName(CLOCK.opsDay).slice(0, 3) + ' ') + hm(SHOW_AT) + ' (simulated)') + '</span>');
    if (L.vehicles && !choosing()) parts.push('<span class="lg-i"><i class="lg-dot r"></i>Act now</span><span class="lg-i"><i class="lg-dot a"></i>Plan</span><span class="lg-i"><i class="lg-dot g"></i>Clear</span>');
    if (L.signal) parts.push('<span class="lg-i"><i class="lg-sq s0"></i>No usable 4G</span><span class="lg-i"><i class="lg-sq s1"></i>One network only</span><span class="lg-i"><i class="lg-sq s2"></i>Good</span><span class="lg-src">Ofcom measured, 2024; blank roads were not measured</span>');
    if (L.drive) parts.push('<span class="lg-i"><b class="lg-t t0">30</b>under 30 min</span><span class="lg-i"><b class="lg-t t2">1 h+</b>over an hour</span><span class="lg-i"><b class="lg-t t3">2 h+</b>over two hours from Invergordon</span>');
    var lg = $('#crLegend'), h = parts.join(''); if (lg && lg._h !== h) { lg._h = h; lg.innerHTML = h; lg.hidden = false; tagsSoon(); }
  }

  /* three figures for the rest of the day, in the opened strip: next job, miles left, last van back */
  function dockHTML() {
    var now = crNow(), next = null, miles = 0, back = 0;
    O.vans.forEach(function (v) {
      v.jobs.forEach(function (j) { if (j.kind !== 'yard' && j.start > now && (!next || j.start < next.start)) next = j; });
      v.tl.segs.forEach(function (g) { if (g.type !== 'drive' || g.t1 <= now) return; miles += legMiles(g, g.f0 + (g.f1 - g.f0) * Math.max(0, now - g.t0) / Math.max(0.01, g.t1 - g.t0)); });
      back = Math.max(back, v.back);
    });
    return '<div class="dk"><span class="dk-l">Next job' + (next && next.van ? ', ' + esc(next.van.name) : '') + '</span><b class="dk-v">' + (next ? hm(next.start) : 'None left') + '</b><span class="dk-s" title="' + (next ? esc(D.clientById[next.clientId].name) : '') + '">' + (next ? esc(D.clientById[next.clientId].name) : 'Every job is done') + '</span></div>' +
      '<div class="dk"><span class="dk-l">Miles left ' + CLOCK.word + '</span><b class="dk-v">' + n(miles) + '</b><span class="dk-s">across ' + O.vans.length + ' ' + plural(O.vans.length, 'van') + ', on real roads</span></div>' +
      '<div class="dk"><span class="dk-l">Last van back</span><b class="dk-v">' + hm(back) + '</b><span class="dk-s">' + (back > HOURS.close * 60 ? (back - HOURS.close * 60 <= OVERTIME_MAX ? 'within the 30-minute allowance' : 'after closing') : 'before the workshop closes') + '</span></div>';
  }
  /* the ring round the chosen place is an ordinary element moved by CSS, so the map itself can rest while it pings */
  var selAt = null;
  function selPoint(lon, lat) {
    selAt = lon === null ? null : [lon, lat]; tagsFrame();
    if (map && map.getSource('sel')) map.getSource('sel').setData({ type: 'FeatureCollection', features: lon === null ? [] : [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [lon, lat] } }] });
    if (flat) flatDraw();
  }
  function flyTo(lon, lat, z) {
    if (flat) { flat.flyTo(lon, lat, z); return; }
    if (map) map.flyTo({ center: [lon, lat], zoom: z, pitch: mode === '2d' ? 0 : 58, bearing: mode === '2d' ? 0 : 13, duration: REDUCED ? 0 : 1800, essential: true, offset: clearMid() });
  }
  /* how far the middle of the clear part of the map is from the middle of the screen */
  function clearMid() { var p = padding(); return [(p.left - p.right) / 2, (p.top - p.bottom) / 2]; }
  function select(id, fly) {
    var a = D.assetById[id]; if (!a) return;
    curSel = { kind: 'asset', id: id };
    right.innerHTML = vehicleCard(a); right.classList.add('has-card');
    $all('.map-item', el).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-asset') === id ? 'true' : 'false'); });
    selPoint(a.lon, a.lat);
    if (fly !== false) flyTo(a.lon, a.lat, 13.2);
  }
  function vanCardHTML(v) {
    var now = crNow(), p = OPS.vanAt(v, now), jobsDone = v.jobs.filter(function (j) { return j.end <= now; }).length;
    var nextJ = v.jobs.filter(function (j) { return j.start > now; })[0], curJ = p.job || null;
    var s = SIGNAL.data ? SIGNAL.verdict(SIGNAL.near(p.lon, p.lat, 0.8)) : null;
    var simV = CR.sim && CR.sim.vans[v.id], pend = simV ? simV.pending : inspQueue().filter(function (x) { return x.pending && x.fitter === v.fitter.id; }).length;
    var off = simV ? simV.off : (s && s.level === 'none');
    var mi = v.mi || 0;
    why('vc-van-mi', 'Miles today for ' + v.name, '<p>Every drive on the day\'s plan from the yard and back, including any callout or added vehicle, to every vehicle and between them. ' + roadsSay() + '</p><table><tr><td>Run</td><td>' + (v.run ? esc(v.run.zoneName) : 'None') + '</td></tr><tr><td>Miles</td><td>' + n(mi) + '</td></tr><tr><td>Driving</td><td>' + driveTxtMin(v.driveMin || 0) + '</td></tr><tr><td>Stops</td><td>' + v.jobs.length + '</td></tr></table>');
    return '<div class="vcard panel vancard"><div class="vc-head"><div class="vc-id"><span class="van-chip is-ops">' + esc(v.name) + '</span><span class="vc-type">' + esc(v.fitter.name) + ', ' + esc(v.fitter.role.toLowerCase()) + '</span></div>' +
      '<button class="iconbtn" data-vc-close aria-label="Close van"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>' +
      '<p class="vk-now">' + esc(p.label) + '</p>' +
      (curJ && p.state === 'working' ? '<p class="vk-job">' + esc(D.clientById[curJ.clientId].name) + ', ' + curJ.assets.length + ' ' + plural(curJ.assets.length, 'vehicle') + ', until ' + hm(curJ.end) + '</p>' : '') +
      '<div class="vk-sync" data-off="' + !!off + '"><b>' + (off ? 'No signal here' : 'In signal') + '</b><span>' + (off ? (pend ? pend + ' ' + plural(pend, 'inspection') + ' stored on the tablet. They sync on their own when the van is back in signal.' : 'Readings save on the tablet until the van is back in signal.') : (pend ? pend + ' waiting to sync' : 'Tablet synced')) + (s ? '. Ofcom measured: ' + esc(s.text.split(':')[0].toLowerCase()) : '') + '</span></div>' +
      '<dl class="vc-facts"><div><dt>Next</dt><dd>' + (nextJ ? (nextJ.kind === 'callout' ? 'Callout: ' : '') + esc(D.clientById[nextJ.clientId].name) + '<small>ETA ' + hm(nextJ.start) + '</small>' : 'Back to the yard') + '</dd></div><div><dt>Jobs today</dt><dd>' + jobsDone + ' of ' + v.jobs.length + ' done</dd></div>' +
        '<div><dt>Miles today</dt><dd>' + whyBtn('vc-van-mi', n(mi)) + '</dd></div><div><dt>Back in the yard</dt><dd>' + (v.jobs.length ? hm(v.back) + (v.backBefore && Math.round(v.backBefore) !== Math.round(v.back) ? '<small>was ' + hm(v.backBefore) + ' before the callout</small>' : '') : '–') + '</dd></div></dl>' +
      (v.deferred && v.deferred.length ? '<p class="vk-moved">Moved to tomorrow after the callout: ' + v.deferred.map(function (s) { return esc(D.clientById[s.clientId].name) + ' (' + s.assets.length + ')'; }).join(', ') + '</p>' : '') +
      '<ol class="vk-day">' + v.jobs.map(function (j) { var st = j.end <= now ? 'done' : j.start <= now ? 'now' : 'next'; return '<li data-s="' + st + '"' + (j.kind === 'callout' ? ' data-k="callout"' : '') + '><span class="tnum">' + hm(j.start) + '</span><span>' + (j.kind === 'callout' ? 'Callout: ' : '') + esc(D.clientById[j.clientId].name) + (j.added ? ' <em>added</em>' : '') + '</span><small>' + j.assets.length + '</small></li>'; }).join('') + '</ol>' +
      '<div class="vc-actions"><a class="btn primary" href="#/inspect" data-open-tablet="' + v.fitter.id + '">Open ' + esc(v.fitter.name.split(' ')[0]) + '\'s tablet</a>' + (v.run ? '<button class="btn" data-show-run="' + PL.runs.indexOf(v.run) + '">Show route</button>' : '') + '</div></div>';
  }
  function selectVan(id, fly) {
    var v = O.vans.filter(function (x) { return x.id === id; })[0]; if (!v) return;
    curSel = { kind: 'van', id: id };
    right.innerHTML = vanCardHTML(v); right.classList.add('has-card');
    var p = OPS.vanAt(v, crNow()); selPoint(p.lon, p.lat);
    if (fly !== false) flyTo(p.lon, p.lat, 11);
  }
  /* ----- who takes the callout: the answer first, then every van that could go ----- */
  function choosing() { return !!(call && curSel && curSel.kind === 'call' && !callAssign()[call.id]); }
  /* the suggested van first, then the others by when they could be there */
  /* worked out once for each plan, not once a frame */
  var optsKept = null, optsFor = '';
  function callOpts() { var k = VANS.count + '|' + call.dispatched + '|' + (callAssign()[call.id] || ''); if (!optsKept || optsFor !== k) { optsFor = k; optsKept = rankOpts(); } return optsKept; }
  function rankOpts() { return OPS.suggest(call, call.dispatched).slice().sort(function (a, b) { return a.best ? -1 : b.best ? 1 : a.arrive - b.arrive; }); }
  /* the road from where a van turns off to the callout */
  function callDone() { var id = call && callAssign()[call.id], v = id && O.vans.filter(function (x) { return x.id === id; })[0], cj = v && v.jobs.filter(function (j) { return j.kind === 'callout'; })[0]; return !!(cj && crNow() >= cj.end); }
  function wayGeo() {
    if (!call || callDone()) return { type: 'FeatureCollection', features: [] };
    var hot = wayPick(), all = choosing(), f = [];
    callOpts().forEach(function (x) { var on = x.v.id === hot, c; if (!on && !all) return; if (on && !all && !callAssign()[call.id]) return; c = wayCoords(x); if (c.length < 2) return; f.push({ type: 'Feature', properties: { k: on ? 'go' : 'o' }, geometry: { type: 'LineString', coordinates: c } }); var at = OPS.vanAt(x.v, Math.min(crNow(), x.leave)); [[[at.lon, at.lat], c[0]], [c[c.length - 1], [call.asset.lon, call.asset.lat]]].forEach(function (g) { f.push({ type: 'Feature', properties: { k: on ? 'gl' : 'ol' }, geometry: { type: 'LineString', coordinates: g } }); }); });
    return { type: 'FeatureCollection', features: f };
  }
  function drawWay() {
    if (flat) flatDraw();
    if (!map || !map.getSource('way')) return;
    map.getSource('way').setData(wayGeo());
    /* the callout carries its own town name, so the map's label for that town steps back */
    var tn = call && !callDone() ? D.clientById[call.clientId].town : ''; if (drawWay.town !== tn || drawWay.map !== map) { drawWay.town = tn; drawWay.map = map; map.setFilter('towns', ['all', ['!=', ['get', 'name'], tn], ['<=', ['get', 'rank'], ['step', ['zoom'], 1, 9, 2]]]); }
    var cp = !call || callDone() ? null : [call.asset.lon, call.asset.lat], one = function (g) { return { type: 'FeatureCollection', features: cp ? [{ type: 'Feature', properties: {}, geometry: g }] : [] }; };
    map.getSource('callpt').setData(one({ type: 'Point', coordinates: cp }));
    if (map.getSource('callglow')) map.getSource('callglow').setData(one({ type: 'LineString', coordinates: cp ? [cp, [cp[0] + 1e-5, cp[1]]] : [] }));
  }
  function minsTxt(m) { return driveTxtMin(Math.max(1, Math.round(m))).replace(/ /g, '\u00a0'); }
  function ansHTML(S) {
    var asg = callAssign()[call.id], x = S.filter(function (k) { return k.v.id === (pick || asg); })[0] || S[0], best = S[0], o = S.slice().sort(function (a, b) { return a.arrive - b.arrive; }), nm = '<b>' + esc(x.v.name) + '</b>', at = hm(x.arrive);
    if (asg && x.v.id === asg) return nm + ' is on its way and gets there about <b>' + at + '</b>. Back in the yard ' + hm(x.back) + '.';
    var other = o.filter(function (k) { return k !== x; })[0], d = other ? other.arrive - x.arrive : 0;
    return nm + ' can be there at <b>' + at + '</b>' + (!other ? '. It is the only van out.' : d >= 1 ? ', <b>' + minsTxt(d) + ' sooner</b> than the next van.' : d <= -1 ? ', ' + minsTxt(-d) + ' later than ' + esc(other.v.name) + (x === best && x.moved < other.moved ? ', but it moves fewer planned vehicles to tomorrow.' : '.') : ', the same time as ' + esc(other.v.name) + '.');
  }
  function optsHTML(S) {
    var asg = callAssign()[call.id];
    return S.map(function (x) {
      var on = x.v.id === (pick || asg);
      return '<button type="button" class="cc-van" data-pick="' + x.v.id + '" aria-pressed="' + on + '"><b class="ccv-t">' + hm(x.arrive) + '</b><span class="ccv-m"><span class="ccv-n"><b>' + esc(x.v.name) + '</b>' + (asg === x.v.id ? '<em>Sent</em>' : x.best ? '<em>Suggested</em>' : '') + '<i>Back ' + hm(x.back) + '</i></span><span class="ccv-s">' + (x.moved ? x.moved + ' ' + plural(x.moved, 'vehicle moves', 'vehicles move') + ' to tomorrow' : x.alsoDue ? 'Its own inspection is done at the same visit' : 'Nothing moves to tomorrow') + '</span></span></button>';
    }).join('');
  }
  function saveTxt(x) { return x.savedMi >= 1 ? 'Saves about ' + n(x.savedMi) + ' miles against a trip from Invergordon.' : 'Saves no miles against a trip from Invergordon.'; }
  /* the size the job needs, ticked by whoever loads or phones the van: the nearest van is no use without it */
  var onVan = null;
  function ctaHTML(S) {
    var asg = callAssign()[call.id], x = S.filter(function (k) { return k.v.id === (pick || asg); })[0] || S[0];
    if (asg && x.v.id === asg) return '<button type="button" class="btn primary cc-cta" data-bookar="BK-C0942">Create job</button>';
    var ty = weakTyre(call.asset) || D.tyreById[call.asset.tyreIds[0]], tz = ty && ty.size;
    return (tz ? '<label class="cc-on"><input type="checkbox" id="ccOn"' + (onVan === x.v.id ? ' checked' : '') + ' data-onvan="' + x.v.id + '"><span>' + esc(tz) + ' is on ' + esc(x.v.name) + '</span></label>' : '') + '<button type="button" class="btn primary cc-cta" data-send="' + x.v.id + '">Send ' + esc(x.v.name) + (asg ? ' instead' : '') + '</button>';
  }
  function ccWhys(S) {
    var best = S[0];
    why('cc-why-best', 'Why ' + best.v.name, '<p>Worked out at ' + hm(call.dispatched) + '. Every van is timed to the callout from where it is on the day\'s plan, to where the vehicle stands. A van at a job finishes the vehicle it is on; a van on the road leaves it at the junction that gets it there soonest, or turns round. ' + roadsSay() + ' The suggestion is the earliest arrival; within 10 minutes, the van that moves fewer vehicles to tomorrow wins. Planned vehicles move to tomorrow, only as many as it takes, to keep the day to ' + hm(HOURS.close * 60 + OVERTIME_MAX) + ', ' + OVERTIME_MAX + ' minutes after the workshop closes; a late or far callout can still run past it.</p>' + S.map(function (x) {
      return '<table><tr><td><b>' + esc(x.v.name) + ', ' + esc(x.v.fitter.name) + '</b></td><td></td></tr><tr><td>Where it is</td><td>' + esc(x.why.charAt(0).toUpperCase() + x.why.slice(1)) + '</td></tr><tr><td>Leaves, then drives</td><td>' + hm(x.leave) + ', ' + driveTxtMin(x.drive) + '</td></tr><tr><td>Arrives about</td><td>' + hm(x.arrive) + '</td></tr><tr><td>Back in the yard</td><td>' + hm(x.back) + ' instead of ' + hm(x.backBefore) + ', with ' + CALLOUT_MIN + ' min at the callout (assumption)</td></tr>' +
        (x.deferred.length ? '<tr><td>Moved to tomorrow</td><td>' + x.deferred.map(function (s) { return esc(D.clientById[s.clientId].name) + ' (' + s.assets.length + ')'; }).join(', ') + '</td></tr>' : '') + '<tr><td>Against a separate trip from Invergordon</td><td>' + n(x.sepMi) + ' miles there and back; this saves about ' + n(x.savedMi) + '</td></tr></table>';
    }).join(''));
  }
  /* the tyre most likely to be the trouble: the weakest one on the vehicle at its last reading */
  function weakTyre(a) { var w = worstOf(a.id), wt = worstTyre(a); return (w && w.tyre) || (wt && wt.t) || null; }
  function callCardHTML() {
    var a = call.asset, c = D.clientById[call.clientId], S = callOpts(), t = weakTyre(a), f = t && FC.tyre(t.id), x = S.filter(function (k) { return k.v.id === (pick || callAssign()[call.id]); })[0] || S[0];
    ccWhys(S);
    return '<div class="vcard panel callcard"><div class="cc-top"><div><h2 class="cc-q">' + (callAssign()[call.id] ? 'Callout in ' + esc(c.town) : 'Who goes to ' + esc(c.town) + '?') + '</h2><p class="cc-sub">' + esc(call.problem) + '. ' + esc(call.where) + ', since ' + hm(call.time) + '.' + (CLOCK.live || CR.sim ? '' : ' Example from ' + (CLOCK.opsDay === TODAY ? 'this morning' : dayName(CLOCK.opsDay)) + ', worked out as at ' + hm(DEMO_NOW) + ': the vans are in the yard now.') + '</p></div>' +
      '<button class="iconbtn" data-vc-close aria-label="Close callout"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>' +
      '<p class="cc-ans" id="ccAns" role="status">' + ansHTML(S) + '</p>' +
      '<div class="cc-lorry" data-face="' + (t && !/NS/.test(t.pos) ? 'r' : 'l') + '" data-lv="' + (t ? tyreState(t).lv : 'none') + '"><div class="cc-stage" id="ccStage"><div class="pj-flat">' + vehStill(a) + '</div></div>' +
        (t ? '<svg class="cc-lead" aria-hidden="true"><path id="ccLead"/></svg><i class="cc-ring" id="ccRing" aria-hidden="true"></i><p class="cc-tyre" id="ccTyre"><b>' + (f && !f.none ? f.mmNow.toFixed(1) + ' mm' : esc(t.size)) + '</b><span>Weakest tyre: ' + esc(t.posLabel.toLowerCase()) + '</span></p>' : '') +
        '<div class="cc-id">' + plate(a) + '<span>' + esc(c.name) + '</span></div></div>' +
      '<div class="cc-vans" id="ccVans" role="group" aria-label="Choose a van">' + optsHTML(S) + '</div>' +
      '<div class="cc-foot"><p class="cc-note"><span id="ccSave">' + saveTxt(x) + '</span> ' + whyBtn('cc-why-best', 'How this was worked out') + '</p><div id="ccCta">' + ctaHTML(S) + '</div><p class="cc-why vc-note" id="ccWhy" role="status" hidden></p><a class="cc-more" href="#/triage?v=' + a.id + '">Open in Callout Dispatch</a></div></div>';
  }
  /* only the words and figures change when another van is picked, so the lorry never blinks */
  function patchCall() {
    if (!curSel || curSel.kind !== 'call' || !$('#ccAns')) return;
    var S = callOpts(), x = S.filter(function (k) { return k.v.id === (pick || callAssign()[call.id]); })[0] || S[0], fo = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-pick');
    ccWhys(S); $('#ccAns').innerHTML = ansHTML(S); $('#ccVans').innerHTML = optsHTML(S); $('#ccCta').innerHTML = ctaHTML(S); $('#ccSave').textContent = saveTxt(x);
    $('.cc-q', right).textContent = (callAssign()[call.id] ? 'Callout in ' : 'Who goes to ') + D.clientById[call.clientId].town + (callAssign()[call.id] ? '' : '?');
    if (fo) { var b = $('[data-pick="' + fo + '"]', right); if (b) b.focus({ preventScroll: true }); }
  }
  /* the lorry in 3D, turned so the weak tyre faces you. The drawing stays if the device cannot do it. */
  var lorry = null, lorryFor = null;
  function dropLorry() { if (lorry) { lorry.destroy(); lorry = null; } lorryFor = null; }
  function showLorry() {
    var a = call.asset, t = weakTyre(a), host = $('#ccStage'); if (!t || !host || !a.tyreIds.length) return;
    lorryFor = host;
    /* the map comes first: the lorry is built once the land has arrived and the camera is still (or after a few seconds if there is no map) */
    var t0 = performance.now(), calm = function () { return new Promise(function (k) { (function look() { if (!alive || lorryFor !== host) return; if (flat || performance.now() - t0 > 8000 || (map && mapReady && !map.isMoving())) k(); else setTimeout(look, 200); })(); }); };
    calm().then(function () { return v3Ready(); }).then(function (m) { return new Promise(function (k) { still(function () { k(m); }); }); }).then(function (m) {
      if (!alive || lorryFor !== host || !host.isConnected || !m.webglOK()) return;
      var lv = tyreState(t).lv, off = !/NS/.test(t.pos), lab = $('#ccTyre'), ring = $('#ccRing'), lead = $('#ccLead');
      /* one ring round the weakest wheel, tied to its figure. An inner twin is hidden behind the outer one, so the ring is drawn over the pair. */
      function mark(pos) {
        var q = pos && pos[t.id]; if (!q || !ring) return; var R = Math.max(13, (q.y - q.topY) * 1.22), lx = off ? lab.offsetLeft + 8 : lab.offsetLeft + lab.offsetWidth - 8, ly = lab.offsetTop + lab.offsetHeight + 4, dx = lx - q.x, dy = ly - q.y, L = Math.hypot(dx, dy) || 1;
        ring.style.cssText = 'width:' + (R * 2).toFixed(1) + 'px;height:' + (R * 2).toFixed(1) + 'px;transform:translate(' + (q.x - R).toFixed(1) + 'px,' + (q.y - R).toFixed(1) + 'px)'; ring.parentNode.classList.add('is-on');
        lead.setAttribute('d', 'M' + lx + ' ' + ly + 'L' + (q.x + dx / L * R).toFixed(1) + ' ' + (q.y + dy / L * R).toFixed(1));
      }
      lorry = v3Mount(m, host, { near: small ? 0.8 : 0.86, baseX: function () { return small ? 0 : 0.07; }, onSelect: function () {}, onFrame: mark });
      lorry.load({ type: a.type, colors: V3COL, paint: livery(a.clientId)[1], selected: t.id, view: off ? 'offside' : 'nearside', tyres: a.tyreIds.map(function (id) { var x = D.tyreById[id]; return { id: id, axle: x.axle, side: /NS/.test(x.pos) ? 1 : -1, slot: tyreSlot(x), size: x.size, level: id === t.id ? lv : 'none' }; }) }, true);
    }).catch(function () {});
  }
  function selectCall(fly) {
    if (!call) return;
    var was = curSel && curSel.kind === 'call' && $('#ccAns');
    curSel = { kind: 'call' };
    if (was) patchCall(); else { dropLorry(); right.innerHTML = callCardHTML(); right.classList.add('has-card'); showLorry(); }
    stage.classList.add('has-call'); selPoint(null); applyLayers(); drawWay(); vansNow(); strip(); tagsSoon();
    if (fly !== false) frameWay(wayPick());
  }
  /* the camera goes to the choice: close in for a van round the corner, back out for one coming the length of the A9 */
  function frameWay(id) {
    var x = callOpts().filter(function (k) { return k.v.id === id; })[0]; if (!x) { goHome(); return; }
    var c = wayCoords(x); if (c.length < 2) { flyTo(call.asset.lon, call.asset.lat, 10.5); return; }
    if (flat) { flat.fitBounds(c, 80); return; }
    if (!map || !window.maplibregl) return;
    var a = Infinity, z = -Infinity; c.forEach(function (q) { a = Math.min(a, q[1]); z = Math.max(z, q[1]); });
    var far = z - a > 0.5; if (far && !small) { goHome(2100); return; }
    if (mode === '2d') frameLine(c, 0, 0, 11.1, 1700); else frameLine(c, far ? 30 : small ? 50 : 62, far ? 8 : 24, small ? 10 : 11.1, 2100);
  }
  /* fit a road into the clear part of the map: the panel, the strip and the tilt are all allowed for */
  function frameLine(c, pitch, bearing, maxZoom, ms) {
    var M = window.maplibregl.MercatorCoordinate, t = -bearing * Math.PI / 180, x0 = 9, x1 = -9, y0 = 9, y1 = -9, pd = padding(), box = map.getContainer(), W = Math.max(120, box.clientWidth - pd.left - pd.right), H = Math.max(110, box.clientHeight - pd.top - pd.bottom);
    c.forEach(function (q) { var m = M.fromLngLat(q), x = m.x * Math.cos(t) - m.y * Math.sin(t), y = m.x * Math.sin(t) + m.y * Math.cos(t); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, mid = new M(cx * Math.cos(t) + cy * Math.sin(t), -cx * Math.sin(t) + cy * Math.cos(t)).toLngLat(), zoom = Math.log2(Math.min(W / Math.max(1e-6, x1 - x0), H / Math.max(1e-6, (y1 - y0) * Math.cos(pitch * Math.PI / 180))) / 512) - 0.12;
    camTo({ center: mid, zoom: Math.min(maxZoom, zoom), pitch: pitch, bearing: bearing, offset: clearMid() }, ms);
  }
  function setPick(id) {
    if (!call) return; pick = id; patchCall(); drawWay(); vansNow(); strip(); tagsSoon(); frameWay(id);
  }
  function vansNow() { if (map && map.getSource('vans')) map.getSource('vans').setData(vansGeo()); if (flat) flatDraw(); }
  function deselect() {
    dropLorry(); curSel = null; right.innerHTML = ''; right.classList.remove('has-card'); stage.classList.remove('has-call'); applyLayers(); drawWay(); vansNow(); strip(); tagsSoon();
    $all('.map-item', el).forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
    selPoint(null);
  }
  function refreshSel() { if (!curSel) return; if (curSel.kind === 'van') selectVan(curSel.id, false); else if (curSel.kind === 'call') patchCall(); }
  right.addEventListener('click', function (e) {
    if (e.target.closest('[data-vc-close]')) { deselect(); goHome(); var bk = $('.ml-tabs [data-tab="calls"]', el); if (bk) bk.focus({ preventScroll: true }); return; }
    var b = e.target.closest('[data-bookar]');
    if (b) { var nt = $('.vc-note', right); nt.hidden = false; nt.textContent = 'Job ' + b.getAttribute('data-bookar') + ' drafted for your job system with the vehicle, tyre and reading attached. The live link is set up with you.'; b.textContent = 'Job drafted'; b.disabled = true; return; }
    var jn = e.target.closest('[data-join]');
    if (jn) { var jj = addedJoins(); jj[jn.getAttribute('data-join')] = jn.getAttribute('data-van') + '@' + DEMO_NOW; store('cairn-join', JSON.stringify(jj)); replan(); select(jn.getAttribute('data-join'), false); var nt2 = $('.vc-note', right); if (nt2) { nt2.hidden = false; nt2.textContent = 'Added to the day\'s plan and to the technician\'s tablet. A job in your own system follows once the live link is confirmed.'; } return; }
    var al = e.target.closest('[data-align]');
    if (al) { al.textContent = 'Alignment added to the job'; al.disabled = true; return; }
    var ot = e.target.closest('[data-open-tablet]');
    if (ot) { FIT.fitter = ot.getAttribute('data-open-tablet'); FIT.step = 'jobs'; FIT.job = null; saveFit(); return; }
    var pk = e.target.closest('[data-pick]'); if (pk) { setPick(pk.getAttribute('data-pick')); return; }
    var as = e.target.closest('[data-send]'); if (as) { assignCall(as.getAttribute('data-send')); return; }
  });
  right.addEventListener('change', function (e) { var o = e.target.closest('[data-onvan]'); if (o) onVan = o.checked ? o.getAttribute('data-onvan') : null; });
  function assignCall(vid) {
    var has = onVan === vid, x = callOpts().filter(function (k) { return k.v.id === vid; })[0], line = x ? wayCoords(x) : [], gone = x ? x.deferred.filter(function (d) { return !d.part; }).map(function (d) { return d.clientId; }) : [], from = tlSpots(vid, gone);
    var asg = callAssign(); asg[call.id] = vid; asg._at = DEMO_NOW; store('cairn-assign', JSON.stringify(asg)); pick = null;
    replan();
    var v = O.vans.filter(function (k) { return k.id === vid; })[0], cj = v.jobs.filter(function (j) { return j.kind === 'callout'; })[0];
    $('#cqCalls').innerHTML = callItems(); strip(); if (curSel && curSel.kind === 'call') { patchCall(); applyLayers(); } else selectCall(false);
    drawWay(); vansNow(); runLight(line); slideOff(from, x ? x.moved : 0);
    var w = $('#ccWhy'); if (w) { w.hidden = false; w.textContent = 'Sent to ' + v.name + ': arrives about ' + hm(cj.start) + ', back in the yard ' + hm(v.back) + '. It is next on ' + v.fitter.name.split(' ')[0] + '\'s tablet, with the roadside safety check. ' + (has ? 'The tyre is on board.' : 'Check the tyre is on the van.'); }
    var b = $('#ccCta .btn', right); if (b) b.focus({ preventScroll: true });
  }
  /* sending: one light runs up the road to the callout, once */
  function runLight(line) {
    if (REDUCED || !map || !map.getSource('spark') || line.length < 2) return;
    var len = [0], L = 0, t0 = performance.now(), dur = 1500, id = runLight.id = (runLight.id || 0) + 1;
    for (var i = 1; i < line.length; i++) { var dx = (line[i][0] - line[i - 1][0]) * 0.53, dy = line[i][1] - line[i - 1][1]; L += Math.sqrt(dx * dx + dy * dy); len.push(L); }
    (function step() {
      if (!alive || !map || runLight.id !== id || !map.getSource('spark')) return;
      var p = Math.min(1, (performance.now() - t0) / dur), h = (1 - Math.pow(1 - p, 2)) * 1.12 * L, a = h - 0.12 * L, seg = [];
      for (var k = 0; k < line.length; k++) if (len[k] >= a && len[k] <= h) seg.push(line[k]);
      map.getSource('spark').setData({ type: 'FeatureCollection', features: p < 1 && seg.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: seg } }] : [] });
      if (p < 1) requestAnimationFrame(step);
    })();
  }
  /* the stops that move to tomorrow slide off the end of the day */
  function tlSpots(vid, clients) {
    var out = []; if (!clients.length) return out;
    var tr = $('#tlMain'); if (!tr) return out;
    var v = O.vans.filter(function (k) { return k.id === vid; })[0]; if (!v) return out;
    v.jobs.forEach(function (j) { if (j.start > crNow() && clients.indexOf(j.clientId) >= 0) out.push(tp(j.start)); });
    return out;
  }
  function slideOff(at, moved) {
    var host = $('#tlMain .tl-in'); if (!host || !at.length) return;
    at.forEach(function (l) { var g = document.createElement('i'); g.className = 'tl-s is-off'; g.setAttribute('data-s', 'next'); g.style.left = l; host.appendChild(g);
      var dx = host.clientWidth - g.offsetLeft; if (REDUCED || !g.animate) { g.remove(); return; }
      g.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: 'translate(' + dx + 'px,0)', opacity: 1, offset: 0.8 }, { transform: 'translate(' + (dx + 26) + 'px,0)', opacity: 0 }], { duration: 1000, delay: 250, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'both' }).onfinish = function () { g.remove(); }; });
    note(moved + ' ' + plural(moved, 'vehicle moves', 'vehicles move') + ' to tomorrow');
  }
  /* rebuild today's plan after a change (callout assigned, vehicle added to a run) and redraw it */
  function replan() {
    OPS.reset(); O = OPS.get(); call = O.openCall; optsKept = null;
    if (call && !callAssign()[call.id] && (!pick || !O.vans.some(function (v) { return v.id === pick; }))) pick = callOpts()[0].v.id;
    vansNow();
    if (CR.layers.runs) { if (curRun >= 0) showRun(curRun, false); else showRunsAll(); }
    var dp = $('[data-pane="due"]', el); if (dp) { dp.innerHTML = dueItems(); bindItems(); }
    var rp = $('[data-pane="runs"]', el); if (rp) rp.innerHTML = runItems();
  }
  function strip() { var st = $('#crStrip'); if (st) { st.innerHTML = stripHTML(); bindStrip(); if (lookOff) applyTM(); } sum(); }
  function sum() { var e = $('#loSum'), h = sumHTML(); if (e && e._h !== h) { e._h = h; e.innerHTML = h; } }
  /* the time shown has moved (dragged, or played): clock, day strip, vans, their tags and the daylight follow together */
  var lastMin = -1, moveQ = 0;
  function moveTime() {
    moveQ = 0; if (!alive) return;
    var now = crNow(), mn = Math.floor(now), rg = $('#tlRange'), pc = tp(now);
    var ck = $('#crClock'); if (!ck) return;
    ck.textContent = hm(faceNow()); $('#crDay').textContent = dayLabel(); $('#tlBack').hidden = CR.scrub === null;
    if (rg && document.activeElement !== rg) rg.value = mn; if (rg) { if (CR.scrub === null && !CR.sim) rg.value = mn; rg.setAttribute('aria-valuetext', hm(now)); }
    $('#tlDone').style.right = 'calc(100% - ' + pc + ')';
    $all('.tl-now', el).forEach(function (u) { u.style.left = pc; });
    dusk(now);
    if (mn === lastMin) return; lastMin = mn;
    $all('.tl-k', el).forEach(function (k) { k.setAttribute('data-on', String(+k.getAttribute('data-t') <= now)); });
    if (CR.each) { var c = tlCall(); $('#tlLanes').innerHTML = O.vans.map(function (v) { return tlLane(v, now, c); }).join(''); $('#crDock').innerHTML = dockHTML(); }
    var o = $('#crOut'); if (o) o.textContent = O.vans.filter(function (v) { return OPS.vanAt(v, now).state !== 'yard'; }).length;
    vansNow(); sum(); legend(); tagsSoon(); if (call && callAssign()[call.id]) drawWay();
    if (curSel && curSel.kind === 'van' && !right.contains(document.activeElement)) refreshSel();
  }
  function moveSoon() { if (!moveQ) moveQ = requestAnimationFrame(moveTime); }
  function scrubTo(t) { if (CR.sim) stopSim(true); CR.scrub = t; moveSoon(); }
  function backToNow() { CR.scrub = null; lastMin = -1; moveTime(); }
  /* daylight: the land darkens and the towns light up as the time passes sunset */
  var darkNow = -1;
  function dusk(now) {
    var k = darkAt(now); if (Math.abs(k - darkNow) < 0.012 && k !== 0 && k !== 1 || k === darkNow) return; darkNow = k;
    stage.style.setProperty('--dark', k.toFixed(3));
    landDark(map, k);
  }

  /* each minute: the clock face, the vans and what is next move on; the queue too, unless someone is using it */
  CLOCK.on = function (dayTurned) {
    if (!alive || CR.sim) return;
    if (dayTurned) { route(); return; }
    var box = $('#mlBox'), sp = $('#crStrip');
    if (CR.scrub === null && !(box && box.contains(document.activeElement)) && !right.contains(document.activeElement)) { replan(); $('#cqCalls').innerHTML = callItems(); patchCall(); drawWay(); }
    if (!(sp && sp.contains(document.activeElement))) strip();
    lastMin = -1; moveTime();
  };

  /* ----- 2D / 3D and automatic fallback ----- */
  function to2D(why) { mode = '2d'; setModeButtons(); if (map) { /* end any movement first: the map library still needs the terrain while the camera is moving over it */ try { map.stop(); map.setTerrain(null); } catch {} home = homeView(); camTo(home, 700); } if (why) note(why); }
  function to3D() { mode = '3d'; setModeButtons(); note(''); home = homeView(); if (map) { tryTerrain(map); camTo(home, 900); } }
  $all('[data-view]', el).forEach(function (b) {
    b.addEventListener('click', function () {
      var v = b.getAttribute('data-view'); store('cairn-map3d', v);
      if (flat) { note('3D needs graphics this device does not offer. Showing the flat map.'); return; }
      if (v === '2d') to2D(''); else to3D();
    });
  });
  /* does this run smoothly here? Ten drawings are timed once the map has settled. Only if they are slow does it draw a little less finely, once,
     and that is remembered so the next visit opens that way. Nothing else about the map ever changes by itself. */
  function guardFPS() {
    if (!map || store('cairn-mapres')) return;
    var times = [], last = 0, M = map, n0 = 0;
    function onRender() { var t = performance.now(); if (last) times.push(t - last); last = t; if (alive && map === M && !M.isMoving() && n0++ < 10) M.triggerRepaint(); else end(); }
    function end() {
      M.off('render', onRender); if (map !== M || !alive || times.length < 8) return;
      times.sort(function (x, y) { return x - y; });
      if (times[4] > 34 && M.getPixelRatio() > 1.25) { store('cairn-mapres', '1.25'); M.setPixelRatio(1.25); }
    }
    M.on('render', onRender); offs.push(function () { M.off('render', onRender); }); M.triggerRepaint();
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
      center: small ? [-4.7, 57.62] : [-4.2, 57.8], zoom: small ? 6.3 : 6.9, land: geo.land,
      hide: function (k) { return k === 'steep' && !CR.layers.steep; },
      corridor: function () { return corr ? CORRIDORS[corr].refs : null; },
      overlay: function (ctx, px, z) {
        var P = mapPalette();
        if (CR.layers.signal && SIGNAL.data) {
          var S = SIGNAL.data, r0 = z < 9 ? 1.2 : z < 12 ? 2.5 : 5;
          var cols = light2() ? ['#C2312A', '#B76E00', 'rgba(46,139,87,.35)'] : ['#FF6B5E', '#F5B03E', 'rgba(63,207,138,.35)'];
          for (var si = 0; si < S.c.length; si += 3) { var cc = S.c[si + 2], k = cc === 0 ? 0 : cc === 5 ? 2 : 1; var sp = px(S.x0 + (S.c[si] + 0.5) * S.dx, S.y0 + (S.c[si + 1] + 0.5) * S.dy); ctx.fillStyle = cols[k]; ctx.fillRect(sp[0] - r0 / 2, sp[1] - r0 / 2, r0, r0); }
        }
        var strokes = function (line, col, w) { ctx.lineJoin = 'round'; ctx.lineCap = 'round'; [[w * 3.4, 0.24], [w, 1]].forEach(function (s) { ctx.strokeStyle = col; ctx.globalAlpha = s[1]; ctx.lineWidth = s[0]; ctx.beginPath(); line.forEach(function (c, i) { var p = px(c[0], c[1]); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.stroke(); }); ctx.globalAlpha = 1; };
        if (CR.layers.runs && !choosing()) PL.runs.forEach(function (rn, ri) {
          if (curRun >= 0 && curRun !== ri) return;
          var line = runLine(rn);
          ctx.lineJoin = 'round'; ctx.lineCap = 'round';
          [[9, 0.2], [3, 0.95]].forEach(function (s) { ctx.strokeStyle = '#F4F5F7'; ctx.globalAlpha = s[1]; ctx.lineWidth = s[0]; ctx.beginPath(); line.forEach(function (c, i) { var p = px(c[0], c[1]); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.stroke(); });
          ctx.globalAlpha = 1;
        });
        wayGeo().features.filter(function (f) { return f.properties.k === 'go' || f.properties.k === 'o'; }).sort(function (a, b) { return a.properties.k === 'go' ? 1 : b.properties.k === 'go' ? -1 : 0; }).forEach(function (f) { strokes(f.geometry.coordinates, f.properties.k === 'go' ? '#2B59FF' : '#F4F5F7', f.properties.k === 'go' ? 4 : 2.4); });
        if (CR.layers.vehicles && !choosing()) {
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
        if (call && !callDone()) { var cp = px(call.asset.lon, call.asset.lat); ctx.fillStyle = '#CC342B'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cp[0], cp[1], 7, 0, 7); ctx.fill(); ctx.stroke(); }
        var b = px(D.base.lon, D.base.lat);
        ctx.strokeStyle = P.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b[0], b[1], 13, 0, 7); ctx.stroke();
        ctx.fillStyle = P.accent; ctx.beginPath(); ctx.arc(b[0], b[1], 5, 0, 7); ctx.fill();
        if (CR.layers.vans) O.vans.forEach(function (v) {
          var vp = OPS.vanAt(v, crNow()), q = px(vp.lon, vp.lat), w = 52, h = 24;
          var on = v.id === wayPick(); ctx.fillStyle = on ? '#2B59FF' : '#F4F5F7'; ctx.fillRect(q[0] - w / 2, q[1] - h / 2, w, h);
          ctx.fillStyle = on ? '#fff' : '#0B0C0F'; ctx.font = '600 12px "IBM Plex Sans", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(v.name, q[0], q[1] + 0.5);
        });
        var sp2 = curSel ? (curSel.kind === 'asset' ? D.assetById[curSel.id] : curSel.kind === 'call' ? null : OPS.vanAt(O.vans.filter(function (v) { return v.id === curSel.id; })[0], crNow())) : null;
        if (sp2) { var qq = px(sp2.lon, sp2.lat); ctx.strokeStyle = P.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(qq[0], qq[1], 18, 0, 7); ctx.stroke(); }
      },
      reserve: function (boxes) {
        var fh = $('#flatHost'); if (!fh) return;
        var hr = fh.getBoundingClientRect();
        $all('.lo-head, .lo-bar, .map-left:not([hidden]), .cr-strip, .cr-legend:not([hidden]), .map-right.has-card, .flat-zoom, .flat-attr, #mapMode:not([hidden])', $('#mapStage') || document).forEach(function (nd) {
          var r = nd.getBoundingClientRect(); if (!r.width) return;
          boxes.push([r.left - hr.left - 4, r.top - hr.top - 4, r.right - hr.left + 4, r.bottom - hr.top + 4]);
        });
      },
      labels: function (text, px) { var P = mapPalette(), b = px(D.base.lon, D.base.lat); text('Workshop', b[0] + 62, b[1], '650 13px Archivo, sans-serif', P.accent, P.halo); },
      onClick: function (lon, lat, x, y, px) {
        if (CR.layers.vans) { var hit = null; O.vans.forEach(function (v) { var vp = OPS.vanAt(v, crNow()), p = px(vp.lon, vp.lat); if (Math.abs(p[0] - x) < 28 && Math.abs(p[1] - y) < 14) hit = v; }); if (hit) { if (choosing()) setPick(hit.id); else selectVan(hit.id, false); return; } }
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
  /* a tag on each van that is out: when it could be there while a van is being chosen, how its day is going otherwise */
  var tagQ = 0, tagEls = {};
  var hz = $('.map-veil i', el), hzNow = -1;
  /* where the panels are is measured only when one of them changes, never while the map is moving */
  var walls = null;
  function tagsFrame() { if (!tagQ && alive) tagQ = requestAnimationFrame(drawTags); }
  /* while the map moves they are placed inside the map's own drawing, so they never trail it */
  function tagsNow() { if (tagQ) { cancelAnimationFrame(tagQ); tagQ = 0; } if (alive) drawTags(); }
  function tagsSoon() { walls = null; tagsFrame(); }
  function drawTags() {
    tagQ = 0; var box = $('#vanTags'); if (!alive || !box) return;
    var ping = $('#mapPing');
    if (ping) { var sp0 = selAt && map && mapReady ? map.project(selAt) : null; ping.hidden = !sp0; if (sp0) ping.style.transform = 'translate3d(' + sp0.x.toFixed(2) + 'px,' + sp0.y.toFixed(2) + 'px,0)'; }
    if (!map || !mapReady || !CR.layers.vans) { box.hidden = true; return; }
    var going = map.isMoving();
    var hk = Math.max(0, Math.min(1, (map.getPitch() - 61) / 6)); if (Math.abs(hk - hzNow) > 0.02) { hzNow = hk; hz.style.setProperty('--hz', hk.toFixed(2)); }
    box.hidden = false;
    var now = crNow(), busy = choosing(), hot = wayPick(), lines = '', dots = '', seen = {}, S = busy ? callOpts() : null, edgeL = small ? 8 : 100, top = 58;
    if (!walls) { var bR = box.getBoundingClientRect(); walls = { W: box.clientWidth, H: box.clientHeight, at: [] };
      $all('#mapStage .lo-head h1, #mapStage .lo-head p, #mapStage .lo-bar, #mapStage .map-left:not([hidden]), #mapStage .cr-legend, #mapStage .cr-strip, #mapStage .vcard, #mapStage .cr-lyrpop:not([hidden])').forEach(function (e) { var q = e.getBoundingClientRect(); if (q.width) walls.at.push({ x: q.left - bR.left, y: q.top - bR.top, w: q.width, h: q.height }); }); }
    var W = walls.W, H = walls.H, placed = walls.at.slice();
    var covered = function (x, y) { return placed.some(function (q) { return x > q.x - 4 && x < q.x + q.w + 4 && y > q.y - 4 && y < q.y + q.h + 4; }); };
    var list = O.vans.map(function (v) { var q = OPS.vanAt(v, now); return { id: v.id, v: v, p: q, pt: map.project([q.lon, q.lat]) }; }).filter(function (o) { return o.p.state !== 'yard'; });
    if (call && !callDone()) list.push({ id: 'call', pt: map.project([call.asset.lon, call.asset.lat]) });
    list = list.filter(function (o) { return o.pt.x > edgeL - 2 && o.pt.x < W - 6 && o.pt.y > top && o.pt.y < H - 6 && !covered(o.pt.x, o.pt.y); });
    list.forEach(function (o) { placed.push({ x: o.pt.x - 13, y: o.pt.y - 13, w: 26, h: 26 }); });
    /* north to south, so one tag never takes the only clear space beside another */
    list.sort(function (a, b) { return a.pt.y - b.pt.y || (a.id === 'call' ? -1 : 1); }).forEach(function (o) {
      var v = o.v, b = tagEls[o.id], x2 = S && v && S.filter(function (k) { return k.v.id === v.id; })[0], html, lab;
      if (!v) { html = '<b>' + esc(D.clientById[call.clientId].town) + '</b><span>' + esc(call.problem.split(',')[0]) + '</span>'; lab = 'Open the callout in ' + D.clientById[call.clientId].town; }
      else if (x2) { html = '<span>' + esc(v.name) + '</span><b class="vt-t">' + hm(x2.arrive) + '</b>'; lab = v.name + ' could be there at ' + hm(x2.arrive) + '. Look at this van'; }
      else { var done = v.jobs.filter(function (j) { return j.end <= now; }).length; html = '<b>' + esc(v.name) + '</b><span>' + (small ? done + ' of ' + v.jobs.length + ' done' : done + ' of ' + v.jobs.length + ' jobs done') + '</span>'; lab = v.name + ', ' + o.p.label + '. Open the van'; }
      if (!b) { b = tagEls[o.id] = document.createElement('button'); b.type = 'button'; b.className = v ? 'vt' : 'vt-call'; b.setAttribute(v ? 'data-vt' : 'data-vcall', v ? v.id : '1'); box.appendChild(b); }
      if (b._h !== html) { b._h = html; b.innerHTML = html; b.setAttribute('aria-label', lab); b._w = 0; }
      if (b.hidden) b.hidden = false; var hs = String(!v || o.id === hot); if (b._hot !== hs) { b._hot = hs; b.setAttribute('data-hot', hs); } if (!b._w) { b._w = b.offsetWidth; b._ht = b.offsetHeight; }
      var hotPt = !v || o.id === hot, dot = '<circle cx="' + o.pt.x.toFixed(1) + '" cy="' + o.pt.y.toFixed(1) + '" r="' + (small ? 5 : v ? 6 : 8) + '" class="' + (hotPt ? 'hot' : '') + (v ? '' : ' call') + '"/>';
      var tw = b._w, th = b._ht, pt = o.pt, x = 0, y = 0, ok = false, last = b._c;
      /* while the map moves a tag keeps its place beside its van; it only looks for a better one when the map stops */
      if (going) { if (!last) { if (!v) dots += dot; return; } x = pt.x + last[0]; y = pt.y + last[1]; ok = true; }
      /* the last clear spot first, so tags hold still as the map moves; then around the van, near and further out */
      var spots = last ? [last] : [], near = small ? [16, 34, 58] : [26, 52, 88];
      near.forEach(function (d) { spots.push([d + 14, -th - d * 0.6], [d + 14, d * 0.6], [-d - 14 - tw, -th - d * 0.6], [-d - 14 - tw, d * 0.6], [d + 18, -th / 2], [-d - 18 - tw, -th / 2]); });
      if (!ok) spots.some(function (c) { x = pt.x + c[0]; y = pt.y + c[1]; ok = x >= edgeL && x + tw <= W - 8 && y >= top && y + th <= H - 8 && !placed.some(function (q) { return x < q.x + q.w + 6 && x + tw + 6 > q.x && y < q.y + q.h + 6 && y + th + 6 > q.y; }); if (ok) b._c = c; return ok; });
      if (!v) dots += dot;
      if (!ok) { b._c = null; return; }
      placed.push({ x: x, y: y, w: tw, h: th }); seen[o.id] = 1;
      b.style.transform = going ? 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)' : 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0)';
      var ex = x > pt.x ? x : x + tw, ey = +(y + Math.min(th / 2, 26)).toFixed(1), mx = (pt.x + (ex - pt.x) * 0.5);
      lines += '<path' + (!v ? ' class="hot call"' : o.id === hot ? ' class="hot"' : '') + ' d="M' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) + 'L' + mx.toFixed(1) + ' ' + ey + 'H' + ex.toFixed(1) + '"/>';
      /* the point itself is drawn again above the haze, so the far ones are as clear as the near ones */
      if (v) dots += dot;
    });
    Object.keys(tagEls).forEach(function (id) { if (!seen[id] && !tagEls[id].hidden) tagEls[id].hidden = true; });
    box.querySelector('svg').innerHTML = lines + dots;
    /* a van with no room for a tag carries its own name on the map */
    var ch = false; if (!going) O.vans.forEach(function (v) { if (!!seen[v.id] !== !!tagged[v.id]) { tagged[v.id] = !!seen[v.id]; ch = true; } }); if (ch) vansNow();
  }

  /* first visit: pictures, street packs and live layers. A kept map only needs today's data, the opening view and a clean slate. */
  function ready(kept) {
    if (!map) return;
    if (!kept) { addImages(map, geo); addShields(map); useStreetPacks(map); }
    else {
      map.getSource('assets').setData(geo.assets); map.getSource('cairns').setData(geo.cairns); selPoint(null);
      ['corridor-osm', 'corridor-osm-glow', 'corridor', 'corridor-glow'].forEach(function (id) { if (map.getLayer(id)) map.setFilter(id, ['==', ['get', 'ref'], '__none__']); });
      map.stop(); if (mode === '2d') { try { map.setTerrain(null); } catch {} } map.getCanvas().style.cursor = '';
      map.jumpTo(home);
    }
    addLive(); mapReady = true;
    var l = $('#mapLoading'); if (l) l.remove(); $('#map').classList.add('is-in');
    var at = $('.maplibregl-ctrl-attrib', el); if (at && small) at.classList.remove('maplibregl-compact-show');
    /* a move that ends exactly on a zoom step can leave the map without its new photos (MapLibre works out which to show before
       they arrive). Setting a property to the value it already has makes it look again: once when photos land, once when it comes to rest. */
    var redo = 0, due = false, M0 = map;
    var again = function () { redo = 0; if (alive && map === M0 && M0.getLayer('land-day')) M0.setPaintProperty('land-day', 'raster-fade-duration', 0); };
    var fresh = function (e) { if (e.sourceId === 'landd' && e.tile) { due = true; if (!redo && !M0.isMoving()) redo = setTimeout(again, 120); } }, ended = function () { due = true; }, rest = function () { if (due) { due = false; again(); } };
    M0.on('sourcedata', fresh); M0.on('moveend', ended); M0.on('idle', rest);
    offs.push(function () { M0.off('sourcedata', fresh); M0.off('moveend', ended); M0.off('idle', rest); clearTimeout(redo); });
    if (mode === '3d') tryTerrain(map);
    darkNow = -1; dusk(crNow()); drawWay(); tagsSoon();
    if (!kept) setTimeout(function () { if (alive) guardFPS(); }, 1500);
  }
  function wire() {
    var on = function (t, l, f) { if (f) { map.on(t, l, f); offs.push(function () { map.off(t, l, f); }); } else { map.on(t, l); offs.push(function () { map.off(t, l); }); } };
    on('click', 'asset', function (e) { select(e.features[0].properties.id); });
    on('click', 'vans', function (e) { var id = e.features[0].properties.id; if (choosing()) setPick(id); else selectVan(id); });
    on('click', 'call-dot', function () { if (!(curSel && curSel.kind === 'call')) selectCall(); });
    on('render', tagsNow); on('moveend', tagsFrame);
      /* the panels can change size after the map has settled: place the tags again when they do */
      if (typeof ResizeObserver !== 'undefined') { var tagRO = new ResizeObserver(tagsSoon); $all('#crStrip, #crLegend, #mlBox, #mapRight, .lo-head', el).forEach(function (e) { tagRO.observe(e); }); offs.push(function () { tagRO.disconnect(); }); }
      $('#vanTags').addEventListener('click', function (e) { if (e.target.closest('[data-vcall]')) { selectCall(); return; } var b = e.target.closest('[data-vt]'); if (!b) return; if (choosing()) setPick(b.getAttribute('data-vt')); else selectVan(b.getAttribute('data-vt')); });
    on('click', 'cairns', function (e) {
        var key = e.features[0].properties.key, d = D.districts.filter(function (x) { return x.key === key; })[0];
        map.flyTo({ center: [d.lon, d.lat], zoom: 10, pitch: mode === '2d' ? 0 : 58, duration: REDUCED ? 0 : 1800 });
      });
      /* the hand cursor: looked up once the pointer rests, never while the map is moving */
      var hovT = 0, HOV = ['asset', 'cairns', 'vans', 'call-dot'];
      on('mousemove', function (e) { clearTimeout(hovT); if (map.isMoving()) return; hovT = setTimeout(function () { if (!map || !alive || map.isMoving()) return; var h = map.queryRenderedFeatures(e.point, { layers: HOV.filter(function (l) { return map.getLayer(l); }) }).length, c = h ? 'pointer' : ''; if (map.getCanvas().style.cursor !== c) map.getCanvas().style.cursor = c; }, 40); });
      offs.push(function () { clearTimeout(hovT); });
      window.CAIRN_MAP_RESTYLE = function () { if (!map) return; map.setStyle(buildStyle(geo, mode === '3d')); map.once('styledata', function () { addImages(map, geo); addShields(map); useStreetPacks(map); addLive(); if (curRun >= 0) showRun(curRun); else if (CR.layers.runs) showRunsAll(); if (mode === '3d') tryTerrain(map); darkNow = -1; dusk(crNow()); drawWay(); }); };
  }
  function start() {
    if (MAPKEEP.map && !small) { var kept = MAPKEEP.map; $('#map').replaceWith(MAPKEEP.node); MAPKEEP.map = MAPKEEP.node = null; map = kept; map.resize(); window.CAIRN_MAP = map; wire(); ready(true); return; }
    if (!webglOK() || store('cairn-mapengine') === 'canvas') { renderFlat('3D needs graphics this device does not offer. Showing the flat map, with every road and vehicle.'); return; }
    loadMapLibre().then(function (ml) {
      if (!alive) return;
      registerMapProtocols(ml);
      try {
        map = new ml.Map({
          container: 'map', style: buildStyle(geo, mode === '3d'), attributionControl: { compact: small },
          center: home.center, zoom: home.zoom, pitch: home.pitch, bearing: home.bearing, maxPitch: 75, maxZoom: 18.5,
          maxBounds: small ? [[-12, 51], [2, 61.5]] : [[-9.5, 55.4], [-0.5, 60.2]], fadeDuration: 0, pixelRatio: Math.min(window.devicePixelRatio || 1, +store('cairn-mapres') || 2)
        });
        /* phones: MapLibre opens the attribution the moment its text arrives; close it in that same update, before it is drawn */
        if (small) { var shut = function () { var a = $('.maplibregl-ctrl-attrib', el); if (a && a.classList.contains('maplibregl-compact')) { a.classList.remove('maplibregl-compact-show'); map.off('styledata', shut); map.off('sourcedata', shut); } }; map.on('styledata', shut); map.on('sourcedata', shut); }
      } catch { renderFlat('3D could not start on this device. Showing the flat map.'); return; }
      window.CAIRN_MAP = map; lightTouch(map); map.once('style.load', function () { if (alive && map) { darkNow = -1; dusk(crNow()); } });
      map.on('styleimagemissing', function () {});
      var mine = map;
      map.getCanvas().addEventListener('webglcontextlost', function () { if (MAPKEEP.map === mine) { MAPKEEP.map = MAPKEEP.node = null; try { mine.remove(); } catch {} } else renderFlat('The 3D map stopped on this device. Showing the flat map.'); });
      map.on('load', function () { ready(false); });
      /* on a slow line the map shows itself after a few seconds and sharpens as the rest arrives */
      setTimeout(function () { var m0 = $('#map'); if (alive && m0) m0.classList.add('is-in'); }, 6000);
      wire();
    }).catch(function () { renderFlat('Offline: showing the flat map. The 3D map needs one visit with signal.'); });
  }
  setModeButtons();
  legend(); /* the map key is there from the first frame, not when the map arrives */
  /* one decision at a time: a callout nobody has taken opens by itself */
  if (call && !callAssign()[call.id] && !(q && q.v) && !(PRES && PRES.on)) selectCall(false);
  start();
  ROAD.load().then(function () { if (!alive) return; vansNow(); if (CR.layers.runs) { if (curRun >= 0) showRun(curRun); else showRunsAll(); } drawWay(); }).catch(function () {});
  window.CAIRN_SELECT = select;
  if (q && q.v && D.assetById[q.v]) setTimeout(function () { if (alive) select(q.v); }, 60);
  legend();

  /* ----- Dispatch queue ----- */
  function bindItems() { $all('.map-item', el).forEach(function (b) { if (b.dataset.bound) return; b.dataset.bound = 1; b.addEventListener('click', function () { select(b.getAttribute('data-asset')); }); }); }
  bindItems();
  $all('.ml-tabs [data-tab]', el).forEach(function (b) {
    b.addEventListener('click', function () {
      var tab = b.getAttribute('data-tab'), shut = b.getAttribute('aria-expanded') === 'true';
      if (small && curSel) deselect();
      openQueue(shut ? null : tab);
      if (!shut && tab === 'runs') { if (curSel) deselect(); showRun(0); } else if (curRun >= 0) { if (CR.layers.runs) showRunsAll(); else clearRun(); goHome(); }
    });
  });
  el.addEventListener('click', function (e) {
    var qa = e.target.closest('[data-qassign]'); if (qa) { assignCall(qa.getAttribute('data-qassign')); return; }
    var c = e.target.closest('.cq-call'); if (c) { if (small) openQueue(null); selectCall(); }
  });
  /* pointing at the callout marks the vehicle on the map without opening the card */
  el.addEventListener('pointerover', function (e) { var c = e.target.closest('.cq-call'); if (c && call && !curSel) selPoint(call.asset.lon, call.asset.lat); });
  el.addEventListener('pointerout', function (e) { var c = e.target.closest('.cq-call'); if (c && !c.contains(e.relatedTarget) && !curSel) selPoint(null); });
  el.addEventListener('keydown', function (e) { var c = e.target.closest('.cq-call'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selectCall(); } });
  function runFeatures(list) {
    return list.map(function (rn) {
      return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: runLine(rn) } };
    });
  }
  /* the line for a run: the van's actual day on the roads when it has a van, else the planned tour */
  function runLine(rn) {
    var v = O.vans.filter(function (x) { return x.run === rn; })[0], p = v ? OPS.path(v) : null;
    if (p) return p;
    return OPS.path({ tl: OPS.timeline(rn.stops.map(OPS.copy)) }) || [];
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
    if (map && map.getSource('run')) { map.getSource('run').setData({ type: 'FeatureCollection', features: runFeatures(PL.runs) }); map.getSource('runstops').setData({ type: 'FeatureCollection', features: [] }); }
    if (flat) flatDraw();
  }
  function showRun(i, fly) {
    var rn = PL.runs[i]; if (!rn) return; curRun = i;
    if (!CR.layers.runs) { CR.layers.runs = true; var cb = $('[data-layer="runs"]', el); if (cb) cb.checked = true; applyLayers(); curRun = i; }
    $all('.run-card', el).forEach(function (c) { if (+c.getAttribute('data-run') === i) c.setAttribute('data-on', 'true'); else c.removeAttribute('data-on'); });
    var pts = [[D.base.lon, D.base.lat]].concat(rn.seq.map(function (k) { var a = rn.stops.filter(function (s) { return s.district === k; })[0].assets[0]; return [a.lon, a.lat]; }));
    var line = runLine(rn);
    if (flat) { flat.fitBounds(line, 70); flatDraw(); return; }
    if (!map || !map.getSource('run')) return;
    map.getSource('run').setData({ type: 'FeatureCollection', features: runFeatures([rn]) });
    map.getSource('runstops').setData({ type: 'FeatureCollection', features: pts.slice(1).map(function (c, j) { return { type: 'Feature', properties: { img: 'stop-' + (j + 1) }, geometry: { type: 'Point', coordinates: c } }; }) });
    var bb = new window.maplibregl.LngLatBounds(); line.forEach(function (c) { bb.extend(c); });
    if (fly !== false) map.fitBounds(bb, { padding: padding(), pitch: mode === '2d' ? 0 : small ? 45 : 56, bearing: mode === '2d' ? 0 : home.bearing, duration: REDUCED ? 0 : 1700, maxZoom: 11 });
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
      } else goHome();
    });
  });
  /* Layers popover */
  var lyrBtn = $('#crLyrBtn'), lyrPop = $('#crLyr');
  lyrBtn.addEventListener('click', function () { var open = lyrPop.hidden; lyrPop.hidden = !open; lyrBtn.setAttribute('aria-expanded', String(open)); tagsSoon(); });
  closeLyr = function (e) { if (!lyrPop.hidden && !e.target.closest('.cr-lyr')) { lyrPop.hidden = true; lyrBtn.setAttribute('aria-expanded', 'false'); tagsSoon(); } }; document.addEventListener('click', closeLyr);
  el.addEventListener('keydown', function (e) { if (e.key !== 'Escape' || PRES.on) return; if (!lyrPop.hidden) { lyrPop.hidden = true; lyrBtn.setAttribute('aria-expanded', 'false'); tagsSoon(); lyrBtn.focus(); e.stopPropagation(); } else if (CR.open) { $('#mlFold').click(); e.stopPropagation(); } });
  $('#tmRange').addEventListener('input', function () { if (!tmQ) tmQ = requestAnimationFrame(applyTM); });
  lyrPop.addEventListener('change', function (e) { var k = e.target.getAttribute('data-layer'); if (!k) return; CR.layers[k] = e.target.checked; applyLayers(); });
  el.addEventListener('click', function (e) {
    var s = e.target.closest('[data-show-run]'); if (s) { if (choosing()) deselect(); showRun(+s.getAttribute('data-show-run')); return; }
    var bk = e.target.closest('[data-run-bookar]');
    if (bk) { var i = +bk.getAttribute('data-run-bookar'), rn = PL.runs[i], card = bk.closest('.run-card'), done = $('.rc-done', card);
      done.hidden = false; done.textContent = 'Run ' + rn.bookar + ' drafted for your job system: ' + rn.vehicles.length + ' vehicles in stop order, each with its tyre readings attached. The live link is set up with you.';
      bk.textContent = 'Run drafted'; bk.disabled = true; }
  });
  /* Top strip: vans and the simulation; look ahead sits with the vehicle key */
  function applyTM() {
    tmQ = 0; var tmR = $('#tmRange'); if (!tmR) return; var off = +tmR.value, cnt = { red: 0, amber: 0, green: 0 }, was = lookOff; lookOff = off; if (!was !== !off) applyLayers();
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
    var each = $('#tsEach'); if (!each || each._on) return; each._on = 1;
    $all('[data-vans]', el).forEach(function (b) { b.addEventListener('click', function () { if (CR.sim) stopSim(); setVans(VANS.count + +b.getAttribute('data-vans')); route(); }); });
    $('#crSim').addEventListener('click', function () { if (CR.sim) stopSim(true); else startSim(); });
    $('#tlRange').addEventListener('input', function () { scrubTo(+this.value); });
    $('#tlBack').addEventListener('click', function () { backToNow(); $('#tlRange').focus(); });
    $('#tsEach').addEventListener('click', function () { CR.each = !CR.each; $('#tsMore').hidden = !CR.each; this.setAttribute('aria-expanded', String(CR.each)); this.textContent = CR.each ? 'Close' : 'Each van'; stage.classList.toggle('has-day', CR.each); lastMin = -1; moveTime(); tagsSoon(); });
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
      CR.scrub = null; CLOCK.hold(); replan(); $('#cqCalls').innerHTML = callItems();
      var S = { now: DEMO_NOW, pending: 0, synced: 0, vans: {}, done: {}, called: false, end: 15 * 60, t0: performance.now(), raf: 0 };
      O.vans.forEach(function (v) { S.vans[v.id] = { off: false, pending: 0, offSince: null }; });
      CR.sim = S;
      $('#crLog').innerHTML = '<p class="cl-h">Simulated day <span>Clock runs to 15:00. Van positions and signal from the day\'s plan and Ofcom\'s measurements.</span></p>';
      logLine(S.now, 'Three runs out since 07:00. Callout ' + (call ? call.id : '') + ' waiting on the 24/7 line.', 'call');
      deselect(); if (!small) openQueue('log'); strip(); goHome();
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
      if (!asg[call.id]) { var sg = OPS.suggest(call, call.dispatched)[0]; var ln = wayCoords(sg); asg[call.id] = sg.v.id; store('cairn-assign', JSON.stringify(asg)); pick = null; replan(); $('#cqCalls').innerHTML = callItems(); strip(); drawWay(); runLight(ln); }
      var av = O.vans.filter(function (v) { return v.id === asg[call.id]; })[0], cj = av.jobs.filter(function (j) { return j.kind === 'callout'; })[0];
      S.callJob = cj; S.callVan = av;
      logLine(now, 'Callout ' + call.id + ' sent to ' + esc(av.name) + ' (' + esc(av.fitter.name) + '): ' + esc(cj.why) + ', arrives about ' + hm(cj.start) + '.', 'call');
      Object.keys(S.vans).forEach(function (id) { if (!O.vans.some(function (v) { return v.id === id; })) delete S.vans[id]; });
    }
    if (S.callJob && !S.callArrived && now >= S.callJob.start) { S.callArrived = true; logLine(S.callJob.start, esc(S.callVan.name) + ' at the callout, ' + esc(D.clientById[S.callJob.clientId].name) + ', ' + esc(placeOf(S.callJob.district).town) + '. Roadside safety check done on the tablet.', 'call'); }
    O.vans.forEach(function (v) {
      var st = S.vans[v.id], p = OPS.vanAt(v, now), sg = SIGNAL.data ? SIGNAL.verdict(SIGNAL.near(p.lon, p.lat, 0.8)) : null, off = sg && sg.level === 'none';
      if (off && !st.off) { st.off = true; st.offSince = now; logLine(now, esc(v.name) + ' out of signal near ' + esc(p.label.replace(/^(Driving to|At) /, '')) + ' (Ofcom measured no usable 4G).', 'off'); }
      if (!off && st.off) { st.off = false; if (st.pending) { logLine(now, esc(v.name) + ' back in signal: ' + st.pending + ' ' + plural(st.pending, 'inspection') + ' synced, client portals updated.', 'ok'); S.synced += st.pending; S.pending -= st.pending; st.pending = 0; } else logLine(now, esc(v.name) + ' back in signal.', 'ok'); }
      v.jobs.forEach(function (j) {
        if (S.done[j.id] || j.end > now || j.end <= DEMO_NOW) return;
        S.done[j.id] = 1; var k = j.assets.length, cn = (j.kind === 'callout' ? 'the callout at ' : '') + D.clientById[j.clientId].name;
        if (st.off) { st.pending += k; S.pending += k; logLine(j.end, esc(v.name) + ' signed off ' + esc(cn) + ': ' + k + ' ' + plural(k, 'inspection') + ' stored on the tablet.', 'off'); }
        else { S.synced += k; logLine(j.end, esc(v.name) + ' signed off ' + esc(cn) + ': ' + k + ' ' + plural(k, 'inspection') + ' synced.', ''); }
      });
    });
    if (Math.floor(now) !== Math.floor(prev)) {
      var sy = $('#crSync'); if (sy) sy.textContent = S.pending;
    }
    moveTime();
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
    lastMin = -1; strip(); moveTime(); vansNow(); drawWay();
  }
};

