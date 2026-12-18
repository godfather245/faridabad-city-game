"""Step 3 of build-place: a satellite reference image in game coordinates, for tracing only.

Downloads Esri World Imagery tiles over the place's fetched box and resamples them into the
game frame (x east, z south, turned -7.3 degrees), so 1 pixel = --mpp metres and pixel
(0, 0) is game point (x0, z0). Saved to _refs/<id>/ (gitignored). Never commit or ship it.

usage: python3 tools/geo/sat_ref.py <id> [--zoom 19] [--mpp 0.3]
"""
import argparse, io, json, math, os, sys, time, urllib.request
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
import frame

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'


def tile_xy(lon, lat, z):
    n = 2 ** z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def fetch(z, x, y, cache):
    p = os.path.join(cache, f'{z}_{x}_{y}.jpg')
    if os.path.exists(p): return Image.open(p).convert('RGB')
    for attempt in range(4):
        try:
            req = urllib.request.Request(URL.format(z=z, x=x, y=y), headers={'User-Agent': 'ncr-sim-dev/0.1'})
            b = urllib.request.urlopen(req, timeout=30).read()
            open(p, 'wb').write(b)
            return Image.open(io.BytesIO(b)).convert('RGB')
        except Exception as e:
            if attempt == 3:
                print('tile failed', z, x, y, e, file=sys.stderr); return Image.new('RGB', (256, 256), (90, 90, 90))
            time.sleep(2 ** attempt)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('id')
    ap.add_argument('--zoom', type=int, default=19)
    ap.add_argument('--mpp', type=float, default=0.3, help='metres per pixel of the output')
    a = ap.parse_args()
    meta = json.load(open(os.path.join(ROOT, '_cache', 'places', a.id, 'meta.json')))
    lon0, lat0, lon1, lat1 = meta['bbox']
    out = os.path.join(ROOT, '_refs', a.id); os.makedirs(out, exist_ok=True)
    tiles = os.path.join(ROOT, '_cache', 'tiles'); os.makedirs(tiles, exist_ok=True)
    z = a.zoom
    tx0, ty0 = tile_xy(lon0, lat1, z); tx1, ty1 = tile_xy(lon1, lat0, z)
    tx0, ty0, tx1, ty1 = int(tx0), int(ty0), int(tx1), int(ty1)
    n = (tx1 - tx0 + 1) * (ty1 - ty0 + 1)
    print(f'{n} tiles at zoom {z}', flush=True)
    mosaic = Image.new('RGB', ((tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256))
    for i, x in enumerate(range(tx0, tx1 + 1)):
        for y in range(ty0, ty1 + 1):
            mosaic.paste(fetch(z, x, y, tiles), ((x - tx0) * 256, (y - ty0) * 256))
    M = np.asarray(mosaic)
    # game-frame extent of the fetched box
    corners = [frame.to_game(lo, la) for lo in (lon0, lon1) for la in (lat0, lat1)]
    gx0, gx1 = min(c[0] for c in corners), max(c[0] for c in corners)
    gz0, gz1 = min(c[1] for c in corners), max(c[1] for c in corners)
    W, H = int((gx1 - gx0) / a.mpp), int((gz1 - gz0) / a.mpp)
    gx, gz = np.meshgrid(gx0 + (np.arange(W) + 0.5) * a.mpp, gz0 + (np.arange(H) + 0.5) * a.mpp)
    # game -> lon/lat (vectorised inverse of frame.to_game)
    x = gx * frame._C + gz * frame._S; zz = -gx * frame._S + gz * frame._C
    lon = frame.LON0 + x / frame.KX; lat = frame.LAT0 - zz / frame.KY
    nT = 2 ** z
    px = ((lon + 180) / 360 * nT - tx0) * 256
    py = ((1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * nT - ty0) * 256
    ok = (px >= 0) & (py >= 0) & (px < M.shape[1] - 1) & (py < M.shape[0] - 1)
    img = np.zeros((H, W, 3), np.uint8)
    img[ok] = M[py[ok].astype(int), px[ok].astype(int)]
    Image.fromarray(img).save(os.path.join(out, 'sat.jpg'), quality=88)
    json.dump({'x0': gx0, 'z0': gz0, 'x1': gx1, 'z1': gz1, 'mpp': a.mpp, 'zoom': z,
               'note': 'Esri World Imagery, reference for tracing only. Do not commit or ship.'},
              open(os.path.join(out, 'sat.json'), 'w'), indent=1)
    print(f'saved _refs/{a.id}/sat.jpg  {W}x{H}px  game x {gx0:.0f}..{gx1:.0f}  z {gz0:.0f}..{gz1:.0f}')


if __name__ == '__main__':
    main()
