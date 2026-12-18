// Rigged, animated people built on Quaternius' Universal Base Characters and Universal Animation Library (CC0).
// One male and one female body share a skeleton and 29 animation clips. Clothes are painted per region by a
// small shader: each vertex knows whether it is skin, shirt, trousers, shoes and so on, worked out once from
// which bone moves it and how high it sits in the rest pose. Skirts, backpacks, ties and hair hang off bones.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BASE = 'assets/chars/';
export let HUMANS = null; // filled by loadHumans()

// region codes painted on the body
const R = { SKIN: 0, TORSO: 1, HIPS: 2, FEET: 3, THIGH: 4, FOREARM: 5, KNEE: 6, BELT: 7, SHIN: 8, UPPERARM: 9, HAIR: 10, EYE: 11, BROW: 12, SKIRT: 13, BAG: 14, STRAP: 15, TIE: 16, LENS: 17 };
const NREG = 18;
const AVG_SKIN = new THREE.Color(0xa67757);

// ------------------------------------------------------------------ loading
export async function loadHumans(onStep) {
  const gl = new GLTFLoader(), tl = new THREE.TextureLoader();
  const tex = (u, srgb = true) => tl.loadAsync(BASE + u).then(t => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return t; });
  const hairNames = ['simpleparted', 'buzzed', 'long', 'buns', 'beard'];
  const [male, female, anims, ...rest] = await Promise.all([
    gl.loadAsync(BASE + 'male.glb'), gl.loadAsync(BASE + 'female.glb'), gl.loadAsync(BASE + 'anims.glb'),
    ...hairNames.map(h => gl.loadAsync(BASE + 'hair_' + h + '.glb')),
    tex('skin_m.jpg'), tex('skin_f.jpg'), tex('eye.jpg'), tex('hair.jpg'),
  ]);
  onStep?.();
  const hairG = rest.slice(0, hairNames.length), [skinM, skinF, eyeT, hairT] = rest.slice(hairNames.length);
  hairT.wrapS = hairT.wrapT = THREE.RepeatWrapping;
  const H = { clips: {}, hair: {}, tex: { eye: eyeT, hair: hairT } };
  for (const c of anims.animations) {
    // keep clips in place: the root never travels, the pelvis may bob and drop
    c.tracks = c.tracks.filter(t => !t.name.startsWith('root.'));
    H.clips[c.name] = c;
  }
  H.male = prepBody(male.scene, skinM);
  H.female = prepBody(female.scene, skinF);
  hairNames.forEach((n, i) => { H.hair[n] = headLocal(hairG[i].scene); });
  H.hairLod = {}; for (const n of hairNames) H.hairLod[n] = coarse(H.hair[n], 0.035);   // a few hundred triangles instead of thousands
  // how far each body's pelvis drops when seated (to put them on chairs) and how tall they stand
  for (const b of [H.male, H.female]) {
    b.sitPelvis = clipPelvisY(b, H.clips.sit);
    b.standPelvis = clipPelvisY(b, H.clips.idle);
    b.swimPelvis = clipPelvisY(b, H.clips.swim);
  }
  HUMANS = H;
  return H;
}

function boneWorld(skel, name) {
  const i = skel.bones.findIndex(b => b.name === name);
  return new THREE.Matrix4().copy(skel.boneInverses[i]).invert();
}
function bonePos(skel, name) { return new THREE.Vector3().setFromMatrixPosition(boneWorld(skel, name)); }

