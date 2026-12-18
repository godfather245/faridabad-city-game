// Kit: buildings from real footprints. Walls are single quads with a generated facade texture
// (one material per look, so a whole society is a handful of draw calls), roofs are flat slabs
// with a parapet and a water tank, towers stand on stilt parking with a lift core.
import * as THREE from 'three';
import { M, sign, rnd } from '../engine/look.js';
import { flat, centroid, area, bbox } from './surface.js';
import { inPoly } from '../engine/geo.js';

// materials whose windows light up at night (main.js turns them up after dark)
export const glowMats = [];

// the look sheet: defaults per building kind, overridden by place.json style.kinds / style.buildings
export const KIND_STYLE = {
  tower:     { wall: '#e8dccb', trim: '#9c6b52', glass: '#3d4b58', frame: '#f2efe8', bay: 3.4, winW: 0.42, winH: 0.45, balcony: 'alt', floorH: 3, ground: 'stilt', roof: '#b8b1a5', tank: true },
  midrise:   { wall: '#eadfcd', trim: '#8f6a55', glass: '#3d4b58', frame: '#f2efe8', bay: 3.4, winW: 0.42, winH: 0.45, balcony: 'alt', floorH: 3, ground: 'stilt', roof: '#b8b1a5', tank: true },
  lowrise:   { wall: '#efe4d2', trim: '#8a6650', glass: '#3e4a52', frame: '#e8e2d6', bay: 3.6, winW: 0.38, winH: 0.42, balcony: 'none', floorH: 3.2, ground: 'plain', roof: '#bdb5a8', tank: true },
  house:     { wall: '#f0e6d4', trim: '#7d5a45', glass: '#3e4a52', frame: '#6b4a36', bay: 3.6, winW: 0.36, winH: 0.42, balcony: 'front', floorH: 3.2, ground: 'plain', roof: '#c2b8a8', tank: true },
  commercial:{ wall: '#e4ddd2', trim: '#4f5d6b', glass: '#5b7489', frame: '#cfd5da', bay: 4.0, winW: 0.8, winH: 0.6, balcony: 'none', floorH: 3.6, ground: 'shops', roof: '#aaa49a', tank: false },
  school:    { wall: '#f2d9d9', trim: '#b05a6a', glass: '#3d4b58', frame: '#ffffff', bay: 3.6, winW: 0.5, winH: 0.45, balcony: 'none', floorH: 4, ground: 'plain', roof: '#bdb5a8', tank: true },
  clubhouse: { wall: '#f3ede2', trim: '#6f7d8c', glass: '#5b7489', frame: '#ffffff', bay: 4.0, winW: 0.7, winH: 0.55, balcony: 'none', floorH: 4, ground: 'plain', roof: '#b3ab9e', tank: false },
  shed:      { wall: '#cfc6b8', trim: '#7d7366', glass: '#4a4f55', frame: '#7d7366', bay: 3.0, winW: 0.3, winH: 0.3, balcony: 'none', floorH: 2.8, ground: 'plain', roof: '#8e8a84', tank: false },
};
const MAP_K = { tower: 'bld2', midrise: 'bld2', lowrise: 'soc', house: 'soc', commercial: 'shop', school: 'bld', clubhouse: 'bld2', shed: 'soc' };

const cache = new Map();
const lambert = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });

