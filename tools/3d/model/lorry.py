"""The heavy vehicles: one cab and chassis shared by the tractor unit, rigid, tanker and tipper, and the trailer. Unbranded."""
from kit import *
def lerp(P, z):
    a = np.array(P); return float(np.interp(z, a[:, 0], a[:, 1]))
def smooth(P, r=.10):
    zs = np.linspace(P[0][0] - .2, P[-1][0] + .2, 600); v = np.interp(zs, [p[0] for p in P], [p[1] for p in P]); k = int(r / (zs[1] - zs[0])); w = np.hanning(2 * k + 1); w /= w.sum(); v = np.convolve(np.pad(v, k, 'edge'), w, 'valid'); return lambda z: float(np.interp(z, zs, v))
FX = smooth([(.2, 3.27), (.62, 3.335), (.98, 3.335), (1.72, 3.32), (1.86, 3.295), (2.92, 3.075), (3.10, 3.0), (3.46, 2.74), (3.70, 2.42), (3.84, 2.02)], .11)
HW = smooth([(.2, 1.235), (2.9, 1.24), (3.2, 1.21), (3.5, 1.13), (3.70, 1.02), (3.84, .86)], .10)
RC = .30; XR = .96; CR = .085
def xc(z): return FX(z) - RC - CR * ((HW(z) - RC) / HW(z)) ** 2
def P(u, z):
    w = HW(z); a = w - RC
    if u <= 1: y = u * a; return Vector((FX(z) - CR * (y / w) ** 2, y, z))
    if u <= 2: t = (u - 1) * math.pi / 2; return Vector((xc(z) + RC * math.cos(t), a + RC * math.sin(t), z))
    return Vector((xc(z) - (u - 2) * (xc(z) - XR), w, z))
def S(u, z):
    e = .004; du = P(u + e, z) - P(max(0, u - e), z); dz = P(u, z + e) - P(u, z - e); return P(u, z), du.cross(dz).normalized() if du.length and dz.length else Vector((1, 0, 0))
def SF(u, z):
    """the front from one side to the other, u below zero is the offside"""
    p, n = S(abs(u), z); return (p, n) if u >= 0 else (Vector((p.x, -p.y, p.z)), Vector((n.x, -n.y, n.z)))
def front(a, z0, z1, m, nu=16, nv=6, t=.02, r=.004, **k): return patch(SF, -a, a, z0, z1, m, nu, nv, t, r, mirror=False, **k)
def D(s, z):
    """the cab side by distance from the corner (s metres back)"""
    x = xc(z) - s; return S(2 + s / (xc(z) - XR), z)
def SX(x, z): return S(2 + (xc(z) - x) / (xc(z) - XR), z)
def shell(z0, z1, off, m, nz=26, cap=False, us=None):
    us = us or [i / 6 for i in range(6)] + [1 + i / 9 for i in range(9)] + [2 + i / 5 for i in range(6)]; ring = []; V = []; F = []
    zs = [z0 + (z1 - z0) * i / nz for i in range(nz + 1)]
    for z in zs:
        r = [p - n * off for p, n in (S(u, z) for u in us)]; r = [Vector((p.x, -p.y, p.z)) for p in r[:0:-1]] + r; ring.append(len(r)); V += r
    n = ring[0]
    for j in range(nz): F += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    if cap:
        c = [Vector(v) for v in V[-n:]]; mid = sum(c, Vector()) / n; b = len(V) - n
        for k in (.8, .5, .2): V += [mid + (p - mid) * k + Vector((0, 0, .012 * (1 - k * k))) for p in c]
        for q in range(3): F += [(b + q * n + i, b + q * n + (i + 1) % n, b + (q + 1) * n + (i + 1) % n, b + (q + 1) * n + i) for i in range(n)]
        F.append(tuple(range(b + 3 * n, b + 4 * n)))
    else: F.append(tuple(range(len(V) - n, len(V))))
    F.append(tuple(range(n))[::-1]); return add(V, F, m, 'shell', smooth=50)
