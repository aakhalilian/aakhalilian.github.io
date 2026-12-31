// The land across The Mainstream and behind the Greenfield: where the coast runs, how high the hills are and where the streets go.
// Only numbers live here, nothing is drawn. The meshes, the physics, traffic, the police and the map all read the same ones.
import { hillHeight, stream } from './nature.js';

const S = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const KERB = .15, DEEP = -7;
export { stream };

/* ---------- coast ---------- */
// Points round the shore, clockwise from the bridge. The third number: 0 is a quay wall, anything else how many metres the ground takes to come up out of the water
const HARBOR_COAST = [[-446, -262, 0], [-446, -150, 0], [-444, -70, 0], [-452, 30, 0], [-449, 110, 0], [-446, 190, 0], [-454, 224, 0], [-520, 230, 0], [-640, 230, 0], [-760, 230, 0], [-836, 228, 0], [-859, 204, 0], [-861, 110, 0], [-873, 20, 0], [-877, -70, 0], [-868, -165, 0], [-863, -250, 0], [-864, -296, 0], [-868, -334, 9], [-884, -388, 14], [-880, -436, 12], [-902, -482, 9], [-938, -522, 7], [-948, -566, 6], [-930, -606, 6], [-892, -622, 7], [-846, -604, 10], [-808, -570, 18], [-770, -566, 22], [-734, -540, 20], [-700, -506, 16], [-684, -478, 14], [-644, -436, 12], [-604, -404, 12], [-566, -378, 12], [-524, -338, 11], [-484, -302, 9], [-454, -282, 6]];
const ESTATE_COAST = [[340, -188, 0], [352, -200, 6], [372, -222, 12], [404, -252, 18], [442, -282, 22], [492, -306, 22], [546, -330, 20], [596, -370, 18], [628, -424, 18], [642, -482, 18], [634, -540, 18], [596, -580, 22], [540, -592, 24], [488, -606, 26], [468, -640, 26], [440, -720, 26], [90, -720, 26], [90, -188, 26]];
// A smooth line through points, as [x, z, third number], about step metres apart
function smooth(P, step, closed) {
  const out = [], n = P.length, at = i => closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), len = Math.hypot(c[0] - b[0], c[1] - b[1]), m = Math.max(1, Math.round(len / step)), k = (p, q) => Math.max(.01, Math.hypot(q[0] - p[0], q[1] - p[1]) ** .5), t1 = k(a, b), t2 = t1 + k(b, c), t3 = t2 + k(c, d); // centripetal, so it never loops or overshoots
    for (let j = 0; j < m; j++) { const t = t1 + (t2 - t1) * j / m, q = [0, 1].map(e => { const A1 = (a[e] * (t1 - t) + b[e] * t) / t1, A2 = (b[e] * (t2 - t) + c[e] * (t - t1)) / (t2 - t1), A3 = (c[e] * (t3 - t) + d[e] * (t - t2)) / (t3 - t2), B1 = (A1 * (t2 - t) + A2 * t) / t2, B2 = (A2 * (t3 - t) + A3 * (t - t1)) / (t3 - t1); return (B1 * (t2 - t) + B2 * (t - t1)) / (t2 - t1); }); out.push([q[0], q[1], b[2] === undefined ? undefined : mix(b[2], c[2], j / m)]); }
  }
  if (!closed) out.push([...P[n - 1]]); return out;
}
// The airport stands on new land in the sea, with straight walls all round: a broad part by the city and a long one for the runway
export const FIELD = { x0: 344, x1: 650, x2: 805, z0: -184, z1: 262, n: -380, s: 500 };
const FIELD_COAST = [[344, -184], [650, -184], [650, -380], [805, -380], [805, 500], [650, 500], [650, 262], [344, 262]].flatMap(([x, z], i, P) => { const [a, b] = P[(i + 1) % P.length], n = i === 7 ? 1 : Math.round(Math.hypot(a - x, b - z) / 10); return Array.from({ length: n }, (_, k) => [mix(x, a, k / n), mix(z, b, k / n), 0]); });
export const inField = (x, z) => x >= 344 && x <= 805 && (x < 650 ? z >= -184 && z <= 262 : z >= -380 && z <= 500);
export const COASTS = { harbor: smooth(HARBOR_COAST, 4, true), estates: smooth(ESTATE_COAST, 4, true), airport: FIELD_COAST };

/* ---------- how high the land wants to be ---------- */
const harborRise = z => z < -230 ? mix(1, .42, S(-270, -450, z)) : 1 - S(-90, 178, z);
function harborBase(x, z) {
  const ridge = Math.exp(-(((x + 648) / 116) ** 2)), cape = 12 * Math.exp(-(((x + 886) / 62) ** 2) - ((z + 560) / 74) ** 2), north = 5 * S(-380, -470, z) * (1 + .5 * Math.sin(x * .034) * Math.cos(z * .03));
  return 1.4 + 34 * ridge * harborRise(z) + cape + north;
}
function estateBase(x, z) {
  const low = 3 * Math.max(S(-274, -312, z), S(344, 384, x)) + 15 * S(-290, -480, z) * (1 - .52 * S(400, 610, x)) + 1.9 * Math.sin(x * .021 + 1) * Math.sin(z * .026) * S(-280, -340, z), h = hillHeight(x, z);
  return mix(h, low, S(110, 205, x) * S(-610, -556, z));
}

