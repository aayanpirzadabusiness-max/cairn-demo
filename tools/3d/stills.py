"""Trims the stills to the vehicle and its shadow and saves them small: site/img/v/<type>-<colour>.webp, one crop per type so colours never shift."""
import glob, os, json, numpy as np; from PIL import Image
out = '/home/claude/cairn-demo/site/img/v'; os.makedirs(out, exist_ok=True); types = {}
for f in glob.glob('/tmp/w/still/*.png'): types.setdefault(os.path.basename(f).split('-')[0], []).append(f)
dims = {}
for t, fs in sorted(types.items()):
    A = np.array(Image.open(fs[0]))[..., 3]; ys = np.where((A > 90).any(1))[0]; xs = np.where((A > 90).any(0))[0]; b = (max(0, xs[0] - 14), max(0, ys[0] - 6), min(A.shape[1], xs[-1] + 15), min(A.shape[0], ys[-1] + 22)); w = 560; h = round((b[3] - b[1]) * w / (b[2] - b[0])); dims[t] = h
    for f in fs: Image.open(f).crop(b).resize((w, h), Image.LANCZOS).save(f'{out}/{os.path.basename(f)[:-4]}.webp', quality=82, alpha_quality=80, method=6)
print(json.dumps(dims)); print(sum(os.path.getsize(f) for f in glob.glob(out + '/*.webp')) // 1024, 'KB')
