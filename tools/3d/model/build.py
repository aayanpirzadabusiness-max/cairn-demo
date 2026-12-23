"""python3 build.py <type> [shot]  -> /tmp/w/veh/<type>.npz (and a Blender picture with 'shot'). Types: unit rigid tanker tipper trailer van pickup car tractor tele"""
import sys, os, ctypes; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *; import kit, lorry, light, farm, tyres
MATS['visor'] = ((.75, .82, .88), 0, .03, 1, 0)
T = {'unit': (lorry.unit, [1.9, -1.72, -3.06], '315/80 R22.5'), 'rigid': (lorry.rigid, [1.9, -2.9], '295/80 R22.5'), 'tanker': (lorry.tanker, [1.9, -2.3, -3.7], '315/80 R22.5'), 'tipper': (lorry.tipper, [1.9, .05, -2.5, -3.86], '315/80 R22.5'), 'trailer': (lorry.trailer, [-3.4, -4.71, -6.02], '385/65 R22.5'),
     'van': (light.van, [1.98, -1.72], '235/65 R16'), 'pickup': (light.pickup, [1.62, -1.58], '265/65 R17'), 'car': (light.car, [1.36, -1.28], '205/55 R16'), 'tractor': (farm.tractor, [1.3, -1.42], ('480/70 R28', '580/70 R38')), 'tele': (farm.tele, [1.45, -1.45], '460/70 R24')}
TW = {'van': (.74, .97), 'pickup': (.66, .92), 'car': (.66, .87), 'tractor': (.66, 1.18), 'tele': (.63, 1.09)}
def dims(s): import re; a = [float(x) for x in re.match(r'(\d+)/(\d+) R(\d+\.?\d*)', s).groups()]; w = a[0] / 1000; rim = a[2] * .0254 / 2; return w, rim, rim + w * a[1] / 100
def tyre(kind):
    reset(); tyres.KINDS[kind](); parts, AV, AF = finish(ground=False); so = ctypes.CDLL('/tmp/w/ao.so'); os.makedirs('/tmp/w/veh', exist_ok=True); o = {}; AV = np.ascontiguousarray(AV, np.float32); AF = np.ascontiguousarray(AF, np.int32)
    for k, (V, N, Fc) in parts.items(): V = np.ascontiguousarray(V, np.float32); N = np.ascontiguousarray(N, np.float32); out = np.empty(len(V), np.float32); so.ao(AV.ctypes.data_as(ctypes.c_void_p), AF.ctypes.data_as(ctypes.c_void_p), len(AF), V.ctypes.data_as(ctypes.c_void_p), N.ctypes.data_as(ctypes.c_void_p), len(V), 96, ctypes.c_float(.9), out.ctypes.data_as(ctypes.c_void_p)); o[k + '_v'] = V; o[k + '_n'] = N; o[k + '_f'] = Fc; o[k + '_a'] = out
    np.savez_compressed(f'/tmp/w/veh/t-{kind}.npz', **o); print(kind, sum(len(p[2]) for p in parts.values()), 'triangles')
