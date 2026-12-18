// MVN Aravali Hills, built to scale from the real building outline (OpenStreetMap) and aerial tracing.
// Frame: metres, x east, z south, y up, turned 7.3° so the building is axis-aligned.
// Origin 77.28232 E, 28.44777 N. Main road (Surajkund Road) runs along the west side.
// The main building is G+3 with two courtyards: the junior side (north, covered) and the
// senior side (south, open, badminton). Reception sits between them, entered from the west porch.
import * as THREE from 'three';
import { M, sign, rnd, rr, pick } from '../engine/look.js';
import { G, FH, SL, NF, yF, rooms, FLOOR, label, NICE, HINDI, glassPane, doorLeaf, tube, noticeBoard, furnish, officeDoor, busParked } from './rooms.js';
export { G, FH, SL, NF, yF, rooms };

export const CY = { x0: -31, x1: -13, z0: 15.8, z1: 50.9 };     // senior courtyard (open)
export const JCY = { x0: -31.5, x1: -13.7, z0: -32.5, z1: -9.4 }; // junior courtyard (covered)
export const SITE = [[-105.5, 80.4], [116, 63.4], [103.5, -86.2], [65.7, -81.8], [-77.2, -69.3]];
export const ENTRANCE = { x: -53.8, z: 2.85 };
const WT = 0.3;

// closed junior wing (modelled as a shell, not enterable)
const SOLIDS = [
  { x0: -43.5, x1: -0.3, z0: -45.3, z1: -32.5 }, { x0: -43.5, x1: -31.5, z0: -32.5, z1: -8.2 },
  { x0: -13.7, x1: -0.3, z0: -32.5, z1: -6.4 }, { x0: -34, x1: -13.7, z0: -9.4, z1: -6.4 },
  { x0: -53.8, x1: -43.3, z0: -40.3, z1: -31.7 }, { x0: -53.8, x1: -43.6, z0: -16.8, z1: -8.2 },
  { x0: -0.3, x1: 8.4, z0: -39.8, z1: -30.3 }, { x0: -0.3, x1: 8.3, z0: -17.6, z1: -7.2 },
].map(s => ({ ...s, kind: 'solid' }));
const COURTS = [{ ...CY, kind: 'court' }];

// room types per floor (ground, 1st, 2nd, 3rd)
const TYPE = {
  WS1: ['canteen', 'physics', 'laptop', 'class'], WS2: ['medical', 'class', 'class', 'class'], WS3: ['library', 'chemistry', 'class', 'class'],
  WS4: ['sports', 'class', 'class', 'class'], S1: ['class', 'class', 'class', 'class'], S2: ['class', 'class', 'class', 'class'],
  ES1: ['music', 'biology', 'computer', 'class'], ES2: [null, 'class', 'class', 'class'], ES3: ['art', 'computer', 'class', 'class'], ES4: ['class', 'class', 'class', 'class'],
  AUD: [null, 'auditorium', 'activity', 'activity'],
};
const GRADE = ['XII', 'XI', 'X', 'IX'];

function plan(n) {
  const C = (id, x0, x1, z0, z1, o = {}) => ({ id, kind: 'corr', x0, x1, z0, z1, ...o });
  const R = (id, x0, x1, z0, z1, type, o = {}) => ({ id, kind: 'room', x0, x1, z0, z1, type, ...o });
  const S = [
    C('GN', -34, -13, 12.8, 15.8), C('GW', -34, -31, 15.8, 53.9), C('GE', -13, -10, 12.8, 53.9), C('GS', -31, -13, 50.9, 53.9),
    R('WS1', -53.8, -34, 15.8, 22.9, TYPE.WS1[n]),
    { id: 'STW', kind: 'stair', x0: -43.5, x1: -34, z0: 22.9, z1: 29.9, entry: 'e' },
    R('WS2', -43.5, -34, 29.9, 36.9, TYPE.WS2[n]), R('WS3', -53.9, -34, 36.9, 46.9, TYPE.WS3[n]), R('WS4', -44.5, -34, 46.9, 53.9, TYPE.WS4[n]),
    R('SW', -44.5, -31, 53.9, 63.2, 'washG'), R('S1', -31, -22, 53.9, 63.2, TYPE.S1[n]), R('S2', -22, -13, 53.9, 63.2, TYPE.S2[n]), R('SE', -13, -0.4, 53.9, 63.2, 'washB'),
    R('ES4', -10, -0.4, 46.8, 53.9, TYPE.ES4[n]), R('ES3', -10, 8.1, 37.5, 46.8, TYPE.ES3[n]),
    n === 0 ? C('PASS', -10, -0.3, 31.5, 37.5, { exit: 'e', name: 'East passage', sub: 'To the playgrounds' }) : R('ES2', -10, -0.3, 31.5, 37.5, TYPE.ES2[n]),
    { id: 'STE', kind: 'stair', x0: -10, x1: -0.3, z0: 24.5, z1: 31.5, entry: 'w' },
    R('ES1', -10, 8.7, 15.3, 24.5, TYPE.ES1[n]), R('ES0', -10, 1.5, 12.8, 15.3, 'store'),
  ];
  if (n === 0) S.push(
    C('FOY', -53.8, -34, -2.7, 8.4, { name: 'Reception', sub: 'Main building · foyer', marble: true, entrance: true }),
    C('HALL', -34, -13, -6.4, 12.8, { name: 'Main Hall', sub: 'Reception block', marble: true }),
    R('PRIN', -45.1, -34, 8.4, 15.8, 'principal', { doorTo: 'HALL' }), R('VP', -43.9, -34, -8.2, -2.7, 'vp', { doorTo: 'HALL' }),
    R('ADM', -13, 1.5, -6.4, 2.8, 'admin', { doorTo: 'HALL' }), R('STF', -13, 1.5, 2.8, 12.8, 'staff', { doorTo: 'HALL' }));
  else S.push(
    R('MP', -45.1, -34, 8.4, 15.8, 'class'), R('AUD', -34, -13, -6.4, 12.8, TYPE.AUD[n]),
    R('MW', -53.8, -34, -2.7, 8.4, n === 1 ? 'conference' : 'class', { doorTo: 'AUD' }), R('MV', -43.9, -34, -8.2, -2.7, 'store', { doorTo: 'AUD' }),
    R('ME1', -13, 1.5, -6.4, 2.8, 'class', { doorTo: 'AUD' }), R('ME2', -13, 1.5, 2.8, 12.8, 'class'));
  S.forEach((s, i) => s.idx = i);
  return S;
}

const inside = (o, x, z) => x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1;
function whatAt(S, self, x, z) {
  for (const o of S) if (o !== self && inside(o, x, z)) return o;
  for (const o of COURTS) if (inside(o, x, z)) return o;
  for (const o of SOLIDS) if (inside(o, x, z)) return o;
  return { kind: 'out' };
}
// split each side of a space into intervals by what lies across it
function edges(S, s) {
  const xs = new Set(), zs = new Set();
  for (const o of [...S, ...COURTS, ...SOLIDS]) { xs.add(o.x0); xs.add(o.x1); zs.add(o.z0); zs.add(o.z1); }
  const out = [];
  for (const side of ['n', 's', 'w', 'e']) {
    const axis = side === 'n' || side === 's' ? 'x' : 'z';
    const c = side === 'n' ? s.z0 : side === 's' ? s.z1 : side === 'w' ? s.x0 : s.x1;
    const dir = side === 'n' || side === 'w' ? -1 : 1;
    const a = axis === 'x' ? s.x0 : s.z0, b = axis === 'x' ? s.x1 : s.z1;
    const cuts = [a, b, ...[...(axis === 'x' ? xs : zs)].filter(v => v > a + 0.05 && v < b - 0.05)].sort((p, q) => p - q);
    const ivs = [];
    for (let i = 0; i < cuts.length - 1; i++) {
      const p = cuts[i], q = cuts[i + 1], m = (p + q) / 2;
      const nb = axis === 'x' ? whatAt(S, s, m, c + dir * 0.15) : whatAt(S, s, c + dir * 0.15, m);
      const last = ivs[ivs.length - 1];
      if (last && last.nb === nb) last.q = q; else ivs.push({ p, q, nb });
    }
    out.push({ side, axis, c, dir, ivs });
  }
  return out;
}

// ------------------------------------------------------------------ build
export function buildCampus(w, scene) {
  w.rooms = rooms; w.doorsList = [];
  for (let n = 0; n < NF; n++) buildFloor(w, scene, n);
  roof(w, scene);
  juniorShell(w, scene);
  frontage(w, scene);
  reception(w, scene);
  courtyard(w, scene);
  grounds(w, scene);
  w.zone('MVN Aravali Hills', 'School campus', -106, -87, 117, 81, -5, 60, { pri: -1 });
}