// one facade texture: 4 bays by 4 floors so lit windows and balconies vary
export function facadeMat(st) {
  const key = ['f', st.wall, st.trim, st.glass, st.frame, st.bay, st.winW, st.winH, st.balcony, st.floorH].join('|');
  if (cache.has(key)) return cache.get(key);
  const BX = 64, FY = 60, W = BX * 4, H = FY * 4;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const e = document.createElement('canvas'); e.width = W; e.height = H;
  const ge = e.getContext('2d'); ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  g.fillStyle = st.wall; g.fillRect(0, 0, W, H);
  // plaster speckle
  g.globalAlpha = 0.12; for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < 0.5 ? '#000' : '#fff'; g.fillRect(rnd() * W, rnd() * H, 1.5, 1.5); } g.globalAlpha = 1;
  const ww = BX * st.winW, wh = FY * st.winH;
  for (let f = 0; f < 4; f++) for (let b = 0; b < 4; b++) {
    const x = b * BX + (BX - ww) / 2, top = f * FY + FY * 0.2;
    const bal = st.balcony === 'all' || (st.balcony === 'alt' && b % 2 === 0) || (st.balcony === 'front' && b === 1);
    if (bal) {
      // recessed balcony: dark opening down to the slab, railing across the bottom
      const bx = b * BX + BX * 0.12, bw = BX * 0.76;
      g.fillStyle = shade(st.wall, -0.35); g.fillRect(bx, f * FY + FY * 0.14, bw, FY * 0.84);
      g.fillStyle = st.glass; g.fillRect(bx + bw * 0.25, f * FY + FY * 0.22, bw * 0.5, FY * 0.6);
      g.fillStyle = st.trim; g.fillRect(bx - 2, f * FY + FY * 0.62, bw + 4, 4);
      for (let k = bx; k < bx + bw; k += 5) g.fillRect(k, f * FY + FY * 0.62, 1.5, FY * 0.36);
      if (rnd() < 0.4) { g.fillStyle = ['#c0392b', '#2e86c1', '#f1c40f', '#ffffff', '#8e44ad'][Math.floor(rnd() * 5)]; g.fillRect(bx + 4, f * FY + FY * 0.5, bw * 0.3, FY * 0.12); }   // washing on the rail
      if (rnd() < 0.35) { ge.fillStyle = '#ffd9a0'; ge.fillRect(bx + bw * 0.25, f * FY + FY * 0.22, bw * 0.5, FY * 0.4); }
    } else {
      g.fillStyle = st.frame; g.fillRect(x - 2, top - 2, ww + 4, wh + 4);
      g.fillStyle = st.glass; g.fillRect(x, top, ww, wh);
      g.fillStyle = st.frame; g.fillRect(x + ww / 2 - 1, top, 2, wh);
      g.fillStyle = shade(st.wall, -0.18); g.fillRect(x - 4, top + wh + 2, ww + 8, 3);   // sill
      if (rnd() < 0.3) { g.fillStyle = '#d8d8d4'; g.fillRect(x + ww + 3, top + wh * 0.5, 9, 7); }              // AC unit
      if (rnd() < 0.35) { ge.fillStyle = rnd() < 0.5 ? '#ffe2a8' : '#dfe8ff'; ge.fillRect(x, top, ww, wh); }
    }
  }
  // slab lines between floors
  g.fillStyle = st.trim; for (let f = 0; f < 4; f++) g.fillRect(0, f * FY + FY - 3, W, 3);
  const mk = cv => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; };
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, map: mk(c), emissive: 0xffffff, emissiveMap: mk(e), emissiveIntensity: 0 });
  m.userData.tile = [st.bay * 4, st.floorH * 4]; m.userData.cast = true;
  glowMats.push(m); cache.set(key, m);
  return m;
}
function plainMat(col, double = false) {
  const key = 'p' + col + double; if (cache.has(key)) return cache.get(key);
  const m = lambert(col, double ? { side: THREE.DoubleSide } : {}); m.userData.cast = true; m.userData.tile = [3, 3];
  cache.set(key, m); return m;
}
function shade(hex, k) {
  const c = new THREE.Color(hex); if (k < 0) c.multiplyScalar(1 + k); else c.lerp(new THREE.Color(1, 1, 1), k);
  return '#' + c.getHexString();
}

// a flat polygon facing down (ceilings, slab undersides)
function flatDown(pts, y, mat) {
  const g = flat(pts, y, mat), ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, -1, 0);
  return g;
}

// vertical quads along a closed outline from y0 to y1, facing out; UVs in metres
function band(pts, y0, y1, mat) {
  const [tu, tv] = mat.userData.tile || [4, 4], pos = [], uv = [];
  let acc = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length], L = Math.hypot(x1 - x0, z1 - z0);
    pos.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y0, z0, x1, y1, z1, x0, y1, z0);
    const u0 = acc / tu, u1 = (acc + L) / tu, v0 = y0 / tv, v1 = y1 / tv;
    uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    acc += L;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// colliders along an outline: one thin box for axis-aligned edges, a chain of small boxes otherwise
export function edgeColliders(w, pts, y0, y1, closed = true, t = 0.5) {
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length], L = Math.hypot(x1 - x0, z1 - z0);
    if (L < 0.05) continue;
    const ax = Math.abs(z1 - z0) / L < 0.05, az = Math.abs(x1 - x0) / L < 0.05;
    if (ax) { w.solid(Math.min(x0, x1), y0, z0 - t / 2, Math.max(x0, x1), y1, z0 + t / 2); continue; }
    if (az) { w.solid(x0 - t / 2, y0, Math.min(z0, z1), x0 + t / 2, y1, Math.max(z0, z1)); continue; }
    for (let d = 0.3; d < L; d += 0.7) { const x = x0 + (x1 - x0) * d / L, z = z0 + (z1 - z0) * d / L; w.solid(x - 0.35, y0, z - 0.35, x + 0.35, y1, z + 0.35); }
  }
}