def cab(sleeper=True):
    g = .006
    nose = [i / 6 for i in range(6)] + [1 + i / 9 for i in range(9)] + [2, 2.05]
    shell(1.12, 2.96, .034, 'inside'); shell(1.0, 1.13, .034, 'inside', 3, us=nose); shell(2.955, 3.84, 0, 'paint', 22, True)
    # the back wall of the cab, with its pressed panel
    box(XR - .004, XR + .028, -1.195, 1.195, .98, 3.05, 'paint', .03, 3); box(XR - .004, XR + .028, -1.06, 1.06, 3.0, 3.58, 'paint', .06, 4)
    # in small squares, so the shade gathers in its corners and not across the whole wall; two pressed ribs and a small rear window
    def wall(x, y0, y1, z0, z1, m='paint', ny=14, nz=16):
        V = [(x, y0 + (y1 - y0) * j / ny, z0 + (z1 - z0) * i / nz) for i in range(nz + 1) for j in range(ny + 1)]; F = [(i * (ny + 1) + j, (i + 1) * (ny + 1) + j, (i + 1) * (ny + 1) + j + 1, i * (ny + 1) + j + 1) for i in range(nz) for j in range(ny)]; o = add(V, F, m, 'wall')
        import bmesh as _b; bm = _b.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
        if bm.faces[0].normal.x > 0: _b.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(o.data); bm.free()
    wall(XR - .010, -1.17, 1.17, 1.0, 3.04); wall(XR - .010, -1.05, 1.05, 3.04, 3.55, nz=5)
    for z0, z1 in ((1.16, 1.40), (1.50, 1.74)): box(XR - .030, XR - .006, -.95, .95, z0, z1, 'paint', .011, 3)
    box(XR - .022, XR - .006, -.52, .52, 2.10, 2.62, 'gloss', .008, 3); box(XR - .026, XR - .020, -.47, .47, 2.15, 2.57, 'glass', .003, 2)
    # front: bonnet panel, grille, corners, windscreen band
    front(1 - g, 1.005, 1.775, 'paint', 16, 6, .03, .006); patch(S, 1 + g, 2.0, 1.005, 1.775, 'paint', 10, 6); front(2.0, 1.788, 2.945, 'paint', 44, 12, .03, .006)
    front(.90, 1.07, 1.70, 'gloss', 20, 6, rc=(.10, .09), off=.004)
    for i in range(6):
        z = 1.135 + i * .10; front(.84 - .012 * abs(i - 2.5), z, z + .030, 'chrome' if i == 5 else 'gloss', 16, 2, .02, .006, off=.024)
    front(1.62, 1.83, 2.90, 'gloss', 36, 10, .012, .003, rc=(.13, .12), off=.003); front(1.55, 1.90, 2.85, 'glass', 36, 10, .008, .002, rc=(.12, .11), off=.007)
    front(1.44, 2.915, 3.06, 'gloss', 28, 3, .014, .005, rc=(.10, .04), off=.115); [patch(S, u, u + .03, 2.93, 2.99, 'trim', 1, 1, .12, .002, off=.115) for u in (.2, .72, 1.2)]
    for y, a in ((.05, .62), (-.62, .62)):   # wipers
        p, n = S(abs(y + .02), 1.87); p = Vector((p.x, y, p.z)) + n * .03; q, n2 = S(min(1.3, abs(y) + a), 1.93); q = Vector((q.x, (y + a), q.z)) + n2 * .022; tube([p, (p + q) / 2 + Vector((.012, 0, .02)), q], .009, 'trim', 6)
    # headlights: three lamps in a dark housing, a bright daytime strip along the top, an amber end
    patch(S, .80, 1.74, 1.02, 1.30, 'inside', 14, 5, .03, .004, rc=(.08, .05), off=.004); patch(S, .82, 1.72, 1.245, 1.282, 'drl', 14, 2, .02, .004, rc=(.03, .015), off=.014); patch(S, 1.50, 1.70, 1.05, 1.225, 'amber', 5, 4, .02, .004, rc=(.04, .03), off=.010)
    for u in (.90, 1.10, 1.32):
        p, n = S(u, 1.135); cyl(p - n * .01, p + n * .016, .072, 'chrome', 28, .076, .004, True); cyl(p + n * .008, p + n * .0175, .060, 'gloss', 28, .060, .002, True); cyl(p + n * .012, p + n * .030, .044, 'lens', 24, .034, .008, True)
    # bumper
    shell(.36, .985, .03, 'inside', 8, us=nose); front(.985, .70, .985, 'paint', 16, 4, .03, .006); patch(S, .985 + g, 2.0, .36, .985, 'paint', 12, 7); front(.985, .36, .69, 'trim', 16, 4, .03, .006)
    front(.72, .42, .62, 'gloss', 14, 3, rc=(.06, .05), off=.004); [front(.68, z, z + .014, 'steel', 12, 1, .01, .003, off=.012) for z in (.47, .52, .57)]; patch(S, 1.05, 1.42, .46, .60, 'gloss', 6, 3, .02, .004, rc=(.05, .04), off=.004); p, n = S(1.2, .53); cyl(p + n * .004, p + n * .016, .045, 'lens', 20, mirror=True)
    q, n = S(0, .80); box(q.x + .004, q.x + .014, -.26, .26, .755, .865, 'platew', .003); front(.30, .94, .955, 'chrome', 8, 1, .01, .003, off=.006)
    # doors with flush glass, handle, lines
    def door(a, b, z0, z1, m, **k): return patch(lambda s, z: S(2 + (.035 + s * ((xc(z) - .035) - 1.62)) / (xc(z) - XR), z), a, b, z0, z1, m, **k)
    door(.004, .996, 1.115, 2.945, 'paint', nu=8, nv=14, rc=(.05, .04)); door(.05, .95, 1.98, 2.90, 'gloss', nu=8, nv=6, t=.010, r=.003, rc=(.07, .07), off=.003); door(.085, .915, 2.03, 2.86, 'glass', nu=8, nv=6, t=.007, r=.002, rc=(.06, .06), off=.007)
    door(.72, .93, 1.62, 1.70, 'gloss', nu=4, nv=2, t=.02, r=.004, rc=(.04, .03), off=.012); door(.02, .98, 1.30, 1.33, 'trim', nu=8, nv=1, t=.012, r=.002, off=.008)
    # side behind the door: sleeper panel, locker, vent
    patch(SX, XR + .01, 1.612, 1.115, 2.945, 'paint', 5, 10, rc=(.03, .03)); patch(SX, 1.05, 1.52, 1.20, 1.72, 'paint', 4, 5, .012, .004, rc=(.04, .04), off=.010); patch(SX, 1.10, 1.50, 2.25, 2.70, 'glass', 4, 4, .008, .003, rc=(.07, .07), off=.005)
    # steps, arch and lower side
    zz = lambda x, z: SX(x, z)
    patch(zz, 2.50, 2.93, .40, 1.10, 'paint', 6, 6, .03)
    for z in (.47, .71, .94): patch(zz, 2.56, 2.88, z, z + .13, 'inside', 3, 2, .005, .001, rc=(.03, .03), off=.004); a, n = zz(2.72, z); box(2.56, 2.88, 1.10, 1.245, z - .012, z + .012, 'alu', .004, mirror=True)
    R = .665; cx = 1.90; arc = lambda t, k=0: (cx + (R + k) * math.cos(t), .535 + (R + k) * math.sin(t))
    # wheel arch: a flared black lip and the panel above it
    N = 22; ts = [math.pi * (-.02 + 1.04 * i / N) for i in range(N + 1)]
    pv = []; pf = []
    for t in ts:
        for r0, y in ((0, .78), (0, 1.262), (.055, 1.268), (.075, 1.24)): x, z = arc(t, r0); pv.append((x, y, z))
    for i in range(N): pf += [(i * 4 + k, i * 4 + k + 1, i * 4 + k + 5, i * 4 + k + 4) for k in range(3)]
    add(pv, pf, 'trim', 'arch', smooth=60, mirror=True)
    for x0, x1 in ((1.15, 2.60),):
        top = 1.112; V = []; F = []
        for t in ts: x, z = arc(t, .06); V += [(x, HW(1) - .001, z), (min(max(x, 1.00), 2.62), HW(1) - .001, top)]
        F = [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(N)]; add(V, F, 'paint', 'over arch', mirror=True)
    box(1.0, 1.24, 1.16, 1.24, .42, 1.10, 'paint', .02, mirror=True)
    # mirrors on arms, grab rails, roof lights, horns, antenna
    p, n = D(.02, 2.78); q, _ = D(.02, 2.16)
    for z in (2.86, 2.14): a, _ = D(-.02, z); tube(curve([a, a + Vector((.10, .12, .01)), a + Vector((.13, .23, 0))], 5), .014, 'trim', 8, True)
    box(3.0, 3.13, 1.42, 1.66, 2.26, 2.80, 'gloss', .045, 4, True); box(2.992, 2.998, 1.45, 1.63, 2.30, 2.76, 'chrome', .002, 1, True); box(3.02, 3.13, 1.44, 1.64, 1.99, 2.22, 'gloss', .04, 4, True); box(3.012, 3.018, 1.46, 1.62, 2.02, 2.19, 'chrome', .002, 1, True)
    for y in (.38, .86): p, n = S(y, 3.30); p = Vector((FX(3.30) - CR * (y / 1.2) ** 2, y * .8, 3.30)); box(p.x - .02, p.x + .035, p.y - .07, p.y + .07, 3.285, 3.325, 'drl' if y < .5 else 'amber', .012, 3, True)
    p, n = D(.10, 1.05); tube(curve([Vector((2.80, 1.262, 1.22)), Vector((2.80, 1.29, 1.30)), Vector((2.76, 1.29, 1.85)), Vector((2.755, 1.262, 1.93))], 6), .012, 'steel', 8, True)
    # side collars that smooth the air to the trailer
    V = []
    prism([(XR + .02, 1.18), (.58, 1.18), (.62, 2.9), (.72, 3.52), (XR + .02, 3.58)], 1.205, 1.235, 'paint', .010, True); prism([(XR + .02, .44), (.62, .44), (.58, 1.16), (XR + .02, 1.16)], 1.20, 1.232, 'paint', .010, True)