function buildFloor(w, scene, n) {
  const S = plan(n), y = yF(n), top = y + FH - SL;
  const marble = s => s.marble ? M.marble : M.tile;
  // ---- floors and slabs
  for (const s of S) {
    if (s.kind === 'stair') continue;
    if (n === 0) { w.box(M.stone, s.x0, 0, s.z0, s.x1, G - 0.02, s.z1); w.box(marble(s), s.x0, G - 0.02, s.z0, s.x1, G + 0.004, s.z1); }
    else { w.box(M.slab, s.x0, y - SL, s.z0, s.x1, y - 0.02, s.z1); w.box(marble(s), s.x0, y - 0.02, s.z0, s.x1, y, s.z1); }
    w.floor(s.x0, s.z0, s.x1, s.z1, y);
    if (n === 0) w.map.push({ k: 'bld', x0: s.x0, z0: s.z0, x1: s.x1, z1: s.z1 });
  }
  // ---- names: classes get grade + section in plan order
  let sec = 0;
  for (const s of S) if (s.kind === 'room') {
    s.name = s.type === 'class' ? `${GRADE[n]}-${String.fromCharCode(65 + sec++)}` : (NICE[s.type] || s.type);
    s.wing = s.id.startsWith('M') || ['PRIN', 'VP', 'ADM', 'STF', 'AUD'].includes(s.id) ? 'Main block' : 'Senior Wing';
  }
  // ---- choose a door for each room: the longest stretch onto a corridor (or its named room)
  for (const s of S) {
    s.E = edges(S, s);
    if (s.kind !== 'room') continue;
    let best = null;
    for (const e of s.E) for (const iv of e.ivs) {
      const ok = iv.nb.kind === 'corr' || (s.doorTo && iv.nb.id === s.doorTo);
      if (ok && iv.q - iv.p >= 1.8 && (!best || iv.q - iv.p > best.iv.q - best.iv.p)) best = { e, iv };
    }
    if (!best) continue;
    const a = best.iv.p + 0.55;
    s.door = best.e.side; s.doorSpan = [a, a + 1.2]; s.doorLine = { axis: best.e.axis, c: best.e.c };
    s.board = best.e.axis === 'x' ? 'w' : 'n';
    if (s.type === 'principal' || s.type === 'vp') s.board = s.door === 'e' ? 's' : s.board;
    w.doorsList.push({ axis: best.e.axis, c: best.e.c, a, b: a + 1.2, y, room: s });
  }
  const doorOps = (axis, c, p, q) => w.doorsList.filter(d => d.y === y && d.axis === axis && Math.abs(d.c - c) < 0.01 && d.b > p && d.a < q).map(d => ({ a: d.a, b: d.b, lo: y, hi: y + 2.35, door: d.room }));
  // ---- walls
  for (const s of S) for (const e of s.E) for (const iv of e.ivs) {
    const nb = iv.nb, L = iv.q - iv.p, { axis, c, dir } = e;
    const exterior = nb.kind === 'out';
    if (s.kind === 'corr') {
      if (exterior) {
        const ops = [];
        if (s.entrance && e.side === 'w') ops.push({ a: ENTRANCE.z - 2.5, b: ENTRANCE.z + 2.5, lo: y, hi: y + 3.2, entrance: true });
        else if (s.exit === e.side) ops.push({ a: (iv.p + iv.q) / 2 - 1.6, b: (iv.p + iv.q) / 2 + 1.6, lo: y, hi: y + 3, exit: true });
        else for (const o of windows(iv.p, iv.q, y + 1.0, y + 2.7, 3.2)) ops.push(o);
        extWall(w, axis, c, dir, iv.p, iv.q, y, top, n, ops);
      } else if (nb.kind === 'court') courtEdge(w, scene, axis, c, dir, iv.p, iv.q, n);
      else if (nb.kind === 'solid') {
        const ops = s.id === 'HALL' && e.side === 'n' ? [{ a: -24.2, b: -21.8, lo: y, hi: y + 2.5 }] : [];
        inWall(w, axis, c - dir * 0.15, iv.p, iv.q, y, top, 0.3, ops, M.plasterIn);
        if (ops.length) lockedDoor(w, scene, axis, c - dir * 0.15, ops[0].a, ops[0].b, y, -dir, 'JUNIOR WING', 'Nursery – VIII', 'Junior wing sirf chhote bachchon ke liye hai. Entry band hai, beta.');
      }
      continue;
    }
    // rooms and stairs
    if (exterior || nb.kind === 'court') {
      const ops = s.kind === 'stair' ? windows(iv.p, iv.q, y + 1.6, y + 3.4, 3) : (e.side === s.board && s.type !== 'library') ? [] : windows(iv.p, iv.q, y + 0.9, y + 2.6, 3.4);
      extWall(w, axis, c, dir, iv.p, iv.q, y, top, n, ops);
    } else if (nb.kind === 'solid') inWall(w, axis, c - dir * 0.15, iv.p, iv.q, y, top, 0.3, [], M.plasterIn);
    else if (nb.kind === 'corr') {
      if (s.kind === 'stair' && e.side === (s.entry === 'e' ? 'e' : 'w')) continue; // open onto the gallery
      const ops = doorOps(axis, c, iv.p, iv.q);
      const plain = s.kind === 'stair' || s.type === 'store' || s.type.startsWith('wash');
      if (!plain && L > 6) { const m = (iv.p + iv.q) / 2 + 0.6; if (!ops.some(o => o.b > m - 1.6 && o.a < m + 1.6)) ops.push({ a: m - 1.4, b: m + 1.4, lo: y + 1.2, hi: y + 2.4 }); }
      inWall(w, axis, c, iv.p, iv.q, y, top, 0.25, ops, M.plasterIn);
      for (const o of ops) if (o.lo > y) glassPane(w, axis, c, o);
    } else if (nb.kind === 'room' || nb.kind === 'stair') {
      if (nb.idx < s.idx) continue; // shared wall, built once
      const ops = doorOps(axis, c, iv.p, iv.q);
      inWall(w, axis, c, iv.p, iv.q, y, top, 0.2, ops, M.plasterIn);
    }
  }
  // door leaves and plates
  for (const d of w.doorsList.filter(d => d.y === y)) {
    const r = d.room, o = { a: d.a, b: d.b, lo: y };
    if (r.type === 'store') lockedDoor(w, scene, d.axis, d.c, d.a, d.b, y, r.door === 'n' || r.door === 'w' ? -1 : 1, 'STORE', null, 'Store room. Locked hai.');
    else if (r.type === 'principal' || r.type === 'vp') officeDoor(w, scene, d.axis, d.c, d.a, d.b, y, r.door === 'n' || r.door === 'w' ? -1 : 1, r.type === 'principal' ? 'Principal' : 'Vice Principal', r.type === 'principal' ? 'प्रधानाचार्य' : 'उप-प्रधानाचार्य');
    else doorLeaf(w, scene, d.axis, d.c, o, r);
  }
  // ---- rooms: register and furnish
  for (const s of S) {
    if (s.kind === 'room' && s.door) {
      const r = { type: s.type, name: s.name, x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1, y, n, door: s.door, board: s.board, doorSpan: s.doorSpan, wing: s.wing, id: s.id };
      rooms.push(r);
      if (!['principal', 'vp', 'store'].includes(s.type)) furnish(w, scene, r);
      else if (s.type === 'store') w.box(M.plasterIn, s.x0 + 0.3, y, s.z0 + 0.3, s.x1 - 0.3, y + 2.2, s.z1 - 0.3, true);
    }
    if (s.kind === 'stair') stair(w, scene, s, n);
    if (s.kind === 'corr') {
      if (s.name) w.zone(s.name, s.sub || FLOOR[n], s.x0, s.z0, s.x1, s.z1, y - 0.5, y + FH - 0.5, { pri: 3, indoor: true });
      else w.zone('Senior Wing', FLOOR[n] + ' · gallery', s.x0, s.z0, s.x1, s.z1, y - 0.5, y + FH - 0.5, { pri: 2, indoor: true });
      const along = s.x1 - s.x0 > s.z1 - s.z0 ? 'x' : 'z', L = along === 'x' ? s.x1 - s.x0 : s.z1 - s.z0;
      for (let k = 0.5; k < L / 6; k++) {
        const x = along === 'x' ? s.x0 + k * 6 : (s.x0 + s.x1) / 2, z = along === 'z' ? s.z0 + k * 6 : (s.z0 + s.z1) / 2;
        tube(w, x, top - 0.05, z, along);
      }
      if (s.exit === 'e') { w.ramp(s.x1, s.z0 + 1, s.x1 + 2, s.z1 - 1, 'x', G, 0); w.box(M.stone, s.x1, 0, s.z0 + 1, s.x1 + 2, 0.25, s.z1 - 1); label(scene, 'Playgrounds →', s.x1 - 0.2, y + 3.15, (s.z0 + s.z1) / 2, -Math.PI / 2, { w: 2.6, h: 0.42, bg: '#2b4a7a' }); }
    }
  }
  w.zone('Senior Wing', FLOOR[n], -54, 12.8, 9, 63.2, y - 0.5, y + FH - 0.5, { indoor: true });
  w.zone('Main block', FLOOR[n], -54, -8.2, 2, 12.8, y - 0.5, y + FH - 0.5, { indoor: true });
  // corridor furniture: water cooler and a notice board on every floor
  w.place('cooler', -33.6, y, 44.2, Math.PI / 2); w.solid(-33.95, y, 43.9, -33.25, y + 1.3, 44.5);
  w.item({ x: -33, y: y + 1, z: 44.2, r: 1.6, label: 'Drink water', kind: 'water' });
  noticeBoard(w, scene, -33.86, y + 1.2, 33.4, Math.PI / 2, n);
  w.place('cooler', -10.4, y, 20.5, -Math.PI / 2); w.solid(-10.75, y, 20.2, -10.05, y + 1.3, 20.8);
  w.item({ x: -11, y: y + 1, z: 20.5, r: 1.6, label: 'Drink water', kind: 'water' });
}

