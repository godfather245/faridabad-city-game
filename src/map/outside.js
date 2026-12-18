// Outside the school: main road, footpaths, shops, housing societies, a colony of houses and the Aravalli hills.
import * as THREE from 'three';
import { M, sign, rnd, rr, pick } from '../engine/look.js';

export const ROAD = { z0: 108, z1: 128, div0: 117.5, div1: 118.5, x0: -420, x1: 420 };

export function buildOutside(w, scene) {
  // world ground
  const g = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), M.dirt); g.rotation.x = -Math.PI / 2; g.position.y = -0.03; g.receiveShadow = true;
  M.dirt.map.repeat.set(1600 / 6, 1600 / 6); scene.add(g);
  w.box(M.grass, -125, -0.02, -185, 125, -0.001, 104);

  // footpaths and road
  w.box(M.pavers, ROAD.x0, 0, 104.4, ROAD.x1, 0.15, ROAD.z0); w.floor(ROAD.x0, 104.4, ROAD.x1, ROAD.z0, 0.15);
  w.box(M.pavers, ROAD.x0, 0, ROAD.z1, ROAD.x1, 0.15, 132); w.floor(ROAD.x0, ROAD.z1, ROAD.x1, 132, 0.15);
  w.box(M.kerb, ROAD.x0, 0, ROAD.z0 - 0.25, ROAD.x1, 0.2, ROAD.z0); w.box(M.kerb, ROAD.x0, 0, ROAD.z1, ROAD.x1, 0.2, ROAD.z1 + 0.25);
  w.box(M.asphalt, ROAD.x0, -0.01, ROAD.z0, ROAD.x1, 0.01, ROAD.z1);
  // central divider with plants (classic NCR road)
  w.box(M.kerb, ROAD.x0, 0, ROAD.div0, ROAD.x1, 0.45, ROAD.div1, false);
  w.box(M.grass, ROAD.x0, 0.45, ROAD.div0 + 0.1, ROAD.x1, 0.47, ROAD.div1 - 0.1);
  w.floor(ROAD.x0, ROAD.div0, ROAD.x1, ROAD.div1, 0.45);
  for (let x = ROAD.x0 + 2; x < ROAD.x1; x += 3.2) w.place('bush', x, 0.45, 118, 0, null, 0.55);
  for (let x = ROAD.x0; x < ROAD.x1; x += 6) { w.box(M.line, x, 0.011, 112.4, x + 3, 0.014, 112.55); w.box(M.line, x, 0.011, 123.45, x + 3, 0.014, 123.6); }
  // zebra crossing at the school gate
  for (let z = ROAD.z0 + 0.5; z < ROAD.z1 - 0.5; z += 1.0) if (z < ROAD.div0 || z > ROAD.div1) w.box(M.line, -4, 0.011, z, 4, 0.016, z + 0.5);
  for (let x = ROAD.x0 + 10; x < ROAD.x1; x += 28) { w.place('streetLight', x, 0.45, 118, 0); w.place('streetLight', x, 0.45, 118, Math.PI); w.lamps.push({ x, z: 119.7 }, { x, z: 116.3 }); }
  w.zone('Main Road', 'Aravali Hills · Faridabad', ROAD.x0, ROAD.z0, ROAD.x1, ROAD.z1, -2, 20, { pri: 2 });
  w.zone('Footpath', 'Outside MVN', ROAD.x0, 104.4, ROAD.x1, ROAD.z0, -2, 20, { pri: 2 });
  w.zone('Footpath', 'Opposite the school', ROAD.x0, ROAD.z1, ROAD.x1, 132, -2, 20, { pri: 2 });
  w.map.push({ k: 'road', x0: ROAD.x0, z0: ROAD.z0, x1: ROAD.x1, z1: ROAD.z1 });

  shops(w, scene);
  society(w, scene, 'Aravali Greens', 30, 140, 230, 330, 16, M.flats, 'Sector 88');
  society(w, scene, 'Surya Vihar Apartments', -260, 140, -80, 300, 12, M.flats2, 'Sector 87');
  colony(w, scene);
  sideLots(w, scene);
  hills(scene);
}

