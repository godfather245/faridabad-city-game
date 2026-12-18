// Low-poly people built from boxes and spheres, with a simple walk, run and sit animation.
import * as THREE from 'three';
import { pick, rr, rnd } from '../engine/look.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HUMANS, makeHuman } from './humans.js';

const box = new THREE.BoxGeometry(1, 1, 1);
const sph = new THREE.SphereGeometry(1, 10, 7);
const half = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);

export const SKIN = [0xc68a5d, 0xb47a52, 0xd49a6a, 0x9a6440, 0xe0ab7d, 0x8a5634];
export const HAIR = [0x1a1410, 0x241a14, 0x2e211a, 0x120e0c];

// Parts are collected per bone group and merged into one vertex-coloured mesh each (few draw calls).
const vcMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const _c = new THREE.Color(), _mm = new THREE.Matrix4(), _q = new THREE.Quaternion();
function part(parent, geo, color, sx, sy, sz, x, y, z) {
  const g = geo.clone().applyMatrix4(_mm.compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(sx, sy, sz)));
  const n = g.attributes.position.count, col = new Float32Array(n * 3); _c.set(color);
  for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  (parent.userData.acc ||= []).push(g);
}
function bake(root) {
  root.traverse(o => {
    const acc = o.userData.acc; if (!acc) return;
    const g = mergeGeometries(acc.map(a => a.index ? a.toNonIndexed() : a), false);
    const m = new THREE.Mesh(g, vcMat); m.castShadow = true; o.add(m); delete o.userData.acc;
  });
}