// work out the region code of every body vertex, and the waist and hip shape for skirts
function prepBody(scene, skinTex) {
  let body, brows, eyes, lod;
  scene.traverse(o => { if (o.isSkinnedMesh) { if (o.name === 'Body') body = o; else if (o.name === 'Brows') brows = o; else if (o.name === 'Eyes') eyes = o; else if (o.name === 'BodyLod') lod = o; } });
  const shape = paintRegions(body.skeleton, body.geometry);
  if (lod) paintRegions(body.skeleton, lod.geometry);
  const g = body.geometry;
  brows.geometry.setAttribute('region', new THREE.BufferAttribute(new Float32Array(brows.geometry.attributes.position.count).fill(R.BROW), 1));
  eyes.geometry.setAttribute('region', new THREE.BufferAttribute(new Float32Array(eyes.geometry.attributes.position.count).fill(R.EYE), 1));
  g.computeBoundingBox();
  return { scene, body, brows, eyes, skinTex, ...shape, height: g.boundingBox.max.y };
}
function paintRegions(skel, g) {
  const pos = g.attributes.position, sk = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const names = skel.bones.map(b => b.name);
  const Y = n => bonePos(skel, n).y, X = n => Math.abs(bonePos(skel, n).x);
  const neckY = Y('neck_01'), pelvisY = Y('pelvis'), kneeY = Y('calf_l'), ankleY = Y('foot_l');
  const shoulderX = X('upperarm_l'), elbowX = X('lowerarm_l'), wristX = X('hand_l');
  const beltTop = pelvisY + 0.075, beltBot = pelvisY + 0.035;
  const reg = new Float32Array(pos.count), rest = new Float32Array(pos.count * 2);
  let wx = 0, hx = 0, hz0 = 1, hz1 = -1, wz0 = 1, wz1 = -1;
  for (let i = 0; i < pos.count; i++) {
    let best = 0, bj = 0;
    for (let k = 0; k < 4; k++) { const wv = sw.getComponent(i, k); if (wv > best) { best = wv; bj = sk.getComponent(i, k); } }
    const n = names[bj], x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ax = Math.abs(x);
    // coarse class by bone; the exact edges (hem, belt, collar, knee, sleeves) are drawn per pixel from the rest pose
    let c;
    if (/^(index|middle|ring|pinky|thumb|hand)/.test(n)) c = 1;
    else if (/^(Head|neck)/.test(n)) c = 0;
    else if (/^(clavicle|upperarm|lowerarm)/.test(n) || (ax > shoulderX + 0.02 && y > pelvisY + 0.3)) c = 2;
    else c = 3;
    reg[i] = 100 + c; rest[i * 2] = y; rest[i * 2 + 1] = ax;
    if (Math.abs(y - (beltBot - 0.02)) < 0.03) { wx = Math.max(wx, ax); wz0 = Math.min(wz0, z); wz1 = Math.max(wz1, z); }
    if (Math.abs(y - (pelvisY - 0.1)) < 0.03) { hx = Math.max(hx, ax); hz0 = Math.min(hz0, z); hz1 = Math.max(hz1, z); }
  }
  g.setAttribute('region', new THREE.BufferAttribute(reg, 1));
  g.setAttribute('rest', new THREE.BufferAttribute(rest, 2));
  const th = [new THREE.Vector4(beltTop, beltBot, pelvisY - 0.1, kneeY + 0.07), new THREE.Vector4(kneeY - 0.12, ankleY + 0.05, neckY + 0.015, 0), new THREE.Vector4(shoulderX + 0.1, elbowX, wristX - 0.01, 0)];
  return { th, neckY, pelvisY, kneeY, ankleY, beltBot, waist: { rx: wx, z0: wz0, z1: wz1 }, hip: { rx: hx, z0: hz0, z1: hz1 } };
}

// hair (and beards) are skinned to the head only, so turn them into plain meshes in the Head bone's space
// Weld vertices that fall in the same small cell and drop the triangles that collapse: a quick,
// crude simplification that is plenty for hair seen from more than a few metres away.
function coarse(g, cell) {
  const pos = g.attributes.position, uv = g.attributes.uv, idx = g.index, n = idx ? idx.count : pos.count;
  const map = new Map(), P = [], U = [], remap = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), key = Math.round(x / cell) + ',' + Math.round(y / cell) + ',' + Math.round(z / cell);
    let j = map.get(key);
    if (j === undefined) { j = P.length / 3; map.set(key, j); P.push(x, y, z); if (uv) U.push(uv.getX(i), uv.getY(i)); }
    remap[i] = j;
  }
  const I = [];
  for (let t = 0; t < n; t += 3) {
    const a = remap[idx ? idx.getX(t) : t], b = remap[idx ? idx.getX(t + 1) : t + 1], c = remap[idx ? idx.getX(t + 2) : t + 2];
    if (a !== b && b !== c && a !== c) I.push(a, b, c);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  if (uv) out.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  out.setAttribute('region', new THREE.BufferAttribute(new Float32Array(P.length / 3).fill(R.HAIR), 1));
  out.setIndex(I); out.computeVertexNormals();
  return out;
}