def rails(xr, xf=2.75):
    for s in (1, -1):
        prism([(xr, 1.08), (xf, 1.08), (xf, .80), (xr, .80)], s * .395, s * .405, 'frame', .003); box(xr, xf, s * .405, s * .475, 1.066, 1.08, 'frame', .002); box(xr, xf, s * .405, s * .475, .80, .814, 'frame', .002)
    for x in np.arange(xr + .12, 1.2, .82): box(x - .05, x + .05, -.40, .40, .86, 1.02, 'frame', .01)
def axle(x, R, drive=False, steer=False):
    cyl((x, -.98, R), (x, .98, R), .062 if not steer else .05, 'frame', 18)
    if drive: cyl((x - .02, -.19, R), (x - .02, .19, R), .235, 'frame', 28, cap=.06); cyl((x + .18, 0, R + .02), (x + .46, 0, R + .06), .085, 'frame', 18)
    for s in (1, -1):
        cyl((x - .30 if not steer else x, s * .52, R + .10), (x - .30 if not steer else x, s * .52, R + .36), .12, 'trim', 22, cap=.035); prism([(x - .42, R - .02), (x + .55, R + .20), (x + .55, R + .28), (x - .42, R + .06)], s * .47, s * .55, 'frame', .012)
        cyl((x + .10, s * .60, R + .05), (x + .16, s * .56, R + .52), .032, 'trim', 12)