/* ---------- streets ---------- */
// Crossings: [x, z, height]. Heights left out follow the land. The city's own corners are added in roads.js
const at = (x, z, h) => ({ x, z, h: h ?? harborBase(x, z) }), es = (x, z, h) => ({ x, z, h: h ?? estateBase(x, z) });
export const NODES = {
  a1: at(-470, 204, 1.4), a2: at(-471, 112, 1.6), a3: at(-477, 22, 2.6), a4: at(-468, -70, 3.6), a5: at(-470, -160, 4), a6: at(-470, -252, 4), a7: at(-566, -344, 14),
  b1: at(-556, 204, 1.4), b2: at(-560, 116), b3: at(-566, 26), b4: at(-558, -66), b5: at(-552, -160), b6: at(-556, -252),
  c1: at(-648, 204, 1.4), c2: at(-642, 106), c3: at(-652, 16), c4: at(-656, -74), c5: at(-648, -160), c6: at(-648, -252), c7: at(-650, -346),
  d1: at(-740, 204, 1.4), d2: at(-744, 116), d3: at(-752, 24), d4: at(-750, -66), d5: at(-742, -160), d6: at(-740, -252), d7: at(-744, -352),
  e1: at(-834, 204, 1.4), e2: at(-836, 112, 1.4), e3: at(-847, 22, 1.4), e4: at(-851, -70, 1.4), e5: at(-843, -160, 1.4), e6: at(-837, -252, 1.6), e7: at(-840, -346, 5),
  n1: at(-664, -414, 17), n2: at(-790, -484, 12), n3: at(-848, -430, 8), n4: { ...at(-893, -548, 12), end: 12 },
  g1: es(316, -334, 4), w1: es(234, -374, 9), w2: es(176, -446, 18), w3: es(222, -528, 20), w4: es(318, -520, 17), w5: es(330, -424, 11),
  k1: es(404, -330, 4), k2: es(500, -366, 5.5), k3: es(574, -452, 7), k4: es(532, -548, 10), k5: es(424, -548, 14.5),
  t1: at(350, -108, .08), t2: at(380, -108, .08), t3: at(380, 180, .08), t4: at(350, 180, .08), // round the terminal
  u1: { ...es(196, -314, 8), end: 11 }, u2: { ...es(592, -530, 6), end: 11 }, u3: { ...es(392, -474, 12), end: 11 }, u4: { ...es(262, -458, 15.5), end: 11 },
};
// Streets: from, to, points on the way ([x, z] or [x, z, height]), and what kind of street it is
const HILL = { w: 6.2, walk: 3.2, lane: 2.6, cross: true }, LANE = { w: 4.3, walk: 1.7, lane: 2.1, estate: true }, ROAD = { w: 5, walk: 0, lane: 2.4 }, AIR = { w: 6.2, walk: 3.2, lane: 2.6, air: true };
const crooked = [0, 1, 2, 3].flatMap(k => [[-766 - k * 18, -160 + (k % 2 ? 10.5 : -10.5)]]);
const PLAN = [
  // Avenues, from the canal to the marina
  ['a1', 'a2', [], HILL, 'Mainstream Dr'], ['a2', 'a3', [], HILL, 'Mainstream Dr'], ['a3', 'a4', [], HILL, 'Mainstream Dr'], ['a4', 'a5', [], HILL, 'Mainstream Dr'], ['a5', 'a6', [], HILL, 'Mainstream Dr'], ['a6', 'a7', [[-475, -286, 5], [-510, -322, 8]], { ...HILL, wall: true }, 'Mainstream Dr'] /* wall: a drop to the water on its right */,
  ['b1', 'b2', [], HILL, 'Cherry Pick Ave'], ['b3', 'b4', [], HILL, 'Cherry Pick Ave'], ['b4', 'b5', [], HILL, 'Cherry Pick Ave'], ['b5', 'b6', [], HILL, 'Cherry Pick Ave'], ['b6', 'a7', [], HILL, 'Cherry Pick Ave'],
  ['c1', 'c2', [], HILL, 'Stack Ave'], ['c2', 'c3', [], HILL, 'Stack Ave'], ['c3', 'c4', [], HILL, 'Stack Ave'], ['c4', 'c5', [], HILL, 'Stack Ave'], ['c5', 'c6', [], HILL, 'Stack Ave'], ['c6', 'c7', [], HILL, 'Stack Ave'],
  ['d1', 'd2', [], HILL, 'Overflow Ave'], ['d2', 'd3', [], HILL, 'Overflow Ave'], ['d3', 'd4', [], HILL, 'Overflow Ave'], ['d4', 'd5', [], HILL, 'Overflow Ave'], ['d5', 'd6', [], HILL, 'Overflow Ave'], ['d6', 'd7', [], HILL, 'Overflow Ave'],
  ['e1', 'e2', [], HILL, 'Port Forward Dr'], ['e2', 'e3', [], HILL, 'Port Forward Dr'], ['e3', 'e4', [], HILL, 'Port Forward Dr'], ['e4', 'e5', [], HILL, 'Port Forward Dr'], ['e5', 'e6', [], HILL, 'Port Forward Dr'], ['e6', 'e7', [], HILL, 'Port Forward Dr'],
  // Streets that climb over the hill
  ['a1', 'b1', [], HILL, 'Floating Point Rd'], ['b1', 'c1', [], HILL, 'Floating Point Rd'], ['c1', 'd1', [], HILL, 'Floating Point Rd'], ['d1', 'e1', [], HILL, 'Floating Point Rd'],
  ['a2', 'b2', [[-514, 121]], HILL, 'Stash St'], ['b2', 'c2', [[-600, 104]], HILL, 'Stash St'], ['c2', 'd2', [], HILL, 'Stash St'], ['d2', 'e2', [], HILL, 'Stash St'],
  ['a3', 'b3', [], HILL, 'Sandbox St'], ['b3', 'c3', [], HILL, 'Sandbox St'], ['c3', 'd3', [], HILL, 'Sandbox St'], ['d3', 'e3', [[-800, 32]], HILL, 'Sandbox St'],
  ['a4', 'b4', [], HILL, 'Refactor Row'], ['b4', 'c4', [], HILL, 'Refactor Row'], ['c4', 'd4', [], HILL, 'Refactor Row'], ['d4', 'e4', [], HILL, 'Refactor Row'],
  ['a5', 'b5', [], HILL, 'Spaghetti Code St'], ['b5', 'c5', [], HILL, 'Spaghetti Code St'], ['c5', 'd5', [], HILL, 'Spaghetti Code St'], ['d5', 'e5', crooked, { w: 3.5, walk: 0, lane: 1.6, quiet: true, crooked: true }, 'Spaghetti Code St'],
  ['a6', 'b6', [], HILL, 'Breakpoint Blvd'], ['b6', 'c6', [], HILL, 'Breakpoint Blvd'], ['c6', 'd6', [], HILL, 'Breakpoint Blvd'], ['d6', 'e6', [], HILL, 'Breakpoint Blvd'],
  ['a7', 'c7', [[-608, -337]], HILL, 'Edge Case Rd'], ['c7', 'd7', [[-698, -358]], HILL, 'Edge Case Rd'], ['d7', 'e7', [[-790, -334]], HILL, 'Edge Case Rd'],
  // The winding road round the north shore, out to the lighthouse
  ['c7', 'n1', [[-651, -378]], ROAD, 'Edge Case Rd'], ['a7', 'n1', [[-589, -375], [-626, -401]], { ...ROAD, wall: true }, 'Tail Recursion Rd'], ['n1', 'n2', [[-706, -434], [-748, -470]], ROAD, 'Tail Recursion Rd'], ['n2', 'n3', [[-824, -467]], ROAD, 'Tail Recursion Rd'], ['e7', 'n3', [[-850, -388]], ROAD, 'Port Forward Dr'], ['n3', 'n4', [[-874, -452], [-882, -498]], { ...ROAD, quiet: true }, 'Heartbeat Ln'],
  // Root Access Estates
  ['g1', 'w1', [[284, -366]], LANE, 'Sudo Ln'], ['w1', 'w2', [[196, -398]], LANE, 'Sudo Ln'], ['w2', 'w3', [[182, -492]], LANE, 'Sudo Ln'], ['w3', 'w4', [[270, -540]], LANE, 'Privilege Way'], ['w4', 'w5', [[326, -470]], LANE, 'Root Access Dr'], ['g1', 'w5', [[326, -379]], LANE, 'Root Access Dr'],
  ['g1', 'k1', [[360, -333]], LANE, 'Superuser Dr'], ['k1', 'k2', [[452, -332]], LANE, 'Superuser Dr'], ['k2', 'k3', [[548, -398]], LANE, 'Superuser Dr'], ['k3', 'k4', [[557, -506]], LANE, 'Superuser Dr'], ['k4', 'k5', [[480, -568]], LANE, 'Privilege Way'], ['k5', 'w4', [[368, -532]], LANE, 'Privilege Way'], ['w5', 'k2', [[382, -404], [440, -392]], LANE, 'Homedir Way'],
  ['w1', 'u1', [[224, -340]], { ...LANE, quiet: true }, 'Chmod Ct'], ['k4', 'u2', [[562, -551]], { ...LANE, quiet: true }, 'Admin Ct'], ['w5', 'u3', [[364, -449]], { ...LANE, quiet: true }, 'Shell Ct'], ['w2', 'u4', [[220, -452]], { ...LANE, quiet: true }, 'Dotfile Ct'],
  // The airport: arrivals on the ground, departures one floor up, so the road climbs a ramp and comes down again
  ['8,2', 't1', [[304, -108, .08]], AIR, 'Terminal Dr'], ['t1', 't2', [], AIR, 'Terminal Dr'], ['t1', 't4', [], AIR, 'Inbound Rd'], ['t2', 't3', [[380, -90, .08], [380, -36, 5.5], [380, 108, 5.5], [380, 162, .08]], { ...AIR, ramp: true }, 'Outbound Rd'], ['t4', 't3', [], AIR, 'Terminal Dr'], ['8,6', 't4', [[304, 180, .08]], AIR, 'Terminal Dr'],
  // The ways in from the city. '0,0' is a corner of the city's own grid
  ['0,0', 'a6', [[-342, -252, 2.3], [-364, -252, 3.8], [-424, -252, 3.8], [-446, -252, 4]], { w: 6.2, walk: 2.4, lane: 2.6, bridge: true }, 'Breakpoint Bridge'],
  ['8,0', 'g1', [[288, -286, .8], [300, -312, 2.4]], { ...LANE, w: 5, lane: 2.4 }, 'Root Access Dr'], ['8,1', 'k1', [[318, -181, .1], [350, -205, .8], [380, -254, 2.2], [396, -296, 3.4]], { ...LANE, w: 5, lane: 2.4 }, 'Shoreline Dr'],
];
const cityNode = k => { const [i, j] = k.split(',').map(Number); return { x: -288 + i * 72, z: -252 + j * 72, h: 0, city: [i, j] }; };
for (const [a, b] of PLAN) for (const k of [a, b]) NODES[k] ||= cityNode(k);
for (const k in NODES) Object.assign(NODES[k], { key: k, arms: [] });

