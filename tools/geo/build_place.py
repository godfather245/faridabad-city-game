"""Steps 3-7 of build-place: turn the raw Overture cache plus the hand-traced place.json into
compact game data (src/places/<id>/data.js) and regenerate the place registry
(src/places/index.js).

usage:
  python3 tools/geo/build_place.py <id>        build one place
  python3 tools/geo/build_place.py --index     only regenerate src/places/index.js

Inputs
  _cache/places/<id>/*.parquet   from fetch_place.py (gitignored)
  _cache/places/<id>/trees.json  from trees.py (optional, gitignored)
  src/places/<id>/place.json     the place's manifest and hand edits (committed)
Outputs
  src/places/<id>/data.js        buildings, roads, areas, gates, trees, POIs in game metres
  src/places/index.js            registry of every place (manifests only, data loads lazily)

All coordinates in place.json are game metres (x east, z south), read off the overlay grid.
"""
import argparse, glob, json, math, os, re, sys
import pyarrow.parquet as pq
from shapely import wkb
from shapely.geometry import Polygon, LineString, Point, box, mapping
import shapely
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
import frame

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PLACES = os.path.join(ROOT, 'src', 'places')

# road classes -> half width in metres (Indian city roads, measured off imagery)
ROAD_HALF = {'motorway': 9, 'trunk': 8, 'primary': 7.6, 'secondary': 6, 'tertiary': 4.5, 'residential': 3.5,
             'living_street': 3, 'unclassified': 3.5, 'service': 2.8, 'unknown': 3, 'track': 1.8,
             'footway': 0.9, 'pedestrian': 2, 'cycleway': 1, 'path': 0.8, 'steps': 0.9}
SKIP_ROADS = {'rail'}


def q(v):  # quantise to 10 cm
    return round(v * 10) / 10


def _tx(c):
    x = (c[:, 0] - frame.LON0) * frame.KX
    z = -(c[:, 1] - frame.LAT0) * frame.KY
    return np.column_stack([x * frame._C - z * frame._S, x * frame._S + z * frame._C])


def to_game_geom(g):
    return shapely.transform(g, _tx)


def ring(poly, tol=0.25):
    p = poly.simplify(tol, preserve_topology=True)
    if p.is_empty or p.geom_type != 'Polygon':
        return None
    pts = [[q(x), q(z)] for x, z in list(p.exterior.coords)[:-1]]
    return pts if len(pts) >= 3 else None


def polys(g):
    if g.geom_type == 'Polygon': return [g]
    if g.geom_type == 'MultiPolygon': return list(g.geoms)
    if g.geom_type == 'GeometryCollection': return [x for x in g.geoms if x.geom_type == 'Polygon']
    return []


def lines(g):
    if g.geom_type == 'LineString': return [g]
    if g.geom_type == 'MultiLineString': return list(g.geoms)
    return []


def short(id_):
    return id_.replace('-', '')[:10]


def guess_floors(area, cls):
    if cls in ('garage', 'shed', 'hut', 'kiosk', 'roof'): return 1
    if area < 60: return 1
    if area < 200: return 2
    if area < 600: return 3
    return 4


def kind_of(floors, area, cls):
    if cls in ('garage', 'shed', 'hut', 'kiosk', 'roof') or area < 40: return 'shed'
    if cls in ('school', 'college', 'university', 'hospital', 'commercial', 'retail', 'office'): return cls if cls in ('school', 'commercial') else 'commercial'
    if floors >= 7: return 'tower'
    if floors >= 4: return 'midrise'
    if area < 260: return 'house'
    return 'lowrise'


def load_js_json(path):
    """data.js and index.js are `export default <json>;` so Python can read them back."""
    s = open(path).read()
    s = s[s.index('{'):s.rindex('}') + 1]
    return json.loads(s)


def legacy_roads():
    """Roads the hand-built Sector 43 map (src/map/data/area.js) already draws."""
    p = os.path.join(ROOT, 'src', 'map', 'data', 'area.js')
    if not os.path.exists(p): return []
    s = open(p).read()
    m = re.search(r'export const ROADS = (\[.*?\]);', s, re.S)
    return [LineString(r['p']) for r in json.loads(m.group(1)) if len(r['p']) >= 2] if m else []


def claimed_roads(me):
    """Overture road ids already owned by another place: each road is drawn by exactly one place."""
    out = {}
    for f in glob.glob(os.path.join(PLACES, '*', 'data.js')):
        pid = os.path.basename(os.path.dirname(f))
        if pid == me: continue
        try:
            for r in load_js_json(f).get('roads', []):
                if r.get('id'): out[r['id']] = pid
        except Exception:
            pass
    return out