// b: {p, f (floors), k (kind), n?}; st: merged style for this building
export function building(w, b, st, placeName = '') {
  let pts = b.p.map(p => [p[0], p[1]]);
  if (area(pts) > 0) pts.reverse();               // walls face outwards
  const fh = st.floorH, H = Math.max(1, b.f) * fh;
  const stilt = st.ground === 'stilt' && b.f >= 4;
  const fac = facadeMat(st), trim = plainMat(st.trim, true), roof = plainMat(st.roof);
  const base = stilt ? fh : 0;
  w.geo(fac, band(pts, base, H, fac));
  w.geo(trim, band(pts, H, H + 0.9, trim));        // parapet
  w.geo(roof, flat(pts, H, roof));
  const [cx, cz] = centroid(pts);
  if (stilt) {
    // open stilt parking: slab above, columns on the outline, a lift core in the middle
    w.geo(M.ceiling, flatDown(pts, fh - 0.02, M.ceiling));
    w.geo(trim, band(pts, fh - 0.5, fh, trim));
    for (let i = 0; i < pts.length; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length], L = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.max(1, Math.round(L / 6));
      for (let k = 0; k < n; k++) {
        const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n;
        w.box(M.concrete, x - 0.25, 0, z - 0.25, x + 0.25, fh - 0.02, z + 0.25, true);
      }
    }
    if (inPoly(pts, cx, cz)) {
      w.box(M.plaster, cx - 2.2, 0, cz - 2.2, cx + 2.2, fh, cz + 2.2, true);
      for (const [dx, dz, r] of [[0, 2.23, 0], [0, -2.23, Math.PI]]) {
        const lift = sign('LIFT', { w: 1.1, h: 0.22, bg: '#3b3f44', fg: '#ffffff' }); lift.position.set(cx + dx, 2.35, cz + dz); lift.rotation.y = r; w.addObj(lift);
        w.box(M.steel, cx - 0.55, 0.05, cz + dz - 0.03, cx + 0.55, 2.1, cz + dz + 0.03);
      }
      w.item({ x: cx, y: 1, z: cz + 2.6, r: 1.6, kind: 'locked', label: 'Call the lift', msg: 'Lift aa rahi hai... 14th floor se. Seedhiyan le lo, jaldi hoga.' });
    }
    w.floor(...bbox(pts), 0.02);
  } else {
    w.geo(plainMat(shade(st.wall, -0.3)), band(pts, 0, 0.6, plainMat(shade(st.wall, -0.3))));   // plinth
    edgeColliders(w, pts, 0, H);
    if (st.ground === 'shops') shopfronts(w, pts, fh);
  }
  if (st.tank && b.f >= 2 && inPoly(pts, cx, cz)) {
    w.box(M.plaster, cx - 1.8, H, cz - 1.4, cx + 1.8, H + 2.8, cz + 1.4);                       // stair head room
    try { w.place('tank', cx + 0.8, H + 2.8, cz); } catch (e) { /* proto missing in tests */ }
  }
  w.put('map', { k: MAP_K[b.k] || 'soc', pts });
  if (b.n) {
    // name painted on the longest wall at first-floor height
    let best = 0, bi = 0;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], c = pts[(i + 1) % pts.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L > best) { best = L; bi = i; } }
    const a = pts[bi], c = pts[(bi + 1) % pts.length], tx = (c[0] - a[0]) / best, tz = (c[1] - a[1]) / best;
    const s = sign(b.n, { w: Math.min(6, best * 0.6), h: 0.8, bg: st.trim, fg: '#ffffff' });
    s.position.set((a[0] + c[0]) / 2 - tz * 0.06, (stilt ? fh : 0) + 1.6, (a[1] + c[1]) / 2 + tx * 0.06);
    s.rotation.y = Math.atan2(-tz, tx); w.addObj(s);
    const bb = bbox(pts);
    w.zones.push({ name: b.n, sub: placeName, x0: bb[0], z0: bb[1], x1: bb[2], z1: bb[3], y0: -2, y1: H + 3, pri: 3, place: w.cur, fn: (x, z) => inPoly(pts, x, z) });
  }
  return { H, pts, stilt };
}

// glass shopfronts and shutters along the ground floor of a commercial building
function shopfronts(w, pts, fh) {
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length], L = Math.hypot(x1 - x0, z1 - z0);
    if (L < 4) continue;
    const tx = (x1 - x0) / L, tz = (z1 - z0) / L, nx = -tz, nz = tx;    // outward (outlines are clockwise here)
    for (let s = 1; s + 3 < L; s += 4) {
      const g = new THREE.PlaneGeometry(3.4, 2.6);
      const m = new THREE.Matrix4().makeRotationY(Math.atan2(nx, nz)).setPosition(x0 + tx * (s + 1.7) + nx * 0.03, 1.4, z0 + tz * (s + 1.7) + nz * 0.03);
      w.geo(M.shutter, g, m);
    }
  }
}
