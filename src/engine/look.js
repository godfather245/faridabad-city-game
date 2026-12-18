// Procedural textures and the shared material library.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 1337;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const rr = (a, b) => a + rnd() * (b - a);
export const pick = a => a[Math.floor(rnd() * a.length)];

let maxAniso = 4;
export function setAniso(n) { maxAniso = n; }

function tex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}
function speckle(g, w, h, n, cols, s0 = 1, s1 = 3, a = 0.25) {
  g.globalAlpha = a;
  for (let i = 0; i < n; i++) { g.fillStyle = pick(cols); const s = rr(s0, s1); g.fillRect(rnd() * w, rnd() * h, s, s); }
  g.globalAlpha = 1;
}

export const T = {};
export function buildTextures() {
  T.plaster = tex(256, 256, (g, w, h) => { g.fillStyle = '#efe3d0'; g.fillRect(0, 0, w, h); speckle(g, w, h, 2500, ['#e2d3bd', '#f7efe2', '#d9c8b0'], 1, 3, .35); });
  T.stone = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#5b554d'; g.fillRect(0, 0, w, h);
    const cols = ['#8d8679', '#9c9483', '#77716a', '#a8a08f', '#6e675d', '#8a7f6c', '#7d7a72'];
    let y = 0;
    while (y < h) {
      const rh = rr(26, 60); let x = -rr(0, 40);
      while (x < w) { const rw = rr(40, 120); g.fillStyle = pick(cols); g.fillRect(x + 3, y + 3, rw - 6, rh - 6); x += rw; }
      y += rh;
    }
    speckle(g, w, h, 5000, ['#4c463f', '#b5ad9b', '#6a645b'], 1, 3, .35);
  });
  T.tile = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#6f877c'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 4000, ['#5f766b', '#84998f', '#7a8f84', '#4f6359'], 1, 4, .4);
    g.strokeStyle = 'rgba(30,40,35,.35)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  });
  T.marble = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#f1ece4'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(160,150,140,.35)';
    for (let i = 0; i < 14; i++) { g.lineWidth = rr(.5, 2); g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += rr(-60, 60); y += rr(-60, 60); g.lineTo(x, y); } g.stroke(); }
    g.strokeStyle = 'rgba(120,110,100,.3)'; g.lineWidth = 2;
    for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * w / 2, 0); g.lineTo(i * w / 2, h); g.moveTo(0, i * h / 2); g.lineTo(w, i * h / 2); g.stroke(); }
  });
  T.grass = tex(256, 256, (g, w, h) => { g.fillStyle = '#5f8f3e'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, ['#4f7f33', '#6fa04a', '#7aa852', '#47722c', '#86ad5a'], 1, 3, .55); });
  T.field = tex(256, 256, (g, w, h) => { g.fillStyle = '#9d9a5a'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, ['#7e8a44', '#b0a669', '#8f9850', '#c1b27a', '#6f7d3c'], 1, 4, .55); });
  T.concrete = tex(256, 256, (g, w, h) => { g.fillStyle = '#a3a199'; g.fillRect(0, 0, w, h); speckle(g, w, h, 6000, ['#8d8b84', '#b6b4ac', '#97958d'], 1, 3, .5); });
  T.asphalt = tex(256, 256, (g, w, h) => { g.fillStyle = '#4a4b4f'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, ['#3b3c40', '#5c5d61', '#55565a', '#2f3033'], 1, 3, .55); });
  T.dirt = tex(256, 256, (g, w, h) => { g.fillStyle = '#b39e7c'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, ['#9e8a69', '#c4b08e', '#8d7a5c', '#a7a06d'], 1, 4, .5); });
  T.sand = tex(256, 256, (g, w, h) => { g.fillStyle = '#d9c49a'; g.fillRect(0, 0, w, h); speckle(g, w, h, 8000, ['#c9b388', '#e6d4ad', '#bfa77b'], 1, 2, .55); });
  T.pavers = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#8e7f74'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = pick(['#b7a597', '#a99486', '#c2b2a4', '#9d8a7c']); g.fillRect(x * 32 + (y % 2) * 16 + 2, y * 32 + 2, 28, 28); }
  });
  T.court = tex(128, 128, (g, w, h) => { g.fillStyle = '#2f6a4c'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1500, ['#2a6145', '#367553'], 1, 2, .5); });
  T.lattice = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#f4f0ec'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c98a95';
    const s = w / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const cx = i * s + s / 2, cy = j * s + s / 2;
      g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8, r = s * .36; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.closePath(); g.fill();
    }
    g.fillStyle = '#f4f0ec';
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.save(); g.translate(i * s + s / 2, j * s + s / 2); g.rotate(Math.PI / 4); g.fillRect(-s * .08, -s * .08, s * .16, s * .16); g.restore(); }
    g.strokeStyle = '#e9e4df'; g.lineWidth = 10; g.strokeRect(0, 0, w, h);
  });
  T.facade = tex(512, 512, (g, w, h) => facadeDraw(g, w, h, false));
  T.facadeGlow = tex(512, 512, (g, w, h) => facadeDraw(g, w, h, true));
  T.flats = tex(256, 512, (g, w, h) => flatsDraw(g, w, h, false, 0));
  T.flatsGlow = tex(256, 512, (g, w, h) => flatsDraw(g, w, h, true, 0));
  T.flats2 = tex(256, 512, (g, w, h) => flatsDraw(g, w, h, false, 1));
  T.flats2Glow = tex(256, 512, (g, w, h) => flatsDraw(g, w, h, true, 1));
  T.wood = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#7a4a2b'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(40,20,10,.25)';
    for (let i = 0; i < 40; i++) { g.lineWidth = rr(1, 3); g.beginPath(); const y = rnd() * h; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + rr(-8, 8), w * .6, y + rr(-8, 8), w, y + rr(-6, 6)); g.stroke(); }
  });
  T.books = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#5a3c26'; g.fillRect(0, 0, w, h);
    for (let row = 0; row < 4; row++) {
      let x = 4; const y0 = row * 64 + 6;
      while (x < w - 6) { const bw = rr(6, 14), bh = rr(40, 54); g.fillStyle = pick(['#a33', '#2b5ea8', '#2d7d46', '#d8a520', '#6b3a8f', '#e1e1d8', '#1d1d1d', '#c95f2a', '#2a8c8c']); g.fillRect(x, y0 + 54 - bh, bw - 1, bh); x += bw; }
      g.fillStyle = '#3e2818'; g.fillRect(0, row * 64 + 60, w, 6);
    }
  });
  T.notice = tex(512, 256, (g, w, h) => {
    g.fillStyle = '#b98b5e'; g.fillRect(0, 0, w, h); speckle(g, w, h, 3000, ['#a37750', '#cda07a'], 1, 3, .5);
    g.strokeStyle = '#6b4526'; g.lineWidth = 14; g.strokeRect(0, 0, w, h);
    const papers = ['#fff8c4', '#ffd1dc', '#c8f0ff', '#d4ffd0', '#ffffff', '#ffe0b3'];
    for (let i = 0; i < 9; i++) {
      const x = rr(20, w - 140), y = rr(20, h - 110), pw = rr(70, 120), ph = rr(60, 90);
      g.save(); g.translate(x, y); g.rotate(rr(-.08, .08)); g.fillStyle = pick(papers); g.fillRect(0, 0, pw, ph);
      g.fillStyle = 'rgba(40,40,60,.55)'; for (let l = 0; l < 6; l++) g.fillRect(8, 12 + l * 11, rr(30, pw - 16), 3);
      g.fillStyle = '#d33'; g.beginPath(); g.arc(pw / 2, 4, 4, 0, 7); g.fill(); g.restore();
    }
  });
  T.whiteboard = tex(512, 256, (g, w, h) => {
    g.fillStyle = '#f7f8f8'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#9aa1a6'; g.lineWidth = 12; g.strokeRect(0, 0, w, h);
    g.strokeStyle = 'rgba(30,60,140,.8)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(140, 60); g.lineTo(140, 200); g.moveTo(80, 130); g.lineTo(220, 130); g.moveTo(140, 130); g.lineTo(210, 80); g.moveTo(140, 130); g.lineTo(200, 170); g.stroke();
    g.font = '22px serif'; g.fillStyle = 'rgba(30,60,140,.85)';
    g.fillText('F = ma', 300, 70); g.fillText('v² = u² + 2as', 300, 110); g.fillText('s = ut + ½at²', 300, 150); g.fillText('HW: Ex 5.2', 300, 200);
  });
  T.water = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#3fb7c9'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
    for (let i = 0; i < 40; i++) { g.beginPath(); const x = rnd() * w, y = rnd() * h; g.ellipse(x, y, rr(10, 30), rr(4, 10), rnd() * 3, 0, 6.3); g.stroke(); }
  });
  T.mats = tex(256, 256, (g, w, h) => { const c = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#ec407a']; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = c[(x + y * 2) % 5]; g.fillRect(x * 64, y * 64, 64, 64); } g.strokeStyle = 'rgba(0,0,0,.15)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } });
  T.shutter = tex(128, 128, (g, w, h) => { for (let y = 0; y < h; y += 8) { g.fillStyle = y % 16 ? '#8f969b' : '#a8afb4'; g.fillRect(0, y, w, 8); } });
  T.kerb = tex(128, 32, (g, w, h) => { for (let x = 0; x < w; x += 32) { g.fillStyle = (x / 32) % 2 ? '#f2f2f2' : '#1c1c1c'; g.fillRect(x, 0, 32, h); } });
  T.scrub = tex(256, 256, (g, w, h) => { g.fillStyle = '#9a8f62'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, ['#8a8352', '#a89a6c', '#7d7a48', '#b3a37a', '#6f7340', '#c0ad84'], 1, 5, .55); });
  T.hill = tex(256, 256, (g, w, h) => { g.fillStyle = '#7d7a4c'; g.fillRect(0, 0, w, h); speckle(g, w, h, 8000, ['#5f6b38', '#8e8455', '#6c7440', '#9a8d62', '#4f5c30'], 2, 6, .6); });
  T.solar = tex(128, 128, (g, w, h) => { g.fillStyle = '#1b2a4a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#9fb0c8'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); } });
  T.house = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#e8e0d2'; g.fillRect(0, 0, w, h); speckle(g, w, h, 2000, ['#d8cfbf', '#f2ebdf'], 1, 3, .4);
    g.fillStyle = '#2d3a44'; g.fillRect(60, 70, 60, 70); g.fillRect(150, 70, 60, 70);
    g.fillStyle = '#c9c2b6'; g.fillRect(52, 140, 76, 8); g.fillRect(142, 140, 76, 8);
    g.strokeStyle = '#555'; g.lineWidth = 3; for (let x = 64; x < 120; x += 10) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x, 140); g.stroke(); }
    for (let x = 154; x < 210; x += 10) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x, 140); g.stroke(); }
  });
}

