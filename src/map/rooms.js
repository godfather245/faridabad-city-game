// Shared building pieces: room furnishing by type, doors, windows, signs, lights.
// Used by the campus builder (mvn.js). Units are metres, y up.
import * as THREE from 'three';
import { M, sign, rnd, rr, pick } from '../engine/look.js';

export const G = 0.45, FH = 4, SL = 0.3, NF = 4;
export const yF = n => G + n * FH;
export const rooms = [];      // all enterable rooms (for NPC placement)
export const boards = [];
export const FLOOR = ['Ground floor', '1st floor', '2nd floor', '3rd floor'];

export function label(scene, text, x, y, z, rot, opts) { const s = sign(text, opts); s.position.set(x, y, z); s.rotation.y = rot; scene.add(s); return s; }
export const NICE = { canteen: 'Canteen', library: 'Library', staff: 'Staff Room', sports: 'Sports Room', music: 'Music Room', art: 'Art Room', medical: 'Medical Room', physics: 'Physics Lab', chemistry: 'Chemistry Lab', biology: 'Biology Lab', laptop: 'Laptop Lab', computer: 'Computer Lab', washB: 'Boys Washroom', washG: 'Girls Washroom', passage: 'To the playground' };
export const HINDI = { canteen: 'कैंटीन', library: 'पुस्तकालय', staff: 'स्टाफ़ रूम', physics: 'भौतिकी प्रयोगशाला', chemistry: 'रसायन प्रयोगशाला', biology: 'जीव विज्ञान', music: 'संगीत कक्ष', art: 'कला कक्ष', medical: 'चिकित्सा कक्ष', laptop: 'लैपटॉप लैब', computer: 'कंप्यूटर लैब' };
export function glassPane(w, axis, c, o) {
  const t = 0.03;
  if (axis === 'x') { w.box(M.glass, o.a, o.lo, c - t, o.b, o.hi, c + t, true); w.box(M.frame, o.a, o.lo - 0.06, c - 0.17, o.b, o.lo, c + 0.17); w.box(M.white, (o.a + o.b) / 2 - 0.03, o.lo, c - 0.05, (o.a + o.b) / 2 + 0.03, o.hi, c + 0.05); }
  else { w.box(M.glass, c - t, o.lo, o.a, c + t, o.hi, o.b, true); w.box(M.frame, c - 0.17, o.lo - 0.06, o.a, c + 0.17, o.lo, o.b); w.box(M.white, c - 0.05, o.lo, (o.a + o.b) / 2 - 0.03, c + 0.05, o.hi, (o.a + o.b) / 2 + 0.03); }
}
export function doorLeaf(w, scene, axis, c, o, r) {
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
export function closedDoor(w, scene, axis, c, a, b, y, r) {
  w.box(M.woodDark, c - 0.06, y, a, c + 0.06, y + 2.35, b, true);
  const s = sign(NICE[r.type], { w: 1.4, h: 0.34, bg: '#2b4a7a', fg: '#fff' });
  const out = r.door === 'w' ? -1 : 1;
  s.position.set(c + out * 0.14, y + 2.6, (a + b) / 2); s.rotation.y = out > 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(s);
  w.item({ x: c + out * 0.6, y: y + 1, z: (a + b) / 2, r: 1.4, label: NICE[r.type], kind: 'locked', msg: 'Occupied. Thodi der baad try karo.' });
}

export function tube(w, x, y, z, axis) {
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
const S = o => (o.userData.merge = true, o);   // static decoration: mergeSigns() folds these into few draw calls
export function noticeBoard(w, scene, x, y, z, rot, n) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), M.notice);
  m.position.set(x, y + 0.55, z); m.rotation.y = rot; scene.add(S(m));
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
function washroom(w, scene, r, f, y) {
  // cubicles along the far wall, a row of basins with a mirror near the door
  w.zone(r.name, FLOOR[r.n] + ' · ' + (r.wing || 'Senior Wing'), r.x0, r.z0, r.x1, r.z1, y - 0.5, y + FH - 0.5, { pri: 4, indoor: true });
  for (let v = 0.4; v < f.V - 1.2; v += 1.3) {
    const [ax, az] = f.P(0, v), [bx, bz] = f.P(1.5, v + 0.06); w.box(M.metal, Math.min(ax, bx), y, Math.min(az, bz), Math.max(ax, bx), y + 2.0, Math.max(az, bz), true);
  }
  for (let v = 1.0; v < f.V - 1.5; v += 0.9) { const [x, z] = f.P(f.U - 0.35, v); w.box(M.white, x - 0.3, y + 0.8, z - 0.3, x + 0.3, y + 0.9, z + 0.3); }
  const [mx, mz] = f.P(f.U - 0.12, f.V / 2); const mir = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(1, f.V - 3), 1), new THREE.MeshPhongMaterial({ color: 0xbfd7e6, shininess: 120, specular: 0xffffff })); mir.position.set(mx, y + 1.6, mz); mir.rotation.y = f.yaw; scene.add(S(mir));
  w.item({ ...xz(f.P(f.U - 0.9, f.V / 2)), y: y + 1, r: 1.6, label: 'Wash your face', kind: 'water' });
  w.lights.push({ x: (r.x0 + r.x1) / 2, y: y + FH - SL - 0.1, z: (r.z0 + r.z1) / 2 });
}
export function furnish(w, scene, r) {
  const f = frame(r), y = r.y, top = y + FH - SL;
  const inner = r.type !== 'passage' && !r.type.startsWith('wash');
  if (r.type === 'passage') {
    w.zone('Passage', 'Courtyard ⇄ playground', r.x0, r.z0, r.x1, r.z1, y - 0.5, y + 3.5, { pri: 3, indoor: true });
    tube(w, (r.x0 + r.x1) / 2, top - 0.05, (r.z0 + r.z1) / 2, 'x');
    return;
  }
  if (!inner) { w.box(M.white, r.x0 + 0.3, top - 0.03, r.z0 + 0.3, r.x1 - 0.3, top, r.z1 - 0.3); if (r.type.startsWith('wash')) washroom(w, scene, r, f, y); return; }
  w.zone(r.name, FLOOR[r.n] + ' · ' + (r.wing || 'Senior Wing'), r.x0, r.z0, r.x1, r.z1, y - 0.5, y + FH - 0.5, { pri: 4, indoor: true });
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
  m.position.set(cx, y + 1.65, cz); m.rotation.y = f.yaw + Math.PI; scene.add(S(m));
  boards.push({ x: cx, y: y + 1.65, z: cz, rot: f.yaw + Math.PI, room: r });
  const [gx, gz] = f.P(0.18, f.V * 0.84);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.85), M.greenScreen);
  g.position.set(gx, y + 1.9, gz); g.rotation.y = f.yaw + Math.PI; scene.add(S(g));
  const [kx, kz] = f.P(0.17, f.V / 2);
  const clk = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), new THREE.MeshBasicMaterial({ color: 0x1f4fa0 }));
  clk.position.set(kx, y + 2.75, kz); clk.rotation.y = f.yaw + Math.PI; scene.add(S(clk));
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.14, 20), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  face.position.copy(clk.position); face.rotation.copy(clk.rotation); face.translateZ(0.005); scene.add(S(face));
  const [px, pz] = f.P(f.U * 0.42, f.V / 2); w.place('projector', px, y + FH - SL, pz, f.yaw);
  // notice board on the back wall
  const [nx, nz] = f.P(f.U - 0.16, f.V / 2);
  const nb = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.1), M.notice); nb.position.set(nx, y + 1.7, nz); nb.rotation.y = f.yaw; scene.add(S(nb));
}
const deskRows = (f, u0, du) => { const out = []; for (let u = u0; u <= f.U - 1.0; u += du) out.push(u); return out; };

