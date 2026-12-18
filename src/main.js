// NCR Simulator: boot, render loop, day cycle, lights, interactions and menus.
import * as THREE from 'three';
import { World } from './engine/world.js';
import { buildTextures, buildMaterials, M, setAniso, pick, rnd, mergeSigns } from './engine/look.js';
import { registerProtos } from './models/props.js';
import { buildCampus, rooms, G, CY, GATE, ENTRANCE } from './map/mvn.js';
import { buildSurroundings, ROAD } from './map/surroundings.js';
import { updateTrees, Backdrop, glowMats } from './kit/index.js';
import { inPoly } from './engine/geo.js';
import { Places, PLACES, placeById } from './engine/places.js';
import { Player } from './game/player.js';
import { loadHumans } from './models/humans.js';
import { Life } from './game/life.js';
import { People, LINES } from './game/npcs.js';
import { Traffic } from './game/traffic.js';
import { Audio } from './game/audio.js';
import { UI } from './game/ui.js';
import { TouchControls, isTouch } from './game/touch.js';

const $ = id => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
const step = async t => { $('loadStep').textContent = t; await frame(); };

const DEFAULT_OUTFIT = 4;   // Sky shirt: a normal guy, no bag. The school uniform (with a bag) is a choice.
const settings = Object.assign({ quality: 'medium', sens: 1, vol: 0.7, invY: false, gender: 'boy', name: 'Aarav', outfit: DEFAULT_OUTFIT }, JSON.parse(localStorage.getItem('ncr-settings') || '{}'));
// older saves have the uniform (0) because that used to be the default: move them to the new default once
if (!settings.v) { if (settings.outfit === 0) settings.outfit = DEFAULT_OUTFIT; settings.v = 2; }
const TOUCH = isTouch();
if (TOUCH && !localStorage.getItem('ncr-settings')) settings.quality = 'low';   // phones start on the fastest setting
if (Q.get('q')) settings.quality = Q.get('q');
const save = () => localStorage.setItem('ncr-settings', JSON.stringify(settings));

const OUTFITS = [
  { name: 'School uniform', shirt: 0xf4f1ea, pants: 0x5a3626, bag: true },
  { name: 'Black hoodie', shirt: 0x1f1f24, pants: 0x2a3a5a },
  { name: 'Red tee', shirt: 0xc0392b, pants: 0x2b2f3a },
  { name: 'Mustard kurta', shirt: 0xd4a017, pants: 0xf1ede4 },
  { name: 'Sky shirt', shirt: 0x7fb3e0, pants: 0x3b3b3b },
  { name: 'Olive jacket', shirt: 0x556b2f, pants: 0x1d1d1d },
];

