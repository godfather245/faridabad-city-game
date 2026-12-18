// MVN Aravali Hills, built from photos and a student's description.
// Axes: x east, z south (towards the main road), y up. Units are metres.
// Front (z ~ +104) is the main road and gate. Facing the building from the gate,
// the senior wing (enterable) is on the right (+x) and the junior wing (closed) on the left (-x).
import * as THREE from 'three';
import { M, sign, rnd, rr, pick } from '../engine/look.js';

export const G = 0.45, FH = 4, SL = 0.3, NF = 4;
export const yF = n => G + n * FH;
export const SEN = { x0: 22, x1: 98, z0: -66, z1: 34 };
export const CY = { x0: 34, x1: 86, z0: -54, z1: 22 };
const WT = 0.3;

export const rooms = [];      // all senior wing rooms (for NPC placement)
export const seats = [];      // free seats the player can use
export const boards = [];

export function buildSchool(w, scene) {
  plinthAndCourtyard(w, scene);
  for (let n = 0; n < NF; n++) seniorFloor(w, scene, n);
  seniorRoof(w, scene);
  stairCore(w, scene, p => p, false);                         // SW, by reception
  stairCore(w, scene, p => ({ x: 120 - p.x, z: -32 - p.z }), true); // NE, by the back door
  seniorExterior(w, scene);
  reception(w, scene);
  juniorWing(w, scene);
  grounds(w, scene);
  backGrounds(w, scene);
  w.zone('MVN Aravali Hills', 'School campus', -125, -185, 125, 104, -5, 99, { pri: -1 });
}

// ---------------------------------------------------------------- helpers
function label(scene, text, x, y, z, rot, opts) { const s = sign(text, opts); s.position.set(x, y, z); s.rotation.y = rot; scene.add(s); return s; }
function subtract(r, h) {
  if (h.x1 <= r.x0 || h.x0 >= r.x1 || h.z1 <= r.z0 || h.z0 >= r.z1) return [r];
  const out = [];
  if (h.z0 > r.z0) out.push({ x0: r.x0, x1: r.x1, z0: r.z0, z1: h.z0 });
  if (h.z1 < r.z1) out.push({ x0: r.x0, x1: r.x1, z0: h.z1, z1: r.z1 });
  const za = Math.max(r.z0, h.z0), zb = Math.min(r.z1, h.z1);
  if (h.x0 > r.x0) out.push({ x0: r.x0, x1: h.x0, z0: za, z1: zb });
  if (h.x1 < r.x1) out.push({ x0: h.x1, x1: r.x1, z0: za, z1: zb });
  return out;
}
const STAIR_HOLES = [{ x0: 22, x1: 31, z0: 22, z1: 28 }, { x0: 89, x1: 98, z0: -60, z1: -54 }];

// ---------------------------------------------------------------- courtyard and plinth
function plinthAndCourtyard(w, scene) {
  w.box(M.stone, SEN.x0 - 0.2, 0, SEN.z0 - 0.2, SEN.x1 + 0.2, G - 0.02, SEN.z1 + 0.2);
  w.floor(SEN.x0, SEN.z0, SEN.x1, SEN.z1, G);
  // synthetic court and badminton courts (photo: green turf, white lines, nets)
  w.box(M.court, CY.x0, G - 0.05, CY.z0, CY.x1, G + 0.005, CY.z1);
  const courts = [];
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
    const cx = 47 + i * 26, cz = -36 + j * 21;
    courts.push({ x: cx, z: cz });
    badmintonLines(w, cx, cz);
    w.box(M.darkMetal, cx - 3.15, G, cz - 0.04, cx - 3.05, G + 1.6, cz + 0.04, true);
    w.box(M.darkMetal, cx + 3.05, G, cz - 0.04, cx + 3.15, G + 1.6, cz + 0.04, true);
    w.box(M.white, cx - 3.05, G + 1.5, cz - 0.01, cx + 3.05, G + 1.55, cz + 0.01);
    const net = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 0.76), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    net.position.set(cx, G + 1.15, cz); scene.add(net);
  }
  w.courts = courts;
  // stage with steps at the north end of the courtyard (photo: steps up to a covered platform)
  const sz0 = CY.z0, sz1 = CY.z0 + 5;
  w.box(M.stone, CY.x0 + 8, G, sz0, CY.x1 - 8, G + 0.9, sz1 - 1.5, false);
  w.floor(CY.x0 + 8, sz0, CY.x1 - 8, sz1 - 1.5, G + 0.9);
  for (let k = 0; k < 3; k++) w.box(M.concrete, CY.x0 + 8, G, sz1 - 1.5 + k * 0.5, CY.x1 - 8, G + 0.9 - (k + 1) * 0.3, sz1 - 1 + k * 0.5);
  w.ramp(CY.x0 + 8, sz1 - 1.5, CY.x1 - 8, sz1, 'z', G + 0.9, G);
  label(scene, 'Satyameva Jayate', 60, G + 3.3, CY.z0 + 0.32, 0, { w: 9, h: 1.0, bg: '#7a1f2b', fg: '#ffd27a' });
  w.zone('Courtyard', 'Senior wing · badminton courts', CY.x0, CY.z0, CY.x1, CY.z1, -1, G + 3.5, { pri: 2 });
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

// ---------------------------------------------------------------- senior wing floors
const GRADE = ['XII', 'XI', 'X', 'IX'];
const SPECIAL = [
  { S: ['canteen', 'library', 'staff', 'sports', 'music'], N: ['art', 'medical', 'passage', 'class', 'class'] },
  { S: ['physics', 'chemistry', 'biology', 'class', 'class'], N: ['class', 'class', 'class', 'class', 'class'] },
  { S: ['laptop', 'computer', 'class', 'class', 'class'], N: ['class', 'class', 'class', 'class', 'class'] },
  { S: ['class', 'class', 'class', 'class', 'class'], N: ['class', 'class', 'class', 'class', 'class'] },
];
const NICE = { canteen: 'Canteen', library: 'Library', staff: 'Staff Room', sports: 'Sports Room', music: 'Music Room', art: 'Art Room', medical: 'Medical Room', physics: 'Physics Lab', chemistry: 'Chemistry Lab', biology: 'Biology Lab', laptop: 'Laptop Lab', computer: 'Computer Lab', washB: 'Boys Washroom', washG: 'Girls Washroom', passage: 'To the playground' };
const HINDI = { canteen: 'कैंटीन', library: 'पुस्तकालय', staff: 'स्टाफ़ रूम', physics: 'भौतिकी प्रयोगशाला', chemistry: 'रसायन प्रयोगशाला', biology: 'जीव विज्ञान', music: 'संगीत कक्ष', art: 'कला कक्ष', medical: 'चिकित्सा कक्ष', laptop: 'लैपटॉप लैब', computer: 'कंप्यूटर लैब' };

function split(a, b, n) { const out = []; for (let i = 0; i < n; i++) out.push([a + (b - a) * i / n, a + (b - a) * (i + 1) / n]); return out; }

function seniorFloor(w, scene, n) {
  const y = yF(n), top = y + FH - SL;
  const floorName = ['Ground floor', '1st floor', '2nd floor', '3rd floor'][n];
  // slab (ceiling of the floor below) and walkable floor for upper floors
  if (n > 0) {
    const bands = [
      { x0: 22, x1: 98, z0: 22, z1: 34 }, { x0: 22, x1: 98, z0: -66, z1: -54 },
      { x0: 22, x1: 34, z0: -54, z1: 22 }, { x0: 86, x1: 98, z0: -54, z1: 22 }];
    for (const b of bands) {
      let rs = [b]; for (const h of STAIR_HOLES) rs = rs.flatMap(r => subtract(r, h));
      for (const r of rs) {
        w.box(M.slab, r.x0, y - SL, r.z0, r.x1, y - 0.02, r.z1);
        w.box(M.tile, r.x0, y - 0.02, r.z0, r.x1, y, r.z1);
        w.floor(r.x0, r.z0, r.x1, r.z1, y);
      }
    }
  } else {
    // ground floor tiles inside the ring (courtyard keeps its turf)
    for (const r of [{ x0: 22, x1: 98, z0: 22, z1: 34 }, { x0: 22, x1: 98, z0: -66, z1: -54 }, { x0: 22, x1: 34, z0: -54, z1: 22 }, { x0: 86, x1: 98, z0: -54, z1: 22 }])
      w.box(M.tile, r.x0, G - 0.02, r.z0, r.x1, G + 0.004, r.z1);
  }
  w.zone('Senior Wing', floorName, SEN.x0, SEN.z0, SEN.x1, SEN.z1, y - 0.5, y + FH - 0.5, { indoor: true });
  w.zone('Senior Wing', floorName + ' · corridor', 31, -57, 89, 25, y - 0.5, y + FH - 0.5, { indoor: true, pri: 1 });

  // ----- exterior walls with windows (per room bays)
  const win = (a, b, k = 2) => { const out = []; for (let i = 0; i < k; i++) { const c = a + (b - a) * (i + 0.5) / k; out.push({ a: c - 0.9, b: c + 0.9, lo: y + 1.0, hi: y + 2.7 }); } return out; };
  const southBays = [[22, 34], ...split(34, 86, 5), [89, 98]], northBays = [[22, 31], ...split(34, 86, 5), [86, 98]];
  const westBays = [[-66, -54], ...split(-54, 22, 7), [22, 34]], eastBays = [[-66, -54], ...split(-54, 22, 7), [22, 34]];
  const opsS = southBays.flatMap(([a, b]) => win(a, b, b - a > 9 ? 2 : 1));
  const opsN = northBays.flatMap(([a, b]) => win(a, b, b - a > 9 ? 2 : 1));
  const opsW = westBays.flatMap(([a, b]) => win(a, b, b - a > 11 ? 2 : 1));
  const opsE = eastBays.flatMap(([a, b]) => win(a, b, b - a > 11 ? 2 : 1));
  if (n === 0) {
    const clear = (ops, a, b) => { for (let i = ops.length - 1; i >= 0; i--) if (ops[i].b > a && ops[i].a < b) ops.splice(i, 1); ops.push({ a, b, lo: y, hi: y + 3 }); };
    clear(opsW, 29.5, 32.5);   // door from reception corridor (SW core)
    clear(opsE, -63.5, -60.5); // back door (NE core)
    clear(opsN, 57.6, 62.4);   // passage to the playground
  }
  w.wall(M.plaster, 'x', 34 - WT / 2, 22, 98, y, top, WT, opsS);
  w.wall(M.plaster, 'x', -66 + WT / 2, 22, 98, y, top, WT, opsN);
  w.wall(M.plaster, 'z', 22 + WT / 2, -66, 34, y, top, WT, opsW);
  w.wall(M.plaster, 'z', 98 - WT / 2, -66, 34, y, top, WT, opsE);
  for (const o of [...opsS].filter(o => o.lo > y)) glassPane(w, 'x', 34 - WT / 2, o);
  for (const o of [...opsN].filter(o => o.lo > y)) glassPane(w, 'x', -66 + WT / 2, o);
  for (const o of [...opsW].filter(o => o.lo > y)) glassPane(w, 'z', 22 + WT / 2, o);
  for (const o of [...opsE].filter(o => o.lo > y)) glassPane(w, 'z', 98 - WT / 2, o);

  // ----- rooms
  const sp = SPECIAL[n];
  let ci = 0;
  const className = () => GRADE[n] + '-' + String.fromCharCode(65 + ci++);
  const mk = (type, x0, x1, z0, z1, door, board, arm) => {
    const r = { type, x0, x1, z0, z1, y, n, door, board, arm, name: type === 'class' ? className() : (NICE[type] || type) };
    rooms.push(r); return r;
  };
  split(34, 86, 5).forEach(([a, b], i) => mk(sp.S[i], a, b, 25, 34, 'n', 'w', 'S'));
  split(34, 86, 5).forEach(([a, b], i) => mk(sp.N[i], a, b, -66, -57, 's', 'e', 'N'));
  split(-54, 22, 7).forEach(([a, b], i) => mk(n === 0 && i === 6 ? 'class' : 'class', 22, 31, a, b, 'e', 's', 'W'));
  split(-54, 22, 7).forEach(([a, b], i) => mk('class', 89, 98, a, b, 'w', 'n', 'E'));
  mk(n % 2 ? 'washG' : 'washB', 89, 98, 22, 34, 'w', 'n', 'SE');
  mk(n % 2 ? 'washB' : 'washG', 22, 31, -66, -54, 'e', 's', 'NW');

  // partition walls between rooms in each arm
  for (const [a] of split(34, 86, 5).slice(1)) { w.wall(M.plasterIn, 'z', a, 25, 34, y, top, 0.2); w.wall(M.plasterIn, 'z', a, -66, -57, y, top, 0.2); }
  w.wall(M.plasterIn, 'z', 34, 25, 34, y, top, 0.2); w.wall(M.plasterIn, 'z', 86, -66, -57, y, top, 0.2);
  for (const [a] of split(-54, 22, 7).slice(1)) { w.wall(M.plasterIn, 'x', a, 22, 31, y, top, 0.2); w.wall(M.plasterIn, 'x', a, 89, 98, y, top, 0.2); }
  w.wall(M.plasterIn, 'x', 22, 22, 31, y, top, 0.2); w.wall(M.plasterIn, 'x', -54, 89, 98, y, top, 0.2);
  w.wall(M.plasterIn, 'x', 22, 89, 98, y, top, 0.2); w.wall(M.plasterIn, 'x', -54, 22, 31, y, top, 0.2);
  // closed service shafts at the SE and NW corners
  w.box(M.plasterIn, 86, y, 25, 89, top, 34, true); w.box(M.plasterIn, 31, y, -66, 34, top, -57, true);

  // gallery-side walls with doors and corridor windows
  const galleryWall = (axis, c, list) => {
    const ops = [];
    for (const r of list) {
      const a = axis === 'x' ? r.x0 : r.z0, b = axis === 'x' ? r.x1 : r.z1;
      const nearBoard = (r.board === 'w' || r.board === 'n');
      const d0 = r.type === 'passage' ? a + 0.6 : nearBoard ? a + 0.7 : b - 1.9;
      const dw = r.type === 'passage' ? (b - a) - 1.2 : 1.2;
      r.doorSpan = [d0, d0 + dw];
      ops.push({ a: d0, b: d0 + dw, lo: y, hi: y + 2.35, door: r });
      if (r.type !== 'passage' && !r.type.startsWith('wash')) { const m = (a + b) / 2 + (nearBoard ? 1 : -1); ops.push({ a: m - 1.5, b: m + 1.5, lo: y + 1.2, hi: y + 2.4 }); }
    }
    w.wall(M.plasterIn, axis, c, Math.min(...list.map(r => axis === 'x' ? r.x0 : r.z0)), Math.max(...list.map(r => axis === 'x' ? r.x1 : r.z1)), y, top, 0.25, ops);
    for (const o of ops) if (o.lo > y) glassPane(w, axis, c, o);
    for (const o of ops) if (o.door) doorLeaf(w, scene, axis, c, o, o.door);
  };
  const arm = a => rooms.filter(r => r.n === n && r.arm === a);
  galleryWall('x', 25, arm('S'));
  galleryWall('x', -57, arm('N'));
  galleryWall('z', 31, arm('W'));
  galleryWall('z', 89, arm('E'));
  // corner rooms: SE washroom door opens onto the gallery corner; NW likewise
  const se = arm('SE')[0], nw = arm('NW')[0];
  w.wall(M.plasterIn, 'z', 89, 22, 34, y, top, 0.25, [{ a: 22.6, b: 24.2, lo: y, hi: y + 2.35 }]);
  w.wall(M.plasterIn, 'z', 31, -66, -54, y, top, 0.25, [{ a: -55.8, b: -54.2, lo: y, hi: y + 2.35 }]);
  closedDoor(w, scene, 'z', 89, 22.6, 24.2, y, se); closedDoor(w, scene, 'z', 31, -55.8, -54.2, y, nw);
  w.wall(M.plasterIn, 'x', 25, 86, 89, y, top, 0.2); w.wall(M.plasterIn, 'z', 86, 25, 34, y, top, 0.2);
  w.wall(M.plasterIn, 'x', -57, 31, 34, y, top, 0.2); w.wall(M.plasterIn, 'z', 34, -66, -57, y, top, 0.2);

  // furnish
  for (const r of rooms.filter(r => r.n === n)) furnish(w, scene, r);

  // ----- courtyard edge: stone arcade on the ground floor, railings and white pillars above
  if (n === 0) arcade(w);
  else galleryRail(w, y);
  // gallery ceiling lights
  for (let x = 38; x < 86; x += 8) { tube(w, x, top - 0.05, 23.5, 'x'); tube(w, x, top - 0.05, -55.5, 'x'); }
  for (let z = -50; z < 22; z += 8) { tube(w, 32.5, top - 0.05, z, 'z'); tube(w, 87.5, top - 0.05, z, 'z'); }
  // notice board and water cooler in the corridor
  w.place('cooler', 35.2, y, 23.6, Math.PI / 2); w.solid(34.85, y, 23.3, 35.55, y + 1.3, 23.9);
  w.item({ x: 35.6, y: y + 1, z: 23.6, r: 1.6, label: 'Drink water', kind: 'water' });
  noticeBoard(w, scene, 53.6, y + 1.2, 25 - 0.14, Math.PI, n);
}

