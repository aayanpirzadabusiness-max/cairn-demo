"""Van, pickup and car: one smooth skin described by its cross-sections along the length. Unbranded."""
from kit import *
def fn(P, r=.08):
    P = sorted(P); xs = np.linspace(P[0][0] - .3, P[-1][0] + .3, 900); v = np.interp(xs, [p[0] for p in P], [p[1] for p in P]); k = max(1, int(r / (xs[1] - xs[0]))); w = np.hanning(2 * k + 1); w /= w.sum(); v = np.convolve(np.pad(v, k, 'edge'), w, 'valid'); return lambda x: float(np.interp(x, xs, v))
class Skin:
    """top(x): roof line; wid: half width; belt: where the glass starts leaning in; tum: lean per metre; xf, xr: ends; z0: sill; rf: how rounded the nose is in plan and height"""
    def __init__(s, top, wid, xf, xr, z0, belt, tum, rc=.16, nose=.55, tail=.10, plan=.17, topdrop=.0, crown=.035):
        s.top, s.wid, s.xf, s.xr, s.z0, s.belt, s.tum, s.rc, s.nose, s.tail, s.plan, s.crown = top, wid, xf, xr, z0, belt, tum, rc, nose, tail, plan, crown
    def W(s, x, z):
        w = s.wid; t = max(0, (x - (s.xf - s.nose)) / s.nose); w -= s.plan * (1 - math.sqrt(max(0, 1 - min(1, t) ** 2))); t = max(0, ((s.xr + s.tail) - x) / s.tail); w -= .05 * (1 - math.sqrt(max(0, 1 - min(1, t) ** 2)))
        return w - s.tum * max(0, z - s.belt) - .05 * max(0, (s.z0 + .30 - z) / .30) ** 2
    def H(s, x): return s.top(x)
    def side(s, x, z):
        """a point on the flank"""
        h = s.H(x); r = min(s.rc, (h - s.z0) * .45); w = s.W(x, z)
        if z > h - r: a = min(1, (z - (h - r)) / r); w -= r * (1 - math.sqrt(max(0, 1 - a * a)))
        return Vector((x, w, z))
    def over(s, x, y):
        """a point on the bonnet, screen or roof"""
        h = s.H(x); r = min(s.rc, (h - s.z0) * .45); w = s.W(x, h - r); e = w - r; a = abs(y)
        z = h - s.crown * (a / w) ** 2 * .6
        if a > e: t = min(1, (a - e) / r); z = min(z, h - r + r * math.sqrt(max(0, 1 - t * t)))
        return Vector((x, y, z))
    def nS(s, x, z): e = .006; a = s.side(x + e, z) - s.side(x - e, z); b = s.side(x, z + e) - s.side(x, z - e); return s.side(x, z), (b.cross(a)).normalized() * (1 if b.cross(a).y > 0 else -1)
    def nO(s, x, y): e = .006; a = s.over(x + e, y) - s.over(x - e, y); b = s.over(x, y + e) - s.over(x, y - e); n = a.cross(b).normalized(); return s.over(x, y), n if n.z > 0 else -n
    def build(s, arches, m='paint', nx=150):
        xs = sorted(set(list(np.linspace(s.xr, s.xr + s.tail, 7)) + list(np.linspace(s.xr + s.tail, s.xf - s.nose, nx)) + [s.xf - s.nose + s.nose * math.sin(i / 22 * math.pi / 2) for i in range(23)])); V = []; F = []; rows = 0
        for x in xs:
            h = s.H(x); r = min(s.rc, (h - s.z0) * .45); sec = [s.side(x, s.z0 + (h - r - s.z0) * i / 12) for i in range(13)] + [s.side(x, h - r + r * math.sin(i / 7 * math.pi / 2)) for i in range(1, 7)]; e = s.W(x, h - r) - r; sec += [s.over(x, e * (1 - i / 6)) for i in range(7)]
            sec = sec + [Vector((p.x, -p.y, p.z)) for p in sec[-2::-1]]; rows = len(sec); V += sec
        for i in range(len(xs) - 1): F += [(i * rows + k, i * rows + k + 1, (i + 1) * rows + k + 1, (i + 1) * rows + k) for k in range(rows - 1)] + [(i * rows + rows - 1, i * rows, (i + 1) * rows, (i + 1) * rows + rows - 1)]
        F += [tuple(range(rows)), tuple(range(len(V) - rows, len(V)))[::-1]]; o = add(V, F, m, 'skin', smooth=38)
        for x, R in arches:
            bpy.ops.mesh.primitive_cylinder_add(vertices=72, radius=R + .055, depth=4, location=(x, 0, R), rotation=(math.pi / 2, 0, 0)); c = bpy.context.object; c.data.materials.append(mat('inside')); b = o.modifiers.new('cut', 'BOOLEAN'); b.object = c; b.operation = 'DIFFERENCE'; b.solver = 'EXACT'; b.material_mode = 'TRANSFER'; c['cutter'] = 1
            # a lip round each arch
            for q in (1, -1):
                pts = []; N = 26
                for i in range(N + 1):
                    t = math.pi * i / N; xx = x + (R + .058) * math.cos(t); zz = R + (R + .058) * math.sin(t)
                    if zz > s.z0 + .01: p = s.side(xx, zz); pts.append(Vector((xx, q * (p.y + .002), zz)))
                tube(pts, .012, 'trim' if m != 'paint' or s.wid > .98 else m, 8)
        return o
    def pane(s, x0, x1, z0, z1, m, off=.004, rc=None, lean=0, **k):
        f = lambda x, z: s.nS(x + lean * (z - z0), z); return patch(f, x0, x1, z0, z1, m, k.get('nu', 8), k.get('nv', 8), k.get('t', .010), k.get('r', .003), rc=rc, off=off)
    def cap(s, x0, x1, y0, y1, m, off=.004, rc=None, **k):
        """a panel on the bonnet or screen, right across; y runs as a share of the width there"""
        f = lambda x, q: s.nO(x, q * (s.W(x, s.H(x) - .1) - .02)); return patch(f, x0, x1, y0, y1, m, k.get('nu', 10), k.get('nv', 22), k.get('t', .010), k.get('r', .003), mirror=False, rc=rc, off=off)
    def nose_pt(s, y, z):
        """a point on the front face"""
        lo, hi = s.xf - s.nose, s.xf
        for _ in range(40):
            m = (lo + hi) / 2; ins = abs(y) < s.W(m, z) - .0 and z < s.over(m, y).z; lo, hi = (m, hi) if ins else (lo, m)
        return Vector((lo, y, z))
    def nN(s, y, z): e = .012; a = s.nose_pt(y + e, z) - s.nose_pt(y - e, z); b = s.nose_pt(y, z + e) - s.nose_pt(y, z - e); n = a.cross(b).normalized(); return s.nose_pt(y, z), n if n.x > 0 else -n
    def face(s, y0, y1, z0, z1, m, off=.004, rc=None, mirror=False, **k): return patch(s.nN, y0, y1, z0, z1, m, k.get('nu', 14), k.get('nv', 6), k.get('t', .014), k.get('r', .004), mirror=mirror, rc=rc, off=off)
