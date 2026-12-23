/* ======================================================================
   VIEW: Live postcode map (first look: stage, basemap, status colours)
   ====================================================================== */
var MAPLIBRE_JS = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js';
var MAPLIBRE_CSS = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css';
var mapLibLoading = null;
function loadMapLibre() {
  if (window.maplibregl) return Promise.resolve(window.maplibregl);
  if (mapLibLoading) return mapLibLoading;
  mapLibLoading = new Promise(function (res, rej) {
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = MAPLIBRE_CSS; document.head.appendChild(l);
    var s = document.createElement('script'); s.src = MAPLIBRE_JS; s.async = true; s.crossOrigin = 'anonymous';
    s.onload = function () { res(window.maplibregl); }; s.onerror = function () { mapLibLoading = null; rej(new Error('MapLibre could not load')); };
    document.head.appendChild(s);
  });
  return mapLibLoading;
}
function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
/* Live Operations and Callout Dispatch are scenes: their maps stay dark in both themes. The technician's route map follows the theme. */
function mapLight() { return document.documentElement.getAttribute('data-theme') === 'light' && !document.querySelector('.map-stage, .world'); }
function mapPalette() {
  var granite = document.documentElement.getAttribute('data-direction') === 'granite';
  var light = mapLight();
  if (light) return { sea: '#D0D2D3', land: '#EEF1EE', landLine: '#B8BABB', road: '#87898A', roadGlow: 'rgba(0,0,0,0)', label: '#2C2E30', halo: '#EEF1EE', accent: cssVar('--accent') };
  if (granite) return { sea: '#08090A', land: '#17181A', landLine: '#373737', road: '#8F8B83', roadGlow: 'rgba(242,239,233,.16)', label: '#CFCBC3', halo: '#0D0E0E', accent: '#F2EFE9' };
  return { sea: '#0A0C0D', land: '#181A1C', landLine: '#303437', road: '#687279', roadGlow: 'rgba(138,150,158,.22)', label: '#C8CACC', halo: '#0F1112', accent: '#F4F5F6' };
}
function addImg(map, id, img) { if (map.hasImage(id)) map.removeImage(id); map.addImage(id, { width: img.width, height: img.height, data: img.data }, { pixelRatio: img.pixelRatio }); }
function textImage(text, opts) {
  var dpr = 2, font = (opts.weight || 500) + ' ' + (opts.size || 12) + 'px ' + (opts.family || 'Archivo, sans-serif');
  var c = document.createElement('canvas'), x = c.getContext('2d');
  x.font = font; var w = Math.ceil(x.measureText(text).width) + 8, h = (opts.size || 12) + 10;
  c.width = w * dpr; c.height = h * dpr; x = c.getContext('2d'); x.scale(dpr, dpr); x.font = font; x.textBaseline = 'middle';
  if (opts.letter) x.letterSpacing = opts.letter;
  x.lineWidth = 3.5; x.strokeStyle = opts.halo; x.lineJoin = 'round'; x.strokeText(text, 4, h / 2);
  x.fillStyle = opts.color; x.fillText(text, 4, h / 2);
  return { width: c.width, height: c.height, data: x.getImageData(0, 0, c.width, c.height).data, pixelRatio: dpr };
}
function baseImage(accent) {
  var dpr = 2, s = 34, c = document.createElement('canvas'); c.width = c.height = s * dpr;
  var x = c.getContext('2d'); x.scale(dpr, dpr);
  x.strokeStyle = accent; x.lineWidth = 1.5; x.globalAlpha = .45; x.beginPath(); x.arc(17, 17, 15, 0, Math.PI * 2); x.stroke();
  x.globalAlpha = 1; x.lineWidth = 2; x.beginPath(); x.arc(17, 17, 9, 0, Math.PI * 2); x.stroke();
  x.fillStyle = accent; x.beginPath(); x.arc(17, 17, 4, 0, Math.PI * 2); x.fill();
  return { width: s * dpr, height: s * dpr, data: x.getImageData(0, 0, s * dpr, s * dpr).data, pixelRatio: dpr };
}
function numImage(txt, color) {
  var dpr = 2, s = 22, c = document.createElement('canvas'); c.width = c.height = s * dpr;
  var x = c.getContext('2d'); x.scale(dpr, dpr); x.fillStyle = color; x.font = '700 12px Archivo, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, s / 2, s / 2 + 0.5);
  return { width: s * dpr, height: s * dpr, data: x.getImageData(0, 0, s * dpr, s * dpr).data, pixelRatio: dpr };
}
var TOWN_RANK = { 'Inverness': 1, 'Thurso': 1, 'Wick': 1, 'Fort William': 1, 'Ullapool': 1, 'Portree': 1, 'Aviemore': 1, 'Invergordon': 1, 'Dingwall': 2, 'Tain': 2, 'Lairg': 2, 'Tongue': 2, 'Nairn': 2, 'Elgin': 2, 'Gairloch': 2, 'Kyle of Lochalsh': 2, 'Mallaig': 2, 'Dornoch': 2, 'Helmsdale': 2, 'Brora': 3, 'Golspie': 3, 'Forres': 3, 'Kingussie': 3, 'Grantown-on-Spey': 3, 'Fort Augustus': 2, 'Lochcarron': 3, 'Achnasheen': 3, 'Garve': 3, 'Kinbrace': 3, 'Halkirk': 3, 'Drumnadrochit': 3, 'Beauly': 3, 'Alness': 3 };