function facadeDraw(g, w, h, glow) {
  // one bay = 4.8 m x 4 m: cream wall, a glazed window with white frame and brown sill
  g.fillStyle = glow ? '#000' : '#eee0cc'; g.fillRect(0, 0, w, h);
  if (!glow) speckle(g, w, h, 2000, ['#e0d1bb', '#f6ecdd'], 1, 3, .35);
  const x0 = w * .2, x1 = w * .8, y0 = h * .25, y1 = h * .72;
  if (glow) { if (rnd() < 2) { g.fillStyle = '#ffe2a8'; g.fillRect(x0 + 6, y0 + 6, x1 - x0 - 12, y1 - y0 - 12); } return; }
  g.fillStyle = '#ffffff'; g.fillRect(x0 - 8, y0 - 8, x1 - x0 + 16, y1 - y0 + 16);
  g.fillStyle = '#3b4b58'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.fillStyle = 'rgba(160,200,230,.35)'; g.fillRect(x0, y0, (x1 - x0) * .45, y1 - y0);
  g.fillStyle = '#ffffff'; g.fillRect((x0 + x1) / 2 - 4, y0, 8, y1 - y0); g.fillRect(x0, (y0 + y1) / 2 - 3, x1 - x0, 6);
  g.fillStyle = '#8c6d55'; g.fillRect(x0 - 14, y1 + 8, x1 - x0 + 28, 14);
  g.fillStyle = '#8c6d55'; g.fillRect(0, h - 18, w, 18);
}
function flatsDraw(g, w, h, glow, style) {
  // apartment tower: 2 bays wide x 2 floors tall per tile (6 m x 6 m)
  const base = style ? '#d9c7b0' : '#e7e1d6', acc = style ? '#a0522d' : '#6d8fa6';
  g.fillStyle = glow ? '#000' : base; g.fillRect(0, 0, w, h);
  for (let f = 0; f < 2; f++) for (let b = 0; b < 2; b++) {
    const x = b * w / 2, y = f * h / 2, bw = w / 2, bh = h / 2;
    if (glow) { if (rnd() < .45) { g.fillStyle = pick(['#ffd98a', '#fff0c4', '#ffe7b0', '#cfe6ff']); g.fillRect(x + bw * .15, y + bh * .2, bw * .7, bh * .45); } continue; }
    g.fillStyle = '#34414c'; g.fillRect(x + bw * .15, y + bh * .2, bw * .7, bh * .45);
    g.fillStyle = 'rgba(180,210,235,.3)'; g.fillRect(x + bw * .15, y + bh * .2, bw * .3, bh * .45);
    g.fillStyle = acc; g.fillRect(x + bw * .08, y + bh * .66, bw * .84, bh * .1);
    g.fillStyle = '#ffffff'; g.fillRect(x + bw * .08, y + bh * .76, bw * .84, bh * .14);
    g.fillStyle = '#bbb'; for (let k = 0; k < 7; k++) g.fillRect(x + bw * (.12 + k * .12), y + bh * .76, 3, bh * .14);
  }
}