function headLocal(scene) {
  let m; scene.traverse(o => { if (o.isSkinnedMesh) m = o; });
  const i = m.skeleton.bones.findIndex(b => b.name === 'Head');
  const g = m.geometry.clone();
  g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight');
  g.applyMatrix4(m.bindMatrix).applyMatrix4(m.skeleton.boneInverses[i]);
  g.setAttribute('region', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(R.HAIR), 1));
  return g;
}

function clipPelvisY(b, clip) {
  const s = SkeletonUtils.clone(b.scene), mx = new THREE.AnimationMixer(s);
  mx.clipAction(clip).play(); mx.update(0.3); s.updateMatrixWorld(true);
  const p = new THREE.Vector3(); s.getObjectByName('pelvis').getWorldPosition(p); return p.y;
}

// ------------------------------------------------------------------ material
// One shader for everyone. Colours come from a uniform table (live people) or per-instance attributes (seated classes).
const matCache = new Map();
function outfitShader(sh, inst) {
  sh.uniforms.uCol = { value: null };
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
attribute float region; attribute vec2 rest; flat varying float vReg; varying vec2 vRest;
${inst ? 'attribute vec3 iSkin; attribute vec3 iShirt; attribute vec3 iLow; attribute vec3 iCalf; attribute vec3 iHair; varying vec3 vSkin; varying vec3 vShirt; varying vec3 vLow; varying vec3 vCalf; varying vec3 vHair;' : ''}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
vReg = region; vRest = rest;${inst ? ' vSkin = iSkin; vShirt = iShirt; vLow = iLow; vCalf = iCalf; vHair = iHair;' : ''}`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
flat varying float vReg; varying vec2 vRest; uniform vec3 uCol[${NREG}]; uniform vec4 uTh1; uniform vec4 uTh2; uniform vec4 uTh3;
${inst ? 'varying vec3 vSkin; varying vec3 vShirt; varying vec3 vLow; varying vec3 vCalf; varying vec3 vHair;' : ''}`)
    .replace('#include <map_fragment>', `
int rg = int(vReg + 0.5);
if (rg >= 100) {
  int cl = rg - 100; float y = vRest.x, ax = vRest.y;
  if (cl == 1) rg = 0;
  else if (cl == 0) rg = y < uTh2.z ? 1 : 0;
  else if (cl == 2) rg = ax < uTh3.x ? 1 : ax < uTh3.y ? 9 : ax < uTh3.z ? 5 : 0;
  else rg = y > uTh1.x ? 1 : y > uTh1.y ? 7 : y > uTh1.z ? 2 : y > uTh1.w ? 4 : y > uTh2.x ? 6 : y > uTh2.y ? 8 : 3;
}
vec3 cc = uCol[0];
for (int k = 1; k < ${NREG}; k++) if (k == rg) cc = uCol[k];
${inst ? `
vec3 skinT = vSkin;
if (rg == 1 || rg == 9) cc = vShirt;
if (rg == 2 || rg == 4 || rg == 13) cc = vLow;
if (rg == 6) cc = vCalf.r < 0.0 ? vec3(-1.0) : vCalf;
if (rg == 8) cc = vCalf.r < 0.0 ? vec3(0.88, 0.87, 0.83) : vCalf;
if (rg == 10 || rg == 12) cc = vHair;` : 'vec3 skinT = uCol[0];'}
#ifdef USE_MAP
vec4 texel = texture2D(map, vMapUv);
#else
vec4 texel = vec4(0.65, 0.47, 0.34, 1.0);
#endif
if (rg == 11) diffuseColor.rgb = vec3(0.06, 0.04, 0.03);
else if (rg == 10 || rg == 12) diffuseColor.rgb = cc;
else if (cc.r < 0.0 || rg == 0) diffuseColor.rgb = texel.rgb * skinT;
else diffuseColor.rgb = cc * (0.9 + 0.1 * dot(texel.rgb, vec3(0.6)));
`);
}
function skinMaterial(tex, cols, inst = false, th = null) {
  const key = (inst ? 'I' : '') + tex.uuid + cols.map(c => c ? c.getHexString() + (c.r < 0 ? '-' : '') : '_').join('');
  let m = matCache.get(key); if (m) return m;
  m = new THREE.MeshLambertMaterial({ map: tex });
  const u = cols.map(c => c || new THREE.Color(-1, -1, -1));
  th ||= (HUMANS.male.skinTex === tex ? HUMANS.male : HUMANS.female).th;
  m.onBeforeCompile = sh => { outfitShader(sh, inst); sh.uniforms.uCol.value = u; sh.uniforms.uTh1 = { value: th[0] }; sh.uniforms.uTh2 = { value: th[1] }; sh.uniforms.uTh3 = { value: th[2] }; };
  m.customProgramCacheKey = () => inst ? 'humanI' : 'human';
  matCache.set(key, m);
  return m;
}
const hairMats = new Map();
function hairMaterial(hex) {
  let m = hairMats.get(hex); if (m) return m;
  m = new THREE.MeshLambertMaterial({ color: new THREE.Color(hex).multiplyScalar(1.5), map: HUMANS.tex.hair });
  hairMats.set(hex, m); return m;
}
const eyeMat = () => (eyeMat.m ||= new THREE.MeshLambertMaterial({ map: HUMANS.tex.eye }));
const basicMats = new Map();
const flat = hex => { let m = basicMats.get(hex); if (!m) basicMats.set(hex, m = new THREE.MeshLambertMaterial({ color: hex })); return m; };