// ------------------------------------------------------------------ renderer and scene
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: settings.quality !== 'low', powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.08, 1400);
function resize() {
  const pr = { high: Math.min(devicePixelRatio, 1.75), medium: Math.min(devicePixelRatio, 1.25), low: TOUCH ? 1 : 0.85 }[settings.quality] || 1;
  renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// sky dome with a gradient and a sun glow
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform vec3 top, hor, sunDir, sunCol; varying vec3 vd;
    void main(){ float h = clamp(vd.y, -0.2, 1.0); vec3 c = mix(hor, top, pow(max(h,0.0), 0.55));
      float s = max(dot(normalize(vd), normalize(sunDir)), 0.0); c += sunCol * (pow(s, 900.0) * 3.0 + pow(s, 12.0) * 0.25);
      gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
    }`,
}));
sky.renderOrder = -1; scene.add(sky);
const stars = new THREE.Points((() => { const g = new THREE.BufferGeometry(), a = []; for (let i = 0; i < 900; i++) { const t = Math.random() * Math.PI * 2, p = Math.acos(Math.random() * 0.95); a.push(Math.sin(p) * Math.cos(t) * 900, Math.cos(p) * 900, Math.sin(p) * Math.sin(t) * 900); } g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); return g; })(), new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
scene.add(stars);
scene.fog = new THREE.Fog(0xcfd8e0, 90, 760);

const hemi = new THREE.HemisphereLight(0xdfeaff, 0x8a7a5e, 1.0); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.4); sun.castShadow = true; scene.add(sun); scene.add(sun.target);
const SHADOW_R = 42;
Object.assign(sun.shadow.camera, { left: -SHADOW_R, right: SHADOW_R, top: SHADOW_R, bottom: -SHADOW_R, near: 1, far: 300 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
function applyQuality() {
  const q = settings.quality;
  renderer.shadowMap.enabled = q !== 'low';
  const sz = q === 'high' ? 2048 : 1024;
  if (sun.shadow.mapSize.x !== sz) { sun.shadow.mapSize.set(sz, sz); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); });
  camera.far = q === 'low' ? 340 : 1400; camera.updateProjectionMatrix();
  sky.scale.setScalar(Math.min(1, camera.far * 0.9 / 1000)); stars.scale.copy(sky.scale);
  scene.fog.far = q === 'low' ? 320 : 760;
  if (world) { world.treeFar = q === 'low' ? 260 : 520; world.treeLod = q === 'high' ? 220 : q === 'low' ? 60 : 65; }
  if (people) Object.assign(people, q === 'low' ? { detailDist: 4, lodDist: 9, visDist: 55 } : q === 'high' ? { detailDist: 26, lodDist: 50, visDist: 100 } : { detailDist: 10, lodDist: 26, visDist: 80 });
  if (backdrop) backdrop.hills.visible = q !== 'low';   // past the Low camera's far plane anyway
  resize();
}
// pool of point lights that follow the player through lit rooms and street lamps
const NPL = settings.quality === 'low' ? 4 : 8;
const plights = [];
for (let i = 0; i < NPL; i++) { const l = new THREE.PointLight(0xfff6e0, 0, 11, 1.6); scene.add(l); plights.push(l); }

// ------------------------------------------------------------------ game state
let world, player, people, traffic, ui, life, fanMesh, places, backdrop, started = false, starting = false, paused = false;
const audio = new Audio();
const state = { hour: Q.has('t') ? +Q.get('t') : 7.75, day: 0, speed: 1 / 60, wallet: 200, bells: new Set(), sitTalkT: 8 };
const BELLS = [[7.83, 'Assembly ka bell! Sab assembly ground mein.'], [8.5, 'Period 2 shuru.'], [9.25, 'Period 3.'], [10.0, 'Period 4.'], [10.75, 'Recess! Canteen ki taraf bhaago.'], [11.25, 'Recess khatam, class mein chalo.'], [12.0, 'Period 6.'], [12.75, 'Period 7.'], [13.5, 'Last period.'], [14.5, 'Chhutti! School over for today.']];

async function boot() {
  await step('Mixing the pink paint');
  buildTextures(); buildMaterials();
  world = new World(scene);
  registerProtos(world);
  // places: core ones are hand-built and always loaded, the rest stream in by distance
  places = new Places({
    world, scene, legacy: { mvn: buildCampus, sector43: buildSurroundings },
    onLoad: (id, out) => { people?.addPlace(id, out.people || []); ui?.invalidate(); },
    onUnload: id => { people?.removePlace(id); ui?.invalidate(); },
  });
  await step('Building MVN to scale, floor by floor');
  places.buildCore(['mvn']);
  await step('Laying Surajkund Road, the neighbours and the Aravalli scrub');
  places.buildCore(['sector43']);
  mergeSigns(scene);   // signs of the hand-built places: a few draw calls instead of hundreds
  world.mapLabels = PLACES.flatMap(m => m.labels || []);
  backdrop = new Backdrop(world, scene);
  // fan blades as one instanced mesh, spun every frame
  const fb = world.protos.get('fanBlades')[0];
  fanMesh = new THREE.InstancedMesh(fb.geo, fb.mat, world.fans.length); fanMesh.castShadow = false; scene.add(fanMesh);
  world.fans.forEach(f => f.a = rnd() * 6);
  await step('Waking up the students');
  try { await loadHumans(); } catch (e) { console.error('characters failed to load, using simple people', e); }
  await step('Filling classes with students');
  people = new People(world, scene);
  traffic = new Traffic(world, scene, audio);
  ui = new UI(world, PLACES);
  applyQuality();
  await step('Almost there');
  renderer.compile(scene, camera);
  $('loading').hidden = true;
  setupTitle();
  if (Q.has('auto')) start();
  requestAnimationFrame(loop);
}

// ------------------------------------------------------------------ title screen and menus
function setupTitle() {
  const sw = $('outfitSeg');
  OUTFITS.forEach((o, i) => {
    const b = document.createElement('button'); b.title = o.name; b.dataset.v = i;
    b.style.background = `linear-gradient(135deg, #${o.shirt.toString(16).padStart(6, '0')} 55%, #${o.pants.toString(16).padStart(6, '0')} 55%)`;
    if (i === settings.outfit) b.classList.add('on'); sw.appendChild(b);
  });
  seg('outfitSeg', v => settings.outfit = +v);
  seg('genderSeg', v => { settings.gender = v; const n = $('nameIn'); if (n.value === 'Aarav' || n.value === 'Ananya') n.value = v === 'girl' ? 'Ananya' : 'Aarav'; }, settings.gender);
  seg('spawnSeg', v => settings.spawn = v, 'gate'); settings.spawn = 'gate';
  $('nameIn').value = settings.name || (settings.gender === 'girl' ? 'Ananya' : 'Aarav');
  const p = $('play'); p.disabled = false; p.textContent = 'Enter school';
  p.onclick = start;
  $('resume').onclick = () => { setPaused(false); lock(); };
  $('qual').value = settings.quality; $('qual').onchange = e => { settings.quality = e.target.value; save(); applyQuality(); };
  $('sens').value = settings.sens; $('sens').oninput = e => { settings.sens = +e.target.value; player && (player.sens = settings.sens); save(); };
  $('vol').value = settings.vol; $('vol').oninput = e => { settings.vol = +e.target.value; audio.setVolume(settings.vol); save(); };
  $('invY').checked = settings.invY; $('invY').onchange = e => { settings.invY = e.target.checked; player && (player.invY = settings.invY); save(); };
  seg('timeSeg', v => { state.hour = +v; state.bells.clear(); for (const [h] of BELLS) if (h < state.hour) state.bells.add(h); });
  $('noteClose').onclick = () => { ui.closeNote(); lock(); };
}
function seg(id, fn, init) {
  const el = $(id);
  if (init !== undefined) for (const b of el.children) b.classList.toggle('on', b.dataset.v == init);
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    for (const c of el.children) c.classList.remove('on'); b.classList.add('on'); fn(b.dataset.v); audio.click();
  });
}
// school life (timetable, bells, period HUD) only runs on MVN's own site
const mvnSite = placeById('mvn')?.site;
const inMvn = p => !!mvnSite && inPoly(mvnSite, p.x, p.z);

