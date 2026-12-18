"""Step 3 of build-place (optional): trace tree positions from the satellite reference.

Finds dark, textured green canopy in _refs/<id>/sat.jpg (made by sat_ref.py), keeps it off
buildings and roads, and drops one tree per canopy cell. Writes only positions (x, z, scale)
to _cache/places/<id>/trees.json; build_place.py then bakes them into data.js. No imagery
is stored in the game. Check the result with render.py --sat and tune the thresholds.

usage: python3 tools/geo/trees.py <id> [--cell 4.5] [--dark 115] [--cover 0.45]
"""
import argparse, json, os, sys, random
import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from build_place import load_js_json, PLACES, ROOT


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('id')
    ap.add_argument('--cell', type=float, default=4.5, help='metres between trees in dense canopy')
    ap.add_argument('--dark', type=float, default=115, help='max brightness (0-255) counted as canopy')
    ap.add_argument('--cover', type=float, default=0.45, help='share of a cell that must be canopy')
    a = ap.parse_args()
    ref = os.path.join(ROOT, '_refs', a.id)
    sj = json.load(open(os.path.join(ref, 'sat.json')))
    img = np.asarray(Image.open(os.path.join(ref, 'sat.jpg')).convert('RGB')).astype(np.float32)
    R, G, B = img[..., 0], img[..., 1], img[..., 2]
    bright = (R + G + B) / 3
    exg = 2 * G - R - B
    # local texture: canopy is lumpy, lawns and fields are smooth
    k = 3
    pad = np.pad(bright, k, mode='edge')
    win = np.lib.stride_tricks.sliding_window_view(pad, (2 * k + 1, 2 * k + 1))[:bright.shape[0], :bright.shape[1]]
    tex = win.std(axis=(-1, -2))
    canopy = (exg > 8) & (bright < a.dark) & (bright > 25) & (tex > 6)
    # mask out buildings and roads from the place data
    H, W = canopy.shape; mpp = sj['mpp']
    block = Image.new('L', (W, H), 0); d = ImageDraw.Draw(block)
    P = lambda x, z: ((x - sj['x0']) / mpp, (z - sj['z0']) / mpp)
    dp = os.path.join(PLACES, a.id, 'data.js')
    if os.path.exists(dp):
        data = load_js_json(dp)
        for b in data['buildings']: d.polygon([P(*p) for p in b['p']], fill=255)
        for r in data['roads']: d.line([P(*p) for p in r['p']], fill=255, width=max(1, int((r['w'] * 2 + 1) / mpp)))
    canopy &= np.asarray(block) == 0
    cpx = max(2, int(a.cell / mpp))
    rnd = random.Random(7)
    out = []
    for j in range(0, H - cpx, cpx):
        for i in range(0, W - cpx, cpx):
            c = canopy[j:j + cpx, i:i + cpx].mean()
            if c < a.cover: continue
            x = sj['x0'] + (i + cpx * rnd.uniform(0.25, 0.75)) * mpp
            z = sj['z0'] + (j + cpx * rnd.uniform(0.25, 0.75)) * mpp
            out.append([round(x, 1), round(z, 1), round(0.75 + 0.45 * c + rnd.uniform(-0.1, 0.1), 2)])
    cache = os.path.join(ROOT, '_cache', 'places', a.id)
    json.dump(out, open(os.path.join(cache, 'trees.json'), 'w'))
    print(f'{a.id}: {len(out)} trees -> _cache/places/{a.id}/trees.json (re-run build_place.py to use them)')


if __name__ == '__main__':
    main()
