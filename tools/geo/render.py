"""Top-down pictures of a place, in game metres.

  python3 tools/geo/render.py <id>            -> _refs/<id>/layout.png   clean map for check-in 1 (safe to send)
  python3 tools/geo/render.py <id> --sat      -> _refs/<id>/overlay.png  data drawn over the satellite (local only)
  options: --ids (label building ids for editing place.json), --mpp 0.5, --pad 40

The grid is 10 m, labelled every 50 m in game x / z, so positions can be read straight
off the picture into place.json. Neighbouring places and the legacy Sector 43 map are drawn
in grey for context. Buildings show their floor count ("?" = guessed, needs a photo).
"""
import argparse, glob, json, os, re, sys
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(__file__))
from build_place import load_js_json, PLACES, ROOT

KIND = {'tower': (200, 120, 120), 'midrise': (215, 150, 130), 'lowrise': (225, 180, 150), 'house': (235, 200, 160),
        'shed': (190, 180, 170), 'school': (232, 168, 168), 'commercial': (230, 175, 100), 'clubhouse': (150, 170, 220)}
AREA = {'park': (150, 190, 110), 'grass': (160, 200, 120), 'pitch': (130, 180, 100), 'play': (220, 200, 150),
        'parking': (170, 170, 175), 'plaza': (210, 205, 195), 'scrub': (140, 150, 95), 'water': (90, 170, 220),
        'pool': (90, 190, 230), 'court': (200, 120, 100)}


def font(n):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        if os.path.exists(f): return ImageFont.truetype(f, n)
    return ImageFont.load_default()