if __name__ == '__main__':
    name = sys.argv[1]
    if name.startswith('t-'): tyre(name[2:]); sys.exit()
    reset(); fn, ax, size = T[name]; RR = [dims(q)[2] for q in size] if isinstance(size, tuple) else [dims(size)[2]] * len(ax); fn(ax, RR); ty0, ty1 = TW.get(name, (.70, 1.17)); parts, AV, AF = finish(); so = ctypes.CDLL('/tmp/w/ao.so'); F = np.ctypeslib.ndpointer; os.makedirs('/tmp/w/veh', exist_ok=True); o = {}; tv = tf = 0
    # the tyres shade the body too
    for x, R in zip(ax, RR):
        for s in (1, -1):
            n = 28; a = np.arange(n) / n * math.tau; g = len(AV); y0, y1 = s * ty0, s * ty1; AV = np.vstack([AV, np.c_[x + R * np.cos(a), np.full(n, y0), R + R * np.sin(a)], np.c_[x + R * np.cos(a), np.full(n, y1), R + R * np.sin(a)]]).astype(np.float32); i = np.arange(n); j = (i + 1) % n; AF = np.vstack([AF, np.c_[g + i, g + j, g + n + j], np.c_[g + i, g + n + j, g + n + i], np.c_[np.full(n, g), g + i, g + j], np.c_[np.full(n, g + n), g + n + i, g + n + j]]).astype(np.int32)
    AV = np.ascontiguousarray(AV, np.float32); AF = np.ascontiguousarray(AF, np.int32)
    for k, (V, N, Fc) in parts.items():
        V = np.ascontiguousarray(V, np.float32); N = np.ascontiguousarray(N, np.float32); out = np.empty(len(V), np.float32); so.ao(AV.ctypes.data_as(ctypes.c_void_p), AF.ctypes.data_as(ctypes.c_void_p), len(AF), V.ctypes.data_as(ctypes.c_void_p), N.ctypes.data_as(ctypes.c_void_p), len(V), 64, ctypes.c_float(2.2), out.ctypes.data_as(ctypes.c_void_p)); o[k + '_v'] = V; o[k + '_n'] = N; o[k + '_f'] = Fc; o[k + '_a'] = out; tv += len(V); tf += len(Fc)
    # the shadow it leaves on the ground: how much sky each point of the tarmac sees
    x0, x1 = min(p[0][:, 0].min() for p in parts.values()) - 1.6, max(p[0][:, 0].max() for p in parts.values()) + 1.6; y0, y1 = -2.9, 2.9; gw, gh = 160, 72; gx, gy = np.meshgrid(x0 + (np.arange(gw) + .5) / gw * (x1 - x0), y0 + (np.arange(gh) + .5) / gh * (y1 - y0)); GP = np.ascontiguousarray(np.c_[gx.ravel(), gy.ravel(), np.full(gw * gh, .002)], np.float32); GN = np.ascontiguousarray(np.tile([0, 0, 1], (gw * gh, 1)), np.float32); keep = ~((np.abs(AV[AF[:, 0], 0]) > 30) | (np.abs(AV[AF[:, 1], 0]) > 30)); AG = np.ascontiguousarray(AF[keep], np.int32); go = np.empty(gw * gh, np.float32); so.ao(AV.ctypes.data_as(ctypes.c_void_p), AG.ctypes.data_as(ctypes.c_void_p), len(AG), GP.ctypes.data_as(ctypes.c_void_p), GN.ctypes.data_as(ctypes.c_void_p), len(GP), 256, ctypes.c_float(5.0), go.ctypes.data_as(ctypes.c_void_p)); o['ground'] = go.reshape(gh, gw); o['gbox'] = np.array([x0, x1, y0, y1])
    np.savez_compressed(f'/tmp/w/veh/{name}.npz', **o); print(name, 'vertices', tv, 'triangles', tf, {k: len(p[2]) for k, p in parts.items()})
    if len(sys.argv) > 2:
        sc = bpy.context.scene
        KN = ['farm'] * 2 if name in ('tractor', 'tele') else ['van'] * 2 if name in TW else ['steer'] + ['drive'] * 5
        import mathutils
        for i, (x, R) in enumerate(zip(ax, RR)):
            w = (dims(size[i])[0] if isinstance(size, tuple) else dims(size)[0]) / 2; before = set(bpy.data.objects); tyres.KINDS['steer' if name == 'trailer' else KN[i]](); new = [o for o in bpy.data.objects if o not in before]; cy = (ty0 + ty1) / 2 if name in TW else 1.17 - w
            for o in new:
                o.matrix_world = mathutils.Matrix.Translation((x, cy, R)) @ mathutils.Matrix.Diagonal((R, w, R, 1)); c = o.copy(); sc.collection.objects.link(c); c.matrix_world = mathutils.Matrix.Translation((x, -cy, R)) @ mathutils.Matrix.Diagonal((R, -w, R, 1))
        w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; sky = w.node_tree.nodes.new('ShaderNodeTexSky'); sky.sky_type = 'MULTIPLE_SCATTERING'; sky.sun_elevation = .16; sky.sun_rotation = math.radians(float(sys.argv[3]) if len(sys.argv) > 3 else 60); w.node_tree.links.new(sky.outputs[0], w.node_tree.nodes['Background'].inputs[0]); w.node_tree.nodes['Background'].inputs[1].default_value = .16
        bpy.ops.mesh.primitive_plane_add(size=80); g = bpy.data.materials.new('ground'); g.use_nodes = True; b = g.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.05, .055, .06, 1); b.inputs['Roughness'].default_value = .32; bpy.context.object.data.materials.append(g)
        L = {'trailer': 13.6, 'unit': 7, 'van': 6, 'pickup': 5.4, 'car': 4.5, 'tractor': 5.4, 'tele': 6.4}.get(name, 8.4); cx = {'unit': -.2, 'trailer': 0, 'van': 0, 'pickup': 0, 'car': 0, 'tractor': 0, 'tele': .5}.get(name, -.9); az = math.radians(float(sys.argv[4]) if len(sys.argv) > 4 else 42); d = L * 2.05; c = bpy.data.cameras.new('c'); c.angle = math.radians(32); co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); co.location = (cx + d * math.cos(az), d * math.sin(az), 2.7); co.rotation_euler = (Vector((cx, 0, 1.55)) - co.location).to_track_quat('-Z', 'Y').to_euler(); sc.camera = co
        r = sc.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = 1100, 640; sc.cycles.samples = 40; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; r.filepath = f'/tmp/f/v-{name}.png'; bpy.ops.render.render(write_still=True)
