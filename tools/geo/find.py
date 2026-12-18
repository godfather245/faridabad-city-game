"""Find a place by name in the Overture Maps data for the v1 slice (the box in targets.json).

The first run downloads every named place, building, water body and land-use area in the
slice (names and bounding boxes only, no geometry) into _cache/slice/names.parquet; later
runs are instant. Use it to turn a name like "Forespa" into a latitude, longitude and game
x/z that you can confirm with the user (always confirm: names in map data are often wrong
or missing; ask the user for a Google Maps link when nothing sensible comes back).

usage:
  python3 tools/geo/find.py "forespa"
  python3 tools/geo/find.py "omaxe hills" --limit 10
  python3 tools/geo/find.py --missing          # search every target in targets.json whose location is unknown
  python3 tools/geo/find.py --refresh "x"      # download the slice again (new Overture release)
"""
import argparse, difflib, json, os, re, sys, time
import pyarrow.dataset as ds, pyarrow.fs as pfs, pyarrow.compute as pc, pyarrow as pa, pyarrow.parquet as pq

sys.path.insert(0, os.path.dirname(__file__))
import frame
from fetch_place import latest_release

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CACHE = os.path.join(ROOT, '_cache', 'slice', 'names.parquet')
TARGETS = os.path.join(ROOT, 'tools', 'geo', 'targets.json')
SOURCES = [('places', 'place'), ('buildings', 'building'), ('base', 'water'), ('base', 'land_use'), ('base', 'land'), ('base', 'infrastructure')]


def slice_box():
    s = json.load(open(TARGETS))['slice']
    return s['lon'][0], s['lat'][0], s['lon'][1], s['lat'][1]


def download():
    x0, y0, x1, y1 = slice_box()
    s3 = pfs.S3FileSystem(anonymous=True, region='us-west-2')
    rel = latest_release(s3)
    base = f'overturemaps-us-west-2/release/{rel}'
    f = (pc.field('bbox', 'xmax') > x0) & (pc.field('bbox', 'xmin') < x1) & (pc.field('bbox', 'ymax') > y0) & (pc.field('bbox', 'ymin') < y1)
    rows = []
    for theme, typ in SOURCES:
        t0 = time.time()
        d = ds.dataset(f'{base}/theme={theme}/type={typ}', filesystem=s3, format='parquet')
        cols = [c for c in ('id', 'bbox', 'names', 'class', 'subtype', 'categories', 'confidence') if c in d.schema.names]
        for attempt in range(4):
            try:
                t = d.to_table(filter=f, columns=cols); break
            except Exception as e:
                if attempt == 3: raise
                print(f'  retry {typ}: {e}', file=sys.stderr); time.sleep(2 ** attempt * 3)
        n = 0
        for r in t.to_pylist():
            names = r.get('names') or {}
            primary = names.get('primary')
            if not primary: continue                     # unnamed: useless for searching
            alts = [v for v in (names.get('common') or {}).values() if v] if isinstance(names.get('common'), dict) else []
            b = r['bbox']
            rows.append({'name': primary, 'alts': ' | '.join(alts), 'type': typ, 'class': r.get('class') or r.get('subtype') or '',
                         'cat': (r.get('categories') or {}).get('primary') if isinstance(r.get('categories'), dict) else '',
                         'conf': r.get('confidence') or 0.0, 'lon': (b['xmin'] + b['xmax']) / 2, 'lat': (b['ymin'] + b['ymax']) / 2,
                         'w_m': (b['xmax'] - b['xmin']) * frame.KX, 'id': r['id']})
            n += 1
        print(f'{typ:15s} {n:6d} named of {t.num_rows:6d}  {time.time() - t0:5.1f}s', flush=True)
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    pq.write_table(pa.Table.from_pylist(rows), CACHE)
    json.dump({'release': rel, 'box': [x0, y0, x1, y1], 'rows': len(rows), 'fetched': time.strftime('%Y-%m-%d')}, open(CACHE + '.json', 'w'))
    print(f'saved {len(rows)} named features (Overture {rel}) to _cache/slice/')
    return rows


def load(refresh=False):
    if refresh or not os.path.exists(CACHE): return download()
    return pq.read_table(CACHE).to_pylist()


def norm(s): return re.sub(r'[^a-z0-9 ]+', ' ', s.lower()).split()


def score(q, r):
    """1.0 = every word of the query is in the name; otherwise a fuzzy ratio."""
    qt = norm(q)
    best = 0.0
    for text in [r['name']] + [a for a in r['alts'].split(' | ') if a]:
        nt = norm(text)
        if not nt: continue
        joined = ' '.join(nt)
        if all(any(w == t or (len(w) > 3 and w in t) for t in nt) for w in qt): sc = 1.0 + 0.1 * (len(qt) / len(nt))
        else: sc = difflib.SequenceMatcher(None, ' '.join(qt), joined).ratio() * 0.9
        best = max(best, sc)
    return best


def search(rows, q, limit=6, min_score=0.6):
    hits = [(score(q, r), r) for r in rows]
    hits = [h for h in hits if h[0] >= min_score]
    hits.sort(key=lambda h: (-h[0], -h[1]['conf'], -h[1]['w_m']))
    seen, out = set(), []
    for sc, r in hits:                                    # one line per place: the same name often appears several times
        key = (r['name'].lower(), round(r['lat'], 3), round(r['lon'], 3))
        if key in seen: continue
        seen.add(key); out.append((sc, r))
        if len(out) >= limit: break
    return out


def show(q, rows, limit):
    res = search(rows, q, limit)
    print(f'\n"{q}"')
    if not res: print('  nothing close: ask the user for a Google Maps link'); return []
    for sc, r in res:
        x, z = frame.to_game(r['lon'], r['lat'])
        print(f'  {sc:4.2f}  {r["name"][:44]:44s} {r["lat"]:.5f}, {r["lon"]:.5f}  game {x:8.1f}, {z:8.1f}  {r["type"]}/{(r["cat"] or r["class"])[:22]} conf {r["conf"]:.2f}')
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('query', nargs='*')
    ap.add_argument('--limit', type=int, default=6)
    ap.add_argument('--missing', action='store_true', help='search every target whose location is unknown')
    ap.add_argument('--refresh', action='store_true')
    a = ap.parse_args()
    rows = load(a.refresh)
    if a.missing:
        for t in json.load(open(TARGETS))['targets']:
            if t.get('at') is None:
                for q in dict.fromkeys([t['name'], t['id'].replace('-', ' ')]): show(q, rows, a.limit)
    for q in a.query: show(q, rows, a.limit)
    if not a.query and not a.missing: ap.error('give a name, or --missing')


if __name__ == '__main__':
    main()
