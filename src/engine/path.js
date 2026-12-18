// A polyline path on the ground: point and direction at a distance, and projection of a point onto it.
// "Left" is the left-hand side when travelling towards increasing s (x east, z south).
export class Path {
  constructor(pts) {
    this.p = pts; this.cum = [0];
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    this.L = this.cum[this.cum.length - 1];
  }
  at(s, out = {}) {
    s = Math.max(0, Math.min(this.L, s));
    let i = 1; while (i < this.cum.length - 1 && this.cum[i] < s) i++;
    const a = this.p[i - 1], b = this.p[i], seg = this.cum[i] - this.cum[i - 1] || 1, k = (s - this.cum[i - 1]) / seg;
    const tx = (b[0] - a[0]) / seg, tz = (b[1] - a[1]) / seg;
    out.x = a[0] + (b[0] - a[0]) * k; out.z = a[1] + (b[1] - a[1]) * k; out.tx = tx; out.tz = tz; out.lx = tz; out.lz = -tx;
    return out;
  }
  // nearest point: s along the path and d, the signed offset to the left
  project(x, z) {
    let best = { s: 0, d: 1e9, ad: 1e9 };
    for (let i = 1; i < this.p.length; i++) {
      const a = this.p[i - 1], b = this.p[i], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
      const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
      const px = a[0] + dx * k, pz = a[1] + dz * k, ad = Math.hypot(x - px, z - pz);
      if (ad < best.ad) { const L = Math.sqrt(L2); best = { s: this.cum[i - 1] + k * L, ad, d: ((x - px) * dz - (z - pz) * dx) / L }; }
    }
    return best;
  }
}
