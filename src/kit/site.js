// Kit: what goes round and into a society. Boundary walls, the main gate with its name board,
// boom barrier and guard cabin, and simple box rooms (lobby, clubhouse hall) you can walk into.
import * as THREE from 'three';
import { M, sign } from '../engine/look.js';
import { edgeColliders } from './building.js';

const wallCache = new Map();
function wallMat(col) {
  if (!wallCache.has(col)) { const m = new THREE.MeshLambertMaterial({ color: col }); m.userData.cast = true; m.userData.tile = [3, 3]; wallCache.set(col, m); }
  return wallCache.get(col);
}
// a box of size (L, h, t) centred on a segment from a to b, at height y0
function segBox(w, mat, a, b, y0, h, t) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) return;
  const g = new THREE.BoxGeometry(L, h, t);
  const m = new THREE.Matrix4().makeRotationY(-Math.atan2(b[1] - a[1], b[0] - a[0])).setPosition((a[0] + b[0]) / 2, y0 + h / 2, (a[1] + b[1]) / 2);
  w.geo(mat, g, m);
}

// boundary wall along a polyline. o: {h, color, gaps: [{x, z, w}], closed}
export function boundaryWall(w, pts, o = {}) {
  const h = o.h ?? 2.2, mat = wallMat(o.color || '#d8cbb6'), cap = wallMat(o.cap || '#8d6e57');
  const gaps = o.gaps || [];
  const n = o.closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.1) continue;
    const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
    // split the segment where a gate gap crosses it
    const cuts = [];
    for (const g of gaps) {
      const s = (g.x - a[0]) * tx + (g.z - a[1]) * tz, d = Math.abs((g.x - a[0]) * tz - (g.z - a[1]) * tx);
      if (d < 3 && s > -g.w / 2 && s < L + g.w / 2) cuts.push([Math.max(0, s - g.w / 2), Math.min(L, s + g.w / 2)]);
    }
    cuts.sort((p, q) => p[0] - q[0]);
    let cur = 0; const runs = [];
    for (const [c0, c1] of cuts) { if (c0 > cur) runs.push([cur, c0]); cur = Math.max(cur, c1); }
    if (cur < L) runs.push([cur, L]);
    for (const [s0, s1] of runs) {
      const p0 = [a[0] + tx * s0, a[1] + tz * s0], p1 = [a[0] + tx * s1, a[1] + tz * s1];
      segBox(w, mat, p0, p1, 0, h, 0.23);
      segBox(w, cap, p0, p1, h, 0.08, 0.3);
      for (let s = s0; s <= s1 + 0.01; s += 3) {                       // pillars every 3 m
        const x = a[0] + tx * Math.min(s, s1), z = a[1] + tz * Math.min(s, s1);
        w.box(cap, x - 0.2, 0, z - 0.2, x + 0.2, h + 0.15, z + 0.2);
      }
      edgeColliders(w, [p0, p1], 0, h + 0.2, false, 0.3);
    }
  }
  w.put('map', { k: 'park', line: pts.concat(o.closed ? [pts[0]] : []), wd: 0.6 });
}

// the main gate: g {x, z, yaw (direction you walk in), w (width), name, sub, cabin (true/false), color}
export function gate(w, g, placeName = '') {
  const W = g.w || 7, yaw = g.yaw || 0, cx = g.x, cz = g.z;
  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = fz, rz = -fx;          // forward (inwards) and right
  const P = (r, f) => [cx + rx * r + fx * f, cz + rz * r + fz * f];
  const pil = wallMat(g.color || '#b98d6a'), dark = M.darkMetal;
  for (const s of [-1, 1]) {
    const [x, z] = P(s * (W / 2 + 0.5), 0);
    w.box(pil, x - 0.55, 0, z - 0.55, x + 0.55, 4.2, z + 0.55, true);
    w.box(M.white, x - 0.65, 4.2, z - 0.65, x + 0.65, 4.4, z + 0.65);
  }
  // arch beam with the name board on both faces
  segBox(w, pil, P(-W / 2 - 1, 0), P(W / 2 + 1, 0), 4.4, 0.9, 1.0);
  const name = g.name || placeName;
  if (name) for (const side of [-1, 1]) {
    const s = sign(name, { w: Math.min(W + 1, 9), h: 0.75, bg: '#1d2a3a', fg: '#f4d28a', sub: g.sub || null });
    const [x, z] = P(0, side * 0.52); s.position.set(x, 4.85, z); s.rotation.y = yaw + (side < 0 ? Math.PI : 0); w.addObj(s);
  }
  // gate leaves folded open against the pillars, and a boom barrier across the in-lane
  for (const s of [-1, 1]) segBox(w, dark, P(s * W / 2, 0.2), P(s * W / 2, 0.2 + W / 2 - 0.3), 0, 1.9, 0.06);
  segBox(w, M.red, P(-W / 2 + 0.3, -1.2), P(0, -1.2), 1.0, 0.09, 0.09);
  segBox(w, M.white, P(-W / 2 + 0.6, -1.2), P(-W / 2 + 1.2, -1.2), 1.0, 0.1, 0.1);
  w.floor(...rect(P(-W / 2, -4), P(W / 2, 4)), 0.03);
  if (g.cabin !== false) guardCabin(w, P(W / 2 + 2.6, 1.5), yaw);
  w.zones.push({ name: name ? `${name} · Main gate` : 'Main gate', sub: g.sub || placeName, ...rectObj(P(-W / 2 - 4, -6), P(W / 2 + 5, 6)), y0: -2, y1: 6, pri: 4, place: w.cur });
  w.put('map', { k: 'shop', x0: Math.min(...[P(-W / 2 - 1, -0.6), P(W / 2 + 1, 0.6)].map(p => p[0])), x1: Math.max(...[P(-W / 2 - 1, -0.6), P(W / 2 + 1, 0.6)].map(p => p[0])), z0: Math.min(...[P(-W / 2 - 1, -0.6), P(W / 2 + 1, 0.6)].map(p => p[1])), z1: Math.max(...[P(-W / 2 - 1, -0.6), P(W / 2 + 1, 0.6)].map(p => p[1])) });
  return { guard: { ...xz(P(W / 2 + 1.2, -0.8)), yaw: yaw + Math.PI }, inside: xz(P(0, 6)), outside: xz(P(0, -8)) };
}