def guards(xs, R):
    for x in xs:
        V = []; F = []; N = 18; r = R + .075
        for i in range(N + 1):
            t = math.pi * (.05 + .90 * i / N)
            for y, k in ((.60, 0), (1.24, 0), (1.25, -.05)): V.append((x + (r + k) * math.cos(t), y, R + (r + k) * math.sin(t)))
        for i in range(N): F += [(i * 3 + k, i * 3 + k + 1, i * 3 + k + 4, i * 3 + k + 3) for k in range(2)]
        o = add(V, F, 'trim', 'guard', smooth=60, mirror=True); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .008
def tanks(ex=False):
    # fuel tank with straps on the offside, battery and air tanks on the nearside
    prism([(-.95, .42), (.55, .42), (.62, .49), (.62, 1.0), (.55, 1.07), (-.95, 1.07), (-1.02, 1.0), (-1.02, .49)], -1.20, -.58, 'alu', .05, seg=4)
    for x in (-.62, .20): prism([(x - .03, .412), (x + .03, .412), (x + .03, 1.078), (x - .03, 1.078)], -1.208, -.57, 'steel', .02)
    cyl((-.10, -.98, 1.075), (-.10, -.98, 1.11), .06, 'trim', 20); prism([(-.86, .44), (-.36, .44), (-.30, .50), (-.30, 1.02), (-.36, 1.08), (-.86, 1.08), (-.92, 1.02), (-.92, .50)], .60, 1.20, 'trim', .03); box(-.84, -.38, 1.196, 1.212, .52, 1.0, 'gloss', .02)
    prism([(-.22, .44), (.56, .44), (.62, .50), (.62, 1.0), (.56, 1.06), (-.22, 1.06), (-.26, 1.0), (-.26, .50)], .62, 1.20, 'steel', .03); [box(-.20, .56, 1.20, 1.208, z, z + .025, 'frame', .003) for z in np.arange(.52, 1.0, .06)]; cyl((.68, 1.02, .52), (.84, 1.10, .46), .055, 'steel', 18)