// ------------------------------------------------------------------ outfits
// o: { gender, style, shirt, pants, shoes, skin, hair, skirt, blazer, tie, backpack, long, short, glasses, accent, sleeves }
function outfit(o) {
  const girl = o.gender === 'girl';
  const C = h => new THREE.Color(h);
  const skinTint = C(o.skin ?? 0xb47a52); skinTint.r /= AVG_SKIN.r; skinTint.g /= AVG_SKIN.g; skinTint.b /= AVG_SKIN.b;
  const shirt = C(o.blazer ?? o.shirt ?? 0xf3efe6), low = C(o.pants ?? 0x5a3b2a), shoes = C(o.shoes ?? 0x1a1a1a), hair = C(o.hair ?? 0x1a1410);
  const S = null; // null = bare skin
  const cols = new Array(NREG).fill(null);
  cols[R.SKIN] = skinTint; cols[R.TORSO] = shirt; cols[R.HIPS] = low; cols[R.FEET] = shoes; cols[R.THIGH] = low; cols[R.KNEE] = low; cols[R.SHIN] = low;
  cols[R.BELT] = C(0x1c1714); cols[R.UPPERARM] = shirt; cols[R.FOREARM] = o.sleeves || o.blazer ? shirt : S;
  cols[R.HAIR] = hair; cols[R.BROW] = hair; cols[R.EYE] = C(0x111111); cols[R.SKIRT] = low;
  let skirt = 0; // 0 none, 1 knee skirt, 2 ankle (saree), 3 kurta (knee length, shirt colour)
  if (girl && o.style === 'uniform' && o.skirt) { skirt = 1; cols[R.THIGH] = low; cols[R.KNEE] = S; cols[R.SHIN] = C(0xf2f0ea); }
  if (o.style === 'saree') { skirt = 2; cols[R.SKIRT] = shirt; cols[R.BELT] = shirt; cols[R.HIPS] = shirt; cols[R.FOREARM] = S; cols[R.UPPERARM] = girl ? S : shirt; }
  if (o.style === 'kurta') { skirt = 3; cols[R.SKIRT] = shirt; cols[R.BELT] = shirt; cols[R.FOREARM] = o.long ? shirt : S; }
  if (o.style === 'casual' && o.short) { cols[R.KNEE] = S; cols[R.SHIN] = S; }
  if (o.style === 'swim') { for (const k of [R.TORSO, R.UPPERARM, R.FOREARM, R.THIGH, R.KNEE, R.SHIN, R.FEET]) cols[k] = girl && k === R.TORSO ? C(0x1d3557) : S; cols[R.HIPS] = cols[R.BELT] = C(0x1d3557); }
  if (o.style === 'guard') cols[R.BELT] = C(0x111111);
  return { cols, skirt, hair: o.hair ?? 0x1a1410 };
}

