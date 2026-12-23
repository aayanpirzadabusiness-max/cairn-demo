"""Turns a Blender render into the finished picture: python3 grade.py <shot> <out.webp> [width] [quality]
Haze grows with real distance and glows towards the sun; then a soft filmic curve, a little bloom, a fine grain so skies never band."""
import sys, json, numpy as np, cv2, OpenEXR
shot, out = sys.argv[1:3]; width = int(sys.argv[3]) if len(sys.argv) > 3 and sys.argv[3] != '-' else 0; Q = int(sys.argv[4]) if len(sys.argv) > 4 else 82
G = {
  'dawn': dict(exp=1.0, sky=.20, haze=(.030, .044, .074), glow=(.62, .25, .085), far=16, pw=1.25, max=.90, sat=1.34, punch=1.28, top=.38, green=.5, sun=146, sunel=2.0, halo=1.0),
  'dawn-p': dict(sun=150), 'north': dict(sun=118, sunel=8, exp=.92, far=58, max=.86, sky=.17, haze=(.115, .150, .215), glow=(.36, .22, .12), top=.0, green=.30, halo=.5), 'west': dict(sun=232, sunel=2.6, exp=1.25, haze=(.036, .046, .074), glow=(.55, .23, .09), green=.45),
  'yard': dict(sun=229, sunel=1.6, exp=1.0, far=34, sky=.20, haze=(.030, .042, .070), glow=(.60, .24, .09), green=.6), 'yard-p': dict(sun=229, sunel=1.6, exp=1.0, far=34, sky=.20, haze=(.030, .042, .070), glow=(.60, .24, .09), green=.6),
  'yard-day': dict(sun=214, sunel=17, exp=.30, far=70, sky=.62, haze=(.36, .44, .58), glow=(.30, .22, .14), top=.12, sat=1.2, green=.7, halo=.5), 'yard-p-day': dict(sun=214, sunel=17, exp=.30, far=70, sky=.62, haze=(.36, .44, .58), glow=(.30, .22, .14), top=.12, sat=1.2, green=.7, halo=.5),
  'line-day': dict(sun=214, sunel=17, exp=.30, far=70, sky=.62, haze=(.36, .44, .58), glow=(.30, .22, .14), top=.12, sat=1.2, green=.7, halo=.5),
  'line': dict(sun=229, sunel=-3, sat=.86, exp=2.7, far=60, sky=.20, halo=0, haze=(.016, .026, .048), glow=(.30, .10, .05), green=.6),
}
g = {**G['dawn'], **G.get(shot, {})}; f = OpenEXR.File(f'/tmp/w/{shot}.exr'); ch = {k: v for p in f.parts for k, v in p.channels.items()}
def pick(end): return next(v.pixels for k, v in ch.items() if k.endswith(end))
rgb = pick('Combined') if any(k.endswith('Combined') for k in ch) else np.dstack([pick('Combined.' + c) for c in 'RGB']); rgb = rgb[..., :3].astype(np.float32); KM = 1000 if shot[:4] in ('yard', 'line') else 1; z = (pick('Depth') if any(k.endswith('Depth') for k in ch) else pick('Depth.Z')).astype(np.float32).squeeze() / KM
h, w = z.shape; sky = z > (900 if KM == 1 else 180); J = json.load(open(f'/tmp/w/{shot}.json')); M = np.array(J['m']); iv = np.linalg.inv(M)
yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); n = np.stack([(xx + .5) / w * 2 - 1, 1 - (yy + .5) / h * 2], -1); a = np.tensordot(np.dstack([n, np.ones((h, w, 1)), np.ones((h, w, 1))]), iv.T, 1); b = np.tensordot(np.dstack([n, -np.ones((h, w, 1)), np.ones((h, w, 1))]), iv.T, 1); d = a[..., :3] / a[..., 3:] - b[..., :3] / b[..., 3:]; d /= np.linalg.norm(d, axis=-1, keepdims=True)
az = np.radians(g['sun']); s = np.array([np.sin(az), np.cos(az), .05]); s /= np.linalg.norm(s); mu = np.clip((d @ s), -1, 1).astype(np.float32); toward = np.clip((mu + .1) / 1.1, 0, 1)[..., None]
print('scene range', np.percentile(rgb[~sky], [5, 50, 95]).round(4) if (~sky).any() else '', 'sky', np.percentile(rgb[sky], [5, 50, 99]).round(4) if sky.any() else '', 'depth', np.percentile(z[~sky], [1, 50, 99]).round(2))
# the sun is drawn as light, not as a disc: its true place, a small white core and a wide warm halo
# half-sky pixels along a ridge get the same dimming as the sky, or the ridge sparkles
e1 = cv2.dilate(sky.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & ~sky
if e1.any(): sl = cv2.blur(np.where(sky[..., None], rgb, 0), (9, 9)).max(-1) / np.maximum(.05, cv2.blur(sky.astype(np.float32), (9, 9))); f1 = np.clip(rgb.max(-1) / np.maximum(sl, 1e-3), 0, 1) ** .7 * e1; rgb = rgb * (1 - f1 * (1 - g['sky']))[..., None]
el = np.radians(g['sunel']); sd = np.array([np.sin(az) * np.cos(el), np.cos(az) * np.cos(el), np.sin(el)]); ang = np.degrees(np.arccos(np.clip(d @ sd, -1, 1))).astype(np.float32)[..., None]
hot = sky & (ang[..., 0] < 1.5)
for r0 in np.where(hot.any(1))[0]: c = np.where(hot[r0])[0]; l, e = max(0, c[0] - 2), min(w - 1, c[-1] + 2); f = np.linspace(0, 1, e - l + 1)[:, None]; rgb[r0, l:e + 1] = rgb[r0, l] * (1 - f) + rgb[r0, e] * f
halo = np.float32([1, .62, .30]) * (np.exp(-ang / 5.5) * .55) + np.float32([1, .86, .66]) * (np.exp(-(ang / .62) ** 2) * 9 + np.exp(-ang / 1.5) * 1.3)
# a real sky keeps its blue overhead; the model's goes olive
up = np.clip(d[..., 2:3] / .34, 0, 1) ** .8 * (1 - .55 * toward ** 3); yl = (rgb @ np.float32([.3, .5, .2]))[..., None]; rgb = np.where(sky[..., None], rgb * (1 - up) + yl * np.float32([.50, .74, 1.12]) * up, rgb)
hz = np.float32(g['haze']) * (.55 + .45 * toward) + np.float32(g['glow']) * (toward ** 7 * .55 + toward ** 40 * .8); t = np.clip(1 - np.exp(-(np.where(sky, 0, z) / g['far']) ** g['pw']), 0, g['max'])[..., None]; t[sky] = 0
low = np.clip(1 - np.abs(d[..., 2:3]) / .11, 0, 1) ** 1.6 * .85; rgb = np.where(sky[..., None], np.minimum(rgb, 14) * g['sky'], rgb); img = np.where(sky[..., None], rgb * (1 - low) + hz * low + halo * g['halo'], rgb * (1 - t) + hz * t + halo * t * .35 * g['halo']) * g['exp']
lum = img.max(-1, keepdims=True); br = np.clip(img - .55, 0, 3); k = w / 1600; bl = sum(cv2.GaussianBlur(br, (0, 0), r * k) * q for r, q in ((4, .22), (18, .18), (70, .16))); img = img + bl
# a film curve that lets bright light go white instead of yellow (AgX, with a stronger look)
A = np.float32([[.856627, .0951212, .0482516], [.137319, .761242, .101439], [.111898, .0767994, .811302]]); B = np.float32([[1.1271006, -.1106066, -.0164939], [-.1413298, 1.1578237, -.0164939], [-.1413298, -.1106066, 1.2519364]])
x = np.clip((np.log2(np.maximum(img @ A.T, 1e-10)) + 12.47393) / 16.5, 0, 1); x2 = x * x; x4 = x2 * x2; img = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232
img = np.clip(img, 0, 1) ** g['punch']; y = img @ np.float32([.2126, .7152, .0722]); img = np.clip((y[..., None] + (img - y[..., None]) * g['sat']) @ B.T, 0, 1); y = (img @ np.float32([.2126, .7152, .0722]))[..., None]; sh = np.clip(1 - y / .5, 0, 1); img = np.clip(img * (1 + sh * np.float32([-.13, -.01, .17]) + (1 - sh) * np.float32([.02, .0, -.02])), 0, 1)
if g['top']: v = (np.arange(h) / h)[:, None, None].astype(np.float32); img *= 1 - g['top'] * np.clip(1 - v / .34, 0, 1) ** 1.3 * (1 - .4 * toward)
gr = np.clip((img[..., 1] - np.maximum(img[..., 0], img[..., 2])) * 9, 0, 1)[..., None]; y = img @ np.float32([.3, .59, .11]); img = img * (1 - gr * (1 - g['green'])) + (y[..., None] * np.float32([1.0, .98, .96])) * gr * (1 - g['green'])
r = np.random.default_rng(3); img = img + cv2.GaussianBlur(r.normal(0, 1, (h, w)).astype(np.float32), (0, 0), .6)[..., None] * .011
o = (np.clip(img, 0, 1) * 255 + .5).astype(np.uint8)[..., ::-1]
if width and width != w: o = cv2.resize(o, (width, round(h * width / w)), interpolation=cv2.INTER_AREA if width < w else cv2.INTER_CUBIC)
cv2.imwrite(out, o, [cv2.IMWRITE_WEBP_QUALITY, Q] if out.endswith('webp') else [])
