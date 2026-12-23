"""Tractor and telehandler. Unbranded."""
from kit import *
def loft(rings, m, cap=True, smooth=45, **k):
    n = len(rings[0]); V = [p for r in rings for p in r]; F = []
    for j in range(len(rings) - 1): F += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    if cap: F += [tuple(range(n))[::-1], tuple(range(len(V) - n, len(V)))]
    return add(V, F, m, 'loft', smooth=smooth, **k)
def rr(x, y0, y1, z0, z1, r, n=6, drop=0):
    """a rounded rectangle across the vehicle at x"""
    o = []
    for cy, cz, a in ((y1 - r, z1 - r, 0), (y0 + r, z1 - r, 1), (y0 + r, z0 + r * .4, 2), (y1 - r, z0 + r * .4, 3)):
        q = r if a < 2 else r * .4
        cy2 = cy if a < 2 else (y0 + q if a == 2 else y1 - q)
        for i in range(n + 1): t = (a + i / n) * math.pi / 2; o.append(Vector((x, cy2 + q * math.cos(t), (cz if a < 2 else z0 + q) + q * math.sin(t))))
    return o
def flat(pts, m, off=(0, 0, 0), t=.008, r=.003, mirror=False):
    P = [Vector(p) + Vector(off) for p in pts]; n = (P[1] - P[0]).cross(P[2] - P[0]).normalized() * t; k = len(P); return add(P + [p + n for p in P], [tuple(range(k))[::-1], tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)], m, 'flat', bevel=r, seg=1, mirror=mirror)
def fender(x, R, y0, y1, a0, a1, gap, m, t=.02, lip=.05, n=30):
    V = []; F = []; r = R + gap; s = 1 if y1 > y0 else -1
    for i in range(n + 1):
        q = math.radians(a0 + (a1 - a0) * i / n); c, d = math.cos(q), math.sin(q)
        for y, k in ((y0, 0), (y1 - s * .03, 0), (y1, -.012), (y1 + s * .012, -lip)): V.append((x + (r + k) * c, y, R + (r + k) * d))
    for i in range(n): F += [(i * 4 + k, i * 4 + k + 1, i * 4 + k + 5, i * 4 + k + 4) for k in range(3)]
    o = add(V, F, m, 'fender', smooth=60, mirror=True); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = t; q.offset = 0; return o
def cabin(x0, x1, y0, y1, z0, z1, lean=.0, wb=.05, roof='paint', mirror=False, belt=None):
    """a glass cab on slim black posts; x1 is the front. Glass sits just inside the posts."""
    t = .07; belt = belt or z0 + .05; A = lambda x, y, z: Vector((x - lean * (z - z0) if x > (x0 + x1) / 2 else x + .06 * (z - z0), y - math.copysign(wb * (z - z0), y - (y0 + y1) / 2), z)); c = [(x1, y1), (x1, y0), (x0, y0), (x0, y1)]
    for x, y in c: tube([A(x, y, z0), A(x, y, (z0 + z1) / 2), A(x, y, z1)], .042, 'gloss', 10)
    for (xa, ya), (xb, yb) in zip(c, c[1:] + c[:1]):
        tube([A(xa, ya, z0), A(xb, yb, z0)], .045, 'gloss', 10); f = lambda p: p + (Vector(((x0 + x1) / 2, (y0 + y1) / 2, p.z)) - p).normalized() * .012; flat([f(A(xa, ya, belt)), f(A(xb, yb, belt)), f(A(xb, yb, z1)), f(A(xa, ya, z1))], 'glass', t=.006, r=0)
    a, b, d, e = A(x0, y0, z1), A(x1, y1, z1), .14, .10; rings = [rr2(a.x - d * .7, b.x + d * 1.25, a.y - e * .8, b.y + e * .8, z, q) for z, q in ((z1 - .02, .10), (z1 + .05, .15), (z1 + .13, .16))]; rings.append(rr2(a.x - d * .45, b.x + d * .95, a.y - e * .45, b.y + e * .45, z1 + .175, .16)); rings.append(rr2(a.x + .10, b.x - .05, a.y + .16, b.y - .16, z1 + .19, .14)); loft(rings, roof, smooth=50)
    return A
def rr2(x0, x1, y0, y1, z, r, n=6):
    o = []
    for cx, cy, a in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 1), (x0 + r, y0 + r, 2), (x1 - r, y0 + r, 3)):
        for i in range(n + 1): t = (a + i / n) * math.pi / 2; o.append(Vector((cx + r * math.cos(t), cy + r * math.sin(t), z)))
    return o