// opts: { gender, shirt, pants, shoes, skin, hair, style:'uniform'|'casual'|'teacher'|'guard'|'saree'|'kurta'|'swim', backpack, scale, blazer }
export function makePerson(o = {}) {
  if (HUMANS && !o.boxy) return makeHuman(o);
  const girl = o.gender === 'girl';
  const skin = o.skin ?? pick(SKIN), hair = o.hair ?? pick(HAIR);
  const shirt = o.shirt ?? 0xf3efe6, pants = o.pants ?? 0x5a3b2a, shoes = o.shoes ?? 0x1a1a1a;
  const g = new THREE.Group();
  const root = new THREE.Group(); g.add(root);       // bobbing body
  const hips = new THREE.Group(); hips.position.y = 0.92; root.add(hips);

  // legs (pivot at hip)
  const legs = [];
  for (const s of [-1, 1]) {
    const L = new THREE.Group(); L.position.set(s * 0.11, 0, 0); hips.add(L);
    const skirt = girl && o.style === 'uniform' && o.skirt;
    part(L, box, skirt ? skin : pants, 0.15, 0.86, 0.17, 0, -0.43, 0);
    part(L, box, shoes, 0.16, 0.09, 0.27, 0, -0.88, 0.04);
    legs.push(L);
  }
  if (girl && o.style === 'uniform' && o.skirt) part(hips, box, pants, 0.42, 0.42, 0.3, 0, -0.16, 0);
  if (o.style === 'saree') part(hips, box, shirt, 0.46, 0.85, 0.34, 0, -0.42, 0);
  if (o.style === 'kurta') part(hips, box, shirt, 0.44, 0.45, 0.3, 0, -0.18, 0);

  // torso
  const torso = new THREE.Group(); torso.position.y = 0; hips.add(torso);
  const tw = girl ? 0.4 : 0.46;
  part(torso, box, o.blazer ?? shirt, tw, 0.6, 0.25, 0, 0.3, 0);
  if (o.style === 'uniform' && !o.blazer && !girl) part(torso, box, o.tie ?? 0x6b2230, 0.06, 0.34, 0.02, 0, 0.38, 0.13);
  if (o.style === 'guard') part(torso, box, 0x2b2b2b, tw + 0.02, 0.06, 0.27, 0, 0.03, 0);
  if (o.style === 'saree') part(torso, box, o.accent ?? 0xd4a73a, 0.12, 0.62, 0.27, 0.1, 0.3, 0.01);
  if (o.backpack) { part(torso, box, o.backpack, 0.34, 0.44, 0.16, 0, 0.32, -0.2); part(torso, box, 0x222222, 0.04, 0.5, 0.04, -0.12, 0.35, -0.1); part(torso, box, 0x222222, 0.04, 0.5, 0.04, 0.12, 0.35, -0.1); }

  // arms (pivot at shoulder)
  const arms = [];
  for (const s of [-1, 1]) {
    const A = new THREE.Group(); A.position.set(s * (tw / 2 + 0.07), 0.57, 0); torso.add(A);
    const sleeve = o.style === 'swim' ? skin : (o.blazer ?? shirt);
    const short = o.short;
    part(A, box, sleeve, 0.12, short ? 0.3 : 0.56, 0.13, 0, short ? -0.15 : -0.28, 0);
    if (short) part(A, box, skin, 0.1, 0.28, 0.11, 0, -0.43, 0);
    part(A, box, skin, 0.1, 0.12, 0.11, 0, -0.62, 0);
    arms.push(A);
  }

  // head
  const head = new THREE.Group(); head.position.y = 0.66; torso.add(head);
  part(head, box, skin, 0.1, 0.1, 0.1, 0, 0.02, 0);
  part(head, sph, skin, 0.13, 0.15, 0.14, 0, 0.17, 0);
  part(head, box, 0x1a1210, 0.03, 0.025, 0.01, -0.05, 0.19, 0.135);
  part(head, box, 0x1a1210, 0.03, 0.025, 0.01, 0.05, 0.19, 0.135);
  part(head, box, 0x9e5b4a, 0.06, 0.015, 0.01, 0, 0.1, 0.135);
  if (o.style === 'swim') part(head, half, o.cap ?? 0xe53935, 0.145, 0.13, 0.15, 0, 0.19, 0);
  else {
    part(head, half, hair, 0.142, girl ? 0.14 : 0.12, 0.152, 0, 0.2, -0.005);
    if (girl) {
      part(head, box, hair, 0.27, 0.2, 0.1, 0, 0.12, -0.09);
      if (o.long) part(head, box, hair, 0.24, 0.42, 0.08, 0, -0.06, -0.12);
      else { part(head, sph, hair, 0.07, 0.07, 0.07, 0, 0.18, -0.17); part(head, box, hair, 0.08, 0.32, 0.07, 0, 0.0, -0.19); }
    } else part(head, box, hair, 0.24, 0.06, 0.1, 0, 0.3, 0.06);
    if (o.style === 'guard') { part(head, half, 0x2c3a5a, 0.16, 0.08, 0.17, 0, 0.27, 0); part(head, box, 0x2c3a5a, 0.2, 0.02, 0.12, 0, 0.27, 0.12); }
    if (o.glasses) { part(head, box, 0x111111, 0.22, 0.03, 0.01, 0, 0.19, 0.14); }
  }

  bake(g);
  g.traverse(m => { if (m.isMesh) m.receiveShadow = false; });
  const sc = o.scale ?? (girl ? 0.95 : 1);
  g.scale.setScalar(sc);

  let phase = rnd() * 10;
  const p = {
    group: g, root, hips, torso, legs, arms, head, phase, gender: o.gender,
    pose: 'stand', // stand | walk | run | sit | swim | wave | talk | play
    act() { return 0; }, recover() {}, busy: false,
    animate(dt, speed = 0) {
      const pose = this.pose;
      if (pose === 'sit') {
        hips.position.y = 0.48; root.position.y = 0; root.rotation.x = 0;
        for (const L of legs) L.rotation.x = -1.45;
        legs.forEach(L => L.children[0].rotation.x = 0);
        arms[0].rotation.x = -0.9; arms[1].rotation.x = -0.9; arms[0].rotation.z = arms[1].rotation.z = 0;
        torso.rotation.x = 0.05; head.rotation.y = Math.sin(phase * 0.3) * 0.25; phase += dt; return;
      }
      if (pose === 'swim') {
        phase += dt * 3; hips.position.y = 0.92; torso.rotation.x = 0; root.position.y = 0; root.rotation.x = 1.45;
        arms[0].rotation.x = Math.sin(phase) * 2.6; arms[1].rotation.x = Math.sin(phase + Math.PI) * 2.6;
        legs[0].rotation.x = Math.sin(phase * 2) * .4; legs[1].rotation.x = -legs[0].rotation.x; return;
      }
      torso.rotation.x = 0; hips.position.y = 0.92; root.rotation.x = 0;
      if (speed > 0.15) {
        const run = speed > 3.6;
        phase += dt * speed * (run ? 2.3 : 3.2);
        const a = run ? 0.95 : 0.6;
        legs[0].rotation.x = Math.sin(phase) * a; legs[1].rotation.x = -Math.sin(phase) * a;
        arms[0].rotation.x = -Math.sin(phase) * a * 0.9; arms[1].rotation.x = Math.sin(phase) * a * 0.9;
        arms[0].rotation.z = 0.05; arms[1].rotation.z = -0.05;
        root.position.y = Math.abs(Math.cos(phase)) * (run ? 0.07 : 0.035);
        torso.rotation.x = run ? 0.15 : 0.03;
        head.rotation.y *= 0.9;
      } else {
        phase += dt;
        const k = Math.min(1, dt * 8);
        for (const L of legs) L.rotation.x += (0 - L.rotation.x) * k;
        let ax = 0, az = 0.06;
        if (pose === 'talk') { ax = -0.5 + Math.sin(phase * 3) * 0.25; }
        if (pose === 'wave') { arms[1].rotation.z = -2.6 + Math.sin(phase * 8) * 0.3; arms[1].rotation.x = 0; }
        if (pose === 'teach') { arms[1].rotation.x = -1.4 + Math.sin(phase * 1.3) * 0.2; arms[1].rotation.z = -0.2; }
        if (pose === 'play') { arms[1].rotation.x = -2.2 + Math.sin(phase * 5) * 0.9; }
        arms[0].rotation.x += (ax - arms[0].rotation.x) * k; arms[0].rotation.z = az;
        if (pose !== 'wave' && pose !== 'teach' && pose !== 'play') { arms[1].rotation.x += (ax * 0.3 - arms[1].rotation.x) * k; arms[1].rotation.z = -az; }
        root.position.y = Math.sin(phase * 1.6) * 0.006;
        head.rotation.y = Math.sin(phase * 0.4) * 0.2;
      }
    }
  };
  return p;
}