function glassPane(w, axis, c, o) {
  const t = 0.03;
  if (axis === 'x') { w.box(M.glass, o.a, o.lo, c - t, o.b, o.hi, c + t, true); w.box(M.frame, o.a, o.lo - 0.06, c - 0.17, o.b, o.lo, c + 0.17); w.box(M.white, (o.a + o.b) / 2 - 0.03, o.lo, c - 0.05, (o.a + o.b) / 2 + 0.03, o.hi, c + 0.05); }
  else { w.box(M.glass, c - t, o.lo, o.a, c + t, o.hi, o.b, true); w.box(M.frame, c - 0.17, o.lo - 0.06, o.a, c + 0.17, o.lo, o.b); w.box(M.white, c - 0.05, o.lo, (o.a + o.b) / 2 - 0.03, c + 0.05, o.hi, (o.a + o.b) / 2 + 0.03); }
}
function doorLeaf(w, scene, axis, c, o, r) {
  if (r.type === 'passage') return;
  // open leaf swung into the room, plus a room plate above the door
  const inside = (r.door === 'n' || r.door === 'w') ? 1 : -1;
  const lw = o.b - o.a;
  if (axis === 'x') w.box(M.woodDark, o.a, o.lo, c + inside * 0.1, o.a + 0.05, o.lo + 2.3, c + inside * (0.1 + lw), true);
  else w.box(M.woodDark, c + inside * 0.1, o.lo, o.a, c + inside * (0.1 + lw), o.lo + 2.3, o.a + 0.05, true);
  const mid = (o.a + o.b) / 2, out = -inside;
  const s = sign(r.name, { w: 1.5, h: 0.38, bg: '#7a1f2b', fg: '#fff', sub: HINDI[r.type] || null });
  if (axis === 'x') { s.position.set(mid, o.lo + 2.62, c + out * 0.14); s.rotation.y = out > 0 ? 0 : Math.PI; }
  else { s.position.set(c + out * 0.14, o.lo + 2.62, mid); s.rotation.y = out > 0 ? Math.PI / 2 : -Math.PI / 2; }
  scene.add(s);
}
function closedDoor(w, scene, axis, c, a, b, y, r) {
  w.box(M.woodDark, c - 0.06, y, a, c + 0.06, y + 2.35, b, true);
  const s = sign(NICE[r.type], { w: 1.4, h: 0.34, bg: '#2b4a7a', fg: '#fff' });
  const out = r.door === 'w' ? -1 : 1;
  s.position.set(c + out * 0.14, y + 2.6, (a + b) / 2); s.rotation.y = out > 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(s);
  w.item({ x: c + out * 0.6, y: y + 1, z: (a + b) / 2, r: 1.4, label: NICE[r.type], kind: 'locked', msg: 'Occupied. Thodi der baad try karo.' });
}

function arcade(w) {
  // stone-clad arches facing the courtyard (photo 3 and 8)
  const y = G, top = G + FH - SL, depth = 0.6;
  const runs = [
    { axis: 'x', c: CY.z1 + depth / 2, a: CY.x0, b: CY.x1 },
    { axis: 'x', c: CY.z0 - depth / 2, a: CY.x0, b: CY.x1 },
    { axis: 'z', c: CY.x0 - depth / 2, a: CY.z0, b: CY.z1 },
    { axis: 'z', c: CY.x1 + depth / 2, a: CY.z0, b: CY.z1 }];
  for (const r of runs) {
    const L = r.b - r.a, n = Math.round(L / 4.4), bay = L / n;
    for (let i = 0; i < n; i++) {
      const a = r.a + i * bay, b = a + bay;
      const shape = new THREE.Shape();
      shape.moveTo(0, 0); shape.lineTo(bay, 0); shape.lineTo(bay, top - y); shape.lineTo(0, top - y); shape.lineTo(0, 0);
      const ow = bay - 1.0, rad = ow / 2, sh = 2.4;
      const hole = new THREE.Path(); hole.moveTo(0.5, 0); hole.lineTo(0.5 + ow, 0); hole.lineTo(0.5 + ow, sh); hole.absarc(0.5 + rad, sh, rad, 0, Math.PI, false); hole.lineTo(0.5, 0);
      shape.holes.push(hole);
      const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 });
      const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / 4, uv.getY(k) / 4);
      const m = new THREE.Matrix4();
      if (r.axis === 'x') m.makeTranslation(a, y, r.c - depth / 2);
      else m.makeRotationY(-Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(r.c + depth / 2, y, a));
      w.geo(M.stone, g, m);
      // piers are solid
      if (r.axis === 'x') { w.solid(a, y, r.c - depth / 2, a + 0.5, top, r.c + depth / 2); w.solid(b - 0.5, y, r.c - depth / 2, b, top, r.c + depth / 2); }
      else { w.solid(r.c - depth / 2, y, a, r.c + depth / 2, top, a + 0.5); w.solid(r.c - depth / 2, y, b - 0.5, r.c + depth / 2, top, b); }
    }
  }
}
function galleryRail(w, y) {
  const h = 1.1, t = 0.14;
  const run = (axis, c, a, b) => {
    if (axis === 'x') w.box(M.lattice, a, y, c - t / 2, b, y + h, c + t / 2, true); else w.box(M.lattice, c - t / 2, y, a, c + t / 2, y + h, b, true);
    if (axis === 'x') w.box(M.white, a, y + h, c - 0.12, b, y + h + 0.08, c + 0.12); else w.box(M.white, c - 0.12, y + h, a, c + 0.12, y + h + 0.08, b);
    const n = Math.round((b - a) / 4.4);
    for (let i = 0; i <= n; i++) {
      const p = a + (b - a) * i / n;
      if (axis === 'x') w.box(M.white, p - 0.2, y, c - 0.2, p + 0.2, y + FH - SL, c + 0.2, true);
      else w.box(M.white, c - 0.2, y, p - 0.2, c + 0.2, y + FH - SL, p + 0.2, true);
    }
  };
  run('x', CY.z1 + 0.07, CY.x0, CY.x1); run('x', CY.z0 - 0.07, CY.x0, CY.x1);
  run('z', CY.x0 - 0.07, CY.z0, CY.z1); run('z', CY.x1 + 0.07, CY.z0, CY.z1);
  // slab edge band facing the courtyard
  w.box(M.white, CY.x0 - 0.1, y - SL - 0.1, CY.z1 - 0.1, CY.x1 + 0.1, y - 0.02, CY.z1 + 0.15);
  w.box(M.white, CY.x0 - 0.1, y - SL - 0.1, CY.z0 - 0.15, CY.x1 + 0.1, y - 0.02, CY.z0 + 0.1);
  w.box(M.white, CY.x0 - 0.15, y - SL - 0.1, CY.z0, CY.x0 + 0.1, y - 0.02, CY.z1);
  w.box(M.white, CY.x1 - 0.1, y - SL - 0.1, CY.z0, CY.x1 + 0.15, y - 0.02, CY.z1);
}
function tube(w, x, y, z, axis) {
  if (axis === 'x') w.box(M.tube, x - 0.6, y - 0.05, z - 0.04, x + 0.6, y, z + 0.04); else w.box(M.tube, x - 0.04, y - 0.05, z - 0.6, x + 0.04, y, z + 0.6);
  w.lights.push({ x, y: y - 0.3, z });
}
const NOTICES = [
  ['Annual Sports Day', 'All students of classes IX to XII to report to the playground at 8:00 AM on Friday. House colours compulsory. Participants meet Sir in the sports room.'],
  ['Pre-board Examinations', 'Pre-boards begin from the 15th. Date sheet is up outside the staff room. No re-tests will be conducted.'],
  ['Science Exhibition', 'Working models to be submitted in the Physics Lab by Thursday. Best model gets a trophy and a certificate.'],
  ['Inter-house Badminton', 'Trials in the courtyard after the last period. Bring your own racket. Shuttles provided.'],
  ['Lost and Found', 'One blue water bottle, one geometry box and a maroon blazer (size 36). Collect from the reception.'],
];
function noticeBoard(w, scene, x, y, z, rot, n) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), M.notice);
  m.position.set(x, y + 0.55, z); m.rotation.y = rot; scene.add(m);
  const [t, b] = NOTICES[n % NOTICES.length];
  w.item({ x: x + Math.sin(rot) * 0.8, y: y + 0.5, z: z + Math.cos(rot) * 0.8, r: 1.8, label: 'Read the notice board', kind: 'note', title: t, body: b });
}