function shops(w, scene) {
  // a row of single-storey shops opposite the gate, with signboards and shutters
  const list = [
    ['Gupta General Store', '#c62828', 'किराना · Cold drinks'], ['Sharma Tea Stall', '#2e7d32', 'Chai ₹10 · Bun maska'], ['Krishna Stationers', '#1565c0', 'Copies · Xerox · Pens'],
    ['Bansal Medicos', '#00838f', 'Chemist · 24x7'], ['Momos Corner', '#ef6c00', 'Steam · Fried · Tandoori'], ['Jai Ambe Sweets', '#ad1457', 'Samosa · Jalebi · Lassi'],
    ['Royal Hair Salon', '#4527a0', 'Gents · Ladies'], ['Fresh Fruit Juice', '#f9a825', 'Mausambi · Anaar'],
  ];
  const z0 = 133, depth = 7, wd = 6.5, x0 = -30;
  list.forEach(([name, col, sub], i) => {
    const a = x0 + i * wd, b = a + wd - 0.2;
    w.box(M.house, a, 0, z0 + 1.5, b, 4.2, z0 + depth, true);
    w.box(M.concrete, a, 0, z0, b, 0.3, z0 + 1.5); w.floor(a, z0, b, z0 + 1.5, 0.3);
    w.box(M.taupe, a - 0.1, 3.4, z0 + 0.6, b + 0.1, 3.5, z0 + 1.6);
    const open = i % 3 !== 2;
    if (open) { w.box(M.shutter, a + 0.4, 3.0, z0 + 1.48, b - 0.4, 3.3, z0 + 1.52); w.box(M.black, a + 0.4, 0.3, z0 + 1.52, b - 0.4, 3.0, z0 + 1.55); }
    else w.box(M.shutter, a + 0.4, 0.3, z0 + 1.48, b - 0.4, 3.3, z0 + 1.55);
    const s = sign(name, { w: wd - 0.6, h: 0.9, bg: col, fg: '#fff', sub, weight: 800 });
    s.position.set((a + b) / 2, 3.95, z0 + 1.46); s.rotation.y = Math.PI; scene.add(s);
    if (open) w.lights.push({ x: (a + b) / 2, y: 2.8, z: z0 + 2.2 });
    w.zone(name, 'Shop opposite MVN', a, z0, b, z0 + depth, -1, 6, { pri: 3 });
    if (i === 1) {
      // chai stall: bench and kettle outside
      w.place('bench', (a + b) / 2, 0.15, z0 - 0.8, Math.PI); w.solid(a + 2, 0, z0 - 1.1, b - 2, 0.8, z0 - 0.5);
      w.item({ x: (a + b) / 2, y: 1, z: z0 - 0.2, r: 2.2, label: 'Get a cutting chai', kind: 'chai' });
    }
    if (i === 4) w.item({ x: (a + b) / 2, y: 1, z: z0 - 0.2, r: 2.2, label: 'Order momos', kind: 'talk', who: 'Momos wala', lines: ['Bhaiya steam ya fried? ₹60 plate, chutney extra nahi milegi.', 'Mayo khatam hai aaj, red chutney chalegi?', 'School ke baad bheed hoti hai, abhi le lo.'] });
    if (i === 0) w.item({ x: (a + b) / 2, y: 1, z: z0 - 0.2, r: 2.2, label: 'Buy something', kind: 'talk', who: 'Gupta ji', lines: ['Frooti ₹10, Kurkure ₹20. Paise chhutte do na.', 'Pen chahiye? Krishna wale ke paas milega.', 'Beta, school ka time ho gaya, jaldi jao.'] });
    if (i === 2) w.item({ x: (a + b) / 2, y: 1, z: z0 - 0.2, r: 2.2, label: 'Get a photocopy', kind: 'talk', who: 'Krishna Stationers', lines: ['Xerox ₹2 page. Assignment ka spiral binding ₹40.', 'Chart paper khatam, kal aana.', 'Ye notes kal sabne copy karwaye, tera bhi kar doon?'] });
  });
  // auto stand
  w.zone('Auto stand', 'Opposite the school', 22, 128.2, 50, 132, -1, 6, { pri: 3 });
  w.autoStand = { x: 25, z: 130.2 };
  w.map.push({ k: 'shop', x0: x0, z0: z0, x1: x0 + list.length * wd, z1: z0 + depth });
  // auto stand roof
  w.box(M.darkMetal, 22, 3, 128.3, 50, 3.1, 131.8); for (const x of [22.2, 49.8]) for (const z of [128.5, 131.6]) w.box(M.darkMetal, x - 0.06, 0.15, z - 0.06, x + 0.06, 3, z + 0.06, true);
}