async function start() {
  if (started || starting) return;
  starting = true;
  settings.name = $('nameIn').value.trim() || 'Aarav'; save();
  const o = OUTFITS[settings.outfit] || OUTFITS[0];
  player = new Player(world, scene, camera, { gender: settings.gender, shirt: o.shirt, pants: o.pants, bag: !!o.bag });
  player.sens = settings.sens; player.invY = settings.invY;
  player.onStep = run => audio.step(player.surface, run);
  life = new Life({ world, people, player, ui, audio, state, scene });
  // where to start: a spawn of MVN by default, ?place=<id>[&spawn=<name>] or ?at=x,y,z,yaw for tests
  const home = placeById(Q.get('place')) || placeById('mvn');
  const spawns = home.spawns || {};
  const sp = [...(spawns[Q.get('spawn')] || spawns[settings.spawn] || Object.values(spawns)[0] || [0, 0, 0, 0])];
  if (Q.get('at')) { const a = Q.get('at').split(',').map(Number); sp[0] = a[0]; sp[1] = a[1]; sp[2] = a[2]; sp[3] = a[3] ?? 0; }
  await places.loadNear(sp[0], sp[2]);
  teleport(sp);
  for (const [h] of BELLS) if (h < state.hour) state.bells.add(h);
  $('title').hidden = true; $('hud').hidden = false;
  started = true; audio.start(); audio.setVolume(settings.vol);
  if (touch) {
    touch.attach(player); document.body.classList.add('playing');
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
    setTimeout(() => { $('touchHelp').style.opacity = 0; }, 12000);
  }
  // each place can have its own greeting in place.json ("{name}" is the player's name)
  const hi = (home.greeting || '{name}, welcome to ' + home.name + '.').replace('{name}', settings.name);
  ui.say(null, `${hi} ${touch ? 'Left thumb se chalo, ✋ se baat karo.' : 'WASD se chalo, E se baat karo.'}`, 6);
  lock();
}
// put the player somewhere (spawn, fast travel): stand on whatever floor is there
function teleport([x, y, z, yaw]) {
  player.spawn(x, Math.max(0, world.heightAt(x, z, (y || 0) + 0.7)), z, yaw || 0);
}
async function travelTo(at) {
  await places.loadNear(at[0], at[2]);
  teleport(at);
}
function lock() { if (!Q.has('auto') && !TOUCH) canvas.requestPointerLock?.(); }
function setPaused(p) { paused = p; document.body.classList.toggle('paused', p); if (p) touch?.release(); $('pause').hidden = !p; if (p && life) $('stats').innerHTML = life.statsHTML(); if (p) audio.ctx?.suspend(); else audio.start(); }
document.addEventListener('pointerlockchange', () => {
  if (!started) return;
  if (document.pointerLockElement !== canvas && !ui.noteOpen && !ui.bigOpen) setPaused(true);
});
canvas.addEventListener('click', () => { if (started && !paused) lock(); });
// mouse look: pointer lock, or drag when the pointer is free
let drag = null;
canvas.addEventListener('mousedown', e => { if (TOUCH && e.sourceCapabilities?.firesTouchEvents) return; if (document.pointerLockElement === canvas && e.button === 0 && started && !paused) { life.punch(); return; } drag = { x: e.clientX, y: e.clientY }; });
addEventListener('mouseup', () => drag = null);
addEventListener('mousemove', e => {
  if (!player || paused) return;
  if (document.pointerLockElement === canvas) player.look(e.movementX, e.movementY);
  else if (drag) { player.look(e.clientX - drag.x, e.clientY - drag.y); drag = { x: e.clientX, y: e.clientY }; }
});
addEventListener('wheel', e => { if (player && !player.fp) player.camDist = Math.max(1.6, Math.min(7, player.camDist + Math.sign(e.deltaY) * 0.4)); }, { passive: true });

