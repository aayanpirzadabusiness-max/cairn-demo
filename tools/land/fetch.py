"""Fetches the pictures build.py needs into /tmp/land: Sentinel-2 true colour (clear days, one per 100 km square) and ESA WorldCover.
Both are public files on AWS. python3 fetch.py = everything at 20 m a pixel, python3 fetch.py near = the closest land at 10 m.
Behind a proxy with its own certificate, set CURL_CA_BUNDLE first. Needs rasterio, numpy, opencv."""
import os, sys, math, time
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_MULTIPLEX='YES', GDAL_HTTP_MAX_RETRY='4', GDAL_HTTP_RETRY_DELAY='1', VSI_CACHE='TRUE', GDAL_CACHEMAX='256')
if os.environ.get('CURL_CA_BUNDLE'): os.environ['GDAL_CURL_CA_BUNDLE'] = os.environ['CURL_CA_BUNDLE']
import numpy as np, rasterio, cv2
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from concurrent.futures import ThreadPoolExecutor
SCENES = {
  '29VPC': 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/29/V/PC/2026/7/S2A_29VPC_20260715_1_L2A/TCI.tif',
  '29VPD': 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/29/V/PD/2026/7/S2A_29VPD_20260715_0_L2A/TCI.tif',
  '29VPE': 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/29/V/PE/2018/6/S2A_29VPE_20180628_1_L2A/TCI.tif',
  '29VPF': 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/29/V/PF/2025/5/S2A_29VPF_20250514_1_L2A/TCI.tif',
  '30VUH': 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/30/V/UH/2026/7/S2A_30VUH_20260715_1_L2A/TCI.tif',
  '30VUJ': 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/30/V/UJ/2026/7/S2A_30VUJ_20260715_2_L2A/TCI.tif',
  '30VUK': 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/30/V/UK/2026/7/S2A_30VUK_20260715_2_L2A/TCI.tif',
  '30VUL': 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/30/V/UL/2024/9/S2A_30VUL_20240901_0_L2A/TCI.tif',
  '30VVH': 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/30/V/VH/2026/7/S2B_30VVH_20260715_0_L2A/TCI.tif',
  '30VVJ': 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/30/V/VJ/2023/6/S2A_30VVJ_20230616_0_L2A/TCI.tif',
  '30VVK': 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/30/V/VK/2025/5/S2C_30VVK_20250516_0_L2A/TCI.tif',
  '30VVL': 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/30/V/VL/2018/6/S2B_30VVL_20180630_1_L2A/TCI.tif',
  '30VWH': 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/30/V/WH/2023/6/S2A_30VWH_20230616_0_L2A/TCI.tif',
  '30VWJ': 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/30/V/WJ/2023/6/S2A_30VWJ_20230616_0_L2A/TCI.tif',
  '30VWK': 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/30/V/WK/2023/9/S2A_30VWK_20230904_0_L2A/TCI.tif',
  '30VWL': 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/30/V/WL/2025/9/S2B_30VWL_20250908_0_L2A/TCI.tif',
}
R = 6378137.0; mx = lambda lo: R * math.radians(lo); my = lambda la: R * math.asinh(math.tan(math.radians(la)))
WC = lambda la, lo: f'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N{la:02d}W{lo:03d}_Map.tif'
def warp(u, b, w, h, bands, rs):
    for k in range(4):
        try:
            with rasterio.Env(**({'GDAL_CURL_CA_BUNDLE': os.environ['CURL_CA_BUNDLE']} if os.environ.get('CURL_CA_BUNDLE') else {})), rasterio.open(u) as s, WarpedVRT(s, crs='EPSG:3857', transform=from_bounds(*b, w, h), width=w, height=h, resampling=rs) as v: return v.read(bands)
        except Exception as e: err = e; time.sleep(1.5)
    print('FAIL', u, err); return None
def grab(tag, b, w, h, rs):
    t = time.time()
    with ThreadPoolExecutor(6) as ex:
        f = {k: ex.submit(warp, u, b, w, h, [1, 2, 3], rs) for k, u in SCENES.items()}
        wc = [ex.submit(warp, WC(la, lo), b, w, h, 1, Resampling.nearest) for la in (54, 57) for lo in (3, 6, 9)]
        for k, v in f.items():
            x = v.result()
            if x is not None and x.any(): cv2.imwrite(f'/tmp/land/{tag}_{k}.png', cv2.cvtColor(np.moveaxis(x, 0, -1), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_PNG_COMPRESSION, 1])
        cls = np.zeros((h, w), np.uint8)
        for v in wc:
            x = v.result(); cls = cls if x is None else np.maximum(cls, x)
        cv2.imwrite(f'/tmp/land/{tag}_cls.png', cls, [cv2.IMWRITE_PNG_COMPRESSION, 1])
    print(tag, w, h, round(time.time() - t), 's', flush=True)
# the map: zoom 10 tiles 493-504 across, 304-315 down
X0, Y1 = mx(-6.6796875), my(58.81374171570782); N = 12288; PX = (mx(-2.4609375) - X0) / N; OV = 256
# the land nearest the camera, in zoom 11 tiles (first x, first y, across, down): the inner Moray Firth, and Thurso
NEAR = {'n0': (997, 618, 8, 6), 'n1': (1002, 609, 5, 5)}
if __name__ == '__main__':
    os.makedirs('/tmp/land', exist_ok=True)
    if 'near' in sys.argv:
        for tag, (x, y, nx, ny) in NEAR.items():
            c0, r0 = (x - 986) * 1024 - OV, (y - 608) * 1024 - OV; w, h = nx * 1024 + 2 * OV, ny * 1024 + 2 * OV; p = PX / 2
            grab(tag, (X0 + c0 * p, Y1 - (r0 + h) * p, X0 + (c0 + w) * p, Y1 - r0 * p), w, h, Resampling.cubic)
    else:
        for qy in (0, 1):
            for qx in (0, 1):
                c0, r0 = qx * 6144 - OV, qy * 6144 - OV; w = h = 6144 + 2 * OV
                grab(f'q{qy}{qx}', (X0 + c0 * PX, Y1 - (r0 + h) * PX, X0 + (c0 + w) * PX, Y1 - r0 * PX), w, h, Resampling.average)