// ---------------------------------------------------------------- rooms
function frame(r) {
  // local frame: u from the board wall into the room, v across. returns mapper
  const { x0, x1, z0, z1 } = r, m = 0.15;
  let U, V, P, yaw;
  if (r.board === 'w') { U = x1 - x0; V = z1 - z0; P = (u, v) => [x0 + u, z0 + v]; yaw = -Math.PI / 2; }
  else if (r.board === 'e') { U = x1 - x0; V = z1 - z0; P = (u, v) => [x1 - u, z1 - v]; yaw = Math.PI / 2; }
  else if (r.board === 'n') { U = z1 - z0; V = x1 - x0; P = (u, v) => [x1 - v, z0 + u]; yaw = Math.PI; }
  else { U = z1 - z0; V = x1 - x0; P = (u, v) => [x0 + v, z1 - u]; yaw = 0; }
  const box = (mat, u0, u1, v0, v1, ya, yb, solid) => { const [ax, az] = P(u0, v0), [bx, bz] = P(u1, v1); w.box(mat, ax, ya, az, bx, yb, bz, solid); };
  return { U, V, P, yaw, box, m };
}
function furnish(w, scene, r) {
  const f = frame(r), y = r.y, top = y + FH - SL;
  const inner = r.type !== 'passage' && !r.type.startsWith('wash');
  if (r.type === 'passage') {
    w.zone('Passage', 'Courtyard ⇄ playground', r.x0, r.z0, r.x1, r.z1, y - 0.5, y + 3.5, { pri: 3, indoor: true });
    tube(w, (r.x0 + r.x1) / 2, top - 0.05, (r.z0 + r.z1) / 2, 'x');
    return;
  }
  if (!inner) { w.box(M.white, r.x0 + 0.3, top - 0.03, r.z0 + 0.3, r.x1 - 0.3, top, r.z1 - 0.3); return; }
  w.zone(r.name, ['Ground floor', '1st floor', '2nd floor', '3rd floor'][r.n] + ' · Senior Wing', r.x0, r.z0, r.x1, r.z1, y - 0.5, y + FH - 0.5, { pri: 4, indoor: true });
  // pink dado (lower wall) on all four inner faces, white upper wall comes from plaster
  const d = 0.12, dh = y + 1.15, ds = r.doorSpan;
  const dado = (x0, z0, x1, z1) => w.box(M.pinkDado, x0, y, z0, x1, dh, z1);
  const cutX = (zc, a, b) => { if (ds && (r.door === 'n' || r.door === 's') && Math.abs(zc - (r.door === 'n' ? r.z0 : r.z1)) < 0.5) { dado(a, zc - 0.02, ds[0], zc + 0.02); dado(ds[1], zc - 0.02, b, zc + 0.02); } else dado(a, zc - 0.02, b, zc + 0.02); };
  const cutZ = (xc, a, b) => { if (ds && (r.door === 'e' || r.door === 'w') && Math.abs(xc - (r.door === 'w' ? r.x0 : r.x1)) < 0.5) { dado(xc - 0.02, a, xc + 0.02, ds[0]); dado(xc - 0.02, ds[1], xc + 0.02, b); } else dado(xc - 0.02, a, xc + 0.02, b); };
  cutX(r.z0 + d + 0.03, r.x0 + d, r.x1 - d); cutX(r.z1 - d - 0.03, r.x0 + d, r.x1 - d);
  cutZ(r.x0 + d + 0.03, r.z0 + d, r.z1 - d); cutZ(r.x1 - d - 0.03, r.z0 + d, r.z1 - d);
  // ceiling paint, fans, lights
  w.box(M.ceiling, r.x0 + 0.1, top - 0.02, r.z0 + 0.1, r.x1 - 0.1, top, r.z1 - 0.1);
  const [l1x, l1z] = f.P(f.U * 0.5, 0.25), [l2x, l2z] = f.P(f.U * 0.5, f.V - 0.25);
  const along = (r.board === 'w' || r.board === 'e') ? 'x' : 'z';
  tube(w, l1x, y + 2.95, l1z, along); tube(w, l2x, y + 2.95, l2z, along);
  for (const k of [0.33, 0.72]) { const [fx, fz] = f.P(f.U * k, f.V / 2); w.place('fanBase', fx, top, fz); w.fans.push({ x: fx, y: top - 0.42, z: fz }); }

  const T = TYPES[r.type] || TYPES.class; T(w, scene, r, f, y);
  // dustbin by the door
  const [bx, bz] = f.P(f.U - 0.5, r.door === 'n' || r.door === 'w' ? 0.5 : f.V - 0.5);
  w.place('dustbin', bx, y, bz);
}

function boardWall(w, scene, r, f, y, kind = 'white') {
  // whiteboard centred on the board wall, smart board to one side, clock above
  const [cx, cz] = f.P(0.17, f.V / 2);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.25), M.whiteboard);
  m.position.set(cx, y + 1.65, cz); m.rotation.y = f.yaw + Math.PI; scene.add(m);
  boards.push({ x: cx, y: y + 1.65, z: cz, rot: f.yaw + Math.PI, room: r });
  const [gx, gz] = f.P(0.18, f.V * 0.84);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.85), M.greenScreen);
  g.position.set(gx, y + 1.9, gz); g.rotation.y = f.yaw + Math.PI; scene.add(g);
  const [kx, kz] = f.P(0.17, f.V / 2);
  const clk = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), new THREE.MeshBasicMaterial({ color: 0x1f4fa0 }));
  clk.position.set(kx, y + 2.75, kz); clk.rotation.y = f.yaw + Math.PI; scene.add(clk);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.14, 20), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  face.position.copy(clk.position); face.rotation.copy(clk.rotation); face.translateZ(0.005); scene.add(face);
  const [px, pz] = f.P(f.U * 0.42, f.V / 2); w.place('projector', px, y + FH - SL, pz, f.yaw);
  // notice board on the back wall
  const [nx, nz] = f.P(f.U - 0.16, f.V / 2);
  const nb = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.1), M.notice); nb.position.set(nx, y + 1.7, nz); nb.rotation.y = f.yaw; scene.add(nb);
}
const deskRows = (f, u0, du) => { const out = []; for (let u = u0; u <= f.U - 1.0; u += du) out.push(u); return out; };