function windows(p, q, lo, hi, spacing) {
  const L = q - p, out = [];
  if (L < 2.2) return out;
  const k = Math.max(1, Math.round(L / spacing)), wdt = Math.min(1.9, L / k - 0.9);
  for (let i = 0; i < k; i++) { const m = p + L * (i + 0.5) / k; out.push({ a: m - wdt / 2, b: m + wdt / 2, lo, hi }); }
  return out;
}
// exterior wall: outer face on the footprint line, with floor bands outside
function extWall(w, axis, c, dir, p, q, y, top, n, ops) {
  const cc = c - dir * WT / 2;
  w.wall(M.plaster, axis, cc, p, q, y, top + SL, WT, ops);
  for (const o of ops) if (o.lo > y + 0.1) glassPane(w, axis, cc, o);
  // dado inside (pink) is added by rooms; brown floor band and stone plinth outside
  const o0 = c, o1 = c + dir * 0.12;
  const band = (y0, y1, mat, ext = 0.12) => axis === 'x' ? w.box(mat, p - 0.12, y0, Math.min(c, c + dir * ext), q + 0.12, y1, Math.max(c, c + dir * ext)) : w.box(mat, Math.min(c, c + dir * ext), y0, p - 0.12, Math.max(c, c + dir * ext), y1, q + 0.12);
  if (n === 0) band(0, G + 0.05, M.stone, 0.08);
  else band(y - SL - 0.1, y + 0.08, M.brownBand);
  // sun shades over windows
  for (const o of ops) if (o.lo > y + 0.1 && !o.entrance) {
    if (axis === 'x') w.box(M.taupe, o.a - 0.15, o.hi + 0.1, Math.min(c, c + dir * 0.55), o.b + 0.15, o.hi + 0.2, Math.max(c, c + dir * 0.55));
    else w.box(M.taupe, Math.min(c, c + dir * 0.55), o.hi + 0.1, o.a - 0.15, Math.max(c, c + dir * 0.55), o.hi + 0.2, o.b + 0.15);
  }
}
function inWall(w, axis, c, p, q, y, top, t, ops, mat) { w.wall(mat, axis, c, p, q, y, top, t, ops); }
function lockedDoor(w, scene, axis, c, a, b, y, out, text, sub, msg) {
  if (axis === 'x') w.box(M.woodDark, a, y, c - 0.06, b, y + 2.4, c + 0.06, true); else w.box(M.woodDark, c - 0.06, y, a, c + 0.06, y + 2.4, b, true);
  const s = sign(text, { w: Math.min(2.6, b - a + 0.6), h: sub ? 0.6 : 0.34, bg: '#2b6cb0', fg: '#fff', sub });
  const m = (a + b) / 2;
  if (axis === 'x') { s.position.set(m, y + 2.75, c + out * 0.14); s.rotation.y = out > 0 ? 0 : Math.PI; } else { s.position.set(c + out * 0.14, y + 2.75, m); s.rotation.y = out > 0 ? Math.PI / 2 : -Math.PI / 2; }
  scene.add(s);
  w.item({ x: axis === 'x' ? m : c + out * 0.7, y: y + 1, z: axis === 'x' ? c + out * 0.7 : m, r: 1.5, label: 'Try the door', kind: 'locked', msg });
}

// ------------------------------------------------------------------ courtyard edge: stone arches below, lattice railings and arches above (photo)
function archRun(w, axis, c, a, b, y, top, depth, mat, archTop) {
  const L = b - a, n = Math.max(1, Math.round(L / 4.2)), bay = L / n;
  for (let i = 0; i < n; i++) {
    const s0 = a + i * bay;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.lineTo(bay, 0); shape.lineTo(bay, top - y); shape.lineTo(0, top - y); shape.lineTo(0, 0);
    const ow = bay - 0.9, rad = ow / 2, sh = archTop - rad;
    const hole = new THREE.Path(); hole.moveTo(0.45, 0); hole.lineTo(0.45 + ow, 0); hole.lineTo(0.45 + ow, sh); hole.absarc(0.45 + rad, sh, rad, 0, Math.PI, false); hole.lineTo(0.45, 0);
    shape.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 });
    const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / 4, uv.getY(k) / 4);
    const m = new THREE.Matrix4();
    if (axis === 'x') m.makeTranslation(s0, y, c - depth / 2);
    else m.makeRotationY(-Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(c + depth / 2, y, s0));
    w.geo(mat, g, m);
    if (axis === 'x') { w.solid(s0, y, c - depth / 2, s0 + 0.45, top, c + depth / 2); w.solid(s0 + bay - 0.45, y, c - depth / 2, s0 + bay, top, c + depth / 2); }
    else { w.solid(c - depth / 2, y, s0, c + depth / 2, top, s0 + 0.45); w.solid(c - depth / 2, y, s0 + bay - 0.45, c + depth / 2, top, s0 + bay); }
  }
}
function railRun(w, axis, c, a, b, y, posts) {
  const h = 1.05, t = 0.12;
  if (axis === 'x') { w.box(M.lattice, a, y, c - t / 2, b, y + h, c + t / 2, true); w.box(M.white, a, y + h, c - 0.12, b, y + h + 0.08, c + 0.12); }
  else { w.box(M.lattice, c - t / 2, y, a, c + t / 2, y + h, b, true); w.box(M.white, c - 0.12, y + h, a, c + 0.12, y + h + 0.08, b); }
  if (!posts) return;
  const n = Math.max(1, Math.round((b - a) / 4.2));
  for (let i = 0; i <= n; i++) {
    const p = a + (b - a) * i / n;
    if (axis === 'x') w.box(M.white, p - 0.22, y, c - 0.22, p + 0.22, y + FH - SL, c + 0.22, true); else w.box(M.white, c - 0.22, y, p - 0.22, c + 0.22, y + FH - SL, p + 0.22, true);
  }
}
function courtEdge(w, scene, axis, c, dir, p, q, n) {
  const y = yF(n), top = y + FH - SL;
  const cc = c - dir * 0.3; // just inside the gallery
  if (n === 0) archRun(w, axis, cc, p, q, y, top, 0.6, M.stone, 2.9);
  else if (n === 2) { archRun(w, axis, cc, p, q, y, top, 0.4, M.plaster, 3.0); railRun(w, axis, cc - dir * 0.35, p, q, y, false); }
  else railRun(w, axis, cc, p, q, y, true);
  // white slab edge facing the courtyard
  if (n > 0) { if (axis === 'x') w.box(M.white, p, y - SL - 0.1, Math.min(c, c - dir * 0.15), q, y, Math.max(c, c - dir * 0.15)); else w.box(M.white, Math.min(c, c - dir * 0.15), y - SL - 0.1, p, Math.max(c, c - dir * 0.15), y, q); }
}

