/* ======================================================================
   SHARED: SHA-256 (sync), QR as SVG, assumptions dialog, small charts
   ====================================================================== */
var sha256 = (function () {
  var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  return function (str) {
    var bytes = unescape(encodeURIComponent(str)), l = bytes.length, words = [], i;
    for (i = 0; i < l; i++) words[i >> 2] |= bytes.charCodeAt(i) << (24 - (i % 4) * 8);
    words[l >> 2] |= 0x80 << (24 - (l % 4) * 8);
    words[(((l + 8) >> 6) + 1) * 16 - 1] = l * 8;
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19], W = [];
    for (var j = 0; j < words.length; j += 16) {
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        if (i < 16) W[i] = words[j + i] | 0;
        else { var x = W[i - 15], y = W[i - 2]; W[i] = (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) + W[i - 7] + (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10)) + W[i - 16] | 0; }
        var t1 = h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K[i] + W[i] | 0;
        var t2 = (((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c)) | 0;
        h = g; g = f; f = e; e = d + t1 | 0; d = c; c = b; b = a; a = t1 + t2 | 0;
      }
      H = [H[0] + a | 0, H[1] + b | 0, H[2] + c | 0, H[3] + d | 0, H[4] + e | 0, H[5] + f | 0, H[6] + g | 0, H[7] + h | 0];
    }
    return H.map(function (v) { return ('00000000' + (v >>> 0).toString(16)).slice(-8); }).join('');
  };
})();
function qrSvg(text, size) {
  if (!window.qrcode) return '';
  var q = window.qrcode(0, 'M'); q.addData(text); q.make();
  var c = q.getModuleCount(), d = '';
  for (var r = 0; r < c; r++) for (var k = 0; k < c; k++) if (q.isDark(r, k)) d += 'M' + k + ' ' + r + 'h1v1h-1z';
  return '<svg class="qr" width="' + (size || 120) + '" height="' + (size || 120) + '" viewBox="-2 -2 ' + (c + 4) + ' ' + (c + 4) + '" role="img" aria-label="QR code to verify this report"><rect x="-2" y="-2" width="' + (c + 4) + '" height="' + (c + 4) + '" fill="#fff"/><path d="' + d + '" fill="#141517"/></svg>';
}
/* HTS hours: workshop Monday to Friday 07:00 to 16:00; the 24/7 callout line covers everything else */
var HOURS = { open: 7, close: 16 };
function inHours(dayN, hh) { return U.workday(dayN) && hh >= HOURS.open && hh < HOURS.close; }
function nextOpening(dayN, hh) { return U.workday(dayN) && hh < HOURS.open ? dayN : U.nextWorkday(dayN + 1); }
function onCallFitter(dayN) { var f = D.staff.filter(function (s) { return /technician/i.test(s.role); }); return f[((dayN % f.length) + f.length) % f.length]; }
function fitterName(id) { var s = D.staff.filter(function (x) { return x.id === id; })[0]; return s ? s.name : id; }
/* printing (the buttons, or Ctrl+P): with a document open, the document prints and nothing else */
function printPrep() {
  var d = $('dialog[open] .rep, dialog[open] .prop-doc'); if (!d || $('#printRoot')) return;
  /* a plain copy on the page itself: browsers print a pop-up badly over more than one sheet of paper */
  var r = document.createElement('div'); r.id = 'printRoot'; r.innerHTML = d.outerHTML; $all('[id]', r).forEach(function (n) { n.removeAttribute('id'); }); document.body.appendChild(r); document.body.classList.add('printing-doc');
}
function printDone() { document.body.classList.remove('printing-doc'); var r = $('#printRoot'); if (r) r.remove(); }
addEventListener('beforeprint', printPrep); addEventListener('afterprint', printDone);
/* a phone's print sheet opens slowly and redraws while it is up, so there the copy stays until printing says it has finished (or 30 seconds) */
function printDoc() { printDone(); printPrep(); try { window.print(); } catch {} setTimeout(printDone, matchMedia('(pointer: coarse)').matches ? 30000 : 500); }
function sheet(title, sub, body, cls) {
  var dlg = $('#sheetDialog');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'sheetDialog'; document.body.appendChild(dlg); dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); }); dlg.addEventListener('close', function () { if (dlg._opener) dlg._opener.focus(); }); }
  dlg.className = cls || '';
  dlg.innerHTML = '<div class="xsheet"><header class="ss-head"><div><h2 class="xs-title">' + title + '</h2>' + (sub ? '<p class="stamp">' + sub + '</p>' : '') + '</div><button class="iconbtn" data-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header><div class="xs-body">' + body + '</div></div>';
  if (!dlg.open) openDialog(dlg, document.activeElement);
  return dlg;
}
/* the company that sends a report or a proposal, printed under the logo when it has been filled in */
function madeBy() { return ASSUME.company ? '<small class="doc-by">Prepared by <b>' + esc(ASSUME.company) + '</b></small>' : ''; }
function assumptionsSheet(onSave) {
  var A = ASSUME, f = function (id, label, val, unit, help) { return '<label class="as-row" for="' + id + '"><span><b>' + label + '</b><small>' + help + '</small></span><span class="as-in">' + (unit === '£' ? '<i>£</i>' : '') + '<input class="input" id="' + id + '" type="number" inputmode="decimal" min="0" step="any" value="' + val + '">' + (unit && unit !== '£' ? '<i>' + unit + '</i>' : '') + '</span><span class="as-err" id="' + id + '-err" hidden></span></label>'; };
  var dlg = sheet('Your figures', 'Every cost and saving in TyrelogIQ uses these. Change them to match the client.',
    '<form id="asForm" class="as-form" novalidate>' +
      '<p class="as-h">On reports and proposals</p><label class="as-row as-co" for="asCo"><span><b>Company name</b><small>Printed under the logo. Leave it empty for none</small></span><span class="as-in"><input class="input as-text" id="asCo" type="text" maxlength="60" autocomplete="organization" value="' + esc(A.company || '') + '"></span></label>' +
      '<p class="as-h">Cost of a vehicle off the road for a day</p>' +
      f('asHGV', 'HGV', A.dayOffRoad.HGV, '£', 'Lost work, hire cover or a missed delivery') + f('asTRL', 'Trailer', A.dayOffRoad.TRL, '£', 'Idle load, rescheduling') + f('asLCV', 'Van or pick-up', A.dayOffRoad.LCV, '£', 'Missed jobs for the day') + f('asAGRI', 'Tractor', A.dayOffRoad.AGRI, '£', 'Field work lost') + f('asPLANT', 'Telehandler', A.dayOffRoad.PLANT, '£', 'Site work held up') +
      '<p class="as-h">Other figures</p>' +
      f('asCall', 'Emergency callout', A.callout, '£', 'Extra cost of an unplanned roadside visit') + f('asMpg', 'Service van fuel use', A.mpg, 'mpg', 'For fuel saved on planned runs') + f('asFuel', 'Diesel price', A.fuel, '£ per litre', 'Pump price') + f('asWork', 'Time at each vehicle', A.workMin, 'min', 'Used to fit runs into a 9-hour day') + f('asTraf', 'Extra drive time for traffic and weather', A.traffic, '%', 'On top of a clear road. Put it up on an icy day and every arrival time follows') +
      '<p class="as-h">Plans and eco tyres</p>' +
      f('asLab', 'Technician time', A.labour, '£ per hour', 'Charged rate, used to cost inspections in a plan') + f('asLife', 'Tyre life lost without regular checks', A.lifeLost, '%', 'Under-inflation and missed alignment wear tyres early. Use the fleet\'s own figure') + f('asMarg', 'Managed contract margin', A.managedMargin, '%', 'Example only: the real fee is agreed with each fleet') + f('asFull', 'Full outsourcing on top of managed', A.fullUplift, '%', 'Example only: the real fee is agreed with each fleet') +
      f('asEco', 'Fuel saved by low rolling resistance tyres', A.ecoPct, '%', 'Varies by tyre and duty: check the EU tyre label') + f('asAlign', 'Laser wheel alignment', A.alignPrice, '£', 'Example price for the extra-work list: the real price is agreed with each fleet') + f('asHmpg', 'HGV fuel use', A.vehMpg.HGV, 'mpg', 'For eco tyre savings') + f('asVmpg', 'Van fuel use', A.vehMpg.LCV, 'mpg', 'For eco tyre savings') +
      '<div class="as-actions"><button type="button" class="btn" id="asReset">Back to starting figures</button><button type="submit" class="btn primary">Save figures</button></div>' +
      '<p class="as-note">These are starting assumptions for the demo, not measured figures. They are kept on this device only.</p>' +
    '</form>', 'is-sheet');
  var form = $('#asForm', dlg);
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = [];
    $all('#asForm .input:not(.as-text)', dlg).forEach(function (inp) {
      var err = $('#' + inp.id + '-err', dlg), raw = inp.value.trim(), msg = raw === '' ? 'Enter a figure. Leaving it empty would count as zero.' : !isFinite(+raw) ? 'Enter a number.' : +raw < 0 ? 'Enter 0 or more.' : '';
      inp.setAttribute('aria-invalid', msg ? 'true' : 'false'); if (msg) inp.setAttribute('aria-describedby', inp.id + '-err'); else inp.removeAttribute('aria-describedby');
      if (err) { err.textContent = msg; err.hidden = !msg; } if (msg) bad.push(inp);
    });
    if (bad.length) { bad[0].focus(); return; }
    var v = function (id) { return Math.max(0, parseFloat($('#' + id, dlg).value) || 0); };
    ASSUME.dayOffRoad = { HGV: v('asHGV'), TRL: v('asTRL'), LCV: v('asLCV'), AGRI: v('asAGRI'), PLANT: v('asPLANT') };
    ASSUME.company = $('#asCo', dlg).value.trim(); ASSUME.callout = v('asCall'); ASSUME.mpg = v('asMpg') || 30; ASSUME.fuel = v('asFuel'); ASSUME.workMin = v('asWork') || 25; ASSUME.traffic = Math.min(200, v('asTraf'));
    ASSUME.labour = v('asLab'); ASSUME.lifeLost = Math.min(60, v('asLife')); ASSUME.managedMargin = v('asMarg'); ASSUME.fullUplift = v('asFull'); ASSUME.ecoPct = v('asEco'); ASSUME.alignPrice = v('asAlign'); ASSUME.vehMpg = { HGV: v('asHmpg') || 8.5, LCV: v('asVmpg') || 30 };
    saveAssume(); PLAN.reset(); OPS.reset(); dlg.close(); if (onSave) onSave();
  });
  $('#asReset', dlg).addEventListener('click', function () { ASSUME = JSON.parse(JSON.stringify(ASSUME_DEFAULT)); saveAssume(); PLAN.reset(); OPS.reset(); dlg.close(); if (onSave) onSave(); });
}

