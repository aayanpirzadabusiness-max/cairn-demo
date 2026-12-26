import { mount } from './lorry.src.js';
import { Scene, Mesh, PlaneGeometry, CylinderGeometry, MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, TextureLoader, RepeatWrapping, MirroredRepeatWrapping, SRGBColorSpace, NoColorSpace, Vector2, Vector3, Matrix4, Color, PointLight, SpotLight, DoubleSide, BackSide, CanvasTexture, WebGLRenderTarget, FloatType, NearestFilter, LinearFilter, OrthographicCamera, Group, PerspectiveCamera, AdditiveBlending, FramebufferTexture, Quaternion } from 'three';
const Wd = +(new URLSearchParams(location.search).get('w') || 1920), Hd = Math.round(Wd * 9 / 16), host = document.getElementById('h'); host.style.cssText = `position:absolute;left:0;top:0;width:${Wd}px;height:${Hd}px`;
const col = { red: 0xFF6B5E, amber: 0xF5B03E, green: 0x3FCF8A, none: 0x8C9297 };
const api = mount(host, {}); const E = globalThis.__E, R = E.renderer; R.setPixelRatio(1); R.setSize(Wd, Hd, false); E.size = [Wd, Hd]; E.res.set(Wd, Hd);
const TY = [['T10', 1, 'OS', 'single', 'amber'], ['T9', 1, 'NS', 'single', 'amber'], ['T14', 2, 'OS', 'outer', 'green'], ['T13', 2, 'OS', 'inner', 'green'], ['T11', 2, 'NS', 'outer', 'green'], ['T12', 2, 'NS', 'inner', 'green'], ['T16', 3, 'OS', 'single', 'green'], ['T15', 3, 'NS', 'single', 'green']];
await E.load({ type: 'unit', colors: col, selected: null, view: 'offside', tyres: TY.map((t) => ({ id: t[0], axle: t[1], side: t[2] === 'NS' ? 1 : -1, slot: t[3], size: '315/80 R22.5', level: t[4] })) }, false);
const S = E.scene, truck = E.truck; truck.rotation.y = -0.62; truck.position.set(0.20346961416563347, 0, 0.14525879013432627); truck.updateMatrixWorld(true);
const TL = new TextureLoader(), tex = (u, srgb) => new Promise((k) => TL.load(u, (t) => { t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 2; k(t); }));
const [ad, an, ar, yard] = await Promise.all([tex('worn_asphalt_d.jpg', 1), tex('worn_asphalt_n.jpg'), tex('worn_asphalt_r.jpg'), tex('yard.png', 1)]);
[ad, an, ar].forEach((t) => t.repeat.set(24, 24)); yard.wrapS = MirroredRepeatWrapping; yard.generateMipmaps = true;
/* the dashboard's own camera: where the shot has to land */
const END = new PerspectiveCamera(30, 2, 0.3, 300); END.position.set(0, 2.05, 17.125652348454434); END.rotation.set(-1.2 * Math.PI / 180, 0, 0); END.updateMatrixWorld(true); END.setViewOffset(1600, 800, 178, 48, 1600, 800); END.updateProjectionMatrix();
/* the picture behind the dashboard's lorry is laid by css, not by this camera: its horizon is the camera's with no offset */
const PIC = new PerspectiveCamera(30, 2, 0.3, 300); PIC.position.copy(END.position); PIC.quaternion.copy(END.quaternion); PIC.updateMatrixWorld(true); PIC.updateProjectionMatrix();
const pv = new Matrix4().multiplyMatrices(PIC.projectionMatrix, PIC.matrixWorldInverse);
const picShader = (extra) => new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { m: { value: yard }, pv: { value: pv }, asp: { value: yard.image.width / yard.image.height }, o: { value: 1 }, k: { value: 1 }, c: { value: new Vector3() } },
  vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `uniform sampler2D m; uniform mat4 pv; uniform float asp, o, k; uniform vec3 c; varying vec3 w; void main(){ vec4 q = pv * vec4(w, 1.0); vec2 u = q.xy / max(q.w, 0.001) * 0.5 + 0.5; ${extra} vec3 x = texture2D(m, u).rgb; x = mix(pow(x, vec3(1.0 / 2.2)), x * 12.92, vec3(lessThan(x, vec3(0.0031308)))); gl_FragColor = vec4(x * k, a); }` });
