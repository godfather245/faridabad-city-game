// Third-person (or first-person) player controller.
import * as THREE from 'three';
import { makePerson } from '../models/people.js';

const RADIUS = 0.32, HEIGHT = 1.72, STEP = 0.62;

export class Player {
  constructor(world, scene, camera, opts) {
    this.w = world; this.camera = camera;
    this.person = makePerson({ gender: opts.gender, style: 'casual', shirt: opts.shirt, pants: opts.pants, backpack: opts.bag ? 0x1f2a44 : null, skin: opts.gender === 'girl' ? 0xc68a5d : 0xb47a52, long: true });
    scene.add(this.person.group);
    this.pos = new THREE.Vector3(); this.vy = 0; this.yaw = 0; this.speed = 0;
    this.vel = new THREE.Vector2();
    this.camYaw = 0; this.camPitch = 0.18; this.camDist = 3.4; this.fp = false;
    this.grounded = true; this.sitting = null; this.swimming = false;
    this.keys = {}; this.sens = 1; this.invY = false;
    this.camPos = new THREE.Vector3(); this.camInit = false;
    this.steps = 0; this.onStep = null; this.surface = 'tile';
    this.hp = 100; this.hurtT = 9; this.lockT = 0; this.frozenT = 0; this.shake = 0; this.emote = null;
  }
  spawn(x, y, z, yaw) { this.pos.set(x, y, z); this.yaw = yaw; this.camYaw = yaw + Math.PI; this.vy = 0; this.camInit = false; this.sitting = null; this.vel.set(0, 0); this.emote = null; }
  look(dx, dy) {
    const k = 0.0024 * this.sens;
    this.camYaw -= dx * k;
    this.camPitch += (this.invY ? -dy : dy) * k;
    this.camPitch = Math.max(-1.2, Math.min(1.25, this.camPitch));
  }
  sit(seat) {
    this.sitting = seat; this.pos.set(seat.x, seat.y, seat.z); this.yaw = seat.yaw; this.vy = 0; this.speed = 0;
  }
  stand() {
    if (!this.sitting) return;
    const s = this.sitting; this.sitting = null;
    // step out sideways or backwards to a free spot
    for (const [dx, dz] of [[Math.sin(s.yaw + Math.PI / 2), Math.cos(s.yaw + Math.PI / 2)], [-Math.sin(s.yaw + Math.PI / 2), -Math.cos(s.yaw + Math.PI / 2)], [-Math.sin(s.yaw), -Math.cos(s.yaw)]]) {
      for (const d of [0.7, 1.0, 1.4]) {
        const p = { x: s.x + dx * d, z: s.z + dz * d }, q = { ...p };
        this.w.collide(q, RADIUS, s.y + 0.4, s.y + HEIGHT);
        if (Math.hypot(q.x - p.x, q.z - p.z) < 0.02) { this.pos.set(p.x, s.y, p.z); return; }
      }
    }
    this.pos.set(s.x, s.y, s.z);
  }
  update(dt, t) {
    const w = this.w, p = this.pos;
    this.lockT = Math.max(0, this.lockT - dt); this.shake = Math.max(0, this.shake - dt);
    // knocked out: no control until you wake up
    if (this.frozenT > 0) { this.frozenT -= dt; this.vel.set(0, 0); this.speed = 0; this.person.animate(dt, 0); this.place(); this.updateCamera(dt); return; }
    const k = this.keys, st = this.stick;
    const wants = k.w || k.a || k.s || k.d || k.space || (st && st.m > 0.35);
    if (wants && this.emote) this.emote = null;
    if (this.sitting) {
      if (wants) this.stand();
      else { this.person.pose = 'sit'; this.person.animate(dt, 0); this.place(); this.updateCamera(dt); return; }
    }
    // input relative to camera
    let ix = (k.d ? 1 : 0) - (k.a ? 1 : 0), iz = (k.w ? 1 : 0) - (k.s ? 1 : 0);
    let len = Math.hypot(ix, iz); if (len) { ix /= len; iz /= len; }
    let mag = len ? 1 : 0;
    // touch joystick: analog, so a light push walks slowly
    if (!len && st && st.m > 0) { len = st.m; ix = st.x / st.m; iz = st.y / st.m; mag = Math.min(1, 0.35 + st.m * 0.75); }
    const run = k.shift && !this.swimming;
    const target = (this.swimming ? 1.6 : run ? 5.6 : 2.7) * (run ? (mag ? 1 : 0) : mag) * (this.lockT > 0 ? 0.25 : 1);
    const fx = -Math.sin(this.camYaw), fz = -Math.cos(this.camYaw);   // camera forward on ground
    const rx = -fz, rz = fx;
    const dx = fx * iz + rx * ix, dz = fz * iz + rz * ix;
    const acc = this.grounded || this.swimming ? 12 : 2.5;
    this.vel.x += (dx * target - this.vel.x) * Math.min(1, dt * acc);
    this.vel.y += (dz * target - this.vel.y) * Math.min(1, dt * acc);
    this.speed = Math.hypot(this.vel.x, this.vel.y);
    if (len) {
      const want = Math.atan2(dx, dz);
      const d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
      this.yaw += d * Math.min(1, dt * (this.fp ? 30 : 12));
    }
    if (this.fp) this.yaw = this.camYaw + Math.PI;

    // horizontal move with collision (sub-steps for fast movement)
    const nsub = Math.ceil(this.speed * dt / 0.2) || 1;
    for (let i = 0; i < nsub; i++) {
      const q = { x: p.x + this.vel.x * dt / nsub, z: p.z + this.vel.y * dt / nsub };
      w.collide(q, RADIUS, p.y + 0.35, p.y + HEIGHT);
      // do not walk into a step taller than STEP (e.g. off a balcony is fine, into a wall is not)
      const hNew = w.heightAt(q.x, q.z, p.y + (this.swimming ? 1.9 : STEP));
      if (hNew === -Infinity) continue;
      p.x = q.x; p.z = q.z;
    }
    // vertical
    const ground = w.heightAt(p.x, p.z, p.y + (this.swimming ? 1.9 : STEP));
    const pool = w.pool;
    const inPool = pool && p.x > pool.x0 && p.x < pool.x1 && p.z > pool.z0 && p.z < pool.z1;
    const floatY = pool ? pool.y - 1.25 : 0;
    this.swimming = inPool && ground < floatY;
    if (k.space && (this.grounded || this.swimming) && !this.jumpHeld) { this.vy = this.swimming ? 3.2 : 4.6; this.grounded = false; this.jumpHeld = true; }
    if (!k.space) this.jumpHeld = false;
    if (this.swimming && this.vy <= 0) {
      p.y += (floatY - p.y) * Math.min(1, dt * 4); this.vy = 0; this.grounded = false;
    } else {
      this.vy -= 15 * dt; p.y += this.vy * dt;
      if (p.y <= ground) {
        if (ground - p.y < STEP + 0.05 || this.vy <= 0) { p.y = Math.max(ground, p.y + Math.min(ground - p.y, dt * 9 + 0.02)); if (p.y > ground - 0.01) p.y = ground; this.vy = 0; this.grounded = true; }
      } else if (p.y - ground < 0.08 && this.vy <= 0) { p.y = ground; this.vy = 0; this.grounded = true; }
      else this.grounded = p.y - ground < 0.05;
      // stick to ramps and stairs going down
      if (this.vy <= 0 && p.y - ground > 0 && p.y - ground < 0.35 && this.speed > 0.1) { p.y = ground; this.grounded = true; }
    }
    if (p.y < -30) { p.set(0, 1, 70); this.vy = 0; }
    // ceiling bump
    if (this.vy > 0 && w.blocked(p.x, p.y + HEIGHT + 0.05, p.z, 0)) this.vy = 0;

    // footsteps
    if (this.grounded && this.speed > 0.5) {
      this.steps += this.speed * dt;
      const stride = this.speed > 3.6 ? 1.6 : 1.25;
      if (this.steps > stride) { this.steps = 0; this.onStep?.(this.speed > 3.6); }
    }
    this.person.pose = this.swimming ? 'swim' : !this.grounded ? 'air' : this.emote && this.speed < 0.3 ? this.emote : 'walk';
    this.person.animate(dt, this.grounded || this.swimming ? this.speed : 0);
    if (!this.grounded && !this.swimming && !this.person.human) { this.person.legs[0].rotation.x = -0.5; this.person.legs[1].rotation.x = 0.3; }
    this.place();
    this.updateCamera(dt);
  }
  place() {
    const g = this.person.group;
    g.position.set(this.pos.x, this.pos.y + (this.swimming ? 1.05 : 0), this.pos.z);
    g.rotation.y = this.yaw;
    g.visible = !this.fp;
  }
  updateCamera(dt) {
    const p = this.pos, cam = this.camera;
    const sitDrop = this.sitting ? -0.45 : 0;
    const head = new THREE.Vector3(p.x, p.y + 1.58 + sitDrop + (this.swimming ? 0.3 : 0), p.z);
    if (this.fp) {
      const f = new THREE.Vector3(-Math.sin(this.camYaw) * Math.cos(this.camPitch), -Math.sin(this.camPitch), -Math.cos(this.camYaw) * Math.cos(this.camPitch));
      head.add(new THREE.Vector3(-Math.sin(this.camYaw) * 0.12, 0.04, -Math.cos(this.camYaw) * 0.12));
      cam.position.copy(head); cam.lookAt(head.clone().add(f)); this.camInit = false; return;
    }
    // orbit behind the head, slight right-shoulder offset
    const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
    const back = new THREE.Vector3(Math.sin(this.camYaw) * cp, sp, Math.cos(this.camYaw) * cp);
    const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    const pivot = head.clone().addScaledVector(right, 0.42);
    // shorten the boom when a wall or slab is in the way
    let dist = this.camDist;
    if (this.w.blocked(pivot.x, pivot.y, pivot.z, 0.05)) pivot.copy(head);
    for (let d = 0.3; d <= this.camDist; d += 0.15) {
      const q = pivot.clone().addScaledVector(back, d);
      if (this.w.blocked(q.x, q.y, q.z, 0.18) || q.y < this.w.heightAt(q.x, q.z, q.y + 0.2) + 0.15) { dist = Math.max(0.25, d - 0.2); break; }
    }
    const want = pivot.clone().addScaledVector(back, dist);
    if (!this.camInit) { this.camPos.copy(want); this.camInit = true; }
    // follow fast, but snap in immediately when the boom shortens (no clipping)
    const cur = this.camPos.distanceTo(pivot);
    if (dist < cur) this.camPos.copy(want); else this.camPos.lerp(want, 1 - Math.exp(-dt * 10));
    cam.position.copy(this.camPos);
    if (this.shake > 0) cam.position.add(new THREE.Vector3((Math.random() - 0.5) * this.shake * 0.4, (Math.random() - 0.5) * this.shake * 0.4, 0));
    cam.lookAt(pivot.x, pivot.y - 0.1, pivot.z);
  }
}
