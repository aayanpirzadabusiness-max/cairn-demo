"""Path-traced pictures of the real Highlands (Blender/Cycles). python3 land.py <shot> [scale] [samples]
Needs /tmp/land/clean.f32 (elevation, 3072 square), plain.png and water.png (python3 tools/land/build.py plain).
Writes /tmp/w/<shot>.exr (colour and depth) and /tmp/w/<shot>.json (the camera, so places can be marked on the picture)."""
import bpy, sys, math, json, numpy as np, mathutils
shot, scale, spp = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else .35, int(sys.argv[3]) if len(sys.argv) > 3 else 32
R = 6378137.0; mx = lambda lo: R * math.radians(lo); my = lambda la: R * math.asinh(math.tan(math.radians(la)))
X0, X1, Y0, Y1 = mx(-6.6796875), mx(-2.4609375), my(56.55948248376224), my(58.81374171570782); S = X1 - X0
# one Blender unit is 10 km on the map; ground distances are stretched by 1/cos(lat), so heights are too
U = 10000.0; K = 1 / math.cos(math.radians(57.7)); at = lambda lo, la: ((mx(lo) - X0) / U, (my(la) - Y0) / U)
SHOTS = {
  # Overview: above Alness into the first sun, over the Cromarty Firth, the Black Isle and Inverness to the Moray coast
  'dawn':   dict(eye=(-4.42, 57.99, 6600), look=(-3.72, 57.58, 0), fov=56, sun=(1.3, 146), ex=1.7, size=(2560, 1440), strength=.3, snow=600),
  'dawn-p': dict(eye=(-4.36, 57.98, 7200), look=(-4.02, 57.63, 0), fov=62, sun=(1.3, 150), ex=1.7, size=(1170, 2100), strength=.3, snow=600),
  # Clients: the whole of the north from above Loch Ness, morning light from the right
  'north':  dict(eye=(-4.62, 57.02, 21000), look=(-4.25, 57.86, 0), fov=54, sun=(8, 118), ex=1.7, size=(2560, 1440), strength=.3, snow=620),
  # Performance: west from Nairn over the Black Isle to the snow on Wyvis and Torridon, evening
  'west':   dict(eye=(-3.42, 57.50, 3900), look=(-4.35, 57.68, 0), fov=50, sun=(2.4, 232), ex=1.8, size=(2560, 1440), strength=.3, snow=560),
}
C = SHOTS[shot]; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
z = np.fromfile('/tmp/land/clean.f32', np.float32).reshape(3072, 3072); n = 2560 if scale > .5 else 2048; import cv2
z = cv2.resize(z, (n, n), interpolation=cv2.INTER_AREA); z = np.where(z < 1.5, z * .2, z)
g = np.linspace(0, S / U, n, dtype=np.float32); xx, yy = np.meshgrid(g, g[::-1]); co = np.dstack([xx, yy, z * K * C['ex'] / U]).reshape(-1, 3).astype(np.float32)
i = np.arange(n * n, dtype=np.int32).reshape(n, n); q = np.dstack([i[1:, :-1], i[1:, 1:], i[:-1, 1:], i[:-1, :-1]]).reshape(-1, 4)
me = bpy.data.meshes.new('land'); me.vertices.add(n * n); me.vertices.foreach_set('co', co.ravel()); me.loops.add(q.size); me.loops.foreach_set('vertex_index', q.ravel()); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype=np.int32)); me.polygons.foreach_set('use_smooth', np.ones(len(q), bool))
uv = me.uv_layers.new(name='uv'); u = np.dstack([(i % n) / (n - 1), 1 - (i // n) / (n - 1)]).reshape(-1, 2).astype(np.float32); uv.data.foreach_set('uv', u[q.ravel()].ravel()); me.update(); ob = bpy.data.objects.new('land', me); sc.collection.objects.link(ob)
def tex(nt, f, cs): t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f); t.image.colorspace_settings.name = cs; t.interpolation = 'Cubic'; t.extension = 'EXTEND'; return t
m = bpy.data.materials.new('land'); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; N.clear(); out = N.new('ShaderNodeOutputMaterial')
col, wat = tex(nt, '/tmp/land/plain.png', 'sRGB'), tex(nt, '/tmp/land/water.png', 'Non-Color')
hsv = N.new('ShaderNodeHueSaturation'); hsv.inputs['Saturation'].default_value = .74; hsv.inputs['Value'].default_value = .52; L.new(col.outputs[0], hsv.inputs['Color'])
geo = N.new('ShaderNodeNewGeometry'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], sep.inputs[0]); nz = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], nz.inputs[0])
noi = N.new('ShaderNodeTexNoise'); noi.inputs['Scale'].default_value = 9; noi.inputs['Detail'].default_value = 8; tc = N.new('ShaderNodeTexCoord'); L.new(tc.outputs['Object'], noi.inputs['Vector'])
def mth(op, a, b=None): x = N.new('ShaderNodeMath'); x.operation = op; (L.new(a, x.inputs[0]) if hasattr(a, 'links') else setattr(x.inputs[0], 'default_value', a)); (b is not None) and (L.new(b, x.inputs[1]) if hasattr(b, 'links') else setattr(x.inputs[1], 'default_value', b)); return x.outputs[0]
def ramp(v, a, b): r = N.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.inputs['From Min'].default_value = a; r.inputs['From Max'].default_value = b; L.new(v, r.inputs['Value']); return r.outputs['Result']
line = C['snow'] * K * C['ex'] / U; sn = ramp(mth('ADD', sep.outputs['Z'], mth('MULTIPLY', mth('SUBTRACT', noi.outputs[0], .5), .10)), line, line * 1.55); sn = mth('MULTIPLY', sn, ramp(nz.outputs['Z'], .72, .93))
mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; L.new(sn, mix.inputs['Factor']); L.new(hsv.outputs[0], mix.inputs[6]); mix.inputs[7].default_value = (.80, .83, .88, 1)
rk = N.new('ShaderNodeTexNoise'); rk.inputs['Scale'].default_value = 26; rk.inputs['Detail'].default_value = 12; rk.inputs['Roughness'].default_value = .66; L.new(tc.outputs['Object'], rk.inputs['Vector']); rb = N.new('ShaderNodeBump'); rb.inputs['Strength'].default_value = .9; rb.inputs['Distance'].default_value = .035; L.new(mth('MULTIPLY', rk.outputs[0], ramp(sep.outputs['Z'], .01, .10)), rb.inputs['Height'])
dif = N.new('ShaderNodeBsdfDiffuse'); L.new(rb.outputs[0], dif.inputs['Normal']); L.new(mix.outputs[2], dif.inputs['Color'])
sea = N.new('ShaderNodeBsdfPrincipled'); sea.inputs['Base Color'].default_value = (.010, .022, .036, 1); sea.inputs['Roughness'].default_value = .26; sea.inputs['IOR'].default_value = 1.333; wn = N.new('ShaderNodeTexNoise'); wn.inputs['Scale'].default_value = 420; wn.inputs['Detail'].default_value = 6; L.new(tc.outputs['Object'], wn.inputs['Vector']); bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .35; bp.inputs['Distance'].default_value = .004; L.new(wn.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], sea.inputs['Normal'])
ms = N.new('ShaderNodeMixShader'); L.new(ramp(wat.outputs[0], .35, .65), ms.inputs[0]); L.new(dif.outputs[0], ms.inputs[1]); L.new(sea.outputs[0], ms.inputs[2]); L.new(ms.outputs[0], out.inputs['Surface']); me.materials.append(m)
# open sea beyond the edge of the data
bpy.ops.mesh.primitive_plane_add(size=400, location=(S / U / 2, S / U / 2, -.004)); pl = bpy.context.object; m2 = bpy.data.materials.new('sea'); m2.use_nodes = True; b2 = m2.node_tree.nodes['Principled BSDF']; b2.inputs['Base Color'].default_value = (.010, .022, .036, 1); b2.inputs['Roughness'].default_value = .3; b2.inputs['IOR'].default_value = 1.333; pl.data.materials.append(m2)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; sky = w.node_tree.nodes.new('ShaderNodeTexSky'); sky.sky_type = 'MULTIPLE_SCATTERING'; sky.sun_elevation = math.radians(C['sun'][0]); sky.sun_rotation = math.radians(C['sun'][1]); sky.sun_size = math.radians(.9); sky.altitude = 800; sky.sun_intensity = .8; w.node_tree.links.new(sky.outputs[0], w.node_tree.nodes['Background'].inputs[0]); w.node_tree.nodes['Background'].inputs[1].default_value = C['strength']
ex, ey = at(*C['eye'][:2]); lx, ly = at(*C['look'][:2]); eye = mathutils.Vector((ex, ey, C['eye'][2] * K / U)); look = mathutils.Vector((lx, ly, C['look'][2] * K / U))
cam = bpy.data.cameras.new('c'); cam.lens_unit = 'FOV'; cam.angle = math.radians(C['fov']); cam.clip_end = 1000; cam.clip_start = .001; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); co.location = eye; co.rotation_euler = (look - eye).to_track_quat('-Z', 'Y').to_euler(); sc.camera = co
rd = sc.render; rd.engine = 'CYCLES'; rd.resolution_x, rd.resolution_y = C['size']; rd.resolution_percentage = round(scale * 100); cy = sc.cycles; cy.samples = spp; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 3; cy.use_auto_tile = True; cy.tile_size = 1024; cy.diffuse_bounces = 1; cy.glossy_bounces = 2; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; rd.use_persistent_data = False; sc.view_settings.view_transform = 'Raw'
sc.view_layers[0].use_pass_z = True; rd.image_settings.media_type = 'MULTI_LAYER_IMAGE'; rd.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; rd.image_settings.color_depth = '16'; rd.filepath = f'/tmp/w/{shot}.exr'
bpy.context.view_layer.update(); W, H = C['size']; P = co.calc_matrix_camera(bpy.context.evaluated_depsgraph_get(), x=W, y=H) @ co.matrix_world.inverted()
json.dump({'m': [list(r) for r in P], 'x0': X0, 'y0': Y0, 'u': U, 'h': K * C['ex'], 'size': [W, H]}, open(f'/tmp/w/{shot}.json', 'w'))
import time; t = time.time(); bpy.ops.render.render(write_still=True); print('rendered', shot, round(time.time() - t), 's')
