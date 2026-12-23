/* ======================================================================
   VIEW: Callout Dispatch
   The real land at the hour of the call. Three questions, one answer, one button. Fixed safety rules decide first;
   then distance, risk and the planned runs. Drag the hour and the light, the answer and the bill all follow.
   ====================================================================== */
var TRI = { asset: null, problem: 'Puncture, tyre deflating', where: 'safe', loaded: 'yes', time: null, date: null, crop: 'yes', tyre: null };
var PROBLEMS = ['Puncture, tyre deflating', 'Tyre blown', 'Tyre off the rim', 'Sidewall bulge or damage', 'Low pressure warning', 'Vibration or noise', 'Wheel nut concern'];
VIEWS.triage = function (el, q) {
  if (q && q.v && D.assetById[q.v]) { TRI.asset = q.v; TRI.tyre = null; }
  var far = D.assets.filter(function (a) { return a.cls === 'HGV'; }).sort(function (x, y) { var dx = DRIVE.districts[districtOf(x)], dy = DRIVE.districts[districtOf(y)]; return (dy ? dy.min : 0) - (dx ? dx.min : 0); });
  if (!TRI.asset) TRI.asset = far[3].id;
  /* the call opens on the real time; once a time is chosen it stays */
  if (!TRI.set) { TRI.date = D.meta.today; TRI.time = hm(CLOCK.min); }
  function quickTimes() {
    var L = [[CLOCK.min, 0, 'Now']];
    if (!CLOCK.live) L.push([SHOW_AT, CLOCK.opsDay - TODAY, CLOCK.opsDay === TODAY ? 'Working hours' : dayName(CLOCK.opsDay).slice(0, 3)]);
    [[18 * 60 + 30, 'This evening'], [22 * 60 + 40, 'Tonight']].forEach(function (x) { if (x[0] > CLOCK.min) L.push([x[0], 0, x[1]]); });
    return L.map(function (x) { return '<button type="button" data-qt="' + hm(x[0]) + '" data-qd="' + x[1] + '" aria-pressed="' + (TRI.time === hm(x[0]) && TRI.date === U.iso(TODAY + x[1])) + '">' + x[2] + '<span>' + hm(x[0]) + '</span></button>'; }).join('');
  }
  CLOCK.on = function () { var dq = $('.dx-quick', el); if (dq && !dq.contains(document.activeElement)) dq.innerHTML = quickTimes(); };
  var opts = D.assets.slice().sort(function (x, y) { return (D.clientById[x.clientId].name + x.ident).localeCompare(D.clientById[y.clientId].name + y.ident); });
  var days = []; for (var dd = 0; dd < 7; dd++) days.push(U.iso(TODAY + dd));
  var dayLabel = function (iso, i) { return (i === 0 ? 'Today, ' : i === 1 ? 'Tomorrow, ' : '') + DAYS[U.dow(U.day(iso))] + ' ' + dShort(iso); };
  var CO = D.callouts, ooh = CO.filter(function (c) { return c.outOfHours; }).length, sun = sunTimes(CLOCK.opsDay);
  why('dx-ooh', 'Out of hours', '<p>' + ooh + ' of ' + CO.length + ' callouts came in outside 07:00 to 16:00, Monday to Friday, since HTS opened on ' + dLong(D.meta.opened) + '.</p>');
  el.innerHTML = '<div class="world dx"><section class="dx-scene" aria-labelledby="dxH"><div class="dx-map" id="dxMap" role="region" aria-label="Map of the vehicle, the workshop and each van. The van list has the same details."></div><div class="w-veil" aria-hidden="true"></div><div class="dx-tags" id="dxTags"><svg aria-hidden="true"></svg></div>' +
      '<header class="dx-top"><h1 class="w-h1" id="dxH"></h1><p class="w-sub" id="dxWho"></p>' +
        (TRI.reported && TRI.reported.asset === TRI.asset ? '<p class="dx-rep">' + statusWord('amber', 'Reported from the Fleet Portal') + '<span>' + esc(TRI.reported.by) + ', at ' + esc(TRI.reported.at) + '. Location given: ' + esc(TRI.reported.where) + '</span></p>' : '') + '</header>' +
      '<div class="dx-ask w-glass" aria-label="The call">' +
        '<label for="trAsset">Which vehicle?</label><span class="w-pick full"><select id="trAsset">' + opts.map(function (a) { return '<option value="' + a.id + '"' + (a.id === TRI.asset ? ' selected' : '') + '>' + esc(a.ident) + ', ' + esc(D.clientById[a.clientId].name) + '</option>'; }).join('') + '</select></span>' +
        '<p class="dx-l" id="dxFaultL">What is wrong?</p><div class="dx-pbs" role="group" aria-labelledby="dxFaultL">' + PROBLEMS.map(function (p) { return '<button type="button" data-pb="' + esc(p) + '" aria-pressed="' + (p === TRI.problem) + '">' + esc(p) + '</button>'; }).join('') + '</div>' +
        '<p class="dx-l" id="dxWhereL">Where has it stopped?</p><div class="dx-two" role="group" aria-labelledby="dxWhereL"><button type="button" data-where="safe" aria-pressed="' + (TRI.where === 'safe') + '">Somewhere safe</button><button type="button" data-where="unsafe" aria-pressed="' + (TRI.where === 'unsafe') + '">In a live lane</button></div>' +
        '<details class="dx-det"' + (TRI.more ? ' open' : '') + '><summary>Tyre, load and day</summary><div><p class="dx-l" id="dxLoadL">Load</p><div class="dx-two" role="group" aria-labelledby="dxLoadL"><button type="button" data-ld="yes" aria-pressed="' + (TRI.loaded === 'yes') + '">Loaded</button><button type="button" data-ld="no" aria-pressed="' + (TRI.loaded === 'no') + '">Empty</button></div><div id="trCrop"></div>' +
          '<label for="dxTyre">Which tyre?</label><span class="w-pick full"><select id="dxTyre"></select></span><label for="trDate">Day of the call</label><span class="w-pick full"><select id="trDate">' + days.map(function (d, i) { return '<option value="' + d + '"' + (d === TRI.date ? ' selected' : '') + '>' + dayLabel(d, i) + '</option>'; }).join('') + '</select></span></div></details></div>' +
      '<aside class="dx-panel w-glass" aria-label="The answer"><div id="dxVerdict" aria-live="polite"></div></aside>' +
      '<div class="dx-day"><div class="dx-dh"><label for="dxHour">When did the call come in? <b id="dxAt"></b></label><div class="dx-quick" role="group" aria-label="Quick times">' + quickTimes() + '</div></div>' +
        '<div class="dx-dt" style="--rise:' + (sun.rise / 14.4).toFixed(2) + '%;--set:' + (sun.set / 14.4).toFixed(2) + '%"><i class="wk" style="left:' + (7 / 24 * 100).toFixed(2) + '%;width:' + (9 / 24 * 100).toFixed(2) + '%"></i><input type="range" id="dxHour" min="0" max="1435" step="5"><div class="dx-dx" aria-hidden="true">' + [0, 4, 8, 12, 16, 20, 24].map(function (h) { return '<span style="left:' + (h / 24 * 100).toFixed(2) + '%">' + (h < 10 ? '0' : '') + h + ':00</span>'; }).join('') + '</div></div></div></section>' +
    '<section class="dx-recent w-in" aria-labelledby="dxRecH"><div class="pv-h"><div><h2 class="w-h2" id="dxRecH">When Highland tyres fail</h2><p class="w-sub">One mark for each of the ' + CO.length + ' callouts since ' + dLong(D.meta.opened) + ', at the hour it came in. ' + whyBtn('dx-ooh', '<b>' + ooh + '</b>') + ' came outside working hours.</p></div><div class="pv-filter" role="group" aria-label="Which callouts to show">' + [['all', 'All', CO.length], ['ooh', 'Out of hours', ooh], ['day', 'Working hours', CO.length - ooh]].map(function (f, i) { return '<button type="button" data-cof="' + f[0] + '" aria-pressed="' + (i === 0) + '">' + f[1] + '<b class="tnum">' + f[2] + '</b></button>'; }).join('') + '</div></div>' +
      '<div class="dx-sky" id="dxTl"></div><ol class="dx-list" id="dxRecent"></ol><button type="button" class="w-btn dx-long" id="dxLong">Show all</button></section></div>';
  var alive = true, map = null, flat = null, ready = false, state = { pick: null }, tagEls = {}, dark = -1;

  /* ----- every callout so far: across is the day, down is the hour, and the ground behind is how light it was ----- */
  var cof = 'all', keep = function (co) { return cof === 'all' || (cof === 'ooh') === !!co.outOfHours; }, day0 = D.meta.openedDay, span = Math.max(1, TODAY - day0 + 1);
  var long = false; $('#dxLong').addEventListener('click', function () { long = !long; drawRecent(); if (!long) $('#dxRecent').scrollIntoView({ block: 'start' }); });
  function drawRecent() {
    var some = CO.filter(keep).length; $('#dxLong').hidden = some <= 8; $('#dxLong').textContent = long ? 'Show the last 8' : 'Show all ' + some;
    $('#dxRecent').innerHTML = CO.slice().reverse().filter(keep).map(function (co, i) { var a = D.assetById[co.assetId], c = D.clientById[co.clientId], f = D.staff.filter(function (s) { return s.id === co.fitter; })[0]; return '<li' + (i >= 8 && !long ? ' hidden' : '') + '><a href="#/triage?v=' + a.id + '"><span class="tnum">' + dShort(co.date) + ', ' + co.time + '</span>' + plate(a) + '<span class="nx-p">' + esc(co.problem) + (co.harvest ? ', harvest waiting' : '') + '<small>' + esc(c.name) + ', ' + esc(c.town) + '</small></span><span class="dx-h">' + (co.outOfHours ? 'Out of hours' : 'Working hours') + '<small>' + esc(f ? f.name : '') + ', ' + esc(co.bookar) + '</small></span></a></li>'; }).join('') || '<li>No callouts of this kind yet.</li>';
    var ticks = ''; for (var d = day0; d <= TODAY; d += 7) ticks += '<span style="left:' + ((d - day0 + 0.5) / span * 100).toFixed(2) + '%">' + dShort(U.iso(d)) + '</span>';
    $('#dxTl').innerHTML = '<div class="dx-sk" style="--rise:' + (sun.rise / 14.4).toFixed(1) + '%;--set:' + (sun.set / 14.4).toFixed(1) + '%" role="img" aria-label="' + CO.length + ' callouts by day and hour"><i class="wk"></i>' + CO.map(function (co) { var m = +co.time.slice(0, 2) * 60 + +co.time.slice(3); return '<i class="dx-tl-mark' + (co.outOfHours ? ' ooh' : '') + (keep(co) ? '' : ' dim') + '" style="left:' + ((co.day - day0 + 0.5) / span * 100).toFixed(2) + '%;top:' + (m / 14.4).toFixed(2) + '%" title="' + esc(dShort(co.date) + ', ' + co.time + ': ' + co.problem + ', ' + D.clientById[co.clientId].town) + '"></i>'; }).join('') + '<b style="top:' + (7 / 24 * 100) + '%">07:00</b><b style="top:' + (16 / 24 * 100) + '%">16:00</b></div><div class="dx-sx" aria-hidden="true">' + ticks + '</div>';
  }
  function tyresOf(a) { return a.tyreIds.map(function (id) { return D.tyreById[id]; }); }

  function decide() {
    var a = D.assetById[TRI.asset], c = D.clientById[a.clientId], dk = c.districtKey, dr = DRIVE.districts[dk], fa = FC.asset(a.id);
    var ty = TRI.tyre && D.tyreById[TRI.tyre] && D.tyreById[TRI.tyre].assetId === a.id ? D.tyreById[TRI.tyre] : null;
    var hh = +TRI.time.slice(0, 2), tm = hh * 60 + +TRI.time.slice(3), night = hh >= 20 || hh < 6, dayN = U.day(TRI.date), open = inHours(dayN, hh), farm = a.cls === 'AGRI';
    var opensDay = nextOpening(dayN, hh), opensTxt = (opensDay === dayN ? 'today' : opensDay === dayN + 1 ? 'tomorrow' : DAYS[U.dow(opensDay)]) + ' at 07:00';
    $('#trCrop').innerHTML = farm ? '<p class="dx-l" id="dxCropL">Is a harvest or silage job waiting?</p><div class="dx-two" role="group" aria-labelledby="dxCropL"><button type="button" data-crop="yes" aria-pressed="' + (TRI.crop === 'yes') + '">Yes, crop waiting</button><button type="button" data-crop="no" aria-pressed="' + (TRI.crop === 'no') + '">No</button></div>' : '';
    $all('[data-qt]', el).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-qt') === TRI.time && U.iso(TODAY + +b.getAttribute('data-qd')) === TRI.date)); });
    var hard = [], why2 = [], verdict;
    if (TRI.where === 'unsafe') hard.push('Stopped in a live lane or unsafe place: go now. Tell the driver to get everyone out behind the barrier and call 999 if it is a danger to traffic.');
    if (TRI.problem === 'Wheel nut concern') hard.push('Wheel nut concern: the vehicle must not move until the wheel is checked and re-torqued.');
    if (TRI.problem === 'Tyre blown' && a.cls === 'HGV') hard.push('Blown tyre on an HGV: it cannot be driven on. A twin may hide damage to its partner.');
    if (TRI.problem === 'Sidewall bulge or damage') hard.push('Sidewall bulge: risk of sudden failure. Do not drive until checked.');
    if (TRI.problem === 'Tyre off the rim') hard.push('Tyre off the rim: the vehicle cannot be moved on it, and a loaded trailer may be blocking a road or gateway.');
    if (ty && ty.role === 'steer' && /Puncture|blown|bulge|rim/.test(TRI.problem)) hard.push('Steer tyre (' + ty.posLabel.toLowerCase() + '): steering can be lost if it fails. The vehicle stays where it is.');
    var runIdx = -1; PLAN.get().runs.forEach(function (r, i) { if (r.seq.indexOf(dk) >= 0) runIdx = i; });
    var harvest = farm && TRI.crop === 'yes';
    if (hard.length) verdict = 'now';
    else {
      if (TRI.problem === 'Low pressure warning' || TRI.problem === 'Vibration or noise') why2.push('Problem can usually wait if the vehicle is parked safely and not moved');
      if (TRI.problem === 'Puncture, tyre deflating') why2.push(TRI.loaded === 'yes' ? 'Loaded and deflating: the load may be time-critical' : 'Empty and parked safely: the tyre can be changed in daylight');
      if (harvest) why2.push('Harvest or silage under way: the crop, the trailer team and the weather window are all waiting on this machine');
      if (dr) why2.push(driveTxt(dk) + ' each way from Invergordon' + (night && dr.min > 75 ? ': a long night drive on Highland roads' : ''));
      if (open && runIdx >= 0) why2.push('On ' + (TRI.date === U.iso(CLOCK.opsDay) ? CLOCK.poss : 'the') + ' ' + PLAN.get().runs[runIdx].zoneName + ' run: that van can add it');
      else if (runIdx >= 0) why2.push('On the next planned ' + PLAN.get().runs[runIdx].zoneName + ' run: no extra trip needed');
      var urgent = (TRI.problem === 'Puncture, tyre deflating' && TRI.loaded === 'yes') || TRI.problem === 'Tyre blown' || harvest;
      verdict = urgent && !(night && dr && dr.min > 120 && !harvest) ? 'now' : 'morning';
      if (urgent && verdict === 'morning') why2.push('Urgent, but over 2 hours away at night: first van out ' + opensTxt + ', driver to stay with the vehicle somewhere safe');
      if (!urgent && open) { verdict = 'now'; why2.unshift('It can wait, but the workshop is open: no out-of-hours cost, so fit it in today'); }
    }
    var cost = ASSUME.callout + (dr ? dr.mi * 2 / ASSUME.mpg * 4.546 * ASSUME.fuel : 0);
    why('dx-cost', 'Callout cost', '<p>Callout charge ' + fmtGBP(ASSUME.callout) + ' plus fuel for ' + (dr ? dr.mi * 2 : 0) + ' miles there and back at ' + ASSUME.mpg + ' mpg and ' + fmtGBP(ASSUME.fuel * 100) + 'p a litre. Change these under Assumptions.</p>');
    var today = TRI.date === U.iso(CLOCK.opsDay), canMatch = open && today && MIDX[dk] !== undefined && verdict === 'now', call = { id: 'C-' + TRI.time.replace(':', ''), asset: a, clientId: a.clientId, district: dk, problem: TRI.problem, where: (TRI.where === 'unsafe' ? 'Live lane' : 'Safe place') + ', ' + (TRI.loaded === 'yes' ? 'loaded' : 'empty') };
    var S = canMatch ? OPS.suggest(call, tm) : [], sent = sentCallRaw(), isSent = !!(sent && sent.assetId === a.id && sent.at === tm && today), sig = SIGNAL.data ? SIGNAL.verdict(SIGNAL.near(a.lon, a.lat, 0.8)) : null;
    if (!S.some(function (x) { return x.v.id === state.pick; })) state.pick = S[0] ? S[0].v.id : null; if (isSent) state.pick = sent.van;
    state = { a: a, call: call, S: S, tm: tm, verdict: verdict, open: open, today: today, opensTxt: opensTxt, dr: dr, ty: ty, sent: isSent ? sent : null, pick: state.pick, hv: null, hard: hard.length > 0 };
    var x = S.filter(function (k) { return k.v.id === state.pick; })[0], oc = onCallFitter(dayN), leave = verdict === 'now' ? tm : 7 * 60, arrive = leave + (dr ? dr.min : 0);
    var need = ty ? [ty.size] : Object.keys(tyresOf(a).reduce(function (m, t) { m[t.size] = 1; return m; }, {})), first = function (n2) { return esc(n2.split(' ')[0]); };
    $('#dxH').textContent = 'A call from ' + c.town + '.';
    $('#dxWho').innerHTML = esc(c.name) + ', ' + esc(a.ident) + '. ' + esc(a.typeLabel) + (dr ? ', ' + dr.mi + ' miles from Invergordon' : '') + '.';
    $('#dxAt').textContent = TRI.time; $('#dxHour').value = tm; $('#dxHour').setAttribute('aria-valuetext', TRI.time + ', ' + (open ? 'workshop open' : 'out of hours')); $('.dx-dt', el).style.setProperty('--at', (tm / 14.4).toFixed(2) + '%');
    var ans = '<p class="dxv-k" data-sev="' + (hard.length ? 'red' : '') + '">' + (hard.length ? 'Safety rule applies' : open ? 'Workshop open' : 'Out of hours') + '</p><h2 class="dxv-v">' + (verdict === 'now' ? 'Go now.' : 'First thing ' + (opensDay === dayN ? 'today' : opensDay === dayN + 1 ? 'tomorrow' : DAYS[U.dow(opensDay)]) + '.') + '</h2><p class="dxv-why">' + esc(hard[0] || why2[0] || '') + '</p>';
    if (isSent) {
      var sv = OPS.get().vans.filter(function (k) { return k.id === sent.van; })[0], cj = sv && sv.jobs.filter(function (j) { return j.kind === 'callout'; })[0];
      ans += '<div class="dx-sent" role="status"><p class="w-fig dx-big">' + (cj ? hm(cj.start) : 'Sent') + '</p><p class="dx-bigl"><b>' + esc(sv ? sv.name : 'Van') + ' is on its way.</b> On Live Operations and on ' + (sv ? first(sv.fitter.name) + '\'s' : 'the technician\'s') + ' tablet now.</p><a class="w-go" href="#/map">Watch it on Live Operations</a><div class="w-row"><a class="w-link" href="#/inspect?f=' + (sv ? sv.fitter.id : '') + '">Open the tablet</a><button type="button" class="w-link" id="dxUndo">Undo</button></div></div>';
    } else if (x) {
      ans += '<p class="w-fig dx-big">' + hm(x.arrive) + '</p><p class="dx-bigl"><b>' + esc(x.v.name) + ', ' + esc(x.v.fitter.name) + '.</b> ' + esc(x.why.charAt(0).toUpperCase() + x.why.slice(1)) + '.' + (x.alsoDue ? ' Its tyre check due later today is done at the same visit.' : '') + (x.deferred.length ? ' ' + x.deferred.length + ' planned ' + plural(x.deferred.length, 'stop moves', 'stops move') + ' to tomorrow.' : '') + '</p>' +
        '<div class="dx-vans" id="dxVans" role="group" aria-label="Vans, soonest first"><h3 class="sr-only" id="dxMatchH">Van matching</h3>' + S.map(function (k) { return '<button type="button" class="dxc' + (k.best ? ' is-best' : '') + '" data-van="' + k.v.id + '" aria-pressed="' + (k.v.id === state.pick) + '"><span>' + esc(k.v.name) + (k.best ? '<em>Best</em>' : '') + '</span><span>' + durShort(k.drive) + ' drive</span><b class="dxc-at tnum">' + hm(k.arrive) + '</b></button>'; }).join('') + '</div>' +
        '<button type="button" class="w-go" id="dxGo" data-send="' + x.v.id + '">Send ' + esc(x.v.name) + '</button>';
    } else {
      ans += '<p class="w-fig dx-big">' + hm(arrive) + '</p><p class="dx-bigl"><b id="dxMatchH">' + (verdict === 'now' && !open ? 'On-call technician' : 'First van out') + '.</b> ' + (verdict === 'now' && !open ? esc(oc.name) + ' leaves Invergordon at ' + hm(leave) + (dr ? ', ' + driveTxt(dk) + ' away.' : '.') : 'Leaves at 07:00' + (opensDay === dayN + 1 ? ' tomorrow' : opensDay === dayN ? ' today' : '') + (dr ? ', ' + driveTxt(dk) + ' away' : '') + '. The driver stays with the vehicle somewhere safe.') + '</p>' +
        '<button type="button" class="w-go" id="dxGo" data-book="1">' + (verdict === 'now' && !open ? 'Call out ' + first(oc.name) : 'Book for ' + esc(opensTxt)) + '</button>';
    }
    var rest = hard.slice(1).concat(hard.length ? why2 : why2.slice(1));
    ans += '<p class="dx-note" id="dxFoot">' + whyBtn('dx-cost', fmtGBP(cost)) + ' for the callout. Put ' + need.map(esc).join(' and ') + ' on the van.</p><details class="dx-det"><summary>Why, and what to expect</summary><div>' + (rest.length ? '<ul>' + rest.map(function (t) { return '<li>' + esc(t) + '.</li>'; }).join('').replace(/\.\./g, '.') + '</ul>' : '') +
      '<ul><li>Risk score ' + fa.score + ' of 100. ' + esc(fa.why[0] || 'No open issues') + '.</li><li>Signal at the vehicle: ' + (sig ? esc(sig.level === 'good' ? 'good 4G' : sig.level === 'one' ? 'weak, one network' : sig.level === 'none' ? 'no usable 4G, the tablet works offline' : 'not measured') : 'checking') + ' (Ofcom drive tests, 2024).</li><li>Van positions come from the day\'s planned runs. Live tracking is not connected.</li></ul><button type="button" class="w-link" id="trBook">Create the job in Bookar</button></div></details>';
    var vb = $('#dxVerdict'), was = $('.dx-det', vb), wasOpen = was && was.open; vb.setAttribute('data-sev', hard.length ? 'red' : verdict === 'now' ? 'amber' : 'calm'); vb.innerHTML = ans; if (wasOpen) $('.dx-det', vb).open = true;
    light(); drawWays(); tagSoon();
  }

  /* ----- the land ----- */
  var wide = function () { return innerWidth >= 1000; };
  function light() { var k = darkAt(state.tm); $('.dx-scene', el).style.setProperty('--dark', k.toFixed(3)); if (map && ready && Math.abs(k - dark) > 0.01) { dark = k; landDark(map, k); } }
  function shown() { return state.S.filter(function (x) { return x.v.id === (state.hv || state.pick); })[0]; }
  function roadOf(x) { if (x) return wayCoords(x); return state.dr ? LEGS.part('BASE', districtOf(state.a), 0, 1) : null; }
  function drawWays() {
    if (flat) flat.redraw(); if (!map || !ready) return;
    var hot = shown(), f = [], add = function (k, c) { if (c && c.length > 1) f.push({ type: 'Feature', properties: { k: k }, geometry: { type: 'LineString', coordinates: c } }); };
    if (state.verdict === 'now' || !state.S.length) { state.S.forEach(function (x) { if (x !== hot && !state.sent) add('o', wayCoords(x)); }); add(state.verdict === 'now' ? 'go' : 'o', roadOf(hot)); }
    map.getSource('way').setData({ type: 'FeatureCollection', features: f });
    var town = D.clientById[state.a.clientId].town; if (drawWays.t !== town) { drawWays.t = town; map.setFilter('towns', ['all', ['!=', ['get', 'name'], town], ['<=', ['get', 'rank'], ['step', ['zoom'], 1, 9, 2]]]); }
    map.getSource('callpt').setData({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [state.a.lon, state.a.lat] } }] });
  }
  /* the vehicle in the middle of the clear part of the picture, with the road to it in view */
  function view(ms) {
    var a = state.a, hot = shown(), line = roadOf(hot) || [[D.base.lon, D.base.lat], [a.lon, a.lat]], pts = line.concat([[a.lon, a.lat]]);
    var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; }), box = $('#dxMap'), W = box.clientWidth, H = box.clientHeight, pd = wide() ? { left: 540, right: 520, top: 200, bottom: 200 } : { left: 40, right: 40, top: 150, bottom: 60 };
    var tight = wide() && W < 1500; if (tight) { pd.left = 510; pd.right = 470; }
    if (flat) { /* the drawn map has no padding of its own: ask for a wider box, so the road lands in the clear part */
      var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys), sq = Math.cos((y0 + y1) / 2 * Math.PI / 180), k = Math.max((x1 - x0) / (W - pd.left - pd.right - 40), (y1 - y0) / sq / (H - pd.top - pd.bottom - 40), 0.0006), mx = pd.left + (W - pd.left - pd.right) / 2, my = pd.top + (H - pd.top - pd.bottom) / 2;
      flat.fitBounds([[(x0 + x1) / 2 - mx * k, (y0 + y1) / 2 - (H - my) * k * sq], [(x0 + x1) / 2 + (W - mx) * k, (y0 + y1) / 2 + my * k * sq]], 0); return;
    }
    if (!map) return;
    var kx = (W - pd.left - pd.right) / Math.max(0.02, (Math.max.apply(null, xs) - Math.min.apply(null, xs)) * 1.42), ky = (H - pd.top - pd.bottom) / Math.max(0.02, (Math.max.apply(null, ys) - Math.min.apply(null, ys)) * 2.0), z = Math.max(wide() && !tight ? 7.1 : 6.2, Math.min(10.6, Math.log2(Math.min(kx, ky) * 360 / 512) + (!wide() ? 0.05 : !tight ? 0.35 : W < 1360 ? 0 : 0.25)));
    map.easeTo({ center: [(Math.max.apply(null, xs) + Math.min.apply(null, xs)) / 2, (Math.max.apply(null, ys) + Math.min.apply(null, ys)) / 2], zoom: z, pitch: 56, bearing: 0, offset: [(pd.left - pd.right) / 2 + (!tight ? 0 : W < 1360 ? 52 : -24), (pd.top - pd.bottom) / 2 + 24], duration: REDUCED ? 0 : ms === undefined ? 1400 : ms });
  }
  function start() {
    var host = $('#dxMap'); if (!webglOK() || store('cairn-mapengine') === 'canvas') { goFlat(); return; }
    loadMapLibre().then(function (ml) {
      if (!alive) return; registerMapProtocols(ml); var geo = mapGeo(); geo.cairns = cairnGeo();
      try { map = new ml.Map({ container: host, style: buildStyle(geo), attributionControl: { compact: true }, center: [state.a.lon, state.a.lat], zoom: 8.4, pitch: 56, maxPitch: 72, maxZoom: 15, minZoom: 5.8, maxBounds: [[-9.5, 55.4], [-0.5, 60.2]], fadeDuration: 0, scrollZoom: false, pixelRatio: Math.min(window.devicePixelRatio || 1, wide() ? 2 : 1.6) }); } catch { goFlat(); return; }
      map.getCanvas().addEventListener('webglcontextlost', function () { if (alive) goFlat(); });
      map.on('styleimagemissing', function () {});
      map.on('load', function () {
        if (!alive) return; addImages(map, geo); addShields(map); useStreetPacks(map); ready = true;
        ['asset', 'asset-halo', 'cairns', 'cairn-foot'].forEach(function (id) { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none'); });
        if (map.getLayer('coast')) map.setPaintProperty('coast', 'line-opacity', 0.25);
        var M = map, due = 0, again = function () { due = 0; if (alive && map === M && M.getLayer('land-day')) M.setPaintProperty('land-day', 'raster-fade-duration', 0); }, soon = function () { if (!due) due = setTimeout(again, 120); };
        M.on('sourcedata', function (e) { if (e.sourceId === 'landd' && e.tile) soon(); }); M.on('moveend', soon); M.on('render', tagSoon);
        tryTerrain(map); dark = -1; light(); drawWays(); view(0); var at = $('.maplibregl-ctrl-attrib', el); if (at) at.classList.remove('maplibregl-compact-show'); host.classList.add('is-on');
      });
    }).catch(function () { if (alive) goFlat(); });
  }
  /* no graphics, or no signal on a first visit: the drawn map from the same roads */
  function goFlat() {
    if (map) { var old = map; map = null; ready = false; try { old.remove(); } catch {} } var host = $('#dxMap'); if (!host || flat) return; host.innerHTML = ''; host.classList.add('is-on');
    flat = FlatMap(host, { center: [state.a.lon, state.a.lat], zoom: 8, land: mapGeo().land,
      overlay: function (ctx, px) {
        var ln = roadOf(shown()), r = px(state.a.lon, state.a.lat), b = px(D.base.lon, D.base.lat); state.px = px;
        if (ln) { ctx.lineJoin = ctx.lineCap = 'round'; [[12, 0.22], [4, 1]].forEach(function (s2) { ctx.strokeStyle = state.verdict === 'now' ? '#FF2B40' : '#FFFFFF'; ctx.globalAlpha = s2[1]; ctx.lineWidth = s2[0]; ctx.beginPath(); ln.forEach(function (c2, i) { var p = px(c2[0], c2[1]); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.stroke(); }); ctx.globalAlpha = 1; }
        ctx.fillStyle = '#fff'; ctx.fillRect(b[0] - 5, b[1] - 5, 10, 10); ctx.fillStyle = '#E11D33'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(r[0], r[1], 9, 0, 7); ctx.fill(); ctx.stroke(); tagSoon();
      }, labels: function () {} });
    view(0);
  }
  /* names on the land: the vehicle, and every van with the time it could be there */
  var tagQ = 0; function tagSoon() { if (!tagQ && alive) tagQ = requestAnimationFrame(tags); }
  function tags() {
    tagQ = 0; var box = $('#dxTags'); if (!alive || !box || !state.a || !(map && ready || flat && state.px)) return;
    var at = function (lon, lat) { if (map) { var p = map.project([lon, lat]); return [p.x, p.y]; } return state.px(lon, lat); }, W = box.clientWidth, H = box.clientHeight, svg = '', busy = [], list = [], seen = {};
    list.push({ id: 'call', c: 'dx-tc', p: at(state.a.lon, state.a.lat), h: '<b>' + esc(state.a.ident) + '</b><span>' + esc(TRI.problem.split(',')[0]) + '</span>' });
    state.S.forEach(function (x) { var q = OPS.vanAt(x.v, Math.min(state.tm, x.leave)); list.push({ id: x.v.id, c: 'dx-tv', hot: x.v.id === (state.hv || state.pick), p: at(q.lon, q.lat), h: '<span>' + esc(x.v.name) + '</span><b>' + hm(x.arrive) + '</b>' }); });
    list.push({ id: 'base', c: 'dx-tb', p: at(D.base.lon, D.base.lat), h: '<span>HTS, Invergordon</span>' });
    var L = wide() ? railW() + 396 : 0, R = wide() ? W - 440 : W; $all('.dx-top h1, .dx-top p', el).forEach(function (e) { var r = e.getBoundingClientRect(), b0 = box.getBoundingClientRect(); busy.push([r.left - b0.left, r.top - b0.top, r.width, r.height]); }); list.forEach(function (o) { busy.push([o.p[0] - 10, o.p[1] - 10, 20, 20]); });
    list.forEach(function (o) {
      var b = tagEls[o.id]; if (!b) { b = tagEls[o.id] = document.createElement(o.c === 'dx-tv' ? 'button' : 'div'); b.className = 'dx-t ' + o.c; if (o.c === 'dx-tv') { b.type = 'button'; b.setAttribute('data-vt', o.id); } box.appendChild(b); }
      if (b._h !== o.h) { b._h = o.h; b.innerHTML = o.h; } b.hidden = false; b.classList.toggle('hot', !!o.hot); var w = b.offsetWidth, h = b.offsetHeight, x = o.p[0], y = o.p[1], put = null;
      if (x < 4 || x > W - 4 || y < 60 || y > H - 20) { b.hidden = true; return; } seen[o.id] = 1;
      [[26, -h - 22], [-26 - w, -h - 22], [26, 22], [-26 - w, 22], [30, -h / 2], [-30 - w, -h / 2], [26, -h - 64], [-26 - w, 60]].some(function (s2) { var X = x + s2[0], Y = y + s2[1]; if (X < L + 8 || X + w > R - 8 || Y < 64 || Y + h > H - (wide() ? 160 : 10) || busy.some(function (q) { return X < q[0] + q[2] + 6 && X + w + 6 > q[0] && Y < q[1] + q[3] + 6 && Y + h + 6 > q[1]; })) return false; put = [X, Y]; return true; });
      if (!put) { b.hidden = true; } else { busy.push([put[0], put[1], w, h]); b.style.transform = 'translate(' + Math.round(put[0]) + 'px,' + Math.round(put[1]) + 'px)'; var ex = put[0] > x ? put[0] : put[0] + w; svg += '<path' + (o.hot || o.id === 'call' ? ' class="hot"' : '') + ' d="M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'L' + ((x + ex) / 2).toFixed(1) + ' ' + (put[1] + h / 2).toFixed(1) + 'H' + ex.toFixed(1) + '"/>'; }
      if (o.id !== 'call') svg += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (o.hot ? 6.5 : 5) + '"' + (o.hot ? ' class="hot"' : '') + '/>'; else svg += '<circle class="pin" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3"/>';
    });
    Object.keys(tagEls).forEach(function (id) { if (!seen[id]) tagEls[id].hidden = true; }); $('svg', box).innerHTML = svg;
  }

  /* ----- answers and controls ----- */
  function tyreList() { var a = D.assetById[TRI.asset]; $('#dxTyre').innerHTML = '<option value="">Not sure yet</option>' + tyresOf(a).map(function (t) { return '<option value="' + t.id + '"' + (t.id === TRI.tyre ? ' selected' : '') + '>' + esc(t.posLabel) + ', ' + esc(t.size) + '</option>'; }).join(''); }
  function pickVan(id, move) { state.pick = id; decide(); if (move) view(); }
  function hover(id) { if (state.hv === id) return; state.hv = id; $all('.dxc[data-van]', el).forEach(function (c) { c.classList.toggle('is-hover', c.getAttribute('data-van') === id); }); drawWays(); tagSoon(); }
  el.addEventListener('pointerover', function (e) { var c = e.target.closest('.dxc[data-van]'); if (c && e.pointerType !== 'touch') hover(c.getAttribute('data-van')); });
  el.addEventListener('pointerout', function (e) { var c = e.target.closest('.dxc[data-van]'); if (c && !c.contains(e.relatedTarget)) hover(null); });
  el.addEventListener('click', function (e) {
    var b, press = function (attr) { $all('[' + attr + ']', el).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); };
    if ((b = e.target.closest('[data-pb]'))) { TRI.problem = b.getAttribute('data-pb'); press('data-pb'); decide(); }
    else if ((b = e.target.closest('[data-where]'))) { TRI.where = b.getAttribute('data-where'); press('data-where'); decide(); }
    else if ((b = e.target.closest('[data-ld]'))) { TRI.loaded = b.getAttribute('data-ld'); press('data-ld'); decide(); }
    else if ((b = e.target.closest('[data-crop]'))) { TRI.crop = b.getAttribute('data-crop'); decide(); }
    else if ((b = e.target.closest('[data-qt]'))) { TRI.set = b.textContent.indexOf('Now') !== 0; TRI.time = b.getAttribute('data-qt'); TRI.date = U.iso(TODAY + +b.getAttribute('data-qd')); $('#trDate').value = TRI.date; decide(); view(); }
    else if ((b = e.target.closest('.dxc[data-van], [data-vt]'))) { var id = b.getAttribute('data-van') || b.getAttribute('data-vt'); if (!state.sent) { pickVan(id, true); var nb = $('.dxc[data-van="' + id + '"]', el); if (nb && b.classList.contains('dxc')) nb.focus({ preventScroll: true }); } }
    else if ((b = e.target.closest('[data-send]'))) { TRI.set = true; sendCall({ id: state.call.id, assetId: state.a.id, problem: TRI.problem + (state.ty ? ', ' + state.ty.posLabel.toLowerCase() : ''), where: state.call.where, tyreId: state.ty ? state.ty.id : null, at: state.tm, van: b.getAttribute('data-send') }); decide(); }
    else if (e.target.closest('#dxUndo')) { clearSentCall(); state.pick = null; decide(); }
    else if ((b = e.target.closest('[data-book], #trBook'))) { b.disabled = true; b.textContent = 'Job drafted for Bookar'; $('#dxFoot').textContent = 'Callout job drafted for Bookar: ' + state.a.ident + ', ' + TRI.problem.toLowerCase() + ', ' + (state.verdict === 'now' ? 'go now' : 'first thing ' + state.opensTxt) + '. Live sync to be confirmed with Bookar.'; }
    else if ((b = e.target.closest('[data-cof]'))) { cof = b.getAttribute('data-cof'); press('data-cof'); drawRecent(); }
  });
  $('.dx-ask .dx-det', el).addEventListener('toggle', function () { TRI.more = this.open; });
  $('#trAsset').addEventListener('change', function (e) { TRI.asset = e.target.value; TRI.tyre = null; state.pick = null; tyreList(); decide(); view(); });
  $('#dxTyre').addEventListener('change', function (e) { TRI.tyre = e.target.value || null; decide(); });
  $('#trDate').addEventListener('change', function (e) { TRI.date = e.target.value || D.meta.today; TRI.set = true; decide(); });
  /* drag the hour: the light moves with your thumb, the answer follows on the next frame */
  var hq = 0; $('#dxHour').addEventListener('input', function (e) { TRI.set = true; TRI.time = hm(+e.target.value); $('#dxAt').textContent = TRI.time; if (!hq) hq = requestAnimationFrame(function () { hq = 0; if (alive) decide(); }); });
  var onSize = function () { tagSoon(); }; addEventListener('resize', onSize);
  LEAVE = function () { alive = false; removeEventListener('resize', onSize); if (flat) flat.destroy(); if (map) { try { map.remove(); } catch {} map = null; } };
  drawRecent(); tyreList(); decide(); start();
  LEGS.load().then(function () { if (alive) { decide(); view(900); } }).catch(function () {});
  if (!SIGNAL.data) SIGNAL.load().then(function () { if (alive) decide(); }).catch(function () {});
};