// ------------------------------------------------------------------ switchback stairs inside a rect; flights run along x
function stair(w, scene, s, n) {
  const y = yF(n), y2 = y + FH / 2, y4 = y + FH, E = s.entry === 'e';
  const zm = (s.z0 + s.z1) / 2, run = 5.5, steps = 13, rise = 2 / steps, sr = run / steps;
  const ent = E ? [s.x1 - 1, s.x1] : [s.x0, s.x0 + 1];
  const fl = E ? [s.x1 - 1 - run, s.x1 - 1] : [s.x0 + 1, s.x0 + 1 + run];
  const ld = E ? [s.x0, s.x1 - 1 - run] : [s.x0 + 1 + run, s.x1];
  // landing at the entry (the floor itself) and the half landing
  if (n > 0) { w.box(M.slab, ent[0], y - SL, s.z0, ent[1], y - 0.02, s.z1); w.box(M.marble, ent[0], y - 0.02, s.z0, ent[1], y, s.z1); }
  else w.box(M.marble, ent[0], 0, s.z0, ent[1], G, s.z1);
  w.floor(ent[0], s.z0, ent[1], s.z1, y);
  w.box(M.marble, ld[0], y2 - 0.3, s.z0, ld[1], y2, s.z1); w.floor(ld[0], s.z0, ld[1], s.z1, y2);
  // lane A (z0..zm): entry y -> landing y2 ; lane B (zm..z1): landing y2 -> next floor y4
  if (E) { w.ramp(fl[0], s.z0, fl[1], zm, 'x', y2, y); w.ramp(fl[0], zm, fl[1], s.z1, 'x', y2, y4); }
  else { w.ramp(fl[0], s.z0, fl[1], zm, 'x', y, y2); w.ramp(fl[0], zm, fl[1], s.z1, 'x', y4, y2); }
  for (let k = 0; k < steps; k++) {
    // lane A rises away from the entry; lane B rises back towards it
    const a0 = E ? fl[1] - (k + 1) * sr : fl[0] + k * sr, a1 = a0 + sr;
    w.box(M.marble, a0, y + k * rise - 0.25, s.z0, a1, y + (k + 1) * rise, zm - 0.1);
    const b0 = E ? fl[0] + k * sr : fl[1] - (k + 1) * sr, b1 = b0 + sr;
    w.box(M.marble, b0, y2 + k * rise - 0.25, zm + 0.1, b1, y2 + (k + 1) * rise, s.z1);
  }
  w.box(M.plasterIn, fl[0], y, zm - 0.1, fl[1], y4 - SL, zm + 0.1, true);
  w.box(M.steel, fl[0], y + 1.0, zm - 0.16, fl[1], y + 1.05, zm - 0.1); w.box(M.steel, fl[0], y2 + 1.0, zm + 0.1, fl[1], y2 + 1.05, zm + 0.16);
  w.lights.push({ x: (ld[0] + ld[1]) / 2, y: y2 + 3, z: zm });
  const lab = sign(n < NF - 1 ? `${FLOOR[n]} · ↑ ${FLOOR[n + 1]}` : `${FLOOR[n]} · ↑ Roof`, { w: 2.2, h: 0.4, bg: '#2b4a7a', fg: '#fff' });
  lab.position.set(E ? s.x1 - 0.3 : s.x0 + 0.3, y + 2.6, s.z0 + 0.12); scene.add(lab);
  w.zone('Staircase', FLOOR[n], s.x0, s.z0, s.x1, s.z1, y - 0.5, y + FH - 0.5, { pri: 5, indoor: true });
}

// ------------------------------------------------------------------ roof: slab, parapets, stair cabins, tanks, solar
function roof(w, scene) {
  const S = plan(NF - 1), y = yF(NF);
  for (const s of S) {
    if (s.kind === 'stair') {
      // stair cabin (mumty) with its door facing the gallery side
      const E = s.entry === 'e';
      w.box(M.slab, E ? s.x1 - 1 : s.x0, y - SL, s.z0, E ? s.x1 : s.x0 + 1, y, s.z1); w.floor(E ? s.x1 - 1 : s.x0, s.z0, E ? s.x1 : s.x0 + 1, s.z1, y);
      const H = y + 3;
      w.wall(M.plaster, 'x', s.z0 + 0.15, s.x0, s.x1, y, H, 0.3); w.wall(M.plaster, 'x', s.z1 - 0.15, s.x0, s.x1, y, H, 0.3);
      w.wall(M.plaster, 'z', E ? s.x0 + 0.15 : s.x1 - 0.15, s.z0, s.z1, y, H, 0.3);
      w.wall(M.plaster, 'z', E ? s.x1 - 0.15 : s.x0 + 0.15, s.z0, s.z1, y, H, 0.3, [{ a: s.z1 - 3.2, b: s.z1 - 0.6, lo: y, hi: y + 2.4 }]);
      w.box(M.taupe, s.x0 - 0.3, H, s.z0 - 0.3, s.x1 + 0.3, H + 0.35, s.z1 + 0.3);
      continue;
    }
    w.box(M.slab, s.x0, y - SL, s.z0, s.x1, y - 0.02, s.z1); w.box(M.concrete, s.x0, y - 0.02, s.z0, s.x1, y, s.z1);
    w.floor(s.x0, s.z0, s.x1, s.z1, y);
    for (const e of edges(S, s)) for (const iv of e.ivs) {
      if (iv.nb.kind !== 'out' && iv.nb.kind !== 'court') continue;
      const { axis, c, dir } = e, cc = c - dir * 0.12;
      if (axis === 'x') { w.box(M.plaster, iv.p, y, cc - 0.12, iv.q, y + 1.1, cc + 0.12, true); w.box(M.taupe, iv.p - 0.3, y - 0.5, Math.min(c, c + dir * 0.35), iv.q + 0.3, y + 0.05, Math.max(c, c + dir * 0.35)); }
      else { w.box(M.plaster, cc - 0.12, y, iv.p, cc + 0.12, y + 1.1, iv.q, true); w.box(M.taupe, Math.min(c, c + dir * 0.35), y - 0.5, iv.p - 0.3, Math.max(c, c + dir * 0.35), y + 0.05, iv.q + 0.3); }
    }
  }
  for (const [x, z] of [[-40, 58], [-36, 58], [-5, 58], [-26, -3], [-18, -3]]) { w.place('tank', x, y, z); w.solid(x - 1, y, z - 1, x + 1, y + 1.9, z + 1); }
  for (let x = -29; x < -15; x += 2) for (const z of [56.5, 59.5]) w.place('solar', x, y, z);
  for (let z = 18; z < 50; z += 2.2) w.place('solar', -40, y, z, Math.PI / 2);
  w.zone('Rooftop', 'Water tanks, solar panels, and the whole Aravalli view', -54, -8.2, 9, 63.2, y - 0.5, y + 6, { pri: 2 });
}

