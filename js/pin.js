// A pin of your own: any place on the map, and the way there. It is not one of the stops, so it isn't in the list and is gone once you arrive.
import { groundHeight, district, STREETS, COLS, X0, Z0, PITCH } from './world.js';
import { route, nearest, street } from './roads.js';
import { trackX } from './nature.js';

const TOP = -262, END = -598, NEAR = 45, wild = (x, z) => z < -285 && z > -620 && x > -480 && x < 110; // the hills, where the dirt track is the only way up
const path = (a, b) => { const out = [], n = Math.max(1, Math.round(Math.abs(b - a) / 6)); for (let i = 0; i <= n; i++) { const z = a + (b - a) * i / n; out.push([trackX(z), z]); } return out; };
const beside = (x, z) => { let best = TOP, d = 1e9; for (let q = TOP; q >= END; q -= 4) { const l = Math.hypot(trackX(q) - x, q - z); if (l < d) { d = l; best = q; } } return { z: best, d }; }; // the nearest place on the track
const called = r => r.e.name || (r.e.dx ? STREETS[COLS + 1 + Math.round((r.z - Z0) / PITCH)] : STREETS[Math.round((r.x - X0) / PITCH)]);

export function makePin(x, z, name) {
  let r = nearest(x, z); if (!name && groundHeight(x, z) < -1.4) { x = r.x; z = r.z; r = nearest(x, z); } // out on the water: the nearest street instead
  const t = wild(x, z) ? beside(x, z) : null, up = t && t.d < r.d ? t : null, d = up ? up.d : r.d, at = d > NEAR ? [x, z] : up ? [trackX(up.z), up.z] : [r.x, r.z]; // where a car can get to
  return { id: 'pin', pin: true, x, z, name: name || (r.d < 32 ? called(r) : district(x, z)), label: '•', signColor: '#c5221f', at, up, close: d > NEAR ? 14 : 8 };
}
export const reached = (m, x, z) => Math.hypot(m.x - x, m.z - z) < m.close || Math.hypot(m.at[0] - x, m.at[1] - z) < 10;
export function wayTo(m, x, z) {
  let pts; if (m.up) pts = wild(x, z) ? [[x, z], ...path(beside(x, z).z, m.up.z)] : [...route(x, z, { x: trackX(TOP), z: Z0, spot: { axis: 'x', road: Z0 } }).points, ...path(TOP, m.up.z)]; else pts = route(x, z, { x: m.x, z: m.z, spot: street(m.x, m.z) }).points.slice(0, -1);
  pts.push([m.x, m.z]); let length = 0; for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return { points: pts, length };
}