// Where only two streets meet and the bend is a gentle one, both run through it in the same direction, so there is no kink
const ways = {}; for (const [a, b, via] of PLAN) { const go = (k, m, q) => { const x = q[0] - NODES[k].x, z = q[1] - NODES[k].z, l = Math.hypot(x, z); (ways[k] ||= []).push([x / l, z / l, m]); }; go(a, b, via[0] || [NODES[b].x, NODES[b].z]); go(b, a, via[via.length - 1] || [NODES[a].x, NODES[a].z]); }
const flow = (k, m) => { const w = ways[k]; if (NODES[k].city || w.length !== 2 || w[0][0] * w[1][0] + w[0][1] * w[1][1] > -.45) return null; const [p, q] = w[0][2] === m ? w : [w[1], w[0]], x = p[0] - q[0], z = p[1] - q[1], l = Math.hypot(x, z); return [x / l, z / l]; };
// Every street becomes a row of points about 3 m apart: x, z, height, the way it runs and the distance from its start
export const EDGES = PLAN.map(([a, b, via, o, name], id) => {
  const A = NODES[a], B = NODES[b], first = via[0] || [B.x, B.z], last = via[via.length - 1] || [A.x, A.z], off = (n, q, d) => { const t = flow(n.key, n === A ? b : a); if (t) return [n.x + t[0] * d, n.z + t[1] * d]; const l = Math.hypot(q[0] - n.x, q[1] - n.z); return [n.x + (q[0] - n.x) / l * d, n.z + (q[1] - n.z) / l * d]; }, part = via.length ? .6 : .4, run = o.crooked ? 9 : Math.min(15, Math.hypot(first[0] - A.x, first[1] - A.z) * part), run2 = o.crooked ? 9 : Math.min(15, Math.hypot(last[0] - B.x, last[1] - B.z) * part);
  const line = smooth([[A.x, A.z], off(A, first, run), ...via.map(v => [v[0], v[1]]), off(B, last, run2), [B.x, B.z]], o.crooked ? 1.5 : 3), n = line.length, s = new Float32Array(n), h = new Float32Array(n); for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  // Flat where streets meet, an even slope in between, and rounded where one becomes the other
  const L = s[n - 1], flat = Math.min(13, L * .2), knots = [[0, A.h], [flat, A.h]]; for (const v of via) if (v[2] !== undefined) { let k = 0; for (let i = 0; i < n; i++) if (Math.hypot(line[i][0] - v[0], line[i][1] - v[1]) < Math.hypot(line[k][0] - v[0], line[k][1] - v[1])) k = i; knots.push([s[k], v[2]]); } knots.push([L - flat, B.h], [L, B.h]);
  const raw = q => { let i = 1; while (i < knots.length - 1 && q > knots[i][0]) i++; const [s0, h0] = knots[i - 1], [s1, h1] = knots[i]; return h0 + (h1 - h0) * clamp((q - s0) / Math.max(.01, s1 - s0), 0, 1); }, round = via.some(v => v[2] !== undefined) ? 9 : 4.5;
  for (let i = 0; i < n; i++) { let t = 0; for (let k = -4; k <= 4; k++) t += raw(clamp(s[i] + k / 4 * Math.min(round, Math.max(s[i], .01), Math.max(L - s[i], .01)), 0, L)); h[i] = t / 9; }
  const e = { id, a: A, b: B, name, ...o, L, n, s, h, x: Float32Array.from(line, p => p[0]), z: Float32Array.from(line, p => p[1]), tx: new Float32Array(n), tz: new Float32Array(n) };
  for (let i = 0; i < n; i++) { const p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1), dx = e.x[q] - e.x[p], dz = e.z[q] - e.z[p], l = Math.hypot(dx, dz) || 1; e.tx[i] = dx / l; e.tz[i] = dz / l; }
  A.arms.push({ e, way: 1, dx: e.tx[0], dz: e.tz[0] }); B.arms.push({ e, way: -1, dx: -e.tx[n - 1], dz: -e.tz[n - 1] }); return e;
});
// Where you are after s metres along a street: [x, z, height, direction x, direction z]
const spot = [0, 0, 0, 0, 0];
export function on(e, s, out = spot) {
  let i = clamp(Math.floor(s / e.L * (e.n - 1)), 0, e.n - 2); while (i < e.n - 2 && s > e.s[i + 1]) i++; while (i > 0 && s < e.s[i]) i--; const k = (s - e.s[i]) / (e.s[i + 1] - e.s[i] || 1), q = clamp(k, 0, 1);
  const dx = mix(e.tx[i], e.tx[i + 1], q), dz = mix(e.tz[i], e.tz[i + 1], q), l = Math.hypot(dx, dz) || 1; out[0] = mix(e.x[i], e.x[i + 1], k); out[1] = mix(e.z[i], e.z[i + 1], k); out[2] = mix(e.h[i], e.h[i + 1], q); out[3] = dx / l; out[4] = dz / l; return out;
}