const TYPES = {
  class(w, scene, r, f, y) {
    boardWall(w, scene, r, f, y);
    const [tx, tz] = f.P(1.45, f.V * 0.36); w.place('teacherTable', tx, y, tz, f.yaw); col(w, f, 1.1, 1.8, f.V * 0.36 - 0.75, f.V * 0.36 + 0.75, y, 0.8);
    const [cx, cz] = f.P(0.85, f.V * 0.36); w.place('chair', cx, y, cz, f.yaw + Math.PI);
    r.teacherSpot = { ...xz(f.P(1.0, f.V * 0.62)), yaw: f.yaw + Math.PI };
    r.desks = [];
    const vs = [1.35, f.V / 2, f.V - 1.35];
    for (const u of deskRows(f, 2.9, 1.2)) for (const v of vs) {
      const [x, z] = f.P(u, v); w.place('desk', x, y, z, f.yaw);
      col(w, f, u - 0.42, u + 0.05, v - 0.62, v + 0.62, y, 0.8);
      col(w, f, u + 0.2, u + 0.55, v - 0.62, v + 0.62, y, 0.48);
      for (const dv of [-0.3, 0.3]) { const [sx, sz] = f.P(u + 0.36, v + dv); r.desks.push({ x: sx, z: sz, yaw: f.yaw, y }); }
    }
  },
  physics(w, scene, r, f, y) { lab(w, scene, r, f, y, 'physics'); },
  chemistry(w, scene, r, f, y) { lab(w, scene, r, f, y, 'chemistry'); },
  biology(w, scene, r, f, y) { lab(w, scene, r, f, y, 'biology'); },
  laptop(w, scene, r, f, y) {
    boardWall(w, scene, r, f, y); r.desks = [];
    for (const u of deskRows(f, 2.6, 1.9)) for (const v of [2.2, f.V - 2.2]) {
      const [x, z] = f.P(u, v); w.place('woodTable', x, y, z, f.yaw + Math.PI / 2 + Math.PI / 2);
      col(w, f, u - 0.5, u + 0.5, v - 1.2, v + 1.2, y, 0.8);
      for (const dv of [-0.75, 0, 0.75]) { const [lx, lz] = f.P(u - 0.15, v + dv); w.place('laptop', lx, y + 0.78, lz, f.yaw + Math.PI); const [sx, sz] = f.P(u + 0.75, v + dv); w.place('chair', sx, y, sz, f.yaw); r.desks.push({ x: sx, z: sz, yaw: f.yaw, y, chair: true }); }
    }
    w.item({ ...xz(f.P(2.6, 2.2)), y: y + 1, r: 1.8, label: 'Use a laptop', kind: 'laptop' });
  },
  computer(w, scene, r, f, y) {
    boardWall(w, scene, r, f, y); r.desks = [];
    for (let u = 1.6; u < f.U - 0.8; u += 1.3) for (const side of [0.45, f.V - 0.45]) {
      const [x, z] = f.P(u, side); const rot = side < 1 ? f.yaw - Math.PI / 2 : f.yaw + Math.PI / 2;
      w.place('teacherTable', x, y, z, rot);
      w.place('monitor', ...f.P(u, side < 1 ? 0.3 : f.V - 0.3).flatMap((q, i) => i ? [q] : [q, y + 0.79]), rot + Math.PI);
      col(w, f, u - 0.6, u + 0.6, side - 0.45, side + 0.45, y, 0.8);
      const [sx, sz] = f.P(u, side < 1 ? 1.25 : f.V - 1.25); w.place('chair', sx, y, sz, rot); r.desks.push({ x: sx, z: sz, yaw: rot + Math.PI, y, chair: true });
    }
  },
  library(w, scene, r, f, y) {
    for (let u = 0.4; u < f.U - 0.5; u += 1.3) { const [x, z] = f.P(u, 0.3); w.place('shelf', x, y, z, f.yaw - Math.PI / 2 - Math.PI); col(w, f, u - 0.62, u + 0.62, 0.1, 0.5, y, 2.1); }
    for (let u = 0.4; u < f.U - 2.5; u += 1.3) { const [x, z] = f.P(u, f.V - 0.3); w.place('shelf', x, y, z, f.yaw + Math.PI / 2 - Math.PI); col(w, f, u - 0.62, u + 0.62, f.V - 0.5, f.V - 0.1, y, 2.1); }
    for (const u of [0.25]) for (let v = 1.4; v < f.V - 1.2; v += 1.3) { const [x, z] = f.P(u, v); w.place('shelf', x, y, z, f.yaw + Math.PI); col(w, f, 0.05, 0.45, v - 0.62, v + 0.62, y, 2.1); }
    r.desks = [];
    for (const u of [3.2, 6.2]) { const [x, z] = f.P(u, f.V / 2); w.place('woodTable', x, y, z, f.yaw + Math.PI / 2); col(w, f, u - 0.5, u + 0.5, f.V / 2 - 1.2, f.V / 2 + 1.2, y, 0.8);
      for (const dv of [-0.7, 0.7]) for (const du of [-0.8, 0.8]) { const [sx, sz] = f.P(u + du, f.V / 2 + dv); w.place('chair', sx, y, sz, du < 0 ? f.yaw : f.yaw + Math.PI); r.desks.push({ x: sx, z: sz, yaw: du < 0 ? f.yaw + Math.PI : f.yaw, y, chair: true }); } }
    const s = sign('SILENCE PLEASE', { w: 2.2, h: 0.4, bg: '#1f4f7a', fg: '#fff', sub: 'कृपया शांति बनाए रखें' });
    const [sx, sz] = f.P(f.U - 0.14, f.V / 2); s.position.set(sx, y + 2.6, sz); s.rotation.y = f.yaw; scene.add(s);
    w.item({ ...xz(f.P(3.2, 1.2)), y: y + 1, r: 2, label: 'Pick up a book', kind: 'book' });
  },
  canteen(w, scene, r, f, y) {
    const [cx, cz] = f.P(0.9, f.V / 2); w.place('counter', cx, y, cz, f.yaw + Math.PI / 2 + Math.PI / 2 + Math.PI); col(w, f, 0.5, 1.3, f.V / 2 - 1.5, f.V / 2 + 1.5, y, 1.1);
    const menu = sign('CANTEEN MENU', { w: 3.2, h: 1.6, bg: '#1d3b2a', fg: '#ffe9a8', sub: 'Samosa ₹15 · Maggi ₹40 · Patties ₹20 · Cold coffee ₹35 · Juice ₹25' });
    const [mx, mz] = f.P(0.17, f.V / 2); menu.position.set(mx, y + 2.2, mz); menu.rotation.y = f.yaw + Math.PI; scene.add(menu);
    r.staffSpot = { ...xz(f.P(0.45, f.V / 2 + 0.6)), yaw: f.yaw + Math.PI };
    w.item({ ...xz(f.P(1.8, f.V / 2)), y: y + 1, r: 1.8, label: 'Order at the counter', kind: 'canteen' });
    r.desks = [];
    for (const u of [3.4, 5.8, 8.2]) for (const v of [2.2, f.V - 2.2]) { if (u > f.U - 1.2) continue; const [x, z] = f.P(u, v); w.place('steelTable', x, y, z, f.yaw); col(w, f, u - 0.8, u + 0.8, v - 0.4, v + 0.4, y, 0.8); for (const du of [-0.62, 0.62]) { const [sx, sz] = f.P(u + du, v); r.desks.push({ x: sx, z: sz, yaw: du > 0 ? f.yaw : f.yaw + Math.PI, y, bench: true }); } }
    w.place('cooler', ...f.P(f.U - 0.5, 0.5).flatMap((q, i) => i ? [q] : [q, y]), f.yaw);
  },
  staff(w, scene, r, f, y) {
    r.desks = [];
    for (const u of [2.5, 5.0]) { const [x, z] = f.P(u, f.V / 2); w.place('woodTable', x, y, z, f.yaw + Math.PI / 2); col(w, f, u - 0.5, u + 0.5, f.V / 2 - 1.2, f.V / 2 + 1.2, y, 0.8); for (const dv of [-0.7, 0.7]) for (const du of [-0.8, 0.8]) { const [sx, sz] = f.P(u + du, f.V / 2 + dv); w.place('chair', sx, y, sz, du < 0 ? f.yaw : f.yaw + Math.PI); } }
    for (let v = 1; v < f.V - 0.5; v += 1.0) { const [x, z] = f.P(f.U - 0.35, v); w.place('locker', x, y, z, f.yaw); col(w, f, f.U - 0.6, f.U - 0.1, v - 0.45, v + 0.45, y, 1.9); }
    r.staffSpot = { ...xz(f.P(2.5 - 0.8, f.V / 2 - 0.7)), yaw: f.yaw, sit: true };
  },
  sports(w, scene, r, f, y) { for (let v = 1; v < f.V - 1; v += 1.6) { const [x, z] = f.P(0.6, v); w.place('ballRack', x, y, z, f.yaw + Math.PI); col(w, f, 0.3, 0.9, v - 0.6, v + 0.6, y, 1.2); } const [x, z] = f.P(f.U / 2, f.V / 2); w.place('bench', x, y, z, f.yaw); r.staffSpot = { ...xz(f.P(3, f.V / 2)), yaw: f.yaw + Math.PI }; },
  music(w, scene, r, f, y) {
    const [kx, kz] = f.P(1.2, f.V / 2); w.place('keyboard', kx, y, kz, f.yaw + Math.PI); col(w, f, 1.0, 1.4, f.V / 2 - 0.6, f.V / 2 + 0.6, y, 0.9);
    w.item({ x: kx, y: y + 1, z: kz, r: 1.8, label: 'Play the keyboard', kind: 'piano' });
    const [tx, tz] = f.P(3.0, f.V * 0.3); w.place('tabla', tx, y, tz, f.yaw);
    w.item({ x: tx, y: y + 1, z: tz, r: 1.5, label: 'Play the tabla', kind: 'tabla' });
    for (let a = 0; a < 7; a++) { const ang = a / 7 * Math.PI * 1.4 - 0.2; const [x, z] = f.P(4.5 + Math.cos(ang) * 2.3, f.V / 2 + Math.sin(ang) * 2.6); w.place('chair', x, y, z, f.yaw + ang); }
    boardWall(w, scene, r, f, y);
  },
  art(w, scene, r, f, y) {
    for (let u = 2.5; u < f.U - 1; u += 2.2) for (const v of [2, f.V - 2]) { const [x, z] = f.P(u, v); w.place('easel', x, y, z, f.yaw + Math.PI); col(w, f, u - 0.3, u + 0.3, v - 0.45, v + 0.45, y, 1.6); }
    const pal = [0xe76f51, 0x2a9d8f, 0xe9c46a, 0x264653, 0xf4a261, 0x8ab17d, 0xb5838d];
    for (let i = 0; i < 6; i++) { const [x, z] = f.P(1.5 + i * 1.3, 0.13); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.7), new THREE.MeshLambertMaterial({ color: pal[i % pal.length] })); p.position.set(x, y + 1.9, z); p.rotation.y = f.yaw - Math.PI / 2 - (r.board === 'w' || r.board === 'e' ? 0 : 0); p.lookAt(...f.P(1.5 + i * 1.3, 2).flatMap((q, k) => k ? [q] : [q, y + 1.9])); scene.add(p); }
    const [tx, tz] = f.P(1.2, f.V / 2); w.place('woodTable', tx, y, tz, f.yaw + Math.PI / 2); col(w, f, 0.7, 1.7, f.V / 2 - 1.2, f.V / 2 + 1.2, y, 0.8);
  },
  medical(w, scene, r, f, y) {
    for (const u of [2, 4.5]) { const [x, z] = f.P(u, 1.2); w.place('bed', x, y, z, f.yaw + Math.PI / 2); col(w, f, u - 0.5, u + 0.5, 0.2, 2.2, y, 0.8); }
    const [x, z] = f.P(0.4, f.V - 1); w.place('firstaid', x, y, z, f.yaw + Math.PI); col(w, f, 0.2, 0.6, f.V - 1.5, f.V - 0.5, y, 1.6);
    const [tx, tz] = f.P(6.5, f.V - 2); w.place('teacherTable', tx, y, tz, f.yaw); r.staffSpot = { ...xz(f.P(7.2, f.V - 2)), yaw: f.yaw + Math.PI, sit: true };
    w.item({ x: tx, y: y + 1, z: tz, r: 2.2, label: 'Ask the nurse', kind: 'talk', who: 'Nurse', lines: ['Sir dard hai? Thoda rest kar lo, ye lo ORS.', 'Beta, pani peete raho. Garmi bahut hai aaj.', 'Bandage chahiye? Haan, ye lo.'] });
  },
};
function lab(w, scene, r, f, y, kind) {
  boardWall(w, scene, r, f, y); r.desks = [];
  for (const u of deskRows(f, 2.8, 2.1)) for (const v of [2.3, f.V - 2.3]) {
    const [x, z] = f.P(u, v); w.place('labTable', x, y, z, f.yaw + Math.PI);
    col(w, f, u - 0.48, u + 0.48, v - 1.5, v + 1.5, y, 0.95);
    for (const dv of [-1, 0, 1]) {
      const [ex, ez] = f.P(u - 0.15, v + dv * 0.95);
      w.place(kind === 'biology' ? 'microscope' : kind === 'chemistry' ? 'beakers' : 'beakers', ex, y + 0.95, ez, f.yaw);
      const [sx, sz] = f.P(u + 0.85, v + dv * 0.95); w.place('stool', sx, y, sz); r.desks.push({ x: sx, z: sz, yaw: f.yaw, y, stool: true });
    }
  }
  // wall shelf with bottles along the side
  for (let u = 2; u < f.U - 1; u += 1.3) { const [x, z] = f.P(u, f.V - 0.25); w.place('shelf', x, y, z, f.yaw + Math.PI / 2 - Math.PI); col(w, f, u - 0.62, u + 0.62, f.V - 0.45, f.V - 0.05, y, 2.1); }
  w.item({ ...xz(f.P(2.8, 2.3)), y: y + 1, r: 2, label: kind === 'physics' ? 'Do the experiment' : kind === 'chemistry' ? 'Mix the solutions' : 'Look in the microscope', kind: 'lab', lab: kind });
}
const xz = ([x, z]) => ({ x, z });
function col(w, f, u0, u1, v0, v1, y, h) { const [ax, az] = f.P(u0, v0), [bx, bz] = f.P(u1, v1); w.solid(ax, y, az, bx, y + h, bz); }