/* a forecast said the way people say it: early, mid or late in the month */
function roughIn(days) { var d = dateIn(days).match(/^(\d+) ([A-Za-z]+)/), M = { Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', May: 'May', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Sept: 'September', Oct: 'October', Nov: 'November', Dec: 'December' }; return d ? (+d[1] <= 10 ? 'early ' : +d[1] <= 20 ? 'mid-' : 'late ') + (M[d[2]] || d[2]) : dateIn(days); }
function datesIn(lo, hi) { var a = dateIn(lo), b = dateIn(hi), m = a.split(' '); return (m[1] && b.split(' ').slice(1).join(' ') === m.slice(1).join(' ') ? m[0] : a) + ' and ' + b; }
function roundTo(x) { return x >= 1000 ? Math.round(x / 100) * 100 : x >= 100 ? Math.round(x / 10) * 10 : Math.round(x); }
/* Countdown chart: P10 to P90 band, P50 dot, on a 0 to 120 day scale */
function countdownWhy(f, key) {
  var a = f.a, unit = a.basis === 'hours' ? 'engine hours' : 'miles';
  why(key, 'Countdown for ' + esc(a.ident) + ', ' + esc(f.t.posLabel.toLowerCase()), '<p>Worked out from ' + (f.n ? f.n + 1 + ' readings on this tyre, blended with the average for the same tyre on the same axle across every client' : 'one reading and the average wear for the same tyre on the same axle') + '. The range narrows as more readings come in.</p><table>' +
        '<tr><td>Tread now (estimated)</td><td>' + f.mmNow.toFixed(1) + ' mm</td></tr>' +
        '<tr><td>Replacement point</td><td>' + f.t.policyMm + ' mm</td></tr>' +
        (f.own !== null && f.own !== undefined ? '<tr><td>This tyre\'s own wear</td><td>' + f.own.toFixed(2) + ' mm per ' + n(f.per) + ' ' + unit + '</td></tr>' : '') +
        '<tr><td>Average for this tyre type</td><td>' + f.cohort.toFixed(2) + ' mm per ' + n(f.per) + ' ' + unit + '</td></tr>' +
        '<tr><td>Wear rate used</td><td>' + f.rate.toFixed(2) + ' mm per ' + n(f.per) + ' ' + unit + '</td></tr>' +
        '<tr><td>Use</td><td>' + n(a.annualUse) + ' ' + unit + ' a year</td></tr>' +
        '<tr><td>Earliest (1 in 10 chance sooner)</td><td>' + daysTxt(f.lo) + ', ' + dateIn(f.lo) + '</td></tr>' +
        '<tr><td>Most likely</td><td>' + daysTxt(f.p50) + ', ' + dateIn(f.p50) + '</td></tr>' +
        '<tr><td>Latest (1 in 10 chance later)</td><td>' + daysTxt(f.hi) + ', ' + dateIn(f.hi) + '</td></tr></table><p>The range allows for a reading being 0.2 mm out and for the vehicle doing up to about 15% more or less than usual. It is an estimate, not a promise. Tyres are put on the plan from the earlier edge of the wear rate, well before the legal limit.</p>');
}
/* Top-down axle diagram: each tyre split into inner, centre and outer zones, coloured by tread left */
/* read: what to show on each tyre. Left out, it is the latest reading; the tablet passes what has been measured on this visit. */
function axleDiagram(a, selId, read) {
  var tyres = a.tyreIds.map(function (id) { return D.tyreById[id]; }), axles = {};
  tyres.forEach(function (t) { (axles[t.axle] = axles[t.axle] || []).push(t); });
  var keys = Object.keys(axles).map(Number).sort(function (x, y) { return x - y; });
  var W = 260, gap = 64, top = 40, H = top + keys.length * gap + 20, cx = W / 2;
  var zoneCol = function (mm, t) {
    if (mm === null || mm === undefined) return 'var(--hair-strong)';
    if (t.legalMm !== null && mm <= t.legalMm + 0.5) return 'var(--risk-red)';
    if (mm <= t.policyMm + 0.6) return 'var(--risk-amber)';
    var f = Math.max(0, Math.min(1, (mm - t.policyMm) / (t.newMm - t.policyMm)));
    return 'color-mix(in oklab, var(--accent) ' + Math.round(35 + f * 65) + '%, var(--panel-solid))';
  };
  var body = '<rect x="' + (cx - 26) + '" y="14" width="52" height="' + (H - 28) + '" rx="10" class="ad-chassis"/>' +
    '<path d="M' + (cx - 20) + ' 24 h40" class="ad-front"/><text x="' + cx + '" y="10" class="ad-lab" text-anchor="middle">Front</text>';
  keys.forEach(function (k, i) {
    var y = top + i * gap, list = axles[k];
    body += '<line x1="' + (cx - 92) + '" y1="' + y + '" x2="' + (cx + 92) + '" y2="' + y + '" class="ad-axle"/><text x="' + (cx) + '" y="' + (y + 4) + '" class="ad-no" text-anchor="middle">' + k + '</text>';
    var ns = list.filter(function (t) { return /NS/.test(t.pos); }), os = list.filter(function (t) { return /OS/.test(t.pos); });
    var place = function (arr, side) {
      arr.sort(function (x, y) { return (/O$/.test(x.pos) ? 0 : 1) - (/O$/.test(y.pos) ? 0 : 1); });
      arr.forEach(function (t, j) {
        var r = read ? read(t) : lastReading(t), tw = 26, th = 44, x;
        if (arr.length > 1) x = side < 0 ? cx - 104 + j * 30 : cx + 78 - j * 30;
        else x = side < 0 ? cx - 83 : cx + 57;
        var zones = r ? r.tread : [null, null, null], order = side < 0 ? zones.slice().reverse() : zones;
        var sel = t.id === selId ? ' is-sel' : '';
        body += '<g class="ad-tyre' + sel + '" data-tyre="' + t.id + '" tabindex="0" role="button" aria-label="' + esc(t.posLabel) + (r ? ', ' + r.tread.join(', ') + ' mm' : ', no reading yet') + '">' +
          '<rect x="' + x + '" y="' + (y - th / 2) + '" width="' + tw + '" height="' + th + '" rx="6" class="ad-case"/>' +
          order.map(function (mm, z) { return '<rect x="' + (x + 3 + z * ((tw - 6) / 3)) + '" y="' + (y - th / 2 + 4) + '" width="' + ((tw - 6) / 3 - 1) + '" height="' + (th - 8) + '" rx="2" fill="' + zoneCol(mm, t) + '"/>'; }).join('') +
          '<text x="' + (x + tw / 2) + '" y="' + (y + th / 2 + 13) + '" class="ad-mm" text-anchor="middle">' + (r ? Math.min.apply(null, r.tread).toFixed(1) : '–') + '</text></g>';
      });
    };
    place(ns, -1); place(os, 1);
  });
  body += '<text x="8" y="' + (H - 4) + '" class="ad-lab">Nearside</text><text x="' + (W - 8) + '" y="' + (H - 4) + '" class="ad-lab" text-anchor="end">Offside</text>';
  return '<svg class="axle-diagram" viewBox="0 0 ' + W + ' ' + (H + 6) + '" role="group" aria-label="Tyres seen from above. Each tyre shows inner, centre and outer tread.">' + body + '</svg>';
}

function tyrePassport(t) {
  var f = FC.tyre(t.id), fit = D.fittings.filter(function (x) { return x.tyreId === t.id; })[0];
  var items = [];
  items.push({ d: fit ? fit.date : null, k: 'fit', t: fit ? 'Fitted by the workshop' : 'Fitted before records began', s: fit ? fitterName(fit.fitter) + ', torqued to ' + fit.torqueNm + ' Nm, job ' + fit.bookar : t.model + ', DOT ' + t.dot + ' (made week ' + t.dotWeek + ', ' + t.dotYear + ')' });
  if (fit) items.push({ d: fit.retorque ? fit.retorque.date : null, k: fit.retorque ? 'ok' : 'open', t: fit.retorque ? 'Re-torque checked' : 'Re-torque check open', s: fit.retorque ? fit.retorque.nm + ' Nm, ' + fit.retorque.method + ', ' + fitterName(fit.retorque.by) : 'Due after 30 min standing or 25 to 50 miles' });
  t.readings.forEach(function (r) {
    var v = D.visitById[r.visitId];
    items.push({ d: r.date, k: r.cond === 'Good' ? 'read' : 'warn', t: 'Tyre check: ' + r.tread.map(function (x) { return x.toFixed(1); }).join(' / ') + ' mm', s: r.psi + ' psi found' + (r.psiSet !== r.psi ? ', set to ' + r.psiSet : '') + ' (target ' + t.targetPsi + '), ' + r.cond + (v ? ', ' + fitterName(v.fitter) : '') + (v && v.bookar ? ', photos in Bookar ' + v.bookar : '') });
  });
  if (!f.none) items.push({ d: U.iso(TODAY + Math.round(f.p50)), k: 'fc', t: 'Forecast: replace ' + (f.p50 <= 0 ? 'on the next visit' : 'between ' + datesIn(f.lo, f.hi)), s: 'Most likely ' + (f.p50 <= 0 ? 'now' : dateIn(f.p50)) + ' at ' + t.policyMm + ' mm' });
  var a = D.assetById[t.assetId] || D.assets.filter(function (x) { return x.tyreIds.indexOf(t.id) >= 0; })[0];
  var next = 'When it is replaced, the old tyre is collected and sent for responsible recycling';
  items.push({ d: null, k: 'next', t: 'End of life', s: next });
  /* the tyre this one replaced, and what happened to it */
  var old = t.replaces ? D.tyreById[t.replaces] : null;
  if (old) items.unshift({ d: old.removedDay ? U.iso(old.removedDay) : null, k: 'old', t: 'Replaced ' + old.model, s: old.removedReason + '. ' + old.casing });
  var eco = '';
  if (a && (a.cls === 'HGV' || a.cls === 'LCV')) {
    var mpg = ASSUME.vehMpg[a.cls], litres = a.annualUse / mpg * 4.546, pounds = litres * ASSUME.fuel * ASSUME.ecoPct / 100;
    eco = '<div class="pp-eco"><p class="pp-eco-h">Eco option at the next change</p><p>Low rolling resistance tyres on this vehicle: about <b>' + fmtGBP(pounds) + '</b> a year in fuel, ' + n(litres * ASSUME.ecoPct / 100) + ' litres less.</p><p class="pp-eco-a">Assumes ' + ASSUME.ecoPct + '% less fuel across ' + n(a.annualUse) + ' miles at ' + mpg + ' mpg and ' + fmtGBP(ASSUME.fuel * 100).replace('£', '') + 'p a litre. All your figures: change them under Assumptions.</p></div>';
  }
  return '<div class="pp"><div class="pp-head"><b>' + esc(t.posLabel) + '</b><span>' + esc(t.model) + ', ' + esc(t.size) + ', DOT ' + esc(t.dot) + ', ' + tyreAgeYears(t).toFixed(1) + ' years old</span></div>' +
    '<ol class="pp-line">' + items.map(function (it) { return '<li data-k="' + it.k + '"><span class="pp-date">' + (it.d ? dShort(it.d) + (it.d.slice(0, 4) !== '2026' ? ' ' + it.d.slice(0, 4) : '') : '') + '</span><span class="pp-mark"></span><span class="pp-text"><b>' + esc(it.t) + '</b><small>' + esc(it.s) + '</small></span></li>'; }).join('') + '</ol>' + eco +
    '<p class="pp-values">Old tyres are collected and sent for responsible recycling.</p></div>';
}

function vehicleSheet(a, tyreId) {
  var g = FC.asset(a.id), w = worstOf(a.id), c = D.clientById[a.clientId];
  var worstId = (tyreId && a.tyreIds.indexOf(tyreId) >= 0 && tyreId) || (w && w.tyre && w.tyre.id) || (g.worst && g.worst.t.id) || a.tyreIds[0];
  var body = '<div class="vs">' +
    '<div class="vs-hero">' + vehStill(a) + '</div>' +
    '<div class="vs-meta">' + plate(a) + '<span>' + esc(a.typeLabel) + ', ' + esc(a.make) + ', ' + a.year + '</span><span>' + n(a.annualUse) + (a.basis === 'hours' ? ' engine hours' : ' miles') + ' a year</span></div>' +
    '<div class="vs-risk"><div class="vs-score"><span class="vs-n" data-lv="' + levelOf(a.id) + '">' + g.score + '</span><span class="vs-l">risk score out of 100</span></div>' +
      '<ul class="vs-why">' + (g.why.length ? g.why.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') : '<li>Nothing flagged at the latest readings</li>') + '</ul></div>' +
    '<div class="vs-grid"><div class="vs-twin"><p class="vs-h">Every tyre, seen from above</p>' + axleDiagram(a, worstId) +
      '<p class="vs-key"><i style="background:var(--risk-red)"></i>Near legal limit <i style="background:var(--risk-amber)"></i>Near replacement point <i style="background:var(--accent)"></i>Good, brighter is more tread <i style="background:var(--hair-strong)"></i>No reading yet</p></div>' +
      '<div class="vs-pass" id="vsPass">' + tyrePassport(D.tyreById[worstId]) + '</div></div>' +
    (alignOffer(a) || rotationOffer(a) ? '<div class="vs-offers">' + alignOffer(a) + rotationOffer(a) + '</div>' : '') +
  '</div>';
  var dlg = sheet(esc(a.ident) + ', ' + esc(c.name), 'Tap a tyre to see its passport', body, 'is-sheet wide');
  function pick(id) { $('#vsPass', dlg).innerHTML = tyrePassport(D.tyreById[id]); $all('.ad-tyre', dlg).forEach(function (g) { g.classList.toggle('is-sel', g.getAttribute('data-tyre') === id); }); }
  $all('[data-align]', dlg).forEach(function (b) { b.addEventListener('click', function () { b.textContent = 'Alignment added to the job'; b.disabled = true; }); });
  $all('.ad-tyre', dlg).forEach(function (gEl) {
    gEl.addEventListener('click', function () { pick(gEl.getAttribute('data-tyre')); });
    gEl.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(gEl.getAttribute('data-tyre')); } });
  });
}