const KEYMAP = { KeyW: 'w', ArrowUp: 'w', KeyA: 'a', ArrowLeft: 'a', KeyS: 's', ArrowDown: 's', KeyD: 'd', ArrowRight: 'd', ShiftLeft: 'shift', ShiftRight: 'shift', Space: 'space' };
addEventListener('keydown', e => {
  if (!started || e.target.tagName === 'INPUT') return;
  const k = KEYMAP[e.code];
  if (k) { player.keys[k] = true; if (e.code === 'Space') e.preventDefault(); }
  if (e.repeat) return;
  const a = { KeyE: 'use', KeyF: 'punch', KeyR: 'ask', KeyG: 'dance', KeyH: 'wave', KeyT: 'skip', KeyV: 'view', KeyM: 'map' }[e.code];
  if (a) ACT[a]();
  if (e.code === 'KeyP' || (e.code === 'Escape' && !document.pointerLockElement)) ACT.menu();
});
// every action, used by the keyboard and by the touch buttons
const ACT = {
  use() { if (paused) return; if (ui.noteOpen) { ui.closeNote(); lock(); } else interact(); },
  punch() { if (!paused && !ui.noteOpen) life.punch(); },
  ask() { if (!paused && focus?.npc) life.askOut(focus.npc); },
  dance() { if (!paused) life.dance(); },
  wave() { if (!paused) life.wave(); },
  skip() { if (!paused) life.skipToBell(); },
  view() { player.fp = !player.fp; document.body.classList.toggle('fp', player.fp); },
  map() { if (ui.bigOpen) { ui.closeBig(); lock(); } else if (!paused) { ui.openBig(player.pos.x, player.pos.z, player.yaw); touch?.release(); } },
  menu() {
    if (ui.noteOpen) { ui.closeNote(); return; } if (ui.bigOpen) { ui.closeBig(); return; }
    setPaused(!paused); if (!paused) lock();
  },
};
const touch = TOUCH ? new TouchControls(canvas, ACT) : null;
// a phone call or switching apps pauses the game
document.addEventListener('visibilitychange', () => { if (document.hidden && started && !paused) setPaused(true); });
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k && player) player.keys[k] = false; });
addEventListener('blur', () => { if (player) player.keys = {}; });