// ---------------------------------------------------------------- stairs
function stairCore(w, scene, tr, back) {
  // designed for the SW corner (x 22..34, z 22..34) then mapped by tr (identity or 180° turn)
  const R = (x0, z0, x1, z1) => { const a = tr({ x: x0, z: z0 }), b = tr({ x: x1, z: z1 }); return [Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)]; };
  const bx = (mat, x0, y0, z0, x1, y1, z1, s) => { const [a, b, c, d] = R(x0, z0, x1, z1); w.box(mat, a, y0, b, c, y1, d, s); };
  const flip = back; // a 180° turn reverses ramp direction along x
  for (let n = 0; n < NF; n++) {
    const y = yF(n), y2 = y + 2, y4 = y + FH;
    // lane A: x 31 -> 25.5 rising y -> y+2 ; lane B: x 25.5 -> 31 rising y+2 -> y+4
    const rampA = R(25.5, 22.3, 31, 25), rampB = R(25.5, 25, 31, 28), land = R(22.3, 22.3, 25.5, 28);
    if (!flip) { w.ramp(rampA[0], rampA[1], rampA[2], rampA[3], 'x', y2, y); w.ramp(rampB[0], rampB[1], rampB[2], rampB[3], 'x', y2, y4); }
    else { w.ramp(rampA[0], rampA[1], rampA[2], rampA[3], 'x', y, y2); w.ramp(rampB[0], rampB[1], rampB[2], rampB[3], 'x', y4, y2); }
    w.floor(land[0], land[1], land[2], land[3], y2);
    bx(M.marble, 22.3, y2 - 0.3, 22.3, 25.5, y2, 28);
    const steps = 13, run = 5.5 / steps, rise = 2 / steps;
    for (let k = 0; k < steps; k++) {
      bx(M.marble, 31 - (k + 1) * run, y + k * rise - 0.25, 22.3, 31 - k * run, y + (k + 1) * rise, 25);
      bx(M.marble, 25.5 + k * run, y2 + k * rise - 0.25, 25, 25.5 + (k + 1) * run, y2 + (k + 1) * rise, 28);
    }
    // separator wall between flights and core wall towards the lobby
    bx(M.plasterIn, 25.5, y, 24.9, 31, y4 - SL, 25.1, true);
    bx(M.plasterIn, 22, y, 27.9, 31, y4 - SL, 28.15, true);
    // steel handrail on the separator
    bx(M.steel, 25.5, y + 1.0, 24.82, 31, y + 1.05, 24.88); bx(M.steel, 25.5, y2 + 1.0, 25.12, 31, y2 + 1.05, 25.18);
    // lobby floor area of the core (z 28..34) and landing of floors is in floor slabs; light + sign
    const c = tr({ x: 32.5, z: 31 }); w.lights.push({ x: c.x, y: y + 3.3, z: c.z });
    const s = tr({ x: 28, z: 28.32 });
    const lab = sign(n < NF - 1 ? `Floor ${n} · ↑ ${['1st', '2nd', '3rd', 'Roof'][n]}` : 'Floor 3 · ↑ Roof', { w: 1.8, h: 0.4, bg: '#2b4a7a', fg: '#fff' });
    lab.position.set(s.x, y + 2.2, s.z); lab.rotation.y = back ? Math.PI : 0; scene.add(lab);
    w.zone('Staircase', ['Ground floor', '1st floor', '2nd floor', '3rd floor'][n], ...R(22, 22, 34, 28).slice(0, 2), ...R(22, 22, 34, 28).slice(2), y - 0.5, y + FH - 0.5, { pri: 5, indoor: true });
  }
  // roof: stair cabin (mumty) above the core with a door to the roof
  const yr = yF(NF);
  bx(M.plaster, 22, yr, 22, 22.3, yr + 3, 28.15, true);
  bx(M.plaster, 22, yr, 22, 34, yr + 3, 22.3, true);
  bx(M.plaster, 22, yr, 28, 34, yr + 3, 28.3, true);
  bx(M.plaster, 33.7, yr + 2.4, 22, 34, yr + 3, 28.3);
  bx(M.taupe, 21.8, yr + 3, 21.8, 34.2, yr + 3.35, 28.5);
  bx(M.steel, 31, yr, 22.3, 31.06, yr + 1.1, 25, true);
  if (!back) {
    // ground floor lobby by reception: welcome board
    const wb = sign('SENIOR WING', { w: 3, h: 0.7, bg: '#7a1f2b', fg: '#fff', sub: 'Classes IX – XII · Labs · Library · Canteen' });
    wb.position.set(28, G + 2.7, 33.68); wb.rotation.y = Math.PI; scene.add(wb);
    w.zone('Senior Wing', 'Entrance lobby', 22, 28, 34, 34, G - 0.5, G + 3.5, { pri: 5, indoor: true });
  } else {
    w.zone('Senior Wing', 'Back entrance', 86, -66, 98, -60, G - 0.5, G + 3.5, { pri: 5, indoor: true });
  }
}

// ---------------------------------------------------------------- senior wing roof & exterior
function seniorRoof(w, scene) {
  const y = yF(NF);
  const bands = [{ x0: 22, x1: 98, z0: 22, z1: 34 }, { x0: 22, x1: 98, z0: -66, z1: -54 }, { x0: 22, x1: 34, z0: -54, z1: 22 }, { x0: 86, x1: 98, z0: -54, z1: 22 }];
  for (const b of bands) {
    let rs = [b]; for (const h of STAIR_HOLES) rs = rs.flatMap(r => subtract(r, h));
    for (const r of rs) { w.box(M.slab, r.x0, y - SL, r.z0, r.x1, y, r.z1); w.box(M.concrete, r.x0, y - 0.01, r.z0, r.x1, y + 0.01, r.z1); w.floor(r.x0, r.z0, r.x1, r.z1, y); }
  }
  // parapets
  const ph = 1.1;
  w.box(M.plaster, 22, y, 33.75, 98, y + ph, 34, true); w.box(M.plaster, 22, y, -66, 98, y + ph, -65.75, true);
  w.box(M.plaster, 22, y, -66, 22.25, y + ph, 34, true); w.box(M.plaster, 97.75, y, -66, 98, y + ph, 34, true);
  w.box(M.plaster, CY.x0, y, CY.z1 - 0.1, CY.x1, y + ph, CY.z1 + 0.15, true); w.box(M.plaster, CY.x0, y, CY.z0 - 0.15, CY.x1, y + ph, CY.z0 + 0.1, true);
  w.box(M.plaster, CY.x0 - 0.15, y, CY.z0, CY.x0 + 0.1, y + ph, CY.z1, true); w.box(M.plaster, CY.x1 - 0.1, y, CY.z0, CY.x1 + 0.15, y + ph, CY.z1, true);
  // black water tanks and solar panels: every Indian school roof
  for (const [x, z] of [[40, 30], [44, 30], [80, -62], [76, -62], [92, 0], [92, -20]]) { w.place('tank', x, y, z); w.solid(x - 1, y, z - 1, x + 1, y + 1.9, z + 1); }
  for (let x = 50; x < 72; x += 2) for (const z of [29, 31.5]) w.place('solar', x, y, z);
  for (let z = -40; z < 10; z += 2.2) w.place('solar', 27, y, z, Math.PI / 2);
  w.zone('Rooftop', 'Senior Wing · water tanks and solar panels', SEN.x0, SEN.z0, SEN.x1, SEN.z1, y - 0.5, y + 5, { pri: 2 });
}
function seniorExterior(w, scene) {
  // brown floor bands and a heavy cornice (photo: taupe bands, cream walls)
  for (let n = 1; n <= NF; n++) {
    const y = yF(n) - SL - 0.05, t = n === NF ? 1.0 : 0.3, o = n === NF ? 0.35 : 0.12;
    const mat = n === NF ? M.taupe : M.brownBand;
    w.box(mat, SEN.x0 - o, y, SEN.z1 - 0.05, SEN.x1 + o, y + t, SEN.z1 + o);
    w.box(mat, SEN.x0 - o, y, SEN.z0 - o, SEN.x1 + o, y + t, SEN.z0 + 0.05);
    w.box(mat, SEN.x0 - o, y, SEN.z0, SEN.x0 + 0.05, y + t, SEN.z1);
    w.box(mat, SEN.x1 - 0.05, y, SEN.z0, SEN.x1 + o, y + t, SEN.z1);
  }
  w.box(M.taupe, SEN.x0 - 0.35, yF(NF) + 0.75, SEN.z1 - 0.2, SEN.x1 + 0.35, yF(NF) + 1.25, SEN.z1 + 0.35);
  // tower bays with arched recesses on the front face
  for (const x of [44.4, 75.6, 87.5]) {
    w.box(M.plaster, x - 1.5, 0, 34, x + 1.5, yF(NF) + 2.2, 35.2, true);
    w.box(M.taupe, x - 1.8, yF(NF) + 2.2, 33.8, x + 1.8, yF(NF) + 2.9, 35.5);
    w.box(M.frame, x - 0.9, yF(2) + 0.6, 35.2, x + 0.9, yF(3) + 1.8, 35.25);
    const arch = new THREE.Mesh(new THREE.CircleGeometry(0.9, 16, 0, Math.PI), M.frame); arch.position.set(x, yF(3) + 1.8, 35.26); scene.add(arch);
  }
  // white vertical fins between bays
  for (const x of [34, 54.8, 65.2]) w.box(M.white, x - 0.15, G, 34, x + 0.15, yF(NF) - 0.4, 34.35);
  w.map.push({ k: 'bld', x0: SEN.x0, z0: SEN.z0, x1: SEN.x1, z1: SEN.z1 }, { k: 'court', x0: CY.x0, z0: CY.z0, x1: CY.x1, z1: CY.z1 });
  // back door canopy and steps
  w.box(M.taupe, 98, yF(1) - 1, -64, 100.5, yF(1) - 0.75, -60);
  label(scene, 'Playground →', 98.2, G + 3.0, -62, Math.PI / 2, { w: 2.4, h: 0.45, bg: '#2b4a7a' });
}