// ------------------------------------------------------------------ junior wing: closed shell with a covered courtyard
function juniorShell(w, scene) {
  const H = yF(NF);
  for (const s of SOLIDS) {
    w.box(M.stone, s.x0, 0, s.z0, s.x1, G, s.z1, true);
    w.box(M.facade, s.x0, G, s.z0, s.x1, H, s.z1, true);
    w.box(M.concrete, s.x0, H, s.z0, s.x1, H + 0.02, s.z1);
    for (let n = 1; n <= NF; n++) { const y = yF(n) - SL - 0.1, t = n === NF ? 0.55 : 0.18, o = n === NF ? 0.3 : 0.1; w.box(n === NF ? M.taupe : M.brownBand, s.x0 - o, y, s.z0 - o, s.x1 + o, y + t, s.z1 + o); }
    w.map.push({ k: 'bld2', x0: s.x0, z0: s.z0, x1: s.x1, z1: s.z1 });
  }
  // the covered courtyard: blue polycarbonate roof on steel trusses (seen from the senior rooftop)
  const c = JCY;
  w.box(M.court, c.x0, 0, c.z0, c.x1, G, c.z1);
  const blue = new THREE.MeshLambertMaterial({ color: 0x6f9fd8, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const z0 = c.z0 + (c.z1 - c.z0) * i / 6, z1 = c.z0 + (c.z1 - c.z0) * (i + 1) / 6;
    const g = new THREE.BufferGeometry(), y = H + 0.6, r = 1.6, xm = (c.x0 + c.x1) / 2;
    g.setAttribute('position', new THREE.Float32BufferAttribute([c.x0, y, z0, xm, y + r, z0, xm, y + r, z1, c.x0, y, z0, xm, y + r, z1, c.x0, y, z1, xm, y + r, z0, c.x1, y, z0, c.x1, y, z1, xm, y + r, z0, c.x1, y, z1, xm, y + r, z1], 3));
    g.computeVertexNormals(); scene.add(new THREE.Mesh(g, blue));
    w.box(M.darkMetal, c.x0, H + 0.4, z0 - 0.06, c.x1, H + 0.6, z0 + 0.06);
  }
  label(scene, 'JUNIOR WING · Nursery – VIII', -48.5, yF(1) + 1.2, -24, -Math.PI / 2, { w: 6, h: 0.7, bg: '#2b6cb0', fg: '#fff' });
  w.zone('Junior Wing', 'Nursery – VIII · closed to seniors', -54, -45.3, 9, -6.4, -1, H + 3);
}

// ------------------------------------------------------------------ porch, name boards, front drive
function frontage(w, scene) {
  const y = G, ex = ENTRANCE.x, zc = ENTRANCE.z;
  // porte-cochère over the drive: cars drop off under it
  const cx0 = -64.5, cz0 = zc - 5.6, cz1 = zc + 5.6;
  for (const z of [cz0 + 0.5, cz1 - 0.5]) for (const x of [cx0 + 0.4]) { w.box(M.white, x - 0.35, 0, z - 0.35, x + 0.35, 5.2, z + 0.35, true); w.box(M.taupe, x - 0.45, 4.9, z - 0.45, x + 0.45, 5.25, z + 0.45); }
  w.box(M.slab, cx0, 5.2, cz0, ex, 5.6, cz1); w.box(M.taupe, cx0 - 0.2, 5.6, cz0 - 0.2, ex, 6.3, cz1 + 0.2);
  w.box(M.white, cx0 - 0.25, 6.3, cz0 - 0.25, ex, 6.5, cz1 + 0.25);
  label(scene, 'MODERN VIDYA NIKETAN', cx0 - 0.22, 5.95, zc, -Math.PI / 2, { w: 10.5, h: 0.62, bg: '#8d6e57', fg: '#ffe2a8', weight: 800 });
  // steps up to the plinth
  w.box(M.marble, -57.6, 0, cz0, ex, G - 0.02, cz1); w.floor(-57.6, cz0, ex, cz1, G);
  for (let k = 0; k < 3; k++) w.box(M.marble, -57.6 - (k + 1) * 0.4, 0, cz0, -57.6 - k * 0.4, G - (k + 1) * 0.15, cz1);
  w.ramp(-58.8, cz0, -57.6, cz1, 'x', 0, G);
  for (const z of [cz0 + 1, cz1 - 1]) { w.place('pot', -56.8, G, z); w.solid(-57.05, G, z - 0.25, -56.55, G + 0.8, z + 0.25); }
  // big name on the facade above the entrance bay
  label(scene, 'MODERN VIDYA NIKETAN', ex - 0.05, yF(3) + 1.6, zc, -Math.PI / 2, { w: 9.5, h: 1.1, bg: '#efe3d0', fg: '#7a1f2b', weight: 800, sub: 'Aravali Hills · Faridabad' });
  w.zone('Main entrance', 'Porch · drop-off', cx0, cz0, ex, cz1, -1, 7, { pri: 4 });
}

// ------------------------------------------------------------------ reception block (ground floor of the main block)
function reception(w, scene) {
  const y = G, g1 = y + FH - SL;
  // sliding glass doors at the entrance (animated in main.js)
  w.recDoors = [];
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.1, 2.5), M.glass); m.position.set(ENTRANCE.x - 0.15, y + 1.55, ENTRANCE.z + s * 1.25); scene.add(m);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.5), M.gold); fr.position.y = 1.5; m.add(fr);
    w.recDoors.push({ mesh: m, base: ENTRANCE.z + s * 1.25, s, axis: 'z' });
  }
  w.recDoorAt = { x: ENTRANCE.x, z: ENTRANCE.z };
  w.recDoorCol = w.solid(ENTRANCE.x - 0.2, y, ENTRANCE.z - 2.5, ENTRANCE.x - 0.1, y + 3.2, ENTRANCE.z + 2.5);
  // foyer: name wall, reception desk, sofas, plants, chandelier
  w.box(M.wood, -34.5, y, -2.2, -34.2, g1 - 0.4, 7.9);
  label(scene, 'MODERN VIDYA NIKETAN', -34.52, y + 2.3, 2.85, -Math.PI / 2, { w: 7, h: 0.8, bg: '#5b3a26', fg: '#ffd27a', weight: 800, sub: 'Aravali Hills · Satyameva Jayate' });
  w.box(M.woodDark, -46, y, -1.9, -40, y + 1.1, -1.0, true); w.box(M.marble, -46.2, y + 1.1, -2.0, -39.8, y + 1.18, -0.85);
  label(scene, 'RECEPTION', -43, y + 0.75, -0.94, 0, { w: 2.2, h: 0.3, bg: '#5b3a26', fg: '#ffd27a' });
  w.recSpot = { x: -43, z: -2.2, yaw: 0 }; w.place('boss', -43, y, -2.3, 0);
  w.item({ x: -43, y: y + 1, z: -0.2, r: 2.2, label: 'Talk to the receptionist', kind: 'npc', npc: 'reception' });
  for (const [x, z, r] of [[-50, 7.4, Math.PI], [-44, 7.4, Math.PI], [-37.2, 4, -Math.PI / 2]]) { w.place('sofa', x, y, z, r); w.solid(x - 1, y, z - 0.45, x + 1, y + 0.8, z + 0.45); }
  for (const [x, z] of [[-52.8, -2], [-52.8, 7.7], [-35, -2], [-35, 7.7]]) { w.place('pot', x, y, z); w.solid(x - 0.25, y, z - 0.25, x + 0.25, y + 0.8, z + 0.25); }
  const ch = new THREE.Group();
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), M.chandelier); b.position.set(Math.cos(a) * 0.9, -Math.abs(Math.sin(a * 2)) * 0.3, Math.sin(a) * 0.9); ch.add(b); }
  ch.add(new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), M.gold));
  ch.position.set(-44, g1 - 0.9, 2.85); scene.add(ch);
  w.lights.push({ x: -44, y: g1 - 1.1, z: 2.85 }, { x: -38, y: g1 - 0.4, z: 2.85 }, { x: -50, y: g1 - 0.4, z: 2.85 });
  // main hall: trophies, notices, benches, the way to the senior courtyard
  w.place('trophy', -24, y, -6.1, 0); w.solid(-25, y, -6.4, -23, y + 2, -5.9);
  w.place('trophy', -17, y, -6.1, 0); w.solid(-18, y, -6.4, -16, y + 2, -5.9);
  w.item({ x: -20.5, y: y + 1, z: -5, r: 2.2, label: 'Look at the trophies', kind: 'note', title: 'Trophy cabinet', body: 'Inter-school Basketball Champions · Zonal Swimming, Gold · Science Olympiad, Silver · Best Choir, District Level. The house cups sit on top, polished every Monday.' });
  for (const z of [0, 6]) for (const x of [-30, -17]) { w.place('bench', x, y, z, Math.PI / 2); w.solid(x - 0.3, y, z - 0.8, x + 0.3, y + 0.8, z + 0.8); }
  for (const [x, z] of [[-33.4, -5.8], [-13.6, -5.8], [-33.4, 12.2], [-13.6, 12.2]]) { w.place('pot', x, y, z); w.solid(x - 0.25, y, z - 0.25, x + 0.25, y + 0.8, z + 0.25); }
  noticeBoard(w, scene, -13.14, y + 1.2, 6, -Math.PI / 2, 2);
  label(scene, 'Senior Wing · Courtyard ↓', -23.5, y + 3.1, 12.65, Math.PI, { w: 4.2, h: 0.45, bg: '#7a1f2b' });
  label(scene, 'सत्यमेव जयते', -23.5, y + 3.25, -6.07, 0, { w: 4, h: 0.55, bg: '#7a1f2b', fg: '#ffd27a' });
  for (const [x, z] of [[-28, -2], [-19, -2], [-28, 8], [-19, 8]]) w.lights.push({ x, y: g1 - 0.4, z });
  // principal's office (x -45.1..-34, z 8.4..15.8), door on the hall side
  w.place('execDesk', -40, y, 12.2, Math.PI / 2); w.solid(-40.5, y, 11.2, -39.5, y + 0.85, 13.2);
  w.place('boss', -41.6, y, 12.2, Math.PI / 2); w.principalSpot = { x: -41.5, z: 12.2, yaw: Math.PI / 2 };
  for (const z of [11.6, 12.8]) w.place('chair', -38.6, y, z, -Math.PI / 2);
  for (let z = 9.2; z < 15; z += 1.3) w.place('shelf', -44.75, y, z, Math.PI / 2);
  w.solid(-45.1, y, 8.6, -44.5, y + 2.1, 15.5);
  w.box(M.saffron, -44.7, y + 2.3, 15.4, -43.7, y + 2.5, 15.42); w.box(M.white, -44.7, y + 2.1, 15.4, -43.7, y + 2.3, 15.42); w.box(M.green, -44.7, y + 1.9, 15.4, -43.7, y + 2.1, 15.42);
  w.zone("Principal's Office", 'Main block', -45.1, 8.4, -34, 15.8, y - 0.5, y + 4, { pri: 6, indoor: true });
  // vice principal's office (x -43.9..-34, z -8.2..-2.7)
  w.place('execDesk', -40, y, -5.4, Math.PI / 2); w.solid(-40.5, y, -6.4, -39.5, y + 0.85, -4.4);
  w.place('boss', -41.6, y, -5.4, Math.PI / 2); w.vpSpot = { x: -41.5, z: -5.4, yaw: Math.PI / 2 };
  for (const z of [-6, -4.8]) w.place('chair', -38.6, y, z, -Math.PI / 2);
  w.zone("Vice Principal's Office", 'Main block', -43.9, -8.2, -34, -2.7, y - 0.5, y + 4, { pri: 6, indoor: true });
  for (const [x, z] of [[-40, 12], [-40, -5.4]]) w.lights.push({ x, y: g1 - 0.4, z });
  w.zone('Main entrance', 'Porch', -64.5, ENTRANCE.z - 5.6, ENTRANCE.x, ENTRANCE.z + 5.6, -1, 7, { pri: 5 });
}