function mapGeo() {
  var B = window.CAIRN_BASEMAP;
  var land = { type: 'FeatureCollection', features: B.land.map(function (rings) { return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: rings } }; }) };
  var roads = { type: 'FeatureCollection', features: B.roads.map(function (r) { return { type: 'Feature', properties: { ref: r.ref }, geometry: { type: 'LineString', coordinates: r.c } }; }) };
  var seen = {}, towns = { type: 'FeatureCollection', features: [] };
  D.districts.forEach(function (d) {
    var name = d.town.replace(/ \(.*\)$/, '');
    if (seen[name] || !TOWN_RANK[name]) return; seen[name] = 1;
    towns.features.push({ type: 'Feature', properties: { name: name, img: 'town-' + name, rank: TOWN_RANK[name] }, geometry: { type: 'Point', coordinates: [d.lon, d.lat] } });
  });
  var order = { red: 3, amber: 2, green: 1 };
  var assets = { type: 'FeatureCollection', features: D.assets.map(function (a) {
    var lv = levelOf(a.id);
    return { type: 'Feature', properties: { id: a.id, level: lv, o: order[lv] }, geometry: { type: 'Point', coordinates: [a.lon, a.lat] } };
  }) };
  assets.features.sort(function (x, y) { return x.properties.o - y.properties.o; });
  return { land: land, roads: roads, towns: towns, assets: assets };
}
/* Drive time and miles from HTS to the middle of each postcode district, from the road network. For one vehicle use driveOf. */
var DRIVE = { districts: {} };
D.districts.forEach(function (d) { DRIVE.districts[d.key] = { get min() { return mMin('BASE', d.key); }, get mi() { return mMi('BASE', d.key); } }; });
/* said the same way wherever a drive is explained */
function roadsSay() { return 'Timed stretch by stretch on OpenStreetMap roads for a van, with no ferries, single-track roads held to 35 mph and ' + n(ASSUME.traffic) + '% on top for everyday traffic (your figure). Ice, roadworks and queues can add more.'; }
function driveTxt(key) { var d = DRIVE.districts[key]; if (!d) return null; var h = Math.floor(d.min / 60), m = d.min % 60; return (h ? h + ' h ' : '') + m + ' min'; }
/* compact duration for tight number cells: 2h 20m */
function durShort(min) { min = Math.round(min); var h = Math.floor(min / 60), m = min % 60; return h ? h + 'h ' + (m < 10 ? '0' : '') + m + 'm' : m + 'm'; }
function driveTxtMin(min) { min = Math.round(min); var h = Math.floor(min / 60), m = min % 60; return (h ? h + ' h ' : '') + (m || !h ? m + ' min' : ''); }
function districtOf(a) { var c = D.clientById[a.clientId]; return c && c.districtKey ? c.districtKey : null; }