def line_v(s, x, z0, z1, w=.006, lean=0): s.pane(x - w / 2, x + w / 2, z0, z1, 'inside', .0012, lean=lean, nu=1, nv=14, t=.004, r=0)
def line_h(s, x0, x1, z, w=.006): s.pane(x0, x1, z - w / 2, z + w / 2, 'inside', .0012, nu=14, nv=1, t=.004, r=0)
def lamps(s, y0, y1, z0, z1):
    s.face(y0, y1, z0, z1, 'inside', .003, (.05, .05), True, nu=8); s.face(y0 + .02, y1 - .02, z1 - .045, z1 - .020, 'drl', .010, (.02, .010), True, nu=8, nv=1)
    for q in (.30, .68): p, n = s.nN(y0 + (y1 - y0) * q, z0 + (z1 - z0) * .40); r = min(.052, (z1 - z0) * .30); cyl(p - n * .01, p + n * .012, r, 'chrome', 24, r * 1.08, .003, True); cyl(p + n * .006, p + n * .024, r * .68, 'lens', 24, r * .55, .006, True)
def mirror_pair(s, x, z, size=(.12, .20, .26), arm=.10):
    y = s.side(x, z).y; tube([Vector((x, y - .02, z - size[2] * .3)), Vector((x + .02, y + arm, z - size[2] * .3))], .022, 'trim', 10, True); box(x - .02, x - .02 + size[0], y + arm - .03, y + arm + size[1], z - size[2] * .5, z + size[2] * .5, 'gloss', .045, 4, True); box(x - .026, x - .020, y + arm, y + arm + size[1] - .03, z - size[2] * .4, z + size[2] * .4, 'chrome', .002, 1, True)
def under(ax, R, w, xr, xf, z=.30):
    prism([(xr + .12, z), (xf - .25, z), (xf - .25, z + .16), (xr + .12, z + .16)], -w * .72, w * .72, 'inside', .02)
    for x in ax: cyl((x, -w * .80, R), (x, w * .80, R), .035, 'frame', 14)
