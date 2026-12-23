"""The yard at Invergordon at sunset: wet tarmac, and beyond it the real skyline across the Cromarty Firth to Ben Wyvis.
python3 yard.py <shot> [scale] [samples]. True metres; hills are drawn a little taller than life. The 3D viewer uses the same lens and height, so vehicles stand on this ground."""
import bpy, sys, math, json, numpy as np, mathutils, cv2
shot, scale, spp = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else .35, int(sys.argv[3]) if len(sys.argv) > 3 else 48
SHOTS = {
  'yard':   dict(az=262, sun=(1.6, 229), fov=30, h=2.05, down=1.2, size=(2560, 1440)),
  'yard-p': dict(az=258, sun=(1.6, 229), fov=30, h=2.05, down=1.2, size=(1170, 1500)),
  'yard-day':   dict(az=262, sun=(17, 214), fov=30, h=2.05, down=1.2, size=(2560, 1440), day=1),
  'yard-p-day': dict(az=258, sun=(17, 214), fov=30, h=2.05, down=1.2, size=(1170, 1500), day=1),
  'line':   dict(az=262, sun=(-3.2, 229), fov=38, h=3.1, down=4.0, size=(2560, 1440), night=1),
  'line-day': dict(az=262, sun=(17, 214), fov=38, h=3.1, down=4.0, size=(2560, 1440), day=1, bays=1),
}
C = SHOTS[shot]; EX = 1.75; LON, LAT, GZ = -4.171, 57.6815, 7.0
R = 6378137.0; mx = lambda lo: R * math.radians(lo); my = lambda la: R * math.asinh(math.tan(math.radians(la))); X0, X1, Y0, Y1 = mx(-6.6796875), mx(-2.4609375), my(56.55948248376224), my(58.81374171570782); S = X1 - X0; k = math.cos(math.radians(LAT)); N = 3072; px = S / N
z = np.fromfile('/tmp/land/clean.f32', np.float32).reshape(N, N); cx, cy = (mx(LON) - X0) / px, (Y1 - my(LAT)) / px; h = 520; x0, y0 = int(cx) - 700, int(cy) - 420; z = z[y0:y0 + 760, x0:x0 + 760]; H, W = z.shape; z = np.where(z < 1.5, 0, z).astype(np.float32); m5 = cv2.medianBlur(z, 5); z = np.where(z - m5 > 14, m5, z)  # stray spikes in the height data
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
# finer relief, so far ridges have an edge
f = 3; zz = cv2.resize(z, (W * f, H * f), interpolation=cv2.INTER_CUBIC); r = np.random.default_rng(5); n = sum(cv2.resize(r.normal(0, 1, (H * f // q + 2, W * f // q + 2)).astype(np.float32), (W * f, H * f), interpolation=cv2.INTER_CUBIC) * q for q in (2, 4, 9, 20)) * .55; zz = np.maximum(0, zz + n * np.clip(zz / 260, 0, 1)); H, W = zz.shape
xs = ((np.arange(W) / f + x0) - cx) * px * k; ys = -((np.arange(H) / f + y0) - cy) * px * k; xx, yy = np.meshgrid(xs, ys); d2 = np.hypot(xx, yy); zz = np.where(d2 < 260, -3, zz) ; co = np.dstack([xx, yy, zz * EX - d2 ** 2 / (2 * 6371000 * 1.16) - GZ]).reshape(-1, 3).astype(np.float32)
i = np.arange(H * W, dtype=np.int32).reshape(H, W); q = np.dstack([i[1:, :-1], i[1:, 1:], i[:-1, 1:], i[:-1, :-1]]).reshape(-1, 4); me = bpy.data.meshes.new('land'); me.vertices.add(H * W); me.vertices.foreach_set('co', co.ravel()); me.loops.add(q.size); me.loops.foreach_set('vertex_index', q.ravel()); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype=np.int32)); me.polygons.foreach_set('use_smooth', np.ones(len(q), bool)); me.update(); ob = bpy.data.objects.new('land', me); sc.collection.objects.link(ob)
def material(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; return m, t, t.nodes, t.links
m, t, ND, L = material('land'); b = ND['Principled BSDF']; geo = ND.new('ShaderNodeNewGeometry'); sp = ND.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], sp.inputs[0]); cr = ND.new('ShaderNodeValToRGB'); mr = ND.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0; mr.inputs['From Max'].default_value = 1000 * EX; L.new(sp.outputs['Z'], mr.inputs['Value']); nn = ND.new('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value = .0016; nn.inputs['Detail'].default_value = 9; tc = ND.new('ShaderNodeTexCoord'); L.new(tc.outputs['Object'], nn.inputs['Vector']); ad = ND.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .30; L.new(nn.outputs[0], ad.inputs[0]); sb = ND.new('ShaderNodeMath'); sb.operation = 'SUBTRACT'; sb.inputs[1].default_value = .15; L.new(mr.outputs[0], sb.inputs[0]); L.new(sb.outputs[0], ad.inputs[2]); L.new(ad.outputs[0], cr.inputs[0]); e = cr.color_ramp.elements; e[0].position = 0; e[0].color = (.030, .036, .020, 1); e[1].position = 1; e[1].color = (.78, .82, .88, 1)
for p, c in ((.10, (.085, .078, .050, 1)), (.38, (.060, .048, .034, 1)), (.56, (.10, .095, .09, 1)), (.66, (.55, .58, .63, 1))): x = e.new(p); x.color = c
L.new(cr.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; me.materials.append(m)
# the firth
bpy.ops.mesh.primitive_plane_add(size=160000, location=(0, 0, -GZ + .4)); m, t, ND, L = material('sea'); b = ND['Principled BSDF']; b.inputs['Base Color'].default_value = (.008, .016, .026, 1); b.inputs['Roughness'].default_value = .16; b.inputs['IOR'].default_value = 1.333; wn = ND.new('ShaderNodeTexNoise'); wn.inputs['Scale'].default_value = .12; wn.inputs['Detail'].default_value = 7; tc = ND.new('ShaderNodeTexCoord'); L.new(tc.outputs['Object'], wn.inputs['Vector']); bp = ND.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .30; bp.inputs['Distance'].default_value = 1.2; L.new(wn.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); bpy.context.object.data.materials.append(m)
# wet tarmac: fine stone, wide shallow puddles, worn white bay lines, a kerb at the edge
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0)); g = bpy.context.object; g.scale = (75, 240, 1); g.rotation_euler = (0, 0, math.radians(90 - C['az'])); az = math.radians(C['az']); fw = mathutils.Vector((math.sin(az), math.cos(az), 0)); rt = mathutils.Vector((math.cos(az), -math.sin(az), 0)); g.location = fw * 8
m, t, ND, L = material('tarmac'); b = ND['Principled BSDF']; tc = ND.new('ShaderNodeTexCoord'); ge = ND.new('ShaderNodeNewGeometry')
def noise(s, det=6, ro=.55): x = ND.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = s; x.inputs['Detail'].default_value = det; x.inputs['Roughness'].default_value = ro; L.new(ge.outputs['Position'], x.inputs['Vector']); return x.outputs[0]
def rng(v, a, b2, c=0, d=1): x = ND.new('ShaderNodeMapRange'); x.interpolation_type = 'SMOOTHSTEP'; x.inputs['From Min'].default_value = a; x.inputs['From Max'].default_value = b2; x.inputs['To Min'].default_value = c; x.inputs['To Max'].default_value = d; L.new(v, x.inputs['Value']); return x.outputs['Result']
# where things are in the yard: across (u) and away (v), for the tyre tracks
sx = ND.new('ShaderNodeSeparateXYZ'); L.new(ge.outputs['Position'], sx.inputs[0])
def op(kind, a, b2, c=None):
    x = ND.new('ShaderNodeMath'); x.operation = kind
    for q9, v in enumerate((a, b2) if c is None else (a, b2, c)):
        if isinstance(v, (int, float)): x.inputs[q9].default_value = v
        else: L.new(v, x.inputs[q9])
    return x.outputs[0]
U = op('ADD', op('MULTIPLY', sx.outputs['X'], rt.x), op('MULTIPLY', sx.outputs['Y'], rt.y)); V = op('ADD', op('MULTIPLY', sx.outputs['X'], fw.x), op('MULTIPLY', sx.outputs['Y'], fw.y))
def track(u0, bend, at):   # one pair of wheel paths, .34 m wide and 2 m apart, curving away
    path = op('ADD', u0, op('MULTIPLY', op('POWER', op('ABSOLUTE', op('SUBTRACT', V, at), 0), 2), bend)); off = op('ABSOLUTE', op('SUBTRACT', op('ABSOLUTE', op('SUBTRACT', U, path), 0), 1.0), 0); return rng(off, .10, .22, 1, 0)
tr = op('MAXIMUM', track(-9.5, .010, -6), op('MAXIMUM', track(4.6, -.008, -4), track(12.5, -.020, 6)))
pud = rng(noise(.17, 5, .55), .575, .64); stone = noise(95, 4, .75); grit = noise(260, 2, .6); damp = rng(noise(.42, 6, .55), .38, .62); wear = op('MULTIPLY', tr, rng(noise(1.1, 5, .6), .30, .62))
rough = op('SUBTRACT', op('MULTIPLY_ADD', damp, -.13, .62), op('MULTIPLY', wear, .20)); rough = op('ADD', rough, op('MULTIPLY', op('SUBTRACT', stone, .5), .22)); ro = ND.new('ShaderNodeMix'); L.new(pud, ro.inputs['Factor']); L.new(rough, ro.inputs[2]); ro.inputs[3].default_value = .035; L.new(ro.outputs[0], b.inputs['Roughness'])
co2 = ND.new('ShaderNodeMix'); co2.data_type = 'RGBA'; L.new(op('MULTIPLY_ADD', stone, .75, op('MULTIPLY', grit, .25)), co2.inputs['Factor']); co2.inputs[6].default_value = (.004, .005, .006, 1); co2.inputs[7].default_value = (.105, .105, .108, 1)
dk = ND.new('ShaderNodeMix'); dk.data_type = 'RGBA'; dk.blend_type = 'MULTIPLY'; dk.inputs['Factor'].default_value = 1; L.new(co2.outputs[2], dk.inputs[6]); sh = ND.new('ShaderNodeCombineColor'); tone = op('SUBTRACT', op('MULTIPLY_ADD', damp, -.42, 1.12), op('MULTIPLY', wear, .52)); [L.new(tone, sh.inputs[q9]) for q9 in range(3)]; L.new(sh.outputs[0], dk.inputs[7]); L.new(dk.outputs[2], b.inputs['Base Color']); b.inputs['IOR'].default_value = 1.38
bp = ND.new('ShaderNodeBump'); bp.inputs['Distance'].default_value = .010; L.new(op('SUBTRACT', 1, pud), bp.inputs['Strength']); L.new(op('MULTIPLY_ADD', stone, .7, op('MULTIPLY', grit, .3)), bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); g.data.materials.append(m)
ml, t, ND, L = material('line'); b = ND['Principled BSDF']; b.inputs['Base Color'].default_value = (.62, .63, .62, 1); b.inputs['Roughness'].default_value = .45; ge = ND.new('ShaderNodeNewGeometry'); al = rng(noise(3.2, 9, .7), .34, .50); L.new(al, b.inputs['Alpha'])
rot = math.radians(90 - C['az'])
for s in ([-15.2, -11.4, -7.6, 7.6, 11.4, 15.2, 19, -19] if not (C.get('night') or C.get('bays')) else [-15.2 + i * 3.8 for i in range(9)]):
    bpy.ops.mesh.primitive_plane_add(size=1, location=fw * 2.5 + rt * s + mathutils.Vector((0, 0, .004))); o = bpy.context.object; o.scale = (15, .10, 1); o.rotation_euler = (0, 0, rot); o.data.materials.append(ml)
mk, t, ND, L = material('kerb'); ND['Principled BSDF'].inputs['Base Color'].default_value = (.06, .06, .062, 1); ND['Principled BSDF'].inputs['Roughness'].default_value = .7
bpy.ops.mesh.primitive_cube_add(size=1, location=fw * 45.4 + mathutils.Vector((0, 0, .10))); o = bpy.context.object; o.scale = (.4, 240, .28); o.rotation_euler = (0, 0, rot); o.data.materials.append(mk)
mp, t, ND, L = material('post'); ND['Principled BSDF'].inputs['Base Color'].default_value = (.03, .032, .035, 1); ND['Principled BSDF'].inputs['Roughness'].default_value = .5
for s in range(-60, 61, 3):   # a low rail along the water
    bpy.ops.mesh.primitive_cube_add(size=1, location=fw * 45 + rt * s + mathutils.Vector((0, 0, .72))); o = bpy.context.object; o.scale = (.09, .09, 1.1); o.rotation_euler = (0, 0, rot); o.data.materials.append(mp)
for zz1 in (.78, 1.16): bpy.ops.mesh.primitive_cube_add(size=1, location=fw * 45 + mathutils.Vector((0, 0, zz1))); o = bpy.context.object; o.scale = (.06, 240, .10); o.rotation_euler = (0, 0, rot); o.data.materials.append(mp)
# the lights of the far shore, on real low ground across the water
rg = np.random.default_rng(11); az0 = math.radians(C['az']); cand = np.argwhere((zz > 2) & (zz < 60) & (d2 > 1500) & (d2 < 14000)); rg.shuffle(cand); ml2, t, ND, L = material('lights'); em = ND.new('ShaderNodeEmission'); em.inputs[0].default_value = (1, .62, .30, 1); em.inputs[1].default_value = 26 if C.get('night') else 9; L.new(em.outputs[0], ND['Material Output'].inputs['Surface']); vs, fs, nl = [], [], 0
for a, b3 in cand:
    x, y3, d = xx[a, b3], yy[a, b3], d2[a, b3]; off = (math.atan2(x, y3) - az0 + math.pi) % (2 * math.pi) - math.pi
    if abs(off) > .62 or rg.random() > .35: continue
    q0 = d * (.00036 + .0003 * rg.random()); c0 = np.array([x, y3, zz[a, b3] * EX - d * d / (2 * 6371000 * 1.16) - GZ + q0 * 3]); u = np.array([y3, -x, 0]) / d * q0; up = np.array([0, 0, q0]); vs += [c0 - u - up, c0 + u - up, c0 + u + up, c0 - u + up]; fs.append([nl * 4 + j for j in range(4)]); nl += 1
    if nl > (150 if C.get('night') else 90): break
ln = bpy.data.meshes.new('lights'); ln.from_pydata([tuple(v) for v in vs], [], fs); ln.materials.append(ml2); lo = bpy.data.objects.new('lights', ln); sc.collection.objects.link(lo)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; sky = w.node_tree.nodes.new('ShaderNodeTexSky'); sky.sky_type = 'MULTIPLE_SCATTERING'; sky.sun_elevation = math.radians(C['sun'][0]); sky.sun_rotation = math.radians(C['sun'][1]); sky.sun_size = math.radians(.8); sky.sun_intensity = .42; sky.altitude = 20; w.node_tree.links.new(sky.outputs[0], w.node_tree.nodes['Background'].inputs[0]); w.node_tree.nodes['Background'].inputs[1].default_value = .3
D = 17.0; cam = bpy.data.cameras.new('c'); cam.sensor_fit = 'VERTICAL'; cam.angle_y = math.radians(C['fov']); cam.clip_end = 200000; cam.clip_start = .05; o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o); o.location = -fw * D + mathutils.Vector((0, 0, C['h'])); v = fw - mathutils.Vector((0, 0, math.tan(math.radians(C['down'])))); o.rotation_euler = v.to_track_quat('-Z', 'Y').to_euler(); sc.camera = o
rd = sc.render; rd.engine = 'CYCLES'; rd.resolution_x, rd.resolution_y = C['size']; rd.resolution_percentage = round(scale * 100); y = sc.cycles; y.samples = spp; y.use_denoising = True; y.denoiser = 'OPENIMAGEDENOISE'; y.max_bounces = 4; y.use_adaptive_sampling = True; y.adaptive_threshold = .02; sc.view_layers[0].use_pass_z = True; rd.image_settings.media_type = 'MULTI_LAYER_IMAGE'; rd.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; rd.image_settings.color_depth = '16'; rd.filepath = f'/tmp/w/{shot}.exr'
bpy.context.view_layer.update(); P = o.calc_matrix_camera(bpy.context.evaluated_depsgraph_get(), x=C['size'][0], y=C['size'][1]) @ o.matrix_world.inverted(); json.dump({'m': [list(r) for r in P], 'size': C['size']}, open(f'/tmp/w/{shot}.json', 'w'))
import time; s = time.time(); bpy.ops.render.render(write_still=True); print('rendered', shot, round(time.time() - s), 's')
