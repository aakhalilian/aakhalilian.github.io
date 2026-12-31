// Every street there is, and finding a way through them. The city is a grid; the streets across the canal and on the hills bend.
// Traffic, the guide sign, the police and the map all use this.
import { nodeX, nodeZ, COLS, ROWS } from './world.js';
import { NODES, EDGES, on } from './land.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), X0 = nodeX(0), X1 = nodeX(COLS), Z0 = nodeZ(0), Z1 = nodeZ(ROWS), P = nodeX(1) - X0;
const snap = (v, o, n) => o + clamp(Math.round((v - o) / P), 0, n) * P, L = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
const ends = ([px, pz], ns) => { const a = ns ? pz : px, o = ns ? Z0 : X0, k = clamp(Math.floor((a - o) / P), 0, (ns ? ROWS : COLS) - 1); return [k, k + 1].map(q => ns ? [px, o + q * P] : [o + q * P, pz]); };
// The nearest street of the grid to a point
export const street = (x, z) => { const rx = snap(x, X0, COLS), rz = snap(z, Z0, ROWS); return Math.abs(x - rx) <= Math.abs(z - rz) ? { axis: 'z', road: rx } : { axis: 'x', road: rz }; };
export const inCity = (x, z) => x > -300 && x < 300 && z > -264;
export const corner = (x, z) => { if (inCity(x, z)) return [snap(x, X0, COLS), snap(z, Z0, ROWS)]; const n = closest(x, z); return [n.x, n.z]; };

