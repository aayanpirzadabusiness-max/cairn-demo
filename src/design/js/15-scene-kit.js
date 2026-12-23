/* ======================================================================
   SCENE KIT (DESIGN-BRIEF.md): instruments and guide lines shared by every screen.
   Each instrument is drawn from a value passed in; nothing here makes a figure up.
   ====================================================================== */
/* WORLD PICTURES: each was rendered from the real land with a known camera, so any place can be found on it exactly.
   worldAt(picture, lon, lat, w, h) gives the point in a box where the picture is shown edge to edge, or null if it is out of sight. */
var WORLD = {"ops":{"m":[[0.351826,-0.063229,0,2.025012],[0.102671,0.282039,0,-1.808838],[0.052634,0.144599,0,6.0],[0.052634,0.144599,0,6.0]],"x0":-464202,"y0":7902476,"s":[2880,1800]},"ops-p":{"m":[[0.477183,-0.075579,0,0.942014],[0.020499,0.129424,0,-2.458011],[0.009933,0.06267,0,6.0],[0.009933,0.06267,0,6.0]],"x0":-464202,"y0":7902476,"s":[1170,2340]},dawn:{m:[[-1.39089,-1.26592,0.0,72.28259],[0.23876,-0.26233,3.32465,-2.38395],[0.66931,-0.73538,-0.10609,4.95761],[0.66931,-0.73537,-0.10609,4.9596]],x0:-743579,y0:7670609,s:[2560,1440]},"dawn-p":{m:[[-2.65289,-1.37307,-0.0,108.66827],[0.12354,-0.23869,1.64243,1.57872],[0.45362,-0.87644,-0.16149,14.13851],[0.45362,-0.87644,-0.16149,14.14048]],x0:-743579,y0:7670609,s:[1170,2100]},north:{m:[[1.90969,-0.45268,0.0,-39.549],[0.17297,0.7297,3.40754,-24.18751],[0.22526,0.9503,-0.21493,-13.21687],[0.22526,0.95029,-0.21493,-13.21485]],x0:-743579,y0:7670609,s:[2560,1440]},west:{m:[[0.72838,2.01702,-0.0,-65.2379],[-0.23725,0.08567,3.8041,4.18409],[-0.93849,0.3389,-0.06616,27.58057],[-0.93849,0.3389,-0.06616,27.58252]],x0:-743579,y0:7670609,s:[2560,1440]}};
function worldAt(pic, lon, lat, w, h, up) {
  var P = WORLD[pic], R = 6378137, x = (R * lon * Math.PI / 180 - P.x0) / 1e4, y = (R * Math.asinh(Math.tan(lat * Math.PI / 180)) - P.y0) / 1e4, z = up || 0.012;
  var f = function (r) { return r[0] * x + r[1] * y + r[2] * z + r[3]; }, q = f(P.m[3]); if (q <= 0) return null;
  var u = (f(P.m[0]) / q + 1) / 2, v = (1 - f(P.m[1]) / q) / 2, k = Math.max(w / P.s[0], h / P.s[1]);
  return { x: w / 2 + (u - 0.5) * P.s[0] * k, y: h / 2 + (v - 0.5) * P.s[1] * k, far: q };
}
/* lights on the land: list = [{x, y, far, r, c}], drawn as a small core in a soft glow */
function worldLights(cv, list, alpha) {
  var d = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  var g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
  list.forEach(function (q, i) { var a = alpha ? alpha(q, i) : 1; if (a <= 0) return; var r = q.r || 2, c = q.c || '255,206,146', gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * 6); gr.addColorStop(0, 'rgba(' + c + ',' + (0.55 * a) + ')'); gr.addColorStop(0.35, 'rgba(' + c + ',' + (0.16 * a) + ')'); gr.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = gr; g.fillRect(q.x - r * 6, q.y - r * 6, r * 12, r * 12); g.fillStyle = 'rgba(255,246,230,' + a + ')'; g.beginPath(); g.arc(q.x, q.y, r * 0.8, 0, 7); g.fill(); });
}
/* segmented bar: total segments, the first `on` lit. Over `cap` segments it is drawn to scale instead of one each. */
function sceneSegs(total, on, o) {
  o = o || {};
  var cap = o.cap || 40, n = Math.min(total, cap), lit = total > cap ? Math.round(on / total * n) : on, h = '';
  if (total > cap && on > 0 && lit === 0) lit = 1;
  for (var i = 0; i < n; i++) h += '<i' + (i < lit ? ' class="on"' : '') + '></i>';
  return '<span class="segs' + (o.cls ? ' ' + o.cls : '') + '"' + (o.lv ? ' data-lv="' + o.lv + '"' : '') + ' aria-hidden="true">' + h + '</span>';
}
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