// ---------------------------------------------------------------- reception block
function reception(w, scene) {
  const x0 = -22, x1 = 22, z0 = 14, z1 = 44, y = G, H = 12;
  w.box(M.stone, x0 - 0.2, 0, z0, x1, y - 0.02, z1 + 0.2);
  w.floor(x0, z0, x1, z1, y);
  w.box(M.marble, x0, y - 0.02, z0, x1, y + 0.004, z1);
  // portico in front
  w.box(M.marble, -8, 0, z1, 8, y, 50, false); w.floor(-8, z1, 8, 50, y);
  for (let k = 0; k < 3; k++) w.box(M.marble, -8, 0, 50 + k * 0.5, 8, y - (k + 1) * 0.15, 50.5 + k * 0.5);
  w.ramp(-8, 50, 8, 51.5, 'z', y, 0);
  for (const x of [-7, -3.2, 3.2, 7]) { w.box(M.white, x - 0.35, y, 48.6, x + 0.35, y + 6, 49.3, true); w.box(M.taupe, x - 0.45, y + 5.8, 48.5, x + 0.45, y + 6.1, 49.4); }
  w.box(M.taupe, -8.5, y + 6, 44, 8.5, y + 6.7, 50);
  w.box(M.white, -8.5, y + 6.7, 44, 8.5, y + 7.0, 50.2);
  label(scene, 'MODERN VIDYA NIKETAN', 0, y + 8.0, 50.25, 0, { w: 14, h: 1.1, bg: '#efe3d0', fg: '#7a1f2b', weight: 800 });
  label(scene, 'Aravali Hills · Faridabad', 0, y + 7.15, 50.25, 0, { w: 7, h: 0.5, bg: '#efe3d0', fg: '#6b5040' });
  label(scene, 'Satyameva Jayate', 0, y + 6.35, 50.05, 0, { w: 4, h: 0.45, bg: '#8d6e57', fg: '#ffe2a8' });

  // exterior walls: ground floor with real openings; upper storeys as facade
  const g0 = y, g1 = y + 4 - SL;
  const fw = [];
  for (const c of [-17, -12, 12, 17]) fw.push({ a: c - 1.1, b: c + 1.1, lo: g0 + 0.9, hi: g0 + 2.9 });
  fw.push({ a: -3, b: 3, lo: g0, hi: g0 + 3.2 });
  w.wall(M.plaster, 'x', z1 - 0.15, x0, x1, g0, g1, 0.3, fw);
  for (const o of fw.filter(o => o.lo > g0)) glassPane(w, 'x', z1 - 0.15, o);
  // sliding glass doors (animated in main.js)
  w.recDoors = [];
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(3, 3.1, 0.05), M.glass); m.position.set(s * 1.5, g0 + 1.55, z1 - 0.15); scene.add(m);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(3, 0.08, 0.08), M.gold); fr.position.y = 1.5; m.add(fr);
    w.recDoors.push({ mesh: m, base: s * 1.5, s });
  }
  w.recDoorCol = w.solid(-3, g0, z1 - 0.2, 3, g0 + 3.2, z1 - 0.1);
  w.wall(M.plaster, 'x', z0 + 0.15, x0, x1, g0, g1, 0.3, [{ a: -2, b: 2, lo: g0, hi: g0 + 2.6 }]); // back door to the assembly ground
  for (let k = 0; k < 3; k++) w.box(M.marble, -2.5, 0, z0 - 0.5 - k * 0.5, 2.5, G - k * 0.15, z0 - k * 0.5);
  w.ramp(-2.5, z0 - 1.5, 2.5, z0, 'z', 0, G);
  label(scene, 'Assembly Ground →', 0, g0 + 2.9, z0 + 0.32, Math.PI, { w: 2.8, h: 0.42, bg: '#7a1f2b' });
  w.wall(M.plaster, 'z', x0 + 0.15, z0, z1, g0, g1, 0.3, [{ a: 36, b: 38, lo: g0 + 1, hi: g0 + 2.8 }]);
  w.wall(M.plaster, 'z', x1 - 0.15, z0, z1, g0, g1, 0.3, [{ a: 29.5, b: 32.5, lo: g0, hi: g0 + 2.8 }]);
  // upper storeys (facade) and roof
  w.box(M.slab, x0, g1, z0, x1, g1 + SL, z1);
  w.box(M.facade, x0 - 0.05, g1 + SL, z1 - 0.3, x1 + 0.05, y + H, z1);
  w.box(M.facade, x0 - 0.05, g1 + SL, z0, x1 + 0.05, y + H, z0 + 0.3);
  w.box(M.facade, x0 - 0.05, g1 + SL, z0, x0 + 0.25, y + H, z1);
  w.box(M.facade, x1 - 0.25, g1 + SL, z0, x1, y + H, z1);
  w.box(M.slab, x0, y + H - SL, z0, x1, y + H, z1);
  w.box(M.taupe, x0 - 0.4, y + H - 0.2, z0 - 0.4, x1 + 0.4, y + H + 0.9, z1 + 0.4);
  for (let n = 1; n < 3; n++) w.box(M.brownBand, x0 - 0.15, y + n * 4 - 0.1, z1, x1 + 0.15, y + n * 4 + 0.15, z1 + 0.15);
  // rounded tower bays at the front corners (photo 7, 9)
  for (const x of [-20, 20]) {
    const cyl = new THREE.CylinderGeometry(3, 3, H + 2.5, 20, 1, false, -Math.PI / 2, Math.PI);
    w.geo(M.plaster, cyl, new THREE.Matrix4().makeTranslation(x, (H + 2.5) / 2, z1));
    w.solid(x - 3, 0, z1, x + 3, H + 2.5, z1 + 3);
    const cap = new THREE.CylinderGeometry(3.35, 3.35, 0.8, 20, 1, false, -Math.PI / 2, Math.PI);
    w.geo(M.taupe, cap, new THREE.Matrix4().makeTranslation(x, H + 2.9, z1));
    for (let n = 0; n < 3; n++) { const a = new THREE.Mesh(new THREE.CircleGeometry(0.75, 14, 0, Math.PI), M.frame); a.position.set(x, 4 + n * 3.5 + 1.6, z1 + 3.01); scene.add(a); w.box(M.frame, x - 0.75, 4 + n * 3.5, z1 + 2.98, x + 0.75, 4 + n * 3.5 + 1.6, z1 + 3.02); }
  }
  // interior partitions: lobby x -8..8; west principal (z 30..44) and VP (z 18..30); east admission and accounts
  const ih = g1;
  w.wall(M.plasterIn, 'z', -8, z0, z1, g0, ih, 0.2, [{ a: 37, b: 38.4, lo: g0, hi: g0 + 2.4 }, { a: 23, b: 24.4, lo: g0, hi: g0 + 2.4 }]);
  w.wall(M.plasterIn, 'x', 30, x0, -8, g0, ih, 0.2);
  w.wall(M.plasterIn, 'x', 18, x0, -8, g0, ih, 0.2, [{ a: -16, b: -14.6, lo: g0, hi: g0 + 2.4 }]);
  w.wall(M.plasterIn, 'z', 8, z0, z1, g0, ih, 0.2, [{ a: 28.5, b: 33.5, lo: g0, hi: g0 + 3.0 }, { a: 38, b: 39.4, lo: g0, hi: g0 + 2.4 }, { a: 20, b: 21.4, lo: g0, hi: g0 + 2.4 }]);
  w.wall(M.plasterIn, 'x', 34, 8, x1, g0, ih, 0.2);
  w.wall(M.plasterIn, 'x', 28, 8, x1, g0, ih, 0.2);
  w.box(M.ceiling, x0, g1 - 0.02, z0, x1, g1, z1);
  // principal & VP doors: wooden, open with E
  w.doors = w.doors || [];
  officeDoor(w, scene, -8, 37, 38.4, g0, 'Principal', 'प्रधानाचार्य');
  officeDoor(w, scene, -8, 23, 24.4, g0, 'Vice Principal', 'उप-प्रधानाचार्य');
  // lobby: reception desk, backdrop, chandelier, sofas, trophies
  w.box(M.woodDark, -3.2, g0, 22.2, 3.2, g0 + 1.1, 23.2, true);
  w.box(M.marble, -3.4, g0 + 1.1, 22.0, 3.4, g0 + 1.18, 23.4);
  w.box(M.wood, -6, g0, 14.3, 6, g1 - 0.3, 14.6);
  label(scene, 'MODERN VIDYA NIKETAN', 0, g0 + 2.6, 14.62, 0, { w: 7, h: 0.8, bg: '#5b3a26', fg: '#ffd27a', weight: 800, sub: 'Aravali Hills · Satyameva Jayate' });
  label(scene, 'RECEPTION', 0, g0 + 1.4, 23.42, 0, { w: 2.2, h: 0.3, bg: '#5b3a26', fg: '#ffd27a' });
  w.recSpot = { x: 0, z: 21.5, yaw: 0 };
  w.place('boss', 0, g0, 21.2, 0);
  w.item({ x: 0, y: g0 + 1, z: 24, r: 2.2, label: 'Talk to the receptionist', kind: 'npc', npc: 'reception' });
  const ch = new THREE.Group();
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), M.chandelier); b.position.set(Math.cos(a) * 0.9, -Math.abs(Math.sin(a * 2)) * 0.3, Math.sin(a) * 0.9); ch.add(b); }
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), M.gold); ch.add(core);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8), M.gold); rod.position.y = 0.5; ch.add(rod);
  ch.position.set(0, g1 - 1.0, 32); scene.add(ch);
  w.lights.push({ x: 0, y: g1 - 1.2, z: 32 }, { x: 0, y: g1 - 0.5, z: 22 }, { x: 0, y: g1 - 0.5, z: 40 });
  for (const [x, z, r] of [[-6.5, 30, Math.PI / 2], [6.5, 30, -Math.PI / 2], [-6.5, 36, Math.PI / 2]]) { w.place('sofa', x, g0, z, r); w.solid(x - 0.45, g0, z - 1, x + 0.45, g0 + 0.8, z + 1); }
  for (const [x, z] of [[-7, 43], [7, 43], [-7, 25], [7, 25]]) { w.place('pot', x, g0, z); w.solid(x - 0.25, g0, z - 0.25, x + 0.25, g0 + 0.8, z + 0.25); }
  w.place('trophy', -7.7, g0, 33, Math.PI / 2); w.solid(-7.95, g0, 32, -7.5, g0 + 2, 34);
  w.place('trophy', 7.7, g0, 36, -Math.PI / 2); w.solid(7.5, g0, 35, 7.95, g0 + 2, 37);
  w.item({ x: -6.8, y: g0 + 1, z: 33, r: 1.6, label: 'Look at the trophies', kind: 'note', title: 'Trophy cabinet', body: 'Inter-school Basketball Champions · Zonal Swimming, Gold · Science Olympiad, Silver · Best Choir, District Level. The house cups sit on top, polished every Monday.' });
  // principal office
  w.place('execDesk', -15, g0, 39.5, 0); w.solid(-16, g0, 39, -14, g0 + 0.85, 40);
  w.place('boss', -15, g0, 41.2, Math.PI); w.principalSpot = { x: -15, z: 41.1, yaw: Math.PI };
  for (const x of [-15.8, -14.2]) w.place('chair', x, g0, 38.2, 0);
  for (let x = -21; x < -16; x += 1.3) w.place('shelf', x, g0, 43.6, Math.PI);
  w.solid(-21.7, g0, 43.4, -15.9, g0 + 2.1, 43.85);
  w.box(M.saffron, -10, g0 + 2.2, 43.7, -9, g0 + 2.4, 43.72); w.box(M.white, -10, g0 + 2.0, 43.7, -9, g0 + 2.2, 43.72); w.box(M.green, -10, g0 + 1.8, 43.7, -9, g0 + 2.0, 43.72);
  w.zone("Principal's Office", 'Reception block', x0, 30, -8, z1, g0 - 0.5, g0 + 4, { pri: 6, indoor: true });
  // VP office
  w.place('execDesk', -15, g0, 24, 0); w.solid(-16, g0, 23.5, -14, g0 + 0.85, 24.5); w.place('boss', -15, g0, 25.6, Math.PI); w.vpSpot = { x: -15, z: 25.5, yaw: Math.PI };
  for (const x of [-15.8, -14.2]) w.place('chair', x, g0, 22.6, 0);
  w.zone("Vice Principal's Office", 'Reception block', x0, 18, -8, 30, g0 - 0.5, g0 + 4, { pri: 6, indoor: true });
  // east side
  w.place('counter', 15, g0, 39, 0); w.solid(13.5, g0, 38.6, 16.5, g0 + 1.1, 39.4);
  label(scene, 'Admission Enquiry', 15, g0 + 2.4, 43.68, Math.PI, { w: 3, h: 0.45, bg: '#2b4a7a' });
  w.item({ x: 15, y: g0 + 1, z: 38, r: 1.8, label: 'Ask about admissions', kind: 'talk', who: 'Admission desk', lines: ['Admission forms April se milenge. Brochure le jao.', 'Fee structure notice board pe laga hai, beta.', 'Transport ke liye bus route list ye rahi.'] });
  w.zone('Admission Office', 'Reception block', 8, 34, x1, z1, g0 - 0.5, g0 + 4, { pri: 6, indoor: true });
  for (let x = 10; x < 21; x += 1.8) { w.place('woodTable', x, g0, 18, 0, null, 0.6); }
  w.zone('Accounts Office', 'Reception block', 8, z0, x1, 28, g0 - 0.5, g0 + 4, { pri: 6, indoor: true });
  w.zone('Corridor', 'To the senior wing', 8, 28, x1, 34, g0 - 0.5, g0 + 4, { pri: 6, indoor: true });
  w.zone('Reception', 'Main building · lobby', -8, z0, 8, z1, g0 - 0.5, g0 + 7, { pri: 5, indoor: true });
  w.zone('Main entrance', 'Portico', -8, 44, 8, 52, -1, 7, { pri: 5 });
  label(scene, 'Senior Wing →', 15, g0 + 2.7, 28.12, 0, { w: 2.6, h: 0.45, bg: '#7a1f2b' });
  for (const [x, z] of [[-15, 37], [-15, 24], [15, 39], [15, 21], [15, 31], [-3, 18], [3, 18]]) w.lights.push({ x, y: g1 - 0.4, z });
  w.map.push({ k: 'bld', x0, z0, x1, z1 });
}
function officeDoor(w, scene, x, a, b, y, name, hindi) {
  const pivot = new THREE.Group(); pivot.position.set(x + 0.08, y, b); scene.add(pivot);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.35, b - a), M.woodDark); leaf.position.set(0, 1.175, -(b - a) / 2); leaf.castShadow = true; pivot.add(leaf);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), M.gold); knob.position.set(0.06, 1.05, -(b - a) + 0.12); pivot.add(knob);
  const col = w.solid(x - 0.06, y, a, x + 0.1, y + 2.35, b);
  const s = sign(name, { w: 1.6, h: 0.42, bg: '#5b3a26', fg: '#ffd27a', sub: hindi }); s.position.set(x + 0.13, y + 2.65, (a + b) / 2); s.rotation.y = Math.PI / 2; scene.add(s);
  const d = { pivot, col, open: false, t: 0, name };
  w.doors.push(d);
  w.item({ x: x + 0.7, y: y + 1, z: (a + b) / 2, r: 1.6, label: () => d.open ? 'Close the door' : `Open ${name}'s door`, kind: 'door', door: d });
}

