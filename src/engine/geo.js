// The one world frame every place uses (twin of tools/geo/frame.py: keep them in step).
// Game metres: x east, z south, y up, turned -7.3° so MVN's building is axis-aligned.
// Origin 77.28232 E, 28.44777 N.
export const LON0 = 77.28232, LAT0 = 28.44777;
export const KX = 97878.30129790012, KY = 110574;
const A = -7.3 * Math.PI / 180, C = Math.cos(A), S = Math.sin(A);

export function toGame(lon, lat) {
  const x = (lon - LON0) * KX, z = -(lat - LAT0) * KY;
  return { x: x * C - z * S, z: x * S + z * C };
}
export function toLonLat(gx, gz) {
  const x = gx * C + gz * S, z = -gx * S + gz * C;
  return { lon: LON0 + x / KX, lat: LAT0 - z / KY };
}
// is (x, z) inside a polygon [[x, z], ...]
export function inPoly(poly, x, z) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
// distance from a point to an axis-aligned rect [x0, z0, x1, z1] (0 inside)
export function distToRect(b, x, z) {
  const dx = Math.max(b[0] - x, 0, x - b[2]), dz = Math.max(b[1] - z, 0, z - b[3]);
  return Math.hypot(dx, dz);
}
