// Finding a way through the street grid. The guide sign and the police both use it.
import { nodeX, nodeZ, COLS, ROWS } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), X0 = nodeX(0), X1 = nodeX(COLS), Z0 = nodeZ(0), Z1 = nodeZ(ROWS), P = nodeX(1) - X0;
const snap = (v, o, n) => o + clamp(Math.round((v - o) / P), 0, n) * P, L = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
const ends = ([px, pz], ns) => { const a = ns ? pz : px, o = ns ? Z0 : X0, k = clamp(Math.floor((a - o) / P), 0, (ns ? ROWS : COLS) - 1); return [k, k + 1].map(q => ns ? [px, o + q * P] : [o + q * P, pz]); };
// The nearest street to a point
export const street = (x, z) => { const rx = snap(x, X0, COLS), rz = snap(z, Z0, ROWS); return Math.abs(x - rx) <= Math.abs(z - rz) ? { axis: 'z', road: rx } : { axis: 'x', road: rz }; };
export const corner = (x, z) => [snap(x, X0, COLS), snap(z, Z0, ROWS)];
// Corner points of the shortest drive. to.spot says which street it is on; without one it is a junction.
export function route(x, z, to, spot = to.spot) {
  const a0 = street(x, z), onNS = a0.axis === 'z', S = onNS ? [a0.road, clamp(z, Z0, Z1)] : [clamp(x, X0, X1), a0.road], gNS = spot ? spot.axis === 'z' : false, T = spot ? gNS ? [spot.road, clamp(to.z, Z0, Z1)] : [clamp(to.x, X0, X1), spot.road] : [to.x, to.z], out = [[x, z], S];
  if (spot && gNS === onNS && (gNS ? S[0] === T[0] : S[1] === T[1])) out.push(T);
  else {
    let best = 1e9, a, b; for (const p of ends(S, onNS)) for (const q of spot ? ends(T, gNS) : [T]) { const d = L(S, p) + L(p, q) + L(q, T); if (d < best) { best = d; a = p; b = q; } }
    out.push(a, onNS ? [a[0], b[1]] : [b[0], a[1]], b, T);
  }
  out.push([to.x, to.z]); let length = 0; const points = [out[0]]; for (let i = 1; i < out.length; i++) { const q = points[points.length - 1], d = Math.hypot(out[i][0] - q[0], out[i][1] - q[1]); if (d > .5) { length += d; points.push(out[i]); } }
  return { points, length };
}
// The point a given distance along a route
export function along(points, left) {
  for (let i = 1; i < points.length; i++) { const [ax, az] = points[i - 1], [bx, bz] = points[i], d = Math.hypot(bx - ax, bz - az); if (d >= left || i === points.length - 1) { const k = Math.min(1, left / (d || 1)); return [ax + (bx - ax) * k, az + (bz - az) * k]; } left -= d; } return null;
}
