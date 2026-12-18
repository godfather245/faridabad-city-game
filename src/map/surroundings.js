// Around MVN: Surajkund Road and the service roads, neighbouring buildings (Manav Rachna to the north,
// Aravali International to the south) from real footprints, Aravalli scrub forest from traced tree positions.
import * as THREE from 'three';
import { M, sign, rnd, rr, pick } from '../engine/look.js';
import { Path } from '../engine/path.js';
import { ribbon, dashes, trees as plantTrees } from '../kit/index.js';
export { ribbon };
import { BUILDINGS, ROADS, TREES } from './data/area.js';
import { SITE, GATE } from './mvn.js';

// main road centreline: Surajkund Road from the south (Badkhal side) past the school towards Surajkund
const MAIN = (() => {
  const a = ROADS.filter(r => r.n === 'Surajkund Road');
  const south = a.reduce((m, r) => r.p.some(p => p[1] < -300) ? r : m, null).p;
  const north = a.find(r => r.p[0][0] === -136.5 && r.p[0][1] === 111.8)?.p || [];
  const pts = [...south.filter(p => p[1] > -420), ...north.slice(1).filter(p => p[1] < 420)];
  return pts;
})();
export const ROAD = new Path(MAIN);
ROAD.half = 7.6; ROAD.div = 0.6;
ROAD.lanes = [{ d: 2.35, dir: 1 }, { d: 5.85, dir: 1 }, { d: -2.35, dir: -1 }, { d: -5.85, dir: -1 }];
ROAD.gateS = ROAD.project(GATE.x, GATE.z).s;

function inPoly(poly, x, z) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}

export function buildSurroundings(w, scene) {
  // the base ground is tiled by kit/backdrop.js; leave a hole where the pool basin is
  if (w.pool) { const P = w.pool; w.groundHoles.push({ x0: P.x0, z0: P.z0, x1: P.x1, z1: P.z1 }); }
  mainRoad(w, scene);
  otherRoads(w, scene);
  neighbours(w, scene);
  plantTrees(w, TREES);
  roadside(w, scene);
}

function mainRoad(w, scene) {
  const P = MAIN, H = ROAD.half;
  w.geo(M.asphalt, ribbon(P, -H, H, 0.012, M.asphalt));
  // kerbs, raised divider with shrubs, footpaths
  w.geo(M.kerb, ribbon(P, H, H + 0.3, 0.12, M.kerb)); w.geo(M.kerb, ribbon(P, -H - 0.3, -H, 0.12, M.kerb));
  w.geo(M.pavers, ribbon(P, H + 0.3, H + 2.8, 0.1, M.pavers)); w.geo(M.pavers, ribbon(P, -H - 2.8, -H - 0.3, 0.1, M.pavers));
  w.geo(M.kerb, ribbon(P, -ROAD.div, ROAD.div, 0.35, M.kerb)); w.geo(M.grass, ribbon(P, -ROAD.div + 0.1, ROAD.div - 0.1, 0.37, M.grass));
  // dashed lane lines and edge lines
  for (const off of [4.1, -4.1]) for (const d of dashes(ROAD, 9, 3)) w.geo(M.line, ribbon(d, off - 0.07, off + 0.07, 0.016, M.line));
  for (const off of [H - 0.35, -H + 0.35]) w.geo(M.line, ribbon(P, off - 0.06, off + 0.06, 0.016, M.line));
  // zebra crossing at the school gate
  const gs = ROAD.gateS;
  for (let k = -H + 0.4; k < H - 0.4; k += 1.0) {
    if (Math.abs(k) < ROAD.div + 0.2) continue;
    const pts = [[0, 0], [0, 0]].map((_, i) => { const o = ROAD.at(gs - 3 + i * 6); return [o.x + o.lx * k, o.z + o.lz * k]; });
    w.geo(M.line, ribbon(pts, -0.25, 0.25, 0.018, M.line));
  }
  // street lights on the divider, shrubs between
  for (let s = 10; s < ROAD.L; s += 32) {
    const o = ROAD.at(s), rot = Math.atan2(-o.tz, o.tx);
    w.place('streetLight', o.x, 0.35, o.z, rot + Math.PI / 2); w.place('streetLight', o.x, 0.35, o.z, rot - Math.PI / 2);
    w.lamps.push({ x: o.x + o.lx * 1.7, z: o.z + o.lz * 1.7 }, { x: o.x - o.lx * 1.7, z: o.z - o.lz * 1.7 });
    for (let k = 4; k < 30; k += 4) { const b = ROAD.at(s + k); w.place('bush', b.x, 0.35, b.z, 0, null, 0.5); }
  }
  // the road as a zone (diagonal): tested by distance
  const zr = (name, sub, d0, d1, pri) => { const z = { name, sub, x0: -600, x1: 600, z0: -600, z1: 600, y0: -2, y1: 20, pri, fn: (x, zz) => { const p = ROAD.project(x, zz); return p.s > 1 && p.s < ROAD.L - 1 && p.d >= d0 && p.d <= d1; } }; w.zones.push(z); };
  zr('Surajkund Road', 'Main road · Faridabad', -H, H, 3);
  zr('Footpath', 'Surajkund Road · school side', H, H + 3, 3);
  zr('Footpath', 'Surajkund Road · Aravalli side', -H - 3, -H, 3);
  w.map.push({ k: 'road', line: P, wd: H * 2 });
}