/* ---------- corners ---------- */
// Where two streets meet the kerb goes round in an arc. Each corner: the two kerb ends, the arc between them, and the outer corner of the pavement
const J = [0, 0, 0, 0, 0], JOIN = { '0,0': [3.2, 1.8], '8,0': [3.2, 3] }; // how round the kerb is where a road leaves the city: left and right of it. Less where the city's own street runs straight on
const cross = (px, pz, dx, dz, qx, qz, ex, ez) => { const D = dx * ez - dz * ex; if (Math.abs(D) < .12) return null; const t = ((qx - px) * ez - (qz - pz) * ex) / D; return [px + dx * t, pz + dz * t, t]; };
for (const k in NODES) {
  const n = NODES[k]; if (n.city) { for (const a of n.arms) { a.join = JOIN[k] || [3.2, 3.2]; a.cut = a.join.map(r => 8 + r); } continue; } if (n.end) { for (const a of n.arms) { const c = Math.sqrt(n.end ** 2 - a.e.w ** 2); a.cut = [c, c]; } continue; } n.corners = []; const A = n.arms.sort((p, q) => Math.atan2(p.dz, p.dx) - Math.atan2(q.dz, q.dx)); for (const a of A) a.cut = [0, 0];
  A.forEach((p, i) => { // from arm p clockwise to arm q: the right side of p, the left side of q (leaving the crossing, z points down)
    const q = A[(i + 1) % A.length]; if (q === p) return; const nx = -p.dz, nz = p.dx, mx = q.dz, mz = -q.dx, w1 = p.e.w, w2 = q.e.w, thin = (a, b) => a.e.walk || (b.e.walk ? 1.7 : 0) /* the pavement does not stop dead at a country road, it gets narrower */, o1 = w1 + thin(p, q), o2 = w2 + thin(q, p), turn = (Math.atan2(q.dz, q.dx) - Math.atan2(p.dz, p.dx) + 6.2832) % 6.2832;
    let I = cross(n.x + nx * w1, n.z + nz * w1, p.dx, p.dz, n.x + mx * w2, n.z + mz * w2, q.dx, q.dz), O = cross(n.x + nx * o1, n.z + nz * o1, p.dx, p.dz, n.x + mx * o2, n.z + mz * o2, q.dx, q.dz); const c = { n, p, q, arc: [] };
    if (!I || !O || turn > 2.6) { // nearly straight on, or the outside of a bend: no corner to go round
      const s = 2; c.arc = [[n.x + nx * w1 + p.dx * s, n.z + nz * w1 + p.dz * s], ...(turn > 3.3 && I ? [[I[0], I[1]]] : []), [n.x + mx * w2 + q.dx * s, n.z + mz * w2 + q.dz * s]]; c.out = [[n.x + nx * o1 + p.dx * s, n.z + nz * o1 + p.dz * s], ...(turn > 3.3 && O ? [[O[0], O[1]]] : []), [n.x + mx * o2 + q.dx * s, n.z + mz * o2 + q.dz * s]]; p.cut[1] = q.cut[0] = s;
    } else {
      const R = Math.min(p.e.walk ? 4.2 : 6, 9), far = p.e.cross && q.e.cross ? Math.min(16, Math.max(9, O[2] - I[2] + .01)) : 9 /* a sharp corner reaches as far as the two pavements lie over each other, or there is a hole between them */, t = Math.min(R / Math.tan(turn / 2), far), r = t * Math.tan(turn / 2), T1 = [I[0] + p.dx * t, I[1] + p.dz * t], T2 = [I[0] + q.dx * t, I[1] + q.dz * t], C = [T1[0] + nx * r, T1[1] + nz * r], a0 = Math.atan2(T1[1] - C[1], T1[0] - C[0]); let da = Math.atan2(T2[1] - C[1], T2[0] - C[0]) - a0; da = Math.atan2(Math.sin(da), Math.cos(da));
      for (let j = 0; j <= 6; j++) { const a = a0 + da * j / 6; c.arc.push([C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r]); } p.cut[1] = I[2] + t; const u = (T2[0] - n.x) * q.dx + (T2[1] - n.z) * q.dz; q.cut[0] = u; c.out = [[n.x + nx * o1 + p.dx * p.cut[1], n.z + nz * o1 + p.dz * p.cut[1]], [O[0], O[1]], [n.x + mx * o2 + q.dx * u, n.z + mz * o2 + q.dz * u]]; c.C = C; c.r = r; c.I = I;
      if (O[2] > p.cut[1]) c.out = [c.out[0], c.out[2]];
    } n.corners.push(c);
  });
  // A street that just turns the corner: the outer kerb runs round the same centre as the inner one, and the lanes keep their width
  const a = A.length === 2 && n.corners.find(c => c.C), b = a && n.corners.find(c => c !== a); if (b && b.out.length > 2 && a.p.e.w === a.q.e.w) {
    const R = a.r + 2 * a.p.e.w, k = R / a.r, far = (R + a.p.e.walk) / a.r, from = ([x, z], f) => [a.C[0] + (x - a.C[0]) * f, a.C[1] + (z - a.C[1]) * f], l = a.arc.length - 1; b.arc = a.arc.map(p => from(p, k)).reverse(); b.out = [from(a.arc[l], far), b.out[1], from(a.arc[0], far)]; b.bend = true; b.p.cut[1] = a.q.cut[0]; b.q.cut[0] = a.p.cut[1]; n.bend = { C: a.C, r: a.r, R, arc: a.arc, p: a.p, q: a.q };
  }
}
for (const e of EDGES) { const arm = (n, way) => n.arms.find(a => a.e === e && a.way === way), a = arm(e.a, 1), b = arm(e.b, -1); e.cut = { right: [a.cut[1], b.cut[0]], left: [a.cut[0], b.cut[1]] }; } // how much of each kerb the crossings take, seen along the street

