// World: collects static geometry (merged per material and chunk), instanced props,
// colliders, walkable surfaces, named zones and interactables.
// Everything is tagged with the place being built (begin(id) ... finalize()), so a place
// can be dropped again with unload(id) when the player is far away.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CELL = 8;      // spatial hash cell for colliders and surfaces
const CHUNK = 48;    // merged geometry chunk size (for frustum culling)
const hkey = (i, j) => i * 73856093 ^ j * 19349663;

export class World {
  constructor(scene) {
    this.scene = scene;
    this.buckets = new Map();
    this.colliders = []; this.cgrid = new Map();
    this.surfaces = []; this.sgrid = new Map();
    this.holes = [];          // rects where the default ground (y=0) does not exist
    this.zones = [];          // named areas for the HUD
    this.protos = new Map();  // instanced prop prototypes
    this.inst = new Map();
    this.items = []; this.igrid = new Map(); // interactables
    this.lights = [];         // ceiling light spots for the dynamic light pool
    this.map = [];            // minimap shapes
    this.updaters = [];       // per-frame callbacks
    this.instMeshes = new Map();
    this.lodList = [];
    this._canon = new Map();
    this.fans = []; this.lamps = []; this.doors = [];
    this.treeChunks = [];
    this.groundHoles = [];    // rects the tiled base ground leaves open (pools, ramps down)
    this.cur = 'core';        // place currently being built
    this.chunk = CHUNK;       // merge cell; big open places use bigger cells for fewer draw calls
    this.groups = new Map();  // place id -> THREE.Group with its meshes
    this.loaded = new Set();
  }
  // ---------- places ----------
  begin(id, chunk = CHUNK) { this.cur = id; this.chunk = chunk; }
  // push to a world list (lights, lamps, map, doors...) tagged with the current place
  put(list, ...objs) { for (const o of objs) { o.place = this.cur; this[list].push(o); } }
  tag(o) { o.place = this.cur; return o; }
  // drop everything a place added: meshes, colliders, floors, zones, items, lights, map shapes
  unload(id) {
    const g = this.groups.get(id);
    if (g) {
      this.scene.remove(g);
      g.traverse(o => { if (o.isMesh && !o.userData.shared) o.geometry.dispose(); });
      this.groups.delete(id);
    }
    const keep = o => o.place !== id;
    for (const k of ['colliders', 'surfaces', 'zones', 'items', 'lights', 'lamps', 'doors', 'map', 'lodList', 'treeChunks', 'fans', 'holes', 'groundHoles', 'updaters']) this[k] = this[k].filter(keep);
    for (const k of [...this.instMeshes.keys()]) if (k.startsWith(id + ':')) this.instMeshes.delete(k);
    this.cgrid = new Map(); for (const c of this.colliders) this._ins(this.cgrid, c);
    this.sgrid = new Map(); for (const c of this.surfaces) this._ins(this.sgrid, c);
    this.igrid = new Map(); for (const c of this.items) this._ins(this.igrid, c);
    this.loaded.delete(id);
  }
  // add a ready-made object (sign, gate group, water) to the current place so it unloads with it
  addObj(o) { this.groupOf(this.cur).add(o); return o; }
  groupOf(id) {
    let g = this.groups.get(id);
    if (!g) { g = new THREE.Group(); g.name = 'place:' + id; g.matrixAutoUpdate = false; this.groups.set(id, g); this.scene.add(g); }
    return g;
  }

  // ---------- spatial hash ----------
  _ins(grid, o) {
    const i0 = Math.floor(o.x0 / CELL), i1 = Math.floor(o.x1 / CELL);
    const j0 = Math.floor(o.z0 / CELL), j1 = Math.floor(o.z1 / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = hkey(i, j); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(o);
    }
  }
  _cell(grid, x, z) { return grid.get(hkey(Math.floor(x / CELL), Math.floor(z / CELL))); }