// a skinned flared tube from the waist down, weighted to the pelvis at the top and to the thighs further down
function makeSkirt(b, kind, mat) {
  const len = kind === 2 ? b.beltBot - b.ankleY - 0.02 : kind === 3 ? b.beltBot - b.kneeY + 0.02 : b.beltBot - b.kneeY - 0.04;
  const top = b.beltBot + 0.03, seg = 18, rows = 6;
  const cz = (b.hip.z0 + b.hip.z1) / 2, rx0 = b.waist.rx + 0.015, rz0 = (b.waist.z1 - b.waist.z0) / 2 + 0.015, rx1 = b.hip.rx * (kind === 2 ? 1.05 : 1.22), rz1 = (b.hip.z1 - b.hip.z0) / 2 * (kind === 2 ? 1.15 : 1.35);
  const skel = b.body.skeleton, bi = n => skel.bones.findIndex(x => x.name === n);
  const P = bi('pelvis'), TL = bi('thigh_l'), TR = bi('thigh_r'), CL = bi('calf_l'), CR = bi('calf_r');
  const lx = Math.sign(bonePos(skel, 'thigh_l').x) || 1;
  const pos = [], idx = [], si = [], sw = [], reg = [];
  for (let r = 0; r <= rows; r++) {
    const t = r / rows, y = top - len * t, ease = Math.min(1, t * 1.6);
    const rx = rx0 + (rx1 - rx0) * ease, rz = rz0 + (rz1 - rz0) * ease;
    for (let s = 0; s <= seg; s++) {
      const a = s / seg * Math.PI * 2, x = Math.sin(a) * rx, z = cz + Math.cos(a) * rz;
      pos.push(x, y, z); reg.push(R.SKIRT);
      const side = Math.max(-1, Math.min(1, x * lx / (rx * 0.8))), wl = 0.5 + 0.5 * side;
      const legW = Math.min(1, t * 1.25) * (kind === 2 ? 0.55 : 0.9);
      if (kind === 2 && t > 0.6) { si.push(P, CL, CR, TL); const c = (t - 0.6) * 0.8; sw.push(1 - legW - c, c * wl, c * (1 - wl), 0); }
      else { si.push(P, TL, TR, P); sw.push(1 - legW, legW * wl, legW * (1 - wl), 0); }
    }
  }
  for (let r = 0; r < rows; r++) for (let s = 0; s < seg; s++) { const a = r * (seg + 1) + s, c = a + seg + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0.5), 2));
  g.setAttribute('region', new THREE.Float32BufferAttribute(reg, 1));
  g.computeVertexNormals();
  const m = new THREE.SkinnedMesh(g, mat); m.name = 'skirt';
  return m;
}

// rigid bits (bags, ties, glasses) built in rest-pose space then re-expressed in a bone's space
function onBone(skel, bone, geo, mat, bind) {
  const i = skel.bones.findIndex(b => b.name === bone);
  if (bind) geo.applyMatrix4(bind);
  geo.applyMatrix4(skel.boneInverses[i]);
  const m = new THREE.Mesh(geo, mat); m.name = 'acc'; skel.bones[i].add(m); return m;
}
const BX = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// ------------------------------------------------------------------ a person
const CLIP_SPEED = { walk: 1.35, walkFormal: 1.3, jog: 3.4, sprint: 5.6, swim: 1.2, crouchWalk: 1.1 };
const ONCE = new Set(['jab', 'cross', 'hitChest', 'hitHead', 'knockout', 'pickup', 'roll', 'interact', 'jumpStart', 'land', 'sitDown', 'standUp']);

