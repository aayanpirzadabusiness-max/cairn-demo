/* ======================================================================
   VIEW: Callout triage
   Fixed safety rules decide first; then distance, risk and tomorrow's runs.
   ====================================================================== */
var TRI = { asset: null, problem: 'Puncture, tyre deflating', where: 'safe', loaded: 'yes', time: null, date: null, crop: 'yes', tyre: null };
var PROBLEMS = ['Puncture, tyre deflating', 'Tyre blown', 'Tyre off the rim', 'Sidewall bulge or damage', 'Low pressure warning', 'Vibration or noise', 'Wheel nut concern'];
VIEWS.triage = function (el, q) {
  if (q && q.v && D.assetById[q.v]) { TRI.asset = q.v; TRI.tyre = null; }
  var far = D.assets.filter(function (a) { return a.cls === 'HGV'; }).sort(function (x, y) { var dx = DRIVE.districts[districtOf(x)], dy = DRIVE.districts[districtOf(y)]; return (dy ? dy.min : 0) - (dx ? dx.min : 0); });
  if (!TRI.asset) TRI.asset = far[3].id;
  /* the form opens on the real time; once a time is chosen it stays */
  if (!TRI.set) { TRI.date = D.meta.today; TRI.time = hm(CLOCK.min); }
  /* now, a working-hours time when the vans are not out, and the evening and night still to come */
  function quickTimes() {
    var L = [[CLOCK.min, 0, 'Now']];
    if (!CLOCK.live) L.push([SHOW_AT, CLOCK.opsDay - TODAY, CLOCK.opsDay === TODAY ? 'Working hours' : dayName(CLOCK.opsDay).slice(0, 3)]);
    [[18 * 60 + 30, 'This evening'], [22 * 60 + 40, 'Tonight']].forEach(function (x) { if (x[0] > CLOCK.min) L.push([x[0], 0, x[1]]); });
    return L.map(function (x) { return '<button class="chip" data-qt="' + hm(x[0]) + '" data-qd="' + x[1] + '" aria-pressed="' + (TRI.time === hm(x[0]) && TRI.date === U.iso(TODAY + x[1])) + '">' + x[2] + ', ' + hm(x[0]) + '</button>'; }).join('');
  }
  /* the call keeps the time it opened with; the Now button follows the clock */
  CLOCK.on = function () {
    var dq = $('.dx-quick', el); if (dq && !dq.contains(document.activeElement)) dq.innerHTML = quickTimes();
  };
  var opts = D.assets.slice().sort(function (x, y) { return (D.clientById[x.clientId].name + x.ident).localeCompare(D.clientById[y.clientId].name + y.ident); });
  var days = []; for (var dd = 0; dd < 7; dd++) days.push(U.iso(TODAY + dd));
  var dayLabel = function (iso, i) { return (i === 0 ? 'Today, ' : i === 1 ? 'Tomorrow, ' : '') + DAYS[U.dow(U.day(iso))] + ' ' + dShort(iso); };
  /* the callout record so far: every callout since HTS opened */
  var CO = D.callouts, ooh = CO.filter(function (c) { return c.outOfHours; }).length;
  var dmins = CO.map(function (c) { var d = DRIVE.districts[D.clientById[c.clientId].districtKey]; return d ? d.min : null; }).filter(function (x) { return x !== null; }).sort(function (x, y) { return x - y; });
  var med = dmins.length ? dmins[Math.floor(dmins.length / 2)] : 0, onCall = onCallFitter(TODAY);
  why('dx-n', 'Callouts since opening', '<p>Every emergency callout logged since HTS opened on ' + dLong(D.meta.opened) + ': ' + CO.length + ' in the sample data.</p>');
  why('dx-ooh', 'Out of hours', '<p>' + ooh + ' of ' + CO.length + ' callouts came in outside 07:00 to 16:00, Monday to Friday.</p>');
  why('dx-med', 'Typical drive to a callout', '<p>The middle value of the drive time from Invergordon to each callout, on real roads: ' + driveTxtMin(med) + '.</p>');
  el.innerHTML =
    '<div class="ws dx"><div class="dx-grid scene">' +
    '<header class="ws-head dx-top"><div><h1>Callout Dispatch</h1><p class="ws-ctx"><span>The 24/7 callout line. Workshop open Monday to Friday, 07:00 to 16:00</span></p>' +
      /* the record so far, as one line under the title: the call in hand leads the screen */
      '<p class="statline" aria-label="Callouts so far"><span><b>' + whyBtn('dx-n', String(CO.length)) + '</b> callouts since ' + dShort(D.meta.opened) + '</span>' +
        '<span><b>' + whyBtn('dx-ooh', Math.round(ooh / Math.max(1, CO.length) * 100) + '%') + '</b> out of hours (' + ooh + ' of ' + CO.length + ')</span>' +
        '<span>typical drive <b>' + whyBtn('dx-med', driveTxtMin(med)) + '</b> on real roads</span>' +
        (inHours(TODAY, Math.floor(CLOCK.min / 60)) ? '<span><b>' + VANS.count + ' of 4</b> vans out, positions simulated</span>' : '<span><b>workshop closed</b>, the on-call technician covers</span>') +
        '<span>on call tonight: <b>' + esc(onCall.name.split(' ')[0]) + '</b>, ' + esc((onCall.role || 'Fitter').toLowerCase()) + '</span></p>' +
      (TRI.reported && TRI.reported.asset === TRI.asset ? '<p class="dx-rep">' + statusWord('amber', 'Reported from the Fleet Portal') + '<span>' + esc(TRI.reported.by) + ', ' + esc(TRI.reported.client) + ', at ' + esc(TRI.reported.at) + '. Location given: ' + esc(TRI.reported.where) + '</span></p>' : '') + '</div>' +
      '<div class="ws-act"><a class="btn small" href="#/map">Live Operations</a></div></header>' +
      '<section class="pane inset dx-in gx" aria-label="The call"><div class="pane-h"><h2>Incident</h2><span class="meta">What the driver tells you</span></div><div class="pane-b">' +
        '<div class="fld"><label class="lab" for="trAsset"><span class="dx-sn" aria-hidden="true">1</span>Vehicle</label><select class="input" id="trAsset">' + opts.map(function (a) { return '<option value="' + a.id + '"' + (a.id === TRI.asset ? ' selected' : '') + '>' + esc(a.ident) + ' · ' + esc(D.clientById[a.clientId].name) + '</option>'; }).join('') + '</select></div>' +
        '<div id="dxAsset"></div>' +
        '<div class="fld"><span class="lab" id="dxPosL"><span class="dx-sn" aria-hidden="true">2</span>Which tyre?</span><div class="dx-axle" id="dxAxle"></div></div>' +
        '<div class="fld"><span class="lab" id="dxFaultL"><span class="dx-sn" aria-hidden="true">3</span>Fault</span><div class="dx-faults" role="group" aria-labelledby="dxFaultL">' + PROBLEMS.map(function (p) { return '<button class="chip" data-pb="' + esc(p) + '" aria-pressed="' + (p === TRI.problem) + '">' + esc(p) + '</button>'; }).join('') + '</div></div>' +
        '<div class="fld-row"><div class="fld"><span class="lab" id="dxWhereL"><span class="dx-sn" aria-hidden="true">4</span>Where is it stopped?</span><div class="seg dx-seg" role="group" aria-labelledby="dxWhereL"><button data-where="safe" aria-pressed="' + (TRI.where === 'safe') + '">Safe place</button><button data-where="unsafe" aria-pressed="' + (TRI.where === 'unsafe') + '">Live lane</button></div></div>' +
          '<div class="fld"><span class="lab" id="dxLoadL"><span class="dx-sn" aria-hidden="true">5</span>Load</span><div class="seg dx-seg" role="group" aria-labelledby="dxLoadL"><button data-ld="yes" aria-pressed="' + (TRI.loaded === 'yes') + '">Loaded</button><button data-ld="no" aria-pressed="' + (TRI.loaded === 'no') + '">Empty</button></div></div></div>' +
        '<div id="trCrop"></div>' +
        '<div class="fld"><span class="lab"><span class="dx-sn" aria-hidden="true">6</span>When did the call come in?</span><div class="fld-row dx-when"><select class="input" id="trDate" aria-label="Day of the call">' + days.map(function (d, i) { return '<option value="' + d + '"' + (d === TRI.date ? ' selected' : '') + '>' + dayLabel(d, i) + '</option>'; }).join('') + '</select>' +
          '<input class="input tnum" id="trTime" inputmode="numeric" autocomplete="off" maxlength="5" aria-label="Time of the call, 24-hour" value="' + TRI.time + '" pattern="[0-2][0-9]:[0-5][0-9]"></div>' +
          '<div class="dx-quick" role="group" aria-label="Quick times">' + quickTimes() + '</div>' +
          '<p class="subtle" id="trHours"></p></div>' +
      '</div></section>' +
      '<div class="dx-out">' +
        '<svg class="tether" id="dxLead" aria-hidden="true"></svg>' +
        '<section class="pane dx-verdict gx" id="dxVerdict" aria-live="polite"></section>' +
        '<section class="pane dx-match" aria-label="Who goes"><div class="pane-h"><h2 id="dxMatchH">Van matching</h2><span class="meta" id="dxMatchM"></span></div>' +
          '<div class="dx-mbody"><div class="dx-map" id="dxMap" role="region" aria-label="Map of the vehicle, the workshop and each van. The van list beside it has the same details."></div><div class="dx-vans" id="dxVans"></div></div>' +
          '<div class="pane-f"><span class="subtle" id="dxFoot">Live van tracking is not connected: positions come from the day\'s planned runs.</span><button class="btn small" id="trBook">Create job in Bookar</button></div>' +
        '</section>' +
      '</div>' +
    '</div>' +
    '<section class="pane dx-recent"><div class="pane-h dx-rh"><h2 id="dxRecH">Recent callouts</h2><div class="seg" role="group" aria-label="Which callouts to show"><button type="button" data-cof="all" aria-pressed="true">All <span class="tnum">' + CO.length + '</span></button><button type="button" data-cof="ooh" aria-pressed="false">Out of hours <span class="tnum">' + ooh + '</span></button><button type="button" data-cof="day" aria-pressed="false">Working hours <span class="tnum">' + (CO.length - ooh) + '</span></button></div><span class="meta">' + CO.length + ' since ' + dLong(D.meta.opened) + ' · from Bookar</span></div>' +
      '<div class="dx-tl" id="dxTl"></div><div class="pane-b flush dx-scroll"><table class="dt"><thead><tr><th>When</th><th>Vehicle</th><th>Client</th><th>Problem</th><th>Hours</th><th>Technician</th><th>Bookar</th></tr></thead><tbody id="dxRecent"></tbody></table></div></section></div>';
  function recentRow(co) { var a = D.assetById[co.assetId], c = D.clientById[co.clientId], f = D.staff.filter(function (s) { return s.id === co.fitter; })[0]; return '<tr data-href="#/triage?v=' + a.id + '" tabindex="0"><td class="num">' + dShort(co.date) + ' ' + co.time + '</td><td>' + plate(a) + '</td><td>' + esc(c.name) + '<span class="dx-town">' + esc(c.town) + '</span></td><td>' + esc(co.problem) + (co.harvest ? ' <span class="tag">Harvest</span>' : '') + '</td><td>' + (co.outOfHours ? 'Out of hours' : 'Working hours') + '</td><td>' + esc(f ? f.name : '') + '</td><td class="num">' + esc(co.bookar) + '</td></tr>'; }
  /* the callout record as a strip: one mark a callout, rings for out of hours, the last four weeks (two on a phone) */
  var cof = 'all';
  function drawRecent() {
    var keep = function (co) { return cof === 'all' || (cof === 'ooh') === !!co.outOfHours; };
    var list = CO.slice().reverse().filter(keep);
    $('#dxRecent').innerHTML = list.length ? list.map(recentRow).join('') : '<tr><td colspan="7" class="subtle">No callouts of this kind yet.</td></tr>';
    var span = window.innerWidth < 700 ? 14 : 28, from = TODAY - span + 1, byDay = {}, inWin = 0;
    CO.forEach(function (co) { if (co.day >= from && co.day <= TODAY) { (byDay[co.day] = byDay[co.day] || []).push(co); inWin++; } });
    var cells = '';
    for (var d = from, k = 0; d <= TODAY; d++, k++) {
      var L = byDay[d] || [], iso = U.iso(d);
      cells += '<div class="dx-tl-d' + (d === TODAY ? ' is-today' : '') + '"' + (L.length ? ' title="' + dShort(iso) + ': ' + L.length + ' ' + plural(L.length, 'callout') + (L.some(function (x) { return x.outOfHours; }) ? ', ' + L.filter(function (x) { return x.outOfHours; }).length + ' out of hours' : '') + '"' : '') + '>' +
        L.map(function (co) { return '<i class="dx-tl-mark' + (co.outOfHours ? ' ooh' : '') + (keep(co) ? '' : ' dim') + '" style="--i:' + k + '"></i>'; }).join('') +
        ((TODAY - d) % 7 === 0 ? '<span class="dx-tl-x">' + dShort(iso) + '</span>' : '') + '</div>';
    }
    $('#dxTl').innerHTML = '<div class="dx-tl-h"><b>Last ' + (span / 7) + ' weeks</b><span class="dx-tl-k"><span><i class="dx-tl-mark"></i>Working hours</span><span><i class="dx-tl-mark ooh"></i>Out of hours</span></span></div>' +
      '<div class="dx-tl-row" role="img" aria-label="' + inWin + ' ' + plural(inWin, 'callout') + ' in the last ' + (span / 7) + ' weeks, shown by day">' + cells + '</div>';
  }

  var fm = null, state = {};
  function tyresOf(a) { return a.tyreIds.map(function (id) { return D.tyreById[id]; }); }
  function lowest(a) {
    var best = null; tyresOf(a).forEach(function (t) { var r = lastReading(t); if (!r) return; var m = Math.min.apply(null, r.tread); if (!best || m < best.mm) best = { mm: m, t: t, date: r.date }; });
    return best;
  }
  function lastVisit(a) { var d = null; tyresOf(a).forEach(function (t) { var r = lastReading(t); if (r && (!d || r.date > d)) d = r.date; }); return d; }
  function drawAsset(a) {
    var c = D.clientById[a.clientId], dk = districtOf(a), dr = DRIVE.districts[dk], fa = FC.asset(a.id), lo = lowest(a), lv = lastVisit(a), lvl = levelOf(a.id);
    var sizes = {}; tyresOf(a).forEach(function (t) { sizes[t.size] = (sizes[t.size] || 0) + 1; });
    var acc = ACCESS[dk];
    $('#dxAsset').innerHTML = '<article class="dx-asset"><div class="dxa-top">' + plate(a) + '<span class="dxa-lvl">' + statusWord(lvl, SPILL[lvl]) + '</span></div>' +
      '<p class="dxa-who"><b>' + esc(c.name) + '</b>' + esc(c.town) + ', ' + esc(c.district || dk) + '</p>' +
      '<dl class="dxa-facts">' +
        '<div><dt>Vehicle</dt><dd>' + esc(a.typeLabel) + '<small>' + esc(a.make) + ', ' + a.year + '</small></dd></div>' +
        '<div><dt>From Invergordon</dt><dd class="tnum">' + (dr ? driveTxt(dk) : 'Not routed') + '<small>' + (dr ? dr.mi + ' miles' + (acc ? ', ' + acc[0] + '% climb nearby' : '') : '') + '</small></dd></div>' +
        '<div><dt>Lowest tread</dt><dd class="tnum">' + (lo ? lo.mm.toFixed(1) + ' mm' : 'No reading yet') + '<small>' + (lo ? esc(lo.t.posLabel) + ', ' + dShort(lo.date) : 'First HTS inspection due') + '</small></dd></div>' +
        '<div><dt>Risk score</dt><dd class="tnum">' + fa.score + '<span class="dxa-of"> of 100</span><small>' + esc(fa.why[0] || 'No open issues') + '</small></dd></div>' +
        '<div><dt>Last inspection</dt><dd class="tnum">' + (lv ? dShort(lv) : 'None yet') + '<small>' + esc(a.interval.label) + '</small></dd></div>' +
        '<div><dt>' + (a.dvsa ? 'Annual test due' : 'Annual test') + '</dt><dd class="tnum">' + (a.dvsa && a.dvsa.nextDue ? dShort(a.dvsa.nextDue) : 'Not tested') + '<small>' + (a.dvsa ? 'DVSA history, sample' : 'Off-road machine') + '</small></dd></div>' +
      '</dl><p class="dxa-sizes"><span class="lab">Tyre sizes</span>' + Object.keys(sizes).map(function (s) { return '<span class="dxa-size">' + sizes[s] + ' × ' + esc(s) + '</span>'; }).join('') + '</p></article>';
    $('#dxAxle').innerHTML = axleDiagram(a, TRI.tyre) + '<p class="subtle dx-pos" id="dxPos">' + (TRI.tyre && D.tyreById[TRI.tyre] ? 'Selected: <b>' + esc(D.tyreById[TRI.tyre].posLabel) + '</b>, ' + esc(D.tyreById[TRI.tyre].size) : 'Tap the tyre the driver reports. Optional, but it tells the technician which size to load.') + '</p>';
  }
  function decide() {
    var a = D.assetById[TRI.asset], c = D.clientById[a.clientId], dk = c.districtKey, dr = DRIVE.districts[dk], fa = FC.asset(a.id);
    var ty = TRI.tyre && D.tyreById[TRI.tyre] && D.tyreById[TRI.tyre].assetId === a.id ? D.tyreById[TRI.tyre] : null;
    var hh = +TRI.time.slice(0, 2), tm = hh * 60 + +TRI.time.slice(3), night = hh >= 20 || hh < 6, dayN = U.day(TRI.date), open = inHours(dayN, hh), farm = a.cls === 'AGRI';
    var opensDay = nextOpening(dayN, hh), opensTxt = (opensDay === dayN ? 'today' : opensDay === dayN + 1 ? 'tomorrow' : DAYS[U.dow(opensDay)]) + ' at 07:00';
    $('#trCrop').innerHTML = farm ? '<div class="fld"><span class="lab" id="dxCropL">Is a harvest or silage job waiting on this machine?</span><div class="seg dx-seg" role="group" aria-labelledby="dxCropL"><button data-crop="yes" aria-pressed="' + (TRI.crop === 'yes') + '">Yes, crop waiting</button><button data-crop="no" aria-pressed="' + (TRI.crop === 'no') + '">No</button></div></div>' : '';
    $all('[data-qt]', el).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-qt') === TRI.time && U.iso(TODAY + +b.getAttribute('data-qd')) === TRI.date)); });
    $('#trHours').textContent = open ? 'Workshop open: a van on the road can divert to it.' : 'Out of hours: the on-call technician takes it. The workshop opens ' + opensTxt + '.';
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
      if (!urgent && open) { verdict = 'now'; why2.push('Inside working hours: no out-of-hours cost, so fit it in today'); }
    }
    var cost = ASSUME.callout + (dr ? dr.mi * 2 / ASSUME.mpg * 4.546 * ASSUME.fuel : 0);
    why('dx-cost', 'Callout cost', '<p>Callout charge ' + fmtGBP(ASSUME.callout) + ' plus fuel for ' + (dr ? dr.mi * 2 : 0) + ' miles there and back at ' + ASSUME.mpg + ' mpg and ' + fmtGBP(ASSUME.fuel * 100) + 'p a litre. Change these under Assumptions.</p>');
    var sev = hard.length ? 'red' : verdict === 'now' ? 'amber' : 'calm';
    var sigS = SIGNAL.data ? SIGNAL.verdict(SIGNAL.near(a.lon, a.lat, 0.8)) : null;
    $('#dxVerdict').setAttribute('data-sev', sev);
    $('#dxVerdict').innerHTML = '<div class="dxv-main"><p class="dxv-k">' + (hard.length ? 'Safety rule applies' : 'Recommendation') + '</p><h2 class="dxv-v">' + (verdict === 'now' ? 'Go now' : 'First thing ' + (opensDay === dayN + 1 ? 'tomorrow' : DAYS[U.dow(opensDay)])) + '</h2>' +
        '<p class="dxv-sub">' + esc(TRI.problem) + (ty ? ', ' + esc(ty.posLabel.toLowerCase()) : '') + ', ' + esc(a.ident) + '</p>' +
        (hard.length ? '<ul class="tr-hard">' + hard.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
        (why2.length ? '<ul class="tr-why">' + why2.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + '</div>' +
      '<div class="dxv-side"><div class="dxv-art">' + vehicleArt(a.type, ty ? { axle: ty.axle, level: hard.length ? 'red' : 'amber' } : litFor(a.id), 260) + '</div>' +
        '<dl class="dxv-facts"><div><dt>Callout cost</dt><dd class="tnum">' + whyBtn('dx-cost', fmtGBP(cost)) + '<small>your figures</small></dd></div>' +
        '<div><dt>Signal at the vehicle</dt><dd data-sig="' + (sigS ? sigS.level : 'unknown') + '">' + (sigS ? esc(sigS.level === 'good' ? 'Good 4G' : sigS.level === 'one' ? 'Weak, one network' : sigS.level === 'none' ? 'No usable 4G' : 'Not measured') : 'Checking') + '<small>' + (sigS && sigS.level === 'none' ? 'Tablet works offline here' : 'Ofcom drive tests, 2024') + '</small></dd></div>' +
        '<div><dt>Risk score</dt><dd class="tnum">' + fa.score + '<small>of 100</small></dd></div></dl></div>';
    /* who goes: every van timed on real roads in working hours, the on-call fitter out of hours */
    var call = { id: 'C-' + TRI.time.replace(':', ''), asset: a, clientId: a.clientId, district: dk, problem: TRI.problem, where: (TRI.where === 'unsafe' ? 'Live lane' : 'Safe place') + ', ' + (TRI.loaded === 'yes' ? 'loaded' : 'empty') };
    var today = TRI.date === U.iso(CLOCK.opsDay), canMatch = open && today && MIDX[dk] !== undefined && verdict === 'now';
    var S = canMatch ? OPS.suggest(call, tm) : [];
    var sent = sentCallRaw(), isSent = sent && sent.assetId === a.id && sent.at === tm && today;
    state = { a: a, call: call, S: S, tm: tm, verdict: verdict, open: open, today: today, opensTxt: opensTxt, dr: dr, cost: cost, ty: ty };
    var need = ty ? [ty.size] : Object.keys(tyresOf(a).reduce(function (m, t) { m[t.size] = 1; return m; }, {}));
    var stock = '<p class="dxc-stock"><span class="lab">Load on the van</span>' + need.map(function (s) { return '<span class="dxa-size">' + esc(s) + '</span>'; }).join('') + '<small>Check van stock in Bookar</small></p>';
    if (canMatch && S.length) {
      $('#dxMatchH').textContent = 'Van matching';
      $('#dxMatchM').textContent = 'Every van timed on real roads from where it is at ' + TRI.time;
      $('#dxVans').innerHTML = (isSent ? sentCard(sent) : '') + S.map(function (x, i) {
        var vi = OPS.get().vans.indexOf(x.v), sentThis = isSent && sent.van === x.v.id;
        return '<article class="dxc' + (x.best ? ' is-best spot' : '') + (sentThis ? ' is-sent' : '') + '" data-van="' + x.v.id + '" style="--van:' + vanColour(vi) + '">' +
          '<div class="dxc-top"><span class="dxc-rank tnum">' + (i + 1) + '</span><span class="dxc-van"><i aria-hidden="true"></i>' + esc(x.v.name) + '</span><span class="dxc-who">' + esc(x.v.fitter.name) + '</span>' + (x.best ? '<span class="dxc-badge">Best match</span>' : '') + '</div>' +
          '<div class="dxc-nums"><div><span class="lab">Arrives</span><b class="tnum">' + hm(x.arrive) + '</b></div><div><span class="lab">Leaves</span><b class="tnum">' + hm(x.leave) + '</b></div><div><span class="lab">Drive</span><b class="tnum">' + durShort(x.drive) + '</b></div><div><span class="lab">Back</span><b class="tnum">' + hm(x.back) + '</b></div></div>' +
          '<p class="dxc-why">' + esc(x.why.charAt(0).toUpperCase() + x.why.slice(1)) + (x.alsoDue ? ' Its inspection due later today is done at the same visit.' : '') + (x.deferred.length ? ' ' + x.deferred.length + ' planned ' + plural(x.deferred.length, 'stop') + ' move to tomorrow.' : '') + '</p>' +
          (i === 0 ? stock : '') +
          '<button class="btn ' + (x.best ? 'primary' : 'small') + ' dxc-go" data-send="' + x.v.id + '"' + (sentThis ? ' disabled' : '') + '>' + (sentThis ? esc(x.v.name) + ' dispatched' : 'Dispatch ' + esc(x.v.name)) + '</button></article>';
      }).join('');
    } else {
      var oc = onCallFitter(dayN), leave = verdict === 'now' ? tm : 7 * 60, arrive = leave + (dr ? dr.min : 0);
      $('#dxMatchH').textContent = verdict === 'now' && !open ? 'On-call technician' : verdict === 'now' ? 'Who goes' : 'First van out';
      $('#dxMatchM').textContent = !open ? 'Out of hours: from Invergordon' : !today ? 'Vans for ' + dayLabel(TRI.date, U.day(TRI.date) - TODAY) + ' are planned on the day' : 'Waits for the morning';
      $('#dxVans').innerHTML = '<article class="dxc is-best spot"><div class="dxc-top"><span class="dxc-van"><i aria-hidden="true"></i>' + esc(verdict === 'now' && !open ? 'On call' : 'First van') + '</span><span class="dxc-who">' + esc(verdict === 'now' && !open ? oc.name : opensTxt.replace(/^./, function (m) { return m.toUpperCase(); })) + '</span></div>' +
        '<div class="dxc-nums"><div><span class="lab">Leaves</span><b class="tnum">' + hm(leave) + '</b></div><div><span class="lab">Drive</span><b class="tnum">' + (dr ? durShort(dr.min) : 'n/a') + '</b></div><div><span class="lab">Arrives about</span><b class="tnum">' + hm(arrive) + '</b></div><div><span class="lab">Miles there</span><b class="tnum">' + (dr ? dr.mi : 'n/a') + '</b></div></div>' +
        '<p class="dxc-why">' + (verdict === 'now' && !open ? esc(oc.name) + ' leaves Invergordon in the on-call van.' : 'The driver stays with the vehicle somewhere safe. The job goes on the first van ' + esc(opensTxt) + '.') + '</p>' + stock +
        '<button class="btn primary dxc-go" data-book="1">' + (verdict === 'now' && !open ? 'Call out ' + esc(oc.name.split(' ')[0]) : 'Book for ' + esc(opensTxt)) + '</button></article>';
    }
    drawMap();
  }
  function sentCard(s) {
    var v = OPS.get().vans.filter(function (x) { return x.id === s.van; })[0], cj = v && v.jobs.filter(function (j) { return j.kind === 'callout'; })[0];
    return '<div class="dx-sent" role="status"><b>' + esc(v ? v.name : 'Van') + ' is on its way' + (cj ? ', arriving about ' + hm(cj.start) : '') + '.</b><span>On Live Operations and on ' + esc(v ? v.fitter.name.split(' ')[0] + '\'s' : 'the technician\'s') + ' tablet now. Live sync to Bookar to be confirmed.</span>' +
      '<div class="dx-sent-a"><a class="btn small" href="#/map">Show on Live Operations</a><a class="btn small" href="#/inspect?f=' + (v ? v.fitter.id : '') + '">Open the tablet</a><button class="btn small" id="dxUndo">Undo dispatch</button></div></div>';
  }
  function drawMap() {
    var host = $('#dxMap'); if (!host) return; state.hv = null; state.pin = null;
    var a = state.a, O = OPS.get(), S = state.S, best = S[0];
    var pts = [[D.base.lon, D.base.lat], [a.lon, a.lat]];
    var vans = S.map(function (x) { var p = OPS.vanAt(x.v, state.tm); pts.push([p.lon, p.lat]); return { x: x, p: p, i: O.vans.indexOf(x.v) }; });
    /* the route drawn is the van under the pointer, else the best match: each van's road to the callout, worked out once */
    var cache = {};
    function lineFor(x) {
      if (!x) return state.dr ? LEGS.part('BASE', districtOf(a), 0, 1) : null;
      if (cache[x.v.id] === undefined) {
        var w = OPS.withCallout(x.v.baseStops.map(function (s) { return { kind: s.kind, clientId: s.clientId, district: s.district, assets: s.assets, added: s.added }; }), state.call, state.tm);
        var segs = w.segs.filter(function (g) { return g.type === 'drive' && g.t0 >= x.leave - 0.5 && g.t1 <= x.arrive + 0.5; });
        cache[x.v.id] = OPS.path({ tl: { segs: segs } });
      }
      return cache[x.v.id];
    }
    if (fm) fm.destroy();
    fm = FlatMap(host, { center: [a.lon, a.lat], zoom: 8, land: mapGeo().land,
      /* road signs and place names keep clear of the stranded vehicle, the vans and the workshop */
      reserve: function (boxes) { (state.keep || []).forEach(function (q) { boxes.push([q[0] - q[2], q[1] - q[2], q[0] + q[2], q[1] + q[2]]); }); },
      overlay: function (ctx, px) {
        state.keep = [px(a.lon, a.lat).concat(24), px(D.base.lon, D.base.lat).concat(12)].concat(vans.map(function (v) { return px(v.p.lon, v.p.lat).concat(14); }));
        var P = mapPalette(), hx = S.filter(function (x) { return x.v.id === state.hv; })[0] || best, line = lineFor(hx);
        if (line) { ctx.lineJoin = 'round'; ctx.lineCap = 'round'; var col = hx ? vanColour(O.vans.indexOf(hx.v)) : P.accent; [[10, 0.18], [3.5, 1]].forEach(function (s2) { ctx.strokeStyle = col; ctx.globalAlpha = s2[1]; ctx.lineWidth = s2[0]; ctx.beginPath(); line.forEach(function (c2, i) { var p = px(c2[0], c2[1]); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.stroke(); }); ctx.globalAlpha = 1; }
        var b = px(D.base.lon, D.base.lat); ctx.fillStyle = P.accent; ctx.strokeStyle = P.halo; ctx.lineWidth = 2; ctx.beginPath(); ctx.rect(b[0] - 6, b[1] - 6, 12, 12); ctx.fill(); ctx.stroke();
        vans.forEach(function (v) { var q = px(v.p.lon, v.p.lat); ctx.globalAlpha = state.hv && hx && v.x !== hx ? 0.35 : 1; ctx.fillStyle = P.halo; ctx.beginPath(); ctx.arc(q[0], q[1], 12, 0, 7); ctx.fill(); ctx.fillStyle = vanColour(v.i); ctx.beginPath(); ctx.arc(q[0], q[1], 8, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '700 10px "IBM Plex Sans", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(v.i + 1), q[0], q[1] + 0.5); });
        var r = px(a.lon, a.lat), red = cssVar('--risk-red') || '#C2312A';
        state.pin = [r[0], r[1]]; requestAnimationFrame(dxLead);
        ctx.strokeStyle = red; ctx.globalAlpha = 0.35; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(r[0], r[1], 17, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
        ctx.fillStyle = P.halo; ctx.beginPath(); ctx.moveTo(r[0], r[1] - 12); ctx.lineTo(r[0] + 12, r[1]); ctx.lineTo(r[0], r[1] + 12); ctx.lineTo(r[0] - 12, r[1]); ctx.closePath(); ctx.fill();
        ctx.fillStyle = red; ctx.beginPath(); ctx.moveTo(r[0], r[1] - 9); ctx.lineTo(r[0] + 9, r[1]); ctx.lineTo(r[0], r[1] + 9); ctx.lineTo(r[0] - 9, r[1]); ctx.closePath(); ctx.fill();
      },
      labels: function (text, px) { var P = mapPalette(), b = px(D.base.lon, D.base.lat), r = px(a.lon, a.lat); text('HTS workshop', b[0] + 54, b[1], '650 12px Archivo, sans-serif', P.accent, P.halo); text(a.ident, r[0], r[1] - 26, '650 12px "IBM Plex Sans", sans-serif', P.text || '#111', P.halo); }
    });
    fm.fitBounds(openSpace(host, pts), 44);
  }
  /* on wide screens the form and the verdict cover the map's edges, so the callout, the vans and the workshop are
     fitted into the open space between them: the corners of a larger area are asked for, with that space in the middle */
  function openSpace(host, pts) {
    var form = $('.dx-in', el), vd = $('#dxVerdict', el); if (innerWidth < 1101 || !form || !vd) return pts;
    var m = host.getBoundingClientRect(), f = form.getBoundingClientRect(), v = vd.getBoundingClientRect(), W = m.width, H = m.height;
    var L = f.right - m.left + 44, R = m.right - v.left + 44, T = Math.max(60, f.top - m.top + 40), B = 60; if (W - L - R < 120 || H - T - B < 120) return pts;
    var my = function (lat) { return -Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI; }, lat = function (y) { return Math.atan(Math.exp(-y * Math.PI / 180)) * 360 / Math.PI - 90; };
    var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return my(p[1]); });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var k = Math.min((W - L - R) / Math.max(0.05, x1 - x0), (H - T - B) / Math.max(0.05, y1 - y0));
    var left = (x0 + x1) / 2 - (L + (W - L - R) / 2) / k, top = (y0 + y1) / 2 - (T + (H - T - B) / 2) / k, pad = 44 / k;
    return [[left + pad, lat(top + pad)], [left + W / k - pad, lat(top + H / k - pad)]];
  }
  function rerender() { drawAsset(D.assetById[TRI.asset]); decide(); }
  /* point at (or tab to) a van and the map shows its road to the callout */
  function hoverVan(id) { if (state.hv === id) return; state.hv = id; $all('.dxc[data-van]', el).forEach(function (c) { c.classList.toggle('is-hover', c.getAttribute('data-van') === id); }); if (fm) fm.redraw(); }
  el.addEventListener('pointerover', function (e) { var c = e.target.closest('.dxc[data-van]'); if (c) hoverVan(c.getAttribute('data-van')); });
  el.addEventListener('pointerout', function (e) { var c = e.target.closest('.dxc[data-van]'); if (c && !c.contains(e.relatedTarget)) hoverVan(null); });
  el.addEventListener('focusin', function (e) { var c = e.target.closest('.dxc[data-van]'); hoverVan(c ? c.getAttribute('data-van') : null); });
  el.addEventListener('click', function (e) {
    var b;
    if ((b = e.target.closest('[data-pb]'))) { TRI.problem = b.getAttribute('data-pb'); $all('[data-pb]', el).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); decide(); }
    if ((b = e.target.closest('[data-where]'))) { TRI.where = b.getAttribute('data-where'); $all('[data-where]', el).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); decide(); }
    if ((b = e.target.closest('[data-ld]'))) { TRI.loaded = b.getAttribute('data-ld'); $all('[data-ld]', el).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); decide(); }
    if ((b = e.target.closest('[data-crop]'))) { TRI.crop = b.getAttribute('data-crop'); decide(); }
    if ((b = e.target.closest('[data-tyre]')) && b.closest('#dxAxle')) { var id = b.getAttribute('data-tyre'); TRI.tyre = TRI.tyre === id ? null : id; drawAsset(D.assetById[TRI.asset]); decide(); var nb = $('#dxAxle [data-tyre="' + id + '"]'); if (nb) nb.focus(); }
    if ((b = e.target.closest('[data-qt]'))) { TRI.set = b.textContent.indexOf('Now') !== 0; TRI.time = b.getAttribute('data-qt'); TRI.date = U.iso(TODAY + +b.getAttribute('data-qd')); $('#trTime').value = TRI.time; $('#trDate').value = TRI.date; decide(); }
    if ((b = e.target.closest('[data-send]'))) {
      var vid = b.getAttribute('data-send');
      TRI.set = true;
      sendCall({ id: state.call.id, assetId: state.a.id, problem: TRI.problem + (state.ty ? ', ' + state.ty.posLabel.toLowerCase() : ''), where: state.call.where, tyreId: state.ty ? state.ty.id : null, at: state.tm, van: vid });
      decide(); var s1 = $('.dx-sent'); if (s1) s1.focus && s1.scrollIntoView({ block: 'nearest', behavior: REDUCED ? 'auto' : 'smooth' });
    }
    if (e.target.closest('#dxUndo')) { clearSentCall(); decide(); }
    if ((b = e.target.closest('[data-book]')) || e.target.closest('#trBook')) {
      var btn = b || $('#trBook'); btn.disabled = true; btn.textContent = 'Job drafted for Bookar';
      $('#dxFoot').textContent = 'Callout job drafted for Bookar: ' + state.a.ident + ', ' + TRI.problem.toLowerCase() + ', ' + (state.verdict === 'now' ? 'go now' : 'first thing ' + state.opensTxt) + '. Live sync to be confirmed with Bookar.';
    }
    var tr = e.target.closest('tr[data-href]'); if (tr && !e.target.closest('a,button')) location.hash = tr.getAttribute('data-href');
  });
  el.addEventListener('keydown', function (e) { var tr = e.target.closest('tr[data-href]'); if (tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); location.hash = tr.getAttribute('data-href'); } if ((tr = e.target.closest('[data-tyre]')) && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tr.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
  $('#trAsset').addEventListener('change', function (e) { TRI.asset = e.target.value; TRI.tyre = null; rerender(); });
  $('#trDate').addEventListener('change', function (e) { TRI.date = e.target.value || D.meta.today; TRI.set = true; decide(); });
  $('#trTime').addEventListener('change', function (e) {
    var v = (e.target.value || '').replace(/[^0-9]/g, ''); if (v.length === 3) v = '0' + v;
    var ok = v.length === 4 && +v.slice(0, 2) < 24 && +v.slice(2) < 60;
    if (ok) { TRI.set = true; TRI.time = v.slice(0, 2) + ':' + v.slice(2); e.target.removeAttribute('aria-invalid'); decide(); } else e.target.setAttribute('aria-invalid', 'true');
    e.target.value = TRI.time;
  });
  if (!LEGS.ready) LEGS.load().then(function () { if ($('#dxMap')) drawMap(); }).catch(function () {});
  if (!SIGNAL.data) SIGNAL.load().then(function () { if ($('#dxVerdict')) decide(); }).catch(function () {});
  LEAVE = function () { if (fm) { fm.destroy(); fm = null; } if (dxRO) dxRO.disconnect(); removeEventListener('scroll', dxSoon); };
  /* one guide line, from the verdict to the stranded vehicle. The map reports where the vehicle is each time it draws,
     so the line stays on it through every pan and zoom, and goes when a panel covers the vehicle or it leaves the map. */
  var dxQ = 0;
  function dxLead() {
    var sc = $('.dx-grid', el), lead = $('#dxLead', el), vd = $('#dxVerdict', el), mp = $('#dxMap', el), form = $('.dx-in', el); if (!sc || !lead || !vd || !mp || !form) return;
    if (!state.pin || innerWidth < 1101 || !vd.firstChild) { lead.innerHTML = ''; return; }
    var R = sc.getBoundingClientRect(), v = vd.getBoundingClientRect(), m = mp.getBoundingClientRect(), f = form.getBoundingClientRect();
    var bx = m.left + state.pin[0], by = m.top + state.pin[1], ax = v.left, ay = Math.min(v.bottom - 24, v.top + 62);
    if (bx < f.right + 12 || bx > ax - 60 || by < m.top + 20 || by > m.bottom - 12) { lead.innerHTML = ''; return; }
    var sev = vd.getAttribute('data-sev');
    sceneTether(lead, R.width, R.height, [{ a: [ax - R.left, ay - R.top], b: [bx - R.left + 15, by - R.top - 11], lv: sev === 'red' ? 'red' : sev === 'amber' ? 'amber' : '', run: 28 }]);
  }
  /* the map now lies behind the whole screen, so a plain wheel scrolls the page; Ctrl and wheel, or the buttons, zoom the map */
  $('.dx-grid', el).addEventListener('wheel', function (e) { if ($('#dxMap').contains(e.target) && !e.ctrlKey && !e.metaKey) e.stopPropagation(); }, { capture: true, passive: true });
  /* once a frame at most, and only while the map is sliding against the form */
  function dxSoon() { if (!dxQ) dxQ = requestAnimationFrame(function () { dxQ = 0; dxLead(); }); }
  addEventListener('scroll', dxSoon, { passive: true });
  var dxRO = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(dxLead) : null; if (dxRO) { dxRO.observe($('.dx-grid', el)); dxRO.observe($('#dxVerdict')); }
  el.addEventListener('click', function (e) { var b = e.target.closest('[data-cof]'); if (!b) return; cof = b.getAttribute('data-cof'); $all('[data-cof]', el).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); drawRecent(); });
  drawRecent();
  rerender();
};

