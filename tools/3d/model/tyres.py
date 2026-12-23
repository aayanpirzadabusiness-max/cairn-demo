"""One model of each kind of tyre and wheel, to be scaled to the real size: road, van, farm. Axis along y, face at +y, radius 1, half width 1 (in y)."""
from kit import *
def ring(prof, m, n=96, smooth=40, notch=None, name='ring'):
    """spin a profile [(radius, y)] round the axle; notch(i, k, r, y) can cut the tread"""
    V = []; F = []; k = len(prof)
    for i in range(n):
        t = i / n * math.tau
        for j, (r, y) in enumerate(prof):
            rr, yy = notch(i, j, r, y) if notch else (r, y); V.append((rr * math.cos(t), yy, rr * math.sin(t)))
    for i in range(n): F += [(i * k + j, i * k + j + 1, ((i + 1) % n) * k + j + 1, ((i + 1) % n) * k + j) for j in range(k - 1)]
    return add(V, F, m, name, smooth=smooth)
def road(rim=.545, w=.30, drive=False, blocks=64):
    """rim: rim radius over tyre radius; w: half width over radius. The tread has four grooves; drive tyres are cut into blocks."""
    y = lambda q: q; side = [(rim, .70), (rim + .015, .80), (rim + .05, .87), (rim + .10, .93), (.72, .985), (.80, 1.0), (.86, .992), (.915, .955), (.95, .925), (.962, .905)]
    ribs = [.885, .56, .50, .24, .18]; tread = []
    # crown from the shoulder in: rib, groove, rib, groove, centre rib
    d = .030; tread = [(.978, .885), (.990, .80), (.995, .575), (.995 - d, .565), (.995 - d, .505), (.997, .495), (1.0, .255), (1.0 - d, .245), (1.0 - d, .185), (1.0, .175), (1.0, 0)]
    half = side + tread; prof = [(r, a) for r, a in half] + [(r, -a) for r, a in half[-2::-1]]; n = blocks * 4 if drive else 144; T0 = len(side)
    def cut(i, j, r, a):
        if j < T0 - 2 or j >= len(prof) - T0 + 2: return r, a
        lug = drive and i % 4 == 0; sh = abs(a) > .86
        if drive and lug and r > .97: return r - .026, a
        if not drive and sh and i % 6 == 0: return r - .012, a
        return r, a
    ring(prof, 'rubber', n, 32, cut, 'tyre'); ring([(rim + .012, .80), (rim + .03, .845), (rim + .045, .872)], 'rubber', 96)
    for rr, yy in ((.70, .984), (.835, 1.002)): ring([(rr - .006, yy - .004), (rr, yy + .012), (rr + .006, yy - .004)], 'rubber', 120, 60)
def wheel_truck(rim=.545, inner=False):
    # ten-stud steel or alloy disc, dished, with hand holes, hub cover and nuts
    R = rim; ring([(R, .78), (R + .012, .82), (R + .008, .86), (R - .02, .85), (R - .035, .74), (R - .05, .30), (R - .05, -.78), (R + .010, -.82)], 'alu', 72)
    n = 60; prof = [(R - .05, .10), (R - .09, .20), (R - .17, .42), (R - .235, .56), (R - .255, .60), (.17, .60), (.155, .66)]; V = []; F = []; k = len(prof)
    for i in range(n): t = i / n * math.tau; V += [(r * math.cos(t), y, r * math.sin(t)) for r, y in prof]
    for i in range(n):
        for j in range(k - 1):
            if j == 1 and i % 6 in (2, 3): continue
            F.append((i * k + j, i * k + j + 1, ((i + 1) % n) * k + j + 1, ((i + 1) % n) * k + j))
    o = add(V, F, 'alu', 'disc', smooth=40); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .02; m.offset = 0
    cyl((0, .55, 0), (0, .93, 0), .150, 'steel', 40, .118, .03); cyl((0, .92, 0), (0, .95, 0), .085, 'chrome', 32, .075, .01); ring([(R - .06, -.4), (.10, -.4)], 'inside', 40)
    for i in range(10): t = (i + .5) / 10 * math.tau; c = (.215 * math.cos(t), .215 * math.sin(t)); cyl((c[0], .59, c[1]), (c[0], .70, c[1]), .021, 'chrome', 6, .021, .004); cyl((c[0], .59, c[1]), (c[0], .615, c[1]), .030, 'steel', 16, .030, .003)