const back = new Mesh(new CylinderGeometry(46, 46, 60, 96, 1, true), picShader('u.y = clamp(u.y, 0.002, 0.998); float a = o;')); back.position.set(0, 24, 6); back.renderOrder = -9; S.add(back);
const floorP = new Mesh(new PlaneGeometry(160, 160), picShader('u.y = clamp(u.y, 0.002, 0.998); float d = length(w.xz - c.xz); float a = mix(smoothstep(3.0, 9.0, d), 1.0, o);')); floorP.rotation.x = -Math.PI / 2; floorP.position.y = -0.001; floorP.renderOrder = -6; S.add(floorP);
const floor = new Mesh(new PlaneGeometry(72, 72), new MeshStandardMaterial({ map: ad, normalMap: an, roughnessMap: ar, color: 0x5a6068, roughness: 1, metalness: 0, normalScale: new Vector2(1.3, 1.3), envMapIntensity: 0.55 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.004; floor.renderOrder = -7; floor.material.transparent = true; floor.material.depthWrite = false; S.add(floor);
/* rubber as rubber: black, dry, with a grain you can see close to */
const grain = (m, tint) => { const f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f && f(s); s.uniforms.uK = tint; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO; uniform float uK; uniform mat3 normalMatrix;
   float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
   float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
   float gr(vec3 p){ return n3(p * vec3(260.0, 260.0, 90.0)) * 0.5 + n3(p * vec3(620.0, 620.0, 210.0)) * 0.32 + n3(p * vec3(60.0, 60.0, 20.0)) * 0.5; }`)
   .replace('#include <color_fragment>', '#include <color_fragment>\n float rr = length(vO.xy); float dust = 0.30 * n3(vO * vec3(5.0, 5.0, 3.0)) + 0.40 * n3(vO * vec3(90.0, 90.0, 30.0)) * n3(vO * vec3(21.0, 21.0, 8.0)) * 2.0; dust *= mix(1.0, 0.55, smoothstep(0.965, 0.99, rr)); vec3 real = mix(vec3(0.0125, 0.0128, 0.0135), vec3(0.046, 0.045, 0.043), dust) * (0.70 + 0.60 * gr(vO)); float uk = min(uK, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, real, uk);')
   .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, clamp(0.60 + 0.12 * dust, 0.35, 1.0), min(uK, 1.0));')
   .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= (1.0 - min(uK, 1.0));')
   .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (uK > 1.5) { float e = 0.0009; float g0 = gr(vO); vec3 g = vec3(gr(vO + vec3(e,0,0)) - g0, gr(vO + vec3(0,e,0)) - g0, gr(vO + vec3(0,0,e * 2.4)) - g0); normal = normalize(normal - (normalMatrix * g) * 0.42); }'); }; m.needsUpdate = true; };
const uK = { value: 1 }; grain(E.M.rubber, uK);
/* the front tyres are worn: their grooves are 3.7 mm deep here because that is what was measured, and the lorry stands on what is left */
const DEP = 3.7 / 537.75, seen = new Map(); let PROF = null;
function wear(g) {
  if (seen.has(g)) return seen.get(g); const h = g.clone(), p = h.attributes.position, N = 240, top = new Float32Array(N); for (let i = 0; i < p.count; i++) { const b = Math.min(N - 1, Math.floor((p.getZ(i) + 1.02) / 2.04 * N)); top[b] = Math.max(top[b], Math.hypot(p.getX(i), p.getY(i))); }
  const sm = new Float32Array(N); for (let i = 0; i < N; i++) { let m = 0; for (let j = Math.max(0, i - 14); j <= Math.min(N - 1, i + 14); j++) m = Math.max(m, top[j] * (1 - Math.abs(i - j) * 0.00012)); sm[i] = m; }
  let deep = 0; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, y); if (Math.abs(z) > 0.86 || r < 0.93) continue; const b = Math.min(N - 1, Math.floor((z + 1.02) / 2.04 * N)), lim = sm[b] - DEP; deep = Math.max(deep, sm[b] - r); if (r < lim) { p.setX(i, x * lim / r); p.setY(i, y * lim / r); } }
  PROF = { sm, N, deep: deep * 537.75 }; p.needsUpdate = true; seen.set(g, h); return h;
}
truck.traverse((m) => { if (m.isInstancedMesh && m.material === E.M.rubber && m.count === 2) m.geometry = wear(m.geometry); }); ['T10', 'T9'].forEach((id) => E.tyres[id].hot.children.forEach((m) => { m.geometry = wear(m.geometry); m.material.transparent = true; }));
/* the app's ground also works out a wet reflection that is switched off here: keep the shadow, drop the sums */
E.ground.material = new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: Object.assign({}, E.ground.material.uniforms), vertexShader: E.ground.material.vertexShader, fragmentShader: `uniform sampler2D shade; uniform vec4 box; uniform float turn, has; uniform vec2 at; varying vec3 w; void main(){ float c = cos(turn), s = sin(turn); vec2 q0 = w.xz - at; vec2 l = vec2(c * q0.x + s * q0.y, -s * q0.x + c * q0.y); vec2 u = (l - box.xy) / box.zw; vec2 e = smoothstep(vec2(0.0), vec2(0.06), u) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - u); float sh = (1.0 - texture2D(shade, u).r) * e.x * e.y; gl_FragColor = vec4(0.0, 0.0, 0.0, clamp(sh * 1.12, 0.0, 0.94) * has); }` });
/* one hard, low key light for the wheels, and an amber one that comes up when the worn tyre is reached */
const L2W = (x, y, z) => truck.localToWorld(new Vector3(x, y, z));
const key = new SpotLight(0xdfe9ff, 0, 14, 0.75, 0.8, 1.6); S.add(key, key.target); const amber = new PointLight(0xffa02a, 0, 4.2, 1.8); S.add(amber); const amb2 = new PointLight(0xffa02a, 0, 3.0, 1.8); S.add(amb2);
/* words that stand in the scene, in the software's own type */
await Promise.all([['Archivo', 'archivo.ttf', '100 900'], ['Plex', 'plex-400.ttf', '400'], ['Plex', 'plex-500.ttf', '500']].map(async ([n, u, w]) => { const f = new FontFace(n, `url(${u})`, { weight: w }); await f.load(); document.fonts.add(f); }));
function word(big, small, h, o = {}) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), px = 220; x.font = `300 ${px}px Archivo`; x.letterSpacing = '-6px'; const w1 = x.measureText(big).width; x.font = '400 62px Plex'; x.letterSpacing = '0px'; const w2 = small ? x.measureText(small).width : 0; c.width = Math.ceil(Math.max(w1, w2) + 40); c.height = small ? 330 : 240;
  x.fillStyle = o.c || '#fff'; x.textBaseline = 'alphabetic'; if (small) { x.font = '400 62px Plex'; x.fillStyle = 'rgba(226,232,240,.92)'; x.fillText(small, 16, 64); } x.font = `300 ${px}px Archivo`; x.letterSpacing = '-6px'; x.fillStyle = o.c || '#fff'; x.fillText(big, 8, small ? 290 : 196);
  const t = new CanvasTexture(c); t.colorSpace = NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; const m = new Mesh(new PlaneGeometry(h * c.width / c.height, h), new MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false, depthTest: o.top !== true, toneMapped: false, side: DoubleSide })); m.renderOrder = 20; truck.add(m); m.userData.w = h * c.width / c.height; return m;
}
const AX = [1.9, -1.72, -3.06], RAD = 0.53775, ZO = 1.19;
const W = { a3: word('10.7 mm', '', .20), a2: word('9.4 mm', '', .20), tr: word('3.7 mm', 'Tread today', .27), ps: word('121 psi', 'Pressure', .27), ag: word('1.5 years', 'Age', .27) };
const DAY = []; for (let i = 1; i <= 24; i++) { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 900; c.height = 420; x.fillStyle = '#fff'; x.font = '300 400px Archivo'; x.letterSpacing = '-14px'; const w = x.measureText(String(i)).width; x.fillText(String(i), 8, 330); x.font = '400 108px Archivo'; x.letterSpacing = '-2px'; x.fillText(i === 1 ? 'day' : 'days', w + 44, 330); const t = new CanvasTexture(c); t.colorSpace = NoColorSpace; t.anisotropy = 8; DAY.push(t); }
W.day = new Mesh(new PlaneGeometry(900 / 420, 1), new MeshBasicMaterial({ map: DAY[23], transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); W.day.renderOrder = 12; truck.add(W.day);
const bar = (c) => { const m = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, side: DoubleSide })); m.renderOrder = 22; truck.add(m); return m; }; const LN_ = { now: bar(0xF5B03E), lim: bar(0xffffff), neu: bar(0xb9c6d4) };
W.l3 = word('Replace at 3 mm', '', .012, { top: true }); W.l16 = word('New, 16 mm', '', .012, { top: true });
W.a3.position.set(AX[2] + .02, 1.24, ZO + .10); W.a2.position.set(AX[1] + .02, 1.24, ZO + .10);
globalThis.__S = { DAY, LN: LN_, get PROF() { return PROF; }, Color, E, W, truck, floor, floorP, back, key, amber, amb2, uK, L2W, S, END, AX, RAD, ZO, Vector3, word, R };
/* ---- the lens: every frame is many looks through different parts of the glass, a moment apart, added up as light adds up ---- */
const quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1), QS = new Scene(), fb = new FramebufferTexture(Wd, Hd); fb.minFilter = fb.magFilter = NearestFilter;
const mkRT = () => new WebGLRenderTarget(Wd, Hd, { type: FloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false }); const acc = mkRT();
const vs = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', add = new ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, uniforms: { t: { value: fb }, k: { value: 1 } }, vertexShader: vs, fragmentShader: 'uniform sampler2D t; uniform float k; varying vec2 u; void main(){ vec3 c = texture2D(t, u).rgb; c = pow(c, vec3(2.2)); c += 1.6 * pow(max(c - 0.55, 0.0), vec3(1.4)); gl_FragColor = vec4(c * k, 1.0); }' });
add.blendSrc = 201; const out = new ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: acc.texture } }, vertexShader: vs, fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){ gl_FragColor = vec4(pow(max(texture2D(t, u).rgb, 0.0), vec3(1.0 / 2.2)), 1.0); }' });
import { CustomBlending, OneFactor } from 'three'; add.blending = CustomBlending; add.blendSrc = OneFactor; add.blendDst = OneFactor;
const quad = new Mesh(new PlaneGeometry(2, 2), add); quad.frustumCulled = false; QS.add(quad); const cam = new PerspectiveCamera(30, 16 / 9, 0.02, 200);
const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
globalThis.__frame = async (state, t, dt, n) => {
  R.setRenderTarget(acc); R.setClearColor(0, 0); R.clear(); R.setRenderTarget(null);
  for (let i = 0; i < n; i++) {
    const s = state(t + dt * ((i + hal(i + 1, 5)) / n - 0.5)), an = 2 * Math.PI * hal(i + 1, 2), rr = Math.sqrt((i + .5) / n) * s.ap; cam.fov = s.fov; cam.position.copy(s.pos); cam.up.set(0, 1, 0); cam.lookAt(s.look); if (s.roll) cam.rotateZ(s.roll); cam.updateMatrixWorld(true);
    const rgt = new Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new Vector3().setFromMatrixColumn(cam.matrixWorld, 1), fw = new Vector3().setFromMatrixColumn(cam.matrixWorld, 2).negate(), fd = s.fd, ox = Math.cos(an) * rr, oy = Math.sin(an) * rr;
    cam.position.addScaledVector(rgt, ox).addScaledVector(up, oy); if (s.view) cam.setViewOffset(...s.view); else cam.clearViewOffset(); cam.near = s.near || .05; cam.aspect = s.aspect || 16 / 9; cam.updateProjectionMatrix();
    /* the lens shifts, the plane in focus does not: shear, not turn */
    const e = cam.projectionMatrix.elements; e[8] -= ox / fd * e[0]; e[9] -= oy / fd * e[5]; e[8] += (hal(i + 1, 3) - .5) * 2 / Wd; e[9] += (hal(i + 1, 7) - .5) * 2 / Hd; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(true);
    s.set && s.set(cam); const U = E.ground.material.uniforms; U.ref.value = null; U.k.value = 0; U.turn.value = .62; const sh = E.shade; if (sh) { U.has.value = 1; U.shade.value = sh.t; U.box.value.set(sh.g.x0, sh.g.z0, sh.g.x1 - sh.g.x0, sh.g.z1 - sh.g.z0); U.at.value.set(truck.position.x, truck.position.z); } E.ground.visible = true; E.ground.renderOrder = -5;
    R.setRenderTarget(null); R.setClearColor(0x06090f, 1); R.clear(); R.render(S, cam); R.copyFramebufferToTexture(fb); add.uniforms.k.value = 1 / n; quad.material = add; R.setRenderTarget(acc); const ac = R.autoClear; R.autoClear = false; R.render(QS, quadCam); R.setRenderTarget(null); R.autoClear = ac;
  }
  quad.material = out; R.setClearColor(0, 1); R.clear(); R.render(QS, quadCam);
};
globalThis.__ready = true;
