"""Mobile signal layer from Ofcom's measured 4G drive-test data (Open Government Licence).

Input: cells CSV from tools/ofcom-sig.c run over Ofcom's "4G LTE mobile signal strength measurement
data (2024)" (static.ofcom.org.uk/static/research/mobile-signal-strength-data/4g-lte-2024-mobile-signal-measurement-data.zip):
one row per ~120 m cell inside the CAIRN region with the mean RSRP of each network's strongest cell
(no signal counted as -140 dBm).
A network counts as usable in a cell when its mean RSRP is at least -105 dBm (Ofcom's 4G data threshold).
Output: site/data/signal.json  {meta, x0, y0, dx, dy, c: [ix, iy, code, ...]}
  code 0 = no usable 4G on any network, 1 = Three only, 2 = EE only, 3 = O2 only, 4 = Vodafone only, 5 = two or more networks
Usage: python3 tools/build-signal.py cells2024net.csv
"""
import csv, json, sys
X0, Y0, DX, DY, T = -6.6, 56.6, 0.002, 0.001, -105
out = []; counts = [0] * 6
for r in csv.DictReader(open(sys.argv[1])):
    nets = [float(r[k]) >= T for k in ('three', 'ee', 'o2', 'vf')]
    k = sum(nets)
    code = 0 if k == 0 else (nets.index(True) + 1 if k == 1 else 5)
    ix = round((float(r['lon']) - X0) / DX - 0.5); iy = round((float(r['lat']) - Y0) / DY - 0.5)
    out += [ix, iy, code]; counts[code] += 1
meta = {'source': 'Ofcom open data: 4G LTE mobile signal strength measurement data (2024), measured along roads by Ofcom vehicles.',
        'threshold': 'A network is usable where its signal is at least -105 dBm (Ofcom 4G data threshold).',
        'cells': len(out) // 3, 'counts': {'none': counts[0], 'oneNetwork': sum(counts[1:5]), 'twoPlus': counts[5]}}
json.dump({'meta': meta, 'x0': X0, 'y0': Y0, 'dx': DX, 'dy': DY, 'nets': ['Three', 'EE', 'O2', 'Vodafone'], 'c': out},
          open('site/data/signal.json', 'w'), separators=(',', ':'))
print(meta)