export function makeHuman(o = {}) {
  const H = HUMANS, girl = o.gender === 'girl', b = girl ? H.female : H.male;
  const fit = outfit(o);
  const scene = SkeletonUtils.clone(b.scene);
  let body, brows, eyes, lod;
  scene.traverse(o2 => { if (o2.isSkinnedMesh) { if (o2.name === 'Body') body = o2; else if (o2.name === 'Brows') brows = o2; else if (o2.name === 'BodyLod') lod = o2; else eyes = o2; } });
  const skel = body.skeleton;
  body.material = skinMaterial(b.skinTex, fit.cols);
  if (lod) { lod.material = body.material; lod.castShadow = true; lod.visible = false; }
  brows.material = flat(fit.hair); eyes.material = eyeMat();
  body.castShadow = true; brows.castShadow = eyes.castShadow = false;
  // hair: girls get long hair or buns, boys a short cut; some men a beard
  const hairKey = o.hairStyle ?? (girl ? (o.long === false ? 'buns' : (o.long || Math.random() < 0.6) ? 'long' : 'buns') : (o.style === 'guard' || Math.random() < 0.35 ? 'buzzed' : 'simpleparted'));
  const head = skel.bones.find(x => x.name === 'Head');
  let beard = null;
  const hk = o.cap ? 'buzzed' : hairKey;
  const hm = new THREE.Mesh(H.hair[hk], o.cap ? flat(o.cap) : hairMaterial(fit.hair)); hm.name = 'hairMesh'; hm.castShadow = true; head.add(hm);
  if (o.cap) hm.scale.setScalar(1.06);
  if (!girl && (o.beard ?? ((o.style === 'teacher' || o.style === 'casual' || o.style === 'guard') && Math.random() < 0.35))) { beard = new THREE.Mesh(H.hair.beard, hairMaterial(fit.hair)); beard.name = 'beardMesh'; head.add(beard); }
  if (fit.skirt) { const sk = makeSkirt(b, fit.skirt, body.material); sk.castShadow = true; body.parent.add(sk); sk.bind(skel, body.bindMatrix); }
  // accessories, positioned on the rest-pose body
  const chestY = b.neckY - 0.18, backZ = b.waist.z0 - 0.02, frontZ = b.waist.z1 + 0.035;
  if (o.backpack) {
    onBone(skel, 'spine_03', mergeGeometries([BX(0.3, 0.4, 0.15, 0, chestY - 0.06, backZ - 0.08), BX(0.24, 0.16, 0.05, 0, chestY - 0.16, backZ - 0.17)]), flat(o.backpack), body.bindMatrix);
  }
  if (o.style === 'uniform' && !girl && !o.blazer) onBone(skel, 'spine_03', BX(0.055, 0.32, 0.012, 0, chestY + 0.02, frontZ - 0.005), flat(o.tie ?? 0x6b2230), body.bindMatrix);
  if (o.style === 'uniform') onBone(skel, 'spine_03', BX(0.06, 0.085, 0.006, girl ? 0.08 : -0.1, chestY + 0.06, frontZ - 0.01), flat(0xe8e2d0), body.bindMatrix); // ID card
  if (o.glasses) onBone(skel, 'Head', mergeGeometries([BX(0.05, 0.035, 0.008, -0.034, b.height - 0.105, 0.1), BX(0.05, 0.035, 0.008, 0.034, b.height - 0.105, 0.1), BX(0.15, 0.008, 0.008, 0, b.height - 0.092, 0.1)]), flat(0x141414), body.bindMatrix);
  if (o.style === 'saree') onBone(skel, 'spine_03', BX(0.13, 0.5, 0.03, 0.1, chestY - 0.05, frontZ), flat(o.accent ?? 0xd4a73a), body.bindMatrix);
  if (o.style === 'guard') onBone(skel, 'Head', new THREE.CylinderGeometry(0.115, 0.12, 0.07, 12).translate(0, b.height - 0.03, 0.0), flat(0x1f2a44), body.bindMatrix);

  // scale to a believable height: students a little shorter than the 1.8 m base body
  const target = (o.height ?? (girl ? 1.6 : 1.71)) * (o.scale ?? 1);
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner); inner.add(scene);
  inner.scale.setScalar(target / b.height);
  const mixer = new THREE.AnimationMixer(scene), actions = {};
  const act = n => actions[n] ||= mixer.clipAction(H.clips[n]);
  let cur = null, curName = '', once = null, phase = Math.random() * 10;
  const play = (n, fade = 0.22, ts = 1) => {
    const a = act(n); a.timeScale = ts;
    if (n === curName) return a;
    a.reset(); a.setLoop(ONCE.has(n) ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = ONCE.has(n);
    a.enabled = true; a.setEffectiveWeight(1);
    if (cur) { if (fade > 0) cur.crossFadeTo(a, fade, false); else cur.stop(); }
    a.play();
    cur = a; curName = n; return a;
  };
  play('idle', 0); mixer.update(phase);
  const legs = [{ rotation: { x: 0 } }, { rotation: { x: 0 } }]; // for old callers
  const p = {
    group: g, head, legs, gender: o.gender, human: true, height: target,
    pose: 'stand',
    // play a one-shot clip (punch, hit, knockout...) on top of whatever pose; returns its length in seconds
    act(name, ts = 1) { once = { name, t: H.clips[name].duration / ts }; play(name, 0.1, ts); return once.t; },
    get busy() { return !!once; },
    // full detail near the camera, the simplified body further away
    detail(near) { if (!lod || near === this._near) return; this._near = near; body.visible = near; lod.visible = !near; eyes.visible = brows.visible = near; hm.geometry = (near ? H.hair : H.hairLod)[hk]; if (beard) beard.visible = near; },
    // colours and height for the cheap block figure drawn at a distance
    look: { shirt: o.blazer ?? o.shirt ?? 0xf3efe6, low: (o.style === 'saree' || o.style === 'kurta') ? (o.shirt ?? 0xf3efe6) : (o.pants ?? 0x5a3b2a), skin: o.skin ?? 0xb47a52, hair: o.hair ?? 0x1a1410, height: target },
    animate(dt, speed = 0) {
      const pose = this.pose;
      inner.position.y = 0;
      if (once) { once.t -= dt; if (once.t <= 0 && once.name !== 'knockout') once = null; mixer.update(dt); return; }
      let n = 'idle', ts = 1;
      switch (pose) {
        case 'sit': n = this.talking ? 'sitTalk' : 'sit'; inner.position.y = (this.seatH ?? 0.5) - b.sitPelvis * inner.scale.y; break;
        case 'swim': n = speed > 0.3 ? 'swim' : 'tread'; inner.position.y = 0.12 - b.swimPelvis * inner.scale.y; ts = speed > 0.3 ? Math.min(1.6, Math.max(0.7, speed / CLIP_SPEED.swim)) : 1; break;
        case 'talk': case 'teach': n = 'talk'; break;
        case 'wave': n = 'interact'; break;
        case 'play': n = 'interact'; ts = 1.4; break;
        case 'dance': n = 'dance'; break;
        case 'crouch': n = speed > 0.2 ? 'crouchWalk' : 'crouch'; break;
        case 'push': n = 'push'; break;
        case 'kneel': n = 'kneel'; break;
        case 'air': n = 'jump'; break;
        case 'drive': n = 'drive'; inner.position.y = (this.seatH ?? 0.5) - b.sitPelvis * inner.scale.y; break;
        default:
          if (speed > 4.4) { n = 'sprint'; ts = speed / CLIP_SPEED.sprint; }
          else if (speed > 2.4) { n = 'jog'; ts = speed / CLIP_SPEED.jog; }
          else if (speed > 0.15) { n = o.formal ? 'walkFormal' : 'walk'; ts = speed / CLIP_SPEED.walk; }
          ts = Math.min(1.7, Math.max(0.55, ts));
      }
      phase += dt;
      play(n, dt > 0 ? 0.22 : 0, ts);
      mixer.update(dt);
    },
    // get up after a knockout
    recover() { once = null; curName = ''; play('idle', 0.4); },
    dispose() { mixer.stopAllAction(); },
  };
  return p;
}