/* ---------- the whole network ---------- */
// A crossing knows its arms: the streets that leave it, and which way each of them runs (way 1: along the street, -1: against it)
export const NET = { nodes: [], edges: [], city: [], land: EDGES };
const grid = []; for (let i = 0; i <= COLS; i++) { grid.push([]); for (let j = 0; j <= ROWS; j++) { const n = NODES[`${i},${j}`] || { x: nodeX(i), z: nodeZ(j), h: 0, city: [i, j], arms: [] }; n.arms = n.arms.filter(a => !a.e.city); grid[i].push(n); } }
const block = (a, b) => { const dx = Math.sign(b.x - a.x), dz = Math.sign(b.z - a.z), e = { a, b, L: P, w: 8, walk: 4, lane: 2.6, city: true, dx, dz, cut: { right: [8, 8], left: [8, 8] } }; a.arms.push({ e, way: 1, dx, dz }); b.arms.push({ e, way: -1, dx: -dx, dz: -dz }); NET.city.push(e); };
for (let i = 0; i <= COLS; i++) for (let j = 0; j <= ROWS; j++) { if (i < COLS) block(grid[i][j], grid[i + 1][j]); if (j < ROWS) block(grid[i][j], grid[i][j + 1]); }
NET.nodes = [...new Set([...grid.flat(), ...Object.values(NODES)])]; NET.edges = [...NET.city, ...EDGES]; NET.edges.forEach((e, i) => { e.no = i; e.mx = e.city ? (e.a.x + e.b.x) / 2 : e.x[e.n >> 1]; e.mz = e.city ? (e.a.z + e.b.z) / 2 : e.z[e.n >> 1]; }); NET.nodes.forEach((n, i) => { n.no = i; });
export const cityNode = (i, j) => grid[i]?.[j];
// The middle of a street s metres from the end you came in at, going this way: [x, z, height, direction x, direction z]
export function along2(e, way, s, out) {
  if (e.city) { const n = way > 0 ? e.a : e.b, dx = e.dx * way, dz = e.dz * way; out[0] = n.x + dx * s; out[1] = n.z + dz * s; out[2] = 0; out[3] = dx; out[4] = dz; return out; }
  on(e, way > 0 ? s : e.L - s, out); out[3] *= way; out[4] *= way; return out;
}
// How far before a crossing the traffic stops, and how far after it a lane begins
export const stopAt = (e, way) => e.city ? 11.6 : (way > 0 ? e.b : e.a).city ? 15.8 : (way > 0 ? Math.max(e.cut.right[1], e.cut.left[1]) : Math.max(e.cut.right[0], e.cut.left[0])) + (e.cross ? 4.6 : 1.6), startAt = (e, way) => e.city || (way > 0 ? e.a : e.b).city ? 9 : (way > 0 ? Math.max(e.cut.right[0], e.cut.left[0]) : Math.max(e.cut.right[1], e.cut.left[1])) + 1;
const closest = (x, z) => { let b = null, d = 1e9; for (const n of NET.nodes) { const q = (n.x - x) ** 2 + (n.z - z) ** 2; if (q < d) { d = q; b = n; } } return b; };
// The street under or nearest to a point: { e, s (from its start), d (to its middle), x, z, dx, dz }
export function nearest(x, z, ok) {
  let best = 1e9, r = null; for (const e of NET.edges) {
    if (ok && !ok(e) || Math.hypot(e.mx - x, e.mz - z) > best + e.L / 2 + 14) continue;
    if (e.city) { const s = clamp((x - e.a.x) * e.dx + (z - e.a.z) * e.dz, 0, e.L), px = e.a.x + e.dx * s, pz = e.a.z + e.dz * s, d = Math.hypot(x - px, z - pz); if (d < best) { best = d; r = { e, s, d, x: px, z: pz, dx: e.dx, dz: e.dz }; } continue; }
    for (let i = 0; i < e.n - 1; i++) { const ax = e.x[i], az = e.z[i], dx = e.x[i + 1] - ax, dz = e.z[i + 1] - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), px = ax + dx * k, pz = az + dz * k, d = Math.hypot(x - px, z - pz); if (d < best) { best = d; r = { e, s: e.s[i] + (e.s[i + 1] - e.s[i]) * k, d, x: px, z: pz, dx: e.tx[i], dz: e.tz[i] }; } }
  } return r;
}
// The points of a street between two places on it
function piece(e, s0, s1, out) {
  if (e.city) { out.push([e.a.x + e.dx * s1, e.a.z + e.dz * s1]); return; } const way = s1 > s0 ? 1 : -1, q = [0, 0, 0, 0, 0]; for (let s = s0 + way * 8; way > 0 ? s < s1 - 4 : s > s1 + 4; s += way * 8) { on(e, s, q); out.push([q[0], q[1]]); } on(e, s1, q); out.push([q[0], q[1]]);
}
// Shortest way between any two places. far: how far every crossing is from where you are going
function wander(x, z, to, spot) {
  const A = nearest(x, z), T = spot ? { e: nearest(to.x, to.z).e } : null, B = T ? nearest(to.x, to.z) : null, goal = B ? null : closest(to.x, to.z), N = NET.nodes.length, far = wander.far ||= new Float64Array(N), via = wander.via ||= new Array(N), done = wander.done ||= new Uint8Array(N); far.fill(1e9); done.fill(0); via.fill(null);
  if (B) { far[B.e.a.no] = B.s; far[B.e.b.no] = B.e.L - B.s; } else far[goal.no] = 0;
  for (;;) { let n = -1, d = 1e9; for (let i = 0; i < N; i++) if (!done[i] && far[i] < d) { d = far[i]; n = i; } if (n < 0 || done[A.e.a.no] && done[A.e.b.no]) break; done[n] = 1; for (const a of NET.nodes[n].arms) { const m = a.way > 0 ? a.e.b : a.e.a, c = d + a.e.L * (a.e.crooked ? 1.5 : 1); if (c < far[m.no]) { far[m.no] = c; via[m.no] = a; } } }
  const out = Math.hypot(A.x - x, A.z - z) < 3 ? [[x, z]] : [[x, z], [A.x, A.z]] /* already on the road: straight on, not to its middle first */, toA = A.s + far[A.e.a.no], toB = A.e.L - A.s + far[A.e.b.no];
  if (B && B.e === A.e && Math.abs(A.s - B.s) <= Math.min(toA, toB)) piece(A.e, A.s, B.s, out);
  else { let n = toA < toB ? A.e.a : A.e.b; piece(A.e, A.s, n === A.e.a ? 0 : A.e.L, out); for (let k = 0; k < 60; k++) { const v = via[n.no]; if (!v) break; piece(v.e, v.way > 0 ? v.e.L : 0, v.way > 0 ? 0 : v.e.L, out); n = v.way > 0 ? v.e.a : v.e.b; } if (B) piece(B.e, n === B.e.a ? 0 : B.e.L, B.s, out); }
  out.push([to.x, to.z]); return trim(out);
}
const trim = out => { let length = 0; const points = [out[0]]; for (let i = 1; i < out.length; i++) { const q = points[points.length - 1], d = Math.hypot(out[i][0] - q[0], out[i][1] - q[1]); if (d > .5) { length += d; points.push(out[i]); } } return { points, length }; };
// Corner points of the shortest drive. to.spot says which street it is on; without one it is a junction.
export function route(x, z, to, spot = to.spot) {
  if (!inCity(x, z) || !inCity(to.x, to.z)) return wander(x, z, to, spot !== null); // out of the grid, one way or the other
  const a0 = street(x, z), onNS = a0.axis === 'z', S = onNS ? [a0.road, clamp(z, Z0, Z1)] : [clamp(x, X0, X1), a0.road], gNS = spot ? spot.axis === 'z' : false, T = spot ? gNS ? [spot.road, clamp(to.z, Z0, Z1)] : [clamp(to.x, X0, X1), spot.road] : [to.x, to.z], out = [[x, z], S];
  if (spot && gNS === onNS && (gNS ? S[0] === T[0] : S[1] === T[1])) out.push(T);
  else {
    let best = 1e9, a, b; for (const p of ends(S, onNS)) for (const q of spot ? ends(T, gNS) : [T]) { const d = L(S, p) + L(p, q) + L(q, T); if (d < best) { best = d; a = p; b = q; } }
    out.push(a, onNS ? [a[0], b[1]] : [b[0], a[1]], b, T);
  }
  out.push([to.x, to.z]); return trim(out);
}
// The point a given distance along a route
export function along(points, left) {
  for (let i = 1; i < points.length; i++) { const [ax, az] = points[i - 1], [bx, bz] = points[i], d = Math.hypot(bx - ax, bz - az); if (d >= left || i === points.length - 1) { const k = Math.min(1, left / (d || 1)); return [ax + (bx - ax) * k, az + (bz - az) * k]; } left -= d; } return null;
}