function hexagon(lon, lat, rKm) {
  var pts = [], k = Math.cos(lat * Math.PI / 180);
  for (var i = 0; i <= 6; i++) { var t = (i % 6) * Math.PI / 3 + Math.PI / 6; pts.push([lon + (rKm / (111.32 * k)) * Math.cos(t), lat + (rKm / 110.57) * Math.sin(t)]); }
  return [pts];
}
function cairnGeo(lvMap) {
  var by = {};
  D.assets.forEach(function (a) {
    var key = districtOf(a); if (!key) return;
    var b = by[key] || (by[key] = { red: 0, amber: 0, green: 0 }); b[lvMap ? lvMap[a.id] : levelOf(a.id)]++;
  });
  var feats = [], H = 620; /* metres of column per vehicle */
  D.districts.forEach(function (d) {
    var b = by[d.key]; if (!b) return;
    var total = b.red + b.amber + b.green, r = 1.7 + Math.min(1.9, total / 16);
    var poly = hexagon(d.lon, d.lat, r), base = 0, gap = 260;
    [['green', b.green], ['amber', b.amber], ['red', b.red]].forEach(function (s) {
      if (!s[1]) return;
      var h = s[1] * H;
      feats.push({ type: 'Feature', properties: { key: d.key, level: s[0], base: base, top: base + h - (s[0] === 'red' ? 0 : gap) }, geometry: { type: 'Polygon', coordinates: poly } });
      base += h;
    });
  });
  return { type: 'FeatureCollection', features: feats };
}
/* the light: a low winter sun by day, and the same land after dark (setDusk in Live Operations moves between them) */
var SKY = {
  sea: ['#0B1A28', '#03070C'],
  day: { 'sky-color': '#23384A', 'horizon-color': '#C9A98C', 'fog-color': '#8C9AA6', 'sky-horizon-blend': 0.9, 'horizon-fog-blend': 0.75, 'fog-ground-blend': 0.3, 'atmosphere-blend': 0 },
  night: { 'sky-color': '#04080F', 'horizon-color': '#2A2A36', 'fog-color': '#0A111A', 'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.8, 'fog-ground-blend': 0.42, 'atmosphere-blend': 0 }
};
var LAND_BOUNDS = [-6.6796875, 56.5594824, -2.4609375, 58.8137417];
/* the picture gives way to the street map close in, where 20 metres a pixel would look soft */
/* close in, the photo has less detail than the drawn roads and buildings, so it steps back behind them but never goes black */
function landFade(k) { return ['interpolate', ['linear'], ['zoom'], 12.4, k, 14.6, k * 0.62]; }
function way(id, k, col, w, blur, op) {
  return { id: 'way-' + id, type: 'line', source: 'way', filter: ['==', ['get', 'k'], k], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': col, 'line-width': ['interpolate', ['linear'], ['zoom'], 6.5, w * 0.5, 9.5, w], 'line-blur': ['interpolate', ['linear'], ['zoom'], 6.5, blur * 0.5, 9.5, blur], 'line-opacity': op } };
}
/* the land goes over the drawn map and under its roads; from far away only the main roads show, as fine lines */
function onLand(list) {
  var i = list.map(function (l) { return l.id; }).indexOf('building'), far = { 'road-t2-case': 12, 'road-t1-case': 12, 'road-t2': 9.4 };
  list = list.filter(function (l) { return l.id !== 'road-t1-glow'; });
  list.forEach(function (l) {
    if (far[l.id]) l.minzoom = far[l.id];
    if (l.id === 'road-t1') l.paint = { 'line-color': ['interpolate', ['linear'], ['zoom'], 11, 'rgba(238,242,245,.44)', 13, l.paint['line-color']], 'line-width': zw([[6, 0.7], [8, 1], [10, 1.7], [12, 3.4], [14, 6], [16, 12], [18, 28]]) };
    if (l.id === 'road-t2') l.paint['line-opacity'] = ['interpolate', ['linear'], ['zoom'], 9.4, 0, 10.2, 0.4, 12, 1];
  });
  /* no fade as pictures arrive: over 3D ground the map keeps the first, still see-through frame and the land stays dark */
  list.splice(i, 0, { id: 'land-day', type: 'raster', source: 'landd', paint: { 'raster-opacity': landFade(1), 'raster-fade-duration': 0 } },
    { id: 'land-lights', type: 'raster', source: 'landn', paint: { 'raster-opacity': 0, 'raster-fade-duration': 0 } });
  return list;
}
function quietLabels(list) { var z = { 'road-shield': 11.7, 'place-label': 10.6 }; list.forEach(function (l) { if (z[l.id]) l.minzoom = z[l.id]; }); return list; }
var TRUNK = { A9: 1, A82: 1, A96: 1, A835: 1, A87: 1, A99: 1, A86: 1 };
/* The land is one 3D surface, and MapLibre paints it again each time a flat layer comes after a floating one. So everything that lies on the
   land goes first and everything that floats goes after, and the surface is painted once. The picture is the same; the work is a third. */
var ON_LAND = { background: 1, fill: 1, line: 1, raster: 1, hillshade: 1 };
function landFirst(list) { return list.filter(function (l) { return ON_LAND[l.type]; }).concat(list.filter(function (l) { return !ON_LAND[l.type]; })); }
function onceOver(map) {
  if (!map || !map.getLayersOrder) return;
  var ids = map.getLayersOrder(), up = false, bad = false;
  ids.forEach(function (id) { var on = !!ON_LAND[map.getLayer(id).type]; if (!on) up = true; else if (up) bad = true; });
  if (bad) ids.forEach(function (id) { if (!ON_LAND[map.getLayer(id).type]) map.moveLayer(id); });
}
/* moving the pointer over a 3D map makes MapLibre stop and read the picture back from the graphics card, only to know the exact height under
   the pointer. Nothing here needs that, so the plain position is used and dragging stays smooth. */
function lightTouch(map) {
  var plain = map.unproject;
  map.unproject = function (p) { var t = this.terrain; if (!t) return plain.call(this, p); this.terrain = null; try { return plain.call(this, p); } finally { this.terrain = t; } };
  /* the hills now arrive with the first picture, sometimes while the camera is already on its way somewhere. The library only looks up the
     height it is heading for when a move starts, so look it up here if the hills came later. Without this the map would stop. */
  var lift = map._updateElevation;
  if (lift) map._updateElevation = function (k) { if (!this.terrain) return; if (!this._elevationCenter) this._prepareElevation(this.transform.center); return lift.call(this, k); };
  /* on a 3D map the land is drawn twice more, unseen, to work out which names sit behind a hill. While the map is moving that is done every
     fourth drawing, and in full the moment it stops. */
  var deep = map.painter && map.painter.maybeDrawDepthAndCoords, skip = 0;
  if (deep) map.painter.maybeDrawDepthAndCoords = function (exact) { if (!exact && map.isMoving() && skip++ % 4) return; return deep.call(this, exact); };
  /* each piece of land is kept as a finished picture between drawings. The library keeps 30, which a wide screen can run out of, and then it
     paints them all again every time. The same pictures are also read at a steeper angle here, so the hillsides stay crisp into the distance. */
  var set = map.setTerrain;
  map.setTerrain = function (o) {
    var r = set.call(this, o), T = this.painter && this.painter.renderToTexture, P = T && T.pool, ext = this.painter && this.painter.context.extTextureFilterAnisotropic;
    if (P && P._createObject && !P.cairn) {
      P.cairn = true; if (P._size && innerWidth > 1000) P._size = Math.max(P._size, 44); var make = P._createObject, gl = this.painter.context.gl;
      P._createObject = function (id) { var q = make.call(this, id); if (ext && q.texture) { q.texture.bind(gl.LINEAR, gl.CLAMP_TO_EDGE); gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 8); } return q; };
    }
    return r;
  };
}
var DEM_SRC = { type: 'raster-dem', tiles: ['cairnd://{z}/{x}/{y}'], tileSize: 256, encoding: 'terrarium', minzoom: 6, maxzoom: 11, bounds: [-8.45, 55.77, -1.40, 59.54] };
function buildStyle(geo, relief) {
  var P = mapPalette(), light = mapLight();
  var C = { red: '#FF6E61', amber: '#F6B23C', green: '#45D18C', greenCol: '#373C40' };
  if (light) C = { red: '#D63B30', amber: '#C98500', green: '#2E9A5E', greenCol: '#A9D3C1' };
  geo.roads.features.forEach(function (f) { f.properties.trunk = TRUNK[f.properties.ref] ? 1 : 0; });
  var S = {
    version: 8,
    glyphs: 'cairnglyph://{fontstack}/{range}',
    sky: SKY.day,
    light: { anchor: 'map', position: [1.4, 210, 40], color: light ? '#ffffff' : '#E0E3E6', intensity: light ? 0.25 : 0.38 },
    sources: {
      land: { type: 'geojson', data: geo.land, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' },
      roads: { type: 'geojson', data: geo.roads, attribution: 'Drive times from OpenStreetMap roads with OSRM' },
      towns: { type: 'geojson', data: geo.towns },
      cairns: { type: 'geojson', data: geo.cairns },
      assets: { type: 'geojson', data: geo.assets },
      sel: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      run: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      runstops: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      base: { type: 'geojson', data: { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [D.base.lon, D.base.lat] } }] } },
      osm: osmSources().osm, rmask: osmSources().rmask,
      /* pictures are 1024 px used at 512, so they stay sharp on a phone or a laptop screen */
      landd: { type: 'raster', tiles: ['cairnl://d/{z}/{x}/{y}'], tileSize: 512, minzoom: 5, maxzoom: 11, bounds: LAND_BOUNDS, attribution: 'Land: contains modified Copernicus Sentinel data, ESA WorldCover' },
      landn: { type: 'raster', tiles: ['cairnl://n/{z}/{x}/{y}'], tileSize: 512, minzoom: 6, maxzoom: 9, bounds: LAND_BOUNDS },
      way: { type: 'geojson', lineMetrics: false, data: { type: 'FeatureCollection', features: [] } },
      spark: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      callpt: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      callglow: { type: 'geojson', buffer: 512, tolerance: 0, data: { type: 'FeatureCollection', features: [] } }
    },
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': SKY.sea[0] } },
      { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': P.land } },
      { id: 'coast', type: 'line', source: 'land', paint: { 'line-color': light ? '#9DA0A2' : '#4B5257', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.7, 10, 1.6] } },
    ].concat(onLand(osmLayersBelow(P, light, P.sea, P.land))).concat(quietLabels(osmLabels(light).slice(0, 4))).concat([
      { id: 'corridor-osm-glow', type: 'line', source: 'osm', 'source-layer': 'road', filter: ['==', ['get', 'ref'], '__none__'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': P.accent, 'line-width': 16, 'line-blur': 10, 'line-opacity': 0.5 } },
      { id: 'corridor-osm', type: 'line', source: 'osm', 'source-layer': 'road', filter: ['==', ['get', 'ref'], '__none__'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': light ? '#40474C' : '#D8DCDF', 'line-width': 3.2 } },
      { id: 'cairn-foot', type: 'circle', source: 'cairns', filter: ['==', ['get', 'level'], 'red'], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 10, 9, 26], 'circle-color': C.red, 'circle-opacity': ['interpolate', ['linear'], ['zoom'], 7.8, 0.22, 8.6, 0], 'circle-blur': 1 } },
      { id: 'cairns', type: 'fill-extrusion', source: 'cairns', paint: {
        'fill-extrusion-color': ['match', ['get', 'level'], 'red', C.red, 'amber', C.amber, C.greenCol],
        'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-height': ['get', 'top'],
        'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 7.9, 0.92, 8.7, 0],
        'fill-extrusion-vertical-gradient': true } },
      { id: 'asset-halo', type: 'circle', source: 'assets', filter: ['!=', ['get', 'level'], 'green'], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 8, 12, 18], 'circle-color': ['match', ['get', 'level'], 'red', C.red, C.amber], 'circle-opacity': ['interpolate', ['linear'], ['zoom'], 7.8, 0, 8.6, 0.18], 'circle-blur': 0.9 } },
      { id: 'asset', type: 'circle', source: 'assets', paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, ['match', ['get', 'level'], 'green', 2.4, 3.6], 12, ['match', ['get', 'level'], 'green', 5, 8]],
        'circle-color': ['match', ['get', 'level'], 'red', C.red, 'amber', C.amber, C.green],
        'circle-opacity': ['interpolate', ['linear'], ['zoom'], 7.8, 0, 8.6, 1], 'circle-stroke-opacity': ['interpolate', ['linear'], ['zoom'], 7.8, 0, 8.6, 1],
        'circle-stroke-color': P.halo, 'circle-stroke-width': 1.2 } },
      { id: 'corridor-glow', type: 'line', source: 'roads', filter: ['==', ['get', 'ref'], '__none__'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': P.accent, 'line-width': 16, 'line-blur': 10, 'line-opacity': 0.5 } },
      { id: 'corridor', type: 'line', source: 'roads', filter: ['==', ['get', 'ref'], '__none__'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': light ? '#40474C' : '#D8DCDF', 'line-width': 3.2 } },
      /* the day's runs: thin and white, so the one road that matters can be red */
      { id: 'run-glow', type: 'line', source: 'run', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-width': 12, 'line-blur': 10, 'line-opacity': 0.2 } },
      { id: 'run-line', type: 'line', source: 'run', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-width': 2, 'line-opacity': 0.8 } },
      /* a callout: a soft red light on the ground, the roads each van could take in white, and the chosen one in HTS red */
      { id: 'call-pool', type: 'line', source: 'callglow', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#FF1F38', 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 6, 48, 9.5, 230, 11, 150, 13, 190], 'line-blur': ['interpolate', ['exponential', 1.6], ['zoom'], 6, 24, 9.5, 115, 11, 75, 13, 95], 'line-opacity': 0.72 } },
      way('o-glow', 'o', '#FFFFFF', 15, 13, 0.24), way('o', 'o', '#FFFFFF', 2.4, 0, 0.92),
      way('go-glow', 'go', '#FF1F38', 40, 36, 0.55), way('go', 'go', '#FF2B40', 11, 6, 0.92), way('go-core', 'go', '#FFE3E5', 2.4, 0, 1),
      { id: 'way-link', type: 'line', source: 'way', filter: ['in', ['get', 'k'], ['literal', ['gl', 'ol']]], layout: { 'line-cap': 'butt' }, paint: { 'line-color': ['match', ['get', 'k'], 'gl', '#FF5A69', '#FFFFFF'], 'line-width': 2.2, 'line-dasharray': [2, 1.6], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 9.2, 0, 10, 0.95] } },
      { id: 'spark-glow', type: 'line', source: 'spark', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-width': 16, 'line-blur': 12, 'line-opacity': 0.9 } },
      { id: 'spark', type: 'line', source: 'spark', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-width': 4 } },
      { id: 'run-stop', type: 'circle', source: 'runstops', paint: { 'circle-radius': 11, 'circle-color': P.accent, 'circle-stroke-color': P.halo, 'circle-stroke-width': 2 } },
      { id: 'run-stop-no', type: 'symbol', source: 'runstops', layout: { 'icon-image': ['get', 'img'], 'icon-allow-overlap': true } },
      { id: 'call-dot', type: 'circle', source: 'callpt', paint: { 'circle-radius': 8.5, 'circle-color': '#E11D33', 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 2.4, 'circle-pitch-scale': 'viewport' } },
    ]).concat(quietLabels(osmLabels(light).slice(4))).concat([
      { id: 'towns', type: 'symbol', source: 'towns', layout: { 'icon-image': ['get', 'img'], 'icon-anchor': 'left', 'icon-offset': [5, 0], 'symbol-sort-key': ['get', 'rank'], 'icon-allow-overlap': false }, filter: ['<=', ['get', 'rank'], ['step', ['zoom'], 1, 9, 2]] },
      { id: 'base', type: 'symbol', source: 'base', layout: { 'icon-image': 'hts-base', 'icon-allow-overlap': true } },
      { id: 'base-label', type: 'symbol', source: 'base', layout: { 'icon-image': 'base-label', 'icon-anchor': 'left', 'icon-offset': [14, 0], 'icon-allow-overlap': true } }
    ])
  };
  S.layers = landFirst(S.layers);
  /* the hills are there from the first picture, instead of rising out of a flat map a moment later */
  if (relief) { S.sources.dem = Object.assign({ attribution: 'Elevation: SRTM and EU-DEM (Terrain Tiles on AWS)' }, DEM_SRC); S.terrain = { source: 'dem', exaggeration: 1.65 }; }
  return S;
}
function addImages(map, geo) {
  var P = mapPalette();
  geo.towns.features.forEach(function (f) {
    addImg(map, f.properties.img, textImage(f.properties.name, { size: f.properties.rank === 1 ? 13 : 12, weight: f.properties.rank === 1 ? 600 : 500, color: P.label, halo: P.halo }));
  });
  addImg(map, 'hts-base', baseImage(P.accent));
  for (var i = 1; i <= 12; i++) addImg(map, 'stop-' + i, numImage(String(i), P.halo));
  addImg(map, 'base-label', textImage('HTS workshop', { size: 13, weight: 650, color: P.accent, halo: P.halo }));
}

/* Worst tyre on a vehicle, with its lowest tread reading */
function worstTyre(a) {
  var w = worstOf(a.id), t = w && w.tyre;
  if (!t) { t = a.tyreIds.map(function (id) { return D.tyreById[id]; }).filter(lastReading).sort(function (x, y) { return Math.min.apply(null, lastReading(x).tread) - Math.min.apply(null, lastReading(y).tread); })[0]; }
  if (!t) return null;
  var r = lastReading(t);
  return { t: t, mm: r ? Math.min.apply(null, r.tread) : null, date: r ? r.date : null };
}
function gauge(val, max, marks, aria, fillFrom) {
  var pct = function (v) { return Math.max(0, Math.min(100, v / max * 100)); };
  var fill = fillFrom === 'right' ? 'left:' + pct(val) + '%;right:0' : 'left:0;width:' + pct(val) + '%';
  return '<div class="tgauge" role="img" aria-label="' + esc(aria) + '"><div class="tg-track"><i style="' + fill + '"></i>' +
    marks.map(function (m) { return '<b class="' + (m.cls || '') + '" style="left:' + pct(m.v) + '%"></b>'; }).join('') + '</div>' +
    '<div class="tg-scale">' + marks.map(function (m) { return '<span' + (m.cls ? ' class="' + m.cls + '"' : '') + '>' + esc(m.label) + '</span>'; }).join('') + '</div></div>';
}
/* The hero number fits the problem: tyre age for an age rule, pressure for under-inflation, otherwise tread */
function heroFor(a, w, wt) {
  var t = (w && w.tyre) || (wt && wt.t);
  if (!t) return null;
  var r = lastReading(t), key = w ? w.key : '';
  if (key === 'steer10' || key === 'steer9') {
    var age = tyreAgeYears(t);
    why('vc-hero', 'Age of the steer tyre', '<p>Worked out from the DOT date code on the sidewall: week ' + t.dotWeek + ' of ' + t.dotYear + '. Tyres over 10 years old are banned on the front steered axles of HGVs, buses and coaches.</p><table><tr><td>DOT code</td><td>' + esc(t.dot) + '</td></tr><tr><td>Age today</td><td>' + age.toFixed(1) + ' years</td></tr><tr><td>Limit on a steer axle</td><td>10 years</td></tr></table>');
    return { num: age.toFixed(1), unit: 'years', lab: 'old, on a steer axle', g: gauge(age, 12, [{ v: 10, label: 'Limit 10', cls: 'tg-legal' }, { v: 12, label: '12' }], 'Tyre age ' + age.toFixed(1) + ' years; limit 10 years on a steer axle') };
  }
  if (key === 'pressure' && r) {
    why('vc-hero', 'Pressure at the latest reading', '<p>Recorded on ' + dLong(r.date) + '. Low at two visits in a row, which opens an investigation: valve, puncture or rim.</p><table><tr><td>Reading</td><td>' + r.psi + ' psi</td></tr><tr><td>Target</td><td>' + t.targetPsi + ' psi</td></tr></table>');
    return { num: String(r.psi), unit: 'psi', lab: 'against ' + t.targetPsi + ' psi target', g: gauge(r.psi, t.targetPsi * 1.15, [{ v: t.targetPsi * 0.9, label: '−10%', cls: 'tg-legal' }, { v: t.targetPsi, label: 'Target ' + t.targetPsi }], 'Pressure ' + r.psi + ' psi against target ' + t.targetPsi) };
  }
  if (r) {
    var mm = Math.min.apply(null, r.tread);
    why('vc-hero', 'Tread on the worst tyre', '<p>Lowest of the three tread readings (inner, centre, outer) on ' + esc(t.posLabel.toLowerCase()) + ', taken ' + dLong(r.date) + '.</p><table><tr><td>Readings</td><td>' + r.tread.map(function (x) { return x.toFixed(1); }).join(' / ') + ' mm</td></tr><tr><td>Legal limit</td><td>' + t.legalMm + ' mm</td></tr><tr><td>Replacement point</td><td>' + t.policyMm + ' mm</td></tr><tr><td>New</td><td>' + t.newMm + ' mm</td></tr></table>');
    return { num: mm.toFixed(1), unit: 'mm', lab: 'tread left on the worst tyre', g: gauge(mm, t.newMm, (t.legalMm === null ? [] : [{ v: t.legalMm, label: 'Legal ' + t.legalMm, cls: 'tg-legal' }]).concat([{ v: t.policyMm, label: 'Replace ' + t.policyMm }, { v: t.newMm, label: 'New ' + t.newMm }]), 'Tread ' + mm.toFixed(1) + ' mm') };
  }
  return null;
}
function intervalWhy(a, key) {
  var iv = a.interval;
  why(key, 'Next HTS tyre check', '<p>' + (iv.source === 'hts' ? 'From HTS\'s fleet tyre plan: vans are checked monthly; HGVs and trailers every 4 to 13 weeks depending on mileage, set by mileage band rather than the calendar alone.' : 'Tractors and telehandlers are not in HTS\'s fleet tyre plan yet. CAIRN starts them on engine-hour bands for HTS to confirm.') + (a.safety ? ' It is separate from the safety inspection on the operator licence, which the operator books and records.' : '') + '</p><table><tr><td>Interval</td><td>' + iv.label + '</td></tr>' + (iv.monthly ? '' : '<tr><td>Band</td><td>' + esc(iv.why) + '</td></tr>') + '<tr><td>This vehicle</td><td>' + n(a.annualUse) + (a.basis === 'hours' ? ' engine hours' : ' miles') + ' a year</td></tr><tr><td>Last HTS check</td><td>' + (a.lastInspection ? dLong(a.lastInspection) : 'Not yet') + '</td></tr><tr><td>Next due</td><td>' + dLong(a.inspectionDue) + '</td></tr></table>');
  return key;
}
/* A vehicle that is due can ride along on a van already out today when it adds under about 10 minutes */
function joinOffer(a) {
  if (typeof OPS === 'undefined' || U.day(a.inspectionDue) > TODAY + 6 && levelOf(a.id) === 'green') return '';
  var jo = OPS.joinOption(a); if (!jo) return '';
  if (jo.on) { var j = jo.v.jobs.filter(function (x) { return x.assets.indexOf(a) >= 0; })[0]; return '<div class="vc-offer vc-join"><p class="vco-h">On ' + CLOCK.poss + ' plan</p><p>' + esc(jo.v.name) + ', ' + esc(jo.v.fitter.name) + ': about ' + hm(j.start) + (j.added ? ' (added to the run)' : '') + '.</p></div>'; }
  why('vc-join', 'Add to ' + jo.v.name + '\'s run', '<p>CAIRN tries this vehicle at every point of the van\'s remaining stops and keeps the cheapest. It joins a run when the extra driving is under about ' + DETOUR_MAX + ' minutes and the van is back no more than ' + OVERTIME_MAX + ' minutes after the workshop closes at 16:00.</p><table><tr><td>Extra driving</td><td>' + Math.round(jo.add) + ' min</td></tr><tr><td>Time at the vehicle</td><td>' + ASSUME.workMin + ' min</td></tr><tr><td>Goes in after</td><td>' + esc(placeOf(jo.after).town) + '</td></tr><tr><td>Van back in the yard</td><td>about ' + hm(jo.back) + (jo.late ? ' (' + Math.round(jo.late) + ' min after closing; the limit is ' + OVERTIME_MAX + ')' : '') + '</td></tr></table>');
  return '<div class="vc-offer vc-join"><p class="vco-h">' + whyBtn('vc-join', Math.round(jo.add) ? 'Fits ' + esc(jo.v.name) + '\'s run ' + CLOCK.word + ': +' + Math.round(jo.add) + ' min driving' : esc(jo.v.name) + ' is in this area ' + CLOCK.word + ': no extra driving') + '</p><p>' + esc(jo.v.fitter.name) + ' is out on the ' + esc(jo.v.run.zoneName) + ' run. With this vehicle the van is back about ' + hm(jo.back) + (jo.late ? ', ' + Math.round(jo.late) + ' min after the workshop closes' : '') + '.</p><button class="btn small" data-join="' + a.id + '" data-van="' + jo.v.id + '">Add to ' + esc(jo.v.name) + '\'s run</button></div>';
}
/* front and rear tyres on a car or van wearing at different rates: swap them to even the wear */
function rotationFor(a) {
  if (!a || a.cls !== 'LCV') return null;
  var fr = [], rr = [];
  a.tyreIds.forEach(function (id) { var t = D.tyreById[id], r = lastReading(t); if (!r) return; var m = Math.min.apply(null, r.tread); (/front/.test(t.role) ? fr : rr).push({ m: m, p: t.policyMm }); });
  if (!fr.length || !rr.length) return null;
  var av = function (L) { return L.reduce(function (s, x) { return s + x.m; }, 0) / L.length; }, f = av(fr), r = av(rr), lo = Math.min.apply(null, fr.concat(rr).map(function (x) { return x.m - x.p; }));
  return Math.abs(f - r) >= 2 && lo >= 1 ? { front: f, rear: r } : null;
}
function rotationOffer(a) {
  var R = rotationFor(a); if (!R) return '';
  return '<div class="vc-offer"><p class="vco-h">Rotate front and rear tyres</p><p>Front tyres average ' + R.front.toFixed(1) + ' mm, rear ' + R.rear.toFixed(1) + ' mm. Swapping them at the next visit evens the wear so the set lasts longer.</p></div>';
}
/* HTS lasers cars and vans: 2 wheel for most, 4 wheel for all-wheel drive (their alignment page) */
function laserFor(a) { return a && a.cls === 'LCV' ? (a.type === 'pickup' ? '4 wheel' : '2 wheel') : null; }
/* Uneven shoulder wear points to the alignment: offer HTS's laser wheel alignment on cars and vans */
function alignOffer(a) {
  var s = (FACTS.byAsset[a.id] || []).filter(function (x) { return x.key === 'shoulder'; })[0];
  if (!s && laserFor(a)) {
    /* new tyres due soon on a car or van: the alignment goes on the same visit */
    var due = a.tyreIds.map(function (id) { return FC.tyre(id); }).filter(function (f) { return f && !f.none && f.p50 <= 60; });
    if (!due.length) return '';
    return '<div class="vc-offer"><p class="vco-h">Laser wheel alignment with the new tyres, ' + laserFor(a) + '</p><p>' + due.length + ' ' + plural(due.length, 'tyre is', 'tyres are') + (Math.max.apply(null, due.map(function (f) { return f.p50; })) <= 0 ? ' due now' : ' due within ' + daysTxt(Math.max.apply(null, due.map(function (f) { return f.p50; })))) + '. Aligning the wheels when they go on helps the new set wear evenly and last longer.</p><button class="btn small" data-align="' + a.id + '">Add alignment to the Bookar job</button></div>';
  }
  if (!s) return '';
  if (!laserFor(a)) return '<div class="vc-offer"><p class="vco-h">Alignment check needed</p><p>' + esc(s.tyre.posLabel) + ': ' + esc(s.detail.toLowerCase()) + '. Tell the operator the axle alignment needs checking before it wears the next tyre.</p></div>';
  var inner = /^Inner/.test(s.detail);
  return '<div class="vc-offer"><p class="vco-h">Laser wheel alignment, ' + laserFor(a) + '</p><p>' + esc(s.tyre.posLabel) + ': ' + esc(s.detail.toLowerCase()) + '. ' + (inner ? 'Inner-shoulder wear usually means toe-out.' : 'Outer-shoulder feathering usually means toe-in.') + ' A laser alignment at the Invergordon workshop stops it eating the next tyre too.</p><button class="btn small" data-align="' + a.id + '">Add alignment to the Bookar job</button></div>';
}
function vehicleCard(a) {
  var c = D.clientById[a.clientId], w = worstOf(a.id), wt = worstTyre(a), dr = driveOf(a);
  var lvl = w ? w.level : 'green';
  var issue = w ? ISSUE[w.key].short : 'All clear at the latest reading';
  var tt = (w && w.tyre) || (wt && wt.t); var where = tt ? tt.posLabel + ', ' + tt.size + (w && w.detail ? ', ' + w.detail : '') : '';
  var hero = heroFor(a, w, wt);
  intervalWhy(a, 'vc-int');
  if (a.safety) why('vc-saf', 'The operator\'s own safety inspection', '<p>The whole-vehicle inspection the operator licence requires. The operator books it and keeps the record. CAIRN shows the date, as the operator gave it, so tyre work can be done before it. An HTS tyre check does not replace it.</p><table><tr><td>Every</td><td>' + a.safety.weeks + ' weeks</td></tr><tr><td>Next due</td><td>' + dLong(a.safety.due) + '</td></tr></table>');
  why('vc-drive', 'Drive time from the HTS workshop', dr ? '<p>From the HTS workshop in Invergordon to where this vehicle stands. ' + roadsSay() + '</p><table><tr><td>Drive time</td><td>' + driveTxtMin(dr.min) + '</td></tr><tr><td>Road distance</td><td>' + dr.mi + ' miles</td></tr></table>' : '<p>Not routed.</p>');
  var bk = 'BK-' + (24500 + (parseInt(a.id.replace(/\D/g, ''), 10) % 400));
  return '<div class="vcard panel" data-level="' + lvl + '">' +
    '<div class="vc-head"><div class="vc-id">' + plate(a) + '<span class="vc-type">' + esc(a.typeLabel) + '</span></div>' +
      '<button class="iconbtn" data-vc-close aria-label="Close vehicle"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>' +
    '<p class="vc-client">' + esc(c.name) + '<span>' + esc(c.town) + '</span></p>' +
    '<div class="vc-art">' + vehStill(a) + '</div>' +
    '<div class="vc-status"><span class="vc-pills">' + sPill(lvl) + statusWord(lvl, issue) + '</span>' + '<span class="vc-where">' + esc(where) + '</span></div>' +
    (hero ? '<div class="vc-hero"><span class="vc-num">' + whyBtn('vc-hero', hero.num) + '<small>' + hero.unit + '</small></span><span class="vc-lab">' + esc(hero.lab) + '</span></div>' + hero.g : '<p class="vc-lab">Awaiting first HTS tyre check</p>') +
    '<dl class="vc-facts">' +
      '<div><dt>From Invergordon</dt><dd>' + (dr ? whyBtn('vc-drive', driveTxtMin(dr.min)) : '–') + '</dd></div>' +
      '<div><dt>' + (a.basis === 'hours' ? 'Engine hours a year' : 'Miles a year') + '</dt><dd>' + n(a.annualUse) + '</dd></div>' +
      '<div><dt>Last reading</dt><dd>' + (wt && wt.date ? dShort(wt.date) : 'None yet') + '</dd></div>' +
      (U.day(a.inspectionDue) < TODAY ? '<div><dt>Tyre check overdue</dt><dd>' + whyBtn('vc-int', 'Since ' + dShort(a.inspectionDue)) + '</dd></div>' : '<div><dt>Next tyre check</dt><dd>' + whyBtn('vc-int', dShort(a.inspectionDue)) + '</dd></div>') +
      (a.safety ? '<div><dt>Operator\'s safety inspection</dt><dd>' + whyBtn('vc-saf', dShort(a.safety.due)) + '</dd></div>' : '') +
    '</dl>' + alignOffer(a) + joinOffer(a) +
    '<div class="vc-actions"><button class="btn primary" data-bookar="' + bk + '">Create job in Bookar</button></div>' +
    '<nav class="vc-links" aria-label="Open this vehicle in"><a href="#/inspect?v=' + a.id + '">Inspect</a><a href="#/triage?v=' + a.id + '">Callout</a><a href="#/portal?c=' + a.clientId + '&v=' + a.id + '">Tyre passport</a></nav>' +
    '<p class="vc-note" hidden></p>' +
  '</div>';
}

/* Highland corridors served from the yard at Unit 2b, Inverbreakie (IV18 0QR) */
var CORRIDORS = {
  A9: { name: 'A9 Invergordon–Inverness–Tain', refs: ['A9', 'A99'], keys: ['IV1', 'IV2', 'IV3', 'IV5', 'IV13', 'IV16', 'IV17', 'IV18', 'IV19', 'IV20', 'IV24', 'IV25', 'IV28', 'KW8', 'KW9', 'KW10', 'KW1', 'KW12', 'KW14', 'PH20', 'PH21', 'PH22', 'PH23'] },
  A835: { name: 'A835 Dingwall–Ullapool', refs: ['A835', 'A832'], keys: ['IV6', 'IV7', 'IV14', 'IV15', 'IV21', 'IV22', 'IV23', 'IV26'] },
  A96: { name: 'A96 Nairn–Forres', refs: ['A96'], keys: ['IV12', 'IV30', 'IV36'] }
};
/* Fleet profiles HTS works with, grouped from the vehicle types */
/* No tyre stopping it: no fixed-rule breach at the last HTS check, and that check still in date */
function readiness(assets) {
  var ok = assets.filter(function (a) { return levelOf(a.id) !== 'red' && U.day(a.inspectionDue) >= TODAY; }).length;
  return { ok: ok, total: assets.length, pct: assets.length ? Math.round(ok / assets.length * 100) : 0 };
}
/* Yard schedule: flagged vehicles within 25 minutes of the yard, not on a planned run, booked into two bays tomorrow */
function yardPlan() {
  var joined = addedJoins(), onRun = {}; PLAN.get().runs.forEach(function (r) { r.vehicles.forEach(function (a) { onRun[a.id] = 1; }); });
  var g = FC.get();
  var list = D.assets.filter(function (a) {
    if (onRun[a.id] || joined[a.id] || levelOf(a.id) === 'green') return false;
    return driveOf(a).min <= 25;
  }).sort(function (x, y) { return g.byAsset[y.id].score - g.byAsset[x.id].score; }).slice(0, 12);
  return list.map(function (a, i) {
    var start = 7 * 60 + 30 + Math.floor(i / 2) * 45, w = worstOf(a.id);
    return { a: a, bay: (i % 2) + 1, time: ('0' + Math.floor(start / 60)).slice(-2) + ':' + ('0' + start % 60).slice(-2), job: w ? ISSUE[w.key].short : 'Tyre check', drive: driveOf(a).min };
  });
}
/* asked once: each test uses up one of the few graphics contexts a browser allows, so it is handed straight back */
function webglOK() {
  if (webglOK.v !== undefined) return webglOK.v;
  try { var c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'), x = g && g.getExtension('WEBGL_lose_context'); webglOK.v = !!g; if (x) x.loseContext(); } catch { webglOK.v = false; }
  return webglOK.v;
}

/* Road, water, building and contour colours for the street-level map */
function osmPalette(light) {
  return light ? {
    t1: '#394045', t1c: '#262A2D', t2: '#FFFFFF', t2c: '#909294', t3: '#FFFFFF', t3c: '#A9ABAC', t4: '#FFFFFF', t4c: '#BABCBD', trk: '#898C8E', lo2: '#888A8C', lo3: '#A2A4A5', lo4: '#B1B3B5',
    water: '#C4C7C9', river: '#B0B4B6', build: '#D6D7D8', buildLine: '#ABACAD', ind: 'rgba(64,71,76,.07)', indLine: 'rgba(64,71,76,.28)',
    contour: 'rgba(65,69,71,.16)', contourIdx: 'rgba(65,69,71,.30)', bathy: 'rgba(64,71,76,.22)', label: '#2C2E30', labelSoft: '#585B5D', halo: '#F4F6F4', steep: '#B76A00', estate: '#40474C', coast: '#8E9193' }
  : {
    t1: '#B3BABF', t1c: '#0E0F10', t2: '#BABDBF', t2c: '#0E0F10', t3: '#7F8386', t3c: '#101213', t4: '#5E6164', t4c: '#101213', trk: '#5E6164', lo2: '#BABDBF', lo3: '#7F8386', lo4: '#5E6164',
    water: '#0F1113', river: '#282C2F', build: '#25282A', buildLine: '#34393C', ind: 'rgba(138,150,158,.05)', indLine: 'rgba(138,150,158,.22)',
    contour: 'rgba(185,192,197,.09)', contourIdx: 'rgba(185,192,197,.20)', bathy: 'rgba(138,150,158,.13)', label: '#D3D6D7', labelSoft: '#9DA0A3', halo: '#0F1011', steep: '#F6B23C', estate: '#AEB6BB', coast: '#4B5257' };
}

/* 3D Highland relief: SRTM / EU-DEM elevation from the lazy packs */
function tryTerrain(map) {
  var ml = window.maplibregl;
  if (!ml || !map || !map.getStyle()) return;
  registerMapProtocols(ml);
  var light = mapLight();
  var dem = DEM_SRC;
  if (!map.getSource('dem')) map.addSource('dem', Object.assign({ attribution: 'Elevation: SRTM and EU-DEM (Terrain Tiles on AWS)' }, dem));
  if (!map.getSource('dem-shade')) map.addSource('dem-shade', dem);
  /* no land pictures (a first visit with no signal): shade the drawn map from the elevation instead */
  LAND.load().then(function (ok) {
    if (ok || !map.getStyle || !map.getStyle() || !map.getSource('dem-shade')) return;
    var before = map.getLayer('water') ? 'water' : 'coast';
    if (!map.getLayer('hillshade')) map.addLayer({ id: 'hillshade', type: 'hillshade', source: 'dem-shade', paint: {
      'hillshade-shadow-color': light ? '#7D7F81' : '#040404',
      'hillshade-highlight-color': light ? '#FFFFFF' : 'rgba(185,192,197,.30)',
      'hillshade-accent-color': light ? '#616365' : '#101213',
      'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 6, light ? 0.5 : 0.85, 10, light ? 0.42 : 0.62, 14, light ? 0.3 : 0.45],
      'hillshade-illumination-direction': 315, 'hillshade-illumination-anchor': 'map' } }, before);
    /* a second, softer light from the north-east lifts slopes the main light leaves flat */
    if (!map.getLayer('hillshade-ne')) map.addLayer({ id: 'hillshade-ne', type: 'hillshade', source: 'dem-shade', paint: {
      'hillshade-shadow-color': light ? 'rgba(73,76,79,.35)' : 'rgba(0,0,0,.45)',
      'hillshade-highlight-color': light ? 'rgba(255,255,255,.25)' : 'rgba(185,192,197,.10)',
      'hillshade-accent-color': 'rgba(0,0,0,0)',
      'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 6, 0.25, 14, 0.18],
      'hillshade-illumination-direction': 45, 'hillshade-illumination-anchor': 'map' } }, before);
  });
  if (!map.getTerrain()) map.setTerrain({ source: 'dem', exaggeration: 1.65 });
}

