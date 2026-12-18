// HUD: place name, clock, interaction prompt, subtitles, minimap, big map and notes.
const $ = id => document.getElementById(id);
const COLORS = {
  forest: '#7d8a52', field: '#7fa858', grass: '#8bb56a', park: '#c9c1a8', colony: '#d8cfbf', soc: '#d6d0c4', road: '#585b60', water: '#4fb3d9',
  court: '#c97a63', court2: '#b5584a', bld: '#e8a8a8', bld2: '#d8c6b8', shop: '#e0b070',
};
const ORDER = ['forest', 'field', 'grass', 'park', 'colony', 'soc', 'road', 'water', 'bld2', 'bld', 'court', 'court2', 'shop'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export class UI {
  constructor(world, places = []) {
    this.w = world; this.places = places;
    this.subs = $('subs'); this.mini = $('minimap'); this.mctx = this.mini.getContext('2d');
    this.lastPlace = ''; this.lastPrompt = null; this.subQ = [];
    this.S = 3;            // map pixels per metre
    this.TILE = 256;       // metres per map tile; tiles are drawn on demand from every place's shapes
    this.tiles = new Map();
  }
  // a place loaded or unloaded: redraw map tiles
  invalidate() { this.tiles.clear(); }
  bb(s) {
    if (s._bb) return s._bb;
    const pts = s.pts || s.line;
    if (!pts) return (s._bb = [s.x0, s.z0, s.x1, s.z1]);
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const [x, z] of pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    const pad = (s.wd || 0) / 2;
    return (s._bb = [x0 - pad, z0 - pad, x1 + pad, z1 + pad]);
  }
  tile(i, j) {
    const key = i + ',' + j; let c = this.tiles.get(key);
    if (c) return c;
    const T = this.TILE, S = this.S, x0 = i * T, z0 = j * T, x1 = x0 + T, z1 = z0 + T;
    c = document.createElement('canvas'); c.width = c.height = T * S;
    const g = c.getContext('2d');
    g.fillStyle = '#a9a57c'; g.fillRect(0, 0, c.width, c.height);
    const X = x => (x - x0) * S, Z = z => (z - z0) * S;
    const hit = b => b[2] > x0 && b[0] < x1 && b[3] > z0 && b[1] < z1;
    // places that are not loaded right now: their outline and name, so the whole city shows
    for (const m of this.places) {
      if (!m.site || this.w.loaded.has(m.id)) continue;
      g.fillStyle = COLORS.colony; g.strokeStyle = 'rgba(60,30,30,.5)'; g.lineWidth = 2;
      g.beginPath(); m.site.forEach(([x, z], k) => k ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.closePath(); g.fill(); g.stroke();
    }
    const shapes = this.w.map.filter(s => hit(this.bb(s))).sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k));
    for (const s of shapes) {
      g.fillStyle = g.strokeStyle = COLORS[s.k] || '#cccccc';
      if (s.line) { g.lineWidth = s.wd * S; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); s.line.forEach(([x, z], k) => k ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke(); continue; }
      if (s.pts) { g.beginPath(); s.pts.forEach(([x, z], k) => k ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.closePath(); g.fill(); g.strokeStyle = 'rgba(60,30,30,.45)'; g.lineWidth = 1; g.stroke(); continue; }
      g.fillRect(X(s.x0), Z(s.z0), (s.x1 - s.x0) * S, (s.z1 - s.z0) * S);
      if (s.k === 'bld' || s.k === 'bld2' || s.k === 'shop') { g.strokeStyle = 'rgba(60,30,30,.5)'; g.lineWidth = 1; g.strokeRect(X(s.x0), Z(s.z0), (s.x1 - s.x0) * S, (s.z1 - s.z0) * S); }
    }
    // labels (drawn in every tile they reach, so they continue across tile edges)
    g.font = '600 22px Poppins, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(30,20,20,.85)';
    for (const [t, x, z] of this.w.mapLabels || []) if (x > x0 - 90 && x < x1 + 90 && z > z0 - 20 && z < z1 + 20) g.fillText(t, X(x), Z(z));
    for (const m of this.places) if (m.site && !this.w.loaded.has(m.id) && m.bounds) {
      const cx = (m.bounds[0] + m.bounds[2]) / 2, cz = (m.bounds[1] + m.bounds[3]) / 2;
      if (cx > x0 - 120 && cx < x1 + 120 && cz > z0 - 20 && cz < z1 + 20) g.fillText(m.name, X(cx), Z(cz));
    }
    if (this.tiles.size > 48) this.tiles.delete(this.tiles.keys().next().value);
    this.tiles.set(key, c);
    return c;
  }
  // draw the map around (cx, cz), r metres each way, into a context already set up so 1 m = S px with (cx, cz) at the origin
  drawTiles(g, cx, cz, r) {
    const T = this.TILE, S = this.S;
    for (let i = Math.floor((cx - r) / T); i <= Math.floor((cx + r) / T); i++)
      for (let j = Math.floor((cz - r) / T); j <= Math.floor((cz + r) / T); j++)
        g.drawImage(this.tile(i, j), (i * T - cx) * S, (j * T - cz) * S);
  }
  setPlace(z, sub) {
    const name = z ? z.name : 'Faridabad', s = z ? z.sub : 'Sector 88';
    const key = name + '|' + s;
    if (key === this.lastPlace) return; this.lastPlace = key;
    $('placeName').textContent = name; $('placeSub').textContent = s || '';
    const el = $('place'); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  }
  setClock(h, day) {
    const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60);
    const ap = hh >= 12 ? 'PM' : 'AM', h12 = ((hh + 11) % 12) + 1;
    const txt = `${h12}:${String(mm).padStart(2, '0')} ${ap}`;
    if (txt !== this.lastClock) { $('clockTime').textContent = txt; this.lastClock = txt; }
    const d = DAYS[day % DAYS.length]; if (d !== this.lastDay) { $('clockDay').textContent = d; this.lastDay = d; }
  }
  prompt(text) {
    if (text === this.lastPrompt) return; this.lastPrompt = text;
    $('prompt').hidden = !text; if (text) $('promptText').textContent = text;
  }
  say(who, text, dur = 4.5) {
    const el = document.createElement('div'); el.className = 'line';
    if (who) { const b = document.createElement('b'); b.textContent = who + ': '; el.appendChild(b); }
    el.appendChild(document.createTextNode(text));
    this.subs.appendChild(el);
    while (this.subs.children.length > 3) this.subs.firstChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, dur * 1000);
  }
  note(title, body) {
    $('noteTitle').textContent = title; $('noteBody').textContent = body; $('note').hidden = false;
  }
  closeNote() { $('note').hidden = true; }
  get noteOpen() { return !$('note').hidden; }
  minimap(px, pz, yaw, camYaw, dots) {
    const g = this.mctx, W = this.mini.width, H = this.mini.height, S = this.S, zoom = 0.55;
    g.save(); g.clearRect(0, 0, W, H);
    g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 2, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#b9b08f'; g.fillRect(0, 0, W, H);
    g.translate(W / 2, H / 2); g.rotate(camYaw); g.scale(zoom, zoom);
    this.drawTiles(g, px, pz, W / 2 / zoom / S * 1.45);
    for (const d of dots) { g.fillStyle = d.c; g.fillRect((d.x - px) * S - 3, (d.z - pz) * S - 3, 6, 6); }
    g.restore();
    // player arrow (points where the player faces, relative to camera)
    g.save(); g.translate(W / 2, H / 2); g.rotate(camYaw - yaw + Math.PI);
    g.fillStyle = '#ffb347'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.5); g.lineTo(-6.5, 7); g.closePath(); g.fill(); g.stroke();
    g.restore();
    // north marker
    g.save(); g.translate(W / 2, H / 2); g.rotate(camYaw); g.fillStyle = '#fff'; g.font = '700 13px Poppins'; g.textAlign = 'center'; g.fillText('N', 0, -H / 2 + 16); g.restore();
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 3; g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 2, 0, Math.PI * 2); g.stroke();
  }
  openBig(px, pz, yaw) {
    const c = $('bigmapCanvas'), box = $('bigmap'); box.hidden = false;
    const vw = Math.min(window.innerWidth * 0.9, 1200), vh = window.innerHeight * 0.8;
    // 360 m across, centred on you (the MVN view when you are at school)
    const span = 360, k = Math.min(vw, vh) / (span * this.S);
    c.width = Math.round(vw); c.height = Math.round(vh);
    const g = c.getContext('2d');
    g.fillStyle = '#a9a57c'; g.fillRect(0, 0, c.width, c.height);
    g.save(); g.translate(c.width / 2, c.height / 2); g.scale(k, k);
    this.drawTiles(g, px, pz, Math.max(c.width, c.height) / 2 / k / this.S + 10);
    g.restore();
    g.save(); g.translate(c.width / 2, c.height / 2); g.rotate(-yaw + Math.PI); g.fillStyle = '#ffb347'; g.strokeStyle = '#111'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -12); g.lineTo(8, 9); g.lineTo(0, 4); g.lineTo(-8, 9); g.closePath(); g.fill(); g.stroke(); g.restore();
    g.fillStyle = '#111'; g.font = '700 16px Poppins'; g.fillText('N ↑', 12, 24);
    this.big = { px, pz, k, w: c.width, h: c.height };   // for clicks on the map (fast travel, later)
  }
  closeBig() { $('bigmap').hidden = true; }
  get bigOpen() { return !$('bigmap').hidden; }
}