def rear(x, w=1.22):
    box(x - .02, x + .03, -w, w, .72, .90, 'frame', .01); box(x - .05, x - .02, -.30, .30, .76, .87, 'plate', .003)
    for s in (1, -1):
        box(x - .075, x - .018, s * .62, s * 1.18, .74, .89, 'gloss', .018, 3)
        for k, m in enumerate(('tail', 'tail', 'amber')): box(x - .086, x - .07, s * (.67 + k * .17), s * (.80 + k * .17), .765, .865, m, .010, 3)
def fifth(x=-2.05):
    box(x - .55, x + .55, -.47, .47, 1.08, 1.10, 'steel', .004)
    V = []; F = []; N = 40; zt = 1.235
    ring = [(x + .47 * math.cos(t), .47 * math.sin(t)) for t in (i / N * math.tau for i in range(N))]; ring = [p for p in ring if not (p[0] < x - .16 and abs(p[1]) < .17)]
    n = len(ring); k0 = next(i for i in range(n) if (Vector(ring[i]) - Vector(ring[i - 1])).length > .2); ring = ring[k0:] + ring[:k0]; ring += [(x - .16, -.09), (x - .02, -.045), (x + .02, 0), (x - .02, .045), (x - .16, .09)][:: 1 if ring[-1][1] < 0 else -1]
    n = len(ring); V = [(a, b, zt - .05) for a, b in ring] + [(a, b, zt) for a, b in ring]; add(V, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))], 'steel', 'fifth', bevel=.012, seg=3)
    for s in (1, -1): prism([(x - .16, 1.09), (x + .16, 1.09), (x + .05, 1.21), (x - .05, 1.21)], s * .38, s * .44, 'frame', .01); prism([(x - .90, 1.10), (x - .55, 1.17), (x - .40, 1.17), (x - .40, 1.10)], s * .24, s * .40, 'steel', .008)
def lines():
    # air and electric lines from the cab to the trailer
    box(.66, .72, -.42, .42, 1.55, 1.72, 'frame', .01)
    for y, m in ((-.28, 'hose'), (-.10, 'hosey'), (.10, 'trim'), (.28, 'trim')):
        P0 = [Vector((.66 - .016 * i, y + .04 * math.cos(i * 1.05), 1.56 - .010 * i + .04 * math.sin(i * 1.05))) for i in range(34)]; tube(P0 + [Vector((.05, y, 1.13))], .009, m, 6)
    box(-.52, .62, -.56, .56, 1.085, 1.105, 'steel', .004); [box(-.50, .60, y - .006, y + .006, 1.105, 1.112, 'frame', .001, 1) for y in np.arange(-.5, .51, .1)]