def build(pid):
    man_path = os.path.join(PLACES, pid, 'place.json')
    man = json.load(open(man_path))
    cache = os.path.join(ROOT, '_cache', 'places', pid)
    if not os.path.exists(os.path.join(cache, 'building.parquet')):
        sys.exit(f'no cache for {pid}: run fetch_place.py first')
    meta = json.load(open(os.path.join(cache, 'meta.json')))
    ed = man.get('edits', {})
    site = Polygon(man['site']) if man.get('site') else None
    # the place's data area: the site plus a margin for its approach roads, inside the fetched box
    lon0, lat0, lon1, lat1 = meta['bbox']
    fb = Polygon([frame.to_game(lon0, lat0), frame.to_game(lon1, lat0), frame.to_game(lon1, lat1), frame.to_game(lon0, lat1)])
    keep = (site.buffer(man.get('margin', 60)) if site else fb).intersection(fb)
    report = {'warnings': []}

    # ---------------- buildings
    drop = set(ed.get('drop', []))
    floors_ed, kind_ed, name_ed = ed.get('floors', {}), ed.get('kind', {}), ed.get('names', {})
    blds = []
    for r in pq.read_table(os.path.join(cache, 'building.parquet')).to_pylist():
        if r.get('is_underground'): continue
        g = to_game_geom(wkb.loads(r['geometry']))
        for k, p in enumerate(polys(g)):
            c = p.representative_point()
            if not (site.contains(c) if site else keep.contains(c)): continue
            sid = short(r['id']) + (f'.{k}' if k else '')
            if sid in drop: continue
            pts = ring(p)
            if not pts: continue
            area = p.area
            nf = r.get('num_floors') or (round(r['height'] / 3.2) if r.get('height') else None)
            guess = nf is None
            f = int(floors_ed.get(sid, nf or guess_floors(area, r.get('class'))))
            if sid in floors_ed: guess = False
            src = r['sources'][0]['dataset'] if r.get('sources') else '?'
            b = {'id': sid, 'p': pts, 'f': f, 'k': kind_ed.get(sid) or kind_of(f, area, r.get('class')),
                 's': {'OpenStreetMap': 'osm', 'Google Open Buildings': 'g', 'Microsoft ML Buildings': 'ms'}.get(src, 'x')}
            if guess: b['guess'] = 1
            n = name_ed.get(sid) or (r.get('names') or {}).get('primary')
            if n: b['n'] = n
            blds.append(b)
    for i, a in enumerate(ed.get('add', [])):
        b = {'id': a.get('id', f'add{i}'), 'p': [[q(x), q(z)] for x, z in a['p']], 'f': int(a.get('f', 2)),
             'k': a.get('k') or kind_of(a.get('f', 2), Polygon(a['p']).area, None), 's': 'trace'}
        if a.get('n'): b['n'] = a['n']
        blds.append(b)

    # ---------------- roads
    claimed, legacy = claimed_roads(pid), legacy_roads()
    drop_r = set(ed.get('dropRoads', []))
    roads = []
    for r in pq.read_table(os.path.join(cache, 'segment.parquet')).to_pylist():
        if r['subtype'] in SKIP_ROADS: continue
        rid = short(r['id'])
        if rid in drop_r or rid in claimed: continue
        g = to_game_geom(wkb.loads(r['geometry'])).intersection(keep)
        for ln in lines(g):
            if ln.length < 3: continue
            mid = ln.interpolate(0.5, normalized=True)
            if any(l.distance(mid) < 5 for l in legacy): continue      # already drawn by the Sector 43 map
            cls = r['class'] or 'unknown'
            pts = [[q(x), q(z)] for x, z in ln.simplify(0.3).coords]
            o = {'id': rid, 'c': cls, 'w': ROAD_HALF.get(cls, 3), 'p': pts}
            nm = (r.get('names') or {}).get('primary')
            if nm: o['n'] = nm
            if r.get('road_surface') and r['road_surface'][0].get('value') in ('unpaved', 'dirt', 'gravel'): o['dirt'] = 1
            roads.append(o)
    for i, a in enumerate(ed.get('roads', [])):
        roads.append({'id': a.get('id', f'trace{i}'), 'c': a.get('c', 'service'), 'w': a.get('w', ROAD_HALF.get(a.get('c', 'service'), 3)), 'p': a['p'], **({'n': a['n']} if a.get('n') else {})})

    # ---------------- areas: land use, land cover, water, plus traced areas
    areas = []
    LU = {'park': 'park', 'grass': 'grass', 'garden': 'park', 'pitch': 'pitch', 'playground': 'play', 'parking': 'parking',
          'recreation_ground': 'park', 'forest': 'scrub', 'wood': 'scrub', 'scrub': 'scrub', 'meadow': 'grass',
          'swimming_pool': 'pool', 'sports_centre': 'pitch', 'plaza': 'plaza', 'pedestrian': 'plaza'}
    for t in ('land_use', 'land', 'water'):
        for r in pq.read_table(os.path.join(cache, f'{t}.parquet')).to_pylist():
            cls = r.get('class') or r.get('subtype')
            k = 'water' if t == 'water' and cls not in ('swimming_pool',) else LU.get(cls)
            if t == 'water' and cls == 'swimming_pool': k = 'pool'
            if not k: continue
            g = to_game_geom(wkb.loads(r['geometry'])).intersection(keep)
            for p in polys(g):
                if p.area < 20: continue
                pts = ring(p, 0.4)
                if pts: areas.append({'k': k, 'p': pts})
    for a in ed.get('areas', []):
        areas.append({'k': a['k'], 'p': a['p'], **({'n': a['n']} if a.get('n') else {})})

    # ---------------- gates (OSM barrier=gate points) and walls
    gates = []
    for r in pq.read_table(os.path.join(cache, 'infrastructure.parquet')).to_pylist():
        if r.get('class') != 'gate': continue
        g = to_game_geom(wkb.loads(r['geometry']))
        if g.geom_type == 'Point' and keep.contains(g):
            gates.append({'x': q(g.x), 'z': q(g.y), 'osm': 1})
    gates += ed.get('gates', [])

    # ---------------- trees (traced from imagery by trees.py, stored as x, z, scale triples)
    trees = []
    tp = os.path.join(cache, 'trees.json')
    if os.path.exists(tp):
        for x, z, s in json.load(open(tp)):
            if keep.contains(Point(x, z)): trees += [q(x), q(z), round(s, 2)]
    for t in ed.get('trees', []):
        trees += [q(t[0]), q(t[1]), t[2] if len(t) > 2 else 1]

    # ---------------- points of interest (names for labels and signs)
    pois = []
    for r in pq.read_table(os.path.join(cache, 'place.parquet')).to_pylist():
        g = to_game_geom(wkb.loads(r['geometry']))
        n = (r.get('names') or {}).get('primary')
        if n and keep.contains(g) and (r.get('confidence') or 0) > 0.5:
            pois.append({'n': n, 'c': r.get('basic_category') or '', 'x': q(g.x), 'z': q(g.y)})

    data = {'id': pid, 'release': meta['release'], 'buildings': blds, 'roads': roads, 'areas': areas,
            'gates': gates, 'walls': ed.get('walls', []), 'trees': trees, 'pois': pois}
    out = os.path.join(PLACES, pid, 'data.js')
    with open(out, 'w') as fh:
        fh.write(f'// Generated by tools/geo/build_place.py {pid}: do not edit, change place.json and rebuild.\n'
                 f'// Map data: Overture Maps {meta["release"]} (OpenStreetMap contributors ODbL, Google Open Buildings, Microsoft ML Buildings).\n'
                 'export default ' + json.dumps(data, separators=(',', ':'), ensure_ascii=False) + ';\n')
    guessed = sum(1 for b in blds if b.get('guess'))
    size = os.path.getsize(out)
    print(f'{pid}: {len(blds)} buildings ({guessed} with guessed floors), {len(roads)} roads, {len(areas)} areas, '
          f'{len(gates)} gates, {len(trees) // 3} trees, {len(pois)} POIs -> {os.path.relpath(out, ROOT)} ({size / 1024:.0f} KB)')
    if claimed: print(f'  skipped roads owned by other places: {len(claimed)} known')
    return data


def write_index():
    """src/places/index.js: every place's manifest; data and builders load lazily."""
    mans = []
    for f in sorted(glob.glob(os.path.join(PLACES, '*', 'place.json'))):
        m = json.load(open(f))
        m.pop('edits', None)                 # edits are baked into data.js
        pid = m['id']
        m['hasData'] = os.path.exists(os.path.join(PLACES, pid, 'data.js'))
        m['hasBuild'] = os.path.exists(os.path.join(PLACES, pid, 'build.js'))
        if m.get('site'):
            xs = [p[0] for p in m['site']]; zs = [p[1] for p in m['site']]
            m['bounds'] = [min(xs), min(zs), max(xs), max(zs)]
        mans.append(m)
    out = os.path.join(PLACES, 'index.js')
    with open(out, 'w') as fh:
        fh.write('// Generated by tools/geo/build_place.py: the place registry. Edit src/places/<id>/place.json instead.\n'
                 'export default ' + json.dumps({'places': mans}, indent=1, ensure_ascii=False) + ';\n')
    print(f'registry: {len(mans)} places -> src/places/index.js')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('id', nargs='?')
    ap.add_argument('--index', action='store_true')
    a = ap.parse_args()
    if a.id: build(a.id)
    write_index()
