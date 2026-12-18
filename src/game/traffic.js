// Main-road traffic: cars, SUVs, autos, e-rickshaws, bikes and buses. Left-hand traffic,
// simple car-following, braking for the player and the zebra crossing, honking.
import * as THREE from 'three';
import { ROAD } from '../map/surroundings.js';
import { makePerson } from '../models/people.js';
import { rnd, rr, pick } from '../engine/look.js';

const lam = c => new THREE.MeshLambertMaterial({ color: c });
const MAT = {
  tyre: lam(0x151515), glass: new THREE.MeshLambertMaterial({ color: 0x1c2630, transparent: true, opacity: 0.85 }),
  chrome: lam(0xb8bcc2), black: lam(0x202020), seat: lam(0x3a2a22), canvas: lam(0x1b1b1b),
  head: new THREE.MeshLambertMaterial({ color: 0xfffbe8, emissive: 0xfff2c0, emissiveIntensity: 0.2 }),
  tail: new THREE.MeshLambertMaterial({ color: 0x8a1010, emissive: 0xff2020, emissiveIntensity: 0.15 }),
  plate: lam(0xf2f2f2), yplate: lam(0xf2c200),
};
const CAR_COLORS = [0xf5f5f5, 0xeeeeee, 0xc0c0c0, 0x9a9a9a, 0x222222, 0x8b1a1a, 0x1a3a6b, 0x6b6b5a, 0xb0381e, 0x2f4f4f, 0xd8d2c0];
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
function mesh(g, m, parent, cast = true) { const o = new THREE.Mesh(g, m); o.castShadow = cast; parent.add(o); return o; }
function wheel(parent, x, y, z, r, w) {
  const g = new THREE.CylinderGeometry(r, r, w, 12).rotateZ(Math.PI / 2);
  const o = mesh(g, MAT.tyre, parent); o.position.set(x, y, z); return o;
}

