/* ======================================================================
   MAP DATA ENGINE
   Every street, lane, track and alley (OpenStreetMap), real relief (SRTM / EU-DEM), contours and
   firth depths, served from small lazy packs in data/map/. One pack per area, fetched only when a
   view needs it, cached for offline use. Shared by the 3D map (MapLibre) and the 2D canvas map.
   ====================================================================== */
var MAPDATA = (function () {
  var index = null, packs = {}, order = [], LIMIT = 48;
  var REGION = [-6.6, 56.6, -2.7, 58.75];
  function getIndex() {
    if (!index) index = fetch('data/map/index.json').then(function (r) { if (!r.ok) throw new Error('index'); return r.json(); })
      .then(function (j) { j.set = {}; j.packs.forEach(function (p) { j.set[p] = 1; }); REGION = j.region || REGION; return j; })
      .catch(function (e) { index = null; throw e; });
    return index;
  }
  function packOf(z, x, y) { return z <= 8 ? 'w' : z <= 10 ? '9-' + (x >> (z - 9)) + '-' + (y >> (z - 9)) : '10-' + (x >> (z - 10)) + '-' + (y >> (z - 10)); }
  function b64bytes(s) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function inflate(buf) {
    if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('no gzip'));
    return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  function parse(ab) {
    var u = new Uint8Array(ab), dv = new DataView(ab);
    if (u[0] !== 67 || u[1] !== 80 || u[2] !== 75 || u[3] !== 49) throw new Error('pack');
    var n = dv.getUint32(4, true), idx = JSON.parse(new TextDecoder().decode(u.subarray(8, 8 + n)));
    return { idx: idx, bytes: u, off: 8 + n };
  }
  function load(id) {
    if (packs[id]) { order.splice(order.indexOf(id), 1); order.push(id); return packs[id]; }
    packs[id] = getIndex().then(function (j) {
      if (!j.set[id]) return null;
      return fetch('data/map/' + id + '.json?v=' + j.v).then(function (r) { if (!r.ok) throw new Error(id); return r.json(); }).then(function (o) { return inflate(b64bytes(o.gz)); }).then(parse);
    }).catch(function (e) { delete packs[id]; order.splice(order.indexOf(id), 1); throw e; });
    order.push(id);
    while (order.length > LIMIT) delete packs[order.shift()];
    return packs[id];
  }
  function tile(kind, z, x, y) {
    return load(packOf(z, x, y)).then(function (p) {
      if (!p) return null;
      var e = p.idx[kind + '/' + z + '/' + x + '/' + y];
      return e ? p.bytes.slice(p.off + e[0], p.off + e[0] + e[1]) : null;
    });
  }
  function inRegion(z, x, y) {
    var n = Math.pow(2, z), lon0 = x / n * 360 - 180, lon1 = (x + 1) / n * 360 - 180;
    var lat = function (yy) { var a = Math.PI - 2 * Math.PI * yy / n; return 180 / Math.PI * Math.atan(0.5 * (Math.exp(a) - Math.exp(-a))); };
    return lon1 > REGION[0] && lon0 < REGION[2] && lat(y) > REGION[1] && lat(y + 1) < REGION[3];
  }
  var glyphs = null;
  function glyph(stack, range) {
    if (!glyphs) glyphs = fetch('data/glyphs.json').then(function (r) { if (!r.ok) throw new Error('glyphs'); return r.json(); }).catch(function (e) { glyphs = null; throw e; });
    return glyphs.then(function (g) { var s = g[stack + '/' + range]; return s ? b64bytes(s).buffer : new ArrayBuffer(0); });
  }
  return { tile: tile, index: getIndex, inRegion: inRegion, glyph: glyph, region: function () { return REGION; } };
})();

/* Mapbox Vector Tile decoder (for the 2D canvas map; the 3D map decodes in MapLibre's worker) */
function decodeMVT(u8) {
  var pos = 0, end = u8.length, layers = {};
  function varint() { var r = 0, s = 0, b; do { b = u8[pos++]; r += (b & 0x7f) * Math.pow(2, s); s += 7; } while (b >= 0x80); return r; }
  function skip(t) { if (t === 0) varint(); else if (t === 1) pos += 8; else if (t === 2) { var n = varint(); pos += n; } else if (t === 5) pos += 4; }
  function packed(lim) { var out = []; while (pos < lim) out.push(varint()); return out; }
  function str(len) { var s = new TextDecoder().decode(u8.subarray(pos, pos + len)); pos += len; return s; }
  function value(lim) {
    var v = null;
    while (pos < lim) {
      var k = varint(), f = k >> 3, t = k & 7;
      if (f === 1) v = str(varint());
      else if (f === 2) { v = new DataView(u8.buffer, u8.byteOffset + pos, 4).getFloat32(0, true); pos += 4; }
      else if (f === 3) { v = new DataView(u8.buffer, u8.byteOffset + pos, 8).getFloat64(0, true); pos += 8; }
      else if (f === 4 || f === 5) v = varint();
      else if (f === 6) { var z = varint(); v = (z >>> 1) ^ -(z & 1); }
      else if (f === 7) v = !!varint();
      else skip(t);
    }
    return v;
  }
  while (pos < end) {
    var key = varint();
    if ((key >> 3) !== 3) { skip(key & 7); continue; }
    var ll = varint(), lend = pos + ll, name = '', keys = [], vals = [], feats = [], extent = 4096;
    while (pos < lend) {
      var k2 = varint(), f2 = k2 >> 3;
      if (f2 === 1) name = str(varint());
      else if (f2 === 3) keys.push(str(varint()));
      else if (f2 === 4) { var vn = varint(), vl = pos + vn; vals.push(value(vl)); pos = vl; }
      else if (f2 === 5) extent = varint();
      else if (f2 === 2) {
        var fl = varint(), fend = pos + fl, tags = [], type = 0, geom = [];
        while (pos < fend) {
          var k3 = varint(), f3 = k3 >> 3;
          if (f3 === 2) { var tl = varint(); tags = packed(pos + tl); }
          else if (f3 === 3) type = varint();
          else if (f3 === 4) { var gl = varint(); geom = packed(pos + gl); }
          else skip(k3 & 7);
        }
        feats.push({ tags: tags, type: type, geom: geom });
      } else skip(k2 & 7);
    }
    var L = layers[name] || (layers[name] = { extent: extent, features: [] });
    feats.forEach(function (ft) {
      var p = {}; for (var i = 0; i < ft.tags.length; i += 2) p[keys[ft.tags[i]]] = vals[ft.tags[i + 1]];
      var rings = [], cur = null, x = 0, y = 0, i2 = 0, g2 = ft.geom;
      while (i2 < g2.length) {
        var cmd = g2[i2] & 7, cnt = g2[i2] >> 3; i2++;
        if (cmd === 7) { if (cur && cur.length) cur.push(cur[0], cur[1]); continue; }
        for (var c = 0; c < cnt; c++) {
          var dx = g2[i2++], dy = g2[i2++];
          x += (dx >>> 1) ^ -(dx & 1); y += (dy >>> 1) ^ -(dy & 1);
          if (cmd === 1) { cur = [x, y]; rings.push(cur); } else cur.push(x, y);
        }
      }
      L.features.push({ type: ft.type, p: p, rings: rings });
    });
  }
  return layers;
}

