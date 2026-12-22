"""Bundles neighbouring land tiles so the map makes fewer requests: python3 pack.py <folder of tiles> <site/data/land>.
A bundle is its WebP tiles end to end (so the file itself still opens as the first tile); index.json says where each one starts.
{"v":2,"p":{"bundle":[["d10/493-305",0,81234],...]}}"""
import os, sys, json, glob, shutil
src, out = sys.argv[1:3]; P = {}
for f in sorted(glob.glob(src + '/*/*.webp')):
    k = '/'.join(f.split('/')[-2:])[:-5]; kind, z = k[0], int(k.split('/')[0][1:]); x, y = map(int, k.split('/')[1].split('-'))
    # what is looked at together travels together: the far view in one, then each group of four neighbours
    name = 'far' if z <= 7 else f'{kind}{z}-{x >> 1}-{y >> 1}' if z != 8 else f'{kind}8-{x >> 1}-{y >> 1}'
    P.setdefault(name, []).append((k, f))
shutil.rmtree(out, ignore_errors=True); os.makedirs(out); idx = {}
for name, l in P.items():
    at = 0; idx[name] = []
    with open(f'{out}/{name}.webp', 'wb') as o:
        for k, f in l:
            b = open(f, 'rb').read(); o.write(b); idx[name].append([k, at, len(b)]); at += len(b)
json.dump({'v': 2, 'p': idx}, open(out + '/index.json', 'w'), separators=(',', ':'))
s = sorted(os.path.getsize(f'{out}/{n}.webp') for n in P); print(len(P), 'bundles', sum(s) // 1024, 'KB, middle', s[len(s) // 2] // 1024, 'KB, largest', s[-1] // 1024, 'KB')