// ---------------------------------------------------------------- junior wing (closed)
function juniorWing(w, scene) {
  const x0 = -98, x1 = -22, z0 = -66, z1 = 34, H = yF(NF);
  w.box(M.stone, x0 - 0.2, 0, z0 - 0.2, x1 + 0.2, G, z1 + 0.2);
  // outer shell with facade texture, a hollow courtyard inside (seen from the roof of the senior wing)
  const t = 12;
  for (const [a, b, c, d] of [[x0, z1 - t, x1, z1], [x0, z0, x1, z0 + t], [x0, z0, x0 + t, z1], [x1 - t, z0, x1, z1]]) {
    w.box(M.facade, a, G, b, c, H, d, true);
    w.box(M.concrete, a, H - 0.01, b, c, H + 0.01, d);
  }
  w.box(M.grass, x0 + t, G, z0 + t, x1 - t, G + 0.02, z1 - t);
  for (let n = 1; n <= NF; n++) {
    const y = yF(n) - SL - 0.05, th = n === NF ? 1.0 : 0.3, o = n === NF ? 0.35 : 0.12, mat = n === NF ? M.taupe : M.brownBand;
    w.box(mat, x0 - o, y, z1 - 0.05, x1 + o, y + th, z1 + o); w.box(mat, x0 - o, y, z0 - o, x1 + o, y + th, z0 + 0.05);
    w.box(mat, x0 - o, y, z0, x0 + 0.05, y + th, z1); w.box(mat, x1 - 0.05, y, z0, x1 + o, y + th, z1);
  }
  w.box(M.plaster, x0, H, z1 - 0.25, x1, H + 1.1, z1); w.box(M.plaster, x0, H, z0, x1, H + 1.1, z0 + 0.25);
  w.box(M.plaster, x0, H, z0, x0 + 0.25, H + 1.1, z1); w.box(M.plaster, x1 - 0.25, H, z0, x1, H + 1.1, z1);
  for (const x of [-94, -58, -26]) {
    w.box(M.plaster, x - 2.2, 0, 34, x + 2.2, H + 2.2, 35.2, true); w.box(M.taupe, x - 2.5, H + 2.2, 33.8, x + 2.5, H + 2.9, 35.5);
    w.box(M.frame, x - 0.9, yF(2) + 0.6, 35.2, x + 0.9, yF(3) + 1.8, 35.25);
    const arch = new THREE.Mesh(new THREE.CircleGeometry(0.9, 16, 0, Math.PI), M.frame); arch.position.set(x, yF(3) + 1.8, 35.26); scene.add(arch);
  }
  for (const [x, z] of [[-40, 28], [-80, -60], [-60, 28]]) w.place('tank', x, H, z);
  // closed entrance with a sign
  w.box(M.woodDark, -60.5, G, 34.0, -57.5, G + 2.8, 34.2, true);
  label(scene, 'JUNIOR WING', -59, G + 3.4, 34.25, 0, { w: 3.6, h: 0.75, bg: '#2b6cb0', fg: '#fff', sub: 'Nursery – VIII' });
  w.item({ x: -59, y: G + 1, z: 35.2, r: 2, label: 'Junior wing door', kind: 'locked', msg: 'Junior wing sirf chhote bachchon ke liye hai. Entry band hai.' });
  w.zone('Junior Wing', 'Nursery – VIII · closed to seniors', x0, z0, x1, z1 + 2, -1, H + 3);
  w.map.push({ k: 'bld2', x0, z0, x1, z1 });
}

// ---------------------------------------------------------------- front grounds
function grounds(w, scene) {
  // boundary wall with pillars
  const bw = (axis, c, a, b, gaps = []) => {
    w.wall(M.plaster, axis, c, a, b, 0, 2.3, 0.35, gaps.map(([p, q]) => ({ a: p, b: q, lo: 0, hi: 9 })));
    let segs = [[a, b]]; for (const [p, q] of gaps) segs = segs.flatMap(([s, e]) => (q <= s || p >= e) ? [[s, e]] : [[s, p], [q, e]].filter(([u, v]) => v - u > 0.1));
    for (const [s, e] of segs) {
      if (axis === 'x') w.box(M.taupe, s, 2.3, c - 0.25, e, 2.45, c + 0.25); else w.box(M.taupe, c - 0.25, 2.3, s, c + 0.25, 2.45, e);
      for (let p = s; p <= e; p += 4) { if (axis === 'x') w.box(M.plaster, p - 0.3, 0, c - 0.3, p + 0.3, 2.7, c + 0.3, true); else w.box(M.plaster, c - 0.3, 0, p - 0.3, c + 0.3, 2.7, p + 0.3, true); }
    }
  };
  bw('x', 104, -125, 125, [[-7, 7]]);
  bw('z', -125, -185, 104); bw('z', 125, -185, 104); bw('x', -185, -125, 125);
  // gate: big pillars, name arch, lamps, sliding iron gate, guard cabin
  for (const x of [-8, 8]) { w.box(M.stone, x - 1, 0, 103, x + 1, 5.5, 105, true); w.box(M.taupe, x - 1.2, 5.5, 102.8, x + 1.2, 5.9, 105.2); w.place('gateLamp', x, 5.9, 104); }
  w.box(M.taupe, -9, 6.4, 103.6, 9, 7.6, 104.4);
  label(scene, 'MODERN VIDYA NIKETAN', 0, 7.0, 104.42, 0, { w: 15, h: 1.0, bg: '#7a1f2b', fg: '#ffd27a', weight: 800, sub: 'Aravali Hills · Faridabad' });
  label(scene, 'MODERN VIDYA NIKETAN', 0, 7.0, 103.58, Math.PI, { w: 15, h: 1.0, bg: '#7a1f2b', fg: '#ffd27a', weight: 800, sub: 'Have a great day!' });
  for (let x = -14; x < -7.2; x += 0.25) w.box(M.darkMetal, x, 0.1, 104.4, x + 0.05, 2.2, 104.45, false);
  w.box(M.darkMetal, -14, 0.1, 104.3, -7.2, 0.2, 104.55, false); w.box(M.darkMetal, -14, 2.1, 104.3, -7.2, 2.2, 104.55, false);
  w.box(M.plaster, 10, 0, 97, 13.5, 2.8, 100.5, true); w.box(M.taupe, 9.6, 2.8, 96.6, 13.9, 3.1, 100.9);
  w.box(M.glass, 9.98, 1.0, 97.5, 10.02, 2.3, 100, false);
  label(scene, 'SECURITY', 11.75, 2.45, 100.52, 0, { w: 1.6, h: 0.3, bg: '#2b2b2b' });
  w.guardSpot = { x: 6.5, z: 101.5, yaw: Math.PI / 2 };
  w.zone('Main Gate', 'MVN Aravali Hills', -14, 96, 14, 106, -1, 8, { pri: 3 });
  // driveway with palms (the main approach from the photos)
  w.box(M.pavers, -5, 0, 52, 5, 0.02, 104);
  for (let z = 56; z < 102; z += 7.5) for (const x of [-7, 7]) { w.place('palm', x, 0, z, rnd() * 6); w.solid(x - 0.3, 0, z - 0.3, x + 0.3, 9, z + 0.3); w.place('flowers', x, 0, z + 3.4, Math.PI / 2); }
  w.zone('Driveway', 'Palm avenue to reception', -6, 52, 6, 96, -1, 8, { pri: 2 });
  // lawns
  w.box(M.grass, -124, 0, 36, -5, 0.015, 103.6); w.box(M.grass, 5, 0, 36, 124, 0.015, 103.6);
  w.box(M.pavers, -22, 0, 44, 22, 0.02, 52);
  // flag pole and small fountain
  w.box(M.stone, 18, 0, 73, 22, 0.5, 77, false); w.floor(18, 73, 22, 77, 0.5);
  w.box(M.white, 19.92, 0.5, 74.92, 20.08, 12, 75.08, true);
  const flag = new THREE.Group(); flag.position.set(20.1, 10.6, 75); scene.add(flag);
  const fc = [0xff9933, 0xffffff, 0x138808];
  for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5, 8, 1), new THREE.MeshLambertMaterial({ color: fc[i], side: THREE.DoubleSide })); p.position.set(1.2, 1.0 - i * 0.5, 0); flag.add(p); }
  const chakra = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.17, 16), new THREE.MeshBasicMaterial({ color: 0x000080, side: THREE.DoubleSide })); chakra.position.set(1.2, 0.5, 0.01); flag.add(chakra);
  w.flag = flag;
  w.zone('Front lawn', 'Flag post', 8, 60, 40, 90, -1, 12, { pri: 1 });
  const ft = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.3, 0.7, 28), M.stone); ft.position.set(-28, 0.35, 72); scene.add(ft); w.solid(-31, 0, 69, -25, 0.7, 75);
  const fw2 = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.1, 28), M.water); fw2.position.set(-28, 0.62, 72); scene.add(fw2);
  const spout = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.2, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xcfefff, transparent: true, opacity: 0.45, depthWrite: false })); spout.position.set(-28, 1.7, 72); scene.add(spout); w.spout = spout;
  // bus parking with yellow school buses
  w.box(M.asphalt, 30, 0, 50, 118, 0.02, 96);
  for (let i = 0; i < 5; i++) busParked(w, scene, 40 + i * 15, 0, 64, 0);
  for (let i = 0; i < 4; i++) busParked(w, scene, 47 + i * 15, 0, 84, Math.PI);
  label(scene, 'BUS PARKING', 32, 2.4, 96.2, Math.PI, { w: 3, h: 0.5, bg: '#2b2b2b', fg: '#ffd23f' });
  w.zone('Bus parking', 'School buses', 30, 50, 118, 96, -1, 6, { pri: 1 });
  // hedges along the front of the building
  for (let x = -96; x < 97; x += 2.4) { if (Math.abs(x) < 24) continue; w.place('bush', x, 0, 36.9); }
  for (let x = -120; x < -40; x += 8) { const z = 58 + ((x / 8) % 2 ? 7 : 0); w.place('neem', x, 0, z, rnd() * 6); w.solid(x - 0.4, 0, z - 0.4, x + 0.4, 4, z + 0.4); }
  for (let x = -122; x < 124; x += 9) { if (Math.abs(x) < 16) continue; w.place('ashoka', x, 0, 101.5, 0); w.solid(x - 0.2, 0, 101.3, x + 0.2, 4, 101.7); }
  // cycle stand near the junior wing
  w.box(M.taupe, -50, 2.6, 40, -36, 2.75, 44); for (const x of [-49.8, -36.2]) for (const z of [40.2, 43.8]) w.box(M.darkMetal, x - 0.06, 0, z - 0.06, x + 0.06, 2.6, z + 0.06, true);
  for (let x = -49; x < -37; x += 0.9) w.place('cycle', x, 0, 42, Math.PI / 2 + rr(-0.1, 0.1));
  w.zone('Cycle stand', 'Front yard', -50, 39, -36, 45, -1, 4, { pri: 2 });
  w.map.push({ k: 'road', x0: -5, z0: 52, x1: 5, z1: 104 }, { k: 'grass', x0: -124, z0: 36, x1: -5, z1: 103.6 }, { k: 'grass', x0: 5, z0: 36, x1: 124, z1: 103.6 }, { k: 'park', x0: 30, z0: 50, x1: 118, z1: 96 });
}
function busParked(w, scene, x, y, z, rot) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; scene.add(g);
  const add = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = true; g.add(m); return m; };
  add(new THREE.BoxGeometry(2.5, 2.6, 9.5), M.yellow, 0, 1.8, 0);
  add(new THREE.BoxGeometry(2.52, 0.9, 8.4), M.glass, 0, 2.4, -0.3);
  add(new THREE.BoxGeometry(2.54, 0.25, 9.52), M.brownBand, 0, 1.2, 0);
  for (const [px, pz] of [[-1.1, 3], [1.1, 3], [-1.1, -3], [1.1, -3]]) add(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 12).rotateZ(Math.PI / 2), M.rubber, px, 0.5, pz);
  const s = sign('SCHOOL BUS', { w: 2.2, h: 0.4, bg: '#f2b705', fg: '#111' }); s.position.set(0, 3.25, 4.77); g.add(s);
  const s2 = sign('MVN · Route ' + (1 + Math.floor(rnd() * 18)), { w: 2.3, h: 0.32, bg: '#f2b705', fg: '#7a1f2b' }); s2.position.set(1.27, 1.9, 0); s2.rotation.y = Math.PI / 2; g.add(s2);
  const c = Math.cos(rot), s3 = Math.sin(rot);
  const hw = Math.abs(c) * 1.3 + Math.abs(s3) * 4.8, hd = Math.abs(s3) * 1.3 + Math.abs(c) * 4.8;
  w.solid(x - hw, 0, z - hd, x + hw, 3.2, z + hd);
}