def tail_plate(s, z, y=0): p = s.xr; box(p - .012, p - .002, y - .26, y + .26, z - .055, z + .055, 'plate', .003)
def van(ax, R):
    top = fn([(-3.0, 2.60), (.95, 2.64), (1.10, 2.61), (1.32, 2.42), (2.02, 1.44), (2.16, 1.36), (2.62, 1.22), (2.86, 1.10), (2.97, .98)], .10); s = Skin(top, 1.01, 2.98, -2.95, .34, 1.22, .062, .15, .62, .07, .20); s.build([(ax[0], R[0]), (ax[1], R[1])]); under(ax, R[0], 1.0, -2.95, 2.98)
    s.cap(1.34, 2.00, -.93, .93, 'gloss', .003, (.10, .10)); s.cap(1.40, 1.955, -.88, .88, 'glass', .007, (.09, .09))
    s.pane(.62, 1.60, 1.40, 2.08, 'gloss', .003, (.09, .10), lean=-.10); s.pane(.67, 1.52, 1.45, 2.04, 'glass', .007, (.08, .09), lean=-.10)
    line_v(s, .54, .44, 2.42); line_v(s, 1.60, .72, 1.44); line_v(s, -.72, .44, 2.42); line_h(s, -2.88, 1.62, 2.44, .010); [s.pane(a, b, z - .006, z + .006, 'inside', .002, nu=12, nv=1, t=.006, r=0) for a, b, z in ((-2.86, .50, 1.28),)]
    s.pane(-2.80, 1.40, .50, .62, 'trim', .012, (.04, .04), nu=30, nv=2, t=.02, r=.006); s.pane(.66, .84, 1.18, 1.235, 'gloss', .012, (.03, .02), nu=4, nv=2, t=.02); s.pane(.30, .48, 1.18, 1.235, 'gloss', .012, (.03, .02), nu=4, nv=2, t=.02)
    lamps(s, .52, .86, .86, 1.10); s.face(-.50, .50, .80, 1.02, 'gloss', .004, (.07, .06)); [s.face(-.46, .46, z, z + .022, 'chrome' if z > .95 else 'steel', .014, nu=14, nv=1) for z in (.84, .895, .955)]
    s.face(-.86, .86, .36, .66, 'trim', .006, (.10, .06), nu=24); s.face(-.46, .46, .42, .58, 'inside', .010, (.05, .05)); s.face(.60, .74, .46, .56, 'gloss', .010, (.03, .03), True); p, n = s.nN(0, .72); box(p.x + .002, p.x + .012, -.26, .26, .70, .80, 'platew', .003); mirror_pair(s, 1.62, 1.62, (.12, .21, .34))
    x = s.xr
    for q in (1, -1): box(x - .012, x + .03, q * .86, q * .955, .98, 1.62, 'tail', .02, 3); box(x - .013, x + .03, q * .87, q * .945, 1.30, 1.44, 'amber', .012, 2); box(x - .008, x + .01, q * .14, q * .78, 1.50, 2.16, 'glass', .06, 4)
    box(x - .008, x + .004, -.004, .004, .52, 2.46, 'inside', .001, 1); box(x - .06, x + .06, -.98, .98, .36, .54, 'trim', .035, 4); tail_plate(s, .98, -.42); box(x - .03, x, -.10, .10, 1.16, 1.22, 'gloss', .015, 3); [cyl((q, y, 2.64), (q, y, 2.68), .018, 'trim', 12) for q in (-2.2, -.9, .3) for y in (-.8, .8)]