/* Monthly compliance report with a hash chain over every record */
var MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/* the monthly compliance report covers the last whole month */
function reportMonth() { return U.iso(U.day(D.meta.today.slice(0, 8) + '01') - 1).slice(0, 7); }
function reportRecords(c, month) {
  var recs = [];
  D.visits.filter(function (v) { return v.clientId === c.id && v.date.slice(0, 7) === month; }).sort(function (x, y) { return x.day - y.day || (x.assetId < y.assetId ? -1 : 1); }).forEach(function (v) {
    var a = D.assetById[v.assetId], unit = a.cls === 'TRL' ? '' : a.basis === 'hours' ? ' engine hours' : ' miles';
    recs.push({ kind: 'Tyre check', date: v.date, asset: a.ident, assetId: a.id, visit: v, unit: unit, fitter: fitterName(v.fitter), data: (unit ? 'meter ' + v.use + unit + ' ' : '') + v.readings.map(function (r) { return r.pos + ':' + r.tread.join('/') + 'mm:' + r.psi + 'psi found, ' + r.psiSet + ' set:DOT ' + r.dot + ':' + r.cond; }).join(';') });
  });
  D.fittings.filter(function (f) { return D.assetById[f.assetId].clientId === c.id && f.date.slice(0, 7) === month; }).forEach(function (f) {
    var t = D.tyreById[f.tyreId];
    recs.push({ kind: 'Wheel fitting', date: f.date, asset: D.assetById[f.assetId].ident, fitter: fitterName(f.fitter), data: t.pos + ':' + f.torqueNm + 'Nm:' + (f.retorque ? 'retorque ' + f.retorque.date + ' ' + f.retorque.nm + 'Nm' : 'retorque open'),
      show: 'New tyre, ' + t.posLabel.toLowerCase() + ', torqued to ' + f.torqueNm + ' Nm. ' + (f.retorque ? 'Re-torque checked ' + dShort(f.retorque.date) + ' at ' + f.retorque.nm + ' Nm' : 'Re-torque check open'), ok: !!f.retorque });
  });
  recs.sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : 0; });
  var prev = sha256('CAIRN|' + c.id + '|' + month);
  recs.forEach(function (r) { r.hash = sha256(prev + '|' + r.kind + '|' + r.date + '|' + r.asset + '|' + r.data); r.prev = prev; prev = r.hash; });
  return { recs: recs, fingerprint: prev };
}
function fpShort(h) { return h.slice(0, 16).replace(/(.{4})/g, '$1 ').trim(); }
function reportSheet(c, month) {
  var R = reportRecords(c, month), assets = c.assetIds.map(function (id) { return D.assetById[id]; });
  var mLabel = MONTHS_LONG[+month.slice(5) - 1] + ' ' + month.slice(0, 4);
  var insp = R.recs.filter(function (r) { return r.kind === 'Tyre check'; }), seen = {}; insp.forEach(function (r) { seen[r.assetId] = 1; });
  var unseen = assets.filter(function (a) { return !seen[a.id]; });
  var fits = D.fittings.filter(function (f) { return D.assetById[f.assetId].clientId === c.id && f.date.slice(0, 7) === month; });
  var tyresChecked = insp.reduce(function (s, r) { return s + r.data.split(';').length; }, 0);
  var defects = insp.reduce(function (s, r) { return s + r.data.split(';').filter(function (x) { return !/:Good$/.test(x); }).length; }, 0);
  var steerOld = assets.filter(function (a) { return a.tyreIds.some(function (id) { var t = D.tyreById[id]; return a.cls === 'HGV' && t.role === 'steer' && tyreAgeYears(t) >= 10; }); }).length;
  var issued = U.iso(U.day(month + '-01') + 31).slice(0, 7) + '-01';
  var code = 'TYRELOGIQ-VERIFY|' + c.id + '|' + month + '|' + R.fingerprint.slice(0, 32);
  /* what was done about each defect: a tyre changed at the same place on that vehicle, on or after the check, or a change on the plan */
  function doneFor(r) {
    var bad = r.visit.readings.filter(function (x) { return x.cond !== 'Good'; }), ch = bad.map(function (x) { var t = D.tyreById[x.tyreId]; return D.fittings.filter(function (f) { return f.assetId === r.assetId && f.date >= r.date && D.tyreById[f.tyreId].pos === t.pos; })[0]; }).filter(Boolean);
    return ch.length ? 'Defect recorded. ' + (ch.length === 1 ? 'Tyre' : ch.length + ' tyres') + ' changed ' + dShort(ch[0].date) + (ch.length < bad.length ? ', ' + (bad.length - ch.length) + ' on the plan' : '') : 'Defect recorded. Change is on the plan';
  }
  /* sound and legal, but within 2 mm of the point it is changed at: work to plan, not a defect */
  function near2(v) { return v.readings.filter(function (x) { var t = D.tyreById[x.tyreId]; return x.cond === 'Good' && Math.min.apply(null, x.tread) <= t.policyMm + 2; }).length; }
  var toPlan = insp.reduce(function (s, r) { return s + near2(r.visit); }, 0);
  var recycled = fits.filter(function (f) { return D.tyreById[f.tyreId].replaces; }).length;
  var tiles = [['Vehicles checked', (assets.length - unseen.length) + ' of ' + assets.length], ['Not checked, named below', unseen.length], ['Tyres checked', tyresChecked], ['Defects recorded', defects], ['Wheels fitted', fits.length], ['Re-torque checks recorded', fits.filter(function (f) { return f.retorque; }).length + ' of ' + fits.length], ['Steer tyres over 10 years', steerOld], ['Old tyres sent for recycling', recycled]];
  /* every reading the opening paragraph promises, tyre by tyre */
  var ageAt = function (dot, day) { var y = 2000 + +dot.slice(2), w = +dot.slice(0, 2); return ((day - (U.day(y + '-01-01') + (w - 1) * 7)) / 365.25).toFixed(1); };
  var every = insp.map(function (r) {
    var v = r.visit;
    return '<section class="rep-veh"><h4><b>' + esc(r.asset) + '</b><span>' + dLong(r.date) + (r.unit ? ', at ' + n(v.use) + r.unit : '') + '</span></h4><table class="rep-read"><thead><tr><th>Tyre</th><th>Tread, mm<small>inner, centre, outer</small></th><th>Pressure, psi<small>found, set</small></th><th>Age<small>years</small></th><th>Condition</th></tr></thead><tbody>' +
      v.readings.map(function (x) { var t = D.tyreById[x.tyreId], lo = Math.min.apply(null, x.tread); return '<tr' + (x.cond !== 'Good' || (t.legalMm !== null && lo < t.legalMm) || x.psi < t.targetPsi * 0.85 ? ' data-flag' : '') + '><td>' + esc(t.posLabel) + '</td><td>' + x.tread.map(function (y) { return y.toFixed(1); }).join(' &nbsp;') + '</td><td>' + x.psi + (x.psiSet !== x.psi ? ', ' + x.psiSet : '') + '</td><td>' + ageAt(x.dot, v.day) + '</td><td>' + esc(x.cond) + (t.legalMm === 1 && lo >= 1 && lo < 3 ? '<small>Legal. Plan a change</small>' : '') + '</td></tr>'; }).join('') + '</tbody></table></section>';
  }).join('');
  var missed = unseen.length ? '<section class="rep-missed"><h3>Not checked in ' + mLabel + '</h3><ul>' + unseen.map(function (a) { var L = D.visits.filter(function (v) { return v.assetId === a.id && v.date.slice(0, 7) <= month; }).pop(); return '<li><b>' + esc(a.ident) + '</b><span>' + esc(a.typeLabel) + '. ' + (L ? 'Last checked ' + dShort(L.date) : 'Not yet checked') + ', next due ' + dShort(L ? U.iso(U.nextDue(a, L.day)) : a.inspectionDue) + '</span></li>'; }).join('') + '</ul></section>' : '';
  var body = '<article class="rep" id="repDoc">' +
    '<header class="rep-head"><div class="rep-brand"><span><i class="doc-logo" role="img" aria-label="TyrelogIQ"></i>' + madeBy() + '</span></div><div class="rep-title"><b>Monthly tyre compliance report</b><small>' + esc(c.name) + ', ' + mLabel + '</small></div></header>' +
    '<p class="rep-lede">Tread, pressure, tyre age, wheel torque and defects for every ' + esc(c.name) + ' vehicle checked in ' + mLabel + (unseen.length ? ', and the ' + unseen.length + ' it did not' : '') + '. These are tyre checks. Safety inspections for your operator licence stay with you. Records are kept for at least 15 months, are time-stamped and each one is linked to the one before it, so any later change shows. Aligned with DVSA guidance on tyre checks in the Guide to Maintaining Roadworthiness.</p>' +
    '<h3 class="rep-big">' + (insp.length ? n(tyresChecked) + ' ' + plural(tyresChecked, 'tyre') + ' checked. ' + (defects ? defects + ' ' + plural(defects, 'defect') + ' found.' : 'No defects found.') + (toPlan ? ' ' + toPlan + ' to plan.' : '') : 'No tyre check fell due this month.') + '</h3>' +
    '<dl class="rep-led">' + tiles.map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>'; }).join('') + '</dl>' +
    '<table class="rep-table stack"><thead><tr><th>Date</th><th>Vehicle</th><th>Record</th><th>By</th><th>Result</th></tr></thead><tbody>' +
      R.recs.map(function (r) {
        var bits = r.data.split(';'), ok = bits.every(function (x) { return /:Good$/.test(x); });
        var minT = r.visit ? Math.min.apply(null, r.visit.readings.map(function (x) { return Math.min.apply(null, x.tread); })) : null;
        return '<tr><td>' + dShort(r.date) + '</td><td>' + esc(r.asset) + '</td><td>' + (r.visit ? 'Tyre check: ' + bits.length + ' tyres, lowest tread ' + minT.toFixed(1) + ' mm' : esc(r.show)) + '</td><td>' + esc(r.fitter) + '</td><td>' + (r.visit ? (ok ? 'No defect' : doneFor(r)) + (near2(r.visit) ? '. ' + near2(r.visit) + ' ' + plural(near2(r.visit), 'tyre') + ' to plan' : '') : (r.ok ? 'Done' : 'Open')) + '</td></tr>';
      }).join('') + (R.recs.length ? '' : '<tr><td colspan="5">No records for ' + mLabel + '.</td></tr>') +
    '</tbody></table>' + missed + (every ? '<h3 class="rep-every">Every reading</h3>' + every : '') +
    '<footer class="rep-foot">' + qrSvg(code, 112) + '<div><b>Record fingerprint</b><code>' + fpShort(R.fingerprint) + '</code><small>Issued ' + dLong(issued) + ' for ' + R.recs.length + ' records. Scan the code, or press Verify, to check that no record has been changed since this report was issued.</small></div></footer>' +
    '<p class="rep-sample">Made-up sample data.</p>' +
  '</article>' +
  '<div class="rep-actions"><button class="btn primary" id="repVerify">Verify this report</button><button class="btn" id="repPrint">Print or save as PDF</button><button class="btn" id="repCopy">Copy summary</button></div>' +
  '<section class="verify" id="verifyBox" hidden></section>';
  var dlg = sheet('Compliance report', esc(c.name) + ', ' + mLabel, body, 'is-sheet wide');
  $('#repPrint', dlg).addEventListener('click', printDoc);
  $('#repCopy', dlg).addEventListener('click', function () {
    var txt = 'TyrelogIQ monthly tyre compliance report, ' + c.name + ', ' + mLabel + '\n' + tiles.map(function (x) { return x[0] + ': ' + x[1]; }).join('\n') + '\nRecord fingerprint: ' + fpShort(R.fingerprint);
    try { navigator.clipboard.writeText(txt).then(function () { $('#repCopy', dlg).textContent = 'Copied'; }, function () { $('#repCopy', dlg).textContent = 'Copy not allowed here'; }); } catch { $('#repCopy', dlg).textContent = 'Copy not allowed here'; }
  });
  function verify(tamper) {
    var recs = R.recs.map(function (r) { return { kind: r.kind, date: r.date, asset: r.asset, data: r.data, hash: r.hash, visit: r.visit, fit: r.visit ? '' : r.ok }; }), readOf = function (r) { var m = r.visit && r.data.match(/([A-Z0-9]+):(\d+(?:\.\d)?)\//); if (!m) return r.fit ? 're-torque checked' : 're-torque open'; var x = r.visit.readings[0]; return D.tyreById[x.tyreId].posLabel.toLowerCase() + ' <b>' + (+m[2]).toFixed(1) + ' mm</b>'; };
    if (tamper && recs.length) { var i = Math.min(1, recs.length - 1); recs[i].data = recs[i].data.replace(/(\d+(?:\.\d)?)\//, function (m, v) { return (parseFloat(v) + 2).toFixed(1) + '/'; }); recs[i].tampered = true; }
    var prev = sha256('CAIRN|' + c.id + '|' + month), broken = -1;
    recs.forEach(function (r, i) { var h = sha256(prev + '|' + r.kind + '|' + r.date + '|' + r.asset + '|' + r.data); r.ok = h === r.hash && broken < 0; if (!r.ok && broken < 0) broken = i; r.calc = h; prev = h; });
    var good = broken < 0 && prev === R.fingerprint;
    $('#verifyBox', dlg).hidden = false;
    $('#verifyBox', dlg).innerHTML = '<div class="vf-top" data-ok="' + good + '"><span class="vf-icon" aria-hidden="true">' + (good ? '✓' : '!') + '</span><div><b>' + (good ? 'All ' + recs.length + ' records match the fingerprint issued with this report' : 'Record ' + (broken + 1) + ' has been changed since the report was issued') + '</b><small>' + (good ? 'Every record was re-checked and linked back to the first. Nothing has been altered.' : 'Its check no longer matches, and every record after it breaks the chain. The fingerprint does not match.') + '</small></div></div>' +
      '<ol class="vf-list">' + recs.map(function (r, i) { return '<li data-ok="' + r.ok + '" style="--i:' + i + '"><span>' + (i + 1) + '</span><span>' + dShort(r.date) + ', ' + esc(r.asset) + ', ' + (r.visit ? '' : 'wheel fitting, ') + readOf(r) + (r.tampered ? ' <em>edited</em>' : '') + '</span><code>' + r.calc.slice(0, 12) + '</code></li>'; }).join('') + '</ol>' +
      '<button class="btn small" id="vfTamper">' + (tamper ? 'Undo the change' : 'Show what a changed record looks like') + '</button>';
    $('#vfTamper', dlg).addEventListener('click', function () { verify(!tamper); });
  }
  $('#repVerify', dlg).addEventListener('click', function () { verify(false); $('#verifyBox', dlg).scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' }); });
}
var MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