function society(w, scene, name, x0, z0, x1, z1, floors, mat, sector) {
  // boundary wall with a gate facing the main road
  const gx = (x0 + x1) / 2;
  w.wall(M.plaster, 'x', z0, x0, x1, 0, 2.4, 0.3, [{ a: gx - 5, b: gx + 5, lo: 0, hi: 9 }]);
  w.wall(M.plaster, 'z', x0, z0, z1, 0, 2.4, 0.3); w.wall(M.plaster, 'z', x1, z0, z1, 0, 2.4, 0.3); w.wall(M.plaster, 'x', z1, x0, x1, 0, 2.4, 0.3);
  w.box(M.taupe, gx - 6, 5, z0 - 0.4, gx + 6, 6.2, z0 + 0.4);
  for (const s of [-1, 1]) w.box(M.stone, gx + s * 5.5 - 0.6, 0, z0 - 0.6, gx + s * 5.5 + 0.6, 5, z0 + 0.6, true);
  const s = sign(name.toUpperCase(), { w: 11, h: 1.0, bg: '#efe3d0', fg: '#1f3a5f', weight: 800, sub: sector + ' · Faridabad' });
  s.position.set(gx, 5.6, z0 - 0.42); s.rotation.y = Math.PI; scene.add(s);
  w.box(M.plaster, gx + 7, 0, z0 + 1, gx + 10, 2.6, z0 + 4, true);
  w.box(M.pavers, gx - 5, 0, z0, gx + 5, 0.02, z1 - 4);
  w.box(M.grass, x0 + 1, 0, z0 + 1, x1 - 1, 0.012, z1 - 1);
  w.zone(name, sector + ' · housing society', x0, z0, x1, z1, -1, 80, { pri: 1 });
  // towers
  const tw = 24, td = 16, cols = Math.max(2, Math.floor((x1 - x0 - 20) / 40));
  const xs = []; for (let i = 0; i < cols; i++) xs.push(x0 + 16 + i * ((x1 - x0 - 32 - tw) / Math.max(1, cols - 1)) + tw / 2);
  const zs = [z0 + 30, z0 + 30 + (z1 - z0 - 60) * 0.55, z1 - 25].slice(0, (z1 - z0) > 170 ? 3 : 2);
  let tn = 0;
  for (const z of zs) for (const x of xs) {
    if (Math.abs(x - gx) < 14 && z === zs[0]) continue;
    const h = floors * 3 + rr(-3, 3), letter = String.fromCharCode(65 + tn++);
    w.box(mat, x - tw / 2, 0, z - td / 2, x + tw / 2, h, z + td / 2, true);
    w.box(M.plaster, x - 2, 0, z - td / 2 - 3, x + 2, h + 4, z - td / 2, true);   // stair/lift core
    w.box(M.taupe, x - tw / 2 - 0.3, h, z - td / 2 - 0.3, x + tw / 2 + 0.3, h + 1, z + td / 2 + 0.3);
    w.place('tank', x - 6, h + 1, z); w.place('tank', x + 6, h + 1, z);
    const t = sign('TOWER ' + letter, { w: 3, h: 0.8, bg: '#1f3a5f', fg: '#fff' }); t.position.set(x, 3, z - td / 2 - 3.02); t.rotation.y = Math.PI; scene.add(t);
    w.map.push({ k: 'bld2', x0: x - tw / 2, z0: z - td / 2, x1: x + tw / 2, z1: z + td / 2 });
    w.place('neem', x + tw / 2 + 4, 0, z - td / 2 - 4, rnd() * 6);
  }
  w.map.push({ k: 'soc', x0, z0, x1, z1 });
}