function otherRoads(w, scene) {
  for (const r of ROADS) {
    if (r.n === 'Surajkund Road' || r.p.length < 2) continue;
    // campus-internal paths are built by hand in mvn.js
    let inside = 0; for (let i = 1; i < r.p.length; i++) if (inPoly(SITE, (r.p[i][0] + r.p[i - 1][0]) / 2, (r.p[i][1] + r.p[i - 1][1]) / 2)) inside++;
    if (inside / (r.p.length - 1) > 0.4) continue;
    const kind = r.c;
    if (kind === 'footway') { w.geo(M.pavers, ribbon(r.p, -0.8, 0.8, 0.02, M.pavers)); continue; }
    if (kind === 'track') { w.geo(M.dirt, ribbon(r.p, -1.6, 1.6, 0.008, M.dirt)); w.map.push({ k: 'park', line: r.p, wd: 3 }); continue; }
    const half = kind === 'tertiary' ? 4 : kind === 'residential' ? 3.5 : 3;
    w.geo(M.asphalt, ribbon(r.p, -half, half, 0.01, M.asphalt));
    w.map.push({ k: 'road', line: r.p, wd: half * 2 });
  }
}

// ---------------------------------------------------------------- neighbouring buildings (real footprints)
function neighbours(w, scene) {
  for (const b of BUILDINGS) {
    let pts = b.p;
    // make the outline counter-clockwise seen from above (x east, z south)
    let area = 0; for (let i = 0; i < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length]; area += x0 * z1 - x1 * z0; }
    if (area < 0) pts = [...pts].reverse();
    const A = Math.abs(area) / 2, H = b.f * 3.4 + 0.4;
    const mat = b.c === 'college' || A > 900 ? M.facade : A < 110 ? M.house : (rnd() < 0.5 ? M.flats2 : M.flats);
    const [tu, tv] = mat.userData.tile || [4, 4];
    const pos = [], uv = [];
    let acc = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length], L = Math.hypot(x1 - x0, z1 - z0);
      // quad facing outwards
      pos.push(x0, 0, z0, x1, 0, z1, x1, H, z1, x0, 0, z0, x1, H, z1, x0, H, z0);
      uv.push(acc / tu, 0, (acc + L) / tu, 0, (acc + L) / tu, H / tv, acc / tu, 0, (acc + L) / tu, H / tv, acc / tu, H / tv);
      acc += L;
      for (let d = 0.4; d < L; d += 0.8) { const x = x0 + (x1 - x0) * d / L, z = z0 + (z1 - z0) * d / L; w.solid(x - 0.4, 0, z - 0.4, x + 0.4, H, z + 0.4); }
    }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    wg.computeVertexNormals();
    // flip if the first face points inwards
    const n = wg.attributes.normal, cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const mx = (pts[0][0] + pts[1 % pts.length][0]) / 2 - cx, mz = (pts[0][1] + pts[1 % pts.length][1]) / 2 - cz;
    if (n.getX(0) * mx + n.getZ(0) * mz < 0) { const a = wg.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; } const u = wg.attributes.uv.array; for (let i = 0; i < u.length; i += 6) for (let k = 0; k < 2; k++) { const t = u[i + 2 + k]; u[i + 2 + k] = u[i + 4 + k]; u[i + 4 + k] = t; } wg.computeVertexNormals(); }
    w.geo(mat, wg);
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    const roof = new THREE.ShapeGeometry(shape); roof.rotateX(-Math.PI / 2); roof.translate(0, H, 0);
    w.geo(M.concrete, roof);
    const bx = pts.map(p => p[0]), bz = pts.map(p => p[1]);
    if (b.n) {
      w.zone(b.n, 'Manav Rachna campus', Math.min(...bx), Math.min(...bz), Math.max(...bx), Math.max(...bz), -1, H + 2, { pri: 2 });
    }
    w.map.push({ k: b.c === 'college' || A > 900 ? 'bld2' : 'soc', pts });
    if (A > 400 && H > 7 && rnd() < 0.5) { w.place('tank', cx + rr(-2, 2), H, cz + rr(-2, 2)); }
  }
  // the two big neighbours, as areas
  w.zone('Manav Rachna University', 'Aravali Hills · Sector 43', -150, -480, 320, -95, -2, 40, { pri: 0 });
  w.zone('Aravali International School', 'Sector 43 · Faridabad', -90, 88, 140, 300, -2, 40, { pri: 0 });
  w.zone('Aravalli scrub forest', 'Faridabad', -600, -600, 600, 600, -5, 99, { pri: -3 });
}

