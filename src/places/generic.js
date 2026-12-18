// The default builder for a place: everything comes from data.js (real footprints, roads, areas,
// trees, gates) and the look sheet in place.json (style). A place only needs its own build.js
// for signature spots (a clubhouse hall, a temple, a market lane); build.js can call this first.
import { M } from '../engine/look.js';
import { inPoly } from '../engine/geo.js';
import * as kit from '../kit/index.js';

const SITE_GROUND = () => ({ grass: M.grass, pavers: M.pavers, concrete: M.concrete, dirt: M.dirt, scrub: M.scrub });

export function styleFor(place, b) {
  const st = place.style || {};
  return { ...(kit.KIND_STYLE[b.k] || kit.KIND_STYLE.lowrise), ...(st.all || {}), ...((st.kinds || {})[b.k] || {}), ...((st.buildings || {})[b.id] || {}) };
}

export function build({ w, data, place }) {
  const st = place.style || {};
  const people = [...(place.people || [])];
  // the site's own ground, so the place looks right wherever it is
  if (place.site) {
    const mat = SITE_GROUND()[st.siteGround || 'concrete'] || M.concrete;
    w.geo(mat, kit.flat(place.site, kit.Y.patch, mat));
    const b = kit.bbox(place.site), site = place.site;
    w.zones.push({ name: place.name, sub: place.sub || '', x0: b[0], z0: b[1], x1: b[2], z1: b[3], y0: -5, y1: 120, pri: 1, place: w.cur, fn: (x, z) => inPoly(site, x, z) });
    w.put('map', { k: place.kind === 'society' ? 'colony' : 'park', pts: place.site });
  }
  kit.areas(w, data.areas || []);
  kit.roads(w, data.roads || []);
  for (const b of data.buildings || []) kit.building(w, b, styleFor(place, b), place.name);
  // gates with a width are real entrances (traced): they cut the wall and get pillars, a board and a guard
  const main = (data.gates || []).filter(g => g.w);
  for (const wl of data.walls || []) kit.boundaryWall(w, wl.p, { h: wl.h, color: wl.color || st.wallColor, cap: st.wallCap, closed: wl.closed, gaps: main });
  for (const g of main) {
    const r = kit.gate(w, { ...g, color: g.color || st.gateColor }, place.name);
    if (g.cabin !== false) people.push({ kind: 'guard', at: [r.guard.x, r.guard.z, r.guard.yaw], name: g.guardName || 'Guard bhaiya' });
  }
  if (data.trees?.length) kit.trees(w, data.trees);
  return { people };
}