def legacy():
    p = os.path.join(ROOT, 'src', 'map', 'data', 'area.js')
    if not os.path.exists(p): return [], []
    s = open(p).read()
    b = json.loads(re.search(r'export const BUILDINGS = (\[.*?\]);', s, re.S).group(1))
    r = json.loads(re.search(r'export const ROADS = (\[.*?\]);', s, re.S).group(1))
    return b, r


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('id'); ap.add_argument('--sat', action='store_true'); ap.add_argument('--ids', action='store_true')
    ap.add_argument('--mpp', type=float, default=0.5); ap.add_argument('--pad', type=float, default=40)
    a = ap.parse_args()
    man = json.load(open(os.path.join(PLACES, a.id, 'place.json')))
    dpath = os.path.join(PLACES, a.id, 'data.js')
    data = load_js_json(dpath) if os.path.exists(dpath) else {'buildings': [], 'roads': [], 'areas': [], 'gates': [], 'walls': [], 'trees': []}
    out = os.path.join(ROOT, '_refs', a.id); os.makedirs(out, exist_ok=True)

    # view: the site plus padding (or everything the place has)
    pts = list(man.get('site') or [])
    for b in data['buildings']: pts += b['p']
    if not pts: sys.exit('nothing to draw: add a site to place.json or build data first')
    x0 = min(p[0] for p in pts) - a.pad; x1 = max(p[0] for p in pts) + a.pad
    z0 = min(p[1] for p in pts) - a.pad; z1 = max(p[1] for p in pts) + a.pad

    if a.sat:
        sj = json.load(open(os.path.join(out, 'sat.json')))
        mpp = sj['mpp']
        full = Image.open(os.path.join(out, 'sat.jpg'))
        crop = (int((x0 - sj['x0']) / mpp), int((z0 - sj['z0']) / mpp), int((x1 - sj['x0']) / mpp), int((z1 - sj['z0']) / mpp))
        img = full.crop(crop).convert('RGB')
        img = Image.blend(img, Image.new('RGB', img.size, (0, 0, 0)), 0.15)
    else:
        mpp = a.mpp
        img = Image.new('RGB', (int((x1 - x0) / mpp), int((z1 - z0) / mpp)), (226, 222, 205))
    d = ImageDraw.Draw(img, 'RGBA')
    P = lambda x, z: ((x - x0) / mpp, (z - z0) / mpp)
    PL = lambda pp: [P(*p) for p in pp]
    f_s, f_m, f_l = font(11), font(14), font(20)
    alpha = 110 if a.sat else 255

    # grid
    gx = int(x0 // 10) * 10
    while gx <= x1:
        major = gx % 50 == 0
        d.line([P(gx, z0), P(gx, z1)], fill=(0, 0, 0, 70 if major else 25), width=1)
        if major: d.text((P(gx, z0)[0] + 2, 2), f'x{gx}', fill=(0, 0, 0, 200), font=f_s)
        gx += 10
    gz = int(z0 // 10) * 10
    while gz <= z1:
        major = gz % 50 == 0
        d.line([P(x0, gz), P(x1, gz)], fill=(0, 0, 0, 70 if major else 25), width=1)
        if major: d.text((2, P(x0, gz)[1] + 2), f'z{gz}', fill=(0, 0, 0, 200), font=f_s)
        gz += 10

    # context: legacy Sector 43 map and other places, grey
    lb, lr = legacy()
    for r in lr:
        if len(r['p']) > 1: d.line(PL(r['p']), fill=(120, 120, 120, 160), width=max(1, int(6 / mpp)))
    for b in lb: d.polygon(PL(b['p']), fill=(170, 170, 170, 120), outline=(90, 90, 90, 200))
    for f in glob.glob(os.path.join(PLACES, '*', 'place.json')):
        m = json.load(open(f))
        if m['id'] == a.id: continue
        if m.get('site'): d.polygon(PL(m['site']), outline=(80, 80, 80, 200))
        od = os.path.join(PLACES, m['id'], 'data.js')
        if os.path.exists(od):
            o = load_js_json(od)
            for r in o['roads']: d.line(PL(r['p']), fill=(120, 120, 120, 160), width=max(1, int(r['w'] * 2 / mpp)))
            for b in o['buildings']: d.polygon(PL(b['p']), fill=(170, 170, 170, 120), outline=(90, 90, 90, 200))

    # this place
    for ar in data['areas']: d.polygon(PL(ar['p']), fill=AREA.get(ar['k'], (200, 200, 200)) + (alpha,), outline=(60, 90, 50, 200))
    for r in data['roads']:
        col = (150, 120, 80, 200) if r.get('dirt') or r['c'] == 'track' else (88, 91, 96, 220 if not a.sat else 150)
        d.line(PL(r['p']), fill=col, width=max(1, int(r['w'] * 2 / mpp)), joint='curve')
    for t in range(0, len(data['trees']), 3):
        x, z, s = data['trees'][t:t + 3]; c = P(x, z); rr = max(1.5, 1.8 * s / mpp)
        d.ellipse([c[0] - rr, c[1] - rr, c[0] + rr, c[1] + rr], fill=(60, 120, 40, 150))
    for b in data['buildings']:
        d.polygon(PL(b['p']), fill=KIND.get(b['k'], (220, 200, 180)) + (alpha,), outline=(70, 30, 30, 255))
    for w in data.get('walls', []): d.line(PL(w['p']), fill=(150, 60, 60, 255), width=3)
    if man.get('site'): d.line(PL(man['site'] + man['site'][:1]), fill=(255, 210, 0, 255), width=3)
    for b in data['buildings']:
        cx = sum(p[0] for p in b['p']) / len(b['p']); cz = sum(p[1] for p in b['p']) / len(b['p'])
        txt = f"{b['f']}{'?' if b.get('guess') else ''}"
        if a.ids: txt += f"\n{b['id']}"
        d.multiline_text(P(cx, cz), txt, fill=(20, 10, 10, 255), font=f_m if not a.ids else f_s, anchor='mm', align='center')
    for g in data['gates']:
        c = P(g['x'], g['z']); d.rectangle([c[0] - 6, c[1] - 6, c[0] + 6, c[1] + 6], fill=(220, 40, 40, 255), outline=(255, 255, 255, 255))
    for name, s in (man.get('spawns') or {}).items():
        c = P(s[0], s[2]); d.ellipse([c[0] - 7, c[1] - 7, c[0] + 7, c[1] + 7], fill=(40, 120, 230, 255), outline=(255, 255, 255, 255))
        d.text((c[0] + 9, c[1] - 8), name, fill=(20, 40, 120, 255), font=f_m)
    for lab in man.get('labels', []):
        d.text(P(lab[1], lab[2]), lab[0], fill=(20, 20, 20, 255), font=f_l, anchor='mm')

    # legend
    d.rectangle([8, img.height - 92, 440, img.height - 8], fill=(255, 255, 255, 220))
    d.text((16, img.height - 86), f"{man.get('name', a.id)}  ·  grid 10 m  ·  north is up, tilted 7° left", fill=(0, 0, 0), font=f_m)
    d.text((16, img.height - 64), 'numbers = floors, ? = guessed   red square = gate   blue = spawn', fill=(0, 0, 0), font=f_s)
    d.text((16, img.height - 46), 'yellow = site boundary   grey = other places / Sector 43', fill=(0, 0, 0), font=f_s)
    d.text((16, img.height - 28), 'Map data: Overture Maps (OSM, Google, Microsoft)' + ('   Imagery: Esri, reference only' if a.sat else ''), fill=(0, 0, 0), font=f_s)
    name = 'overlay.png' if a.sat else 'layout.png'
    img.save(os.path.join(out, name))
    print(f'saved _refs/{a.id}/{name}  {img.width}x{img.height}px')


if __name__ == '__main__':
    main()