// ------------------------------------------------------------------ baked poses for crowds that never move (seated classes)
// Skins one body in a pose and returns plain geometry with region codes; colours come per instance.
const _v = new THREE.Vector3();
export function bakePose(gender, clipName, t, hairKey, skirt, lowDetail = false) {
  const H = HUMANS, b = gender === 'girl' ? H.female : H.male;
  const scene = SkeletonUtils.clone(b.scene); let body, brows, eyes, lod;
  scene.traverse(o => { if (o.isSkinnedMesh) { if (o.name === 'Body') body = o; else if (o.name === 'Brows') brows = o; else if (o.name === 'BodyLod') lod = o; else eyes = o; } });
  if (lowDetail && lod) body = lod;
  const mx = new THREE.AnimationMixer(scene); mx.clipAction(H.clips[clipName]).play(); mx.update(t); scene.updateMatrixWorld(true);
  const parts = [];
  const bake = (m) => {
    const src = m.geometry, n = src.attributes.position.count, out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { m.getVertexPosition(i, _v); _v.applyMatrix4(m.matrixWorld); out[i * 3] = _v.x; out[i * 3 + 1] = _v.y; out[i * 3 + 2] = _v.z; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(out, 3)); g.setIndex(src.index.clone());
    g.setAttribute('uv', src.attributes.uv ? src.attributes.uv.clone() : new THREE.Float32BufferAttribute(new Float32Array(n * 2).fill(0.5), 2));
    g.setAttribute('region', src.attributes.region.clone());
    g.setAttribute('rest', src.attributes.rest ? src.attributes.rest.clone() : new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    g.computeVertexNormals(); return g;
  };
  parts.push(bake(body), bake(brows), bake(eyes));
  if (skirt) { const sk = makeSkirt(b, skirt, body.material); body.parent.add(sk); sk.bind(body.skeleton, body.bindMatrix); scene.updateMatrixWorld(true); parts.push(bake(sk)); }
  const head = scene.getObjectByName('Head');
  const hg = H.hair[hairKey].clone().applyMatrix4(head.matrixWorld);
  hg.deleteAttribute('normal'); hg.computeVertexNormals();
  for (const k of Object.keys(hg.attributes)) if (!['position', 'normal', 'uv', 'region'].includes(k)) hg.deleteAttribute(k);
  if (!hg.attributes.uv) hg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(hg.attributes.position.count * 2).fill(0.5), 2));
  parts.push(hg);
  if (!hg.attributes.rest) hg.setAttribute('rest', new THREE.Float32BufferAttribute(new Float32Array(hg.attributes.position.count * 2), 2));
  for (const p of parts) for (const k of Object.keys(p.attributes)) if (!['position', 'normal', 'uv', 'region', 'rest'].includes(k)) p.deleteAttribute(k);
  const g = mergeGeometries(parts.map(p => p.index ? p : p), false);
  return { geometry: g, height: b.height, skinTex: b.skinTex };
}
// material for baked crowds: fixed colours for shoes, belt and eyes; skin, shirt, lower, calves and hair per instance
export function crowdMaterial(tex) {
  const cols = new Array(NREG).fill(null);
  cols[R.FEET] = new THREE.Color(0x1a1a1a); cols[R.BELT] = new THREE.Color(0x1c1714); cols[R.EYE] = new THREE.Color(0x111111);
  return skinMaterial(tex, cols, true);
}
// helpers to fill per-instance colour attributes
export function skinTintOf(hex) { const c = new THREE.Color(hex); c.r /= AVG_SKIN.r; c.g /= AVG_SKIN.g; c.b /= AVG_SKIN.b; return c; }