/* Terrarium elevation tiles: missing ones come from their parent, decoded and upsampled smoothly */
var DEMTILE = (function () {
  var flat = null;
  function canvas(w, h) { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function toBuf(c) { return (c.convertToBlob ? c.convertToBlob({ type: 'image/png' }) : new Promise(function (res) { c.toBlob(res, 'image/png'); })).then(function (b) { return b.arrayBuffer(); }); }
  function flatTile() {
    if (!flat) { var c = canvas(256, 256), x = c.getContext('2d'); x.fillStyle = 'rgb(128,0,0)'; x.fillRect(0, 0, 256, 256); flat = toBuf(c); }
    return flat.then(function (b) { return b.slice(0); });
  }
  function heights(bytes) {
    return createImageBitmap(new Blob([bytes])).then(function (bm) {
      var c = canvas(256, 256), x = c.getContext('2d'); x.drawImage(bm, 0, 0);
      var d = x.getImageData(0, 0, 256, 256).data, h = new Float32Array(65536);
      for (var i = 0; i < 65536; i++) h[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
      return h;
    });
  }
  function upsample(pz, px, py, z, x, y, bytes) {
    return heights(bytes).then(function (h) {
      var k = Math.pow(2, z - pz), ox = (x - px * k) * 256 / k, oy = (y - py * k) * 256 / k, s = 1 / k;
      var c = canvas(256, 256), cx = c.getContext('2d'), img = cx.createImageData(256, 256), d = img.data;
      for (var j = 0; j < 256; j++) for (var i = 0; i < 256; i++) {
        var fx = Math.min(254.999, Math.max(0, ox + i * s)), fy = Math.min(254.999, Math.max(0, oy + j * s)), x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0;
        var v = (h[y0 * 256 + x0] * (1 - tx) + h[y0 * 256 + x0 + 1] * tx) * (1 - ty) + (h[(y0 + 1) * 256 + x0] * (1 - tx) + h[(y0 + 1) * 256 + x0 + 1] * tx) * ty;
        var e = Math.round(v) + 32768, o = (j * 256 + i) * 4;
        d[o] = e >> 8; d[o + 1] = e & 255; d[o + 2] = 0; d[o + 3] = 255;
      }
      cx.putImageData(img, 0, 0);
      return toBuf(c);
    });
  }
  function get(z, x, y) {
    return MAPDATA.tile('d', z, x, y).then(function (b) {
      if (b) return b.buffer.byteLength === b.length ? b.buffer : b.slice().buffer;
      if (z >= 9 && MAPDATA.inRegion(z, x, y)) return flatTile();        // open sea inside the region
      var pz = z - 1, px = x >> 1, py = y >> 1;
      function up() {
        if (pz < 6) return flatTile();
        return MAPDATA.tile('d', pz, px, py).then(function (pb) { if (pb) return upsample(pz, px, py, z, x, y, pb); pz--; px >>= 1; py >>= 1; return up(); });
      }
      return up();
    }).catch(function () { return flatTile(); });
  }
  return { get: get };
})();

window.CAIRN.map = { data: MAPDATA, decode: decodeMVT, dem: DEMTILE };   /* for the automated checks */
var mapProtocols = false;
function registerMapProtocols(ml) {
  if (mapProtocols) return; mapProtocols = true;
  ml.addProtocol('cairnv', function (params) {
    var m = params.url.match(/(\d+)\/(\d+)\/(\d+)/);
    return MAPDATA.tile('v', +m[1], +m[2], +m[3]).then(function (b) { return { data: b ? b.buffer : new ArrayBuffer(0) }; }, function () { return { data: new ArrayBuffer(0) }; });
  });
  ml.addProtocol('cairnglyph', function (params) {
    var m = params.url.match(/cairnglyph:\/\/([^/]+)\/(\d+-\d+)/);
    return MAPDATA.glyph(decodeURIComponent(m[1]).split(',')[0], m[2]).then(function (b) { return { data: b }; }, function () { return { data: new ArrayBuffer(0) }; });
  });
  ml.addProtocol('cairnd', function (params) {
    var m = params.url.match(/(\d+)\/(\d+)\/(\d+)/);
    return DEMTILE.get(+m[1], +m[2], +m[3]).then(function (b) { return { data: b }; });
  });
}

/* UK route shields: primary routes green with yellow numbers, other A and B roads white */
var PRIMARY_ROUTES = ['A9', 'A82', 'A835', 'A96', 'A87', 'A830', 'A99', 'A86', 'A95', 'A889'];
function osmPalette(light) {
  return light ? {
    t1: '#0A5F74', t1c: '#063F4D', t2: '#FFFFFF', t2c: '#8497A0', t3: '#FFFFFF', t3c: '#9FB0B6', t4: '#FFFFFF', t4c: '#B3C0C4', trk: '#7E9399', lo2: '#7D9097', lo3: '#98A9AF', lo4: '#A9B8BD',
    water: '#B9CED4', river: '#9FBEC7', build: '#D3DBDA', buildLine: '#A5B3B2', ind: 'rgba(10,107,130,.07)', indLine: 'rgba(10,107,130,.28)',
    contour: 'rgba(48,78,88,.16)', contourIdx: 'rgba(48,78,88,.30)', bathy: 'rgba(10,107,130,.22)', label: '#22343A', labelSoft: '#4D6168', halo: '#F4F6F4', steep: '#B76A00', estate: '#0A6B82', coast: '#7F9AA2' }
  : {
    t1: '#86D9EC', t1c: '#04131A', t2: '#AFC4CA', t2c: '#04131A', t3: '#6F8E96', t3c: '#06171D', t4: '#4F6B73', t4c: '#06171D', trk: '#4F6B73', lo2: '#AFC4CA', lo3: '#6F8E96', lo4: '#4F6B73',
    water: '#06161C', river: '#0F3B48', build: '#15303A', buildLine: '#21434F', ind: 'rgba(70,200,226,.05)', indLine: 'rgba(70,200,226,.22)',
    contour: 'rgba(150,215,232,.09)', contourIdx: 'rgba(150,215,232,.20)', bathy: 'rgba(70,200,226,.13)', label: '#C9DDE2', labelSoft: '#8FAAB1', halo: '#06141A', steep: '#F6B23C', estate: '#7FD6EA', coast: '#2C6676' };
}
function osmSources() {
  return {
    osm: { type: 'vector', tiles: ['cairnv://{z}/{x}/{y}'], minzoom: 6, maxzoom: 14, bounds: [-8.45, 55.77, -1.40, 59.54], attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' },
    rmask: { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[-6.6, 56.6], [-2.7, 56.6], [-2.7, 58.75], [-6.6, 58.75], [-6.6, 56.6]]] } } }
  };
}
function zw(stops) { var e = ['interpolate', ['exponential', 1.6], ['zoom']]; stops.forEach(function (s) { e.push(s[0], s[1]); }); return e; }
/* Layers that sit under the vehicles: land detail, water, relief lines, every road tier */
function osmLayersBelow(P, light, sea, land) {
  var O = osmPalette(light), tier = function (t) { return ['==', ['get', 'tier'], t]; };
  var W = {
    1: [[6, 1.2], [8, 2], [10, 2.6], [12, 3.6], [14, 6], [16, 12], [18, 28]],
    2: [[8, 0.6], [10, 1.2], [12, 2.2], [14, 4.4], [16, 9], [18, 22]],
    3: [[11, 0.7], [12, 1.2], [14, 2.8], [16, 6.5], [18, 16]],
    4: [[13, 0.5], [14, 1.1], [16, 3.4], [18, 9]]
  };
  var cas = function (t) { return zw(W[t].map(function (s) { return [s[0], s[0] >= 12 ? s[1] + (t === 4 ? 1.2 : 1.8) : s[1]]; })); };
  return [
    { id: 'rmask', type: 'fill', source: 'rmask', minzoom: 8.8, paint: { 'fill-color': sea, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 8.8, 0, 9, 1] } },
    { id: 'vland', type: 'fill', source: 'osm', 'source-layer': 'land', minzoom: 8.8, paint: { 'fill-color': land, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 8.8, 0, 9, 1] } },
    { id: 'landuse', type: 'fill', source: 'osm', 'source-layer': 'landuse', paint: { 'fill-color': O.ind, 'fill-outline-color': O.indLine } },
    { id: 'water', type: 'fill', source: 'osm', 'source-layer': 'water', paint: { 'fill-color': O.water } },
    { id: 'waterway', type: 'line', source: 'osm', 'source-layer': 'waterway', paint: { 'line-color': O.river, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, ['case', ['==', ['get', 'k'], 'river'], 0.8, 0.3], 15, ['case', ['==', ['get', 'k'], 'river'], 3.5, 1]] } },
    { id: 'bathy', type: 'line', source: 'osm', 'source-layer': 'bathy', paint: { 'line-color': O.bathy, 'line-width': ['match', ['get', 'depth'], 50, 1, 100, 1.1, 0.7], 'line-dasharray': [3, 2] } },
    { id: 'contour', type: 'line', source: 'osm', 'source-layer': 'contour', paint: { 'line-color': ['case', ['==', ['get', 'idx'], 1], O.contourIdx, O.contour], 'line-width': ['case', ['==', ['get', 'idx'], 1], 1, 0.6] } },
    { id: 'vcoast', type: 'line', source: 'osm', 'source-layer': 'land', minzoom: 9, paint: { 'line-color': O.coast, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.8, 14, 1.6], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0, 9.4, 1] } },
    { id: 'building', type: 'fill', source: 'osm', 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': O.build, 'fill-outline-color': O.buildLine, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 14.6, 1] } },
    /* casings, lowest tier first */
    { id: 'road-t4-case', type: 'line', source: 'osm', 'source-layer': 'road', minzoom: 14, filter: ['all', tier(4), ['!=', ['get', 'cls'], 'track']], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': O.t4c, 'line-width': cas(4) } },
    { id: 'road-t3-case', type: 'line', source: 'osm', 'source-layer': 'road', minzoom: 12, filter: tier(3), layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': O.t3c, 'line-width': cas(3) } },
    { id: 'road-t2-case', type: 'line', source: 'osm', 'source-layer': 'road', minzoom: 11, filter: tier(2), layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': O.t2c, 'line-width': cas(2) } },
    { id: 'road-t1-case', type: 'line', source: 'osm', 'source-layer': 'road', minzoom: 10, filter: tier(1), layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': O.t1c, 'line-width': cas(1) } },
    /* fills */
    { id: 'road-track', type: 'line', source: 'osm', 'source-layer': 'road', filter: ['all', tier(4), ['==', ['get', 'cls'], 'track']], paint: { 'line-color': O.trk, 'line-width': zw([[13, 0.6], [16, 1.6], [18, 3]]), 'line-dasharray': [2.2, 1.6] } },
    { id: 'road-t4', type: 'line', source: 'osm', 'source-layer': 'road', filter: ['all', tier(4), ['!=', ['get', 'cls'], 'track']], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['interpolate', ['linear'], ['zoom'], 13.5, O.lo4, 14.5, O.t4], 'line-width': zw(W[4]) } },
    { id: 'road-t3', type: 'line', source: 'osm', 'source-layer': 'road', filter: tier(3), layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['interpolate', ['linear'], ['zoom'], 11.5, O.lo3, 12.5, O.t3], 'line-width': zw(W[3]) } },
    { id: 'road-t2', type: 'line', source: 'osm', 'source-layer': 'road', filter: tier(2), layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['interpolate', ['linear'], ['zoom'], 10.5, O.lo2, 11.5, O.t2], 'line-width': zw(W[2]), 'line-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.7, 11, 1] } },
    { id: 'road-t1-glow', type: 'line', source: 'osm', 'source-layer': 'road', filter: tier(1), maxzoom: 12, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': P.roadGlow, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 5, 10, 12], 'line-blur': ['interpolate', ['linear'], ['zoom'], 6, 3, 10, 7] } },
    { id: 'road-t1', type: 'line', source: 'osm', 'source-layer': 'road', filter: tier(1), layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': O.t1, 'line-width': zw(W[1]) } },
    { id: 'steep', type: 'line', source: 'osm', 'source-layer': 'steep', layout: { 'line-cap': 'butt' }, paint: { 'line-color': O.steep, 'line-width': zw([[10, 1.2], [14, 2.6], [17, 5]]), 'line-dasharray': [1, 0.8], 'line-opacity': 0.9 } }
  ];
}
/* Labels: road numbers on shields, street names along the street, places, estates, contour heights */
function osmLabels(light) {
  var O = osmPalette(light), ref1 = ['slice', ['concat', ['get', 'ref'], ';'], 0, ['index-of', ';', ['concat', ['get', 'ref'], ';']]];
  return [
    { id: 'contour-label', type: 'symbol', source: 'osm', 'source-layer': 'contour', minzoom: 12, filter: ['==', ['get', 'idx'], 1], layout: { 'symbol-placement': 'line', 'text-field': ['concat', ['to-string', ['get', 'ele']], ' m'], 'text-font': ['PlexMedium'], 'text-size': 10, 'symbol-spacing': 420, 'text-max-angle': 25 }, paint: { 'text-color': O.labelSoft, 'text-halo-color': O.halo, 'text-halo-width': 1.2 } },
    { id: 'steep-label', type: 'symbol', source: 'osm', 'source-layer': 'steep', minzoom: 12, layout: { 'symbol-placement': 'line-center', 'text-field': ['concat', 'Steep ', ['to-string', ['get', 'g']], '%'], 'text-font': ['PlexSemiBold'], 'text-size': 10.5, 'text-max-angle': 30 }, paint: { 'text-color': O.steep, 'text-halo-color': O.halo, 'text-halo-width': 1.4 } },
    { id: 'road-name', type: 'symbol', source: 'osm', 'source-layer': 'road', minzoom: 12, filter: ['all', ['has', 'name'], ['any', ['<=', ['get', 'tier'], 3], ['>=', ['zoom'], 15]]], layout: { 'symbol-placement': 'line', 'symbol-sort-key': ['get', 'tier'], 'text-field': ['get', 'name'], 'text-font': ['PlexMedium'], 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 10, 16, 13.5], 'text-letter-spacing': 0.02, 'symbol-spacing': 260, 'text-max-angle': 30, 'text-padding': 4 }, paint: { 'text-color': O.label, 'text-halo-color': O.halo, 'text-halo-width': 1.5 } },
    { id: 'road-shield', type: 'symbol', source: 'osm', 'source-layer': 'road', minzoom: 7, filter: ['all', ['has', 'ref'], ['<=', ['get', 'tier'], 2], ['any', ['>=', ['zoom'], 10], ['in', ref1, ['literal', PRIMARY_ROUTES]]]], layout: { 'symbol-placement': 'line', 'symbol-spacing': ['interpolate', ['linear'], ['zoom'], 7, 220, 12, 420], 'text-field': ref1, 'text-font': ['PlexSemiBold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 7, 9.5, 12, 11], 'text-rotation-alignment': 'viewport', 'icon-rotation-alignment': 'viewport', 'icon-image': ['case', ['in', ref1, ['literal', PRIMARY_ROUTES]], 'shield-p', 'shield-w'], 'icon-text-fit': 'both', 'icon-text-fit-padding': [2, 5, 1, 5], 'symbol-sort-key': ['get', 'tier'] }, paint: { 'text-color': ['case', ['in', ref1, ['literal', PRIMARY_ROUTES]], '#FFD84D', '#111111'] } },
    { id: 'estate-label', type: 'symbol', source: 'osm', 'source-layer': 'poi', minzoom: 13, layout: { 'text-field': ['get', 'name'], 'text-font': ['PlexSemiBold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 13, 10.5, 16, 13], 'text-max-width': 9, 'text-letter-spacing': 0.02 }, paint: { 'text-color': O.estate, 'text-halo-color': O.halo, 'text-halo-width': 1.5 } },
    { id: 'place-label', type: 'symbol', source: 'osm', 'source-layer': 'place', filter: ['!', ['in', ['get', 'name'], ['literal', Object.keys(TOWN_RANK)]]], layout: { 'text-field': ['get', 'name'], 'text-font': ['match', ['get', 'k'], ['town', 'city'], ['literal', ['PlexSemiBold']], ['literal', ['PlexMedium']]], 'text-size': ['match', ['get', 'k'], ['town', 'city'], 13, 'village', 12, 11], 'symbol-sort-key': ['get', 'r'], 'text-padding': 6 }, paint: { 'text-color': ['match', ['get', 'k'], ['town', 'city', 'village'], O.label, O.labelSoft], 'text-halo-color': O.halo, 'text-halo-width': 1.5 } }
  ];
}
function shieldImage(fill, stroke) {
  var dpr = 2, w = 18, h = 16, c = document.createElement('canvas'); c.width = w * dpr; c.height = h * dpr;
  var x = c.getContext('2d'); x.scale(dpr, dpr);
  x.fillStyle = fill; x.strokeStyle = stroke; x.lineWidth = 1.2;
  x.beginPath(); if (x.roundRect) x.roundRect(0.75, 0.75, w - 1.5, h - 1.5, 3); else x.rect(0.75, 0.75, w - 1.5, h - 1.5); x.fill(); x.stroke();
  return { width: c.width, height: c.height, data: x.getImageData(0, 0, c.width, c.height).data, pixelRatio: dpr };
}
function addShields(map) {
  [['shield-p', '#00703C', '#FFFFFF'], ['shield-w', '#FFFFFF', '#1A1A1A']].forEach(function (s) {
    if (map.hasImage(s[0])) map.removeImage(s[0]);
    map.addImage(s[0], shieldImage(s[1], s[2]), { pixelRatio: 2, stretchX: [[8, 28]], stretchY: [[8, 24]], content: [6, 5, 30, 27] });
  });
}
/* Embedded overview roads stay only until the street packs load (or if they cannot) */
function useStreetPacks(map) {
  MAPDATA.index().then(function (j) {
    if (!map || !map.getStyle() || j.layers.indexOf('road') < 0) return;
    ['road-glow', 'road', 'corridor', 'corridor-glow'].forEach(function (id) { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none'); });
  }).catch(function () {
    ['rmask', 'vland', 'vcoast'].forEach(function (id) { if (map && map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none'); });
  });
}

/* ======================================================================
   2D CANVAS MAP: used when the device has no WebGL or it fails. Draws the same street packs as the
   3D map (every road tier, water, contours, buildings, labels) with pan, pinch and wheel zoom.
   ====================================================================== */
function FlatMap(host, opt) {
  var cv = document.createElement('canvas'), ctx = cv.getContext('2d');
  cv.className = 'flat-cv'; cv.tabIndex = 0; cv.setAttribute('role', 'application');
  cv.setAttribute('aria-label', 'Flat map of client vehicles and every road. Drag or use arrow keys to move, plus and minus to zoom.');
  host.appendChild(cv);
  var ui = document.createElement('div'); ui.className = 'flat-zoom';
  ui.innerHTML = '<button type="button" data-fz="1" aria-label="Zoom in">+</button><button type="button" data-fz="-1" aria-label="Zoom out">−</button>';
  host.appendChild(ui);
  var attr = document.createElement('p'); attr.className = 'flat-attr'; attr.textContent = '© OpenStreetMap contributors · elevation SRTM, EU-DEM';
  host.appendChild(attr);
  var S = { mx: 0, my: 0, z: opt.zoom || 7 }, W = 0, H = 0, dpr = 1, dirty = true, alive = true, raf = 0;
  var tiles = {}, tOrder = [], light = document.documentElement.getAttribute('data-theme') === 'light';
  var P = mapPalette(), O = osmPalette(light);
  function mx(lon) { return (lon + 180) / 360; }
  function my(lat) { var r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2; }
  function lonOf(x) { return x * 360 - 180; }
  function latOf(y) { var a = Math.PI - 2 * Math.PI * y; return 180 / Math.PI * Math.atan(0.5 * (Math.exp(a) - Math.exp(-a))); }
  function size() { return 256 * Math.pow(2, S.z); }
  function px(lon, lat) { var s = size(); return [(mx(lon) - S.mx) * s + W / 2, (my(lat) - S.my) * s + H / 2]; }
  function un(x, y) { var s = size(); return [lonOf(S.mx + (x - W / 2) / s), latOf(S.my + (y - H / 2) / s)]; }
  function setCenter(lon, lat) { S.mx = mx(lon); S.my = my(lat); }
  setCenter(opt.center[0], opt.center[1]);
  function resize() {
    var r = host.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, r.width); H = Math.max(1, r.height); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px'; mark();
  }
  function mark() { dirty = true; if (!raf) raf = requestAnimationFrame(frame); }
  function frame() { raf = 0; if (!alive) return; if (anim) step(); if (dirty) { dirty = false; draw(); } if (anim) mark(); }
  function clampZ(z) { return Math.max(5.5, Math.min(18, z)); }

  /* ---- tiles ---- */
  function key(z, x, y) { return z + '/' + x + '/' + y; }
  function getTile(z, x, y) {
    var k = key(z, x, y), t = tiles[k];
    if (t) return t;
    t = tiles[k] = { state: 'load', data: null };
    tOrder.push(k); if (tOrder.length > 260) delete tiles[tOrder.shift()];
    MAPDATA.tile('v', z, x, y).then(function (b) { t.data = b ? decodeMVT(b) : null; t.state = 'done'; mark(); }, function () { t.state = 'fail'; delete tiles[k]; });
    return t;
  }
  function visibleTiles() {
    var tz = Math.max(6, Math.min(14, Math.round(S.z))), n = Math.pow(2, tz), s = size();
    var x0 = Math.floor((S.mx - W / 2 / s) * n), x1 = Math.floor((S.mx + W / 2 / s) * n), y0 = Math.floor((S.my - H / 2 / s) * n), y1 = Math.floor((S.my + H / 2 / s) * n);
    var out = [];
    for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) {
      if (tz >= 9 && !MAPDATA.inRegion(tz, x, y)) continue;
      var t = getTile(tz, x, y), use = { z: tz, x: x, y: y, cz: tz, cx: x, cy: y, t: t };
      if (t.state !== 'done') {           // draw the nearest loaded ancestor clipped to this tile
        for (var az = tz - 1; az >= 6; az--) {
          var ax = x >> (tz - az), ay = y >> (tz - az), at = tiles[key(az, ax, ay)];
          if (at && at.state === 'done') { use.z = az; use.x = ax; use.y = ay; use.t = at; break; }
        }
      }
      if (use.t.state === 'done' && use.t.data) out.push(use);
    }
    return out;
  }
  function frameOf(u) {
    var s = size(), n = Math.pow(2, u.z), cn = Math.pow(2, u.cz);
    return { ox: (u.x / n - S.mx) * s + W / 2, oy: (u.y / n - S.my) * s + H / 2, k: s / n,
      clip: [(u.cx / cn - S.mx) * s + W / 2, (u.cy / cn - S.my) * s + H / 2, s / cn, s / cn] };
  }
  function pathOf(f, fr, ext, close) {
    var p = new Path2D(), k = fr.k / ext;
    f.rings.forEach(function (r) {
      p.moveTo(fr.ox + r[0] * k, fr.oy + r[1] * k);
      for (var i = 2; i < r.length; i += 2) p.lineTo(fr.ox + r[i] * k, fr.oy + r[i + 1] * k);
      if (close) p.closePath();
    });
    return p;
  }
  function eachLayer(vis, name, fn) {
    vis.forEach(function (u) {
      var L = u.t.data[name]; if (!L) return;
      var fr = frameOf(u);
      ctx.save(); ctx.beginPath(); ctx.rect(fr.clip[0], fr.clip[1], fr.clip[2], fr.clip[3]); ctx.clip();
      L.features.forEach(function (f) { fn(f, fr, L.extent); });
      ctx.restore();
    });
  }
  function widthAt(stops) {
    var z = S.z; if (z <= stops[0][0]) return stops[0][1];
    for (var i = 1; i < stops.length; i++) if (z <= stops[i][0]) { var a = stops[i - 1], b = stops[i], t = (z - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t; }
    return stops[stops.length - 1][1];
  }
  var RW = { 1: [[6, 1.2], [8, 2], [10, 2.6], [12, 3.4], [14, 6], [16, 12], [18, 28]], 2: [[8, 0.6], [10, 1.2], [12, 2.2], [14, 4.4], [16, 9], [18, 22]], 3: [[11, 0.7], [12, 1.2], [14, 2.8], [16, 6.5], [18, 16]], 4: [[13, 0.5], [14, 1.1], [16, 3.4], [18, 9]] };
  var MINZ = { 1: 0, 2: 8, 3: 11, 4: 13 };

  /* ---- drawing ---- */
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = P.sea; ctx.fillRect(0, 0, W, H);
    // overview land (whole Highlands), replaced inside the operating region by the detailed coast at zoom 9+
    ctx.fillStyle = P.land; ctx.beginPath();
    opt.land.features.forEach(function (f) { f.geometry.coordinates.forEach(function (ring) { ring.forEach(function (c, i) { var p = px(c[0], c[1]); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }); });
    ctx.fill('evenodd');
    var vis = visibleTiles(), lw = function (w) { ctx.lineWidth = w; };
    if (S.z >= 9) {
      var R = MAPDATA.region(), a = px(R[0], R[3]), b = px(R[2], R[1]);
      ctx.fillStyle = P.sea; ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
      ctx.fillStyle = P.land; eachLayer(vis, 'land', function (f, fr, e) { ctx.fill(pathOf(f, fr, e, true), 'evenodd'); });
    }
    ctx.fillStyle = O.ind; ctx.strokeStyle = O.indLine; lw(1);
    eachLayer(vis, 'landuse', function (f, fr, e) { var p = pathOf(f, fr, e, true); ctx.fill(p, 'evenodd'); if (S.z >= 13) ctx.stroke(p); });
    ctx.fillStyle = O.water; eachLayer(vis, 'water', function (f, fr, e) { ctx.fill(pathOf(f, fr, e, true), 'evenodd'); });
    ctx.strokeStyle = O.river; eachLayer(vis, 'waterway', function (f, fr, e) { lw(f.p.k === 'river' ? widthAt([[10, 0.8], [15, 3.5]]) : widthAt([[13, 0.3], [16, 1.2]])); ctx.stroke(pathOf(f, fr, e)); });
    ctx.setLineDash([3, 2]); ctx.strokeStyle = O.bathy; lw(0.8); eachLayer(vis, 'bathy', function (f, fr, e) { ctx.stroke(pathOf(f, fr, e)); }); ctx.setLineDash([]);
    eachLayer(vis, 'contour', function (f, fr, e) { ctx.strokeStyle = f.p.idx ? O.contourIdx : O.contour; lw(f.p.idx ? 1 : 0.6); ctx.stroke(pathOf(f, fr, e)); });
    if (S.z >= 9) { ctx.strokeStyle = O.coast; lw(widthAt([[9, 0.8], [14, 1.6]])); eachLayer(vis, 'land', function (f, fr, e) { ctx.stroke(pathOf(f, fr, e, true)); }); }
    if (S.z >= 14) { ctx.fillStyle = O.build; ctx.strokeStyle = O.buildLine; lw(0.6); eachLayer(vis, 'building', function (f, fr, e) { var p = pathOf(f, fr, e, true); ctx.fill(p); ctx.stroke(p); }); }
    // roads: casings from the lowest tier, then fills; corridor highlight on top
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    var casing = { 1: O.t1c, 2: O.t2c, 3: O.t3c, 4: O.t4c }, fill = { 1: O.t1, 2: O.t2, 3: O.t3, 4: O.t4 }, lo = { 1: O.t1, 2: O.lo2, 3: O.lo3, 4: O.lo4 };
    [4, 3, 2, 1].forEach(function (t) {
      if (S.z < MINZ[t] || S.z < (t === 4 ? 14 : t === 3 ? 12 : t === 2 ? 11 : 10)) return;
      ctx.strokeStyle = casing[t]; lw(widthAt(RW[t]) + (t === 4 ? 1.2 : 1.8));
      eachLayer(vis, 'road', function (f, fr, e) { if (f.p.tier === t && f.p.cls !== 'track') ctx.stroke(pathOf(f, fr, e)); });
    });
    [4, 3, 2, 1].forEach(function (t) {
      if (S.z < MINZ[t]) return;
      eachLayer(vis, 'road', function (f, fr, e) {
        if (f.p.tier !== t) return;
        if (f.p.cls === 'track') { ctx.setLineDash([3, 2.5]); ctx.strokeStyle = O.trk; lw(widthAt([[13, 0.6], [16, 1.6], [18, 3]])); ctx.stroke(pathOf(f, fr, e)); ctx.setLineDash([]); return; }
        ctx.strokeStyle = S.z < (t === 4 ? 14 : t === 3 ? 12 : t === 2 ? 11 : 0) ? lo[t] : fill[t]; lw(widthAt(RW[t])); ctx.stroke(pathOf(f, fr, e));
      });
    });
    if (opt.corridor && opt.corridor()) {
      var refs = opt.corridor(); ctx.strokeStyle = P.accent; ctx.globalAlpha = 0.9; lw(Math.max(3, widthAt(RW[1]) + 1));
      eachLayer(vis, 'road', function (f, fr, e) { if (f.p.ref && refs.indexOf(String(f.p.ref).split(';')[0]) >= 0) ctx.stroke(pathOf(f, fr, e)); });
      ctx.globalAlpha = 1;
    }
    if (S.z >= 10 && !(opt.hide && opt.hide('steep'))) { ctx.setLineDash([2, 2]); ctx.strokeStyle = O.steep; lw(widthAt([[10, 1.2], [14, 2.6], [17, 5]])); eachLayer(vis, 'steep', function (f, fr, e) { ctx.stroke(pathOf(f, fr, e)); }); ctx.setLineDash([]); }
    if (opt.overlay) opt.overlay(ctx, px, S.z, W, H);
    labels(vis);
  }

  /* ---- labels with simple collision boxes ---- */
  function labels(vis) {
    var boxes = [], hit = function (b) { for (var i = 0; i < boxes.length; i++) { var c = boxes[i]; if (b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1]) return true; } return false; };
    function text(t, x, y, font, color, halo) {
      ctx.font = font; var w = ctx.measureText(t).width, h = parseInt(font.match(/(\d+(\.\d+)?)px/)[1], 10);
      var b = [x - w / 2 - 3, y - h / 2 - 3, x + w / 2 + 3, y + h / 2 + 3];
      if (b[0] < 0 || b[1] < 0 || b[2] > W || b[3] > H || hit(b)) return false;
      boxes.push(b); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = halo; ctx.strokeText(t, x, y); ctx.fillStyle = color; ctx.fillText(t, x, y);
      return true;
    }
    if (opt.reserve) opt.reserve(boxes);
    // places
    var seen = {};
    eachLayerNoClip(vis, 'place', function (f, fr, e) {
      var nm = f.p.name; if (!nm || seen[nm] || TOWN_RANK[nm]) return;
      if (S.z < (f.p.minz || 9)) return;
      var r = f.rings[0], k = fr.k / e; seen[nm] = 1;
      var big = f.p.k === 'town' || f.p.k === 'city';
      text(nm, fr.ox + r[0] * k, fr.oy + r[1] * k, (big ? '600 13px' : '500 ' + (f.p.k === 'village' ? 12 : 11) + 'px') + ' "IBM Plex Sans", sans-serif', f.p.k === 'hamlet' || f.p.k === 'locality' ? O.labelSoft : O.label, O.halo);
    });
    if (S.z >= 13) eachLayerNoClip(vis, 'poi', function (f, fr, e) { var r = f.rings[0], k = fr.k / e; text(f.p.name, fr.ox + r[0] * k, fr.oy + r[1] * k, '600 11.5px "IBM Plex Sans", sans-serif', O.estate, O.halo); });
    // shields on numbered roads, names along streets
    var shields = {};
    eachLayerNoClip(vis, 'road', function (f, fr, e) {
      var ref = f.p.ref ? String(f.p.ref).split(';')[0] : '';
      if (!ref || f.p.tier > 2) return;
      var prim = PRIMARY_ROUTES.indexOf(ref) >= 0; if (S.z < (prim ? 7 : 10)) return;
      var m = midOf(f, fr, e); if (!m) return;
      var cell = ref + ':' + Math.round(m[0] / 260) + ':' + Math.round(m[1] / 260); if (shields[cell]) return; shields[cell] = 1;
      ctx.font = '600 11px "IBM Plex Sans", sans-serif'; var w = ctx.measureText(ref).width + 10, h = 16, b = [m[0] - w / 2, m[1] - h / 2, m[0] + w / 2, m[1] + h / 2];
      if (b[0] < 0 || b[1] < 0 || b[2] > W || b[3] > H || hit(b)) return; boxes.push(b);
      ctx.fillStyle = prim ? '#00703C' : '#FFFFFF'; ctx.strokeStyle = prim ? '#FFFFFF' : '#1A1A1A'; ctx.lineWidth = 1.2;
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(b[0], b[1], w, h, 3); else ctx.rect(b[0], b[1], w, h); ctx.fill(); ctx.stroke();
      ctx.fillStyle = prim ? '#FFD84D' : '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ref, m[0], m[1] + 0.5);
    });
    if (S.z >= 12) {
      var named = {};
      eachLayerNoClip(vis, 'road', function (f, fr, e) {
        var nm = f.p.name; if (!nm || (f.p.tier === 4 && S.z < 15)) return;
        var seg = longestSeg(f, fr, e); if (!seg) return;
        var cell = nm + ':' + Math.round(seg.x / 220) + ':' + Math.round(seg.y / 220); if (named[cell]) return;
        var fs = Math.round(widthAt([[12, 10], [16, 13.5]]) * 2) / 2;
        ctx.font = '500 ' + fs + 'px "IBM Plex Sans", sans-serif';
        var w = ctx.measureText(nm).width; if (w > seg.len - 6) return;
        var ca = Math.abs(Math.cos(seg.a)), sa = Math.abs(Math.sin(seg.a)), bw = w * ca + fs * sa, bh = w * sa + fs * ca;
        var b = [seg.x - bw / 2 - 2, seg.y - bh / 2 - 2, seg.x + bw / 2 + 2, seg.y + bh / 2 + 2];
        if (b[0] < 0 || b[1] < 0 || b[2] > W || b[3] > H || hit(b)) return;
        boxes.push(b); named[cell] = 1;
        ctx.save(); ctx.translate(seg.x, seg.y); ctx.rotate(seg.a); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 3; ctx.strokeStyle = O.halo; ctx.strokeText(nm, 0, 0); ctx.fillStyle = O.label; ctx.fillText(nm, 0, 0); ctx.restore();
      });
    }
    if (opt.labels) opt.labels(text, px, S.z);
  }
  function eachLayerNoClip(vis, name, fn) {
    vis.forEach(function (u) { if (u.z !== u.cz) return; var L = u.t.data[name]; if (!L) return; var fr = frameOf(u); L.features.forEach(function (f) { fn(f, fr, L.extent); }); });
  }
  function midOf(f, fr, e) {
    var r = f.rings[0]; if (!r || r.length < 4) return null; var k = fr.k / e, i = Math.floor(r.length / 4) * 2;
    return [fr.ox + r[i] * k, fr.oy + r[i + 1] * k];
  }
  function longestSeg(f, fr, e) {
    var best = null, k = fr.k / e;
    f.rings.forEach(function (r) {
      // longest run of near-straight segments, so the name sits on a straight part of the street
      var sx = r[0], sy = r[1];
      for (var i = 2; i < r.length; i += 2) {
        var dx = (r[i] - sx) * k, dy = (r[i + 1] - sy) * k, len = Math.sqrt(dx * dx + dy * dy);
        if (!best || len > best.len) { var a = Math.atan2(dy, dx); if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI; best = { len: len, a: a, x: fr.ox + (sx + r[i]) / 2 * k, y: fr.oy + (sy + r[i + 1]) / 2 * k }; }
        sx = r[i]; sy = r[i + 1];
      }
    });
    return best;
  }

  /* ---- interaction ---- */
  var ptrs = {}, drag = null, moved = 0, anim = null;
  function zoomAt(dz, x, y) {
    var before = un(x, y); S.z = clampZ(S.z + dz);
    var s = size(); S.mx = mx(before[0]) - (x - W / 2) / s; S.my = my(before[1]) - (y - H / 2) / s; mark();
  }
  cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); ptrs[e.pointerId] = [e.offsetX, e.offsetY]; moved = 0; anim = null; drag = { x: e.offsetX, y: e.offsetY, mx: S.mx, my: S.my }; });
  cv.addEventListener('pointermove', function (e) {
    if (!ptrs[e.pointerId]) return;
    var ids = Object.keys(ptrs);
    if (ids.length === 2) {
      var o = ptrs[ids[0]], q = ptrs[ids[1]], d0 = Math.hypot(o[0] - q[0], o[1] - q[1]);
      ptrs[e.pointerId] = [e.offsetX, e.offsetY];
      var o2 = ptrs[ids[0]], q2 = ptrs[ids[1]], d1 = Math.hypot(o2[0] - q2[0], o2[1] - q2[1]);
      if (d0 > 0 && d1 > 0) zoomAt(Math.log2(d1 / d0), (o2[0] + q2[0]) / 2, (o2[1] + q2[1]) / 2);
      moved += 10; return;
    }
    ptrs[e.pointerId] = [e.offsetX, e.offsetY];
    if (!drag) return;
    var s = size(); moved = Math.max(moved, Math.hypot(e.offsetX - drag.x, e.offsetY - drag.y));
    S.mx = drag.mx - (e.offsetX - drag.x) / s; S.my = drag.my - (e.offsetY - drag.y) / s; mark();
  });
  function up(e) {
    delete ptrs[e.pointerId];
    if (drag && moved < 5 && opt.onClick) { var ll = un(e.offsetX, e.offsetY); opt.onClick(ll[0], ll[1], e.offsetX, e.offsetY, px); }
    var rest = Object.keys(ptrs); drag = rest.length ? { x: ptrs[rest[0]][0], y: ptrs[rest[0]][1], mx: S.mx, my: S.my } : null;
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', function (e) { delete ptrs[e.pointerId]; drag = null; });
  cv.addEventListener('wheel', function (e) { e.preventDefault(); zoomAt(-e.deltaY * (e.deltaMode ? 0.05 : 0.0022), e.offsetX, e.offsetY); }, { passive: false });
  cv.addEventListener('dblclick', function (e) { zoomAt(1, e.offsetX, e.offsetY); });
  cv.addEventListener('keydown', function (e) {
    var s = size(), d = 90 / s;
    if (e.key === 'ArrowLeft') S.mx -= d; else if (e.key === 'ArrowRight') S.mx += d; else if (e.key === 'ArrowUp') S.my -= d; else if (e.key === 'ArrowDown') S.my += d;
    else if (e.key === '+' || e.key === '=') zoomAt(1, W / 2, H / 2); else if (e.key === '-') zoomAt(-1, W / 2, H / 2); else return;
    e.preventDefault(); mark();
  });
  ui.addEventListener('click', function (e) { var b = e.target.closest('[data-fz]'); if (b) zoomAt(+b.getAttribute('data-fz'), W / 2, H / 2); });
  function step() {
    var t = Math.min(1, (performance.now() - anim.t0) / anim.ms), k = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    S.mx = anim.a.mx + (anim.b.mx - anim.a.mx) * k; S.my = anim.a.my + (anim.b.my - anim.a.my) * k; S.z = anim.a.z + (anim.b.z - anim.a.z) * k;
    dirty = true; if (t >= 1) anim = null;
  }
  function flyTo(lon, lat, z) {
    var b = { mx: mx(lon), my: my(lat), z: clampZ(z == null ? S.z : z) };
    if (REDUCED) { S.mx = b.mx; S.my = b.my; S.z = b.z; mark(); return; }
    anim = { a: { mx: S.mx, my: S.my, z: S.z }, b: b, t0: performance.now(), ms: 700 }; mark();
  }
  function fitBounds(pts, pad) {
    var xs = pts.map(function (p) { return mx(p[0]); }), ys = pts.map(function (p) { return my(p[1]); });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    pad = pad || 60; var z = Math.log2(Math.min((W - 2 * pad) / Math.max(1e-9, (x1 - x0) * 256), (H - 2 * pad) / Math.max(1e-9, (y1 - y0) * 256)));
    flyTo(lonOf((x0 + x1) / 2), latOf((y0 + y1) / 2), Math.min(z, 12));
  }
  var ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  if (ro) ro.observe(host); else window.addEventListener('resize', resize);
  resize();
  return {
    redraw: mark, flyTo: flyTo, fitBounds: fitBounds, project: px,
    view: function () { var c = un(W / 2, H / 2); return { lon: c[0], lat: c[1], zoom: S.z }; },
    jumpTo: function (lon, lat, z, pad) {
      if (z != null) S.z = clampZ(z); setCenter(lon, lat);
      if (pad) { var s = size(); S.mx -= ((pad.left || 0) - (pad.right || 0)) / 2 / s; S.my -= ((pad.top || 0) - (pad.bottom || 0)) / 2 / s; }
      mark();
    },
    loaded: function () { var v = visibleTiles(); return Object.keys(tiles).every(function (k) { return tiles[k].state !== 'load'; }) && v.length >= 0; },
    destroy: function () { alive = false; cancelAnimationFrame(raf); if (ro) ro.disconnect(); }
  };
}

/* 3D Highland relief: SRTM / EU-DEM elevation from the lazy packs, hillshaded from two directions */
function tryTerrain(map) {
  var ml = window.maplibregl;
  if (!ml || !map || !map.getStyle()) return;
  registerMapProtocols(ml);
  var light = document.documentElement.getAttribute('data-theme') === 'light';
  var dem = { type: 'raster-dem', tiles: ['cairnd://{z}/{x}/{y}'], tileSize: 256, encoding: 'terrarium', minzoom: 6, maxzoom: 11, bounds: [-8.45, 55.77, -1.40, 59.54] };
  if (!map.getSource('dem')) map.addSource('dem', Object.assign({ attribution: 'Elevation: SRTM and EU-DEM (Terrain Tiles on AWS)' }, dem));
  if (!map.getSource('dem-shade')) map.addSource('dem-shade', dem);
  var before = map.getLayer('water') ? 'water' : 'coast';
  if (!map.getLayer('hillshade')) map.addLayer({ id: 'hillshade', type: 'hillshade', source: 'dem-shade', paint: {
    'hillshade-shadow-color': light ? '#71878D' : '#010507',
    'hillshade-highlight-color': light ? '#FFFFFF' : 'rgba(150,215,232,.30)',
    'hillshade-accent-color': light ? '#566B70' : '#06171D',
    'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 6, light ? 0.5 : 0.85, 10, light ? 0.42 : 0.62, 14, light ? 0.3 : 0.45],
    'hillshade-illumination-direction': 315, 'hillshade-illumination-anchor': 'map' } }, before);
  /* a second, softer light from the north-east lifts slopes the main light leaves flat */
  if (!map.getLayer('hillshade-ne')) map.addLayer({ id: 'hillshade-ne', type: 'hillshade', source: 'dem-shade', paint: {
    'hillshade-shadow-color': light ? 'rgba(60,85,92,.35)' : 'rgba(0,0,0,.45)',
    'hillshade-highlight-color': light ? 'rgba(255,255,255,.25)' : 'rgba(150,215,232,.10)',
    'hillshade-accent-color': 'rgba(0,0,0,0)',
    'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 6, 0.25, 14, 0.18],
    'hillshade-illumination-direction': 45, 'hillshade-illumination-anchor': 'map' } }, before);
  if (!REDUCED) map.setTerrain({ source: 'dem', exaggeration: ['interpolate', ['linear'], ['zoom'], 6, 1.8, 11, 1.4, 15, 1.15] });
}