// ---------- materials ----------
export const M = {};
const lam = (o, tile) => { const m = new THREE.MeshLambertMaterial(o); if (tile) m.userData.tile = tile; return m; };
export function buildMaterials() {
  M.plaster = lam({ color: 0xffffff, map: T.plaster }, [3, 3]);
  M.plasterIn = lam({ color: 0xfaf1e6, map: T.plaster }, [3, 3]);
  M.pinkDado = lam({ color: 0xd96f7e }); M.pinkDado.userData.cast = false;
  M.taupe = lam({ color: 0x8d6e57 });
  M.brownBand = lam({ color: 0x7b5a45 });
  M.white = lam({ color: 0xf4f2ee });
  M.offwhite = lam({ color: 0xe9e4dc });
  M.stone = lam({ color: 0xffffff, map: T.stone }, [4, 4]);
  M.tile = lam({ color: 0xffffff, map: T.tile }, [1.2, 1.2]); M.tile.userData.cast = false;
  M.marble = lam({ color: 0xffffff, map: T.marble }, [2.4, 2.4]); M.marble.userData.cast = false;
  M.ceiling = lam({ color: 0xf6f3ee }); M.ceiling.userData.cast = true;
  M.slab = lam({ color: 0xd9d2c6 });
  M.grass = lam({ color: 0xffffff, map: T.grass }, [4, 4]); M.grass.userData.cast = false;
  M.field = lam({ color: 0xffffff, map: T.field }, [6, 6]); M.field.userData.cast = false;
  M.concrete = lam({ color: 0xffffff, map: T.concrete }, [3, 3]);
  M.asphalt = lam({ color: 0xffffff, map: T.asphalt }, [5, 5]); M.asphalt.userData.cast = false;
  M.dirt = lam({ color: 0xffffff, map: T.dirt }, [6, 6]); M.dirt.userData.cast = false;
  M.sand = lam({ color: 0xffffff, map: T.sand }, [3, 3]); M.sand.userData.cast = false;
  M.pavers = lam({ color: 0xffffff, map: T.pavers }, [2.4, 2.4]); M.pavers.userData.cast = false;
  M.court = lam({ color: 0xffffff, map: T.court }, [2, 2]); M.court.userData.cast = false;
  M.lattice = lam({ color: 0xffffff, map: T.lattice }, [1.2, 1.1]);
  M.facade = lam({ color: 0xffffff, map: T.facade, emissive: 0xffffff, emissiveMap: T.facadeGlow, emissiveIntensity: 0 }, [4.8, 4]);
  M.flats = lam({ color: 0xffffff, map: T.flats, emissive: 0xffffff, emissiveMap: T.flatsGlow, emissiveIntensity: 0 }, [6, 6]);
  M.flats2 = lam({ color: 0xffffff, map: T.flats2, emissive: 0xffffff, emissiveMap: T.flats2Glow, emissiveIntensity: 0 }, [6, 6]);
  M.house = lam({ color: 0xffffff, map: T.house }, [5, 3.4]);
  M.glass = new THREE.MeshPhongMaterial({ color: 0x9cc7e0, transparent: true, opacity: .32, shininess: 90, specular: 0x666666, depthWrite: false, side: THREE.DoubleSide });
  M.glass.userData.cast = false;
  M.frame = lam({ color: 0x5a4636 });
  M.metal = lam({ color: 0x8b9095 });
  M.darkMetal = lam({ color: 0x3b3f44 });
  M.black = lam({ color: 0x1d1f22 });
  M.granite = new THREE.MeshPhongMaterial({ color: 0x1f2124, shininess: 80, specular: 0x444444 });
  M.wood = lam({ color: 0xffffff, map: T.wood }, [1.5, 1.5]);
  M.woodDark = lam({ color: 0x5b3a26 });
  M.deskPink = lam({ color: 0xe0848c });
  M.teacherRed = lam({ color: 0xd24f5e });
  M.whiteboard = lam({ color: 0xffffff, map: T.whiteboard }); M.whiteboard.userData.tile = null;
  M.greenScreen = lam({ color: 0x1d3b2a, emissive: 0x3fbf4f, emissiveIntensity: .55 });
  M.notice = lam({ color: 0xffffff, map: T.notice });
  M.books = lam({ color: 0xffffff, map: T.books }, [1.2, 1.2]);
  M.tube = new THREE.MeshBasicMaterial({ color: 0xfdfcf4 }); M.tube.userData.cast = false;
  M.lampGlow = new THREE.MeshBasicMaterial({ color: 0xffe2a0 }); M.lampGlow.userData.cast = false;
  M.lampGlow.userData.unique = true;   // its colour changes at night: never merged with look-alikes
  M.water = new THREE.MeshPhongMaterial({ color: 0xffffff, map: T.water, transparent: true, opacity: .82, shininess: 120, specular: 0xffffff });
  M.water.userData.tile = [4, 4]; M.water.userData.cast = false;
  M.poolTile = lam({ color: 0x7fd3e0 });
  M.mats = lam({ color: 0xffffff, map: T.mats }, [2.4, 2.4]); M.mats.userData.cast = false;
  M.shutter = lam({ color: 0xffffff, map: T.shutter }, [2, 2]);
  M.kerb = lam({ color: 0xffffff, map: T.kerb }, [2, 0.5]);
  M.scrub = lam({ color: 0xffffff, map: T.scrub }, [8, 8]); M.scrub.userData.cast = false;
  M.hill = lam({ color: 0xffffff, map: T.hill }, [30, 30]);
  M.solar = lam({ color: 0xffffff, map: T.solar }, [1.6, 1]);
  M.tank = lam({ color: 0x23272b });
  M.leaf = lam({ color: 0x3f7a35 });
  M.leaf2 = lam({ color: 0x55913f });
  M.palm = lam({ color: 0x4f8a3a, side: THREE.DoubleSide });
  M.trunk = lam({ color: 0x7a6650 });
  M.palmTrunk = lam({ color: 0x9a8a72 });
  M.hedge = lam({ color: 0x3e7430 });
  M.flowerR = lam({ color: 0xd8344b }); M.flowerY = lam({ color: 0xf2b322 }); M.flowerP = lam({ color: 0xc74b9b });
  M.redPaint = lam({ color: 0xa8505a }); M.greenPaint = lam({ color: 0x4f7f63 });
  M.yellow = lam({ color: 0xf2b705 }); M.red = lam({ color: 0xc62828 }); M.blue = lam({ color: 0x1e5aa8 }); M.green = lam({ color: 0x2e7d32 });
  M.orange = lam({ color: 0xe8772e }); M.saffron = lam({ color: 0xff9933 }); M.navy = lam({ color: 0x000080 });
  M.sofa = lam({ color: 0x6b2d35 }); M.leather = lam({ color: 0x2b1d18 });
  M.cushion = lam({ color: 0x334a7a });
  M.steel = new THREE.MeshPhongMaterial({ color: 0xc9ced3, shininess: 60, specular: 0x888888 });
  M.screen = new THREE.MeshBasicMaterial({ color: 0x5b8fd6 }); M.screen.userData.cast = false;
  M.screenOff = lam({ color: 0x15181c });
  M.chandelier = new THREE.MeshBasicMaterial({ color: 0xfff3c9 }); M.chandelier.userData.cast = false;
  M.gold = new THREE.MeshPhongMaterial({ color: 0xd4a73a, shininess: 80, specular: 0x886622 });
  M.bedsheet = lam({ color: 0xf2f6f8 });
  M.rubber = lam({ color: 0x222222 });
  M.line = lam({ color: 0xf5f5f5 }); M.line.userData.cast = false;
  M.lineY = lam({ color: 0xf2c94c }); M.lineY.userData.cast = false;
  M.pitch = lam({ color: 0xb99a6b }); M.pitch.userData.cast = false;
  M.tarp = lam({ color: 0x2f5aa8 });
  for (const k in M) M[k].userData.cast = M[k].userData.cast ?? true;
}

