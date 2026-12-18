"""Step 2 of build-place: pull raw map data for a place from Overture Maps (free, open).

Overture merges OpenStreetMap, Google Open Buildings and Microsoft building footprints,
plus roads, land use, water and points of interest. Everything is read anonymously from
Overture's public S3 bucket and cached in _cache/places/<id>/ (gitignored).

usage:
  python3 tools/geo/fetch_place.py <id> --at <lat>,<lon> [--radius 400]
  python3 tools/geo/fetch_place.py <id> --bbox <lon0>,<lat0>,<lon1>,<lat1>
"""
import argparse, json, os, sys, time
import pyarrow.dataset as ds, pyarrow.fs as pfs, pyarrow.compute as pc, pyarrow.parquet as pq

sys.path.insert(0, os.path.dirname(__file__))
import frame

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
THEMES = [('buildings', 'building'), ('transportation', 'segment'), ('base', 'land_use'),
          ('base', 'land'), ('base', 'water'), ('base', 'infrastructure'), ('places', 'place')]


def latest_release(s3):
    sel = pfs.FileSelector('overturemaps-us-west-2/release/')
    rels = sorted(f.path.rsplit('/', 1)[1] for f in s3.get_file_info(sel) if f.type == pfs.FileType.Directory)
    return rels[-1]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('id')
    ap.add_argument('--at', help='centre as "lat,lon" (as Google Maps copies it)')
    ap.add_argument('--radius', type=float, default=400, help='metres around --at (default 400)')
    ap.add_argument('--bbox', help='lon0,lat0,lon1,lat1')
    ap.add_argument('--release', help='Overture release, default: latest')
    a = ap.parse_args()
    if a.bbox:
        x0, y0, x1, y1 = map(float, a.bbox.split(','))
    elif a.at:
        lat, lon = map(float, a.at.split(','))
        x0, y0, x1, y1 = frame.bbox_around(lon, lat, a.radius)
    else:
        ap.error('give --at or --bbox')

    out = os.path.join(ROOT, '_cache', 'places', a.id)
    os.makedirs(out, exist_ok=True)
    s3 = pfs.S3FileSystem(anonymous=True, region='us-west-2')
    rel = a.release or latest_release(s3)
    base = f'overturemaps-us-west-2/release/{rel}'
    # anything that touches the box (not only things fully inside it)
    f = (pc.field('bbox', 'xmax') > x0) & (pc.field('bbox', 'xmin') < x1) & \
        (pc.field('bbox', 'ymax') > y0) & (pc.field('bbox', 'ymin') < y1)
    counts = {}
    for theme, typ in THEMES:
        t0 = time.time()
        for attempt in range(4):
            try:
                d = ds.dataset(f'{base}/theme={theme}/type={typ}', filesystem=s3, format='parquet')
                t = d.to_table(filter=f)
                break
            except Exception as e:  # flaky network: retry with backoff
                if attempt == 3: raise
                print(f'  retry {typ}: {e}', file=sys.stderr); time.sleep(2 ** attempt * 3)
        pq.write_table(t, os.path.join(out, f'{typ}.parquet'))
        counts[typ] = t.num_rows
        print(f'{typ:15s} {t.num_rows:6d} rows  {time.time() - t0:5.1f}s', flush=True)
    meta = {'id': a.id, 'release': rel, 'bbox': [x0, y0, x1, y1], 'counts': counts,
            'fetched': time.strftime('%Y-%m-%d')}
    if a.at:
        meta['at'] = [lat, lon]; meta['radius'] = a.radius
    json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'), indent=1)
    print(f'saved to _cache/places/{a.id}/  (Overture {rel})')


if __name__ == '__main__':
    main()