// ---------------------------------------------------------------- back grounds: field, courts, pool, play area
function assembly(w, scene) {
  // morning assembly ground between the two wings, behind reception
  w.box(M.pavers, -21.8, 0, -66, 21.8, 0.02, 14);
  w.box(M.stone, -8, 0, -64, 8, 1.0, -58); w.floor(-8, -64, 8, -58, 1.0);
  for (let k = 0; k < 2; k++) w.box(M.stone, -8, 0, -58 + k * 0.6, 8, 1.0 - (k + 1) * 0.35, -57.4 + k * 0.6);
  w.ramp(-8, -58, 8, -56.8, 'z', 1.0, 0);
  w.box(M.taupe, -8.5, 4.6, -64.5, 8.5, 4.9, -57.5); for (const x of [-8, 8]) for (const z of [-64, -58]) w.box(M.white, x - 0.15, 1.0, z - 0.15, x + 0.15, 4.6, z + 0.15, true);
  w.box(M.woodDark, -0.5, 1.0, -61, 0.5, 2.1, -60.4, true);
  w.box(M.darkMetal, -0.03, 2.1, -60.6, 0.03, 2.5, -60.5);
  label(scene, 'Morning Assembly · 7:50 AM', 0, 4.2, -57.45, 0, { w: 5, h: 0.5, bg: '#7a1f2b', fg: '#ffd27a' });
  for (let x = -18; x <= 18; x += 3) for (let z = -50; z < 8; z += 2) w.box(M.lineY, x - 0.15, 0.021, z, x + 0.15, 0.024, z + 0.3);
  for (const [x, z] of [[-19, 10], [19, 10], [-19, -40], [19, -40]]) { w.place('neem', x, 0, z, rnd() * 6); w.solid(x - 0.4, 0, z - 0.4, x + 0.4, 4, z + 0.4); }
  w.zone('Assembly Ground', 'Between the junior and senior wings', -22, -66, 22, 14, -1, 8, { pri: 2 });
  w.assembly = { x0: -17, x1: 17, z0: -48, z1: 6 };
  w.map.push({ k: 'park', x0: -22, z0: -66, x1: 22, z1: 14 });
}
function backGrounds(w, scene) {
  assembly(w, scene);
  w.box(M.field, -124, 0, -184, 124, 0.012, -67);
  // cricket pitch and football goals
  w.box(M.pitch, -42, 0, -137, -39, 0.02, -115);
  for (const z of [-135.5, -116.5]) w.box(M.line, -42, 0.021, z, -39, 0.024, z + 0.06);
  for (const x of [-40.9, -40.1]) for (const z of [-136, -116]) w.box(M.woodDark, x, 0, z, x + 0.05, 0.71, z + 0.05);
  w.place('goal', -110, 0, -128, Math.PI / 2); w.place('goal', 25, 0, -128, Math.PI / 2);
  for (const x of [-110, 25]) { w.solid(x - 0.1, 0, -131.8, x + 0.1, 2.5, -131.6); w.solid(x - 0.1, 0, -124.4, x + 0.1, 2.5, -124.2); }
  w.zone('Playground', 'Cricket and football', -124, -184, 30, -86, -1, 20);
  w.field = { x0: -104, x1: 19, z0: -152, z1: -114 };
  // basketball courts (concrete, red and green painted zones like the photo)
  for (const cx of [48, 68]) {
    w.box(M.concrete, cx - 8, 0, -116, cx + 8, 0.05, -84); w.floor(cx - 8, -116, cx + 8, -84, 0.05);
    w.box(M.redPaint, cx - 7.5, 0.05, -115.5, cx + 7.5, 0.055, -100.2); w.box(M.greenPaint, cx - 7.5, 0.05, -99.8, cx + 7.5, 0.055, -84.5);
    for (const z of [-115.5, -84.5]) w.box(M.line, cx - 7.5, 0.056, z - 0.03, cx + 7.5, 0.058, z + 0.03);
    w.box(M.line, cx - 7.5, 0.056, -100.03, cx + 7.5, 0.058, -99.97);
    w.box(M.line, cx - 7.53, 0.056, -115.5, cx - 7.47, 0.058, -84.5); w.box(M.line, cx + 7.47, 0.056, -115.5, cx + 7.53, 0.058, -84.5);
    for (const [z, rot] of [[-117.3, 0], [-82.7, Math.PI]]) { w.place('hoop', cx, 0.05, z, rot); w.solid(cx - 0.12, 0, z - 0.12, cx + 0.12, 3, z + 0.12); }
  }
  w.hoops = [{ x: 48, z: -115.4 }, { x: 48, z: -84.6 }, { x: 68, z: -115.4 }, { x: 68, z: -84.6 }];
  w.zone('Basketball courts', 'Playground', 40, -116, 76, -84, -1, 10, { pri: 2 });
  // volleyball with a pergola and benches (photo 2)
  w.box(M.sand, 88, 0, -112, 112, 0.03, -88);
  for (const x of [89.5, 110.5]) w.box(M.darkMetal, x - 0.06, 0, -100.06, x + 0.06, 2.5, -99.94, true);
  for (let x = 89.6; x < 110.4; x += 0.6) w.box(M.line, x, 1.5, -100.02, x + 0.02, 2.43, -99.98);
  w.box(M.white, 89.5, 2.43, -100.04, 110.5, 2.5, -99.96); w.box(M.white, 89.5, 1.45, -100.03, 110.5, 1.5, -99.97);
  for (const [a, b, c, d] of [[91, -109, 109, -108.95], [91, -91.05, 109, -91], [91, -109, 91.05, -91], [108.95, -109, 109, -91]]) w.box(M.line, a, 0.031, b, c, 0.034, d);
  w.vball = { x0: 91, x1: 109, z0: -109, z1: -91 };
  for (let z = -114; z > -170; z -= 3.2) { w.box(M.darkMetal, 82, 0, z - 0.12, 82.25, 3, z + 0.12, true); w.box(M.darkMetal, 85.75, 0, z - 0.12, 86, 3, z + 0.12, true); }
  for (let z = -114; z > -170; z -= 0.45) w.box(M.darkMetal, 81.8, 3, z - 0.08, 86.2, 3.12, z);
  w.box(M.pavers, 82, 0, -170, 86, 0.03, -113);
  for (let z = -118; z > -168; z -= 6) { w.place('bench', 83.2, 0, z, Math.PI / 2); w.solid(82.9, 0, z - 0.8, 83.5, 0.8, z + 0.8); }
  w.zone('Volleyball', 'Pergola walk', 82, -170, 112, -86, -1, 10, { pri: 2 });
  // swimming pool with stone tiers (photo 1)
  const px0 = -118, px1 = -84, pz0 = -110, pz1 = -88;
  w.box(M.concrete, px0, 0, pz0, px1, 0.3, pz0 + 3); w.box(M.concrete, px0, 0, pz1 - 3, px1, 0.3, pz1);
  w.box(M.concrete, px0, 0, pz0 + 3, px0 + 3, 0.3, pz1 - 3); w.box(M.concrete, px1 - 3, 0, pz0 + 3, px1, 0.3, pz1 - 3);
  w.floor(px0, pz0, px1, pz0 + 3, 0.3); w.floor(px0, pz1 - 3, px1, pz1, 0.3); w.floor(px0, pz0, px0 + 3, pz1, 0.3); w.floor(px1 - 3, pz0, px1, pz1, 0.3);
  const wx0 = px0 + 3, wx1 = px1 - 3, wz0 = pz0 + 3, wz1 = pz1 - 3;
  w.hole(wx0, wz0, wx1, wz1);
  w.floor(wx0, wz0, wx1, wz1, -1.4);
  w.box(M.poolTile, wx0, -1.6, wz0, wx1, -1.4, wz1, false);
  w.box(M.poolTile, wx0 - 0.1, -1.6, wz0 - 0.1, wx1 + 0.1, 0.31, wz0, false); w.box(M.poolTile, wx0 - 0.1, -1.6, wz1, wx1 + 0.1, 0.31, wz1 + 0.1, false);
  w.box(M.poolTile, wx0 - 0.1, -1.6, wz0, wx0, 0.31, wz1, false); w.box(M.poolTile, wx1, -1.6, wz0, wx1 + 0.1, 0.31, wz1, false);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(wx1 - wx0, wz1 - wz0), M.water); water.rotation.x = -Math.PI / 2; water.position.set((wx0 + wx1) / 2, 0.12, (wz0 + wz1) / 2); scene.add(water);
  M.water.map.repeat.set((wx1 - wx0) / 4, (wz1 - wz0) / 4);
  for (let i = 1; i < 6; i++) { const z = wz0 + (wz1 - wz0) * i / 6; w.box(M.red, wx0, 0.1, z - 0.04, wx1, 0.16, z + 0.04); }
  w.pool = { x0: wx0, x1: wx1, z0: wz0, z1: wz1, y: 0.12 };
  // tiered stone seating along the west side and a stone wall behind
  for (let k = 0; k < 4; k++) { const h = 0.5 + (3 - k) * 0.45, a = px0 - 6 + k * 1.2; w.box(M.stone, a, 0, pz0, a + 1.2, h, pz1); w.floor(a, pz0, a + 1.2, pz1, h); }
  w.solid(px0 - 6.5, 0, pz0, px0 - 6, 3, pz1);
  w.box(M.stone, px0 - 6.5, 0, pz0 - 0.5, px1, 2.4, pz0, true);
  w.box(M.plaster, px1 + 1, 0, pz0, px1 + 7, 3.4, pz0 + 8, true); w.box(M.taupe, px1 + 0.8, 3.4, pz0 - 0.2, px1 + 7.2, 3.7, pz0 + 8.2);
  label(scene, 'CHANGING ROOMS', px1 + 0.98, 2.7, pz0 + 4, -Math.PI / 2, { w: 3, h: 0.45, bg: '#1f4f7a' });
  w.box(M.white, px1 + 2, 0, pz1 - 1, px1 + 2.15, 3.2, pz1 - 0.85, true); w.box(M.white, px1 + 1.4, 3.0, pz1 - 1.6, px1 + 2.8, 3.2, pz1 - 0.2);
  w.zone('Swimming Pool', 'Bina swimming cap entry nahi', px0 - 6, pz0, px1 + 7, pz1 + 2, -3, 8, { pri: 3 });
  w.map.push({ k: 'water', x0: wx0, z0: wz0, x1: wx1, z1: wz1 });
  // junior play area with soft mats, seesaws, slides, swings
  w.box(M.mats, -80, 0, -84, -40, 0.06, -70); w.floor(-80, -84, -40, -70, 0.06);
  for (let i = 0; i < 3; i++) { w.place('seesaw', -74 + i * 5, 0.06, -80); w.solid(-75.6 + i * 5, 0, -80.2, -72.4 + i * 5, 0.9, -79.8); }
  for (const x of [-58, -52]) { w.place('slide', x, 0.06, -77); w.solid(x - 0.45, 0, -78, x + 0.45, 1.9, -76.5); }
  w.place('swing', -45, 0.06, -76); w.solid(-46.7, 0, -76.2, -46.3, 2.6, -75.8); w.solid(-43.7, 0, -76.2, -43.3, 2.6, -75.8);
  w.zone('Play area', 'Junior playground', -80, -84, -40, -70, -1, 6, { pri: 2 });
  // trees around the field
  for (let x = -118; x < 120; x += 11) { w.place('neem', x, 0, -180, rnd() * 6); w.solid(x - 0.4, 0, -180.4, x + 0.4, 4, -179.6); }
  for (let z = -175; z < -70; z += 12) { w.place('neem', 120, 0, z, rnd() * 6); w.solid(119.6, 0, z - 0.4, 120.4, 4, z + 0.4); }
  for (const [x, z] of [[30, -78], [36, -95], [78, -125], [-15, -78], [5, -80]]) { w.place('neem', x, 0, z, rnd() * 6); w.solid(x - 0.4, 0, z - 0.4, x + 0.4, 4, z + 0.4); }
  for (const [x, z] of [[-90, -72], [-100, -78], [-120, -76], [-84, -114], [-110, -114]]) { w.place('palm', x, 0, z, rnd() * 6); w.solid(x - 0.3, 0, z - 0.3, x + 0.3, 9, z + 0.3); }
  w.map.push({ k: 'field', x0: -124, z0: -184, x1: 124, z1: -67 }, { k: 'court2', x0: 40, z0: -116, x1: 56, z1: -84 }, { k: 'court2', x0: 60, z0: -116, x1: 76, z1: -84 });
}