// ------------------------------------------------------------------ senior courtyard: badminton courts on green turf, a stage
function courtyard(w, scene) {
  const c = CY;
  w.box(M.court, c.x0, G - 0.05, c.z0, c.x1, G + 0.005, c.z1);
  w.floor(c.x0, c.z0, c.x1, c.z1, G);
  const courts = [];
  for (const cz of [23.5, 37.5]) {
    const cx = (c.x0 + c.x1) / 2; courts.push({ x: cx, z: cz });
    badmintonLines(w, cx, cz);
    w.box(M.darkMetal, cx - 3.15, G, cz - 0.04, cx - 3.05, G + 1.6, cz + 0.04, true);
    w.box(M.darkMetal, cx + 3.05, G, cz - 0.04, cx + 3.15, G + 1.6, cz + 0.04, true);
    w.box(M.white, cx - 3.05, G + 1.5, cz - 0.01, cx + 3.05, G + 1.55, cz + 0.01);
    const net = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 0.76), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    net.position.set(cx, G + 1.15, cz); scene.add(net);
  }
  w.courts = courts;
  // stage with steps at the south end (photo: steps up to a platform at the far end)
  const s0 = c.z1 - 4.2;
  w.box(M.stone, c.x0 + 2, G, s0 + 1.2, c.x1 - 2, G + 0.9, c.z1); w.floor(c.x0 + 2, s0 + 1.2, c.x1 - 2, c.z1, G + 0.9);
  for (let k = 0; k < 3; k++) w.box(M.concrete, c.x0 + 2, G, s0 + k * 0.4, c.x1 - 2, G + (k + 1) * 0.3, s0 + 1.2);
  w.ramp(c.x0 + 2, s0, c.x1 - 2, s0 + 1.2, 'z', G, G + 0.9);
  label(scene, 'सत्यमेव जयते · Satyameva Jayate', (c.x0 + c.x1) / 2, G + 3.4, c.z1 - 0.42, Math.PI, { w: 9, h: 0.9, bg: '#7a1f2b', fg: '#ffd27a' });
  w.zone('Courtyard', 'Senior Wing · badminton courts', c.x0, c.z0, c.x1, c.z1, -1, G + 3.5, { pri: 3 });
  w.map.push({ k: 'court', x0: c.x0, z0: c.z0, x1: c.x1, z1: c.z1 });
}
function badmintonLines(w, cx, cz) {
  const L = 13.4, W = 6.1, t = 0.05, y0 = G + 0.006, y1 = G + 0.012;
  const ln = (x0, z0, x1, z1) => w.box(M.line, x0, y0, z0, x1, y1, z1);
  ln(cx - W / 2, cz - L / 2, cx + W / 2, cz - L / 2 + t); ln(cx - W / 2, cz + L / 2 - t, cx + W / 2, cz + L / 2);
  ln(cx - W / 2, cz - L / 2, cx - W / 2 + t, cz + L / 2); ln(cx + W / 2 - t, cz - L / 2, cx + W / 2, cz + L / 2);
  ln(cx - W / 2 + 0.46, cz - L / 2, cx - W / 2 + 0.46 + t, cz + L / 2); ln(cx + W / 2 - 0.46 - t, cz - L / 2, cx + W / 2 - 0.46, cz + L / 2);
  ln(cx - W / 2, cz - 1.98, cx + W / 2, cz - 1.98 + t); ln(cx - W / 2, cz + 1.98 - t, cx + W / 2, cz + 1.98);
  ln(cx - W / 2, cz - L / 2 + 0.76, cx + W / 2, cz - L / 2 + 0.76 + t); ln(cx - W / 2, cz + L / 2 - 0.76 - t, cx + W / 2, cz + L / 2 - 0.76);
  ln(cx - t / 2, cz - L / 2, cx + t / 2, cz - 1.98); ln(cx - t / 2, cz + 1.98, cx + t / 2, cz + L / 2);
}

// ------------------------------------------------------------------ grounds at their real positions
// a straight wall between two points (any angle): visual boxes plus small colliders along it
export function lineWall(w, mat, ax, az, bx, bz, h, t, gaps = [], cap = M.taupe) {
  const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, ang = Math.atan2(-uz, ux);
  let segs = [[0, L]];
  for (const [p, q] of gaps) segs = segs.flatMap(([s, e]) => (q <= s || p >= e) ? [[s, e]] : [[s, p], [q, e]].filter(([u, v]) => v - u > 0.1));
  for (const [s, e] of segs) {
    const m = new THREE.Matrix4().makeRotationY(ang).setPosition(ax + ux * (s + e) / 2, h / 2, az + uz * (s + e) / 2);
    w.geo(mat, new THREE.BoxGeometry(e - s, h, t), m);
    if (cap) w.geo(cap, new THREE.BoxGeometry(e - s, 0.15, t + 0.2), m.clone().setPosition(ax + ux * (s + e) / 2, h + 0.075, az + uz * (s + e) / 2));
    for (let d = s + 0.4; d < e; d += 0.8) { const x = ax + ux * d, z = az + uz * d; w.solid(x - 0.45, 0, z - 0.45, x + 0.45, h, z + 0.45); }
    for (let d = s; d <= e + 0.01; d += 4) { const x = ax + ux * d, z = az + uz * d; w.geo(mat, new THREE.BoxGeometry(0.55, h + 0.35, 0.55), new THREE.Matrix4().makeRotationY(ang).setPosition(x, (h + 0.35) / 2, z)); }
  }
}
// the pool (x0, z0, x1, z1), traced from imagery
export const POOL = [8.6, -74.6, 30.5, -64.2];
// distance along the west wall where the main gate sits
const WEST = [SITE[4], SITE[0]];
export const GATE = (() => { const [a, b] = WEST, t = (ENTRANCE.z - a[1]) / (b[1] - a[1]); return { x: a[0] + (b[0] - a[0]) * t, z: ENTRANCE.z, t, L: Math.hypot(b[0] - a[0], b[1] - a[1]) }; })();