const hm = new Map();
function houseMat(c) { let m = hm.get(c); if (!m) { m = new THREE.MeshLambertMaterial({ color: c, map: M.house.map }); m.userData.tile = [5, 3.4]; m.userData.cast = true; hm.set(c, m); } return m; }
function colony(w, scene) {
  // independent houses (kothis) in lanes, east and west of the school
  const lanes = [{ x0: 140, x1: 380, z0: -200, z1: 90 }, { x0: -380, x1: -140, z0: -200, z1: 90 }];
  const cols = [0xf2e2c4, 0xe9c9b0, 0xd7e3d0, 0xf0d9da, 0xe3dcf0, 0xfaf3e0, 0xd8c3a5];
  for (const L of lanes) {
    for (let z = L.z0; z < L.z1; z += 34) {
      w.box(M.asphalt, L.x0, 0, z + 14, L.x1, 0.02, z + 20);
      for (let x = L.x0; x < L.x1 - 12; x += 13) for (const side of [0, 1]) {
        const zz = side ? z + 21 : z + 1, h = pick([6.5, 9.5, 9.5, 12.5]);
        w.box(houseMat(pick(cols)), x + 0.5, 0, zz, x + 12.5, h, zz + 12, true);
        w.box(M.taupe, x + 0.3, h, zz - 0.2, x + 12.7, h + 0.9, zz + 12.2);
        if (rnd() < 0.5) w.place('tank', x + 3, h, zz + 6);
        if (rnd() < 0.3) w.place('neem', x + 6.5, 0, side ? zz - 1.5 : zz + 13.5, rnd() * 6);
      }
    }
    w.map.push({ k: 'colony', ...L });
  }
  w.zone('Residential sector', 'Kothis and lanes', 140, -200, 380, 104, -1, 30, { pri: 0 });
  w.zone('Residential sector', 'Kothis and lanes', -380, -200, -140, 104, -1, 30, { pri: 0 });
}

function sideLots(w, scene) {
  // empty plot with scrub next to the school (very common sight)
  for (let i = 0; i < 40; i++) { const x = rr(128, 138), z = rr(-180, 100); w.place('bush', x, 0, z, 0, null, rr(0.6, 1.3)); }
  for (let i = 0; i < 40; i++) { const x = rr(-138, -128), z = rr(-180, 100); w.place('bush', x, 0, z, 0, null, rr(0.6, 1.3)); }
}

function hills(scene) {
  // the Aravallis: low, scrubby ridges to the north and west
  const g = new THREE.PlaneGeometry(1800, 700, 90, 35);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const ridge = Math.max(0, y + 120) / 470;
    const h = (Math.sin(x * 0.006) * 0.5 + Math.sin(x * 0.017 + 2) * 0.3 + Math.sin(x * 0.041 + y * 0.03) * 0.2 + 0.6) * 70 * ridge;
    p.setZ(i, h + rr(0, 4) * ridge);
  }
  g.computeVertexNormals();
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 50, uv.getY(i) * 20);
  const m = new THREE.Mesh(g, M.hill); m.rotation.x = -Math.PI / 2; m.position.set(-100, -2, -640); scene.add(m);
  const g2 = g.clone(); const m2 = new THREE.Mesh(g2, M.hill); m2.rotation.x = -Math.PI / 2; m2.rotation.z = Math.PI / 2; m2.position.set(-640, -2, 0); scene.add(m2);
}