// vehicles are built facing +x; length along x, width along z
function car(kind) {
  const g = new THREE.Group(), col = lam(pick(CAR_COLORS)), wheels = [];
  const suv = kind === 'suv', L = suv ? 4.5 : rr(3.7, 4.3), W = suv ? 1.85 : 1.7, H = suv ? 0.85 : 0.65, cab = suv ? 0.75 : 0.6, base = 0.32;
  mesh(box(L, H, W, 0, base + H / 2, 0), col, g);
  mesh(box(L * (suv ? 0.66 : 0.5), cab, W - 0.12, suv ? -0.2 : -0.15, base + H + cab / 2, 0), col, g);
  mesh(box(L * (suv ? 0.67 : 0.51), cab - 0.14, W - 0.08, suv ? -0.2 : -0.15, base + H + cab / 2, 0), MAT.glass, g, false);
  for (const s of [-1, 1]) {
    mesh(box(0.06, 0.16, 0.36, L / 2, base + H - 0.15, s * (W / 2 - 0.3)), MAT.head, g, false);
    mesh(box(0.06, 0.14, 0.3, -L / 2, base + H - 0.15, s * (W / 2 - 0.25)), MAT.tail, g, false);
    for (const x of [L / 2 - 0.75, -L / 2 + 0.7]) wheels.push(wheel(g, x, 0.32, s * (W / 2 - 0.05), 0.32, 0.22));
  }
  mesh(box(0.04, 0.12, 0.5, L / 2 + 0.01, base + 0.22, 0), MAT.plate, g, false);
  mesh(box(0.1, 0.12, W, L / 2, base + 0.08, 0), MAT.black, g);
  return { g, wheels, L, W, max: rr(9, 13), kind };
}
function bus(city) {
  const g = new THREE.Group(), wheels = [], L = 10.5, W = 2.45;
  const body = lam(city ? 0x2e5aa8 : 0xf2b705);
  mesh(box(L, 2.3, W, 0, 1.75, 0), body, g);
  mesh(box(L - 0.6, 0.8, W + 0.02, -0.1, 2.15, 0), MAT.glass, g, false);
  mesh(box(0.05, 1.0, W - 0.3, L / 2 + 0.01, 2.2, 0), MAT.glass, g, false);
  mesh(box(L, 0.12, W + 0.02, 0, 1.4, 0), lam(city ? 0xffffff : 0x111111), g, false);
  mesh(box(L + 0.05, 0.1, W - 0.2, 0, 2.95, 0), lam(0xdddddd), g);
  for (const s of [-1, 1]) {
    mesh(box(0.06, 0.2, 0.3, L / 2, 0.95, s * 0.9), MAT.head, g, false);
    mesh(box(0.06, 0.2, 0.3, -L / 2, 0.95, s * 0.9), MAT.tail, g, false);
    for (const x of [L / 2 - 1.8, -L / 2 + 2.2]) wheels.push(wheel(g, x, 0.5, s * (W / 2 - 0.15), 0.5, 0.3));
  }
  return { g, wheels, L, W, max: rr(7, 9.5), kind: 'bus', loud: true };
}
function auto(electric) {
  // three-wheeler: green/yellow body with black canopy (or a boxy e-rickshaw)
  const g = new THREE.Group(), wheels = [], L = electric ? 2.8 : 2.65, W = 1.3;
  const body = lam(electric ? pick([0x1c6fb5, 0x2c8a47, 0xd9d9d9]) : 0x2c8a3e), trim = lam(0xf2c200);
  mesh(box(L * 0.75, 0.55, W, -0.15, 0.55, 0), body, g);
  mesh(box(0.6, 0.7, W * 0.85, L / 2 - 0.4, 0.62, 0), body, g);
  mesh(box(0.05, 0.55, W * 0.8, L / 2 - 0.15, 1.25, 0), MAT.glass, g, false);
  mesh(box(L * 0.9, 0.08, W + 0.08, -0.1, 1.85, 0), electric ? lam(0x333333) : trim, g);
  mesh(box(L * 0.8, 0.95, 0.04, -0.2, 1.37, W / 2), MAT.canvas, g).visible = !electric; mesh(box(L * 0.8, 0.95, 0.04, -0.2, 1.37, -W / 2), MAT.canvas, g).visible = !electric;
  mesh(box(0.04, 0.95, W, -L / 2 + 0.05, 1.37, 0), MAT.canvas, g);
  for (const s of [-1, 1]) mesh(box(0.04, 1.0, 0.04, L / 2 - 0.2, 1.35, s * W * 0.42), MAT.black, g);
  mesh(box(0.5, 0.25, W - 0.1, -0.5, 0.95, 0), MAT.seat, g);
  mesh(box(0.06, 0.12, 0.18, L / 2 - 0.1, 0.8, 0), MAT.head, g, false);
  for (const s of [-1, 1]) wheels.push(wheel(g, -L / 2 + 0.5, 0.24, s * W / 2, 0.24, 0.14));
  wheels.push(wheel(g, L / 2 - 0.35, 0.24, 0, 0.24, 0.14));
  const d = makePerson({ gender: 'boy', style: 'casual', shirt: electric ? 0xd8c9a8 : 0x8a7a5a, pants: 0x3a3a3a });
  d.pose = 'drive'; d.detail?.(false); d.animate(0, 0); d.group.position.set(L / 2 - 0.85, 0.42, 0); d.group.rotation.y = Math.PI / 2; g.add(d.group);
  return { g, wheels, L, W, max: rr(6.5, 9), kind: electric ? 'erick' : 'auto' };
}
function bike() {
  const g = new THREE.Group(), wheels = [], L = 1.95, W = 0.7;
  const col = lam(pick([0x111111, 0x8b1a1a, 0x1a3a6b, 0x555555]));
  mesh(box(1.0, 0.35, 0.3, 0, 0.62, 0), col, g); mesh(box(0.6, 0.12, 0.28, -0.25, 0.86, 0), MAT.seat, g);
  mesh(box(0.08, 0.55, 0.08, 0.62, 0.72, 0).rotateZ(0), MAT.chrome, g); mesh(box(0.06, 0.06, 0.6, 0.62, 1.0, 0), MAT.chrome, g);
  mesh(box(0.06, 0.12, 0.14, 0.7, 0.88, 0), MAT.head, g, false);
  wheels.push(wheel(g, 0.7, 0.3, 0, 0.3, 0.1)); wheels.push(wheel(g, -0.7, 0.3, 0, 0.3, 0.1));
  const r = makePerson({ gender: 'boy', style: 'casual', shirt: pick([0x2f4f6f, 0x7a2a2a, 0xdddddd, 0x3b5e2b]), pants: 0x2a2a3a });
  r.pose = 'drive'; r.detail?.(false); r.animate(0, 0); r.group.position.set(-0.15, 0.4, 0); r.group.rotation.y = Math.PI / 2; g.add(r.group);
  if (r.head) { const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), lam(pick([0x111111, 0xb71c1c, 0xeeeeee]))); helmet.position.set(0, 0.2, 0); r.head.add(helmet); }
  if (rnd() < 0.35) { const p = makePerson({ gender: rnd() < 0.5 ? 'girl' : 'boy', style: 'casual', long: true }); p.pose = 'sit'; p.detail?.(false); p.animate(0, 0); p.group.position.set(-0.55, 0.42, 0); p.group.rotation.y = Math.PI / 2; g.add(p.group); }
  return { g, wheels, L, W, max: rr(10, 15), kind: 'bike' };
}