def side_marks(xs, z=.96, y=1.215):
    for x in xs: box(x - .05, x + .05, y, y + .012, z - .02, z + .02, 'amber', .006, 2, True)
def unit(ax, R):
    cab(); rails(-3.72); tanks(); lines(); fifth(); axle(ax[0], R[0], steer=True); axle(ax[1], R[1], drive=True); axle(ax[2], R[2]); guards(ax[1:], R[1]); rear(-3.74)
    for s in (1, -1): cyl((-1.18, s * .30, .62), (-.55, s * .30, .62), .12, 'steel', 22, cap=.05)
def rigid(ax, R):
    cab(); rails(-4.95); tanks(); axle(ax[0], R[0], steer=True); axle(ax[1], R[1], drive=True); guards(ax[1:], R[1])
    # curtain-sided body: aluminium frame, posts, straps and buckles
    x0, x1, z0, z1 = .56, -5.02, 1.16, 3.86; box(x0, x1, -1.25, 1.25, z0, z0 + .10, 'alu', .012); box(x0, x0 - .06, -1.25, 1.25, z0 + .10, z1, 'body', .02); box(x1, x1 + .05, -1.25, 1.25, z0 + .10, z1, 'body', .02); box(x0, x1, -1.26, 1.26, z1 - .10, z1, 'alu', .02, 3)
    V = []; F = []; n = 100
    for i in range(n + 1):
        x = x0 - .06 + (x1 - x0 + .11) * i / n; w = 1.238 + .006 * math.sin(i * 1.9) + .005 * math.sin(i * .7)
        for z in (z0 + .03, z0 + .9, z0 + 1.8, z1 - .10): V.append((x, w + (.007 * math.sin(i * .45 + z) if z0 + .1 < z < z1 - .2 else 0), z))
    for i in range(n): F += [(i * 4 + k, i * 4 + k + 4, i * 4 + k + 5, i * 4 + k + 1) for k in range(3)]
    add(V, F, 'curtain', 'curtain', smooth=70, mirror=True)
    for i in range(11): x = x0 - .32 - i * .50; box(x - .025, x + .025, 1.246, 1.254, z0 - .03, z0 + .42, 'trim', .002, 1, True); box(x - .035, x + .035, 1.25, 1.268, z0 + .10, z0 + .17, 'steel', .006, 2, True)
    for y in (-.62, .62): [cyl((x1 - .025, y + d, z0 + .15), (x1 - .025, y + d, z1 - .15), .016, 'steel', 10) for d in (-.22, .22)]
    box(x1 - .012, x1 - .006, -.008, .008, z0 + .10, z1 - .1, 'inside', .001, 1); rear(-5.06); side_marks(np.arange(-4.4, .4, 1.5), 1.21, 1.252)
    for z in (.50, .72): box(-2.35, -1.05, 1.16, 1.19, z, z + .10, 'alu', .01, 2, True)