def wheel_van(rim=.60, spokes=5):
    R = rim; ring([(R, .78), (R + .012, .83), (R + .006, .88), (R - .03, .86), (R - .05, .70), (R - .06, .2), (R - .06, -.8), (R + .01, -.84)], 'alu', 72); ring([(R - .07, -.1), (.10, -.1)], 'inside', 40); cyl((0, .0, 0), (0, .15, 0), R * .72, 'steel', 48, cap=.01)
    for i in range(spokes):
        for q in (-1, 1):
            t = i / spokes * math.tau + q * .13; a = Vector((math.cos(t), 0, math.sin(t))); b = Vector((-math.sin(t), 0, math.cos(t))); r0, r1 = .10, R - .035; w0, w1 = .050, .038; f = lambda r, w, y: a * r + b * w + Vector((0, y, 0)); t2 = i / spokes * math.tau + q * .20; a2 = Vector((math.cos(t2), 0, math.sin(t2))); b2 = Vector((-math.sin(t2), 0, math.cos(t2))); g = lambda r, w, y: a2 * r + b2 * w + Vector((0, y, 0))
            add([f(r0, -w0, .50), f(r0, w0, .50), g(r1, w1, .60), g(r1, -w1, .60), f(r0, -w0, .72), f(r0, w0, .72), g(r1, w1, .80), g(r1, -w1, .80)], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 'alu', 'spoke', bevel=.016, seg=3)
    cyl((0, .45, 0), (0, .76, 0), .15, 'alu', 40, .135, .02); cyl((0, .75, 0), (0, .775, 0), .085, 'gloss', 32, cap=.008)
    for i in range(5): t = (i + .5) / 5 * math.tau; cyl((.105 * math.cos(t), .74, .105 * math.sin(t)), (.105 * math.cos(t), .775, .105 * math.sin(t)), .016, 'steel', 6, cap=.003)
def farm(rim=.60, lugs=22, depth=.055):
    side = [(rim, .62), (rim + .02, .74), (rim + .08, .88), (.80, .99), (.87, 1.0), (.915, .97), (.94, .90), (.945, .5), (.945, 0)]; prof = side + [(r, -a) for r, a in side[-2::-1]]; ring(prof, 'rubber', 120, 50); ring([(.78, .978), (.785, 1.0), (.79, .984)], 'rubber', 120, 60)
    for i in range(lugs):
        for s in (1, -1):
            V = []; t0 = (i + (0 if s > 0 else .5)) / lugs * math.tau
            for j in range(6):
                q = j / 5; a = q * .99; t = t0 + (1 - q) * .34 * (6.283 / lugs) * 2.1; wd = (.050 + .020 * q) / 1; rr = .945 + depth * (1 - .25 * q ** 3); 
                for dt, r in ((-wd * .62, .93), (-wd * .42, rr), (wd * .42, rr), (wd * .62, .93)): V.append((r * math.cos(t + dt), s * (a + .0), r * math.sin(t + dt)))
            F = [(j * 4 + k, j * 4 + k + 1, j * 4 + k + 5, j * 4 + k + 4) for j in range(5) for k in range(3)] + [(0, 1, 2, 3), (23, 22, 21, 20)]; add(V, F, 'rubber', 'lug', smooth=30, bevel=.006, seg=1)
def wheel_farm(rim=.60, m='yellow'):
    R = rim; ring([(R, .66), (R + .015, .74), (R + .008, .80), (R - .025, .78), (R - .05, .55), (R - .06, .1), (R - .06, -.7), (R + .01, -.74)], 'body', 72); prof = [(R - .06, -.05), (R - .10, .05), (R - .22, .30), (.22, .34), (.20, .38)]; o = ring(prof, 'body', 64); mm = o.modifiers.new('s', 'SOLIDIFY'); mm.thickness = .025
    cyl((0, .2, 0), (0, .60, 0), .13, 'frame', 36, .115, .03); ring([(R - .07, -.3), (.10, -.3)], 'inside', 40)
    for i in range(8): t = i / 8 * math.tau; cyl((.17 * math.cos(t), .34, .17 * math.sin(t)), (.17 * math.cos(t), .42, .17 * math.sin(t)), .020, 'steel', 6, cap=.004)
KINDS = {'steer': lambda: (road(), wheel_truck()), 'drive': lambda: (road(drive=True), wheel_truck()), 'van': lambda: (road(rim=.60, drive=False), wheel_van()), 'farm': lambda: (farm(), wheel_farm())}