def seat(x, y, z): box(x - .24, x + .24, y - .24, y + .24, z, z + .12, 'trim', .05, 4); box(x - .30, x - .17, y - .24, y + .24, z + .06, z + .72, 'trim', .05, 4, rot=(0, -.12, 0)); tube([(x + .62, y, z - .2), (x + .46, y, z + .26)], .03, 'trim'); cyl((x + .47, y, z + .25), (x + .45, y, z + .275), .20, 'trim', 28, cap=.01)
def tractor(ax, R):
    f, b = ax; Rf, Rb = R
    # bonnet: a long nose falling to the grille
    st = [(.22, .42, 1.12, 1.86, .12), (.6, .42, 1.12, 1.86, .13), (1.1, .41, 1.10, 1.83, .14), (1.6, .40, 1.06, 1.76, .15), (1.98, .38, 1.02, 1.66, .16), (2.18, .355, 1.00, 1.56, .17), (2.28, .31, 1.02, 1.46, .16), (2.315, .25, 1.08, 1.38, .13)]; loft([rr(x, -w, w, z0, z1, r) for x, w, z0, z1, r in st], 'paint')
    for i in range(5): z = 1.12 + i * .06; box(2.26, 2.335, -.22, .22, z, z + .028, 'gloss', .010, 3)
    for s in (1, -1): box(2.13, 2.27, s * .225, s * .345, 1.32, 1.43, 'inside', .03, 3); cyl((2.262, s * .278, 1.375), (2.285, s * .272, 1.372), .040, 'lens', 24); box(2.20, 2.285, s * .22, s * .32, 1.445, 1.462, 'drl', .006, 2)
    for i in range(7): box(.55 + i * .17, .67 + i * .17, .400, .428 - i * .002, 1.22, 1.60 - i * .012, 'gloss', .012, 2, True)
    box(.30, 2.05, -.33, .33, .62, 1.10, 'frame', .04); box(-1.9, .40, -.30, .30, .58, 1.12, 'frame', .06); box(2.0, 2.50, -.30, .30, .62, .98, 'frame', .03); [box(2.44, 2.78, y - .065, y + .065, .60, 1.02, 'trim', .03, 3) for y in np.arange(-.42, .43, .14)]
    cyl((f, -.95, Rf), (f, .95, Rf), .10, 'frame', 20); cyl((f, -.12, Rf - .02), (f, .12, Rf - .02), .19, 'frame', 26, cap=.05); cyl((b, -.98, Rb), (b, .98, Rb), .13, 'frame', 24); cyl((b, -.45, Rb), (b, .45, Rb), .30, 'frame', 32, cap=.08)
    # cab over the back axle, fenders, steps, exhaust, mirrors
    A = cabin(-1.62, .30, -.76, .76, 1.50, 2.92, .13, .035); box(-1.58, .26, -.70, .70, 1.10, 1.52, 'inside', .04); seat(-.95, 0, 1.52); box(-.10, .26, -.30, .30, 1.50, 1.98, 'trim', .06, 3)
    fender(b, Rb, .62, 1.22, 18, 158, .07, 'paint'); box(b - .62, b + .72, .60, .78, 1.10, Rb * 2 + .02, 'paint', .06, 3, True); fender(f, Rf, .70, 1.14, 25, 150, .07, 'trim', .012, .03)
    for z in (.52, .80, 1.08): box(.02, .40, .74, 1.02, z, z + .025, 'steel', .008, 2, True)
    tube([(.40, .98, .45), (.40, .98, 1.12)], .016, 'steel', 8, True); tube([(-.10, .82, 1.6), (-.06, .86, 2.2)], .013, 'steel', 8, True); cyl((.44, -.48, 1.45), (.44, -.48, 2.95), .055, 'steel', 24, cap=.01); cyl((.44, -.48, 1.50), (.44, -.48, 2.10), .078, 'gloss', 24, cap=.015); box(-.55, .20, .44, .70, .70, 1.05, 'trim', .06, 4, True)
    tube([A(.30, .72, 2.72), Vector((.38, 1.02, 2.70)), Vector((.36, 1.10, 2.66))], .014, 'trim', 8, True); box(.34, .40, 1.02, 1.22, 2.30, 2.64, 'gloss', .025, 3, True); box(.334, .339, 1.04, 1.20, 2.33, 2.61, 'chrome', .001, 1, True)
    for y in (.30, .62): box(.33, .36, y - .06, y + .06, 2.99, 3.05, 'lens', .012, 2, True)
    cyl((-.6, .55, 3.10), (-.6, .55, 3.22), .055, 'amber', 24, cap=.015); [box(b - .72, b - .69, s * .98, s * 1.14, 1.42, 1.58, 'tail', .012, 2) for s in (1, -1)]
    for s in (1, -1): tube([(-1.7, s * .36, .80), (-2.05, s * .42, .62), (-2.45, s * .44, .55)], .035, 'frame', 10); tube([(-1.8, s * .30, 1.35), (-2.10, s * .40, 1.30), (-2.18, s * .42, .66)], .022, 'steel', 10); cyl((-2.45, s * .38, .55), (-2.45, s * .50, .55), .055, 'frame', 18)
    tube([(-1.8, 0, 1.25), (-2.35, 0, 1.05)], .028, 'steel', 10); box(-1.98, -1.90, -.24, .24, .52, .66, 'frame', .02); box(-1.985, -1.978, -.2, .2, 1.40, 1.50, 'plate', .002)