// How high the kerb is along the arc of a corner: it follows both streets, also when one of them climbs
const armY = (a, s) => on(a.e, a.way > 0 ? s : a.e.L - s, J)[2];
for (const k in NODES) for (const c of NODES[k].corners || []) { const { n, p, q, arc } = c, m = arc.length - 1, M = arc[m >> 1], hp = armY(p, p.cut[1]), hq = armY(q, q.cut[0]), far = a => Math.max(0, (M[0] - n.x) * a.dx + (M[1] - n.z) * a.dz), mid = m < 3 ? n.h : (armY(p, far(p)) + armY(q, far(q))) / 2; c.h = arc.map((_, j) => { const t = j / m; return t < .5 ? mix(hp, mid, t * 2) : mix(mid, hq, t * 2 - 1); }); }
// Where streets meet you stand on what streets.js draws there: the road, a fan round the middle of the crossing (n.fan, below), and the pavement round each corner
const PATCHES = new Map(), patch = (up, P) => { for (let i = 1; i < P.length - 1; i++) { const [a, b, c] = [P[0], P[i], P[i + 1]], D = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(D) < 1e-4) continue; const T = { a, b, c, D, up }, X = [a[0], b[0], c[0]], Z = [a[2], b[2], c[2]]; for (let i = Math.floor(Math.min(...X) / 8); i <= Math.floor(Math.max(...X) / 8); i++) for (let j = Math.floor(Math.min(...Z) / 8); j <= Math.floor(Math.max(...Z) / 8); j++) { const k = i * 4096 + j; (PATCHES.get(k) || PATCHES.set(k, []).get(k)).push(T); } } };
for (const k in NODES) {
  const n = NODES[k]; if (!n.corners?.length || n.bend) continue;
  for (const c of n.corners) if (c.p.e.walk || c.q.e.walk) { const m = c.arc.length - 1, M = c.out.length - 1, hp = armY(c.p, c.p.cut[1]), hq = armY(c.q, c.q.cut[0]), O = c.out; patch(KERB, [...c.arc.map((p, j) => [p[0], c.h[j], p[1]]), ...O.map((p, j) => [p[0], j === 0 ? hp : j === M ? hq : c.h[m >> 1], p[1]]).reverse()]); if (c.C && c.p.e.cross && c.q.e.cross && M > 1) patch(KERB, [[O[0][0], hp, O[0][1]], [O[1][0], n.h, O[1][1]], [O[2][0], hq, O[2][1]], [O[1][0] + (c.p.dx + c.q.dx) * 1.7, n.h, O[1][1] + (c.p.dz + c.q.dz) * 1.7]]); }
}
function crossing(x, z) { // the height there with the kerb, or null. hit.up: how much of it is kerb
  const l = PATCHES.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)); if (!l) return null; let y = null;
  for (const { a, b, c, D, up } of l) { const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / D, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / D, w = 1 - u - v; if (u < -.001 || v < -.001 || w < -.001) continue; const h = a[1] * u + b[1] * v + c[1] * w + up; if (y === null || h > y) { y = h; hit.up = up; } } return y;
}
// The rounded kerbs where a road leaves the city: how high it is there, or null everywhere else
const JOINS = Object.values(NODES).filter(n => n.city).flatMap(n => n.arms.map(a => ({ ...a, n })));
export function joinHeight(x, z) {
  for (const { n, e, dx, dz, join } of JOINS) { const X = x - n.x, Z = z - n.z, s = X * dx + Z * dz; if (s < 8 || s > 12) continue; const l = Z * dx - X * dz, r = join[l > 0 ? 1 : 0], a = Math.abs(l) - e.w; if (a < 0 || a > Math.max(r, e.walk)) continue; return on(e, s, J)[2] + (s < 8 + r && a < r && Math.hypot(8 + r - s, r - a) > r ? 0 : KERB); } return null;
}