function grounds(w, scene) {
  // campus lawn and boundary wall along the real plot outline, with the main gate on the main-road side
  const shape = new THREE.Shape(SITE.map(([x, z]) => new THREE.Vector2(x, -z)));
  const [qx0, qz0, qx1, qz1] = POOL; // the pool is a real hole in the lawn
  shape.holes.push(new THREE.Path([new THREE.Vector2(qx0, -qz0), new THREE.Vector2(qx0, -qz1), new THREE.Vector2(qx1, -qz1), new THREE.Vector2(qx1, -qz0)]));
  const lawn = new THREE.ShapeGeometry(shape); lawn.rotateX(-Math.PI / 2); lawn.translate(0, 0.012, 0);
  const uv = lawn.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
  w.geo(M.grass, lawn);
  for (let i = 0; i < SITE.length; i++) {
    const [ax, az] = SITE[i], [bx, bz] = SITE[(i + 1) % SITE.length];
    const gaps = i === 4 ? [[GATE.L * GATE.t - 4.5, GATE.L * GATE.t + 4.5]] : [];
    lineWall(w, M.plaster, ax, az, bx, bz, 2.3, 0.35, gaps);
  }
  // gate pillars, name arch and the guard cabin
  const g = GATE, ux = (WEST[1][0] - WEST[0][0]) / g.L, uz = (WEST[1][1] - WEST[0][1]) / g.L, ang = Math.atan2(-uz, ux);
  for (const s of [-1, 1]) { const x = g.x + ux * s * 5.2, z = g.z + uz * s * 5.2; w.box(M.stone, x - 0.9, 0, z - 0.9, x + 0.9, 5.5, z + 0.9, true); w.box(M.taupe, x - 1.1, 5.5, z - 1.1, x + 1.1, 5.9, z + 1.1); w.place('gateLamp', x, 5.9, z); }
  const arch = new THREE.Group(); arch.position.set(g.x, 0, g.z); arch.rotation.y = ang; scene.add(arch);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(11.5, 1.2, 0.8), M.taupe); bar.position.y = 7; arch.add(bar);
  const n1 = sign('MODERN VIDYA NIKETAN', { w: 10.5, h: 1.0, bg: '#7a1f2b', fg: '#ffd27a', weight: 800, sub: 'Have a great day!' }); n1.position.set(0, 7, -0.42); n1.rotation.y = Math.PI; arch.add(n1);
  const n2 = sign('MODERN VIDYA NIKETAN', { w: 10.5, h: 1.0, bg: '#7a1f2b', fg: '#ffd27a', weight: 800, sub: 'Aravali Hills · Faridabad' }); n2.position.set(0, 7, 0.42); arch.add(n2);
  const gx = g.x + 5, gz = g.z + 9;
  w.box(M.plaster, gx, 0, gz, gx + 3.5, 2.8, gz + 3.5, true); w.box(M.taupe, gx - 0.4, 2.8, gz - 0.4, gx + 3.9, 3.1, gz + 3.9);
  w.box(M.glass, gx - 0.02, 1.0, gz + 0.5, gx + 0.02, 2.3, gz + 3, false);
  label(scene, 'SECURITY', gx - 0.03, 2.45, gz + 1.75, -Math.PI / 2, { w: 1.6, h: 0.3, bg: '#2b2b2b' });
  w.guardSpot = { x: g.x + 3.5, z: g.z + 6.5, yaw: -Math.PI / 2 };
  w.zone('Main Gate', 'MVN Aravali Hills · Surajkund Road', g.x - 4, g.z - 7, g.x + 6, g.z + 13, -1, 8, { pri: 3 });
  // palm avenue from the gate to the porch drive (the "entrance with palm trees")
  const ax0 = g.x + 1, ax1 = -64.5;
  w.box(M.pavers, ax0, 0, ENTRANCE.z - 3.5, ax1, 0.03, ENTRANCE.z + 3.5); w.floor(ax0, ENTRANCE.z - 3.5, ax1, ENTRANCE.z + 3.5, 0.03);
  for (let x = ax0 + 3; x < ax1 - 1; x += 6.5) for (const s of [-1, 1]) { const z = ENTRANCE.z + s * 5; w.place('palm', x, 0, z, rnd() * 6); w.solid(x - 0.3, 0, z - 0.3, x + 0.3, 9, z + 0.3); w.place('flowers', x + 3.2, 0, ENTRANCE.z + s * 4.4, 0); }
  w.zone('Palm Avenue', 'Gate to reception', ax0, ENTRANCE.z - 6, ax1, ENTRANCE.z + 6, -1, 9, { pri: 2 });
  w.map.push({ k: 'road', x0: ax0, z0: ENTRANCE.z - 3.5, x1: ax1, z1: ENTRANCE.z + 3.5 });
  // inner drive along the west facade (real service road), parking at the north end
  w.box(M.asphalt, -64.5, 0, -66, -57.6, 0.02, 66); w.map.push({ k: 'road', x0: -64.5, z0: -66, x1: -57.6, z1: 66 });
  w.box(M.asphalt, -74, 0, -68, -57.6, 0.02, -56); w.map.push({ k: 'park', x0: -74, z0: -68, x1: -57.6, z1: -56 });
  for (let i = 0; i < 4; i++) parkedCar(w, scene, -72 + i * 3, -65.2, Math.PI / 2);
  w.zone('Staff parking', 'Front drive', -74, -68, -57.6, -56, -1, 6, { pri: 2 });
  w.zone('Front drive', 'Along the main building', -64.5, -66, -57.6, 66, -1, 6, { pri: 1 });
  for (let z = -54; z < 62; z += 2.4) if (Math.abs(z - ENTRANCE.z) > 7) w.place('bush', -56.6, 0, z, 0, null, 0.8);
  w.zone('Front lawn', 'Between the main road and the building', -100, -66, -64.5, 70, -1, 9, { pri: 1 });
  // flag post on the front lawn
  const fx = -74, fz = 14;
  w.box(M.stone, fx - 2, 0, fz - 2, fx + 2, 0.5, fz + 2); w.floor(fx - 2, fz - 2, fx + 2, fz + 2, 0.5);
  w.box(M.white, fx - 0.08, 0.5, fz - 0.08, fx + 0.08, 12, fz + 0.08, true);
  const flag = new THREE.Group(); flag.position.set(fx + 0.1, 10.6, fz); flag.rotation.y = Math.PI / 2; scene.add(flag);
  for (const [i, col] of [0xff9933, 0xffffff, 0x138808].entries()) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5, 8, 1), new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide })); p.position.set(1.2, 1.0 - i * 0.5, 0); flag.add(p); }
  const chakra = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.17, 16), new THREE.MeshBasicMaterial({ color: 0x000080, side: THREE.DoubleSide })); chakra.position.set(1.2, 0.5, 0.01); flag.add(chakra);
  w.flag = flag;
  // cycle stand by the south-west corner of the building
  w.box(M.taupe, -52, 2.6, 66.5, -36, 2.75, 70.5); for (const x of [-51.8, -36.2]) for (const z of [66.7, 70.3]) w.box(M.darkMetal, x - 0.06, 0, z - 0.06, x + 0.06, 2.6, z + 0.06, true);
  for (let x = -51; x < -37; x += 0.9) w.place('cycle', x, 0, 68.5, Math.PI / 2 + rr(-0.1, 0.1));
  w.zone('Cycle stand', 'Behind the senior wing', -52, 66, -36, 71, -1, 4, { pri: 2 });

  // ---- east grounds (traced positions)
  // big football ground
  const F = { x0: 46, x1: 85, z0: -34, z1: 33 };
  w.box(M.field, F.x0 - 2, 0, F.z0 - 2, F.x1 + 2, 0.016, F.z1 + 2);
  const Lw = 0.08, ly = 0.02;
  for (const [a, b, c2, d] of [[F.x0, F.z0, F.x1, F.z0 + Lw], [F.x0, F.z1 - Lw, F.x1, F.z1], [F.x0, F.z0, F.x0 + Lw, F.z1], [F.x1 - Lw, F.z0, F.x1, F.z1], [F.x0, (F.z0 + F.z1) / 2 - Lw / 2, F.x1, (F.z0 + F.z1) / 2 + Lw / 2]]) w.box(M.line, a, 0.016, b, c2, ly, d);
  const fcx = (F.x0 + F.x1) / 2;
  w.place('goal', fcx, 0, F.z0, 0); w.place('goal', fcx, 0, F.z1, 0);
  for (const z of [F.z0, F.z1]) { w.solid(fcx - 3.8, 0, z - 0.1, fcx - 3.5, 2.5, z + 0.1); w.solid(fcx + 3.5, 0, z - 0.1, fcx + 3.8, 2.5, z + 0.1); }
  w.field = { x0: F.x0 + 1, x1: F.x1 - 1, z0: F.z0 + 1, z1: F.z1 - 1, axis: 'z' };
  w.zone('Football ground', 'Playground', F.x0 - 2, F.z0 - 2, F.x1 + 2, F.z1 + 2, -1, 20, { pri: 2 });
  w.map.push({ k: 'field', x0: F.x0 - 2, z0: F.z0 - 2, x1: F.x1 + 2, z1: F.z1 + 2 });
  // smaller dusty ground with a cricket pitch
  w.box(M.dirt, 20, 0, -20, 38, 0.014, 54);
  w.box(M.pitch, 27.5, 0, 6, 30.5, 0.02, 26); for (const z of [7.2, 24.8]) w.box(M.line, 27.5, 0.021, z, 30.5, 0.024, z + 0.06);
  for (const x of [28.6, 29.4]) for (const z of [6.8, 25.2]) w.box(M.woodDark, x, 0, z, x + 0.05, 0.71, z + 0.05);
  w.zone('Cricket ground', 'Playground', 20, -20, 38, 54, -1, 20, { pri: 2 });
  w.map.push({ k: 'field', x0: 20, z0: -20, x1: 38, z1: 54 });
  // red basketball courts on the east side
  w.hoops = [];
  for (const [x0, z0] of [[86, -43], [87.5, 4.5]]) {
    const x1 = x0 + 15, z1 = z0 + 28, cx = (x0 + x1) / 2;
    w.box(M.redPaint, x0, 0, z0, x1, 0.05, z1); w.floor(x0, z0, x1, z1, 0.05);
    for (const [a, b, c2, d] of [[x0 + 0.5, z0 + 0.5, x1 - 0.5, z0 + 0.56], [x0 + 0.5, z1 - 0.56, x1 - 0.5, z1 - 0.5], [x0 + 0.5, z0 + 0.5, x0 + 0.56, z1 - 0.5], [x1 - 0.56, z0 + 0.5, x1 - 0.5, z1 - 0.5], [x0 + 0.5, (z0 + z1) / 2 - 0.03, x1 - 0.5, (z0 + z1) / 2 + 0.03]]) w.box(M.line, a, 0.05, b, c2, 0.056, d);
    for (const [z, rot] of [[z0 - 0.3, 0], [z1 + 0.3, Math.PI]]) { w.place('hoop', cx, 0.05, z, rot); w.solid(cx - 0.12, 0, z - 0.12, cx + 0.12, 3, z + 0.12); w.hoops.push({ x: cx, z: z + (rot ? -1.88 : 1.88), dirZ: rot ? -1 : 1 }); }
    w.zone('Basketball court', 'Playground', x0, z0, x1, z1, -1, 10, { pri: 3 });
    w.map.push({ k: 'court2', x0, z0, x1, z1 });
  }
  // paved assembly ground (south-east) with the morning-assembly stage
  w.box(M.pavers, 45, 0, 41, 104, 0.025, 62); w.floor(45, 41, 104, 62, 0.025);
  w.box(M.stone, 66, 0, 56, 82, 1.0, 61.5); w.floor(66, 56, 82, 61.5, 1.0);
  w.ramp(66, 54.8, 82, 56, 'z', 0.025, 1.0);
  w.box(M.taupe, 65.5, 4.6, 55.5, 82.5, 4.9, 62); for (const x of [66, 82]) for (const z of [56, 61.5]) w.box(M.white, x - 0.15, 1.0, z - 0.15, x + 0.15, 4.6, z + 0.15, true);
  w.box(M.woodDark, 73.5, 1.0, 57.5, 74.5, 2.1, 58.1, true);
  label(scene, 'Morning Assembly · 7:50 AM', 74, 4.2, 55.45, Math.PI, { w: 5, h: 0.5, bg: '#7a1f2b', fg: '#ffd27a' });
  for (let x = 50; x <= 98; x += 3) for (let z = 43; z < 53; z += 2) w.box(M.lineY, x - 0.15, 0.026, z, x + 0.15, 0.029, z + 0.3);
  w.assembly = { x0: 48, x1: 100, z0: 42, z1: 53 };
  w.zone('Assembly Ground', 'Paved ground · stage', 45, 41, 104, 62, -1, 8, { pri: 2 });
  w.map.push({ k: 'park', x0: 45, z0: 41, x1: 104, z1: 62 });
  // volleyball on sand next to the shed
  w.box(M.sand, 46, 0, 64, 64, 0.03, 66.5);
  // swimming pool in the north-east (real position), tiers and a changing block next to it
  const [px0, pz0, px1, pz1] = POOL;
  // deck: four strips around the water so the pool stays open
  for (const [a, b, c, d] of [[px0 - 3, pz0 - 1.5, px1 + 3, pz0], [px0 - 3, pz1, px1 + 3, pz1 + 3], [px0 - 3, pz0, px0, pz1], [px1, pz0, px1 + 3, pz1]]) { w.box(M.concrete, a, 0, b, c, 0.3, d); w.floor(a, b, c, d, 0.3); }
  w.hole(px0, pz0, px1, pz1); w.floor(px0, pz0, px1, pz1, -1.4);
  w.box(M.poolTile, px0, -1.6, pz0, px1, -1.4, pz1);
  w.box(M.poolTile, px0 - 0.1, -1.6, pz0 - 0.1, px1 + 0.1, 0.31, pz0); w.box(M.poolTile, px0 - 0.1, -1.6, pz1, px1 + 0.1, 0.31, pz1 + 0.1);
  w.box(M.poolTile, px0 - 0.1, -1.6, pz0, px0, 0.31, pz1); w.box(M.poolTile, px1, -1.6, pz0, px1 + 0.1, 0.31, pz1);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(px1 - px0, pz1 - pz0), M.water); water.rotation.x = -Math.PI / 2; water.position.set((px0 + px1) / 2, 0.2, (pz0 + pz1) / 2); scene.add(water);
  M.water.map.repeat.set((px1 - px0) / 4, (pz1 - pz0) / 4);
  for (let i = 1; i < 5; i++) { const z = pz0 + (pz1 - pz0) * i / 5; w.box(M.red, px0, 0.17, z - 0.04, px1, 0.22, z + 0.04); }
  w.pool = { x0: px0, x1: px1, z0: pz0, z1: pz1, y: 0.2 };
  for (let k = 0; k < 3; k++) { const h = 0.5 + k * 0.45, a = pz1 + 3 + k * 1.2; w.box(M.stone, px0, 0, a, px1, h, a + 1.2); w.floor(px0, a, px1, a + 1.2, h); }
  w.zone('Swimming Pool', 'Bina swimming cap entry nahi', px0 - 3, pz0 - 1.5, px1 + 3, pz1 + 6.6, -3, 8, { pri: 3 });
  w.map.push({ k: 'water', x0: px0, z0: pz0, x1: px1, z1: pz1 });
  // lavender tennis court in the north-east corner and the white kiosk
  w.box(M.tarp, 70, 0, -81.5, 90, 0.04, -68.5); w.box(new THREE.MeshLambertMaterial({ color: 0xa79bd6 }), 71.5, 0.04, -80, 88.5, 0.05, -70);
  w.box(M.white, 79.95, 0, -80, 80.05, 1.0, -70, true);
  w.zone('Tennis court', 'Playground', 70, -81.5, 90, -68.5, -1, 8, { pri: 2 });
  w.box(M.white, 55, 0, -80, 59, 2.8, -75, true); w.box(M.taupe, 54.6, 2.8, -80.4, 59.4, 3.0, -74.6);
  label(scene, 'SPORTS', 54.98, 2.3, -77.5, -Math.PI / 2, { w: 1.6, h: 0.3, bg: '#2b4a7a' });
  // junior play area between the building and the north wall
  w.box(M.mats, -38, 0, -62, -8, 0.06, -50); w.floor(-38, -62, -8, -50, 0.06);
  for (let i = 0; i < 3; i++) { w.place('seesaw', -34 + i * 5, 0.06, -58); w.solid(-35.6 + i * 5, 0, -58.2, -32.4 + i * 5, 0.9, -57.8); }
  for (const x of [-18, -12]) { w.place('slide', x, 0.06, -56); w.solid(x - 0.45, 0, -57, x + 0.45, 1.9, -55.5); }
  w.place('swing', -24, 0.06, -53); w.solid(-25.7, 0, -53.2, -25.3, 2.6, -52.8); w.solid(-22.7, 0, -53.2, -22.3, 2.6, -52.8);
  w.playArea = { x0: -37, x1: -9, z0: -61, z1: -51 };
  w.zone('Play area', 'Junior playground', -38, -62, -8, -50, -1, 6, { pri: 2 });
  w.map.push({ k: 'park', x0: -38, z0: -62, x1: -8, z1: -50 });
  // footpaths linking the east passage to the grounds
  w.box(M.pavers, -0.3, 0, 32.5, 46, 0.02, 36.5); w.box(M.pavers, 38, 0, 36.5, 42, 0.02, 41);
  w.box(M.pavers, 11, 0, -55, 14, 0.02, 32.5);
  // school buses waiting outside the east wall (real bus parking)
  w.box(M.dirt, 123, 0.002, -70, 140, 0.018, 58);
  for (let i = 0; i < 10; i++) busParked(w, scene, 131, 0, -62 + i * 12.5, Math.PI / 2 + (i % 2 ? Math.PI : 0));
  w.zone('Bus parking', 'MVN school buses', 123, -70, 140, 58, -1, 6, { pri: 1 });
  w.map.push({ k: 'park', x0: 123, z0: -70, x1: 140, z1: 58 });
}
function parkedCar(w, scene, x, z, rot) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
  const col = new THREE.MeshLambertMaterial({ color: pick([0xf2f2f2, 0xc0c0c0, 0x8b1a1a, 0x1a3a6b, 0x222222, 0xd8d2c0]) });
  const b = (W, H, D, X, Y, Z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), m); o.position.set(X, Y, Z); o.castShadow = true; g.add(o); };
  b(4.1, 0.7, 1.75, 0, 0.65, 0, col); b(2.1, 0.6, 1.6, -0.2, 1.3, 0, col); b(2.15, 0.45, 1.62, -0.2, 1.3, 0, M.glass);
  for (const sx of [-1.35, 1.35]) for (const sz of [-0.8, 0.8]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10).rotateX(Math.PI / 2), M.rubber); t.position.set(sx, 0.32, sz); g.add(t); }
  const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
  w.solid(x - (c * 2.1 + s * 0.9), 0, z - (s * 2.1 + c * 0.9), x + (c * 2.1 + s * 0.9), 1.6, z + (s * 2.1 + c * 0.9));
}
