/* CAIRN Spatial: the 3D lorry for the Fleet Portal mock-up.
   A stylised, unbranded 6x2 cabover tractor unit built in code: translucent glass body with lit edges,
   real tyre positions, and a status ring on every tyre. Redraws only when something changes. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, LineSegments, EdgesGeometry, Shape, ExtrudeGeometry,
  BoxGeometry, CylinderGeometry, LatheGeometry, TorusGeometry, PlaneGeometry, CircleGeometry, InstancedMesh,
  MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, LineBasicMaterial, SpriteMaterial, Sprite,
  HemisphereLight, DirectionalLight, PMREMGenerator, CanvasTexture, Vector2, Vector3, Matrix4, Object3D, Raycaster,
  Color, DoubleSide, AdditiveBlending, SRGBColorSpace, ACESFilmicToneMapping
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const STATUS = { act: 0xff5a4f, plan: 0xffb020, clear: 0x3dd68c };

export function webglOK() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
}

export function mountLorry(host, opts) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 200);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  scene.add(new HemisphereLight(0xd6dde1, 0x0b0d0f, 0.45));
  const key = new DirectionalLight(0xffffff, 1.5); key.position.set(6, 9, 7); scene.add(key);
  const rim = new DirectionalLight(0x9fb6c4, 1.1); rim.position.set(-8, 5, -6); scene.add(rim);

  /* ---------- materials ---------- */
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
    tail: new MeshBasicMaterial({ color: 0xcd1627 })
  };

  const truck = new Group(); scene.add(truck);
  function solid(geo, mat, x, y, z, edges, parent) {
    const m = new Mesh(geo, mat); m.position.set(x, y, z); (parent || truck).add(m);
    if (edges) { const e = new LineSegments(new EdgesGeometry(geo, 28), edges === 'soft' ? M.edgeSoft : M.edge); e.position.copy(m.position); e.rotation.copy(m.rotation); (parent || truck).add(e); m.userData.edge = e; }
    return m;
  }

  /* ---------- cab: a side profile extruded across the width, so the silhouette is a real cabover ---------- */
  const W = 2.44;
  const prof = new Shape();
  prof.moveTo(0.72, 0.98); prof.lineTo(2.92, 0.98);
  prof.quadraticCurveTo(3.06, 1.0, 3.06, 1.2); prof.lineTo(3.05, 1.72);
  prof.lineTo(2.99, 2.22); prof.lineTo(2.84, 3.02);
  prof.quadraticCurveTo(2.78, 3.62, 2.32, 3.7); prof.lineTo(0.92, 3.76);
  prof.quadraticCurveTo(0.72, 3.76, 0.72, 3.56); prof.lineTo(0.72, 0.98);
  const cabGeo = new ExtrudeGeometry(prof, { depth: W, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 10 });
  cabGeo.translate(0, 0, -W / 2);
  solid(cabGeo, M.glass, 0, 0, 0, true);
  /* windscreen and side windows */
  const ws = new Mesh(new PlaneGeometry(2.1, 0.82), M.window);
  ws.position.set(2.935, 2.62, 0); ws.rotation.set(0, Math.PI / 2, 0); ws.rotateX(-0.19); truck.add(ws);
  [1, -1].forEach(function (s) {
    const sw = new Mesh(new PlaneGeometry(0.95, 0.7), M.window); sw.position.set(2.18, 2.66, s * (W / 2 + 0.056)); if (s < 0) sw.rotation.y = Math.PI; truck.add(sw);
    /* door line, steps, mirror */
    solid(new BoxGeometry(0.02, 1.9, 0.01), M.darker, 1.55, 2.0, s * (W / 2 + 0.056), false);
    solid(new BoxGeometry(0.34, 0.05, 0.24), M.dark, 1.16, 0.6, s * 1.16, 'soft');
    solid(new BoxGeometry(0.34, 0.05, 0.24), M.dark, 1.16, 0.84, s * 1.16, 'soft');
    solid(new BoxGeometry(0.08, 0.5, 0.2), M.darker, 3.0, 2.72, s * 1.43, true);
    solid(new BoxGeometry(0.03, 0.03, 0.3), M.darker, 2.98, 3.0, s * 1.3, false);
  });
  /* grille slats, lamps, roof light bar, bumper */
  for (let i = 0; i < 5; i++) solid(new BoxGeometry(0.02, 0.05, 1.5), M.darker, 3.075, 1.36 + i * 0.12, 0, false);
  [1, -1].forEach(function (s) { solid(new BoxGeometry(0.03, 0.12, 0.42), M.lamp, 3.08, 1.18, s * 0.86, false); });
  solid(new BoxGeometry(0.16, 0.06, 1.7), M.dark, 2.5, 3.78, 0, 'soft');
  solid(new BoxGeometry(0.22, 0.34, W + 0.04), M.dark, 3.0, 0.9, 0, 'soft');

  /* ---------- chassis, fifth wheel, tanks, wings ---------- */
  [0.44, -0.44].forEach(function (z) { solid(new BoxGeometry(6.6, 0.3, 0.09), M.dark, -0.4, 0.92, z, 'soft'); });
  solid(new BoxGeometry(0.12, 0.3, 0.97), M.dark, -3.66, 0.92, 0, 'soft');
  solid(new CylinderGeometry(0.46, 0.46, 0.08, 40), M.darker, -2.05, 1.12, 0, 'soft');
  const tank = solid(new CylinderGeometry(0.31, 0.31, 1.35, 32), M.glass, 0.0, 0.72, 0.98, true); tank.rotation.z = Math.PI / 2; tank.userData.edge.rotation.z = Math.PI / 2;
  const at1 = solid(new CylinderGeometry(0.13, 0.13, 0.7, 20), M.dark, 0.1, 0.62, -0.95, 'soft'); at1.rotation.z = Math.PI / 2; at1.userData.edge.rotation.z = Math.PI / 2;
  const at2 = solid(new CylinderGeometry(0.13, 0.13, 0.7, 20), M.dark, 0.1, 0.92, -0.95, 'soft'); at2.rotation.z = Math.PI / 2; at2.userData.edge.rotation.z = Math.PI / 2;
  solid(new BoxGeometry(0.06, 0.2, 2.42), M.dark, -3.7, 0.78, 0, 'soft');
  [1, -1].forEach(function (s) { solid(new BoxGeometry(0.03, 0.14, 0.32), M.tail, -3.73, 0.8, s * 0.95, false); });

  /* wheel arch over the steer axle, and quarter wings over the rear pair */
  function arch(x, r, z, len) {
    const sh = new Shape(); sh.absarc(0, 0, r + 0.12, 0, Math.PI, false); sh.absarc(0, 0, r + 0.05, Math.PI, 0, true);
    const g = new ExtrudeGeometry(sh, { depth: len, bevelEnabled: false, curveSegments: 24 }); g.translate(0, 0, -len / 2);
    solid(g, M.glass, x, 0.535, z, true);
  }
  [1, -1].forEach(function (s) { arch(1.9, 0.535, s * 1.02, 0.42); solid(new BoxGeometry(1.95, 0.05, 0.6), M.glass, -2.38, 1.24, s * 1.0, true); });

  /* ---------- tyres ---------- */
  const R = 0.535;
  function tyreGeo(width, inner) {
    const h = width / 2, pts = [];
    pts.push(new Vector2(inner, -h));
    pts.push(new Vector2(R - 0.05, -h)); pts.push(new Vector2(R - 0.012, -h + 0.02)); pts.push(new Vector2(R, -h + 0.06));
    pts.push(new Vector2(R, h - 0.06)); pts.push(new Vector2(R - 0.012, h - 0.02)); pts.push(new Vector2(R - 0.05, h));
    pts.push(new Vector2(inner, h));
    const g = new LatheGeometry(pts, 64); g.rotateX(Math.PI / 2); return g;
  }
  const glowTex = (function () {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
  })();
  const tyres = {}, pickables = [], dummy = new Object3D();
  (opts.tyres || []).forEach(function (t) {
    const g = new Group(); g.position.set(t.x, R, t.z); truck.add(g);
    const width = t.width || 0.315;
    const body = new Mesh(tyreGeo(width, 0.3), M.rubber); g.add(body);
    /* tread blocks around the crown, after the HTS tyre mark */
    const n = 46, blocks = new InstancedMesh(new BoxGeometry(0.05, 0.02, width * 0.38), M.block, n * 2);
    for (let i = 0; i < n * 2; i++) {
      const a = (i % n) / n * Math.PI * 2 + (i >= n ? Math.PI / n : 0), off = (i >= n ? 1 : -1) * width * 0.2;
      dummy.position.set(Math.cos(a) * (R + 0.006), Math.sin(a) * (R + 0.006), off); dummy.rotation.set(0, 0, a + Math.PI / 2); dummy.rotateY(i >= n ? 0.35 : -0.35); dummy.updateMatrix();
      blocks.setMatrixAt(i, dummy.matrix);
    }
    g.add(blocks);
    /* rim face, hub and nuts on the visible side */
    const face = t.z > 0 ? 1 : -1;
    if (t.slot !== 'inner') {
      const rimDisc = new Mesh(new CylinderGeometry(0.3, 0.3, 0.02, 48), M.rimM); rimDisc.rotation.x = Math.PI / 2; rimDisc.position.z = face * (width / 2 - 0.04); g.add(rimDisc);
      const hub = new Mesh(new CylinderGeometry(0.1, 0.12, 0.08, 24), M.rimM); hub.rotation.x = Math.PI / 2; hub.position.z = face * (width / 2 - 0.01); g.add(hub);
      const nuts = new InstancedMesh(new CylinderGeometry(0.018, 0.018, 0.04, 8), M.rimM, 10);
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; dummy.position.set(Math.cos(a) * 0.17, Math.sin(a) * 0.17, face * (width / 2 - 0.005)); dummy.rotation.set(Math.PI / 2, 0, 0); dummy.updateMatrix(); nuts.setMatrixAt(i, dummy.matrix); }
      g.add(nuts);
    }
    /* status ring on the outward sidewall, and a soft glow sprite for anything that needs attention */
    const col = new Color(STATUS[t.level] || STATUS.clear);
    const ring = new Mesh(new TorusGeometry(R - 0.035, 0.014, 10, 96), new MeshBasicMaterial({ color: col, transparent: true, opacity: t.level === 'clear' ? 0.55 : 0.95 }));
    ring.position.z = face * (width / 2 + 0.004); g.add(ring);
    const glow = new Sprite(new SpriteMaterial({ map: glowTex, color: col, blending: AdditiveBlending, transparent: true, opacity: t.level === 'clear' ? 0 : 0.55, depthWrite: false }));
    glow.scale.set(1.45, 1.45, 1); glow.position.z = face * (width / 2 + 0.05); g.add(glow);
    body.userData.id = t.id; blocks.userData.id = t.id; pickables.push(body, blocks);
    tyres[t.id] = { g: g, ring: ring, glow: glow, level: t.level, face: face, width: width, slot: t.slot };
  });

  /* ---------- floor: grid that fades out, and a soft contact shadow ---------- */
  (function () {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
    x.strokeStyle = 'rgba(176,181,183,.22)'; x.lineWidth = 1;
    for (let i = 0; i <= 1024; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 1024); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(1024, i); x.stroke(); }
    x.globalCompositeOperation = 'destination-in';
    const gr = x.createRadialGradient(512, 512, 40, 512, 512, 512); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 1024);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
    const floor = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(-0.3, 0.001, 0); scene.add(floor);
    const s = document.createElement('canvas'); s.width = s.height = 256; const y = s.getContext('2d');
    const g2 = y.createRadialGradient(128, 128, 10, 128, 128, 128); g2.addColorStop(0, 'rgba(0,0,0,.75)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); y.fillStyle = g2; y.fillRect(0, 0, 256, 256);
    const st = new CanvasTexture(s);
    const sh = new Mesh(new CircleGeometry(1, 48), new MeshBasicMaterial({ map: st, transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.scale.set(4.6, 1.9, 1); sh.position.set(-0.3, 0.003, 0); scene.add(sh);
  })();

  /* ---------- camera: orbit around the vehicle ---------- */
  const target = new Vector3(-0.35, 1.45, 0);
  const view = { th: 0.95, ph: 1.22, r: 17, sx: -0.06 };
  const VIEWS = { nearside: { th: 0.9, ph: 1.24, r: 17, sx: -0.06 }, offside: { th: -0.9, ph: 1.24, r: 17.5, sx: 0.07 }, above: { th: 1.5708, ph: 0.12, r: 18, sx: 0 }, front: { th: 0.25, ph: 1.3, r: 16, sx: 0 } };
  let anim = null, frame = 0, selected = null, hovered = null, zoom = 1;
  function place() {
    const s = Math.sin(view.ph);
    const rr = view.r * zoom; camera.position.set(target.x + rr * s * Math.cos(view.th), target.y + rr * Math.cos(view.ph), target.z + rr * s * Math.sin(view.th));
    if (view.ph < 0.3) camera.up.set(0, 0, -1); else camera.up.set(0, 1, 0);
    camera.lookAt(target);
    const w = host.clientWidth || 1, h = host.clientHeight || 1, off = w >= 1000 ? -view.sx * w : 0;
    camera.setViewOffset(w, h, off, 0, w, h); camera.updateProjectionMatrix();
  }
  function size() {
    const w = host.clientWidth || 1, h = host.clientHeight || 1; zoom = w < 600 ? 0.86 : 1;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.updateProjectionMatrix(); request();
  }
  const v3 = new Vector3();
  function project() {
    const out = {}, w = host.clientWidth, h = host.clientHeight, camDir = new Vector3().subVectors(camera.position, target);
    Object.keys(tyres).forEach(function (id) {
      const t = tyres[id]; t.g.getWorldPosition(v3); v3.z += t.face * (t.width / 2);
      const facing = Math.sign(camDir.z) === t.face || view.ph < 0.5;
      const top = v3.clone(); top.y += R;
      v3.project(camera); top.project(camera);
      out[id] = { x: (v3.x + 1) / 2 * w, y: (1 - v3.y) / 2 * h, topY: (1 - top.y) / 2 * h, facing: facing, inner: t.slot === 'inner' };
    });
    return out;
  }
  function render() {
    frame = 0;
    if (anim) {
      const k = Math.min(1, (performance.now() - anim.t0) / anim.dur), e = 1 - Math.pow(1 - k, 3);
      view.th = anim.a.th + (anim.b.th - anim.a.th) * e; view.ph = anim.a.ph + (anim.b.ph - anim.a.ph) * e; view.r = anim.a.r + (anim.b.r - anim.a.r) * e; view.sx = anim.a.sx + (anim.b.sx - anim.a.sx) * e;
      if (k >= 1) anim = null;
    }
    Object.keys(tyres).forEach(function (id) {
      const t = tyres[id], on = id === selected, hv = id === hovered;
      t.ring.material.opacity = on ? 1 : hv ? 0.95 : (t.level === 'clear' ? 0.5 : 0.9);
      t.ring.scale.setScalar(on ? 1.04 : 1);
      t.glow.material.opacity = on ? 0.42 : (t.level === 'clear' ? (hv ? 0.18 : 0) : 0.28);
    });
    place(); renderer.render(scene, camera);
    if (opts.onFrame) opts.onFrame(project());
    if (anim) request();
  }
  function request() { if (!frame) frame = requestAnimationFrame(render); }
  function go(b, dur) { if (reduced || !dur) { Object.assign(view, b); anim = null; request(); return; } anim = { a: { th: view.th, ph: view.ph, r: view.r, sx: view.sx }, b: b, t0: performance.now(), dur: dur }; request(); }

  /* ---------- input: drag to turn, pinch or wheel to zoom, tap a tyre to select it ---------- */
  const el = renderer.domElement, ray = new Raycaster(), ptr = new Vector2();
  let drag = null, moved = 0;
  function pick(e) {
    const r = el.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera); const hit = ray.intersectObjects(pickables, false)[0]; return hit ? hit.object.userData.id : null;
  }
  const pointers = new Map(); let pinch0 = 0, r0 = 0;
  el.addEventListener('pointerdown', function (e) { pointers.set(e.pointerId, e); el.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY }; moved = 0; anim = null; if (pointers.size === 2) { const p = [...pointers.values()]; pinch0 = Math.hypot(p[0].clientX - p[1].clientX, p[0].clientY - p[1].clientY); r0 = view.r; } });
  el.addEventListener('pointermove', function (e) {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, e);
    if (pointers.size === 2) { const p = [...pointers.values()], d = Math.hypot(p[0].clientX - p[1].clientX, p[0].clientY - p[1].clientY); if (pinch0) { view.r = Math.max(10, Math.min(24, r0 * pinch0 / d)); request(); } return; }
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved += Math.abs(dx) + Math.abs(dy); drag = { x: e.clientX, y: e.clientY };
      view.th += dx * 0.008; view.ph = Math.max(0.12, Math.min(1.45, view.ph - dy * 0.006)); request(); return;
    }
    const id = pick(e); if (id !== hovered) { hovered = id; el.style.cursor = id ? 'pointer' : 'grab'; request(); }
  });
  function up(e) { pointers.delete(e.pointerId); if (pointers.size < 2) pinch0 = 0; if (drag && moved < 6) { const id = pick(e); if (id && opts.onSelect) opts.onSelect(id); } drag = null; }
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', function () { if (hovered) { hovered = null; request(); } });
  el.addEventListener('wheel', function (e) { e.preventDefault(); view.r = Math.max(10, Math.min(24, view.r * (1 + e.deltaY * 0.001))); anim = null; request(); }, { passive: false });
  el.style.touchAction = 'none'; el.style.cursor = 'grab';

  new ResizeObserver(size).observe(host); size();
  /* one slow arrival, from the front quarter round to the nearside */
  if (!reduced) { Object.assign(view, { th: 0.2, ph: 1.34, r: 19.5, sx: 0 }); go(VIEWS.nearside, 1400); } else { Object.assign(view, VIEWS.nearside); request(); }

  return {
    select: function (id) { selected = id; request(); },
    hover: function (id) { hovered = id; request(); },
    view: function (name) { if (VIEWS[name]) go(VIEWS[name], 700); },
    resize: size,
    refresh: request
  };
}
