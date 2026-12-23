"""Building blocks for the vehicle models. Blender axes: +x forward, +y nearside (left), +z up, metres, ground at z = 0."""
import bpy, bmesh, math, numpy as np
from mathutils import Vector, Matrix
MATS = {  # name: colour, metalness, roughness, clearcoat, emission
  'rubber': ((.022, .023, .025), 0, .78, 0, 0),
  'paint': ((.60, .63, .66), .25, .34, 1, 0), 'trim': ((.030, .034, .038), .1, .52, 0, 0), 'gloss': ((.012, .014, .017), .2, .16, 1, 0), 'glass': ((.010, .015, .020), .0, .04, 1, 0),
  'steel': ((.16, .17, .18), .75, .46, 0, 0), 'frame': ((.040, .044, .048), .45, .50, 0, 0), 'alu': ((.62, .64, .66), 1, .30, 0, 0), 'chrome': ((.80, .82, .84), 1, .10, 0, 0),
  'lens': ((.85, .90, .95), .1, .06, 1, 0), 'drl': ((1, .97, .92), 0, .4, 0, 5), 'tail': ((.75, .02, .03), 0, .25, 1, .9), 'amber': ((1, .42, .04), 0, .3, 1, .8), 'plate': ((.85, .66, .03), 0, .45, 0, 0), 'platew': ((.80, .82, .82), 0, .45, 0, 0),
  'body': ((.52, .55, .57), .1, .42, .4, 0), 'curtain': ((.40, .43, .46), 0, .62, 0, 0), 'hose': ((.55, .03, .03), 0, .4, 0, 0), 'hosey': ((.75, .50, .03), 0, .4, 0, 0), 'inside': ((.020, .021, .023), 0, .8, 0, 0), 'green': ((.05, .16, .10), .2, .36, 1, 0), 'yellow': ((.72, .42, .02), .1, .40, 1, 0),
}
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); M.clear()
M = {}
def mat(n):
    if n in M: return M[n]
    c, me, ro, cc, em = MATS[n]; m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = ro; b.inputs['Coat Weight'].default_value = cc; b.inputs['Coat Roughness'].default_value = .05
    if em: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = em
    M[n] = m; return m
def add(verts, faces, m, name='p', smooth=35, bevel=0, seg=2, solid=0, mirror=False):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat(m))
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if mirror: x = o.modifiers.new('m', 'MIRROR'); x.use_axis = (False, True, False); x.use_clip = False; x.merge_threshold = .0005
    if solid: x = o.modifiers.new('s', 'SOLIDIFY'); x.thickness = solid; x.offset = -1 if solid > 0 else 1; x.thickness = abs(solid)
    if bevel: x = o.modifiers.new('b', 'BEVEL'); x.width = bevel; x.segments = seg; x.limit_method = 'ANGLE'; x.angle_limit = math.radians(40); x.harden_normals = False
    o['smooth'] = smooth; return o
def box(x0, x1, y0, y1, z0, z1, m, r=.012, seg=2, mirror=False, rot=None, name='box'):
    x0, x1 = sorted((x0, x1)); y0, y1 = sorted((y0, y1)); z0, z1 = sorted((z0, z1)); v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    if rot: c = Vector(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); R = Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[2], 4, 'Z'); v = [R @ (Vector(p) - c) + c for p in v]
    return add(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, name, bevel=min(r, .45 * min(x1 - x0, y1 - y0, z1 - z0)), seg=seg, mirror=mirror)
def cyl(p, q, r, m, n=24, r2=None, cap=.006, mirror=False, name='cyl'):
    p, q = Vector(p), Vector(q); d = (q - p).normalized(); a = d.orthogonal().normalized(); b = d.cross(a); r2 = r if r2 is None else r2; v = []; f = []
    for c, rr in ((p, r), (q, r2)): v += [c + (a * math.cos(t) + b * math.sin(t)) * rr for t in (i / n * math.tau for i in range(n))]
    f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))]; return add(v, f, m, name, bevel=cap, seg=2, mirror=mirror)
def tube(pts, r, m, n=10, mirror=False, close=False, name='tube'):
    pts = [Vector(p) for p in pts]; v = []; f = []; up = None
    for i, p in enumerate(pts):
        d = ((pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)])).normalized(); a = (up - d * up.dot(d)).normalized() if up is not None else d.orthogonal().normalized(); up = a; b = d.cross(a); v += [p + (a * math.cos(t) + b * math.sin(t)) * r for t in (k / n * math.tau for k in range(n))]
    for i in range(len(pts) - 1): f += [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for k in range(n)]
    f += [tuple(range(n))[::-1], tuple(range(len(v) - n, len(v)))]; return add(v, f, m, name, smooth=60, mirror=mirror)