def tanker(ax, R):
    cab(); rails(-4.9); tanks(); axle(ax[0], R[0], steer=True); axle(ax[1], R[1], drive=True); axle(ax[2], R[2]); guards(ax[1:], R[1])
    # polished elliptical barrel with rounded ends, manlids and a walkway
    V = []; F = []; n = 56; xs = [.42, .405, .36, .27, .12, 0] + list(np.linspace(-.3, -4.5, 9)) + [-4.62, -4.77, -4.86, -4.905, -4.92]; sc = [.02, .42, .68, .86, .97, 1] + [1] * 9 + [.97, .86, .68, .42, .02]
    for x, k in zip(xs, sc): V += [(x, 1.20 * k * math.copysign(abs(math.cos(t)) ** .82, math.cos(t)), 2.23 + .97 * k * math.copysign(abs(math.sin(t)) ** .82, math.sin(t))) for t in (i / n * math.tau for i in range(n))]
    for j in range(len(xs) - 1): F += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    add(V, F + [tuple(range(n))[::-1], tuple(range(len(V) - n, len(V)))], 'chrome', 'barrel', smooth=60)
    for x in (-.55, -1.75, -2.95, -4.15):
        ring = []; [ring.append(Vector((x, 1.212 * math.copysign(abs(math.cos(t)) ** .82, math.cos(t)), 2.23 + .982 * math.copysign(abs(math.sin(t)) ** .82, math.sin(t))))) for t in (i / 48 * math.tau for i in range(49))]; tube(ring, .018, 'steel', 6)
    for x in (-1.1, -2.3, -3.5): cyl((x, 0, 3.17), (x, 0, 3.27), .25, 'steel', 30, cap=.02); cyl((x, 0, 3.27), (x, 0, 3.30), .19, 'alu', 28)
    box(.1, -4.6, .34, .62, 3.12, 3.14, 'steel', .004); [tube([(.05, s, 3.16), (.05, s, 3.36), (-4.55, s, 3.36), (-4.55, s, 3.16)], .014, 'steel', 8) for s in (-.62, .66)]
    prism([(.30, 1.12), (-4.8, 1.12), (-4.8, 1.32), (.30, 1.32)], -.62, .62, 'frame', .02); prism([(-1.05, .52), (-1.75, .52), (-1.75, 1.12), (-1.05, 1.12)], .62, 1.19, 'body', .02); box(-1.10, -1.70, 1.188, 1.2, .56, 1.08, 'alu', .012); rear(-5.0); [tube([(-4.95, s, 1.2), (-4.95, s, 3.2)], .014, 'steel', 8) for s in (.30, .60)]; [cyl((-4.95, .30, z), (-4.95, .60, z), .011, 'steel', 8) for z in np.arange(1.3, 3.2, .28)]; side_marks(np.arange(-4.4, .2, 1.4), 1.06, 1.18)
    box(-4.93, -4.935, -.32, .32, 2.0, 2.3, 'amber', .004)
