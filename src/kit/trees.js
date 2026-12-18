// Kit: trees as chunked instances with a near and a far version, culled by distance.
// list is flat [x, z, scale, x, z, scale, ...] (from place data or the Sector 43 map).
import * as THREE from 'three';
import { M, rnd, rr, pick } from '../engine/look.js';

let G = null;
function geos() {
  if (G) return G;
  const trunk = new THREE.CylinderGeometry(0.16, 0.24, 3.2, 5).translate(0, 1.6, 0);
  const leaf = mergeAll([new THREE.IcosahedronGeometry(1.9, 0).scale(1.25, 0.8, 1.2).translate(0, 4.1, 0), new THREE.IcosahedronGeometry(1.4, 0).scale(1.1, 0.75, 1).translate(0.9, 4.9, 0.4), new THREE.IcosahedronGeometry(1.2, 0).scale(1, 0.7, 1.1).translate(-0.8, 4.6, -0.5)]);
  // far version: one 8-triangle crown on a 3-sided trunk
  const farLeaf = mergeAll([new THREE.OctahedronGeometry(2.3, 0).scale(1.3, 0.95, 1.3).translate(0, 4.4, 0)]);
  const farTrunk = new THREE.CylinderGeometry(0.18, 0.26, 3.2, 3, 1, true).translate(0, 1.6, 0);
  const leafMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  return (G = { trunk, leaf, farLeaf, farTrunk, leafMat });
}
const GREENS = [0x4d6b2e, 0x5a7a34, 0x667f3a, 0x546a2c, 0x6b7d3e, 0x7a8445, 0x48602a];

export function trees(w, list, { collide = true } = {}) {
  const g = geos(), CH = 128, chunks = new Map();   // big chunks: few draw calls, still culled
  for (let i = 0; i < list.length; i += 3) {
    const x = list[i], z = list[i + 1], s = list[i + 2];
    const k = Math.floor(x / CH) + ',' + Math.floor(z / CH);
    let c = chunks.get(k); if (!c) chunks.set(k, c = { list: [], cx: (Math.floor(x / CH) + 0.5) * CH, cz: (Math.floor(z / CH) + 0.5) * CH });
    c.list.push([x, z, s]);
    if (collide) w.solid(x - 0.22, 0, z - 0.22, x + 0.22, 3, z + 0.22);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  const grp = w.groupOf(w.cur);
  for (const [, c] of chunks) {
    const n = c.list.length;
    const tr = new THREE.InstancedMesh(g.trunk, M.trunk, n), lf = new THREE.InstancedMesh(g.leaf, g.leafMat, n);
    const ftr = new THREE.InstancedMesh(g.farTrunk, M.trunk, n), flf = new THREE.InstancedMesh(g.farLeaf, g.leafMat, n);
    c.list.forEach(([x, z, s], i) => {
      m.compose(v.set(x, 0, z), q.setFromAxisAngle(up, rnd() * 6.28), sc.set(s * rr(0.85, 1.15), s * rr(0.85, 1.2), s * rr(0.85, 1.15)));
      tr.setMatrixAt(i, m); lf.setMatrixAt(i, m); ftr.setMatrixAt(i, m); flf.setMatrixAt(i, m);
      col.set(pick(GREENS)).multiplyScalar(rr(0.85, 1.12)); lf.setColorAt(i, col); flf.setColorAt(i, col);
    });
    for (const im of [tr, lf, ftr, flf]) { im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = im === tr || im === lf; im.visible = false; im.userData.shared = true; grp.add(im); }
    w.put('treeChunks', { cx: c.cx, cz: c.cz, near: [tr, lf], far: [ftr, flf] });
  }
}
function mergeAll(geos) {
  let n = 0; const parts = geos.map(g => g.index ? g.toNonIndexed() : g); for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const g of parts) { g.computeVertexNormals(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}
// call every frame: near trees close by, simple ones further out, none past treeFar
export function updateTrees(w, p) {
  for (const c of w.treeChunks) {
    const d = Math.hypot(c.cx - p.x, c.cz - p.z), near = d < (w.treeLod || 150), vis = d < (w.treeFar || 420), sh = d < 70;
    for (const im of c.near) { im.visible = near; im.castShadow = sh; }
    for (const im of c.far) im.visible = vis && !near;
  }
}