// ------------------------------------------------------------------ interaction
let focus = null;
function findFocus() {
  const p = player.pos; let best = null, bd = 1e9;
  for (const it of world.itemsNear(p.x, p.z)) {
    if (Math.abs(it.y - (p.y + 1)) > 1.6) continue;
    const d = Math.hypot(it.x - p.x, it.z - p.z);
    if (d < it.r && d < bd) { bd = d; best = { item: it, d }; }
  }
  const n = people.nearest(p.x, p.y, p.z, 2.2);
  if (n) { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < bd) { best = { npc: n, d }; } }
  return best;
}
const LABS = {
  physics: ['You time the pendulum: 20 swings in 28.4 seconds. g comes out to 9.79 m/s². Sir would be proud.', 'Vernier calliper reading: 2.43 cm. Zero error? Bhool gaye, phir se karo.', 'The ray bends through the glass slab. Refraction angle noted in the record file.'],
  chemistry: ['A drop of phenolphthalein and the solution turns pink. Titration endpoint reached!', 'Litmus paper turns red. Acidic hai, beta.', 'The test tube warms up: an exothermic reaction. Lab coat pehna hai na?'],
  biology: ['Onion peel cells under 40x: neat rectangles with dark nuclei.', 'The slide shows stomata on a leaf, like tiny lips.', 'A drop of iodine and the potato slice turns blue-black. Starch present!'],
};
const BOOKS = [
  ['Physics Part I, Class XII', 'Chapter 1: Electric Charges and Fields. "Coulomb\'s law states that the force between two point charges..." Someone has written "BORING" in pencil in the margin.'],
  ['Wings of Fire', 'An autobiography. A bookmark from the school book fair is stuck at page 112.'],
  ['Hindi Vyakaran', 'Sandhi aur samas. The previous reader underlined every example with a red pen.'],
  ['Atlas of India', 'Haryana is on page 22. Faridabad is a dot near Delhi with the Aravallis shaded brown.'],
  ['Mathematics, Class XI', 'Permutations and combinations. A sheet of rough work falls out: 10C3 = 120, circled twice.'],
];
const LAPTOP = ['The class portal is open: "Submit your CS project by Friday." 14 unread notices.', 'Someone left a half-written Python file: print("Hello MVN"). You add a smiley.', 'Typing test: 42 words per minute. Not bad.', 'The browser history is just "how to make paper rocket" and "board exam date sheet".'];

function interact() {
  if (player.sitting) { player.stand(); return; }
  const f = focus; if (!f) return;
  if (f.npc) { const line = people.talk(f.npc, player.pos.x, player.pos.z); ui.say(f.npc.name, life.talked(f.npc) || line); return; }
  const it = f.item;
  switch (it.kind) {
    case 'sit': player.sit(it.seat); ui.say(null, 'Press E or move to stand up.', 2.5); break;
    case 'water': audio.slurp(); ui.say(null, 'Thanda paani. Garmi mein jaan aa gayi.'); break;
    case 'note': ui.note(it.title, it.body); document.exitPointerLock?.(); break;
    case 'locked': ui.say(null, it.msg); break;
    case 'laptop': ui.note('Laptop', pick(LAPTOP)); document.exitPointerLock?.(); break;
    case 'book': { const [t, b] = pick(BOOKS); ui.note(t, b); document.exitPointerLock?.(); break; }
    case 'canteen': {
      const item = pick([['samosa', 15], ['Maggi', 40], ['veg patty', 25], ['cold coffee', 35], ['chole kulche', 50]]);
      if (state.wallet >= item[1]) { state.wallet -= item[1]; ui.say('Canteen bhaiya', `Ye lo ${item[0]}, ₹${item[1]}. Bache ₹${state.wallet}.`); }
      else ui.say('Canteen bhaiya', 'Paise kam hain beta, kal le lena.');
      break;
    }
    case 'chai': if (state.wallet >= 10) { state.wallet -= 10; audio.slurp(); ui.say('Chai wala', `Garam cutting chai, ₹10. Bache ₹${state.wallet}.`); } else ui.say('Chai wala', 'Kal de dena paise, koi baat nahi.'); break;
    case 'piano': audio.piano(); ui.say(null, 'You play a few notes of Raag Bhupali.', 3); break;
    case 'tabla': audio.tabla(); ui.say(null, 'Dha dhin dhin dha...', 3); break;
    case 'talk': ui.say(it.who, pick(it.lines)); break;
    case 'npc': ui.say('Receptionist', pick(LINES.reception)); break;
    case 'lab': ui.say(null, pick(LABS[it.lab] || LABS.physics), 6); break;
    case 'door': it.door.open = !it.door.open; audio.door(); break;
  }
}