// text drawn on a plane, for signs and labels
const fontStack = '"Poppins","Noto Sans Devanagari",system-ui,sans-serif';
export function sign(text, { w = 2, h = 0.5, bg = '#7a1f2b', fg = '#ffffff', weight = 700, sub = null, border = null, pad = 0.1, transparent = false, align = 'center' } = {}) {
  const ppm = 256, cw = Math.max(64, Math.round(w * ppm)), ch = Math.max(32, Math.round(h * ppm));
  const c = document.createElement('canvas'); c.width = Math.min(cw, 2048); c.height = Math.min(ch, 1024);
  const g = c.getContext('2d');
  if (!transparent) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
  if (border) { g.strokeStyle = border; g.lineWidth = c.height * .06; g.strokeRect(0, 0, c.width, c.height); }
  g.fillStyle = fg; g.textBaseline = 'middle'; g.textAlign = align;
  const lines = sub ? [text, sub] : [text];
  let size = c.height * (sub ? .42 : .62);
  g.font = `${weight} ${size}px ${fontStack}`;
  while (g.measureText(text).width > c.width * (1 - pad * 2) && size > 8) { size *= .92; g.font = `${weight} ${size}px ${fontStack}`; }
  const x = align === 'center' ? c.width / 2 : c.width * pad;
  if (sub) {
    g.fillText(text, x, c.height * .36);
    let s2 = c.height * .26; g.font = `500 ${s2}px ${fontStack}`;
    while (g.measureText(sub).width > c.width * (1 - pad * 2) && s2 > 8) { s2 *= .92; g.font = `500 ${s2}px ${fontStack}`; }
    g.fillText(sub, x, c.height * .74);
  } else g.fillText(text, x, c.height * .53);
  // every sign is drawn into a shared atlas page, so signs share a few materials and mergeSigns() can
  // turn hundreds of them into a handful of draw calls
  const slot = atlasSlot(c.width, c.height, transparent);
  slot.page.ctx.drawImage(c, slot.x, slot.y); slot.page.tex.needsUpdate = true;
  const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (slot.x + uv.getX(i) * c.width) / ATLAS, 1 - (slot.y + (1 - uv.getY(i)) * c.height) / ATLAS);
  const mesh = new THREE.Mesh(geo, slot.page.mat);
  mesh.userData.sign = true;
  return mesh;
}

