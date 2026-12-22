/* CAIRN 3D vehicle viewer (Fleet Portal).
   Stylised, unbranded vehicles built in code from each asset's own axle layout: translucent glass bodies
   with lit edges, tyres sized from their real tyre size (315/80 R22.5 and so on), a status ring on every tyre.
   Redraws only when something changes. One engine (graphics context, lighting, compiled materials) is built once and
   handed from screen to screen, so opening a 3D screen never rebuilds it. Built to site/vendor/cairn3d.js by tools/3d/build.sh. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, LineSegments, EdgesGeometry, Shape, ShapeGeometry, ExtrudeGeometry,
  BufferGeometry, Float32BufferAttribute, Matrix4, BoxGeometry, CylinderGeometry, LatheGeometry, TorusGeometry, PlaneGeometry, CircleGeometry, InstancedMesh, Box3,
  MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, LineBasicMaterial, SpriteMaterial, Sprite,
  HemisphereLight, DirectionalLight, PMREMGenerator, CanvasTexture, Vector2, Vector3, Object3D, Raycaster,
  Color, DoubleSide, AdditiveBlending, SRGBColorSpace, ACESFilmicToneMapping
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

let glOK = null;
export function webglOK() {
  if (glOK !== null) return glOK;
  if (pool.length) return (glOK = true);
  try {
    const c = document.createElement('canvas'), g = window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')); glOK = !!g;
    /* hand the test context straight back: browsers only allow a few at once */
    const x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
  } catch (e) { glOK = false; }
  return glOK;
}

/* Tyre radius and rim from the size marking: 315/80 R22.5 -> 315 mm wide, sidewall 80% of that, 22.5 inch rim */
export function tyreDims(size) {
  const m = /(\d{3})\/(\d{2})\s*R\s*(\d{2}(?:\.\d)?)/.exec(size || '') || [0, 315, 80, 22.5];
  const w = +m[1] / 1000, rim = +m[3] * 0.0254 / 2;
  return { w: w, rim: rim, R: rim + w * (+m[2] / 100) };
}

/* Axle positions along the vehicle (metres, front is +x) and where single tyres sit across it */
const VEH = {
  unit:    { axles: [1.9, -1.72, -3.06], track: 1.02, twin: 0.92 },
  rigid:   { axles: [1.9, -2.9], track: 1.02, twin: 0.92 },
  tanker:  { axles: [1.9, -2.3, -3.7], track: 1.02, twin: 0.92 },
  tipper:  { axles: [1.9, 0.05, -2.5, -3.86], track: 1.02, twin: 0.92 },
  trailer: { axles: [-3.4, -4.71, -6.02], track: 1.03, twin: 0.92 },
  van:     { axles: [1.98, -1.72], track: 0.85 },
  pickup:  { axles: [1.62, -1.58], track: 0.8 },
  car:     { axles: [1.36, -1.28], track: 0.77 },
  tractor: { axles: [1.3, -1.42], track: [0.9, 0.95] },
  tele:    { axles: [1.45, -1.45], track: 0.86 }
};

const pool = [];
/* build the engine ahead of time, a small step in each quiet moment the page offers (quiet(fn) runs fn then), so the first
   3D screen opens at once and nobody feels the work. A screen that opens halfway through simply takes over the engine. */
let warming = null, warmP = null;
export function warm(quiet) {
  const q = quiet || function (f) { f(); };
  if (warming && warmP) return warmP;
  return warmP = new Promise(function (done) {
    if (pool.length || !webglOK()) { done(); return; }
    let e; const step = function (list) { if (!list.length) { done(); return; } q(function () { if (e && warming !== e) { done(); return; } Promise.resolve(list[0]()).catch(function () {}).then(function () { step(list.slice(1)); }); }); };
    step([
      function () { e = warming = createEngine(); },
      function () { e.light(); },
      function () { e.load({ type: 'unit', tyres: [{ id: 'w', axle: 1, side: 1, slot: 'single', size: '315/80 R22.5', level: 'red' }] }, false); },
      function () { return e.compile(); },
      function () { if (warming === e) { warming = null; e.park(); } }
    ]);
  });
}
export function mount(host, opts) {
  let e = pool.pop(); if (!e && warming) { e = warming; warming = null; } if (!e) e = createEngine();
  return e.attach(host, opts);
}