/* ---------- finding the street under a point ---------- */
const CELL = 16, map = new Map(), key = (a, b) => a * 4096 + b, put = (x0, z0, x1, z1, o) => { for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let b = Math.floor(z0 / CELL); b <= Math.floor(z1 / CELL); b++) { const k = key(a, b); (map.get(k) || map.set(k, []).get(k)).push(o); } };
for (const e of EDGES) for (let i = 0; i < e.n - 1; i++) { const r = e.w + e.walk + 1; put(Math.min(e.x[i], e.x[i + 1]) - r, Math.min(e.z[i], e.z[i + 1]) - r, Math.max(e.x[i], e.x[i + 1]) + r, Math.max(e.z[i], e.z[i + 1]) + r, { e, i }); }
for (const k in NODES) { const n = NODES[k]; if (n.end) put(n.x - n.end - 3, n.z - n.end - 3, n.x + n.end + 3, n.z + n.end + 3, { n }); }
export const hit = { up: 0, h: 0, walk: false, e: null, s: 0, d: 0 }; // what the last call found
export function street(x, z, extra = 0) {
  const l = map.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!l) return false; let best = 1e9; hit.e = null;
  for (const o of l) {
    if (o.n) { const n = o.n, d = Math.hypot(x - n.x, z - n.z) - n.end; if (d < Math.max(extra, 1.7) && d < best) { best = d; hit.h = n.h; hit.walk = d > 0; hit.e = n.arms[0].e; hit.d = d; hit.s = n.arms[0].way > 0 ? 0 : hit.e.L; } continue; }
    const { e, i } = o, ax = e.x[i], az = e.z[i], dx = e.x[i + 1] - ax, dz = e.z[i + 1] - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(x - ax - dx * k, z - az - dz * k) - e.w; if (d >= best || d > Math.max(e.walk, extra)) continue;
    best = d; hit.h = e.h[i] + (e.h[i + 1] - e.h[i]) * k; hit.walk = d > 0; hit.e = e; hit.s = e.s[i] + (e.s[i + 1] - e.s[i]) * k; hit.d = d;
  }
  if (!hit.e) return false; if (hit.walk && hit.e.walk && best < 4.5) for (const n of [hit.e.a, hit.e.b]) if (n.corners && Math.abs(x - n.x) < 18 && Math.abs(z - n.z) < 18) for (const c of n.corners) if (c.C && Math.hypot(x - c.C[0], z - c.C[1]) > c.r && (x - c.C[0]) * (c.I[0] - c.C[0]) + (z - c.C[1]) * (c.I[1] - c.C[1]) > 0) { const u = (x - c.I[0]) * c.p.dx + (z - c.I[1]) * c.p.dz, v = (x - c.I[0]) * c.q.dx + (z - c.I[1]) * c.q.dz, t = Math.hypot(c.arc[0][0] - c.I[0], c.arc[0][1] - c.I[1]); if (u > -.1 && v > -.1 && u + v < t * 1.5) hit.walk = false; } // inside the rounded corner it is road
  for (const n of [hit.e.a, hit.e.b]) if (n.bend) { const { C, r, R, p, q } = n.bend, X = x - n.x, Z = z - n.z; if (X * p.dx + Z * p.dz < p.cut[1] && X * q.dx + Z * q.dz < q.cut[0]) { const d = Math.hypot(x - C[0], z - C[1]); hit.walk = d < r || d > R; } }
  return true;
}

