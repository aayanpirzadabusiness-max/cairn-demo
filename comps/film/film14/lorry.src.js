/* CAIRN 3D vehicle viewer.
   Unbranded vehicles modelled in Blender (tools/3d/model), standing in the yard at Invergordon at sunset: real paint, glass and
   rubber, one low sun, cool workshop light from behind the camera, wet ground that reflects them. Every tyre is its own object, sized
   from its real tyre size (315/80 R22.5 and so on), so it can be pressed, marked and measured.
   The camera stands still and the vehicle turns, so it always sits in the same light and on the same ground as the picture behind it
   (tools/world/yard.py: 30 degree lens, 2.05 m high, 1.2 degrees down).
   Redraws only when something changes. One engine is built once and handed from screen to screen. Built by tools/3d/build.sh. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, BufferGeometry, BufferAttribute, Matrix4, InstancedMesh, PlaneGeometry, SphereGeometry, RingGeometry, CylinderGeometry,
  EdgesGeometry, LineSegments, LineBasicMaterial, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, ShaderMaterial, SpriteMaterial, Sprite, DirectionalLight, PMREMGenerator, CanvasTexture, DataTexture, WebGLRenderTarget,
  Vector2, Vector3, Vector4, Raycaster, Color, BackSide, DoubleSide, AdditiveBlending, SRGBColorSpace, ACESFilmicToneMapping, HalfFloatType, LinearFilter, RedFormat, CustomBlending, OneFactor, OneMinusSrcAlphaFactor
} from 'three';

let glOK = null;
export function webglOK() {
  if (glOK !== null) return glOK;
  if (pool.length) return (glOK = true);
  try {
    const c = document.createElement('canvas'), g = window.WebGL2RenderingContext && c.getContext('webgl2'); glOK = !!g;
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

/* Axle positions along the vehicle (metres, front is +x), the outer face of the tyres across it, and which axles drive */
const VEH = {
  unit:    { axles: [1.9, -1.72, -3.06], out: 1.19, drive: [2, 3], cx: -0.25, len: 7.0 },
  rigid:   { axles: [1.9, -2.9], out: 1.19, drive: [2], cx: -0.85, len: 8.4 },
  tanker:  { axles: [1.9, -2.3, -3.7], out: 1.19, drive: [2, 3], cx: -0.85, len: 8.4 },
  tipper:  { axles: [1.9, 0.05, -2.5, -3.86], out: 1.19, drive: [3, 4], cx: -0.85, len: 8.4 },
  trailer: { axles: [-3.4, -4.71, -6.02], out: 1.22, drive: [], cx: 0, len: 13.7 },
  van:     { axles: [1.98, -1.72], out: 0.975, kind: 'van', cx: 0, len: 6.0 },
  pickup:  { axles: [1.62, -1.58], out: 0.925, kind: 'van', cx: 0, len: 5.4 },
  car:     { axles: [1.36, -1.28], out: 0.875, kind: 'van', cx: 0, len: 4.4 },
  tractor: { axles: [1.3, -1.42], out: [1.12, 1.24], kind: 'farm', cx: 0.1, len: 5.2 },
  tele:    { axles: [1.45, -1.45], out: 1.10, kind: 'farm', cx: 0.6, len: 6.6 }
};