def curve(pts, k=8):
    """a smooth line through points"""
    P = [Vector(p) for p in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; o = []
    for i in range(1, len(P) - 2):
        for j in range(k): t = j / k; a, b, c, d = P[i - 1:i + 3]; o.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return o + [P[-2]]
def prism(poly, y0, y1, m, r=.01, mirror=False, seg=2, smooth=35, name='prism'):
    """a side outline (x, z) pushed across the vehicle"""
    n = len(poly); v = [(x, y0, z) for x, z in poly] + [(x, y1, z) for x, z in poly]; f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))]; return add(v, f, m, name, bevel=r, seg=seg, mirror=mirror, smooth=smooth)
def patch(fn, u0, u1, v0, v1, m, nu=8, nv=8, t=.03, r=.006, mirror=True, rc=0, off=0, name='panel', us=None, vs=None):
    """one body panel cut from a surface fn(u, v) -> (point, outward normal); rc rounds its corners; t is how thick the panel is"""
    us = us or [u0 + (u1 - u0) * i / nu for i in range(nu + 1)]; vs = vs or [v0 + (v1 - v0) * i / nv for i in range(nv + 1)]
    if rc:
        def ins(L, a, b, q): return sorted(set([round(x, 6) for x in L if a + q < x < b - q] + [a, a + q * .1, a + q * .3, a + q * .6, a + q, b - q, b - q * .6, b - q * .3, b - q * .1, b]))
        us = ins(us, u0, u1, rc[0]); vs = ins(vs, v0, v1, rc[1])
    vv = []; idx = {}
    for i, u in enumerate(us):
        for j, w in enumerate(vs):
            uu, ww = u, w
            if rc:
                du = max(0, (u0 + rc[0] - u) / rc[0], (u - u1 + rc[0]) / rc[0]); dv = max(0, (v0 + rc[1] - w) / rc[1], (w - v1 + rc[1]) / rc[1]); h = math.hypot(du, dv)
                if h > 1: k = 1 / h; uu = u + (1 if u < (u0 + u1) / 2 else -1) * (du - du * k) * rc[0]; ww = w + (1 if w < (v0 + v1) / 2 else -1) * (dv - dv * k) * rc[1]
            p, n = fn(uu, ww); idx[i, j] = len(vv); vv.append(Vector(p) + Vector(n) * off)
    f = [(idx[i, j], idx[i + 1, j], idx[i + 1, j + 1], idx[i, j + 1]) for i in range(len(us) - 1) for j in range(len(vs) - 1)]
    o = add(vv, f, m, name, smooth=50, mirror=False); o['ov'] = int(t <= .021)  # thin trim lying on a panel casts no shade on it
    # outward faces out
    me = o.data; c = Vector(fn((u0 + u1) / 2, (v0 + v1) / 2)[1]); s = sum((p.normal.dot(c) * p.area for p in me.polygons)); 
    if s < 0: me.flip_normals()
    # the back of a panel is never seen, so only its face and edge are made
    x = o.modifiers.new('s', 'SOLIDIFY'); x.thickness = t; x.offset = -1; x.use_even_offset = False; x.use_rim_only = True
    if r and t > .013: x = o.modifiers.new('b', 'BEVEL'); x.width = r; x.segments = 2; x.limit_method = 'ANGLE'; x.angle_limit = math.radians(50)
    if mirror: x = o.modifiers.new('m', 'MIRROR'); x.use_axis = (False, True, False); x.merge_threshold = .0004
    return o
def finish(ao_rays=48, ground=True):
    """apply everything, join by material, shade smooth by angle, and work out how much open sky each corner sees"""
    dg = bpy.context.evaluated_depsgraph_get(); by = {}; bad = []
    for o in list(bpy.context.scene.objects):
        if o.type != 'MESH' or o.get('cutter'): continue
        e = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(e, preserve_all_data_layers=False, depsgraph=dg); me.transform(o.matrix_world); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.set_sharp_from_angle(angle=math.radians(o.get('smooth', 35))); me['ov'] = o.get('ov', 0); by.setdefault(o.data.materials[0].name, []).append(me)
    out = {}
    from mathutils.bvhtree import BVHTree
    allv, allp, base = [], [], 0; parts = {}
    for k, L in by.items():
        V, N, F = [], [], []; b = 0
        for me in L:
            me.calc_loop_triangles(); nl = len(me.loops); vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); cn = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3); tr = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', tr)
            V.append(co[vi]); N.append(cn); F.append(tr.reshape(-1, 3) + b); b += nl; tv = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', tv); 
            if not me['ov']: allv.append(co); allp.append(tv.reshape(-1, 3) + base); base += len(co)
        V, N, F = np.concatenate(V), np.concatenate(N), np.concatenate(F)
        key = np.round(np.hstack([V * 2000, N * 40])).astype(np.int32); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); parts[k] = [V[first], N[first], inv[F]]
    AV = np.concatenate(allv); AF = np.concatenate(allp)
    if ground: g = len(AV); AV = np.vstack([AV, [[-40, -40, 0], [40, -40, 0], [40, 40, 0], [-40, 40, 0]]]); AF = np.vstack([AF, [[g, g + 1, g + 2], [g, g + 2, g + 3]]])
    return parts, AV.astype(np.float32), AF.astype(np.int32)