// The road in the middle of a crossing, as triangles round n: n.fan. streets.js draws them and you drive on them. On a hill they bend along with the streets:
// flat ones from the middle to the kerbs would lie above a street that starts to climb further out, and end in a step across it
for (const k in NODES) {
  const n = NODES[k]; if (!n.corners?.length) continue; const mid = [n.x, n.h, n.z], flat = n.corners.every(c => c.h.every(h => Math.abs(h - n.h) < .03)), cuts = flat ? [1] : [.4, .55, .7, .85, 1];
  // Heights along the line from the middle to a point on the rim. On a street it is the street's own, beside it the kerb's
  const spoke = (x, z, kerb) => cuts.map(f => { const X = mix(n.x, x, f), Z = mix(n.z, z, f); return [X, f < 1 && street(X, Z) && hit.d <= 0 ? hit.h : kerb(f), Z]; });
  const rim = n.corners.flatMap((c, i) => {
    const { p, q, arc } = c, m = arc.length - 1, M = arc[m >> 1], far = a => Math.max(0, (M[0] - n.x) * a.dx + (M[1] - n.z) * a.dz), E = arc[m], S = n.corners[(i + 1) % n.corners.length].arc[0];
    const round = arc.map(([x, z], j) => { const t = j / m; return spoke(x, z, f => { const y = m < 3 ? n.h : (armY(p, far(p) * f) + armY(q, far(q) * f)) / 2; return t < .5 ? mix(armY(p, p.cut[1] * f), y, t * 2) : mix(y, armY(q, q.cut[0] * f), t * 2 - 1); }); });
    return flat ? round : [...round, ...[.25, .5, .75].map(u => { const x = mix(E[0], S[0], u), z = mix(E[1], S[1], u); return spoke(x, z, f => armY(q, Math.max(0, ((x - n.x) * q.dx + (z - n.z) * q.dz) * f))); })]; // across the mouth of the street
  });
  n.fan = rim.flatMap((a, i) => { const b = rim[(i + 1) % rim.length]; return cuts.flatMap((_, j) => j ? [[a[j - 1], a[j], b[j]], [a[j - 1], b[j], b[j - 1]]] : [[mid, a[0], b[0]]]); }); if (!n.bend) n.fan.forEach(T => patch(0, T));
}