/* ---------- models: small gzipped files, read straight into the graphics card (format: tools/3d/model/export.py) ---------- */
const FILES = {};
function model(name) {
  return FILES[name] || (FILES[name] = fetch(new URL('./veh/' + name + '.json', import.meta.url)).then(function (r) { if (!r.ok) throw new Error(name); return r.json(); }).then(function (j) {
    const t = atob(j.z), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i);
    const u = new Uint8Array(b); if (u[0] !== 0x1f || u[1] !== 0x8b) return b; /* a server may have opened it already */
    return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }).then(function (b) {
    const n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let at = 4 + n; const pad = function (k) { return (k + 3) & ~3; };
    const parts = head.m.map(function (m) {
      const nv = m[1], ni = m[2], g = new BufferGeometry(), p = new Int16Array(b, at, nv * 3); at += pad(nv * 6);
      const q = new Int8Array(b, at, nv * 3), a = new Uint8Array(b, at + nv * 3, nv); at += pad(nv * 4);
      const pos = new Float32Array(nv * 3); for (let i = 0; i < pos.length; i++) pos[i] = p[i] * head.s;
      const nor = new Int8Array(nv * 4); for (let i = 0; i < nv; i++) { nor[i * 4] = q[i]; nor[i * 4 + 1] = q[nv + i]; nor[i * 4 + 2] = q[nv * 2 + i]; }
      g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 4, true)); g.setAttribute('ao', new BufferAttribute(new Uint8Array(a), 1, true));
      g.setIndex(new BufferAttribute(m[3] ? new Uint32Array(b, at, ni).slice() : new Uint16Array(b, at, ni).slice(), 1)); at += pad(ni * (m[3] ? 4 : 2)); g.computeBoundingSphere();
      return { mat: m[0], geo: g };
    });
    let shade = null; if (head.g) { const d = new Uint8Array(b, at, head.g.w * head.g.h).slice(); shade = { t: new DataTexture(d, head.g.w, head.g.h, RedFormat), g: head.g }; shade.t.minFilter = shade.t.magFilter = LinearFilter; shade.t.unpackAlignment = 1; shade.t.needsUpdate = true; }
    return { parts: parts, shade: shade };
  }).catch(function (e) { delete FILES[name]; throw e; }));
}
const kindOf = function (type, axle) { const V = VEH[type] || VEH.van; return V.kind || (V.drive.indexOf(axle) >= 0 ? 'drive' : 'steer'); };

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
      function () { return e.load({ type: 'unit', tyres: [{ id: 'w', axle: 1, side: 1, slot: 'single', size: '315/80 R22.5', level: 'red' }, { id: 'x', axle: 2, side: 1, slot: 'outer', size: '315/80 R22.5', level: 'none' }] }, false); },
      function () { return e.compile(); },
      function () { if (warming === e) { warming = null; e.park(); } }
    ]);
  });
}
export function mount(host, opts) {
  let e = pool.pop(); if (!e && warming) { e = warming; warming = null; } if (!e) e = createEngine();
  return e.attach(host, opts);
}

const EYE = 2.05, DOWN = 1.2 * Math.PI / 180, LENS = 30;