def pickup(ax, R):
    top = fn([(-2.72, 1.24), (-.62, 1.25), (-.60, 1.26), (-.54, 1.62), (-.40, 1.86), (.55, 1.90), (.72, 1.85), (1.36, 1.27), (1.52, 1.20), (2.35, 1.12), (2.62, .98), (2.70, .90)], .045); s = Skin(top, .945, 2.72, -2.70, .44, 1.18, .30, .11, .5, .05, .17); s.build([(ax[0], R[0]), (ax[1], R[1])]); under(ax, R[0], .93, -2.70, 2.72, .36)
    s.cap(.74, 1.34, -.95, .95, 'gloss', .003, (.09, .10)); s.cap(.80, 1.30, -.90, .90, 'glass', .007, (.08, .09)); s.pane(.22, .98, 1.26, 1.72, 'gloss', .003, (.07, .10), lean=-.45); s.pane(.26, .92, 1.29, 1.69, 'glass', .007, (.06, .09), lean=-.45); s.pane(-.44, .16, 1.26, 1.72, 'gloss', .003, (.07, .10)); s.pane(-.40, .12, 1.29, 1.69, 'glass', .007, (.06, .09))
    line_v(s, .19, .50, 1.22); line_v(s, 1.16, .60, 1.14); line_v(s, -.54, .60, 1.20); line_v(s, -.62, .56, 1.16); s.pane(.28, .44, 1.06, 1.11, 'gloss', .012, (.03, .02), nu=4, nv=2, t=.02); s.pane(-.44, -.28, 1.06, 1.11, 'gloss', .012, (.03, .02), nu=4, nv=2, t=.02)
    box(-2.58, -.70, -.76, .76, 1.18, 1.262, 'trim', .02); box(-2.50, -.76, -.68, .68, 1.255, 1.268, 'inside', .01); prism([(-.70, 1.26), (-.58, 1.26), (-.50, 1.92), (-.58, 1.92)], .66, .72, 'gloss', .02, True); tube([(-.54, -.68, 1.90), (-.54, .68, 1.90)], .03, 'gloss', 12)
    lamps(s, .54, .86, .86, 1.03); s.face(-.50, .50, .68, 1.00, 'gloss', .004, (.08, .07)); [s.face(-.46, .46, z, z + .026, 'steel', .014, nu=14, nv=1) for z in (.74, .82, .90)]; s.face(-.82, .82, .44, .66, 'trim', .008, (.10, .06), nu=24); s.face(.58, .72, .50, .60, 'lens', .014, (.03, .03), True); p, n = s.nN(0, .56); box(p.x + .010, p.x + .020, -.26, .26, .50, .60, 'platew', .003); mirror_pair(s, .98, 1.30, (.11, .19, .20)); s.pane(-1.0, 1.05, .40, .47, 'steel', .05, (.03, .03), nu=16, nv=2, t=.05, r=.012)
    x = s.xr
    for q in (1, -1): box(x - .012, x + .03, q * .80, q * .90, .78, 1.12, 'tail', .02, 3)
    box(x - .008, x + .004, -.76, .76, .70, .708, 'inside', .001, 1); box(x - .08, x + .04, -.90, .90, .48, .64, 'steel', .03, 4); tail_plate(s, .82); box(x - .02, x, -.12, .12, 1.0, 1.06, 'gloss', .015, 3)
def car(ax, R):
    top = fn([(-2.10, .98), (-1.98, 1.06), (-1.50, 1.36), (-1.10, 1.45), (-.30, 1.49), (.36, 1.44), (.56, 1.36), (1.24, .98), (1.40, .93), (1.95, .82), (2.14, .70), (2.2, .62)], .10); s = Skin(top, .895, 2.20, -2.12, .24, .92, .36, .12, .62, .22, .22); s.build([(ax[0], R[0]), (ax[1], R[1])]); under(ax, R[0], .88, -2.12, 2.20, .18)
    s.cap(.56, 1.22, -.92, .92, 'gloss', .003, (.09, .12)); s.cap(.62, 1.17, -.86, .86, 'glass', .007, (.08, .11)); s.cap(-1.94, -1.42, -.80, .80, 'glass', .006, (.09, .12)); s.pane(.02, .86, .97, 1.32, 'gloss', .003, (.07, .10), lean=-.75); s.pane(.06, .78, 1.0, 1.29, 'glass', .007, (.06, .09), lean=-.75); s.pane(-1.02, -.06, .97, 1.32, 'gloss', .003, (.09, .10), lean=.25); s.pane(-.98, -.11, 1.0, 1.29, 'glass', .007, (.08, .09), lean=.25)
    line_v(s, -.02, .34, .95); line_v(s, 1.02, .36, .90); line_v(s, -.94, .50, .95); s.pane(.06, .22, .82, .86, 'gloss', .010, (.03, .015), nu=4, nv=2, t=.02); s.pane(-.86, -.70, .82, .86, 'gloss', .010, (.03, .015), nu=4, nv=2, t=.02); s.pane(-.90, 1.0, .26, .32, 'trim', .008, (.02, .02), nu=16, nv=2, t=.02)
    lamps(s, .50, .78, .62, .76); s.face(-.46, .46, .54, .68, 'gloss', .004, (.06, .05)); s.face(-.72, .72, .26, .42, 'gloss', .005, (.08, .06), nu=22); p, n = s.nN(0, .48); box(p.x + .004, p.x + .014, -.26, .26, .44, .54, 'platew', .003); mirror_pair(s, .74, 1.0, (.10, .17, .13), .06)
    x = s.xr
    for q in (1, -1): s2 = q; box(x - .01, x + .10, q * .48, q * .80, .80, .92, 'tail', .03, 3)
    box(x - .02, x + .06, -.74, .74, .26, .42, 'trim', .03, 4); tail_plate(s, .64); box(x - .006, x + .02, -.70, .70, .54, .546, 'inside', .001, 1)