// ------------------------------------------------------------------ day cycle
const KEYS = [ // hour, sky top, horizon, sun colour, sun intensity, hemi intensity, night glow, exposure
  [0, 0x050a1a, 0x101830, 0x000000, 0, 0.32, 1, 1.15],
  [5, 0x0a1430, 0x243050, 0x000000, 0, 0.34, 1, 1.15],
  [6, 0x3a5a8c, 0xf0a070, 0xff9050, 0.6, 0.45, 0.6, 1.05],
  [7.5, 0x5a8ccc, 0xf2d0a8, 0xffd8a0, 1.9, 0.85, 0, 1.0],
  [10, 0x4a86d0, 0xcfe0ee, 0xfff4e0, 2.6, 1.0, 0, 1.0],
  [15, 0x4a86d0, 0xd4e2ee, 0xfff0d8, 2.5, 1.0, 0, 1.0],
  [17.3, 0x5a80c0, 0xf0c890, 0xffc080, 1.8, 0.8, 0, 1.0],
  [18.4, 0x3a4a80, 0xf08850, 0xff7040, 0.6, 0.45, 0.5, 1.05],
  [19.3, 0x0e1838, 0x2a3050, 0x000000, 0, 0.34, 1, 1.15],
  [24, 0x050a1a, 0x101830, 0x000000, 0, 0.32, 1, 1.15],
];
const _a = new THREE.Color(), _b = new THREE.Color();
function lerpKey(h) {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
  const A = KEYS[i], B = KEYS[i + 1], k = (h - A[0]) / (B[0] - A[0]);
  const c = j => _a.set(A[j]).lerp(_b.set(B[j]), k).clone();
  const n = j => A[j] + (B[j] - A[j]) * k;
  return { top: c(1), hor: c(2), sunCol: c(3), sunI: n(4), hemiI: n(5), glow: n(6), exp: n(7) };
}
let lastNight = null;
function updateSky(h) {
  const k = lerpKey(h);
  const ang = (h - 6) / 12 * Math.PI;   // 0 at sunrise, PI at sunset
  const dir = new THREE.Vector3(Math.cos(ang) * 0.75, Math.max(0.08, Math.sin(ang)), -0.45 + Math.cos(ang) * 0.2).normalize();
  skyU.top.value.copy(k.top); skyU.hor.value.copy(k.hor); skyU.sunDir.value.copy(dir); skyU.sunCol.value.copy(k.sunCol).multiplyScalar(k.sunI > 0 ? 1 : 0);
  scene.fog.color.copy(k.hor);
  sun.color.copy(k.sunCol); sun.intensity = k.sunI;
  hemi.intensity = k.hemiI; hemi.color.setRGB(0.85, 0.9, 1).lerp(new THREE.Color(0x3a4a80), k.glow * 0.6);
  renderer.toneMappingExposure = k.exp;
  stars.material.opacity = Math.max(0, k.glow - 0.3);
  M.facade.emissiveIntensity = k.glow * 0.9; M.flats.emissiveIntensity = k.glow * 0.9; M.flats2.emissiveIntensity = k.glow * 0.9;
  for (const m of glowMats) m.emissiveIntensity = k.glow * 0.9;
  const night = k.glow > 0.5;
  if (night !== lastNight) { lastNight = night; traffic.setNight(night); M.lampGlow.color.set(night ? 0xfff0c0 : 0xb8b0a0); }
  const p = player ? player.pos : new THREE.Vector3(0, 0, 80);
  sun.position.set(p.x + dir.x * 120, p.y + dir.y * 120, p.z + dir.z * 120); sun.target.position.set(p.x, p.y, p.z);
  // snap the shadow camera to texels to avoid shimmering
  sky.position.copy(camera.position); stars.position.copy(camera.position);
  return k;
}

