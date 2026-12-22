/* ======================================================================
   Vehicle outline drawings (side view, facing left). The affected axle lights up.
   ====================================================================== */
/* Cab used by the unit, rigid, tanker: sleeper cab with roof deflector, facing left */
var CAB = 'M5 44 V19 Q5 11 10 9 L14 7 H36 Q39 7 39 10 V44';
var CABD = 'M14 7 Q22 1.5 37 2.5 V7 M7 12 H21 V25 H5.5 M23 10 V43 M23 10 H38 M33 27 H36.5 M23 37 H29 M23 40.5 H29 M5 29 H9 M5 31.5 H9 M5 34 H9 M3 36 H11 V42 H3 Z M2.5 10 V20 M2.5 10 H5.5 M2 21 H3.5';
var CABG = 'M7.5 12.5 H20.5 V24.5 H6 Z M24.5 12.5 H36.5 V22 H24.5 Z';
var CABF = 'M4 38.5 H7 M10 6 H12 M28 6 H30';
var ART = {
  unit:    { axles: [24, 114, 132], r: 8.5, body: CAB + ' M39 36 H154 V39.5 H39 M106 33 H140 V36',
             detail: CABD + ' M41 8 V34 M43.5 8 V34 M40 8 H44.5 M110 33 Q123 29.5 136 33 M45 37.5 H69 Q71 37.5 71 39.5 V43 Q71 45 69 45 H45 Q43 45 43 43 V39.5 Q43 37.5 45 37.5 M75 38 H91 V43.5 H75 Z M149 39.5 V45 H154',
             glass: CABG, fine: CABF + ' M51 40 H63 M51 42.5 H63 M79 40.5 H87 M150 41 H153' },
  rigid:   { axles: [24, 124], r: 8.5, body: CAB + ' M42 5 H155 V40 H42 Z M42 40 V44',
             detail: CABD + ' M42 8 H155 M42 35 H155 M64 8 V35 M86 8 V35 M108 8 V35 M130 8 V35 M150 5 V40 M38 41 H113 M38 44.5 H113 M58 41 V44.5 M78 41 V44.5 M98 41 V44.5 M146 40 V46 H155',
             glass: CABG, fine: CABF + ' M152 9 V13 M152 31 V35 M153 37 H155 M44 37 H48' },
  tanker:  { axles: [24, 118, 136], r: 8.5, body: CAB + ' M43 40 V21 Q43 11 54 11 H144 Q155 11 155 22 V40 Z',
             detail: CABD + ' M43 26 H155 M66 11 V40 M92 11 V40 M118 11 V40 M60 11 V6.5 H72 V11 M86 11 V6.5 H98 V11 M112 11 V6.5 H124 V11 M48 8 H150 M48 8 V11 M150 8 V11 M151 13 V40 M154 13 V40 M151 19 H154 M151 26 H154 M151 33 H154 M52 40 H100 V45.5 H52 Z M38 41 H107',
             glass: CABG, fine: CABF + ' M136 28 H146 V34 H136 Z M56 42.5 H96' },
  tipper:  { axles: [20, 38, 120, 138], r: 8, body: 'M3 44 V19 Q3 11 8 9 L12 7 H31 Q34 7 34 10 V44 M48 40 V14 L56 5 H155 V40 Z M38 37.5 H48',
             detail: 'M5 12 H17 V25 H3.5 M20 10 V43 M20 10 H33 M29 27 H32 M3 29 H7 M3 31.5 H7 M3 34 H7 M1.5 36 H8 V42 H1.5 Z M1 10 V20 M1 10 H3.5 M48 33 H155 M68 5 V33 M90 5 V33 M112 5 V33 M134 5 V33 M150 5 V40 M155 8 L159 6 M40 38 L50 21 M58 5 Q60 1.5 66 2 H150 M56 5 H155 M52 40 V44 H104 V40',
             glass: 'M5.5 12.5 H16.5 V24.5 H4 Z M21.5 12.5 H32 V22 H21.5 Z', fine: 'M2 38.5 H5 M60 36 H64 M150 36 H153 M56 42 H100' },
  trailer: { axles: [112, 128, 144], r: 8, body: 'M3 5 H157 V38 H3 Z',
             detail: 'M3 8 H157 M3 33 H157 M16 8 V33 M29 8 V33 M42 8 V33 M55 8 V33 M68 8 V33 M81 8 V33 M94 8 V33 M107 8 V33 M120 8 V33 M133 8 V33 M146 8 V33 M152 5 V38 M34 38 V48 M30 48 H38 M40 38 V48 M8 38 V41 H18 M20 39 H100 M20 42.5 H100 M45 39 V42.5 M72 39 V42.5 M150 38 V44 H157',
             glass: '', fine: 'M16 30 V33 M29 30 V33 M42 30 V33 M55 30 V33 M68 30 V33 M81 30 V33 M94 30 V33 M107 30 V33 M120 30 V33 M133 30 V33 M146 30 V33 M154 35 H156' },
  van:     { axles: [32, 128], r: 9, body: 'M5 44 V31 L15 16 Q19 9 27 9 H150 Q156 9 156 15 V44 Z',
             detail: 'M44 9 V44 M90 9 V41 M150 9 V44 M3 37 H12 V44 H3 M154 39 H158 V44 H154 M36 24 H41 M84 24 H88 M90 12 H150 M5 33 H10 M27 9 L29 5 H140 L142 9 M2 18 V25 M2 18 H8',
             glass: 'M17 27 L24.5 15 Q26 13 29 13 H41 V27 Z M48 13 H86 V25 H48 Z', fine: 'M5 35 H9 M151 18 H154 V26 H151 M154 36 H156' },
  car:     { axles: [36, 122], r: 9.5, body: 'M5 44 V34 Q5 29 11 28 L33 25 L49 12 Q53 10 58 10 H111 Q117 10 120 14 L135 26 Q152 28 155 33 V44 Z',
             detail: 'M84 10 V43 M50 25 V43 M118 25 V43 M5 38 H13 M150 37 H155 M70 28 H76 M102 28 H108 M44 24 V21 H40',
             glass: 'M38 25 L51 14 H81 V25 Z M87 14 H109 Q112 14 114 16.5 L121 25 H87 Z', fine: 'M6 31 H12 M150 30 H154 M52 43 H116' },
  pickup:  { axles: [32, 124], r: 10, body: 'M4 44 V33 Q4 30 8 29.5 L22 28 L35 12 Q37 10 40 10 H79 L85 26 H156 V44 Z',
             detail: 'M85 26 V44 M85 29 H156 M58 12 V43 M4 38 H12 M151 30 V36 M52 30 H56 M80 32 H84 M30 22 V18 H26',
             glass: 'M27 27 L37.5 14 Q38.5 13 40 13 H56 V27 Z M60 13 H77 L82 27 H60 Z', fine: 'M5 32 H11 M152 32 H155' },
  tractor: { axles: [32, 116], r: [13, 21], body: 'M8 37 V24 Q8 22 10 22 H84 V37 M84 22 V5 Q84 3 86 3 H123 Q125 3 125.5 5 L129 21 V35',
             detail: 'M8 26 H4 V34 H8 M12 22 V37 M70 22 V8 H74 V22 M86 22 V36 M80 37 H88 M80 40.5 H88 M90 4 L91 20 M60 22 V30 H84 M129 27 H138 L141 31 M134 27 V33',
             glass: 'M88 6 H121.5 L124.5 19 H88 Z', fine: 'M15 25 V34 M19 25 V34 M23 25 V34 M106 6 V19' , guard: [[1, 26]] },
  tele:    { axles: [38, 122], r: [12.5, 12.5], body: 'M12 42 V30 H148 V42 M28 30 V9 H50 L54 30 M146 30 L142 21 L18 4.5',
             detail: 'M14 4.5 V18 H3 M14 4.5 H18 M133 20 L22 6.5 M86 13 L88 9 M66 30 L86 15 M140 30 V42 M148 34 H152 V42 H148 M36 30 V40 M62 30 V36 M100 30 V36 M110 34 H124',
             glass: 'M31 12 H48.5 L52 27 H31 Z', fine: 'M3 18 H14 M3 15.5 H11 M118 23 L116 26 M34 24 H38' }
};
/* mudguards over each axle group, drawn above the tyres */
function artGuards(a, radii, gy) {
  var groups = [], cur = null;
  a.axles.forEach(function (x, i) {
    var r = radii[i];
    if (cur && x - cur.x2 < 2 * r + 8 && r === cur.r) { cur.x2 = x; } else { cur = { x1: x, x2: x, r: r }; groups.push(cur); }
  });
  return groups.map(function (g) {
    var R = g.r + 2.6, cy = gy - g.r;
    return 'M' + (g.x1 - R) + ' ' + cy + ' A' + R + ' ' + R + ' 0 0 1 ' + g.x1 + ' ' + (cy - R).toFixed(1) + (g.x2 > g.x1 ? ' H' + g.x2 : '') + ' A' + R + ' ' + R + ' 0 0 1 ' + (g.x2 + R) + ' ' + cy;
  }).join(' ');
}
function vehicleArt(type, lit, width) {
  var a = ART[type] || ART.van, W = 160, h = 52, gy = 51, w = width || 120, small = w < 100;
  var radii = a.axles.map(function (_, i) { return Array.isArray(a.r) ? a.r[i] : a.r; });
  var wheels = a.axles.map(function (x, i) {
    var r = radii[i], cy = gy - r;
    var on = lit && lit.axle === i + 1;
    var nuts = '';
    if (!small) for (var k = 0; k < (r > 11 ? 8 : 6); k++) {
      var t = k / (r > 11 ? 8 : 6) * Math.PI * 2, rr = r * 0.34;
      nuts += '<circle class="nut" cx="' + (x + rr * Math.cos(t)).toFixed(1) + '" cy="' + (cy + rr * Math.sin(t)).toFixed(1) + '" r="' + Math.max(0.45, r * 0.06).toFixed(2) + '"/>';
    }
    return '<g class="wheel-g' + (on ? ' lit lit-' + lit.level : '') + '"><circle class="wheel" cx="' + x + '" cy="' + cy + '" r="' + r + '"/>' +
      (small ? '' : '<circle class="tread" cx="' + x + '" cy="' + cy + '" r="' + (r - 1.1).toFixed(1) + '"/>') +
      '<circle class="rim" cx="' + x + '" cy="' + cy + '" r="' + (r * 0.56).toFixed(1) + '"/>' + nuts +
      '<circle class="hub" cx="' + x + '" cy="' + cy + '" r="' + Math.max(1.4, r * 0.17).toFixed(1) + '"/></g>';
  }).join('');
  var label = lit ? 'Axle ' + lit.axle + ' highlighted' : 'Vehicle outline';
  var hgt = Math.round(w * h / W);
  return '<svg class="vehicle-art' + (small ? ' is-small' : '') + '" width="' + w + '" height="' + hgt + '" viewBox="0 0 ' + W + ' ' + h + '" role="img" aria-label="' + label + '">' +
    '<line class="ground" x1="0" y1="' + (gy + 0.5) + '" x2="' + W + '" y2="' + (gy + 0.5) + '"/>' +
    (a.glass ? '<path class="glass" d="' + a.glass + '"/>' : '') +
    '<path class="body" d="' + a.body + '"/><path class="detail" d="' + a.detail + '"/>' +
    (!small && a.fine ? '<path class="fine" d="' + a.fine + '"/>' : '') +
    wheels + '<path class="guard" d="' + artGuards(a, radii, gy) + '"/></svg>';
}
function litFor(assetId) {
  var w = worstOf(assetId);
  if (!w) return null;
  return { axle: w.tyre ? w.tyre.axle : 0, level: w.level };
}

function plate(a) {
  if (a.reg) return '<span class="reg" title="Sample registration">' + esc(a.reg) + '</span>';
  return '<span class="reg id" title="' + (a.type === 'trailer' ? 'Trailer ID' : 'Fleet number') + '">' + esc(a.ident) + '</span>';
}
var SPILL = { green: 'Compliant', amber: 'Advisory', red: 'Critical' };
function sPill(level, text) { return '<span class="spill ' + level + '">' + esc(text || SPILL[level]) + '</span>'; }
function statusWord(level, text) { return '<span class="status ' + level + '">' + esc(text) + '</span>'; }