def tipper(ax, R):
    cab(); rails(-4.95); axle(ax[0], R[0], steer=True); axle(ax[1], R[1], steer=True); axle(ax[2], R[2], drive=True); axle(ax[3], R[3], drive=True); guards(ax[2:], R[2]); guards([ax[1]], R[1])
    prism([(-.80, .44), (-1.55, .44), (-1.60, 1.04), (-.80, 1.04)], -1.20, -.58, 'alu', .05, seg=4); prism([(-.80, .46), (-1.50, .46), (-1.50, 1.04), (-.80, 1.04)], .62, 1.20, 'trim', .03)
    x0, x1 = .52, -4.95; zt = 2.62; V = [(x0 + .02, 1.0, 1.24), (x1 - .02, 1.0, 1.24), (x1 - .14, 1.24, zt), (x0 + .10, 1.24, zt), (x0 + .10, 1.17, zt), (x1 - .14, 1.17, zt), (x1 - .02, .93, 1.32), (x0 + .02, .93, 1.32)]
    add(V, [(0, 1, 2, 3), (3, 2, 5, 4), (4, 5, 6, 7), (7, 6, 1, 0), (0, 3, 4, 7), (1, 6, 5, 2)], 'body', 'side', bevel=.012, mirror=True); box(x0, x1, -1.0, 1.0, 1.22, 1.32, 'body', .01); prism([(x0, 1.22), (x0 + .06, 1.22), (x0 + .16, 2.95), (x0 + .10, 2.95)], -1.24, 1.24, 'body', .012); prism([(x0 + .10, 2.90), (x0 + .16, 2.95), (1.55, 3.02 + .0), (1.55, 2.97)], -1.20, 1.20, 'body', .012) if False else None
    prism([(x1 - .02, 1.22), (x1 - .08, 1.22), (x1 - .20, zt), (x1 - .14, zt)], -1.24, 1.24, 'body', .012)
    for i in range(9):
        x = x0 - .30 - i * .62; a, b = (1.02, 1.24), (1.262, zt - .03); add([(x - .05, a[0] - .02, a[1]), (x + .05, a[0] - .02, a[1]), (x + .05, a[0] + .055, a[1]), (x - .05, a[0] + .055, a[1]), (x - .045, b[0] - .06, b[1]), (x + .045, b[0] - .06, b[1]), (x + .045, b[0] + .035, b[1]), (x - .045, b[0] + .035, b[1])], [(0, 1, 2, 3)[::-1], (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'body', 'rib', bevel=.010, mirror=True)
    prism([(x0 + .12, zt), (x1 - .16, zt), (x1 - .16, zt + .09), (x0 + .12, zt + .09)], 1.17, 1.285, 'body', .02, True); cyl((.42, 0, .95), (.40, 0, 2.45), .10, 'steel', 24); cyl((.41, 0, 1.9), (.40, 0, 2.6), .075, 'chrome', 24); rear(-5.02); side_marks(np.arange(-4.3, .2, 1.4), 1.16, 1.03)
def trailer(ax, R):
    x0, x1, z0, z1 = 6.8, -6.8, 1.20, 4.02
    for s in (1, -1): prism([(5.2, 1.20), (-6.7, 1.20), (-6.7, .86), (3.4, .86), (4.3, 1.10), (5.2, 1.10)], s * .46, s * .475, 'frame', .004); box(5.2, -6.7, s * .40, s * .54, .86, .875, 'frame', .003)
    for x in np.arange(-6.4, 5.4, .62): box(x - .035, x + .035, -1.18, 1.18, 1.10, 1.17, 'frame', .006)
    box(x0, x1, -1.27, 1.27, z0 - .02, z0 + .11, 'alu', .014, 3); box(x0, x1, -1.28, 1.28, z1 - .11, z1, 'alu', .022, 3); box(x0, x0 - .07, -1.27, 1.27, z0, z1 - .02, 'body', .04, 4); box(x1, x1 + .06, -1.27, 1.27, z0, z1 - .02, 'body', .02)
    V = []; F = []; n = 230
    for i in range(n + 1):
        x = x0 - .07 + (x1 - x0 + .13) * i / n; w = 1.256 + .006 * math.sin(i * 1.9) + .006 * math.sin(i * .63)
        for z in (z0 + .03, z0 + .9, z0 + 1.9, z1 - .10): V.append((x, w + (.008 * math.sin(i * .37 + z) if z0 + .1 < z < z1 - .2 else 0), z))
    for i in range(n): F += [(i * 4 + k, i * 4 + k + 4, i * 4 + k + 5, i * 4 + k + 1) for k in range(3)]
    add(V, F, 'curtain', 'curtain', smooth=70, mirror=True)
    for i in range(26): x = x0 - .42 - i * .505; box(x - .025, x + .025, 1.266, 1.274, z0 - .05, z0 + .45, 'trim', .002, 1, True); box(x - .035, x + .035, 1.27, 1.288, z0 + .08, z0 + .15, 'steel', .006, 2, True)
    for x in ax: axle(x, R[0]); 
    guards(ax, R[0])
    for s in (1, -1): prism([(4.02, .10), (4.12, .10), (4.12, 1.12), (4.02, 1.12)], s * .82, s * .94, 'frame', .01); box(3.92, 4.22, s * .74, s * 1.02, .05, .085, 'frame', .008)
    for z in (.50, .74): box(3.5, -2.55, 1.20, 1.23, z, z + .11, 'alu', .012, 2, True)
    [box(x - .03, x + .03, 1.16, 1.20, .48, 1.18, 'frame', .006, 1, True) for x in (3.4, 1.9, .4, -1.1, -2.4)]; prism([(1.7, .46), (.7, .46), (.7, .92), (1.7, .92)], .62, 1.18, 'trim', .03)
    for y in (-.64, .64): [cyl((x1 - .022, y + d, z0 + .15), (x1 - .022, y + d, z1 - .15), .017, 'steel', 10) for d in (-.24, .24)]; [box(x1 - .05, x1 - .02, y + d - .05, y + d + .05, 1.62, 1.68, 'steel', .008) for d in (-.24, .24)]
    box(x1 - .012, x1 - .005, -.008, .008, z0 + .1, z1 - .1, 'inside', .001, 1); rear(-6.86); box(-6.88, -6.82, -1.1, 1.1, .46, .58, 'frame', .012); side_marks(np.arange(-6.0, 6.4, 1.55), 1.245, 1.272); cyl((5.55, 0, .98), (5.55, 0, 1.10), .045, 'steel', 18)