// ------------------------------------------------------------------ main loop
const clock = new THREE.Clock();
let t = 0, fpsT = 0, frames = 0, lastIndoor = false;
const _m4 = new THREE.Matrix4(), _q4 = new THREE.Quaternion(), _v = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _ax = new THREE.Vector3(0, 1, 0);
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta()); t += dt;
  if (!started) {
    // slow orbit over the gate on the title screen
    const a = t * 0.05; camera.position.set(-30 + Math.sin(a) * 95, 34, Math.cos(a) * 95); camera.lookAt(-25, 6, 5);
    const k = updateSky(state.hour); people?.update(dt, t, { pos: camera.position }); traffic?.update(dt, { pos: new THREE.Vector3(0, 99, 0) });
    animateWorld(dt, k); renderer.render(scene, camera); return;
  }
  if (paused) { renderer.render(scene, camera); return; }
  // time
  state.hour += dt * state.speed;
  if (state.hour >= 24) { state.hour -= 24; state.day++; state.bells.clear(); }
  for (const [h, msg] of BELLS) if (state.hour >= h && !state.bells.has(h)) {
    state.bells.add(h);
    if (state.day % 7 < 6 && state.hour - h < 0.05 && inMvn(player.pos)) { audio.bell(); ui.say('🔔', msg, 5); }
  }
  const schoolOn = state.day % 7 < 6 && state.hour > 7.4 && state.hour < 14.6;
  if (schoolOn !== people.schoolOn) people.setSchoolHours(schoolOn);

  places.update(dt, player.pos);
  player.update(dt, t);
  traffic.pushOut(player.pos);
  const zn = world.zoneAt(player.pos.x, player.pos.y + 0.5, player.pos.z);
  player.surface = surfaceAt(zn, player.pos);
  people.update(dt, t, player);
  life.update(dt, schoolOn && inMvn(player.pos));   // timetable, bunking and the period HUD are MVN's
  traffic.update(dt, player);
  const k = updateSky(state.hour);
  animateWorld(dt, k);

  // HUD
  ui.setPlace(zn); ui.setClock(state.hour, state.day);
  focus = player.sitting ? null : findFocus();
  ui.prompt(player.sitting ? 'Stand up' : focus ? (focus.npc ? `Talk to ${focus.npc.name}` : (typeof focus.item.label === 'function' ? focus.item.label() : focus.item.label)) : null);
  const more = player.sitting ? (life.slot && life.presentIn(life.slot) && life.slot.subject !== 'Recess' ? '<kbd>T</kbd> Skip to the bell' : '') : life.extraFor(focus);
  if (ui.moreHTML !== more) { ui.moreHTML = more; $('promptMore').innerHTML = more; }
  if (touch) {
    const n = focus?.npc, txt = ui.lastPrompt;
    touch.update({ use: txt ? txt.split(' ')[0] : '', ask: n?.first && !n.ko ? (life.date === n ? 'Say bye' : 'Ask out') : '', skip: more.includes('Skip') });
  }
  const dots = [];
  for (const n of people.list) if (n.active && n.always && Math.abs(n.x - player.pos.x) < 120 && Math.abs(n.z - player.pos.z) < 120) dots.push({ x: n.x, z: n.z, c: '#4fc3f7' });
  ui.minimap(player.pos.x, player.pos.z, player.yaw, player.camYaw, dots);
  // a teacher's voice while you sit in a class that is in session
  if (player.sitting) {
    state.sitTalkT -= dt;
    if (state.sitTalkT < 0) { state.sitTalkT = 9 + Math.random() * 6; const r = rooms.find(r => r.inSession && r.desks?.some(d => Math.abs(d.x - player.pos.x) < 0.3 && Math.abs(d.z - player.pos.z) < 0.3)); if (r && schoolOn) ui.say('Teacher', pick(LINES.teaching)); }
  }
  // sound
  const indoor = !!zn?.indoor;
  if (indoor !== lastIndoor) lastIndoor = indoor;
  let crowd = 0;
  if (schoolOn) for (const n of people.list) { if (n.off || !n.active) continue; const d = Math.abs(n.x - player.pos.x) + Math.abs(n.z - player.pos.z) + Math.abs(n.y - player.pos.y) * 3; if (d < 25) crowd += (25 - d) / 25; }
  const nearFan = indoor && schoolOn ? 1 : 0;
  const P = world.pool, wd = P ? Math.hypot(player.pos.x - (P.x0 + P.x1) / 2, player.pos.z - (P.z0 + P.z1) / 2) - 10 : 99;
  audio.update(dt, { z: player.pos.z, indoor, crowd: Math.min(1.5, crowd / 6), fan: nearFan, water: Math.max(0, 1 - wd / 20), night: k.glow > 0.5, roof: player.pos.y > 15 });
  if (player.swimming !== state.wasSwim) { if (player.swimming) audio.splash(true); state.wasSwim = player.swimming; }

  renderer.render(scene, camera);
  frames++; const now = performance.now(); if (now - fpsT > 1000) { window.__fps = frames * 1000 / (now - fpsT); frames = 0; fpsT = now; autoQuality(window.__fps); }
}
// step graphics down once if the laptop struggles during the first seconds of play
let slowSecs = 0, autoDone = Q.has('q');
function autoQuality(fps) {
  if (autoDone || !started || paused) return;
  slowSecs = fps < 28 ? slowSecs + 1 : Math.max(0, slowSecs - 1);
  if (slowSecs >= 4) {
    const next = settings.quality === 'high' ? 'medium' : settings.quality === 'medium' ? 'low' : null;
    slowSecs = 0;
    if (!next) { autoDone = true; return; }
    settings.quality = next; $('qual').value = next; save(); applyQuality();
    ui.say(null, `Graphics set to ${next} so the game runs smoother. Change it in the menu (Esc).`, 5);
    if (next === 'low') autoDone = true;
  }
}
function surfaceAt(zn, p) {
  if (player.swimming) return 'water';
  if (p.y > 0.3) return zn?.name?.includes('Reception') || zn?.name?.includes('Principal') ? 'marble' : 'tile';
  const n = zn?.name || '';
  if (/Football|Cricket|lawn|Avenue|forest|Lawn/.test(n)) return 'grass';
  if (n.includes('Volleyball')) return 'sand';
  return 'tile';
}
function animateWorld(dt, k) {
  // fans spin during school hours
  if (fanMesh) {
    const spin = people?.schoolOn ? 9 : 0;
    world.fans.forEach((f, i) => { f.a += dt * spin; _m4.compose(_v.set(f.x, f.y, f.z), _q4.setFromAxisAngle(_ax, f.a), _one); fanMesh.setMatrixAt(i, _m4); });
    fanMesh.instanceMatrix.needsUpdate = true;
  }
  // reception sliding doors
  const p = player ? player.pos : null;
  if (world.recDoors) {
    const c = world.recDoorAt;
    const near = p && Math.abs(p.x - c.x) < 4 && Math.abs(p.z - c.z) < 4 && p.y < 3;
    world.recOpen = (world.recOpen || 0) + ((near ? 1 : 0) - (world.recOpen || 0)) * Math.min(1, dt * 5);
    for (const d of world.recDoors) d.mesh.position[d.axis || 'x'] = d.base + d.s * world.recOpen * 2.4;
    world.recDoorCol.on = world.recOpen < 0.7;
  }
  for (const d of world.doors) { d.t += ((d.open ? 1 : 0) - d.t) * Math.min(1, dt * 4); d.pivot.rotation.y = (d.base || 0) + d.t * (d.swing ?? Math.PI * 0.5); d.col.on = d.t < 0.5; }
  // flag, fountain, pool water
  if (world.flag) world.flag.children.forEach((m, i) => { if (m.geometry.type !== 'PlaneGeometry') return; const pos = m.geometry.attributes.position; for (let j = 0; j < pos.count; j++) { const x = pos.getX(j) + 1.2; pos.setZ(j, Math.sin(x * 2.2 - t * 5) * 0.12 * (x / 2.4)); } pos.needsUpdate = true; });
  updateTrees(world, p || camera.position); world.cullFar(p || camera.position); backdrop.update(p || camera.position);
  if (M.water.map) { M.water.map.offset.x = t * 0.02; M.water.map.offset.y = Math.sin(t * 0.3) * 0.05; }
  // point-light pool: nearest ceiling lights (and street lamps at night)
  if (p) {
    const cands = [];
    for (const l of world.lights) { const d = Math.abs(l.x - p.x) + Math.abs(l.z - p.z) + Math.abs(l.y - p.y - 2) * 2.5; if (d < 40) cands.push([d, l, 0]); }
    if (k.glow > 0.4) for (const l of world.lamps) { const d = Math.abs(l.x - p.x) + Math.abs(l.z - p.z); if (d < 60) cands.push([d, l, 1]); }
    cands.sort((a, b) => a[0] - b[0]);
    plights.forEach((pl, i) => {
      const c = cands[i];
      if (!c) { pl.intensity = 0; return; }
      const [, l, lamp] = c;
      pl.position.set(l.x, lamp ? 6.5 : l.y - 0.7, l.z);
      pl.color.set(lamp ? 0xffc870 : 0xfff6e8); pl.distance = lamp ? 18 : 10;
      pl.intensity = lamp ? 70 * k.glow : (people.schoolOn || k.glow > 0.4 ? 4 : 2);
    });
  }
}

boot().catch(e => { console.error(e); $('loadStep').textContent = 'Something broke: ' + e.message; });
window.game = { rooms, PLACES, travelTo, get places() { return places; }, get backdrop() { return backdrop; }, get world() { return world; }, get player() { return player; }, get people() { return people; }, get life() { return life; }, state, scene, camera, renderer, start };