// small guard cabin, 2.4 m square, door facing the gate lane, chair and desk inside
export function guardCabin(w, [x, z], yaw) {
  const r = room(w, { x0: x - 1.2, z0: z - 1.2, x1: x + 1.2, z1: z + 1.2, y: 0.05, h: 2.6, wall: '#efe6d6', door: { side: 'w', at: 0, w: 0.9 }, windows: true, roof: '#7d5a45' });
  try { w.place('chair', x + 0.3, 0.05, z, -Math.PI / 2); w.place('woodTable', x - 0.4, 0.05, z, 0); } catch (e) { /* no protos in tests */ }
  w.zones.push({ name: 'Guard cabin', sub: 'Main gate', x0: x - 1.2, z0: z - 1.2, x1: x + 1.2, z1: z + 1.2, y0: -1, y1: 3, indoor: true, pri: 5, place: w.cur });
  return r;
}

// an axis-aligned room you can walk into (the frame is turned so most buildings are axis-aligned).
// o: {x0, z0, x1, z1, y (floor), h, wall (colour), floor (material), door: {side: 'n'|'s'|'e'|'w', at (offset from middle), w}, windows, roof}
export function room(w, o) {
  const t = 0.2, y = o.y ?? 0.05, h = o.h ?? 3, top = y + h, mat = wallMat(o.wall || '#f1e8da');
  const fl = o.floor || M.marble;
  w.box(fl, o.x0, y - 0.05, o.z0, o.x1, y, o.z1);
  w.floor(o.x0, o.z0, o.x1, o.z1, y);
  w.box(wallMat(o.roof || '#d9d2c6'), o.x0 - t, top, o.z0 - t, o.x1 + t, top + 0.2, o.z1 + t, true);
  const d = o.door || { side: 's', at: 0, w: 1.0 };
  const win = o.windows ? [{ lo: y + 1.0, hi: y + 2.1 }] : [];
  const sides = { n: ['x', o.z0, o.x0, o.x1], s: ['x', o.z1, o.x0, o.x1], w: ['z', o.x0, o.z0, o.z1], e: ['z', o.x1, o.z0, o.z1] };
  for (const [side, [axis, c, a, b]] of Object.entries(sides)) {
    const ops = [];
    const mid = (a + b) / 2;
    if (side === d.side) ops.push({ a: mid + (d.at || 0) - d.w / 2, b: mid + (d.at || 0) + d.w / 2, lo: y - 1, hi: y + 2.2 });
    if (win.length && side !== d.side && b - a > 2) ops.push({ a: mid - 0.6, b: mid + 0.6, ...win[0] });
    w.wall(mat, axis, c, a - (axis === 'x' ? t / 2 : 0), b + (axis === 'x' ? t / 2 : 0), y, top, t, ops);
    for (const op of ops) if (op.lo > y) {                      // glass in window openings
      if (axis === 'x') w.box(M.glass, op.a, op.lo, c - 0.02, op.b, op.hi, c + 0.02);
      else w.box(M.glass, c - 0.02, op.lo, op.a, c + 0.02, op.hi, op.b);
    }
  }
  w.put('lights', { x: (o.x0 + o.x1) / 2, y: top - 0.3, z: (o.z0 + o.z1) / 2 });
  return o;
}

const xz = p => ({ x: p[0], z: p[1] });
const rect = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
const rectObj = (a, b) => { const r = rect(a, b); return { x0: r[0], z0: r[1], x1: r[2], z1: r[3] }; };
