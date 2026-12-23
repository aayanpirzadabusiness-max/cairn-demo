"""python3 export.py -> site/vendor/veh/<type>.json. Small gzipped files, kept as text because the demo's host only sends visitors file types a page can show:
4-byte header length, a JSON header, then for each material: positions (3 x int16), normals (3 x int8) and open sky (1 byte), triangles (uint16 or uint32)."""
import base64, numpy as np, json, struct, gzip, glob, os, sys
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here); out = os.path.join(here, '..', '..', '..', 'site', 'vendor', 'veh'); os.makedirs(out, exist_ok=True)
def order(F, n):
    """triangles in an order that compresses and draws well"""
    k = F.min(1); F = F[np.argsort(k, kind='stable')]; used = np.full(n, -1, np.int64); flat = F.ravel(); _, first = np.unique(flat, return_index=True); seq = flat[np.sort(first)]; used[seq] = np.arange(len(seq)); return used[F], seq
for f in sys.argv[1:] or sorted(glob.glob('/tmp/w/veh/*.npz')):
    d = np.load(f); name = os.path.basename(f)[:-4]; mats = [k[:-2] for k in d.files if k.endswith('_v')]; allv = np.concatenate([d[m + '_v'] for m in mats]); s = float(np.abs(allv).max()) / 32000; head = {'s': s, 'm': []}; blob = b''; tris = 0
    for m in mats:
        V, N, A, F = d[m + '_v'], d[m + '_n'], d[m + '_a'], d[m + '_f']; F, seq = order(F, len(V)); V, N, A = V[seq], N[seq], A[seq]; tris += len(F)
        # Blender's z up becomes the viewer's y up; the nearside (+y) goes to -z, which is on the left looking forward
        p = np.round(np.c_[V[:, 0], V[:, 2], -V[:, 1]] / s).astype('<i2'); n = np.round(np.c_[N[:, 0], N[:, 2], -N[:, 1]] * 127).clip(-127, 127).astype('i1'); a = np.round(A.clip(0, 1) * 255).astype('u1'); big = len(V) > 65535; idx = F.astype('<u4' if big else '<u2').ravel()
        b = p.tobytes(); b += b'\0' * (-len(b) % 4); b += n[:, 0].tobytes() + n[:, 1].tobytes() + n[:, 2].tobytes() + a.tobytes(); b += b'\0' * (-len(b) % 4); b += idx.tobytes(); b += b'\0' * (-len(b) % 4); head['m'].append([m, len(V), len(F) * 3, int(big)]); blob += b
    if 'ground' in d.files: G = d['ground'][::-1]; bx = d['gbox']; head['g'] = {'w': G.shape[1], 'h': G.shape[0], 'x0': round(float(bx[0]), 3), 'x1': round(float(bx[1]), 3), 'z0': round(float(-bx[3]), 3), 'z1': round(float(-bx[2]), 3)}; blob += np.round(G.clip(0, 1) * 255).astype('u1').tobytes()
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); z = gzip.compress(struct.pack('<I', len(h)) + h + blob, 9); json.dump({'z': base64.b64encode(z).decode()}, open(f'{out}/{name}.json', 'w')); print(name, tris, 'triangles', len(z) // 1024, 'KB')