export class Traffic {
  constructor(world, scene, audio) {
    this.w = world; this.scene = scene; this.audio = audio;
    this.v = [];
    // Surajkund Road: two lanes each way, keep left. Vehicles live in road coordinates (s along, d to the left).
    this.lanes = ROAD.lanes;
    const N = 46;
    for (let i = 0; i < N; i++) {
      const r = rnd(), lane = i % 4;
      const veh = r < 0.36 ? car('car') : r < 0.5 ? car('suv') : r < 0.68 ? auto(false) : r < 0.76 ? auto(true) : r < 0.93 ? bike() : bus(rnd() < 0.5);
      if (veh.kind === 'bus' && Math.abs(this.lanes[lane].d) < 4) { i--; continue; } // buses keep to the outer lanes
      veh.lane = this.lanes[lane]; veh.s = (i / N) * ROAD.L + rr(-6, 6); veh.speed = veh.max * 0.8; veh.honkT = 0;
      veh.off = veh.kind === 'bike' ? rr(-0.9, 0.9) : rr(-0.25, 0.25);
      veh.g.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
      scene.add(veh.g); this.v.push(veh);
    }
    // autos waiting at the stand by the gate
    for (const p of world.autoStand || []) {
      const a = auto(false); a.g.position.set(p.x, 0.02, p.z); a.g.rotation.y = p.rot + Math.PI; scene.add(a.g);
      world.solid(p.x - 1.4, 0, p.z - 1.4, p.x + 1.4, 1.9, p.z + 1.4);
    }
    this._o = {};
  }
  setNight(n) { MAT.head.emissiveIntensity = n ? 1.6 : 0.2; MAT.tail.emissiveIntensity = n ? 1.0 : 0.15; }
  update(dt, player) {
    const P = player.pos, span = ROAD.L, pr = ROAD.project(P.x, P.z), ps = pr.s, pd = pr.d;
    const onRoad = Math.abs(pd) < ROAD.half + 0.5 && P.y < 2 && ps > 0 && ps < span;
    for (const a of this.v) {
      let gap = 1e9;
      for (const b of this.v) {
        if (b === a || b.lane !== a.lane) continue;
        let d = (b.s - a.s) * a.lane.dir; if (d < 0) d += span;
        d -= (a.L + b.L) / 2; if (d < gap) gap = d;
      }
      let want = a.max;
      if (gap < 18) want = Math.min(want, Math.max(0, (gap - 2.5) * 0.8));
      let blockedByPlayer = false;
      if (onRoad && Math.abs(pd - (a.lane.d + a.off)) < a.W / 2 + 1.1) {
        const d = (ps - a.s) * a.lane.dir - a.L / 2;
        if (d > -0.5 && d < 16) { want = Math.min(want, Math.max(0, (d - 2) * 1.2)); blockedByPlayer = d < 9; }
      }
      // slow down at the zebra crossing outside the gate when someone is on it
      if (onRoad && Math.abs(ps - ROAD.gateS) < 6) { const d = (ROAD.gateS - a.s) * a.lane.dir; if (d > 0 && d < 22) want = Math.min(want, 4); }
      a.speed += (want - a.speed) * Math.min(1, dt * (want < a.speed ? 3.5 : 0.9));
      a.s += a.speed * a.lane.dir * dt;
      if (a.s > span) a.s -= span; if (a.s < 0) a.s += span;
      const o = ROAD.at(a.s, this._o), d = a.lane.d + a.off;
      a.x = o.x + o.lx * d; a.z = o.z + o.lz * d;
      a.g.visible = Math.abs(a.x - P.x) + Math.abs(a.z - P.z) < 260 && a.s > 2 && a.s < span - 2;
      a.g.position.set(a.x, 0.02, a.z);
      a.g.rotation.y = Math.atan2(-o.tz * a.lane.dir, o.tx * a.lane.dir);
      for (const wh of a.wheels) wh.rotation.x -= a.speed * dt / 0.3;
      a.honkT -= dt;
      if (a.honkT <= 0 && (blockedByPlayer && a.speed < 3 || rnd() < dt * 0.012)) {
        a.honkT = rr(2.5, 6);
        const dist = Math.hypot(a.x - P.x, a.z - P.z);
        if (dist < 120) this.audio?.horn(a.kind, dist, a.x - P.x, a.z - P.z);
      }
    }
  }
  // keep the player out of vehicles (in road coordinates)
  pushOut(p, r = 0.35) {
    if (p.y > 3) return;
    const pr = ROAD.project(p.x, p.z);
    if (Math.abs(pr.d) > ROAD.half + 3) return;
    const o = ROAD.at(pr.s);
    for (const a of this.v) {
      const hx = a.L / 2 + r, hz = a.W / 2 + r;
      let dx = pr.s - a.s; const dz = pr.d - (a.lane.d + a.off);
      if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
        const ox = hx - Math.abs(dx), oz = hz - Math.abs(dz);
        if (ox < oz) { const k = Math.sign(dx || 1) * ox; p.x += o.tx * k; p.z += o.tz * k; }
        else { const k = Math.sign(dz || 1) * oz; p.x += o.lx * k; p.z += o.lz * k; }
      }
    }
  }
  nearestVehicle(p) { let best = 1e9; for (const a of this.v) best = Math.min(best, Math.hypot(a.x - p.x, a.z - p.z) - a.L / 2); return best; }
}