  // ---------- colliders ----------
  solid(x0, y0, z0, x1, y1, z1) {
    const c = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0: Math.min(y0, y1), y1: Math.max(y0, y1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), on: true };
    c.place = this.cur; this.colliders.push(c); this._ins(this.cgrid, c); return c;
  }
  collide(p, r, y0, y1) {
    for (let it = 0; it < 4; it++) {
      let moved = false;
      const i0 = Math.floor((p.x - r) / CELL), i1 = Math.floor((p.x + r) / CELL);
      const j0 = Math.floor((p.z - r) / CELL), j1 = Math.floor((p.z + r) / CELL);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const a = this.cgrid.get(hkey(i, j)); if (!a) continue;
        for (const c of a) {
          if (!c.on || c.y1 <= y0 || c.y0 >= y1) continue;
          const cx = Math.max(c.x0, Math.min(p.x, c.x1)), cz = Math.max(c.z0, Math.min(p.z, c.z1));
          const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
          if (d2 >= r * r) continue;
          if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
          else {
            const l = p.x - c.x0 + r, rr = c.x1 - p.x + r, b = p.z - c.z0 + r, f = c.z1 - p.z + r, m = Math.min(l, rr, b, f);
            if (m === l) p.x -= l; else if (m === rr) p.x += rr; else if (m === b) p.z -= b; else p.z += f;
          }
          moved = true;
        }
      }
      if (!moved) break;
    }
  }
  blocked(x, y, z, m = 0.12) {
    const a = this._cell(this.cgrid, x, z); if (!a) return false;
    for (const c of a) if (c.on && x > c.x0 - m && x < c.x1 + m && z > c.z0 - m && z < c.z1 + m && y > c.y0 - m && y < c.y1 + m) return true;
    return false;
  }

  // ---------- walkable surfaces ----------
  floor(x0, z0, x1, z1, y) {
    const s = { t: 0, x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y, place: this.cur };
    this.surfaces.push(s); this._ins(this.sgrid, s); return s;
  }
  // ramp along axis 'x' or 'z': height ya at the low end of that axis, yb at the high end
  ramp(x0, z0, x1, z1, axis, ya, yb) {
    const s = { t: 1, x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), axis, ya, yb, place: this.cur };
    this.surfaces.push(s); this._ins(this.sgrid, s); return s;
  }
  hole(x0, z0, x1, z1) { this.holes.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), place: this.cur }); }
  heightAt(x, z, maxY) {
    let best = -Infinity;
    let ground = 0;
    for (const h of this.holes) if (x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1) { ground = -Infinity; break; }
    if (ground <= maxY) best = ground;
    const a = this._cell(this.sgrid, x, z);
    if (a) for (const s of a) {
      if (x < s.x0 - 0.01 || x > s.x1 + 0.01 || z < s.z0 - 0.01 || z > s.z1 + 0.01) continue;
      let h = s.y;
      if (s.t === 1) {
        const k = s.axis === 'x' ? (x - s.x0) / (s.x1 - s.x0) : (z - s.z0) / (s.z1 - s.z0);
        h = s.ya + (s.yb - s.ya) * Math.max(0, Math.min(1, k));
      }
      if (h <= maxY && h > best) best = h;
    }
    return best;
  }

  // ---------- zones ----------
  zone(name, sub, x0, z0, x1, z1, y0 = -5, y1 = 99, opts = {}) {
    this.zones.push({ name, sub, x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0, y1, indoor: !!opts.indoor, pri: opts.pri || 0, place: this.cur });
  }
  zoneAt(x, y, z) {
    let best = null;
    for (const zn of this.zones) {
      if (x < zn.x0 || x > zn.x1 || z < zn.z0 || z > zn.z1 || y < zn.y0 || y > zn.y1) continue;
      if (zn.fn && !zn.fn(x, z)) continue;
      const area = zn.fn ? 1e7 : (zn.x1 - zn.x0) * (zn.z1 - zn.z0);
      if (!best || zn.pri > best.pri || (zn.pri === best.pri && area < best.area)) best = { ...zn, area };
    }
    return best;
  }

  // ---------- interactables ----------
  item(o) {
    o.x0 = o.x - 0.1; o.x1 = o.x + 0.1; o.z0 = o.z - 0.1; o.z1 = o.z + 0.1;
    o.place = this.cur; this.items.push(o); this._ins(this.igrid, o); return o;
  }
  itemsNear(x, z) {
    const out = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const a = this.igrid.get(hkey(Math.floor(x / CELL) + i, Math.floor(z / CELL) + j)); if (a) out.push(...a);
    }
    return out;
  }

  // ---------- static geometry ----------
  // Plain coloured materials (no texture, glow or transparency) all draw with one vertex-coloured material, so
  // everything made of them merges into a few meshes instead of one mesh per colour. Other materials that are
  // identical in every setting share one material.
  canon(mat) {
    if (mat.map || mat.emissiveMap || mat.alphaMap || mat.normalMap || mat.bumpMap || mat.userData.unique || !mat.color) return mat;
    if (mat.isMeshLambertMaterial && !mat.vertexColors && mat.opacity === 1 && !mat.transparent && mat.side === THREE.FrontSide && !mat.flatShading && mat.emissive.getHex() === 0 && !mat.alphaTest) {
      const k = 'vc:' + (mat.userData.cast !== false) + (mat.userData.receive !== false);
      let c = this._canon.get(k);
      if (!c) { c = new THREE.MeshLambertMaterial({ vertexColors: true }); c.userData.cast = mat.userData.cast; c.userData.receive = mat.userData.receive; this._canon.set(k, c); }
      return c;
    }
    const key = [mat.type, mat.color.getHex(), mat.emissive?.getHex(), mat.emissiveIntensity, mat.opacity, mat.transparent, mat.side, mat.flatShading, mat.roughness, mat.metalness, mat.vertexColors, mat.depthWrite, mat.alphaTest, JSON.stringify(mat.userData)].join('|');
    return this._canon.get(key) || (this._canon.set(key, mat), mat);
  }
  add(orig, g) {
    const mat = this.canon(orig);
    if (mat !== orig && mat.vertexColors && !orig.vertexColors && !g.attributes.color) {
      const n = g.attributes.position.count, a = new Float32Array(n * 3), { r, g: gg, b } = orig.color;
      for (let i = 0; i < n; i++) { a[i * 3] = r; a[i * 3 + 1] = gg; a[i * 3 + 2] = b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      // every geometry in this shared bucket must carry exactly the same attributes to merge: position, normal, color
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'color') g.deleteAttribute(name);
      if (!g.attributes.normal) g.computeVertexNormals();
    }
    g.computeBoundingBox();
    const c = new THREE.Vector3(); g.boundingBox.getCenter(c);
    const k = this.cur + ':' + mat.uuid + (g.index ? 'i' : 'n') + Math.floor(c.x / this.chunk) + ',' + Math.floor(c.z / this.chunk);
    let b = this.buckets.get(k); if (!b) this.buckets.set(k, b = { mat, geos: [], place: this.cur });
    b.geos.push(g);
  }
  box(mat, x0, y0, z0, x1, y1, z1, solid = false) {
    const ax = Math.min(x0, x1), ay = Math.min(y0, y1), az = Math.min(z0, z1);
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
    if (w < 1e-3 || h < 1e-3 || d < 1e-3) return;
    const g = new THREE.BoxGeometry(w, h, d);
    worldUV(g, ax, ay, az, w, h, d, mat.userData.tile);
    g.translate(ax + w / 2, ay + h / 2, az + d / 2);
    this.add(mat, g);
    if (solid) this.solid(ax, ay, az, ax + w, ay + h, az + d);
  }
  // any geometry placed by matrix
  geo(mat, g, m) { if (m) g.applyMatrix4(m); this.add(mat, g); }

  // Wall along a line. axis 'x': runs along x at z=c, from a to b. axis 'z': runs along z at x=c.
  // openings: [{a, b, lo, hi}] in the run coordinate and absolute heights.
  wall(mat, axis, c, a, b, y0, y1, t, openings = [], solid = true) {
    const ops = openings.filter(o => o.b > a && o.a < b).sort((p, q) => p.a - q.a);
    const put = (s, e, ya, yb) => {
      if (e - s < 1e-3 || yb - ya < 1e-3) return;
      if (axis === 'x') this.box(mat, s, ya, c - t / 2, e, yb, c + t / 2, solid);
      else this.box(mat, c - t / 2, ya, s, c + t / 2, yb, e, solid);
    };
    let cur = a;
    for (const o of ops) {
      const oa = Math.max(a, o.a), ob = Math.min(b, o.b);
      put(cur, oa, y0, y1);
      put(oa, ob, Math.max(y0, o.hi), y1);
      put(oa, ob, y0, Math.min(y1, o.lo));
      cur = ob;
    }
    put(cur, b, y0, y1);
  }

  // ---------- instanced props ----------
  proto(name, parts) { this.protos.set(name, parts); }
  place(name, x, y, z, rot = 0, color = null, scale = 1) {
    const parts = this.protos.get(name); if (!parts) throw new Error('no proto ' + name);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, rot), new THREE.Vector3(scale, scale, scale));
    // bucket by 48 m cell and storey so each bucket is culled on its own (frustum and distance)
    const cx = Math.floor(x / 48), cz = Math.floor(z / 48), fy = Math.floor((y + 0.5) / 4);
    parts.forEach((p, i) => {
      const k = this.cur + ':' + name + '#' + i + '@' + cx + ',' + cz + ',' + fy;
      let e = this.inst.get(k); if (!e) this.inst.set(k, e = { part: p, ms: [], cs: [], cx: (cx + 0.5) * 48, cz: (cz + 0.5) * 48, y: fy * 4 + 1, place: this.cur });
      e.ms.push(m.clone()); e.cs.push(color);
    });
  }

  finalize() {
    for (const [, b] of this.buckets) {
      const g = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false);
      if (!g) continue;
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, b.mat);
      mesh.castShadow = b.mat.userData.cast !== false;
      mesh.receiveShadow = b.mat.userData.receive !== false;
      mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      this.groupOf(b.place).add(mesh);
      // tiny pieces (signs, small fittings) are not worth a draw call from far away
      const tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
      if (tris < 60 && g.boundingSphere.radius < 6) this.lodList.push({ o: mesh, x: g.boundingSphere.center.x, z: g.boundingSphere.center.z, y: 0, far: 28, storey: false, place: b.place });
    }
    this.buckets.clear();
    for (const [k, e] of this.inst) {
      const im = new THREE.InstancedMesh(e.part.geo, e.part.mat, e.ms.length);
      e.ms.forEach((m, i) => im.setMatrixAt(i, m));
      if (e.part.tint) e.cs.forEach((c, i) => im.setColorAt(i, new THREE.Color(c ?? 0xffffff)));
      im.castShadow = e.part.cast !== false; im.receiveShadow = true;
      im.computeBoundingSphere();
      im.userData.shared = true;           // the prototype geometry is shared, never dispose it
      this.groupOf(e.place).add(im);
      this.instMeshes.set(k, im);
      // small props vanish with distance; big ones (buses, cars, benches outdoors) stay longer
      if (!e.part.geo.boundingSphere) e.part.geo.computeBoundingSphere();
      const r = e.part.geo.boundingSphere.radius * (e.ms[0].getMaxScaleOnAxis?.() || 1);
      const small = r <= 0.9; this.lodList.push({ o: im, x: e.cx, z: e.cz, y: e.y, far: r > 1.6 ? 400 : small ? 42 : 120, storey: small, place: e.place });
    }
    this.inst.clear();
    this.loaded.add(this.cur);
  }
  // hide distance-culled things; call once a frame with the camera/player position
  cullFar(p) {
    for (const l of this.lodList) l.o.visible = !l.hidden && Math.abs(l.x - p.x) + Math.abs(l.z - p.z) < l.far + 23 && !(l.storey && Math.abs(l.y - p.y) > 5.5);
  }
}

export const UP = new THREE.Vector3(0, 1, 0);

function worldUV(g, ax, ay, az, w, h, d, tile) {
  const tu = tile ? tile[0] : 1, tv = tile ? tile[1] : 1;
  const uv = g.attributes.uv;
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k; let u = uv.getX(i), v = uv.getY(i);
    if (f < 2) { u = (az + u * d) / tu; v = (ay + v * h) / tv; }
    else if (f < 4) { u = (ax + u * w) / tu; v = (az + v * d) / tv; }
    else { u = (ax + u * w) / tu; v = (ay + v * h) / tv; }
    uv.setXY(i, u, v);
  }
}