const TYPES = {
  class(w, scene, r, f, y) {
    boardWall(w, scene, r, f, y);
    const [tx, tz] = f.P(1.45, f.V * 0.36); w.place('teacherTable', tx, y, tz, f.yaw); col(w, f, 1.1, 1.8, f.V * 0.36 - 0.75, f.V * 0.36 + 0.75, y, 0.8);
    const [cx, cz] = f.P(0.85, f.V * 0.36); w.place('chair', cx, y, cz, f.yaw + Math.PI);
    r.teacherSpot = { ...xz(f.P(1.0, f.V * 0.62)), yaw: f.yaw + Math.PI };
    r.desks = [];
    // paired desks 1.24 m wide in columns with 0.5 m aisles (photo: pink desks, three to six columns)
    const nc = Math.max(2, Math.floor((f.V - 1.0) / 1.75)), gap = (f.V - nc * 1.24) / (nc + 1);
    const vs = []; for (let i = 0; i < nc; i++) vs.push(gap + 0.62 + i * (1.24 + gap));
    for (const u of deskRows(f, 2.9, 1.15)) for (const v of vs) {
      const [x, z] = f.P(u, v); w.place('desk', x, y, z, f.yaw);
      col(w, f, u - 0.42, u + 0.05, v - 0.62, v + 0.62, y, 0.8);
      col(w, f, u + 0.2, u + 0.55, v - 0.62, v + 0.62, y, 0.48);
      for (const dv of [-0.3, 0.3]) { const [sx, sz] = f.P(u + 0.36, v + dv); r.desks.push({ x: sx, z: sz, yaw: f.yaw, y }); }
    }
  },
  auditorium(w, scene, r, f, y) {
    // stage at the board end, rows of chairs facing it
    const [sx0, sz0] = f.P(0, 0), [sx1, sz1] = f.P(3.2, f.V);
    w.box(M.woodDark, Math.min(sx0, sx1), y, Math.min(sz0, sz1), Math.max(sx0, sx1), y + 0.7, Math.max(sz0, sz1), true);
    w.floor(Math.min(sx0, sx1), Math.min(sz0, sz1), Math.max(sx0, sx1), Math.max(sz0, sz1), y + 0.7);
    const [cx, cz] = f.P(0.14, f.V / 2);
    const cur = new THREE.Mesh(new THREE.PlaneGeometry(f.V - 1, 3), new THREE.MeshLambertMaterial({ color: 0x7a1f2b })); cur.position.set(cx, y + 2.2, cz); cur.rotation.y = f.yaw + Math.PI; scene.add(S(cur));
    const s = sign('AUDITORIUM', { w: 4, h: 0.6, bg: '#5b3a26', fg: '#ffd27a', sub: 'सभागार' }); s.position.copy(cur.position); s.position.y = y + 3.35; s.rotation.y = cur.rotation.y; s.translateZ(0.02); scene.add(s);
    r.desks = [];
    for (let u = 5; u < f.U - 1; u += 1.1) for (let v = 1.2; v < f.V - 1; v += 0.62) { if (Math.abs(v - f.V / 2) < 0.7) continue; const [x, z] = f.P(u, v); w.place('chair', x, y, z, f.yaw + Math.PI); r.desks.push({ x, z, yaw: f.yaw, y, chair: true }); }
    r.teacherSpot = { ...xz(f.P(1.6, f.V / 2)), yaw: f.yaw + Math.PI };
  },
  activity(w, scene, r, f, y) {
    // open hall: mirrors along one wall, yoga mats, a speaker
    const [mx, mz] = f.P(0.14, f.V / 2);
    const mir = new THREE.Mesh(new THREE.PlaneGeometry(f.V - 2, 2), new THREE.MeshPhongMaterial({ color: 0xcfe3ef, shininess: 120, specular: 0xffffff })); mir.position.set(mx, y + 1.4, mz); mir.rotation.y = f.yaw + Math.PI; scene.add(S(mir));
    for (let u = 3; u < f.U - 2; u += 2.2) for (let v = 2; v < f.V - 1.5; v += 1.6) { const [x, z] = f.P(u, v); w.box(pick([M.blue, M.red, M.green, M.orange]), x - 0.3, y, z - 0.3, x + 0.3, y + 0.02, z + 0.3); }
    const s = sign('Dance & Yoga', { w: 2.6, h: 0.45, bg: '#7a1f2b', fg: '#fff' }); s.position.set(mx, y + 2.7, mz); s.rotation.y = f.yaw + Math.PI; s.translateZ(0.02); scene.add(s);
  },
  conference(w, scene, r, f, y) {
    const [x, z] = f.P(f.U / 2, f.V / 2); w.place('woodTable', x, y, z, f.yaw); w.place('woodTable', ...f.P(f.U / 2, f.V / 2 + 2.4).flatMap((q, i) => i ? [q] : [q, y]), f.yaw);
    col(w, f, f.U / 2 - 0.5, f.U / 2 + 0.5, f.V / 2 - 1.2, f.V / 2 + 3.6, y, 0.8);
    for (let v = f.V / 2 - 0.8; v < f.V / 2 + 3.4; v += 0.8) for (const du of [-0.9, 0.9]) { const [sx, sz] = f.P(f.U / 2 + du, v); w.place('chair', sx, y, sz, du < 0 ? f.yaw : f.yaw + Math.PI); }
    boardWall(w, scene, r, f, y);
  },
  admin(w, scene, r, f, y) {
    const [x, z] = f.P(1.5, f.V / 2); w.place('counter', x, y, z, f.yaw + Math.PI / 2); col(w, f, 1.1, 1.9, f.V / 2 - 1.5, f.V / 2 + 1.5, y, 1.1);
    for (let u = 4; u < f.U - 1; u += 2.2) { const [tx, tz] = f.P(u, f.V / 2); w.place('woodTable', tx, y, tz, f.yaw); col(w, f, u - 0.5, u + 0.5, f.V / 2 - 1.2, f.V / 2 + 1.2, y, 0.8); }
    for (let v = 1; v < f.V - 0.5; v += 1.0) { const [lx, lz] = f.P(f.U - 0.35, v); w.place('locker', lx, y, lz, f.yaw); }
    r.staffSpot = { ...xz(f.P(0.6, f.V / 2)), yaw: f.yaw + Math.PI };
    w.item({ ...xz(f.P(2.2, f.V / 2)), y: y + 1, r: 1.8, label: 'Ask at the counter', kind: 'talk', who: 'Accounts office', lines: ['Fee ki last date 10 tareekh hai, beta.', 'Bus pass ke liye form bharo aur photo lagao.', 'TC chahiye? Principal ma\'am ka sign lagega.'] });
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
    for (let i = 0; i < 6; i++) { const [x, z] = f.P(1.5 + i * 1.3, 0.13); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.7), new THREE.MeshLambertMaterial({ color: pal[i % pal.length] })); p.position.set(x, y + 1.9, z); p.rotation.y = f.yaw - Math.PI / 2 - (r.board === 'w' || r.board === 'e' ? 0 : 0); p.lookAt(...f.P(1.5 + i * 1.3, 2).flatMap((q, k) => k ? [q] : [q, y + 1.9])); scene.add(S(p)); }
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
// a wooden office door that opens with E. axis/c: the wall line; [a,b]: the opening; out: +1/-1 towards the hallway
export function officeDoor(w, scene, axis, c, a, b, y, out, name, hindi) {
  const L = b - a, pivot = new THREE.Group(); scene.add(pivot);
  // built for a wall along x (leaf from the hinge at b towards a); turned for walls along z
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(L, 2.35, 0.06), M.woodDark); leaf.position.set(-L / 2, 1.175, 0); leaf.castShadow = true; pivot.add(leaf);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), M.gold); knob.position.set(-L + 0.12, 1.05, out * 0.06); pivot.add(knob);
  let base, swing, col;
  if (axis === 'x') { pivot.position.set(b, y, c); base = 0; swing = -out * Math.PI / 2; col = w.solid(a, y, c - 0.08, b, y + 2.35, c + 0.08); }
  else { pivot.position.set(c, y, b); base = -Math.PI / 2; swing = out * Math.PI / 2; col = w.solid(c - 0.08, y, a, c + 0.08, y + 2.35, b); }
  pivot.rotation.y = base;
  const s = sign(name, { w: 1.6, h: 0.42, bg: '#5b3a26', fg: '#ffd27a', sub: hindi });
  const m = (a + b) / 2;
  if (axis === 'x') { s.position.set(m, y + 2.65, c + out * 0.14); s.rotation.y = out > 0 ? 0 : Math.PI; }
  else { s.position.set(c + out * 0.14, y + 2.65, m); s.rotation.y = out > 0 ? Math.PI / 2 : -Math.PI / 2; }
  scene.add(s);
  const d = { pivot, col, open: false, t: 0, name, base, swing };
  w.doors.push(d);
  w.item({ x: axis === 'x' ? m : c + out * 0.7, y: y + 1, z: axis === 'x' ? c + out * 0.7 : m, r: 1.6, label: () => d.open ? 'Close the door' : `Open ${name}'s door`, kind: 'door', door: d });
}

export function busParked(w, scene, x, y, z, rot) {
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

