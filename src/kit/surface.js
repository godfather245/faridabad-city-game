// Kit: flat things on the ground. Roads and paths as ribbons along polylines, and filled
// areas (parks, parking, plazas, pitches, water). All UVs are in metres so textures line up.
import * as THREE from 'three';
import { M } from '../engine/look.js';
import { Path } from '../engine/path.js';

// heights above the base ground (y = -0.03), lowest first, so layers never fight
export const Y = { patch: -0.012, area: 0.0, road: 0.012, line: 0.018, path: 0.02 };

// flat strip along a polyline between two signed offsets (left positive)
export function ribbon(pts, o0, o1, y, mat) {
  const pos = [], uv = [], idx = [];
  let acc = 0;
  const tu = mat.userData.tile ? mat.userData.tile[0] : 4;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
    const lx = tz, lz = -tx;
    if (i > 0) acc += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    pos.push(p[0] + lx * o0, y, p[1] + lz * o0, p[0] + lx * o1, y, p[1] + lz * o1);
    uv.push(o0 / tu, acc / tu, o1 / tu, acc / tu);
    if (i > 0) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); }
  return g;
}

// filled polygon at height y, UVs in metres / the material's tile size
export function flat(pts, y, mat, holes = []) {
  const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const h of holes) sh.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  const g = new THREE.ShapeGeometry(sh);
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  const [tu, tv] = mat.userData.tile || [4, 4], p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / tu, p.getZ(i) / tv);
  return g;
}

// dashes along a path: pieces of length `on` every `every` metres
export function dashes(path, every, on) {
  const out = [];
  for (let s = 0; s < path.L - on; s += every) { const a = path.at(s), b = path.at(s + on); out.push([[a.x, a.z], [b.x, b.z]]); }
  return out;
}

const AREA_MAT = () => ({ park: M.grass, grass: M.grass, pitch: M.field, play: M.sand, parking: M.asphalt, plaza: M.pavers, scrub: M.scrub, court: M.court, water: M.water, pool: M.water, dirt: M.dirt });
const MAP_KIND = { park: 'grass', grass: 'grass', pitch: 'field', play: 'park', parking: 'road', plaza: 'park', scrub: 'forest', court: 'court', water: 'water', pool: 'water', dirt: 'park' };

// areas: [{k, p, n?}] from place data
export function areas(w, list) {
  const mats = AREA_MAT();
  for (const a of list) {
    const mat = mats[a.k] || M.pavers;
    const wet = a.k === 'water' || a.k === 'pool';
    w.geo(mat, flat(a.p, wet ? 0.05 : Y.area, mat));
    if (a.k === 'parking') parkingBays(w, a.p);
    w.put('map', { k: MAP_KIND[a.k] || 'park', pts: a.p });
    if (a.n) { const b = bbox(a.p); w.zone(a.n, '', b[0], b[1], b[2], b[3], -2, 8, { pri: 2 }); }
  }
}

// white bay lines along the longest edge of a parking area
function parkingBays(w, p) {
  let best = 0, bi = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; bi = i; } }
  const a = p[bi], b = p[(bi + 1) % p.length], tx = (b[0] - a[0]) / best, tz = (b[1] - a[1]) / best;
  // inward normal: towards the polygon's centre
  const c = centroid(p); let nx = -tz, nz = tx; if ((c[0] - a[0]) * nx + (c[1] - a[1]) * nz < 0) { nx = -nx; nz = -nz; }
  for (let s = 1; s < best - 1; s += 2.6) {
    const x = a[0] + tx * s, z = a[1] + tz * s;
    w.geo(M.line, ribbon([[x, z], [x + nx * 5, z + nz * 5]], -0.05, 0.05, Y.line, M.line));
  }
}

// roads: [{c, w (half width), p, n?, dirt?}]
export function roads(w, list) {
  for (const r of list) {
    if (r.p.length < 2) continue;
    const H = r.w, foot = r.c === 'footway' || r.c === 'path' || r.c === 'pedestrian' || r.c === 'steps' || r.c === 'cycleway';
    if (foot) { w.geo(M.pavers, ribbon(r.p, -H, H, Y.path, M.pavers)); w.put('map', { k: 'park', line: r.p, wd: H * 2 }); continue; }
    if (r.dirt || r.c === 'track') { w.geo(M.dirt, ribbon(r.p, -H, H, Y.road, M.dirt)); w.put('map', { k: 'park', line: r.p, wd: H * 2 }); continue; }
    w.geo(M.asphalt, ribbon(r.p, -H, H, Y.road, M.asphalt));
    if (H >= 4) {
      // kerbs and a centre line on bigger roads
      w.geo(M.kerb, ribbon(r.p, H, H + 0.25, 0.1, M.kerb)); w.geo(M.kerb, ribbon(r.p, -H - 0.25, -H, 0.1, M.kerb));
      for (const d of dashes(new Path(r.p), 9, 3)) w.geo(M.line, ribbon(d, -0.07, 0.07, Y.line, M.line));
    }
    w.put('map', { k: 'road', line: r.p, wd: H * 2 });
    if (r.n) {
      const path = new Path(r.p), b = bbox(r.p);
      w.zones.push({ name: r.n, sub: 'Road', x0: b[0] - H, z0: b[1] - H, x1: b[2] + H, z1: b[3] + H, y0: -2, y1: 6, pri: 2, place: w.cur, fn: (x, z) => Math.abs(path.project(x, z).d) <= H });
    }
  }
}

export function bbox(p) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (const [x, z] of p) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  return [x0, z0, x1, z1];
}
export function centroid(p) {
  let a = 0, cx = 0, cz = 0;
  for (let i = 0; i < p.length; i++) {
    const [x0, z0] = p[i], [x1, z1] = p[(i + 1) % p.length], f = x0 * z1 - x1 * z0;
    a += f; cx += (x0 + x1) * f; cz += (z0 + z1) * f;
  }
  if (Math.abs(a) < 1e-6) return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
  return [cx / (3 * a), cz / (3 * a)];
}
export function area(p) { let a = 0; for (let i = 0; i < p.length; i++) { const [x0, z0] = p[i], [x1, z1] = p[(i + 1) % p.length]; a += x0 * z1 - x1 * z0; } return a / 2; }