// Random student in uniform. Seniors wear a white or beige shirt with brown trousers or skirt.
export function randomStudent(opts = {}) {
  const girl = opts.gender ? opts.gender === 'girl' : rnd() < 0.48;
  const shirt = pick([0xf4f1ea, 0xeadcc8, 0xf4f1ea]);
  return makePerson({ gender: girl ? 'girl' : 'boy', style: 'uniform', shirt, pants: 0x5a3626, skirt: girl && rnd() < 0.5, backpack: opts.bag ? pick([0x1f3a68, 0x8b1e2e, 0x2e5d3a, 0x333333, 0x5b2a86]) : null, scale: opts.scale, glasses: rnd() < 0.15, long: rnd() < 0.3, blazer: opts.blazer ? 0x5a2a1f : undefined });
}
// A kid in everyday clothes (not a school uniform): for societies, markets and parks.
export function randomKid(opts = {}) {
  const girl = opts.gender ? opts.gender === 'girl' : rnd() < 0.5;
  return makePerson({ gender: girl ? 'girl' : 'boy', style: 'casual', shirt: pick([0xe53e3e, 0x3182ce, 0xf6e05e, 0x38a169, 0xed64a6, 0xed8936, 0x805ad5]), pants: pick([0x2a4365, 0x1a202c, 0x4a4033, 0x9c8f7a, 0x2b6cb0]), long: girl && rnd() < 0.6, short: !girl, scale: opts.scale ?? rr(0.62, 0.78) });
}
export function randomAdult(kind, gender) {
  const girl = gender ? gender === 'girl' : rnd() < 0.5;
  if (kind === 'teacher') return girl
    ? makePerson({ gender: 'girl', style: rnd() < 0.5 ? 'saree' : 'kurta', shirt: pick([0x2b6cb0, 0x9b2c5c, 0x2f855a, 0xc05621, 0x6b46c1, 0x718096]), pants: 0x2d3748, long: true, glasses: rnd() < .4, scale: 1 })
    : makePerson({ gender: 'boy', style: 'teacher', shirt: pick([0x7d9bc1, 0xe2e2e2, 0xa0aec0, 0x9c8f7a, 0x5b7fa6]), pants: pick([0x2d3748, 0x4a4033, 0x1a202c]), glasses: rnd() < .4 });
  if (kind === 'guard') return makePerson({ gender: 'boy', style: 'guard', shirt: 0x3a4a6b, pants: 0x2a3550 });
  if (kind === 'staff') return makePerson({ gender: 'boy', style: 'teacher', shirt: pick([0xe8e0c8, 0xb7c4a5]), pants: 0x3a3a3a, short: true });
  if (kind === 'local') return girl
    ? makePerson({ gender: 'girl', style: 'kurta', shirt: pick([0xd53f8c, 0x38a169, 0xdd6b20, 0x3182ce, 0xecc94b]), pants: pick([0xf7fafc, 0x2d3748, 0x9b2c2c]), long: rnd() < .5 })
    : makePerson({ gender: 'boy', style: 'casual', shirt: pick([0xe53e3e, 0x2b6cb0, 0xf6e05e, 0x2f855a, 0xffffff, 0x4a5568]), pants: pick([0x2a4365, 0x1a202c, 0x4a4033, 0x9c8f7a]), short: rnd() < .6 });
  return makePerson({ gender: girl ? 'girl' : 'boy' });
}
