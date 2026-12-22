/* ======================================================================
   SCENE KIT (DESIGN-BRIEF.md): instruments and guide lines shared by every screen.
   Each instrument is drawn from a value passed in; nothing here makes a figure up.
   ====================================================================== */
/* curved arc: v out of max over a 240 degree sweep, ticked every 5%, with a lit point at the value */
function sceneArc(v, max, o) {
  o = o || {};
  var s = o.size || 92, c = s / 2, r = c - 10, a0 = 150, sw = 240, f = max > 0 ? Math.max(0, Math.min(1, v / max)) : 0;
  var pt = function (deg, rad) { var t = deg * Math.PI / 180; return (c + rad * Math.cos(t)).toFixed(2) + ' ' + (c + rad * Math.sin(t)).toFixed(2); };
  var arc = function (from, to) { return 'M' + pt(from, r) + 'A' + r + ' ' + r + ' 0 ' + (to - from > 180 ? 1 : 0) + ' 1 ' + pt(to, r); };
  var ticks = '';
  for (var i = 0; i <= 20; i++) { var d = a0 + sw * i / 20; ticks += 'M' + pt(d, r + 5) + 'L' + pt(d, r + (i % 5 ? 7.5 : 10)); }
  var svg = '<svg class="arc" viewBox="0 0 ' + s + ' ' + s + '" width="' + s + '" height="' + s + '"' + (o.lv ? ' data-lv="' + o.lv + '"' : '') + ' aria-hidden="true"><path class="ak" d="' + ticks + '"/><path class="at" d="' + arc(a0, a0 + sw) + '"/>' +
    (f > 0.004 ? '<path class="av" d="' + arc(a0, a0 + sw * f) + '"/>' : '') + '<circle class="ad" r="2.6" transform="translate(' + pt(a0 + sw * f, r) + ')"/></svg>';
  return o.inner === undefined ? svg : '<span class="arc-w">' + svg + '<b>' + o.inner + '</b></span>';
}
/* segmented bar: total segments, the first `on` lit. Over `cap` segments it is drawn to scale instead of one each. */
function sceneSegs(total, on, o) {
  o = o || {};
  var cap = o.cap || 40, n = Math.min(total, cap), lit = total > cap ? Math.round(on / total * n) : on, h = '';
  if (total > cap && on > 0 && lit === 0) lit = 1;
  for (var i = 0; i < n; i++) h += '<i' + (i < lit ? ' class="on"' : '') + '></i>';
  return '<span class="segs' + (o.cls ? ' ' + o.cls : '') + '"' + (o.lv ? ' data-lv="' + o.lv + '"' : '') + ' aria-hidden="true">' + h + '</span>';
}
/* segmented bar in condition groups: parts = [[count, 'red'], [count, 'amber'], ...] */
function sceneSplit(parts, o) {
  o = o || {};
  var total = parts.reduce(function (s, p) { return s + p[0]; }, 0), cap = o.cap || 48, k = total > cap ? cap / total : 1, h = '';
  parts.forEach(function (p) { var n = p[0] ? Math.max(1, Math.round(p[0] * k)) : 0; for (var i = 0; i < n; i++) h += '<i class="' + p[1] + '"></i>'; });
  return '<span class="segs' + (o.cls ? ' ' + o.cls : '') + '" aria-hidden="true">' + h + '</span>';
}
/* condition as a shape and a word */
function sceneMark(lv, word) { return '<span class="sc-mark" data-lv="' + lv + '">' + esc(word) + '</span>'; }
/* guide lines. links = [{ a: [x, y] panel end, b: [x, y] point on the subject, lv, dim, run, v }]
   Each line leaves the panel straight (run px, sideways unless v), then goes direct to the point. */
function sceneTether(svg, w, h, links) {
  svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
  svg.innerHTML = links.map(function (k) {
    var ax = k.a[0], ay = k.a[1], bx = k.b[0], by = k.b[1], run = k.run === undefined ? 34 : k.run;
    var ex = k.v ? ax : ax + (bx < ax ? -run : run), ey = k.v ? ay + (by < ay ? -run : run) : ay, lv = k.lv ? ' data-lv="' + k.lv + '"' : '';
    var f = function (x) { return (Math.round(x * 2) / 2).toFixed(1); };
    return '<path class="tl' + (k.dim ? ' dim' : '') + '" d="M' + f(ax) + ' ' + f(ay) + 'L' + f(ex) + ' ' + f(ey) + 'L' + f(bx) + ' ' + f(by) + '"/>' +
      '<path class="tn" d="M' + f(ax) + ' ' + f(ay - 4.5) + 'l4.5 4.5 -4.5 4.5 -4.5 -4.5z"/>' +
      '<circle class="th"' + lv + ' cx="' + f(bx) + '" cy="' + f(by) + '" r="9"/><circle class="tn"' + lv + ' cx="' + f(bx) + '" cy="' + f(by) + '" r="4"/><circle class="td"' + lv + ' cx="' + f(bx) + '" cy="' + f(by) + '" r="1.5"/>';
  }).join('');
}