def tele(ax, R):
    f, b = ax; r0 = R[0]
    prism([(2.05, .52), (-2.05, .52), (-2.15, .70), (-2.15, 1.05), (2.05, 1.05), (2.15, .85)], -.52, .52, 'frame', .03); [cyl((x, -.86, r0), (x, .86, r0), .10, 'frame', 20) for x in ax]; [cyl((x, -.14, r0), (x, .14, r0), .20, 'frame', 26, cap=.05) for x in ax]
    # rear body, engine cover on the offside, cab on the nearside
    loft([rr(-2.55, -.95, .95, .62, 1.38, .22), rr(-2.60, -1.02, 1.02, .58, 1.46, .20), rr(-2.35, -1.08, 1.08, .52, 1.56, .16), rr(-2.02, -1.08, 1.08, .52, 1.60, .14)], 'paint'); loft([rr(1.02, -1.10, -.60, .72, 1.30, .10), rr(.6, -1.12, -.58, .70, 1.46, .13), rr(-.8, -1.12, -.58, .70, 1.52, .13), rr(-1.02, -1.10, -.60, .72, 1.50, .12)], 'paint')
    for i in range(6): box(-.72 + i * .20, -.58 + i * .20, -1.128, -1.10, .92, 1.36, 'gloss', .010)
    A = cabin(-.86, 1.02, .16, 1.08, 1.18, 2.42, .10, .02); box(-.86, 1.0, .14, 1.10, .62, 1.20, 'paint', .06, 4); box(-.60, .95, 1.098, 1.112, .70, 1.12, 'gloss', .02); seat(-.30, .62, 1.22); box(.62, .92, .34, .92, 1.18, 1.56, 'trim', .05, 3); box(-.05, .45, 1.10, 1.24, .46, .49, 'steel', .008); box(-.05, .45, 1.08, 1.20, .74, .77, 'steel', .008)
    # boom in two sections, ram, headstock and forks
    a = Vector((-2.10, -.34, 2.02)); q = Vector((2.55, -.34, 1.18)); d = (q - a).normalized(); up = Vector((-d.z, 0, d.x)); up = up if up.z > 0 else -up
    def beam(s0, s1, h, w, m, bev=.03): v = [a + d * s + up * z + Vector((0, y, 0)) for s in (s0, s1) for z in (-h / 2, h / 2) for y in (-w / 2, w / 2)]; add(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, 'beam', bevel=bev, seg=4)
    L = (q - a).length; beam(-.10, L * .80, .46, .40, 'paint', .05); beam(L * .70, L * .93, .36, .31, 'gloss', .04); beam(L * .90, L, .30, .25, 'steel', .03); cyl(a + Vector((.05, -.32, -.02)), a + Vector((.05, .32, -.02)), .10, 'steel', 28); [prism([(-2.32, 1.40), (-1.75, 1.40), (-1.90, 2.12), (-2.18, 2.16)], -.34 + s * .24, -.34 + s * .30, 'paint', .02) for s in (1, -1)]
    for i in range(5): p = a + d * (.55 + i * .62) + up * .238; box(p.x - .10, p.x + .10, -.36 - .08, -.36 + .08, p.z - .008, p.z + .012, 'steel', .005, rot=(0, .178, 0))
    cyl((-.95, -.34, 1.02), (.10, -.34, 1.38), .070, 'frame', 24); cyl((.10, -.34, 1.38), (.62, -.34, 1.50), .042, 'chrome', 20)
    prism([(2.50, .62), (2.66, .62), (2.72, 1.34), (2.50, 1.36)], -.60, -.08, 'frame', .03); box(2.70, 2.76, -.98, .30, .30, 1.22, 'frame', .02); box(2.72, 2.78, -.92, .24, .42, 1.10, 'inside', .02); [box(2.74, 2.79, y - .05, y + .05, .10, 1.18, 'steel', .008) or prism([(2.74, .08), (3.95, .08), (3.95, .10), (2.80, .14), (2.74, .14)], y - .055, y + .055, 'steel', .006) for y in (-.78, .10)]
    fender(f, r0, .66, 1.12, 10, 165, .09, 'trim', .016, .05); fender(b, r0, .66, 1.12, 15, 170, .09, 'trim', .016, .05)
    for s in (1, -1): box(2.06, 2.12, s * .62, s * .86, .92, 1.04, 'inside', .02, 3); box(2.11, 2.128, s * .66, s * .82, .95, 1.01, 'lens', .012, 3); box(-2.63, -2.58, s * .74, s * .94, 1.18, 1.32, 'tail', .014, 3); box(-2.63, -2.58, s * .74, s * .94, 1.05, 1.15, 'amber', .014, 3)
    cyl((-.45, .62, 2.62), (-.45, .62, 2.74), .055, 'amber', 24, cap=.015); [box(1.02, 1.05, y - .05, y + .05, 2.50, 2.55, 'lens', .01, 2) for y in (.36, .88)]; tube([(.98, 1.06, 2.2), (1.20, 1.26, 2.18)], .013, 'trim', 8); box(1.16, 1.22, 1.20, 1.38, 1.90, 2.18, 'gloss', .025, 3); box(-2.635, -2.628, -.24, .24, .86, .96, 'plate', .002)
