// Place streaming: the registry (src/places/index.js) lists every place. Core places are built
// at boot and always stay; every other place is built when you come within its load distance
// and dropped again when you are well past it, so the game stays light as the city grows.
import { mergeSigns } from './look.js';
import REG from '../places/index.js';
import { distToRect } from './geo.js';
import * as kit from '../kit/index.js';

export const PLACES = REG.places;
export const placeById = id => PLACES.find(p => p.id === id);

export class Places {
  // legacy: { id: (world, scene) => void } for hand-built core places
  constructor({ world, scene, legacy = {}, onLoad, onUnload }) {
    this.w = world; this.scene = scene; this.legacy = legacy;
    this.onLoad = onLoad; this.onUnload = onUnload;
    this.loading = new Map(); this.t = 0; this.out = new Map();
  }
  buildCore(order) {
    for (const id of order) {
      const m = placeById(id), fn = this.legacy[id];
      if (!m || !fn) throw new Error('core place without builder: ' + id);
      this.w.begin(id, 128); fn(this.w, this.scene); this.w.finalize();
    }
    this.w.begin('core');
  }
  isLoaded(id) { return this.w.loaded.has(id); }
  // build one place now (await it); safe to call twice
  load(id) {
    if (this.isLoaded(id)) return Promise.resolve();
    if (this.loading.has(id)) return this.loading.get(id);
    const m = placeById(id); if (!m) return Promise.reject(new Error('no place ' + id));
    const t0 = performance.now();
    const pr = (async () => {
      const data = m.hasData ? (await import(`../places/${id}/data.js`)).default : {};
      const mod = m.hasBuild ? await import(`../places/${id}/build.js`) : await import('../places/generic.js');
      this.w.begin(id, 192);          // big merge cells: a society is a few dozen draw calls
      let out = {};
      try { out = mod.build({ w: this.w, scene: this.scene, data, place: m, kit }) || {}; }
      finally { this.w.finalize(); mergeSigns(this.w.groups.get(id)); this.w.begin('core'); }
      this.out.set(id, out);
      this.loading.delete(id);
      m.buildMs = Math.round(performance.now() - t0);
      this.onLoad?.(id, out, m);
    })();
    this.loading.set(id, pr);
    pr.catch(e => { console.error('place failed to load', id, e); this.loading.delete(id); });
    return pr;
  }
  unload(id) {
    if (!this.isLoaded(id) || placeById(id)?.core) return;
    this.w.unload(id); this.out.delete(id);
    this.onUnload?.(id);
  }
  // load everything within reach of (x, z): used before spawning or teleporting there
  async loadNear(x, z) {
    const near = PLACES.filter(m => !m.core && m.bounds && distToRect(m.bounds, x, z) < (m.load ?? 350));
    await Promise.all(near.map(m => this.load(m.id)));
  }
  update(dt, p) {
    this.t -= dt; if (this.t > 0) return; this.t = 0.5;
    for (const m of PLACES) {
      if (m.core || !m.bounds) continue;
      const d = distToRect(m.bounds, p.x, p.z), L = m.load ?? 350;
      if (d < L && !this.isLoaded(m.id)) this.load(m.id);
      else if (d > L + 250 && this.isLoaded(m.id)) this.unload(m.id);
    }
  }
  // the place you are standing in (for the HUD and tests)
  at(x, z) { return PLACES.find(m => m.bounds && distToRect(m.bounds, x, z) === 0) || null; }
}