function createEngine() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let host = document.createElement('div'), opts = {}, lost = false;
  const renderer = new WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.autoClear = false;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  const scene = new Scene(), camera = new PerspectiveCamera(LENS, 1, 0.3, 300), pmrem = new PMREMGenerator(renderer);

  /* the light in the yard: last sun low behind on the left, a deep blue sky, two long workshop lights behind the camera.
     In daylight: a winter midday, the sun 17 degrees up and further round to the left, as in the daylight picture */
  const envs = {}; let isDay = false;
  function light(day) {
    day = !!day; const k0 = day ? 'day' : 'dusk';
    if (envs[k0]) { scene.environment = envs[k0]; sunlight(day); return; }
    const s = new Scene(), dome = new Mesh(new SphereGeometry(50, 64, 32), new ShaderMaterial({ side: BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 d; void main(){ vec3 v = normalize(d); vec3 sun = normalize(' + (day ? 'vec3(-0.71, 0.29, -0.64)' : 'vec3(-0.52, 0.045, -0.85)') + '); float h = clamp(v.y, -1.0, 1.0), m = max(dot(v, sun), 0.0), t = 0.5 + 0.5 * dot(normalize(v.xz + 1e-4), normalize(sun.xz));' +
        (day ? 'vec3 zen = vec3(0.20, 0.33, 0.56), hor = mix(vec3(0.62, 0.72, 0.86), vec3(1.05, 0.96, 0.84), pow(t, 2.2)); vec3 c = mix(hor, zen, pow(clamp(h, 0.0, 1.0), 0.5)); c += vec3(9.0, 7.6, 5.6) * pow(m, 90.0) + vec3(1.0, 0.82, 0.58) * pow(m, 7.0);'
          : 'vec3 zen = vec3(0.11, 0.165, 0.26), hor = mix(vec3(0.34, 0.39, 0.48), vec3(0.95, 0.56, 0.36), pow(t, 2.2)); vec3 c = mix(hor, zen, pow(clamp(h, 0.0, 1.0), 0.42)); c += vec3(5.5, 2.5, 0.95) * pow(m, 60.0) + vec3(1.5, 0.62, 0.24) * pow(m, 7.0) * exp(-abs(h) * 5.0);') +
        'vec3 g = mix(vec3(0.030, 0.034, 0.042), hor * 0.24, exp(h * 9.0)); gl_FragColor = vec4(h < 0.0 ? g : c, 1.0); }' }));
    s.add(dome);
    const lamp = function (x, y, z, w, h, k) { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(0.92 * k, 0.97 * k, 1.06 * k), side: DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 1, 0); s.add(m); };
    const q = day ? 0.55 : 1; lamp(-9, 12, 22, 30, 3.0, 7.0 * q); lamp(17, 7, 16, 12, 2.6, 6.0 * q); lamp(0, 26, 3, 22, 3.4, 3.0 * q);
    scene.environment = envs[k0] = pmrem.fromScene(s, 0.012).texture; sunlight(day);
  }
  const sun = new DirectionalLight(0xffb27a, 2.6); sun.position.set(-9, 1.9, -14); scene.add(sun);
  const fill = new DirectionalLight(0xd6e4f2, 1.5); fill.position.set(5, 9, 14); scene.add(fill);
  function sunlight(day) { isDay = day; sun.color.set(day ? 0xfff0dc : 0xffb27a); sun.intensity = day ? 3.6 : 2.6; if (day) sun.position.set(-12, 5.2, -10.8); else sun.position.set(-9, 1.9, -14); fill.intensity = day ? 1.9 : 1.5; renderer.toneMappingExposure = day ? 1.18 : 1.12; }

  /* ---------- materials. Every one is darkened where the model itself blocks the sky (the 'ao' stored at each corner) ---------- */
  const sky = function (m) {
    m.onBeforeCompile = function (s) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying float vAo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo = ao;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo;').replace('#include <aomap_fragment>',
        'float ao2 = vAo * vAo; reflectedLight.indirectDiffuse *= vAo; reflectedLight.indirectSpecular *= mix(ao2, 1.0, 0.12); reflectedLight.directDiffuse *= mix(ao2, 1.0, 0.25); reflectedLight.directSpecular *= ao2;\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect *= mix(ao2, 1.0, 0.18); clearcoatSpecularDirect *= ao2;\n#endif');
    };
    return m;
  };
  const std = function (c, me, ro, em, k) { return sky(new MeshStandardMaterial({ color: c, metalness: me, roughness: ro, emissive: em || 0, emissiveIntensity: k || 1 })); };
  const phy = function (c, me, ro, o) { return sky(new MeshPhysicalMaterial(Object.assign({ color: c, metalness: me, roughness: ro, clearcoat: 1, clearcoatRoughness: 0.04 }, o))); };
  const M = {
    paint: phy(0xd2d6d8, 0.12, 0.40), gloss: phy(0x0b0d0f, 0.1, 0.22), glass: phy(0x07090c, 0, 0.05, { clearcoatRoughness: 0 }), body: phy(0xaeb5b9, 0.05, 0.5, { clearcoat: 0.35, clearcoatRoughness: 0.2 }),
    trim: std(0x24282c, 0, 0.58), inside: std(0x08090a, 0, 0.9), frame: std(0x2e3338, 0.3, 0.55), steel: std(0x84919a, 0.2, 0.5, 0x2c353c, 0.5), alu: std(0x98a5ae, 0.15, 0.45, 0x39444c, 0.5), chrome: std(0xb4c0c8, 0.2, 0.35, 0x39444c, 0.5), curtain: std(0x9aa3a9, 0, 0.66), rubber: std(0x66717a, 0, 0.78, 0x20272d, 0.55),
    hose: std(0x9a1016, 0, 0.45), hosey: std(0xb98412, 0, 0.45), plate: std(0xf0c419, 0, 0.5), platew: std(0xdfe2e2, 0, 0.5), lens: std(0xdfe8ef, 0.2, 0.08, 0xfff1dc, 1.1), drl: std(0xffffff, 0, 0.4, 0xfff3e2, 4.5), tail: std(0x9a0d12, 0, 0.3, 0xff1410, 0.55), amber: std(0xc06a10, 0, 0.3, 0xff8a1a, 0.5)
  };
  /* the see-through drawing: the body is clear glass with its edges drawn, the frame shows faintly inside it, the tyres stay solid */
  const XSHELL = { paint: 1, gloss: 1, glass: 1, body: 1, trim: 1, curtain: 1, chrome: 1, lens: 1, drl: 1, amber: 1, plate: 1, platew: 1, tail: 1, inside: 1 };
  const clear3 = function (tint, a0, a1) { return new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { c: { value: new Color(tint) }, a: { value: new Vector2(a0, a1) } },
    vertexShader: 'varying vec3 n, v; void main(){ vec3 q = position, m = normal;\n#ifdef USE_INSTANCING\nq = (instanceMatrix * vec4(q, 1.0)).xyz; m = mat3(instanceMatrix) * m;\n#endif\nvec4 p = modelViewMatrix * vec4(q, 1.0); n = normalMatrix * m; v = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 c; uniform vec2 a; varying vec3 n, v; void main(){ float k = 1.0 - abs(dot(normalize(n), normalize(v))); float up = max(normalize(n).y, 0.0); gl_FragColor = vec4(c * (0.72 + 0.5 * up), a.x + a.y * k * k + 0.05 * up); }' }); };
  const X = { shell: clear3(0xd2dfe8, 0.035, 0.30), pane: clear3(0x8fa6b6, 0.10, 0.34), inner: clear3(0x9fb0bc, 0.16, 0.26), line: new LineBasicMaterial({ color: 0xe9f1f6, transparent: true, opacity: 0.62, depthWrite: false }), soft: new LineBasicMaterial({ color: 0xa9bac5, transparent: true, opacity: 0.26, depthWrite: false }) };
  const edges = new Map(), edgeOf = function (g) { if (!edges.has(g)) edges.set(g, new EdgesGeometry(g, 28)); return edges.get(g); };
  const glowTex = (function () {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 20, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.42, 'rgba(255,255,255,.10)'); gr.addColorStop(0.62, 'rgba(255,255,255,.75)'); gr.addColorStop(0.74, 'rgba(255,255,255,.26)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
  })();

  /* ---------- the ground: contact shadow from the model, and the vehicle's own reflection, broken up by wet tarmac ---------- */
  let mirror = null; const mirrorCam = new PerspectiveCamera(LENS, 1, 0.3, 300), res = new Vector2();
  const ground = new Mesh(new PlaneGeometry(60, 60), new ShaderMaterial({ transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor,
    uniforms: { ref: { value: null }, shade: { value: null }, box: { value: new Vector4(0, 0, 1, 1) }, turn: { value: 0 }, res: { value: res }, k: { value: 1 }, has: { value: 0 } },
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform sampler2D ref, shade; uniform vec4 box; uniform float turn, k, has; uniform vec2 res; varying vec3 w;
      float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        float c = cos(turn), s = sin(turn); vec2 l = vec2(c * w.x - s * w.z, s * w.x + c * w.z); vec2 u = (l - box.xy) / box.zw; float sh = 0.0;
        if (has > 0.5) { vec2 e = smoothstep(vec2(0.0), vec2(0.06), u) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - u); sh = (1.0 - texture2D(shade, u).r) * e.x * e.y; }
        float pud = smoothstep(0.42, 0.62, 0.65 * ns(w.xz * 0.55 + 3.1) + 0.35 * ns(w.xz * 1.7)); float rough = mix(1.0, 0.16, pud);
        vec2 uv = gl_FragCoord.xy / res; vec4 acc = vec4(0.0); float tw = 0.0, j = h1(gl_FragCoord.xy);
        for (int i = 0; i < 12; i++) { float a = (float(i) + j) / 12.0; vec2 o = vec2((h1(gl_FragCoord.xy + float(i) * 7.3) - 0.5) * 0.010 * rough, -a * 0.075 * rough); float q = 1.0 - a * 0.7; vec4 rt = texture2D(ref, uv + o + vec2(0.0, 0.002)); rt.rgb = min(rt.rgb, vec3(1.1)); acc += rt * q; tw += q; }
        acc /= tw; float f = k * mix(0.30, 0.62, pud); vec3 col = acc.rgb * f; float al = 1.0 - (1.0 - clamp(sh * 1.12, 0.0, 0.94)) * (1.0 - acc.a * f * 0.85);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.a = al; }` }));
  ground.rotation.x = -Math.PI / 2; ground.renderOrder = -1; scene.add(ground);

  const truck = new Group(); scene.add(truck);
  let tyres = {}, pickables = [], extras = [];
  const rings = {}, hits = {};

  /* ---------- the vehicle turns; the camera only moves nearer or further ---------- */
  let fit = 17, cx = 0; const view = { th: -0.62, r: 17, up: 0 }; let VIEWS = {};
  let anim = null, frame = 0, selected = null, hovered = null, alive = false, ready = false, near = 1;
  const goal = { th: -0.62, r: 17 }; let gliding = false, spin = 0, lastT = 0;
  function follow() { goal.th = view.th; goal.r = view.r; gliding = false; spin = 0; }
  /* sharpness: full when still; while moving, stepped down only on a device that cannot keep up */
  let W = 0, H = 0, full = 1, lite = 1, cur = 0, slow = 0, fast = 0, restT = 0;
  function setRes(q) { const pr = full * q; if (Math.abs(pr - cur) < 0.01) return; cur = pr; renderer.setPixelRatio(pr); renderer.setSize(W, H, false); renderer.getDrawingBufferSize(res); }
  function pace(dt) {
    if (dt > 24) { slow++; fast = 0; } else { fast++; if (fast > 30) slow = 0; }
    if (slow >= 6 && lite > 0.5) { lite = Math.max(0.5, lite * 0.8); slow = 0; setRes(lite); }
  }
  function place() {
    const r = view.r * near, e = view.up; truck.rotation.y = view.th; truck.position.set(-cx * Math.cos(view.th), 0, cx * Math.sin(view.th));
    camera.position.set(0, EYE + r * Math.sin(e), r * Math.cos(e)); if (e < 0.02) { camera.rotation.set(-DOWN, 0, 0); } else camera.lookAt(0, 0.6, 0);
    const w = W || 1, h = H || 1; camera.setViewOffset(w, h, -(opts.baseX ? opts.baseX() : 0) * w, -(opts.baseY ? opts.baseY() : 0) * h, w, h); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  function size() {
    if (!alive) return;
    const w = host.clientWidth || 1, h = host.clientHeight || 1; if (w === W && h === H && cur) { request(); return; } W = w; H = h;
    /* how much of the picture the vehicle may fill: opts.room is the share of the width that is clear */
    const room = opts.room ? opts.room() : 0.86; near = Math.max(0.9, 1.5 / Math.max(0.2, (w * room) / h)) * (opts.near || 1);
    full = Math.min(window.devicePixelRatio || 1, 2); cur = 0; setRes(1); camera.aspect = w / h; request();
  }
  const v3 = new Vector3(), v4 = new Vector3();
  function project() {
    const out = {}, w = W, h = H;
    Object.keys(tyres).forEach(function (id) {
      const t = tyres[id]; v3.set(t.x, t.R, t.z + t.face * t.width / 2); v4.set(t.x, t.R * 2, t.z + t.face * t.width / 2); truck.localToWorld(v3); truck.localToWorld(v4);
      const facing = (Math.cos(view.th) * t.face) > 0.05 || view.up > 0.5; v3.project(camera); v4.project(camera);
      out[id] = { x: (v3.x + 1) / 2 * w, y: (1 - v3.y) / 2 * h, topY: (1 - v4.y) / 2 * h, facing: facing, inner: t.slot === 'inner' };
    });
    return out;
  }
  const flip = new Matrix4().makeScale(1, -1, 1);
  function render() {
    frame = 0; if (!alive || !ready || lost) return;
    const now = performance.now(), dt = lastT ? Math.min(64, now - lastT) : 16, moving = !!(anim || gliding);
    if (lastT && moving) pace(now - lastT); lastT = moving ? now : 0;
    if (moving && cur !== full * lite) setRes(lite);
    if (gliding && !anim) {
      if (spin && !drag) { goal.th += spin * dt; spin *= Math.exp(-dt / 220); if (Math.abs(spin) < 0.00004) spin = 0; }
      const f = 1 - Math.exp(-dt / 55); let left = 0;
      ['th', 'r'].forEach(function (p) { const d = goal[p] - view[p]; view[p] += d * f; left = Math.max(left, Math.abs(d) / (p === 'r' ? fit : 1)); });
      if (left < 0.0004 && (drag || !spin)) { view.th = goal.th; view.r = goal.r; gliding = false; }
    }
    if (anim) {
      const k = Math.min(1, (now - anim.t0) / anim.dur), e = 1 - Math.pow(1 - k, 3);
      ['th', 'r', 'up'].forEach(function (p) { view[p] = anim.a[p] + (anim.b[p] - anim.a[p]) * e; });
      if (k >= 1) { anim = null; follow(); }
    }
    Object.keys(tyres).forEach(function (id) {
      const t = tyres[id], on = id === selected, hv = id === hovered, calm = t.level === 'green' || t.level === 'none';
      t.ring.material.opacity = on ? 1 : hv ? 0.9 : (calm ? 0 : 0.85); t.ring.visible = t.ring.material.opacity > 0; t.hot.visible = on || t.level === 'red' || t.level === 'amber';
      const gl = on ? (calm ? 0.25 : 0.42) : (calm ? (hv ? 0.18 : 0) : 0.24); t.glow.material.opacity = gl; t.glow.visible = gl > 0;
    });
    place(); draw();
    if (opts.onFrame) opts.onFrame(project());
    if (anim || gliding) { request(); return; }
    /* at rest: one last frame at full sharpness */
    lastT = 0; clearTimeout(restT); if (cur !== full) restT = setTimeout(function () { if (alive && !anim && !gliding) { setRes(1); request(); } }, 160);
  }
  function draw() {
    const wet = false, mw = Math.max(2, Math.round(res.x / 2)), mh = Math.max(2, Math.round(res.y / 2));
    if (wet) {
      if (!mirror) mirror = new WebGLRenderTarget(mw, mh, { type: HalfFloatType, samples: 0 }); else if (mirror.width !== mw || mirror.height !== mh) mirror.setSize(mw, mh);
      /* the reflection is the vehicle upside down under the ground, seen from the same place */
      ground.visible = false; truck.matrixAutoUpdate = false; truck.updateMatrix(); truck.matrix.premultiply(flip); truck.updateMatrixWorld(true);
      const tm = renderer.toneMapping; renderer.toneMapping = 0; renderer.setRenderTarget(mirror); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.toneMapping = tm;
      truck.matrixAutoUpdate = true; truck.updateMatrix(); truck.updateMatrixWorld(true); ground.visible = true;
    }
    const U = ground.material.uniforms; U.ref.value = mirror && mirror.texture; U.k.value = wet ? 1 : 0; U.turn.value = -view.th; ground.visible = !!U.ref.value;
    if (shade) { const c = Math.cos(view.th), s = Math.sin(view.th); U.has.value = 1; U.shade.value = shade.t; U.box.value.set(shade.g.x0 + 0, shade.g.z0, shade.g.x1 - shade.g.x0, shade.g.z1 - shade.g.z0); off.set(truck.position.x, truck.position.z); U.box.value.x += 0; ground.material.uniforms.at.value.copy(off); } else U.has.value = 0;
    renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera);
  }
  let shade = null; const off = new Vector2(); ground.material.uniforms.at = { value: new Vector2() };
  ground.material.fragmentShader = ground.material.fragmentShader.replace('uniform vec2 res;', 'uniform vec2 res, at;').replace('vec2 l = vec2(c * w.x - s * w.z, s * w.x + c * w.z);', 'vec2 q0 = w.xz - at; vec2 l = vec2(c * q0.x + s * q0.y, -s * q0.x + c * q0.y);');
  function glide() { gliding = true; anim = null; if (reduced) { view.th = goal.th; view.r = goal.r; gliding = false; spin = 0; } request(); }
  function request() { if (!frame && alive) frame = requestAnimationFrame(render); }
  function near2(a, b) { /* turn the short way round */ while (b - a > Math.PI) b -= 2 * Math.PI; while (b - a < -Math.PI) b += 2 * Math.PI; return b; }
  function go(b, dur) { b = Object.assign({}, b, { th: near2(view.th, b.th) }); gliding = false; spin = 0; if (reduced || !dur) { Object.assign(view, b); anim = null; follow(); request(); return; } anim = { a: { th: view.th, r: view.r, up: view.up }, b: b, t0: performance.now(), dur: dur }; request(); }

  function clear() {
    /* shapes and materials are shared and kept; only each tyre's own ring and glow go */
    extras.forEach(function (m) { if (m.material) m.material.dispose(); }); truck.traverse(function (o) { if (o.isInstancedMesh) o.dispose(); }); truck.clear(); tyres = {}; pickables = []; extras = []; shade = null;
  }
  const mt = new Matrix4(), ms = new Matrix4(), PAINT = { base: M.paint.color.clone() };
  /* build a vehicle: its type, and every tyre with axle (1-based), side (+1 nearside), slot, size and level. The nearside is -z: on the left, looking forward. */
  let wanted = 0;
  function load(spec, arrive) {
    const V = VEH[spec.type] || VEH.van, me = ++wanted, kinds = {}; spec.tyres.forEach(function (t) { kinds[kindOf(spec.type, t.axle)] = 1; });
    return Promise.all([model(VEH[spec.type] ? spec.type : 'van')].concat(Object.keys(kinds).map(function (k) { return model('t-' + k); }))).then(function (got) {
      if (me !== wanted) return; clear(); const K = {}; Object.keys(kinds).forEach(function (k, i) { K[k] = got[i + 1]; }); shade = got[0].shade;
      M.paint.color.copy(spec.paint ? new Color(spec.paint) : PAINT.base);
      got[0].parts.forEach(function (p) {
        const sh = !!XSHELL[p.mat], m = new Mesh(p.geo, sh ? (p.mat === 'glass' ? X.pane : X.shell) : X.inner); m.renderOrder = sh ? 4 : 2; truck.add(m);
        const l = new LineSegments(edgeOf(p.geo), sh ? X.line : X.soft); l.renderOrder = sh ? 5 : 3; truck.add(l);
      });
      const colors = spec.colors || {}, by = {};
      const list = spec.tyres.map(function (t) {
        const i = t.axle - 1, d = tyreDims(t.size), x = V.axles[i] !== undefined ? V.axles[i] : V.axles[V.axles.length - 1] - 1.31 * (i - V.axles.length + 1), o = Array.isArray(V.out) ? V.out[Math.min(i, V.out.length - 1)] : V.out;
        const z = o - d.w / 2 - (t.slot === 'inner' ? d.w + 0.035 : 0); return { t: t, x: x, z: -t.side * z, d: d, face: -t.side, k: kindOf(spec.type, t.axle) };
      });
      list.forEach(function (q) { const key = q.k + '|' + q.t.size; (by[key] = by[key] || []).push(q); });
      Object.keys(by).forEach(function (key) {
        const L = by[key]; K[L[0].k].parts.forEach(function (p) {
          const m = new InstancedMesh(p.geo, M[p.mat] || M.trim, L.length); m.frustumCulled = false; truck.add(m);
          L.forEach(function (q, i) { mt.makeRotationY(q.face < 0 ? 0 : Math.PI); ms.makeScale(q.d.R, q.d.R, q.d.w / 2); mt.multiply(ms); mt.setPosition(q.x, q.d.R, q.z); m.setMatrixAt(i, mt); });
        });
      });
      list.forEach(function (q) {
        const t = q.t, R = q.d.R, w = q.d.w, col = new Color(colors[t.level] || colors.none || '#ffffff'), rk = 'r', ring = new Mesh(rings[rk] || (rings[rk] = new RingGeometry(0.955, 0.988, 128)), new MeshBasicMaterial({ color: col, transparent: true, opacity: 0, side: DoubleSide, depthWrite: false, toneMapped: false }));
        ring.scale.setScalar(R); ring.position.set(q.x, R, q.z + q.face * (w / 2 + 0.012)); truck.add(ring); extras.push(ring);
        const glow = new Sprite(new SpriteMaterial({ map: glowTex, color: col, blending: AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); glow.scale.set(R * 3.1, R * 3.1, 1); glow.position.set(q.x, R, q.z + q.face * (w / 2 + 0.06)); truck.add(glow); extras.push(glow);
        /* what a finger or the mouse lands on: a plain drum, never drawn */
        const hit = new Mesh(hits.h || (hits.h = new CylinderGeometry(1, 1, 1, 20)), M.rubber); hit.rotation.x = Math.PI / 2; hit.scale.set(R * 1.04, w * 1.15, R * 1.04); hit.position.set(q.x, R, q.z); hit.visible = false; hit.userData.id = t.id; truck.add(hit); pickables.push(hit);
        const hot = new Group(); K[q.k].parts.forEach(function (p) { if (p.mat !== 'rubber') return; const h = new Mesh(p.geo, new MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.30, roughness: 0.6, metalness: 0 })); h.scale.set(R * 1.003, R * 1.003, w / 2 * 1.006); h.rotation.y = q.face < 0 ? 0 : Math.PI; h.position.set(q.x, R, q.z); hot.add(h); extras.push(h); }); hot.visible = false; truck.add(hot);
        tyres[t.id] = { hot: hot, x: q.x, z: q.z, ring: ring, glow: glow, level: t.level, face: q.face, width: w, slot: t.slot, R: R };
      });
      cx = V.cx; fit = 1.86 * Math.max(V.len, 5.0) + 1.2; const a = V.len > 10 ? 0.46 : 0.62;
      VIEWS = { nearside: { th: Math.PI + a, r: fit, up: 0 }, offside: { th: -a, r: fit, up: 0 }, front: { th: -1.25, r: fit * 0.9, up: 0 }, rear: { th: Math.PI - 0.62, r: fit, up: 0 }, above: { th: -0.5, r: fit * 1.0, up: 0.95 } };
      selected = spec.selected || null; const to = VIEWS[spec.view || 'nearside'];
      if (arrive && !reduced) { Object.assign(view, { th: to.th + (spec.view === 'offside' ? -0.55 : 0.55), r: fit * 1.12, up: 0 }); go(to, 1500); } else go(to, arrive === false ? 0 : 600);
      request();
    });
  }

  /* ---------- input: drag to turn, pinch or wheel to zoom, tap a tyre to select it ---------- */
  const el = renderer.domElement, ray = new Raycaster(), ptr = new Vector2();
  let drag = null, moved = 0;
  function pick(e) {
    const r = el.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera); const hit = ray.intersectObjects(pickables, false)[0]; return hit ? hit.object.userData.id : null;
  }
  const clampR = function (r) { return Math.max(fit * 0.62, Math.min(fit * 1.3, r)); };
  const pointers = new Map(); let pinch0 = 0, r0 = 0;
  el.addEventListener('pointerdown', function (e) { if (opts.still) return; pointers.set(e.pointerId, e); el.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, t: performance.now() }; moved = 0; anim = null; follow(); if (pointers.size === 2) { const p = [...pointers.values()]; pinch0 = Math.hypot(p[0].clientX - p[1].clientX, p[0].clientY - p[1].clientY); r0 = view.r; } });
  el.addEventListener('pointermove', function (e) {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, e);
    if (pointers.size === 2) { const p = [...pointers.values()], d = Math.hypot(p[0].clientX - p[1].clientX, p[0].clientY - p[1].clientY); if (pinch0) { goal.r = clampR(r0 * pinch0 / d); glide(); } return; }
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved += Math.abs(dx) + Math.abs(dy); const tn = performance.now(), dm = Math.max(4, tn - drag.t); drag = { x: e.clientX, y: e.clientY, t: tn };
      goal.th += dx * 0.0075; spin = spin * 0.6 + (dx * 0.0075 / dm) * 0.4; glide(); return;
    }
    if (hoverQ) { hoverE = e; return; } hoverE = e; hoverQ = requestAnimationFrame(hoverNow);
  });
  /* one look-up a frame, however fast the mouse reports */
  let hoverQ = 0, hoverE = null;
  function hoverNow() {
    hoverQ = 0; if (!alive || drag || !ready) return;
    const id = pick(hoverE); if (id !== hovered) { hovered = id; el.style.cursor = id ? 'pointer' : opts.still ? '' : 'grab'; if (opts.onHover) opts.onHover(id); request(); }
  }
  function up(e) { pointers.delete(e.pointerId); if (pointers.size < 2) pinch0 = 0; if (drag && moved < 6) { const id = pick(e); if (id && opts.onSelect) opts.onSelect(id); } if (drag) { if (moved < 6 || performance.now() - drag.t > 60 || pointers.size) spin = 0; drag = null; if (gliding || spin) glide(); } }
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', function () { if (hovered) { hovered = null; if (opts.onHover) opts.onHover(null); request(); } });
  /* the wheel scrolls the page; a trackpad pinch (or Ctrl and the wheel) zooms */
  el.addEventListener('wheel', function (e) { if (!e.ctrlKey || opts.still) return; e.preventDefault(); if (!gliding) follow(); goal.r = clampR(goal.r * (1 + e.deltaY * 0.006)); glide(); }, { passive: false });
  el.style.touchAction = 'pan-y'; el.style.cursor = 'grab';
  /* touch-action pan-y: vertical swipes on a phone scroll the page, sideways ones turn the vehicle */

  let ro = null;
  /* compile the materials off the main thread where the browser can, so the first frame does not freeze the page */
  function compile() { place(); return renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera)); }
  /* phones drop a graphics context in the background: the screen that is open gets a new engine */
  el.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; const o = opts.onLost; if (alive && o) setTimeout(o, 0); });
  function park() {
    alive = false; ready = false; wanted++; if (ro) { ro.disconnect(); ro = null; } if (frame) cancelAnimationFrame(frame); frame = 0; clearTimeout(restT); if (hoverQ) cancelAnimationFrame(hoverQ); hoverQ = 0;
    clear(); anim = null; follow(); lastT = 0; pointers.clear(); drag = null; hovered = null; selected = null; opts = {}; W = H = 0; cur = 0; if (el.parentNode) el.parentNode.removeChild(el);
    if (lost || pool.length) { renderer.dispose(); pmrem.dispose(); if (mirror) mirror.dispose(); if (!lost) renderer.forceContextLoss(); } else pool.push(engine);
  }
  globalThis.__E = { renderer, scene, camera, truck, M, X, ground, view, sun, fill, load, light, edgeOf, get tyres() { return tyres; }, get shade() { return shade; }, set size(q) { W = q[0]; H = q[1]; }, res, views: function () { return VIEWS; }, get cx() { return cx; } };
  const engine = {
    load: load, compile: compile, park: park, light: light,
    attach: function (h, o) {
      opts = o || {}; light(opts.day); host = h; alive = true; ready = false; el.style.cursor = opts.still ? '' : 'grab'; host.appendChild(el);
      ro = new ResizeObserver(size); ro.observe(host); size();
      const mine = {}; engine.owner = mine;
      const live = function () { return alive && engine.owner === mine; };
      return {
        load: function (spec, arrive) {
          return load(spec, arrive).then(function () {
            if (!live() || ready) return;
            const show = function () { if (!live() || ready) return; ready = true; if (anim) anim.t0 = performance.now(); request(); if (opts.onReady) requestAnimationFrame(function () { if (live() && opts.onReady) opts.onReady(); }); };
            return compile().then(show, show);
          }, function (e) { if (live() && opts.onFail) opts.onFail(e); });
        },
        select: function (id) { if (live()) { selected = id; request(); } },
        hover: function (id) { if (live() && hovered !== id) { hovered = id; request(); } },
        view: function (name) { if (live() && VIEWS[name]) go(VIEWS[name], 900); },
        resize: function () { W = 0; size(); },
        refresh: request, day: function (on) { if (live() && !!on !== isDay) { light(on); request(); } },
        destroy: function () { if (live()) { engine.owner = null; park(); } }
      };
    }
  };
  return engine;
}