const ATLAS = 2048, GAP = 8, pages = [];
function atlasSlot(cw, ch, transparent) {
  for (const pg of pages) {
    if (pg.transparent !== transparent) continue;
    if (pg.x + cw + GAP > ATLAS) { pg.y += pg.rowH + GAP; pg.x = 0; pg.rowH = 0; }      // next shelf
    if (pg.y + ch + GAP > ATLAS) continue;
    const slot = { page: pg, x: pg.x, y: pg.y }; pg.x += cw + GAP; pg.rowH = Math.max(pg.rowH, ch); return slot;
  }
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = ATLAS;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = maxAniso;
  const pg = { transparent, canvas, ctx: canvas.getContext('2d'), tex, mat: new THREE.MeshBasicMaterial({ map: tex, transparent, toneMapped: false }), x: 0, y: 0, rowH: 0 };
  pages.push(pg); return atlasSlot(cw, ch, transparent);
}

// Merge the signs that are direct children of each root (the scene or a place group) into one mesh per
// atlas page and 64 m cell. Signs inside moving groups (a bus, a stall) are left alone.
const msig = m => m.map ? m.uuid : [m.type, m.color && m.color.getHex(), m.shininess, m.opacity, m.transparent, m.side].join('|');
export function mergeSigns(...roots) {
  for (const root of roots) {
    if (!root) continue;
    const list = root.children.filter(o => o.isMesh && (o.userData.sign || o.userData.merge) && o.geometry.index), cells = new Map();
    for (const o of list) {
      o.updateWorldMatrix(true, false);
      const e = o.matrixWorld.elements, k = msig(o.material) + ':' + Math.floor(e[12] / 64) + ',' + Math.floor(e[14] / 64);
      let b = cells.get(k); if (!b) cells.set(k, b = { mat: o.material, geos: [] });
      const g = o.geometry.clone(); for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') g.deleteAttribute(n);
      b.geos.push(g.applyMatrix4(o.matrixWorld));
      root.remove(o); o.geometry.dispose();
    }
    for (const b of cells.values()) {
      const g = mergeGeometries(b.geos); b.geos.forEach(x => x.dispose()); if (!g) continue; g.computeBoundingSphere();
      const m = new THREE.Mesh(g, b.mat); m.matrixAutoUpdate = false; root.add(m);
    }
  }
}