/* ---------- the ground itself ---------- */
// Pieces of ground that must be flat, filled in by harbor.js and estates.js before the land is made: { x, z, w, d, a (angle), y, soft }
export const PADS = [], LOW = []; // LOW: points the ground may not rise above, [x, z, y]
const G = 2, field = (x0, z0, x1, z1) => { const nx = Math.round((x1 - x0) / G) + 1, nz = Math.round((z1 - z0) / G) + 1; return { x0, z0, x1, z1, nx, nz, h: new Float32Array(nx * nz) }; };
export const FIELDS = { harbor: field(-970, -640, -440, 240), estates: field(110, -610, 680, -180) };
function shape(F, line, base) {
  const { x0, z0, nx, nz, h } = F, N = nx * nz, near = new Float32Array(N).fill(1e9), wide = new Float32Array(N), land = new Uint8Array(N), held = new Uint8Array(N), want = new Float32Array(N), n = line.length;
  for (let j = 0; j < nz; j++) { const z = z0 + j * G + .01, xs = []; for (let i = 0; i < n; i++) { const a = line[i], b = line[(i + 1) % n]; if (a[1] > z !== b[1] > z) xs.push(a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } xs.sort((a, b) => a - b); for (let q = 0; q < xs.length; q += 2) for (let i = Math.max(0, Math.ceil((xs[q] - x0) / G)); i < nx && x0 + i * G <= xs[q + 1]; i++) land[j * nx + i] = 1; }
  const spread = (x, z, R, f) => { for (let j = Math.max(0, Math.ceil((z - R - z0) / G)); j < nz && z0 + j * G <= z + R; j++) for (let i = Math.max(0, Math.ceil((x - R - x0) / G)); i < nx && x0 + i * G <= x + R; i++) f(j * nx + i, x0 + i * G, z0 + j * G); };
  for (let i = 0; i < n; i++) for (const t of [0, .25, .5, .75]) { const a = line[i], b = line[(i + 1) % n], x = mix(a[0], b[0], t), z = mix(a[1], b[1], t), w = a[2]; spread(x, z, 30, (k, X, Z) => { const d = Math.hypot(X - x, Z - z); if (d < near[k]) { near[k] = d; wide[k] = w; } }); }
  for (let k = 0; k < N; k++) {
    const x = x0 + (k % nx) * G, z = z0 + (k / nx | 0) * G, w = wide[k], d = near[k], b = want[k] = base(x, z);
    if (land[k]) { h[k] = w < 1 || d >= w * 1.3 ? b : mix(-1.25, b, S(0, w * 1.3, d)); if (w >= 1 && d < w * 1.3) held[k] = 1; } else { h[k] = w < 1 || d > 24 ? DEEP : mix(-1.25, DEEP, S(0, 22, d)); held[k] = 1; }
  }
  // Streets, then flat ground for buildings
  const gap = new Float32Array(N).fill(1e9), level = (k, y, d) => { if (d < gap[k]) { gap[k] = d; h[k] = y; held[k] = 1; } };
  for (const e of EDGES) for (let i = 0; i < e.n - 1; i++) { const ax = e.x[i], az = e.z[i], dx = e.x[i + 1] - ax, dz = e.z[i + 1] - az, W = e.w + e.walk + 2.6; if (e.bridge && ax < -430) continue; if (Math.max(ax, ax + dx) < x0 - W || Math.min(ax, ax + dx) > F.x1 + W || az < z0 - W || az > F.z1 + W) continue; spread(ax + dx / 2, az + dz / 2, W + 2.5, (k, X, Z) => { const q = clamp(((X - ax) * dx + (Z - az) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(X - ax - dx * q, Z - az - dz * q); if (d < (e.wall && (e.walk || e.s[i] > e.cut.right[0] + 8 && e.s[i] < e.L - e.cut.right[1]) && (Z - az) * dx - (X - ax) * dz > 0 ? e.w + (e.walk ? e.walk - 2.9 : -1) : W) && land[k]) level(k, mix(e.h[i], e.h[i + 1], q) - .08, d - e.w - e.walk); }); }
  for (const k in NODES) { const n = NODES[k], R = n.end ? n.end + 4 : 0; if (R) spread(n.x, n.z, R, (q, X, Z) => { const d = Math.hypot(X - n.x, Z - n.z); if (d < R) level(q, n.h - .08, d - n.end - 1.7); }); }
  for (const p of PADS) { const s = Math.sin(p.a || 0), c = Math.cos(p.a || 0), R = Math.hypot(p.w, p.d) / 2 + 3; if (p.x < x0 - R || p.x > F.x1 + R || p.z < z0 - R || p.z > F.z1 + R) continue; spread(p.x, p.z, R, (k, X, Z) => { const dx = X - p.x, dz = Z - p.z, l = Math.abs(dx * c - dz * s) - p.w / 2, f = Math.abs(dx * s + dz * c) - p.d / 2, d = Math.max(l, f); if (d < 1.5 && land[k]) level(k, p.y - .06, 2.7 + Math.max(0, d)); }); }
  // Along a quay the ground is level with the street behind it, and where the city begins it is level with the city
  const side = EDGES.filter(e => !e.bridge && !e.crooked); for (let k = 0; k < N; k++) {
    const x = x0 + (k % nx) * G, z = z0 + (k / nx | 0) * G; if (x <= 344 && z >= -274 && x >= 110) { h[k] = -.02; held[k] = 1; continue; } if (!land[k] || held[k] || wide[k] >= 1 || near[k] > 17) continue;
    let b = 40 ** 2, y = null; for (const e of side) if (Math.hypot(e.x[e.n >> 1] - x, e.z[e.n >> 1] - z) < 90) for (let i = 0; i < e.n; i += 2) { const d = (e.x[i] - x) ** 2 + (e.z[i] - z) ** 2; if (d < b) { b = d; y = e.h[i]; } } if (y !== null) { h[k] = y - .02; held[k] = 1; }
  }
  // Everything in between settles into a smooth slope, like cloth pinned down by the streets
  const free = []; for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; if (!held[k]) free.push(k); }
  for (let t = 0; t < 70; t++) { const w = t < 60 ? 1.75 : 1; for (const k of free) h[k] += w * (((h[k - 1] + h[k + 1] + h[k - nx] + h[k + nx]) * .25 * .985 + want[k] * .015) - h[k]); }
  // The ground must stay below every road and drive, also where a bend folds back above itself
  const dip = (x, z, y) => { if (x < x0 || z < z0 || x >= F.x1 || z >= F.z1) return; const o = read(F, x, z) - y; if (o <= 0) return; const k = ((z - z0) / G | 0) * nx + ((x - x0) / G | 0); for (const i of [k, k + 1, k + nx, k + nx + 1]) h[i] -= o; }, q = [0, 0, 0, 0, 0];
  for (const e of EDGES) if (!e.bridge) for (let s = 0; s <= e.L; s += .8) { on(e, s, q); const W = e.w + e.walk + .4; for (let l = -W; l <= W; l += .8) dip(q[0] - q[4] * l, q[1] + q[3] * l, q[2] - .07); } for (const [x, z, y] of LOW) dip(x, z, y);
  for (const k in NODES) for (const c of NODES[k].corners || []) for (let j = 0; j < c.arc.length; j++) for (const u of j + 1 < c.arc.length ? [0, .33, .67] : [0]) { const [ax, az] = c.arc[j], [bx, bz] = c.arc[Math.min(j + 1, c.arc.length - 1)], n = c.n, X = mix(ax, bx, u) - n.x, Z = mix(az, bz, u) - n.z, H = mix(c.h[j], c.h[Math.min(j + 1, c.h.length - 1)], u), l = Math.hypot(X, Z); for (let d = 0; d < l + 1.2; d += .8) dip(n.x + X * d / l, n.z + Z * d / l, mix(n.h, H, Math.min(1, d / l)) - .1); }
  for (const k in NODES) for (const [a, b, c] of NODES[k].fan || []) for (const [u, v] of [[1, 0], [0, 1], [0, 0], [.33, .33]]) { const w = 1 - u - v; dip(a[0] * u + b[0] * v + c[0] * w, a[2] * u + b[2] * v + c[2] * w, a[1] * u + b[1] * v + c[1] * w - .1); }
  F.land = land; F.near = near; F.wide = wide;
}
let made = false;
export function makeLand() { if (made) return; made = true; shape(FIELDS.harbor, COASTS.harbor, harborBase); shape(FIELDS.estates, COASTS.estates, estateBase); }
const read = (F, x, z) => { const u = clamp((x - F.x0) / G, 0, F.nx - 1.001), v = clamp((z - F.z0) / G, 0, F.nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * F.nx + i, h = F.h, p = h[k], q = h[k + 1], r = h[k + F.nx], s = h[k + F.nx + 1]; return a + b < 1 ? p + (q - p) * a + (r - p) * b : s + (r - s) * (1 - a) + (q - s) * (1 - b); };
export const field2 = read;
// Things you can stand on that are not land: docks, gangways, decks and the leaves of the bridge. Each has a box around it and at(x, z), which gives a height or null
export const FLOORS = [], floors = new Map();
export function floor(o) { FLOORS.push(o); for (let a = Math.floor(o.x0 / CELL); a <= Math.floor(o.x1 / CELL); a++) for (let b = Math.floor(o.z0 / CELL); b <= Math.floor(o.z1 / CELL); b++) { const k = key(a, b); (floors.get(k) || floors.set(k, []).get(k)).push(o); } return o; }
export const inHarbor = (x, z) => x < stream(z) && x > -970 && z > -640, inEstates = (x, z) => x >= 110 && x <= 680 && z >= -610 && z < -180 && (z <= -274 || x >= 344);
// The height of the ground out here, or null where the old city or the Greenfield has the say
export function landHeight(x, z) {
  if (x > -298 && x < 283 && z > -262) return null; // the city, most of the time
  const f = floors.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (f) for (const o of f) if (x >= o.x0 && x <= o.x1 && z >= o.z0 && z <= o.z1) { const y = o.at(x, z); if (y !== null) return y; }
  const y = crossing(x, z); if (y !== null) return y; if (street(x, z) && !(Math.abs(x) < 296 && z > -260)) return hit.h + (hit.up = hit.walk ? KERB : 0);
  if (inField(x, z)) return 0; if (inHarbor(x, z)) return z > 240 || x < -440 && x > -970 ? z > 240 ? DEEP : read(FIELDS.harbor, x, z) : DEEP; if (inEstates(x, z)) return read(FIELDS.estates, x, z); return null;
}