function createEngine() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let host = document.createElement('div'), opts = {}, lost = false;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 400);
  const pmrem = new PMREMGenerator(renderer);
  function light() { if (!scene.environment) scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; }
  scene.add(new HemisphereLight(0xd6dde1, 0x0b0d0f, 0.45));
  const key = new DirectionalLight(0xffffff, 1.5); key.position.set(6, 9, 7); scene.add(key);
  const rim = new DirectionalLight(0x9fb6c4, 1.1); rim.position.set(-8, 5, -6); scene.add(rim);

  const M = {
    glass: new MeshPhysicalMaterial({ color: 0xa7b1b7, metalness: 0.25, roughness: 0.12, transparent: true, opacity: 0.2, side: DoubleSide, depthWrite: false, envMapIntensity: 1.4 }),
    edge: new LineBasicMaterial({ color: 0xe6eaec, transparent: true, opacity: 0.72 }),
    edgeSoft: new LineBasicMaterial({ color: 0xb0b5b7, transparent: true, opacity: 0.35 }),
    dark: new MeshStandardMaterial({ color: 0x2b3034, metalness: 0.65, roughness: 0.42 }),
    darker: new MeshStandardMaterial({ color: 0x171a1d, metalness: 0.5, roughness: 0.55 }),
    window: new MeshPhysicalMaterial({ color: 0x0b1117, metalness: 0.6, roughness: 0.06, transparent: true, opacity: 0.62, envMapIntensity: 1.6, side: DoubleSide }),
    rubber: new MeshStandardMaterial({ color: 0x15181b, metalness: 0.05, roughness: 0.82 }),
    block: new MeshStandardMaterial({ color: 0x1d2124, metalness: 0.05, roughness: 0.75 }),
    rimM: new MeshStandardMaterial({ color: 0xb6bbbd, metalness: 1, roughness: 0.28 }),
    lamp: new MeshBasicMaterial({ color: 0xf4f6f7 }),
    tail: new MeshBasicMaterial({ color: 0xcd1627 }),
    amberLamp: new MeshBasicMaterial({ color: 0xffb020 })
  };
  const glowTex = (function () {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
  })();

  /* floor: a grid that fades out, and a soft contact shadow; both rescaled to each vehicle */
  const floorGroup = new Group(); scene.add(floorGroup);
  let floor, shadow;
  (function () {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
    x.strokeStyle = 'rgba(176,181,183,.22)'; x.lineWidth = 1;
    for (let i = 0; i <= 1024; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 1024); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(1024, i); x.stroke(); }
    x.globalCompositeOperation = 'destination-in';
    const gr = x.createRadialGradient(512, 512, 40, 512, 512, 512); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 1024);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
    floor = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.001; floorGroup.add(floor);
    const s = document.createElement('canvas'); s.width = s.height = 256; const y = s.getContext('2d');
    const g2 = y.createRadialGradient(128, 128, 10, 128, 128, 128); g2.addColorStop(0, 'rgba(0,0,0,.75)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); y.fillStyle = g2; y.fillRect(0, 0, 256, 256);
    shadow = new Mesh(new CircleGeometry(1, 48), new MeshBasicMaterial({ map: new CanvasTexture(s), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.003; floorGroup.add(shadow);
  })();

  let truck = new Group(); scene.add(truck);
  let tyres = {}, pickables = [];
  const dummy = new Object3D();

  /* ---------- building blocks ---------- */
  function solid(geo, mat, x, y, z, edges) {
    const m = new Mesh(geo, mat); m.position.set(x, y, z); truck.add(m);
    if (edges) { const e = new LineSegments(new EdgesGeometry(geo, 28), edges === 'soft' ? M.edgeSoft : M.edge); e.position.copy(m.position); m.userData.edge = e; truck.add(e); }
    return m;
  }
  function turn(m, rx, ry, rz) { m.rotation.set(rx || 0, ry || 0, rz || 0); if (m.userData.edge) m.userData.edge.rotation.copy(m.rotation); return m; }
  function box(x0, x1, y0, y1, w, mat, edges, z) { return solid(new BoxGeometry(Math.abs(x0 - x1), Math.abs(y1 - y0), w), mat, (x0 + x1) / 2, (y0 + y1) / 2, z || 0, edges); }
  function cyl(r, len, mat, x, y, z, axis, edges, seg) {
    const m = solid(new CylinderGeometry(r, r, len, seg || 28), mat, x, y, z, edges);
    if (axis === 'x') turn(m, 0, 0, Math.PI / 2); else if (axis === 'z') turn(m, Math.PI / 2, 0, 0);
    return m;
  }
  /* a side profile (x, y) extruded across the vehicle */
  function extrude(pts, w, mat, edges, z, bevel) {
    const sh = new Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
    return extrudeShape(sh, w, mat, edges, z, bevel);
  }
  function extrudeShape(sh, w, mat, edges, z, bevel) {
    const g = new ExtrudeGeometry(sh, { depth: w, bevelEnabled: !!bevel, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 18 });
    g.translate(0, 0, -w / 2); return solid(g, mat, 0, 0, z || 0, edges);
  }
  /* a body side profile whose bottom edge arches over each wheel */
  function bodyShape(top, yb, arches) {
    const sh = new Shape(); sh.moveTo(top[0][0], top[0][1]);
    for (let i = 1; i < top.length; i++) sh.lineTo(top[i][0], top[i][1]);
    const xr = top[top.length - 1][0], xf = top[0][0];
    sh.lineTo(xr, yb);
    arches.slice().sort(function (a, b) { return a.x - b.x; }).forEach(function (a) {
      const ra = a.R + 0.07, a0 = Math.asin(Math.max(-1, Math.min(1, (yb - a.R) / ra)));
      sh.lineTo(a.x - ra * Math.cos(a0), yb);
      sh.absarc(a.x, a.R, ra, Math.PI - a0, a0, true);
    });
    sh.lineTo(xf, yb); sh.lineTo(top[0][0], top[0][1]);
    return sh;
  }
  /* a flat pane (window) on either flank */
  function pane(pts, z, mat) {
    const sh = new Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
    [1, -1].forEach(function (s) { const m = new Mesh(new ShapeGeometry(sh), mat || M.window); m.position.z = s * z; truck.add(m); });
  }
  /* a pane between two points of the profile, spanning the vehicle's width (windscreens) */
  function screen(p0, p1, w) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dx, dy);
    const g = new PlaneGeometry(w, len * 0.9); g.rotateY(Math.PI / 2); g.rotateZ(Math.atan2(-dx, dy));
    g.translate((p0[0] + p1[0]) / 2 + 0.015, (p0[1] + p1[1]) / 2, 0);
    const m = new Mesh(g, M.window); truck.add(m); return m;
  }
  function arch(x, R, z, len, y) {
    const sh = new Shape(); sh.absarc(0, 0, R + 0.12, 0, Math.PI, false); sh.absarc(0, 0, R + 0.05, Math.PI, 0, true);
    const g = new ExtrudeGeometry(sh, { depth: len, bevelEnabled: false, curveSegments: 24 }); g.translate(0, 0, -len / 2);
    return solid(g, M.glass, x, y === undefined ? R : y, z, true);
  }
  function lamps(x, y, z, w, mat) { [1, -1].forEach(function (s) { box(x - 0.015, x + 0.015, y - 0.06, y + 0.06, w || 0.4, mat || M.lamp, false, s * z); }); }

  /* ---------- the cabover cab shared by every lorry; dx shifts it along the chassis ---------- */
  function cab(dx) {
    const W = 2.44, P = function (x, y) { return [x + dx, y]; };
    const sh = new Shape(); const s0 = P(0.72, 0.98); sh.moveTo(s0[0], s0[1]);
    [[2.92, 0.98]].forEach(function (p) { sh.lineTo(p[0] + dx, p[1]); });
    sh.quadraticCurveTo(3.06 + dx, 1.0, 3.06 + dx, 1.2); sh.lineTo(3.05 + dx, 1.72); sh.lineTo(2.99 + dx, 2.22); sh.lineTo(2.84 + dx, 3.02);
    sh.quadraticCurveTo(2.78 + dx, 3.62, 2.32 + dx, 3.7); sh.lineTo(0.92 + dx, 3.76); sh.quadraticCurveTo(0.72 + dx, 3.76, 0.72 + dx, 3.56); sh.lineTo(0.72 + dx, 0.98);
    extrudeShape(sh, W, M.glass, true, 0, true);
    const ws = new Mesh(new PlaneGeometry(2.1, 0.82), M.window); ws.position.set(2.935 + dx, 2.62, 0); ws.rotation.set(0, Math.PI / 2, 0); ws.rotateX(-0.19); truck.add(ws);
    [1, -1].forEach(function (s) {
      const sw = new Mesh(new PlaneGeometry(0.95, 0.7), M.window); sw.position.set(2.18 + dx, 2.66, s * (W / 2 + 0.056)); if (s < 0) sw.rotation.y = Math.PI; truck.add(sw);
      box(1.54 + dx, 1.56 + dx, 1.05, 2.95, 0.01, M.darker, false, s * (W / 2 + 0.056));
      box(0.99 + dx, 1.33 + dx, 0.575, 0.625, 0.24, M.dark, 'soft', s * 1.16);
      box(0.99 + dx, 1.33 + dx, 0.815, 0.865, 0.24, M.dark, 'soft', s * 1.16);
      box(2.96 + dx, 3.04 + dx, 2.47, 2.97, 0.2, M.darker, true, s * 1.43);
      box(2.965 + dx, 2.995 + dx, 2.985, 3.015, 0.3, M.darker, false, s * 1.3);
    });
    for (let i = 0; i < 5; i++) box(3.065 + dx, 3.085 + dx, 1.335 + i * 0.12, 1.385 + i * 0.12, 1.5, M.darker, false);
    lamps(3.08 + dx, 1.18, 0.86, 0.42);
    box(2.42 + dx, 2.58 + dx, 3.75, 3.81, 1.7, M.dark, 'soft');
    box(2.89 + dx, 3.11 + dx, 0.73, 1.07, W + 0.04, M.dark, 'soft');
  }
  function rails(x0, x1, y) { [0.44, -0.44].forEach(function (z) { box(x0, x1, (y || 0.92) - 0.15, (y || 0.92) + 0.15, 0.09, M.dark, 'soft', z); }); }
  function rearEnd(x, w) {
    box(x - 0.03, x + 0.03, 0.68, 0.88, w || 2.42, M.dark, 'soft');
    [1, -1].forEach(function (s) { box(x - 0.045, x - 0.015, 0.73, 0.87, 0.32, M.tail, false, s * 0.95); });
  }
  function tanks(x) {
    cyl(0.31, 1.35, M.glass, x, 0.72, 0.98, 'x', true, 32);
    cyl(0.13, 0.7, M.dark, x + 0.1, 0.62, -0.95, 'x', 'soft', 20); cyl(0.13, 0.7, M.dark, x + 0.1, 0.92, -0.95, 'x', 'soft', 20);
  }
  function steerArches(xs, R) { xs.forEach(function (x) { [1, -1].forEach(function (s) { arch(x, R, s * 1.02, 0.42); }); }); }
  function wings(x, len, y) { [1, -1].forEach(function (s) { box(x - len / 2, x + len / 2, y - 0.025, y + 0.025, 0.6, M.glass, true, s * 1.0); }); }

  /* ---------- one builder per asset type ---------- */
  const BUILD = {
    unit: function (ax, R) {
      cab(0); rails(-3.7, 2.9); box(-3.72, -3.6, 0.77, 1.07, 0.97, M.dark, 'soft');
      cyl(0.46, 0.08, M.darker, -2.05, 1.12, 0, null, 'soft', 40);
      tanks(0); rearEnd(-3.7); steerArches([ax[0]], R[0]); wings((ax[1] + ax[2]) / 2, 1.95, R[1] * 2 + 0.17);
    },
    rigid: function (ax, R) {
      cab(0); rails(-5.0, 2.9); tanks(0.05);
      box(0.55, -5.0, 1.12, 3.72, 2.5, M.glass, true);
      box(-4.98, -5.02, 1.2, 3.64, 0.02, M.darker, false); /* rear door split */
      for (let i = 1; i < 5; i++) box(0.55 - i * 1.11 - 0.01, 0.55 - i * 1.11 + 0.01, 1.14, 3.7, 2.52, M.darker, false);
      box(-5.0, -4.9, 0.55, 0.7, 2.3, M.dark, 'soft'); rearEnd(-5.02, 2.4);
      steerArches([ax[0]], R[0]); wings(ax[1], 1.0, R[1] * 2 + 0.17);
    },
    tanker: function (ax, R) {
      cab(0); rails(-4.8, 2.9);
      const t = cyl(1.0, 5.0, M.glass, -2.1, 2.1, 0, 'x', true, 48); t.scale.set(0.95, 1, 1.22); if (t.userData.edge) t.userData.edge.scale.copy(t.scale);
      for (let i = 0; i < 4; i++) { const r = cyl(1.03, 0.04, M.dark, -0.1 - i * 1.33, 2.1, 0, 'x', false, 48); r.scale.set(0.95, 1, 1.22); }
      box(0.4, -4.6, 3.12, 3.16, 0.5, M.dark, 'soft');
      for (let i = 0; i < 6; i++) box(0.3 - i * 0.95, 0.27 - i * 0.95, 3.16, 3.5, 0.03, M.dark, false, 0.25);
      box(-1.6, -2.6, 0.75, 1.15, 0.6, M.glass, true, 1.0);
      rearEnd(-4.8); steerArches([ax[0]], R[0]); wings((ax[1] + ax[2]) / 2, 2.3, R[1] * 2 + 0.17);
    },
    tipper: function (ax, R) {
      cab(0); rails(-4.95, 2.9);
      extrude([[0.55, 1.3], [-4.85, 1.3], [-4.95, 2.6], [0.6, 2.95], [0.55, 1.3]], 2.45, M.glass, true);
      for (let i = 1; i < 5; i++) box(0.55 - i * 1.08 - 0.012, 0.55 - i * 1.08 + 0.012, 1.32, 2.85 - i * 0.07, 2.47, M.darker, false);
      cyl(0.09, 1.3, M.dark, 0.45, 1.7, 0, null, 'soft', 16);
      rearEnd(-4.95); steerArches([ax[0], ax[1]], R[0]); wings((ax[2] + ax[3]) / 2, 2.4, R[2] * 2 + 0.17);
    },
    trailer: function (ax, R) {
      box(6.8, -6.8, 1.22, 4.0, 2.55, M.glass, true);
      for (let i = 1; i < 12; i++) [1, -1].forEach(function (s) { box(6.8 - i * 1.133 - 0.008, 6.8 - i * 1.133 + 0.008, 1.24, 3.98, 0.01, M.darker, false, s * 1.28); });
      box(-6.78, -6.82, 1.3, 3.92, 0.02, M.darker, false);
      rails(-6.8, 6.6, 1.05);
      cyl(0.04, 0.2, M.dark, 5.6, 1.0, 0, null, false, 12);
      [1, -1].forEach(function (s) { box(4.05, 3.95, 0.05, 1.1, 0.12, M.dark, 'soft', s * 0.95); box(4.15, 3.85, 0.0, 0.05, 0.3, M.dark, false, s * 0.95); });
      [1, -1].forEach(function (s) { box(2.8, -2.6, 0.55, 0.75, 0.04, M.dark, 'soft', s * 1.25); });
      box(-6.85, -6.75, 0.55, 0.72, 2.3, M.dark, 'soft'); rearEnd(-6.84, 2.4);
      wings(ax[1], 4.2, R[0] * 2 + 0.17);
    },
    van: function (ax, R) {
      const top = [[3.0, 0.48], [3.04, 0.8], [2.6, 1.18], [1.92, 1.36], [1.2, 2.3], [0.95, 2.55], [-2.95, 2.6], [-2.98, 0.48]];
      extrudeShape(bodyShape(top, 0.44, ax.map(function (x, i) { return { x: x, R: R[i] }; })), 2.0, M.glass, true, 0, true);
      pane([[1.86, 1.48], [1.27, 2.26], [0.75, 2.3], [0.75, 1.48]], 1.045);
      pane([[0.55, 1.55], [0.55, 2.28], [-0.8, 2.3], [-0.8, 1.55]], 1.045);
      screen([1.92, 1.38], [1.2, 2.3], 1.8);
      [1, -1].forEach(function (s) { box(0.68, 0.7, 0.5, 2.4, 0.01, M.darker, false, s * 1.045); box(-1.0, -1.02, 0.5, 2.45, 0.01, M.darker, false, s * 1.045); box(1.55, 1.63, 1.55, 1.75, 0.06, M.darker, true, s * 1.12); });
      box(-2.96, -2.98, 0.6, 2.5, 0.02, M.darker, false);
      lamps(3.03, 1.0, 0.72, 0.3); box(3.0, 3.1, 0.42, 0.62, 2.04, M.dark, 'soft'); box(-2.96, -3.04, 0.42, 0.6, 2.04, M.dark, 'soft');
      [1, -1].forEach(function (s) { box(-2.99, -3.01, 1.2, 1.7, 0.12, M.tail, false, s * 0.9); });
    },
    pickup: function (ax, R) {
      const top = [[2.66, 0.52], [2.7, 0.95], [1.65, 1.12], [0.82, 1.82], [-0.36, 1.86], [-0.5, 1.16], [-2.62, 1.16], [-2.66, 0.52]];
      extrudeShape(bodyShape(top, 0.48, ax.map(function (x, i) { return { x: x, R: R[i] }; })), 1.86, M.glass, true, 0, true);
      pane([[1.55, 1.2], [0.9, 1.74], [0.3, 1.76], [0.3, 1.2]], 0.975); pane([[0.18, 1.2], [0.18, 1.76], [-0.3, 1.78], [-0.42, 1.2]], 0.975);
      screen([1.65, 1.14], [0.82, 1.82], 1.66);
      box(-0.52, -2.6, 1.15, 1.2, 1.8, M.darker, false);
      [1, -1].forEach(function (s) { box(0.24, 0.26, 0.55, 1.8, 0.01, M.darker, false, s * 0.975); });
      lamps(2.69, 0.86, 0.66, 0.3); box(2.66, 2.78, 0.44, 0.66, 1.9, M.dark, 'soft'); box(-2.62, -2.74, 0.44, 0.62, 1.9, M.dark, 'soft');
      cyl(0.03, 1.7, M.dark, -0.55, 1.95, 0, 'z', false, 10);
    },
    car: function (ax, R) {
      const top = [[2.16, 0.36], [2.2, 0.72], [1.32, 0.94], [0.48, 1.42], [-1.22, 1.46], [-2.1, 1.06], [-2.15, 0.36]];
      extrudeShape(bodyShape(top, 0.33, ax.map(function (x, i) { return { x: x, R: R[i] }; })), 1.8, M.glass, true, 0, true);
      pane([[1.24, 1.0], [0.55, 1.36], [-0.25, 1.38], [-0.25, 1.0]], 0.945); pane([[-0.36, 1.0], [-0.36, 1.38], [-1.12, 1.4], [-1.7, 1.0]], 0.945);
      screen([1.32, 0.95], [0.48, 1.42], 1.58);
      [1, -1].forEach(function (s) { box(-0.29, -0.31, 0.4, 1.38, 0.01, M.darker, false, s * 0.945); });
      lamps(2.18, 0.66, 0.62, 0.34); [1, -1].forEach(function (s) { box(-2.13, -2.16, 0.82, 0.94, 0.3, M.tail, false, s * 0.66); });
    },
    tractor: function (ax, R) {
      box(2.28, 0.18, 0.98, 1.74, 0.86, M.glass, true);
      for (let i = 0; i < 5; i++) box(2.29, 2.3, 1.06 + i * 0.13, 1.1 + i * 0.13, 0.7, M.darker, false);
      box(2.48, 2.28, 0.66, 1.08, 0.92, M.dark, 'soft');
      box(1.95, -1.0, 0.6, 1.0, 0.72, M.dark, 'soft');
      box(0.32, -1.58, 1.62, 3.06, 1.5, M.glass, true);
      [[0.3, 0.73], [0.3, -0.73], [-1.56, 0.73], [-1.56, -0.73]].forEach(function (p) { box(p[0] + 0.04, p[0] - 0.04, 1.6, 3.06, 0.06, M.darker, false, p[1]); });
      box(0.42, -1.72, 3.06, 3.16, 1.68, M.dark, 'soft');
      lamps(0.43, 3.11, 0.6, 0.28, M.lamp); box(0.0, -0.2, 3.16, 3.24, 0.18, M.amberLamp, false);
      box(0.31, 0.29, 1.95, 2.95, 1.38, M.window, false);
      cyl(0.06, 1.6, M.dark, 0.48, 2.5, -0.36, null, 'soft', 14);
      [1, -1].forEach(function (s) {
        const z = s * 0.95, Rr = R[1];
        const sh = new Shape(); sh.absarc(0, 0, Rr + 0.14, 0.15, Math.PI - 0.15, false); sh.absarc(0, 0, Rr + 0.07, Math.PI - 0.15, 0.15, true);
        const g = new ExtrudeGeometry(sh, { depth: 0.72, bevelEnabled: false, curveSegments: 28 }); g.translate(0, 0, -0.36); solid(g, M.glass, ax[1], Rr, z, true);
        const sh2 = new Shape(); sh2.absarc(0, 0, R[0] + 0.12, 0.5, Math.PI - 0.6, false); sh2.absarc(0, 0, R[0] + 0.06, Math.PI - 0.6, 0.5, true);
        const g2 = new ExtrudeGeometry(sh2, { depth: 0.56, bevelEnabled: false, curveSegments: 20 }); g2.translate(0, 0, -0.28); solid(g2, M.glass, ax[0], R[0], s * 0.9, true);
      });
      box(-1.6, -2.1, 0.75, 0.95, 0.12, M.dark, 'soft', 0.35); box(-1.6, -2.1, 0.75, 0.95, 0.12, M.dark, 'soft', -0.35); box(-1.4, -2.0, 1.25, 1.35, 0.1, M.dark, false);
      [1, -1].forEach(function (s) { box(-1.6, -1.64, 1.55, 1.8, 0.14, M.tail, false, s * 0.78); });
    },
    tele: function (ax, R) {
      box(2.1, -2.2, 0.62, 1.18, 1.12, M.glass, true);
      box(-2.05, -2.6, 0.48, 1.62, 2.1, M.glass, true);
      box(1.0, -0.78, 1.18, 2.58, 0.92, M.glass, true, 0.6);
      box(1.08, -0.84, 2.58, 2.66, 1.0, M.dark, 'soft', 0.6);
      box(1.0, 0.98, 1.3, 2.5, 0.84, M.window, false, 0.6);
      [[0.98, 0.15], [0.98, 1.05], [-0.76, 0.15], [-0.76, 1.05]].forEach(function (p) { box(p[0] + 0.03, p[0] - 0.03, 1.18, 2.58, 0.05, M.darker, false, p[1]); });
      const ang = Math.atan2(2.15 - 1.32, -2.0 - 2.5), len = Math.hypot(2.15 - 1.32, -2.0 - 2.5);
      const boom = solid(new BoxGeometry(len, 0.52, 0.46), M.glass, (2.5 - 2.0) / 2, (1.32 + 2.15) / 2, -0.32, true); turn(boom, 0, 0, ang + Math.PI);
      const inner = solid(new BoxGeometry(1.4, 0.34, 0.32), M.dark, 2.35, 1.4, -0.32, 'soft'); turn(inner, 0, 0, ang + Math.PI);
      turn(cyl(0.08, 1.7, M.dark, -0.1, 1.25, -0.32, null, 'soft', 14), 0, 0, -1.15);
      box(3.0, 2.88, 0.3, 1.45, 1.25, M.glass, true, -0.1);
      [-0.48, 0.28].forEach(function (z) { box(3.02, 4.1, 0.16, 0.24, 0.12, M.dark, 'soft', z); });
      ax.forEach(function (x, i) { [1, -1].forEach(function (s) { arch(x, R[i], s * 0.86, 0.5); }); });
      lamps(2.11, 0.95, 0.4, 0.18); [1, -1].forEach(function (s) { box(-2.6, -2.62, 1.2, 1.35, 0.2, M.tail, false, s * 0.8); });
      box(-0.6, -0.4, 2.66, 2.74, 0.16, M.amberLamp, false, 0.6);
    }
  };

  /* ---------- tyres ---------- */
  function tyreGeo(width, inner, R) {
    const h = width / 2, sh = Math.min(0.06, width * 0.18), pts = [];
    pts.push(new Vector2(inner, -h));
    pts.push(new Vector2(R - sh * 0.9, -h)); pts.push(new Vector2(R - sh * 0.2, -h + sh * 0.35)); pts.push(new Vector2(R, -h + sh));
    pts.push(new Vector2(R, h - sh)); pts.push(new Vector2(R - sh * 0.2, h - sh * 0.35)); pts.push(new Vector2(R - sh * 0.9, h));
    pts.push(new Vector2(inner, h));
    const g = new LatheGeometry(pts, 64); g.rotateX(Math.PI / 2); return g;
  }
  /* everything about one size of tyre, built once: shapes, and where each tread block and wheel nut sits */
  const KIT = {};
  function kit(size, ag) {
    const key = size + (ag ? '|ag' : ''); if (KIT[key]) return KIT[key];
    const d = tyreDims(size), R = d.R, width = d.w, rr = d.rim * 0.96, n = Math.round(R * 86), blocks = [], nuts = [], nn = d.rim > 0.25 ? 10 : 5;
    /* tread around the crown: blocks for road tyres, angled lugs for farm and plant tyres */
    for (let i = 0; i < (ag ? n : n * 2); i++) {
      if (ag) {
        const a = i / n * Math.PI * 2, side = i % 2 ? 1 : -1;
        dummy.position.set(Math.cos(a) * (R + R * 0.03), Math.sin(a) * (R + R * 0.03), side * width * 0.24); dummy.rotation.set(0, 0, a + Math.PI / 2); dummy.rotateY(side * 0.7);
      } else {
        const a = (i % n) / n * Math.PI * 2 + (i >= n ? Math.PI / n : 0), off = (i >= n ? 1 : -1) * width * 0.2;
        dummy.position.set(Math.cos(a) * (R + 0.006), Math.sin(a) * (R + 0.006), off); dummy.rotation.set(0, 0, a + Math.PI / 2); dummy.rotateY(i >= n ? 0.35 : -0.35);
      }
      dummy.updateMatrix(); blocks.push(dummy.matrix.clone());
    }
    for (let i = 0; i < nn; i++) { const a = i / nn * Math.PI * 2; dummy.position.set(Math.cos(a) * rr * 0.56, Math.sin(a) * rr * 0.56, 0); dummy.rotation.set(Math.PI / 2, 0, 0); dummy.updateMatrix(); nuts.push(dummy.matrix.clone()); }
    const disc = new CylinderGeometry(rr, rr, 0.02, 48); disc.rotateX(Math.PI / 2); disc.translate(0, 0, -0.04);
    const hub = new CylinderGeometry(rr * 0.33, rr * 0.4, 0.08, 24); hub.rotateX(Math.PI / 2); hub.translate(0, 0, -0.01);
    return (KIT[key] = { R: R, width: width, blocks: blocks, nuts: nuts, body: tyreGeo(width, d.rim, R),
      block: ag ? new BoxGeometry(R * 0.11, R * 0.09, width * 0.5) : new BoxGeometry(0.05, 0.02, width * 0.38),
      wheel: mergeGeometries([disc, hub]), nut: new CylinderGeometry(rr * 0.06, rr * 0.06, 0.04, 8),
      ring: new TorusGeometry(R - R * 0.065, Math.max(0.01, R * 0.026), 10, 96), hit: new CylinderGeometry(R, R, width, 20) });
  }
  const mtx = new Matrix4(), mt2 = new Matrix4();
  /* all the tyres of one size are drawn together; each keeps its own state ring, glow and touch target */
  function addTyres(list, ag, colors) {
    const by = {}; list.forEach(function (q) { (by[q.t.size] = by[q.t.size] || []).push(q); });
    Object.keys(by).forEach(function (size) {
      const K = kit(size, ag), L = by[size], out = L.filter(function (q) { return q.t.slot !== 'inner'; });
      const inst = function (geo, mat, count) { const m = new InstancedMesh(geo, mat, count); m.frustumCulled = false; truck.add(m); return m; };
      const bodies = inst(K.body, M.rubber, L.length), blocks = inst(K.block, M.block, L.length * K.blocks.length);
      L.forEach(function (q, i) { mtx.makeTranslation(q.x, K.R, q.z); bodies.setMatrixAt(i, mtx); K.blocks.forEach(function (b, k) { mt2.multiplyMatrices(mtx, b); blocks.setMatrixAt(i * K.blocks.length + k, mt2); }); });
      if (out.length) {
        const wheels = inst(K.wheel, M.rimM, out.length), nuts = inst(K.nut, M.rimM, out.length * K.nuts.length);
        out.forEach(function (q, i) {
          const face = q.z > 0 ? 1 : -1; if (face > 0) mtx.identity(); else mtx.makeRotationY(Math.PI);
          mtx.setPosition(q.x, K.R, q.z + face * K.width / 2); wheels.setMatrixAt(i, mtx);
          mtx.makeTranslation(q.x, K.R, q.z + face * (K.width / 2 - 0.005)); K.nuts.forEach(function (b, k) { mt2.multiplyMatrices(mtx, b); nuts.setMatrixAt(i * K.nuts.length + k, mt2); });
        });
      }
      L.forEach(function (q) {
        const t = q.t, R = K.R, width = K.width, face = q.z > 0 ? 1 : -1, g = new Group(); g.position.set(q.x, R, q.z); truck.add(g);
        const col = new Color(colors[t.level] || colors.none);
        const ring = new Mesh(K.ring, new MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6 }));
        ring.position.z = face * (width / 2 + 0.004); g.add(ring);
        const glow = new Sprite(new SpriteMaterial({ map: glowTex, color: col, blending: AdditiveBlending, transparent: true, opacity: 0, depthWrite: false }));
        glow.scale.set(R * 2.7, R * 2.7, 1); glow.position.z = face * (width / 2 + 0.05); g.add(glow);
        /* what a finger or the mouse lands on: a plain drum, never drawn */
        const hit = new Mesh(K.hit, M.rubber); hit.rotation.x = Math.PI / 2; hit.visible = false; hit.userData.id = t.id; g.add(hit); pickables.push(hit);
        tyres[t.id] = { g: g, ring: ring, glow: glow, level: t.level, face: face, width: width, slot: t.slot, R: R };
      });
    });
  }
  /* a body is built once per vehicle layout, then joined into one piece per material and kept */
  const BODIES = {};
  function bodyFor(type, ax, R) {
    const key = type + '|' + ax.length + '|' + R.map(function (v) { return v.toFixed(3); }).join(); if (BODIES[key]) return BODIES[key];
    const tmp = new Group(), was = truck, parts = new Map(), out = new Group(); truck = tmp; (BUILD[type] || BUILD.van)(ax, R); truck = was; tmp.updateMatrixWorld(true);
    tmp.traverse(function (o) { if (!o.geometry) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld); if (!parts.has(o.material)) parts.set(o.material, { line: !!o.isLineSegments, list: [] }); parts.get(o.material).list.push(g); o.geometry.dispose(); });
    parts.forEach(function (q, mat) {
      let geo;
      if (q.line) { const pos = []; q.list.forEach(function (g) { const arr = g.attributes.position.array; for (let i = 0; i < arr.length; i++) pos.push(arr[i]); }); geo = new BufferGeometry(); geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); }
      else { q.list.forEach(function (g) { Object.keys(g.attributes).forEach(function (k) { if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); }); }); geo = mergeGeometries(q.list); }
      const m = q.line ? new LineSegments(geo, mat) : new Mesh(geo, mat); m.frustumCulled = false; out.add(m); q.list.forEach(function (g) { g.dispose(); });
    });
    return (BODIES[key] = { g: out, box: new Box3().setFromObject(out) });
  }

  /* ---------- camera: orbit around the vehicle, framed to its size ---------- */
  const target = new Vector3();
  let fit = 17;
  const view = { th: 0.95, ph: 1.22, r: 17, sx: -0.06 };
  let VIEWS = {};
  let anim = null, frame = 0, selected = null, hovered = null, zoom = 1, alive = false, ready = false;
  /* where the drag, pinch or keys want the camera: the view glides after it, and coasts a little when let go */
  const goal = { th: 0.95, ph: 1.22, r: 17 }; let gliding = false, spin = 0, lastT = 0;
  function follow() { goal.th = view.th; goal.ph = view.ph; goal.r = view.r; gliding = false; spin = 0; }
  /* sharpness: full when still; while moving, stepped down only on a device that cannot keep up */
  let W = 0, H = 0, full = 1, lite = 1, cur = 0, slow = 0, fast = 0, restT = 0;
  function setRes(q) { const pr = full * q; if (Math.abs(pr - cur) < 0.01) return; cur = pr; renderer.setPixelRatio(pr); renderer.setSize(W, H, false); }
  function pace(dt) {
    if (dt > 24) { slow++; fast = 0; } else { fast++; if (fast > 30) slow = 0; }
    if (slow >= 6 && lite > 0.5) { lite = Math.max(0.5, lite * 0.8); slow = 0; setRes(lite); }
  }
  function place() {
    const s = Math.sin(view.ph), rr = view.r * zoom;
    camera.position.set(target.x + rr * s * Math.cos(view.th), target.y + rr * Math.cos(view.ph), target.z + rr * s * Math.sin(view.th));
    if (view.ph < 0.3) camera.up.set(0, 0, -1); else camera.up.set(0, 1, 0);
    camera.lookAt(target);
    const w = W || 1, h = H || 1, off = -((w >= 1000 ? view.sx : 0) + (opts.baseX ? opts.baseX() : 0)) * w;
    camera.setViewOffset(w, h, off, 0, w, h); camera.updateProjectionMatrix();
  }
  function size() {
    if (!alive) return;
    const w = host.clientWidth || 1, h = host.clientHeight || 1; if (w === W && h === H && cur) { request(); return; } W = w; H = h; const clear = w * (1 + 2 * (opts.baseX ? opts.baseX() : 0)); zoom = Math.max(0.86, 1.42 / (clear / h)) * (w < 600 ? 0.9 : 1) * (opts.near || 1);
    full = Math.min(window.devicePixelRatio || 1, 2); cur = 0; setRes(1); camera.aspect = w / h; camera.updateProjectionMatrix(); request();
  }
  const v3 = new Vector3();
  function project() {
    const out = {}, w = W, h = H, camDir = new Vector3().subVectors(camera.position, target);
    Object.keys(tyres).forEach(function (id) {
      const t = tyres[id]; t.g.getWorldPosition(v3); v3.z -= t.face * (t.width / 2);
      const facing = Math.sign(camDir.z) === -t.face || view.ph < 0.5;
      const top = v3.clone(); top.y += t.R;
      v3.project(camera); top.project(camera);
      out[id] = { x: (v3.x + 1) / 2 * w, y: (1 - v3.y) / 2 * h, topY: (1 - top.y) / 2 * h, facing: facing, inner: t.slot === 'inner' };
    });
    return out;
  }
  function render() {
    frame = 0; if (!alive || !ready || lost) return;
    const now = performance.now(), dt = lastT ? Math.min(64, now - lastT) : 16, moving = !!(anim || gliding);
    if (lastT && moving) pace(now - lastT); lastT = moving ? now : 0;
    if (moving && cur !== full * lite) setRes(lite);
    if (gliding && !anim) {
      if (spin && !drag) { goal.th += spin * dt; spin *= Math.exp(-dt / 220); if (Math.abs(spin) < 0.00004) spin = 0; }
      const f = 1 - Math.exp(-dt / 55); let left = 0;
      ['th', 'ph', 'r'].forEach(function (p) { const d = goal[p] - view[p]; view[p] += d * f; left = Math.max(left, Math.abs(d) / (p === 'r' ? fit : 1)); });
      if (left < 0.0004 && (drag || !spin)) { view.th = goal.th; view.ph = goal.ph; view.r = goal.r; gliding = false; }
    }
    if (anim) {
      const k = Math.min(1, (now - anim.t0) / anim.dur), e = 1 - Math.pow(1 - k, 3);
      ['th', 'ph', 'r', 'sx'].forEach(function (p) { view[p] = anim.a[p] + (anim.b[p] - anim.a[p]) * e; });
      if (k >= 1) { anim = null; follow(); }
    }
    Object.keys(tyres).forEach(function (id) {
      const t = tyres[id], on = id === selected, hv = id === hovered, calm = t.level === 'green' || t.level === 'none';
      t.ring.material.opacity = on ? 1 : hv ? 0.95 : (calm ? 0.5 : 0.9);
      t.ring.scale.setScalar(on ? 1.04 : 1);
      const gl = on ? 0.42 : (calm ? (hv ? 0.18 : 0) : 0.28); t.glow.material.opacity = gl; t.glow.visible = gl > 0;
    });
    place(); renderer.render(scene, camera);
    if (opts.onFrame) opts.onFrame(project());
    if (anim || gliding) { request(); return; }
    /* at rest: one last frame at full sharpness */
    lastT = 0; clearTimeout(restT); if (cur !== full) restT = setTimeout(function () { if (alive && !anim && !gliding) { setRes(1); request(); } }, 160);
  }
  function glide() { gliding = true; anim = null; if (reduced) { view.th = goal.th; view.ph = goal.ph; view.r = goal.r; gliding = false; spin = 0; } request(); }
  function request() { if (!frame && alive) frame = requestAnimationFrame(render); }
  function go(b, dur) { gliding = false; spin = 0; if (reduced || !dur) { Object.assign(view, b); anim = null; follow(); request(); return; } anim = { a: { th: view.th, ph: view.ph, r: view.r, sx: view.sx }, b: b, t0: performance.now(), dur: dur }; request(); }

  /* the first vehicle's own materials are kept: they hold the compiled programs every later vehicle uses */
  let kept = false;
  function clear() {
    const own = Object.values(M), keep = !kept && truck.children.length > 0;
    /* shapes are shared and kept; only each tyre's own ring and glow colours go */
    truck.traverse(function (o) { if (o.isInstancedMesh) o.dispose(); if (!keep && o.material && own.indexOf(o.material) < 0) o.material.dispose(); });
    if (keep) kept = true;
    scene.remove(truck); truck = new Group(); truck.scale.z = -1; scene.add(truck); tyres = {}; pickables = [];
  }
  /* build a vehicle: its type, and every tyre with axle (1-based), side (+1 nearside), slot, size and level */
  /* the parts are drawn with the nearside at +z; the group is mirrored (clear() sets scale.z), so facing forward the nearside is on the left, as on a British road */
  function load(spec, arrive) {
    clear();
    const V = VEH[spec.type] || VEH.van, colors = spec.colors || {};
    const nAx = Math.max.apply(null, spec.tyres.map(function (t) { return t.axle; }).concat([V.axles.length]));
    const ax = V.axles.slice(0, nAx), R = ax.map(function (_, i) { const t = spec.tyres.filter(function (x) { return x.axle === i + 1; })[0]; return tyreDims(t ? t.size : '315/80 R22.5').R; });
    const body = bodyFor(spec.type, ax, R); truck.add(body.g);
    const ag = spec.type === 'tractor' || spec.type === 'tele';
    const bb = body.box.clone(), list = spec.tyres.map(function (t) {
      const i = t.axle - 1, x = ax[i] !== undefined ? ax[i] : ax[ax.length - 1] - 1.3 * (i - ax.length + 1);
      const track = Array.isArray(V.track) ? V.track[i] : V.track, w = tyreDims(t.size).w;
      const z = t.slot === 'single' ? t.side * track : t.side * ((V.twin || track) + (t.slot === 'outer' ? 1 : -1) * (w / 2 + 0.012));
      const Rt = tyreDims(t.size).R; bb.min.x = Math.min(bb.min.x, x - Rt); bb.max.x = Math.max(bb.max.x, x + Rt); bb.max.y = Math.max(bb.max.y, Rt * 2);
      return { t: t, x: x, z: z };
    });
    addTyres(list, ag, colors);
    const L = bb.max.x - bb.min.x, H = bb.max.y;
    target.set((bb.max.x + bb.min.x) / 2, Math.min(1.45, H * 0.42), 0);
    fit = 1.23 * Math.max(L, H * 1.8, 4.2) / (2 * Math.tan(15 * Math.PI / 180));
    floor.scale.set(L * 4.8, L * 4.8, 1); floor.position.x = target.x;
    shadow.scale.set(L * 0.62, 1.9 * (L > 9 ? 1.1 : 0.82), 1); shadow.position.x = target.x;
    VIEWS = { nearside: { th: -0.9, ph: 1.24, r: fit, sx: 0.07 }, offside: { th: 0.9, ph: 1.24, r: fit * 1.03, sx: -0.06 }, above: { th: 1.5708, ph: 0.12, r: fit * 1.06, sx: 0 }, front: { th: 0.25, ph: 1.3, r: fit * 0.94, sx: 0 } };
    selected = spec.selected || null;
    if (arrive && !reduced) { Object.assign(view, { th: spec.view === 'offside' ? 0.2 : -0.2, ph: 1.34, r: fit * 1.15, sx: 0 }); go(VIEWS[spec.view || 'nearside'], 1400); }
    else go(VIEWS[spec.view || 'nearside'], arrive === false ? 0 : 500);
    request();
  }

  /* ---------- input: drag to turn, pinch or wheel to zoom, tap a tyre to select it ---------- */
  const el = renderer.domElement, ray = new Raycaster(), ptr = new Vector2();
  let drag = null, moved = 0;
  function pick(e) {
    const r = el.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera); const hit = ray.intersectObjects(pickables, false)[0]; return hit ? hit.object.userData.id : null;
  }
  const clampR = function (r) { return Math.max(fit * 0.6, Math.min(fit * 1.45, r)); };
  const pointers = new Map(); let pinch0 = 0, r0 = 0;
  el.addEventListener('pointerdown', function (e) { pointers.set(e.pointerId, e); el.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, t: performance.now() }; moved = 0; anim = null; follow(); if (pointers.size === 2) { const p = [...pointers.values()]; pinch0 = Math.hypot(p[0].clientX - p[1].clientX, p[0].clientY - p[1].clientY); r0 = view.r; } });
  el.addEventListener('pointermove', function (e) {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, e);
    if (pointers.size === 2) { const p = [...pointers.values()], d = Math.hypot(p[0].clientX - p[1].clientX, p[0].clientY - p[1].clientY); if (pinch0) { goal.r = clampR(r0 * pinch0 / d); glide(); } return; }
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved += Math.abs(dx) + Math.abs(dy); const tn = performance.now(), ms = Math.max(4, tn - drag.t); drag = { x: e.clientX, y: e.clientY, t: tn };
      goal.th += dx * 0.008; goal.ph = Math.max(0.12, Math.min(1.45, goal.ph - dy * 0.006)); spin = spin * 0.6 + (dx * 0.008 / ms) * 0.4; glide(); return;
    }
    if (hoverQ) { hoverE = e; return; } hoverE = e; hoverQ = requestAnimationFrame(hoverNow);
  });
  /* one look-up a frame, however fast the mouse reports */
  let hoverQ = 0, hoverE = null;
  function hoverNow() {
    hoverQ = 0; if (!alive || drag) return;
    const id = pick(hoverE); if (id !== hovered) { hovered = id; el.style.cursor = id ? 'pointer' : 'grab'; if (opts.onHover) opts.onHover(id); request(); }
  }
  function up(e) { pointers.delete(e.pointerId); if (pointers.size < 2) pinch0 = 0; if (drag && moved < 6) { const id = pick(e); if (id && opts.onSelect) opts.onSelect(id); } if (drag) { if (moved < 6 || performance.now() - drag.t > 60 || pointers.size) spin = 0; drag = null; if (gliding || spin) glide(); } }
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', function () { if (hovered) { hovered = null; if (opts.onHover) opts.onHover(null); request(); } });
  /* the wheel scrolls the page; a trackpad pinch (or Ctrl and the wheel) zooms */
  el.addEventListener('wheel', function (e) { if (!e.ctrlKey) return; e.preventDefault(); if (!gliding) follow(); goal.r = clampR(goal.r * (1 + e.deltaY * 0.006)); glide(); }, { passive: false });
  el.style.touchAction = 'pan-y'; el.style.cursor = 'grab';
  /* touch-action pan-y: vertical swipes on a phone scroll the page, sideways ones turn the vehicle */

  let ro = null;
  /* compile the materials off the main thread where the browser can, so the first frame does not freeze the page */
  function compile() { place(); return renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera)); }
  /* phones drop a graphics context in the background: the screen that is open gets a new engine */
  el.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; const o = opts.onLost; if (alive && o) setTimeout(o, 0); });
  function park() {
    alive = false; ready = false; if (ro) { ro.disconnect(); ro = null; } if (frame) cancelAnimationFrame(frame); frame = 0; clearTimeout(restT); if (hoverQ) cancelAnimationFrame(hoverQ); hoverQ = 0;
    clear(); anim = null; follow(); lastT = 0; pointers.clear(); drag = null; hovered = null; selected = null; opts = {}; W = H = 0; cur = 0; if (el.parentNode) el.parentNode.removeChild(el);
    if (lost || pool.length) { renderer.dispose(); pmrem.dispose(); if (!lost) renderer.forceContextLoss(); } else pool.push(engine);
  }
  const engine = {
    load: load, compile: compile, park: park, light: light,
    attach: function (h, o) {
      light(); host = h; opts = o || {}; alive = true; ready = false; el.style.cursor = 'grab'; host.appendChild(el);
      ro = new ResizeObserver(size); ro.observe(host); size();
      const mine = {}; engine.owner = mine;
      const live = function () { return alive && engine.owner === mine; };
      return {
        load: function (spec, arrive) {
          load(spec, arrive);
          if (ready) return;
          const show = function () { if (!live() || ready) return; ready = true; if (anim) anim.t0 = performance.now(); request(); if (opts.onReady) requestAnimationFrame(function () { if (live() && opts.onReady) opts.onReady(); }); };
          compile().then(show, show);
        },
        select: function (id) { if (live()) { selected = id; request(); } },
        hover: function (id) { if (live() && hovered !== id) { hovered = id; request(); } },
        view: function (name) { if (live() && VIEWS[name]) go(VIEWS[name], 700); },
        resize: size,
        refresh: request,
        destroy: function () { if (live()) { engine.owner = null; park(); } }
      };
    }
  };
  return engine;
}