// ---------------------------------------------------------------- road side: autos at the gate, a chai stall across the road, a bus stop
function roadside(w, scene) {
  const g = ROAD.at(ROAD.gateS);
  const put = (s, d) => { const o = ROAD.at(s); return { x: o.x + o.lx * d, z: o.z + o.lz * d, rot: Math.atan2(-o.tz, o.tx) }; };
  // chai stall on the far footpath, opposite the gate
  const c = put(ROAD.gateS + 14, -ROAD.half - 4.2);
  const st = new THREE.Group(); st.position.set(c.x, 0, c.z); st.rotation.y = c.rot; scene.add(st);
  const add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; st.add(o); return o; };
  add(new THREE.BoxGeometry(2.4, 1.0, 1.0), M.woodDark, 0, 0.5, 0); add(new THREE.BoxGeometry(3.2, 0.08, 2.4), M.tarp, 0, 2.4, 0);
  for (const [x, z] of [[-1.5, -1.1], [1.5, -1.1], [-1.5, 1.1], [1.5, 1.1]]) add(new THREE.BoxGeometry(0.06, 2.4, 0.06), M.darkMetal, x, 1.2, z);
  add(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 10), M.steel, 0.6, 1.15, 0);
  const s = sign('Sharma Tea Stall', { w: 2.6, h: 0.45, bg: '#f2c200', fg: '#7a1f2b', sub: 'चाय · बन मस्का · मैगी' }); s.position.set(0, 2.05, 1.22); st.add(s);
  const s2 = s.clone(); s2.position.set(0, 2.05, -1.22); s2.rotation.y = Math.PI; st.add(s2);
  w.solid(c.x - 1.4, 0, c.z - 0.8, c.x + 1.4, 1.1, c.z + 0.8);
  w.item({ x: c.x, y: 1, z: c.z, r: 2.4, label: 'Buy a cutting chai (₹10)', kind: 'chai' });
  w.chaiSpot = put(ROAD.gateS + 14, -ROAD.half - 5.2);
  w.zone('Sharma Tea Stall', 'Opposite the MVN gate', c.x - 4, c.z - 4, c.x + 4, c.z + 4, -1, 5, { pri: 4 });
  // autos waiting on the school side near the gate
  w.autoStand = [];
  for (let i = 0; i < 3; i++) w.autoStand.push(put(ROAD.gateS - 12 - i * 3.6, ROAD.half + 1.6));
  // bus stop shelter
  const b = put(ROAD.gateS - 26, ROAD.half + 1.6);
  const bs = new THREE.Group(); bs.position.set(b.x, 0, b.z); bs.rotation.y = b.rot; scene.add(bs);
  const bb = (W, H, D, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), m); o.position.set(x, y, z); o.castShadow = true; bs.add(o); };
  bb(4, 0.08, 1.6, 0, 2.6, 0.2, M.tarp); bb(4, 2.4, 0.05, 0, 1.3, 0.95, M.glass); bb(3.6, 0.06, 0.5, 0, 0.5, 0.65, M.steel);
  for (const x of [-1.9, 1.9]) bb(0.08, 2.6, 0.08, x, 1.3, 0.9, M.darkMetal);
  const bsn = sign('MVN Bus Stop', { w: 2, h: 0.35, bg: '#1f4f7a' }); bsn.position.set(0, 2.85, 0.2); bsn.rotation.y = Math.PI; bs.add(bsn);
  w.zone('Bus stop', 'Surajkund Road · MVN', b.x - 3, b.z - 3, b.x + 3, b.z + 3, -1, 4, { pri: 4 });
}
