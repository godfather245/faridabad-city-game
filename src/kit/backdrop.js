// Kit: what is under and around every place. Tiled base ground that follows the player (with
// holes for pools), and the Aravalli ridges on the horizon, which move with the player too.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, rr } from '../engine/look.js';

const TILE = 400, RANGE = 2;   // 5 x 5 tiles of 400 m around the player, merged into one mesh
export class Backdrop {
  constructor(world, scene) {
    this.w = world; this.scene = scene; this.key = ''; this.mesh = null;
    this.hills = hills(); scene.add(this.hills);
  }
  update(p) {
    this.hills.position.set(p.x, 0, p.z);
    const ti = Math.floor(p.x / TILE), tj = Math.floor(p.z / TILE), key = ti + ',' + tj + ':' + this.w.groundHoles.length;
    if (key === this.key) return; this.key = key;
    const parts = [];
    for (let i = ti - RANGE; i <= ti + RANGE; i++) for (let j = tj - RANGE; j <= tj + RANGE; j++) parts.push(this.tile(i, j));
    const g = mergeGeometries(parts); parts.forEach(q => q.dispose());
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
    const m = new THREE.Mesh(g, M.scrub); m.position.y = -0.03; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
    this.scene.add(this.mesh = m);
  }
  holesIn(i, j) {
    const x0 = i * TILE, z0 = j * TILE;
    return this.w.groundHoles.filter(h => h.x0 > x0 && h.x1 < x0 + TILE && h.z0 > z0 && h.z1 < z0 + TILE);
  }
  // one 400 m square of ground (two triangles, or a shape with holes), UVs in 8 m repeats
  tile(i, j) {
    const x0 = i * TILE, z0 = j * TILE, x1 = x0 + TILE, z1 = z0 + TILE;
    const sh = new THREE.Shape([new THREE.Vector2(x0, -z0), new THREE.Vector2(x1, -z0), new THREE.Vector2(x1, -z1), new THREE.Vector2(x0, -z1)]);
    for (const h of this.holesIn(i, j)) sh.holes.push(new THREE.Path([new THREE.Vector2(h.x0, -h.z0), new THREE.Vector2(h.x0, -h.z1), new THREE.Vector2(h.x1, -h.z1), new THREE.Vector2(h.x1, -h.z0)]));
    const g = new THREE.ShapeGeometry(sh);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let k = 0; k < p.count; k++) uv.setXY(k, p.getX(k) / 8, p.getY(k) / 8);
    g.rotateX(-Math.PI / 2);
    return g;
  }
}

function hills() {
  // the Aravallis: low scrubby ridges on every side, kept at the same distance as you move
  const grp = new THREE.Group();
  const g = new THREE.PlaneGeometry(2400, 900, 64, 20), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), ridge = Math.max(0, y + 250) / 700;
    const h = (Math.sin(x * 0.005) * 0.5 + Math.sin(x * 0.013 + 2) * 0.3 + Math.sin(x * 0.037 + y * 0.02) * 0.2 + 0.6) * 75 * ridge;
    p.setZ(i, h + rr(0, 5) * ridge);
  }
  g.computeVertexNormals();
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 60, uv.getY(i) * 22);
  const parts = [];
  for (const [x, z, r] of [[0, 860, Math.PI], [860, 0, -Math.PI / 2], [-860, 0, Math.PI / 2], [0, -900, 0]]) {
    const o = new THREE.Object3D(); o.rotation.x = -Math.PI / 2; o.rotation.z = r; o.position.set(x, -2, z); o.updateMatrix();
    parts.push(g.clone().applyMatrix4(o.matrix));
  }
  grp.add(new THREE.Mesh(mergeGeometries(parts), M.hill));   // one draw call for the whole horizon
  return grp;
}
