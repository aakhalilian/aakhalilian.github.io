// Vehicle bodywork. Cars are lofted: smooth cross-sections swept from tail to nose, with the glass
// cut from the same surface as the roof so everything lines up.
import * as THREE from '../lib/three.js';
import { mapPanes } from './glass.js';

// z runs from tail (-) to nose (+). cab = [rear glass base, rear glass top, windscreen top, windscreen base]
export const TYPES = {
  coupe: { name: 'Hotfix GT', top: 47, pow: 21, grip: 9.5, L: 4.45, W: 1.94, r: .35, wb: [-1.33, 1.36], c: .2, belt: .80, roof: 1.2, cab: [-1.75, -.75, .15, 1.12], deck: [[-2.2, .74], [-1.9, .86], [-1.2, .87], [0, .82], [1.1, .79], [1.8, .69], [2.2, .56]], wide: .05 },
  sedan: { name: 'Commuter LTS', top: 37, pow: 14, grip: 8.5, L: 4.6, W: 1.84, r: .34, wb: [-1.36, 1.4], c: .25, belt: .92, roof: 1.46, cab: [-1.72, -1.0, .32, 1.12], deck: [[-2.3, .82], [-2.0, .94], [-1.2, .95], [0, .92], [1.1, .92], [1.9, .86], [2.3, .74]] },
  hatch: { name: 'Patch', top: 34, pow: 13, grip: 9, L: 3.75, W: 1.76, r: .33, wb: [-1.18, 1.18], c: .26, belt: .93, roof: 1.52, cab: [-1.8, -1.42, .28, .98], deck: [[-1.87, .88], [-1.6, .94], [0, .93], [.95, .93], [1.5, .89], [1.87, .76]] },
  cab: { base: 'sedan', name: 'Taxi', paint: '#f7b91d', taxi: true },
  van: { name: 'Legacy Hauler', top: 30, pow: 10, grip: 7, L: 4.9, W: 1.98, r: .36, wb: [-1.5, 1.56], c: .3, belt: 1.12, roof: 2.12, cab: [-2.42, -2.3, 1.2, 1.95], deck: [[-2.45, 1.1], [-2, 1.13], [0, 1.12], [1.9, 1.1], [2.2, 1.03], [2.45, .88]], glassFrom: .35 },
  pickup: { name: 'Monolith', top: 34, pow: 14, grip: 7.5, L: 5.2, W: 2, r: .43, wb: [-1.55, 1.62], c: .42, belt: 1.12, roof: 1.82, cab: [-.72, -.5, .78, 1.38], deck: [[-2.6, 1.1], [-2.2, 1.14], [0, 1.12], [1.3, 1.12], [2.2, 1.08], [2.6, .97]], bed: true },
  box: { name: 'Container Truck', top: 27, pow: 9, grip: 7, L: 7.6, W: 2.35, r: .46, wb: [-2.1, 2.5], c: .5, belt: 1.45, roof: 2.5, cab: [1.5, 1.62, 2.75, 3.35], deck: [[1.35, 1.44], [2, 1.45], [3.2, 1.42], [3.6, 1.2], [3.8, .95]], from: 1.35, cargo: true, twin: true },
  bus: { name: 'Bus Factor 1', top: 25, pow: 7.5, grip: 7.5, L: 11, W: 2.55, r: .5, wb: [-3.1, 3.4], c: .36, roof: 3.05, bus: true, twin: true },
  // Proportions follow real cars of each kind; the designs are made up.
  crossover: { name: 'Cross Platform', top: 36, pow: 14, grip: 8.5, L: 4.42, W: 1.86, r: .36, wb: [-1.33, 1.37], c: .3, belt: 1.03, roof: 1.65, cab: [-2.1, -1.74, .28, 1.12], deck: [[-2.21, .99], [-1.9, 1.04], [0, 1.03], [1.1, 1.03], [1.85, .97], [2.21, .82]], pillars: [-1.3], face: 'led', rear: 'bar', rails: true },
  suv: { name: 'Full Stack', top: 36, pow: 14, grip: 8, L: 4.72, W: 1.92, r: .385, wb: [-1.38, 1.42], c: .32, belt: 1.09, roof: 1.74, cab: [-2.27, -2.02, .26, 1.1], deck: [[-2.36, 1.04], [-2, 1.1], [0, 1.09], [1.1, 1.1], [1.95, 1.05], [2.36, .9]], pillars: [-1.42], face: 'square', grille: 'big', rear: 'tall', rails: true, sq: .4 },
  bigsuv: { name: 'Monorepo XL', top: 35, pow: 13, grip: 7, L: 5.35, W: 2.05, r: .43, wb: [-1.55, 1.64], c: .38, belt: 1.2, roof: 1.93, cab: [-2.6, -2.46, .5, 1.2], deck: [[-2.67, 1.16], [-2.3, 1.21], [0, 1.2], [1.2, 1.21], [2.25, 1.17], [2.67, 1.03]], pillars: [-1.5], face: 'square', grille: 'chrome', rear: 'tall', rails: true, steps: true, sq: .75 },
  wagon: { name: 'Long Poller', top: 37, pow: 14, grip: 9, L: 4.64, W: 1.86, r: .34, wb: [-1.36, 1.42], c: .23, belt: .95, roof: 1.48, cab: [-2.22, -1.78, .3, 1.16], deck: [[-2.32, .9], [-2, .96], [0, .95], [1.15, .94], [1.95, .86], [2.32, .72]], pillars: [-1.3], rear: 'tall', rails: true },
  minivan: { name: 'The Dependencies', top: 33, pow: 12, grip: 7.5, L: 5.1, W: 1.99, r: .35, wb: [-1.5, 1.5], c: .24, belt: 1.05, roof: 1.77, cab: [-2.46, -2.22, .72, 1.78], deck: [[-2.55, 1], [-2.2, 1.06], [0, 1.05], [1.7, 1.02], [2.2, .92], [2.55, .74]], pillars: [-1.25], face: 'led', rear: 'tall' },
  muscle: { name: 'Force Push V8', top: 46, pow: 21, grip: 7.6, L: 4.8, W: 1.92, r: .365, wb: [-1.36, 1.38], c: .22, belt: .95, roof: 1.37, cab: [-1.78, -.78, -.08, .7], deck: [[-2.4, .9], [-2.1, 1], [-1.2, 1], [0, .95], [.8, .96], [1.9, .9], [2.4, .78]], wide: .06, face: 'twin', grille: 'wide', rear: 'bar', scoop: true, doors: 2, stripes: true },
  roadster: { name: 'Open Source', top: 42, pow: 17, grip: 10, L: 3.92, W: 1.74, r: .315, wb: [-1.12, 1.18], c: .18, belt: .82, roof: 1.2, cab: [-1.0, -.7, .1, .62], deck: [[-1.96, .74], [-1.7, .83], [-1, .85], [0, .8], [.7, .82], [1.5, .74], [1.96, .58]], wide: .05, face: 'slim', open: true, doors: 2 },
  offroad: { name: 'Hard Fork 4x4', top: 32, pow: 14, grip: 8, L: 4.3, W: 1.9, r: .44, wb: [-1.28, 1.32], c: .5, belt: 1.24, roof: 1.88, cab: [-2.02, -1.96, .32, .66], deck: [[-2.12, 1.2], [-1.9, 1.25], [0, 1.24], [.7, 1.24], [1.8, 1.21], [2.12, 1.1]], pillars: [-1.15], face: 'round', grille: 'bars', rear: 'tall', sq: 1, spare: true, rack: true, steps: true, tum: .08 },
  micro: { name: 'Micro Service', top: 29, pow: 12, grip: 9, L: 3.55, W: 1.64, r: .29, wb: [-1.12, 1.18], c: .22, belt: .92, roof: 1.5, cab: [-1.7, -1.3, .38, 1.12], deck: [[-1.77, .84], [-1.5, .92], [0, .92], [1.05, .9], [1.45, .82], [1.77, .64]], face: 'round', grille: 'none', doors: 2 },
  ev: { name: 'Serverless E', top: 45, pow: 21, grip: 9.5, L: 4.72, W: 1.86, r: .36, wb: [-1.42, 1.46], c: .2, belt: .9, roof: 1.44, cab: [-2.05, -.8, .3, 1.5], deck: [[-2.36, .86], [-2.1, .95], [-1, .92], [0, .9], [1.3, .88], [1.95, .78], [2.36, .58]], face: 'led', grille: 'none', rear: 'bar' },
  classic: { name: "Mainframe '59", top: 33, pow: 12, grip: 6.5, L: 5.2, W: 1.98, r: .36, wb: [-1.5, 1.55], c: .25, belt: .97, roof: 1.5, cab: [-1.62, -1.1, .22, .86], deck: [[-2.6, .9], [-2.3, .96], [-1.2, .97], [0, .96], [1, .98], [2.1, .95], [2.6, .78]], face: 'round', grille: 'chrome', rear: 'fin', chrome: true, two: '#f5eedc', whitewall: true, sq: .4 },
  police: { base: 'sedan', name: 'Code Police', paint: '#f4f4f2', police: true, top: 42, pow: 18, grille: 'wide' },
  crew: { name: 'Monolith Crew', top: 34, pow: 13, grip: 7, L: 5.85, W: 2.04, r: .45, wb: [-1.82, 1.92], c: .46, belt: 1.24, roof: 1.96, cab: [-.95, -.82, .98, 1.55], deck: [[-2.92, 1.2], [-2.5, 1.25], [0, 1.24], [1.5, 1.25], [2.5, 1.21], [2.92, 1.06]], pillars: [], face: 'square', grille: 'chrome', bed: true, steps: true, sq: .7 },
  parcel: { name: 'Packet Sender', top: 29, pow: 10, grip: 7, L: 5.9, W: 2.12, r: .38, wb: [-1.75, 1.95], c: .34, belt: 1.32, roof: 2.62, cab: [-2.88, -2.8, 1.75, 2.35], deck: [[-2.95, 1.3], [-2.4, 1.33], [0, 1.32], [2.3, 1.28], [2.7, 1.12], [2.95, .86]], glassFrom: 1.0, sq: .7, doors: 2, logo: ['PACKET EXPRESS', 'Best effort delivery'], colors: ['#2f6f8f', '#f1f0ec', '#c8572f', '#5d4a86'] },
  icecream: { base: 'parcel', name: 'Ice Cream Sandbox', paint: '#f6c6cf', colors: null, cone: true, logo: ['SOFTWARE SERVE', 'Served cold, 24/7'] },
  scooter: { name: 'Tab Scooter', top: 24, pow: 12, grip: 10, L: 1.8, W: .68, r: .235, wb: [-.6, .64], roof: 1.7, bike: true, lane: 3.1, cruise: 11 },
  moto: { name: 'Fast Forward 600', top: 54, pow: 25, grip: 10, L: 2.15, W: .78, r: .33, wb: [-.72, .74], roof: 1.62, bike: true, lane: 2.6 },
  bicycle: { name: 'Bicycle', top: 13, pow: 7, grip: 10, L: 1.75, W: .56, r: .34, wb: [-.52, .54], roof: 1.7, bike: true, quiet: true, lane: 4.75, cruise: 5.2 },
};
for (const k in TYPES) if (TYPES[k].base) TYPES[k] = { ...TYPES[TYPES[k].base], ...TYPES[k] };
// Weighted like real streets: mostly white, black, grey and silver, then blues, reds and greens.
const SHADES = [[11, '#f1f0ec'], [6, '#e4e2da'], [3, '#d9dcdc'], [9, '#181a1e'], [6, '#262b33'], [6, '#5b6168'], [5, '#7d848a'], [4, '#41474e'], [7, '#b5bcc1'], [3, '#24508f'], [3, '#2f74c0'], [2, '#1d3557'], [3, '#86b6d8'], [4, '#c12f25'], [2, '#d8402f'], [2, '#7c1d24'], [2, '#2f5d46'], [2, '#6f8f68'], [2, '#a9c7ae'], [2, '#2f8f8a'], [2, '#f2cf4a'], [2, '#e0702a'], [2, '#d3c4a3'], [1, '#6b4a35'], [1, '#5d4a86'], [1, '#e8a7a0']];
const TASTE = { muscle: ['#c12f25', '#e0702a', '#f2cf4a', '#181a1e', '#24508f', '#f1f0ec', '#2f5d46'], roadster: ['#c12f25', '#f1f0ec', '#2f74c0', '#2f5d46', '#f2cf4a', '#181a1e'], micro: ['#a9c7ae', '#f1e6c8', '#86b6d8', '#e8a7a0', '#f1f0ec', '#c12f25', '#f2cf4a'], classic: ['#7fc4bd', '#e8a7a0', '#86b6d8', '#c12f25', '#a9c7ae', '#262b33', '#f0d98c'], offroad: ['#6f8f68', '#d3c4a3', '#e0702a', '#181a1e', '#f2cf4a', '#5b6168', '#f1f0ec'], van: ['#f1f0ec', '#f1f0ec', '#e4e2da', '#7d848a', '#24508f'], bus: ['#2f8f78', '#d8513c', '#2f74c0'], box: ['#f1f0ec', '#2f74c0', '#c12f25', '#41474e'], scooter: ['#a9c7ae', '#c12f25', '#f1e6c8', '#86b6d8', '#181a1e'] };
const SUM = SHADES.reduce((a, b) => a + b[0], 0);
export function paintFor(type, r = Math.random) { const t = TYPES[type], own = t.colors || TASTE[type]; if (t.paint) return t.paint; if (own) return own[(r() * own.length) | 0]; let k = r() * SUM; for (const [w, c] of SHADES) if ((k -= w) < 0) return c; return '#f1f0ec'; }

/* ---------- small geometry kit ---------- */
const col = new THREE.Color();
function tint(g, hex) {
  if (g.index) g = g.toNonIndexed(); const n = g.attributes.position.count; if (!g.attributes.normal) g.computeVertexNormals(); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).fill(.004), 2));
  col.set(hex); const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
let lod = 0; // 0 close up, 1 down the street, 2 far away: how finely the shapes below are cut
const box = (w, h, d, x, y, z, hex, rx = 0) => tint(at(new THREE.BoxGeometry(w, h, d), x, y, z, rx), hex);
const ball = (w, h, d, x, y, z, hex) => tint(at(new THREE.SphereGeometry(1, [18, 8, 5][lod], [12, 5, 3][lod]).scale(w, h, d), x, y, z), hex);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function tube(a, b, r, hex, r2 = r) { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r2, r, d.length(), lod ? 4 : 9); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return tint(at(g, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), hex); }
const limb = (a, b, r, hex) => [tube(a, b, r, hex), ball(r, r, r, a.x, a.y, a.z, hex), ball(r, r, r, b.x, b.y, b.z, hex)];
function slab(w, h, d, rad, x, y, z, hex, seg = 3) { // rounded box
  if (lod) return tint(at(new THREE.BoxGeometry(w, h, d), x, y, z), hex);
  const s = new THREE.Shape(), W = w / 2 - rad, H = h / 2 - rad; s.absarc(W, H, rad, 0, Math.PI / 2); s.absarc(-W, H, rad, Math.PI / 2, Math.PI); s.absarc(-W, -H, rad, Math.PI, Math.PI * 1.5); s.absarc(W, -H, rad, Math.PI * 1.5, Math.PI * 2); const b = Math.min(rad * .7, .14);
  return tint(at(new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: seg, curveSegments: 5 }).translate(0, 0, -(d - b * 2) / 2), x, y, z), hex);
}
// Corners that are the same in every way are stored once, so the graphics card works each of them out once
function weld(g) {
  const A = Object.values(g.attributes), n = A[0].count, W = A.reduce((s, a) => s + a.itemSize, 0), F = new Float32Array(W), U = new Uint32Array(F.buffer), size = 1 << Math.ceil(Math.log2(n * 2 + 2)), slot = new Int32Array(size).fill(-1), all = new Uint32Array(n * W), index = new Uint32Array(n); let m = 0;
  for (let i = 0; i < n; i++) {
    let w = 0, h = 0; for (const a of A) for (let c = 0, k = a.itemSize, o = i * k; c < k; c++) F[w++] = a.array[o + c] + 0; for (let c = 0; c < W; c++) h = Math.imul(h ^ U[c], 0x5bd1e995) ^ h >>> 13;
    let s = (h >>> 0) % size; for (; slot[s] >= 0; s = (s + 1) % size) { const o = slot[s] * W; let c = 0; while (c < W && all[o + c] === U[c]) c++; if (c === W) break; } if (slot[s] < 0) { all.set(U, m * W); slot[s] = m++; } index[i] = slot[s];
  }
  const q = new THREE.BufferGeometry(), src = new Float32Array(all.buffer); let at = 0; for (const k in g.attributes) { const c = g.attributes[k].itemSize, a = new Float32Array(m * c); for (let i = 0; i < m; i++) for (let j = 0; j < c; j++) a[i * c + j] = src[i * W + at + j]; q.setAttribute(k, new THREE.BufferAttribute(a, c)); at += c; }
  q.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(index) : index, 1)); return q;
}
const merge = l => THREE.mergeGeometries(l.flat(3).map(g => { for (const k in g.attributes) if (!['position', 'normal', 'uv', 'color', 'rough', 'part', 'pane'].includes(k)) g.deleteAttribute(k); return g; }));
function curve(pts) { // smooth interpolation that never overshoots
  const n = pts.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0])); for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => { if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1]; let i = 0; while (x > pts[i + 1][0]) i++; const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * pts[i][1] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * pts[i + 1][1] + (b - a) * h * m[i + 1]; };
}
const section = (pts, n) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)), false, 'centripetal'); return Array.from({ length: n + 1 }, (_, i) => { const p = c.getPoint(i / n); return [Math.max(0, p.x), p.y]; }); };
// Join rows of points into a skin. pick(i, j) sends a face to 'paint' or 'glass'.
function skin(rows, uvAt, pick, flip = false) {
  const nI = rows.length, nJ = rows[0].length, pos = [], uv = [], sets = { paint: [], glass: [] }; rows.forEach((r, i) => r.forEach((p, j) => { pos.push(...p); uv.push(...uvAt(i, j, p)); }));
  for (let i = 0; i < nI - 1; i++) for (let j = 0; j < nJ - 1; j++) { const k = i * nJ + j; sets[pick(i, j)].push(...(flip ? [k, k + nJ, k + 1, k + 1, k + nJ, k + nJ + 1] : [k, k + 1, k + nJ, k + 1, k + nJ + 1, k + nJ])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex([...sets.paint, ...sets.glass]); g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.length).fill(1), 3));
  const out = {}; for (const k in sets) if (sets[k].length) { const q = g.clone(); q.setIndex(sets[k]); out[k] = q.toNonIndexed(); } return out;
}

function loft(t, lo) {
  const sq = t.sq || 0;
  const a = t.from ?? -t.L / 2, b = t.L / 2, mid = (a + b) / 2, half = (b - a) / 2, deck = curve(t.deck), W = t.W / 2, parts = { paint: [], glass: [] }, endf = z => { const s = Math.abs((z - mid) / half); return 1 - .2 * (1 - sq * .8) * Math.pow(s, 9) - .03 * (1 - sq) * s * s; };
  const flare = z => (t.wide || .025) * t.wb.reduce((m, w) => Math.max(m, Math.exp(-Math.pow((z - w) / .55, 2))), 0), half_w = z => W * endf(z) - .04 + flare(z);
  const N = [46, 15, 9][lo], rows = []; for (let i = 0; i <= N; i++) {
    const s = i / N * 2 - 1, z = mid + half * (1.32 * s - .32 * s * s * s), w = half_w(z), top = deck(z), bot = t.c + .12 * Math.pow(Math.abs(s), 10), h = top - bot;
    const sec = section([[0, bot], [w * .82, bot], [w * .965, bot + h * .1], [w, bot + h * .5], [w * .975, top - h * .16], [w * .87, top - .012], [w * .5, top + .022], [0, top + .035]], [20, 8, 5][lo]); rows.push([...sec.slice(1).reverse().map(([x, y]) => [-x, y, z]), ...sec.map(([x, y]) => [x, y, z])]);
  }
  const cap = (r, z) => { const cy = r.reduce((q, p) => q + p[1], 0) / r.length; return r.map(p => [p[0] * .86, cy + (p[1] - cy) * .8, z]); }, pt = (r, z) => { const cy = r.reduce((q, p) => q + p[1], 0) / r.length; return r.map(() => [0, cy, z]); };
  const all = [pt(rows[0], a - .05), cap(rows[0], a - .045), ...rows, cap(rows[N], b + .045), pt(rows[N], b + .05)], J = rows[0].length - 1;
  const body = skin(all, (i, j, p) => [(p[2] - a) / (b - a), sideV(j, J)], () => 'paint'); parts.paint.push(body.paint);
  if (t.cab && !t.open) {
    const [r0, r1, f1, f0] = t.cab, m = (r1 + f1) / 2, line = curve([[r0, t.belt - .05], [r1 - (r1 - r0) * .45, t.belt + (t.roof - t.belt) * .62], [r1, t.roof - .06], [m, t.roof], [f1, t.roof - .045], [f1 + (f0 - f1) * .5, t.belt + (t.roof - t.belt) * .55], [f0, t.belt - .05]]), gr = [], M = [40, 20, 14][lo], posts = [...(t.glassFrom || t.cargo || t.bed && !t.pillars ? [] : [(r1 + f1) / 2 - .08 + (t.pillars?.length ? .22 : 0)]), ...(t.pillars || [])], pw = lo ? .075 : .05;
    for (let i = 0; i <= M; i++) {
      const z = r0 + (f0 - r0) * i / M, y = line(z), wb = half_w(z) * (t.glassFrom || t.cargo ? .95 : .885), hf = Math.max(0, (y - t.belt) / (t.roof - t.belt)), wt = wb * (1 - hf * (t.tum ?? (t.glassFrom || t.cargo ? .1 : .23 - sq * .08))), base = Math.min(deck(z) - .02, y - .01);
      const sec = section([[wb, base], [wb + (wt - wb) * .5 + .012, base + (y - base) * .5], [wt, y - (y - base) * .13], [wt * .93, y - .012], [wt * .5, y + .014], [0, y + .022]], 14).reverse(); gr.push([...sec.map(([x, yy]) => [-x, yy, z]).reverse(), ...sec.slice(1).map(([x, yy]) => [x, yy, z])]);
    }
    const J2 = gr[0].length - 1, zAt = i => r0 + (f0 - r0) * (i + .5) / M, upright = r1 - r0 < .5;
    const top = skin(gr, () => [.004, .004], (i, j) => {
      const z = zAt(i), k = Math.min(j, J2 - 1 - j), side = k < 9, y = line(z), slopeF = z > f1 + .02, slopeR = z < r1 - .02;
      if (!side) return slopeF || slopeR && !t.glassFrom ? 'glass' : 'paint'; if (k < 1 || k > 7) return 'paint'; // sill and roof rail
      if (t.glassFrom && z < t.glassFrom) return 'paint'; if (posts.some(q => Math.abs(z - q) < pw)) return 'paint'; const h = (y - t.belt) / (t.roof - t.belt); return z > r0 + (r1 - r0) * (upright ? .75 : .55) + (upright ? .08 : 0) && z < f0 - (f0 - f1) * .42 && h > .4 ? 'glass' : 'paint';
    }, true);
    if (t.two && top.paint) { parts.roof = [tint(top.paint, t.two)]; delete top.paint; }
    for (const k in top) parts[k].push(top[k]);
  }
  return parts;
}
function sideV(j, J) { return Math.abs(j / J * 2 - 1); } // 1 along the bonnet, 0 underneath

// Panel gaps, handles and stripes, drawn flat and wrapped round the body
function panels(type, t) {
  const c = document.createElement('canvas'), q = type === 'coupe' ? 1 : .5; c.width = 1024 * q; c.height = 512 * q; const g = c.getContext('2d'); g.scale(q, q); g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 512); const X = z => (z + t.L / 2) / t.L * 1024, Y = v => (1 - v) * 512; if (!t.cab || t.from !== undefined) return new THREE.CanvasTexture(c);
  if (t.police) { g.fillStyle = '#15181d'; const [r0, , , f0] = t.cab; g.fillRect(0, 0, X(r0 + .3), 512); g.fillRect(X(f0 - .1), 0, 1024, 512); g.fillStyle = '#1d3557'; g.font = '900 54px Overpass, sans-serif'; }
  if (t.stripes) { g.fillStyle = 'rgba(20,22,26,.9)'; g.fillRect(0, Y(1), 1024, 26); g.clearRect(0, Y(1), 1024, 5); g.fillStyle = '#fff'; g.fillRect(0, Y(1), 1024, 5); }
  g.strokeStyle = 'rgba(12,16,24,.8)'; g.lineWidth = 3.2; g.lineJoin = 'round'; const [r0, r1, f1, f0] = t.cab, door = (a, b) => { g.beginPath(); g.moveTo(X(a), Y(.70)); g.lineTo(X(a), Y(.34)); g.quadraticCurveTo(X(a), Y(.2), X(a) + 18, Y(.2)); g.lineTo(X(b) - 10, Y(.2)); g.quadraticCurveTo(X(b), Y(.2), X(b), Y(.34)); g.lineTo(X(b), Y(.70)); g.stroke(); g.fillStyle = 'rgba(20,24,32,.75)'; g.beginPath(); g.roundRect(X(a) + 12, Y(.62), 34, 7, 3); g.fill(); };
  const m = (r1 + f1) / 2 - .08; if (['coupe', 'van', 'pickup'].includes(type) || t.doors === 2) door(type === 'pickup' ? r0 + .08 : Math.max(r0 + .1, f1 - 1.05), f0 - .12); else { door(m, f0 - .12); door(Math.max(r0 + .3, t.wb[0] + .35), m - .03); }
  if (t.taxi) for (let i = 0; i < 46; i++) for (let k = 0; k < 2; k++) if ((i + k) % 2) { g.fillStyle = '#16181c'; g.fillRect(X(-1.1) + i * 12, Y(.5) + k * 9, 12, 9); }
  g.beginPath(); g.moveTo(X(f0 - .02), Y(.76)); g.lineTo(X(t.L / 2 - .3), Y(.79)); g.stroke(); g.beginPath(); g.moveTo(X(r0 + .02), Y(.77)); g.lineTo(X(-t.L / 2 + .2), Y(.79)); g.stroke(); g.fillStyle = 'rgba(12,16,24,.8)'; g.fillRect(X(t.L / 2 - .32), Y(1), 3, 512 * .22);
  const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x;
}
function sideArt(lines, bg, fg) { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 1024, 512); g.fillStyle = fg; g.textAlign = 'center'; lines.forEach(([t, y, s]) => { g.font = `900 ${s}px Overpass, sans-serif`; g.fillText(t, 512, y); }); g.fillRect(0, 452, 1024, 26); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; }

function wheel(r, w, bikes, lo, white) {
  const T = '#17181b', out = []; if (bikes) {
    const thin = bikes === 'bicycle', q = thin ? .022 : .062; out.push(tint(new THREE.TorusGeometry(r - q, q, 8, 30).rotateY(Math.PI / 2), T), tint(new THREE.TorusGeometry(r - q * 2.1, q * .42, 6, 28).rotateY(Math.PI / 2), '#c4cad0')); const n = thin ? 14 : 5; for (let i = 0; i < n; i++) out.push(tint(new THREE.BoxGeometry(thin ? .006 : .05, r - q * 2, thin ? .006 : .045).translate(0, (r - q * 2) / 2, 0).rotateX(i / n * 6.283), '#c4cad0')); out.push(tint(new THREE.CylinderGeometry(thin ? .03 : .06, thin ? .03 : .06, .12, 10).rotateZ(Math.PI / 2), '#7d858c')); return merge(out);
  }
  if (lo) return merge([tint(new THREE.CylinderGeometry(r, r, w, lo > 1 ? 8 : 12).rotateZ(Math.PI / 2), T), tint(new THREE.CylinderGeometry(r * .62, r * .62, w + .02, lo > 1 ? 5 : 10).rotateZ(Math.PI / 2), '#b9c0c6')]);
  if (white) for (const s of [-1, 1]) out.push(tint(at(new THREE.TorusGeometry(r * .78, r * .07, 6, 26), s * w * .47, 0, 0, 0, Math.PI / 2), '#f2efe6'));
  const p = [[r * .62, -w / 2], [r * .9, -w / 2], [r * .98, -w * .4], [r, -w * .2], [r, w * .2], [r * .98, w * .4], [r * .9, w / 2], [r * .62, w / 2]].map(([x, y]) => new THREE.Vector2(x, y)); out.push(tint(new THREE.LatheGeometry(p, 30).rotateZ(Math.PI / 2), T));
  for (const s of [-1, 1]) { out.push(tint(at(new THREE.TorusGeometry(r * .64, r * .05, 6, 28), s * w * .47, 0, 0, 0, Math.PI / 2), '#dfe4e8')); for (let i = 0; i < 5; i++) for (const q of [-.16, .16]) out.push(tint(at(new THREE.BoxGeometry(.03, r * .62, r * .1).translate(0, r * .32, 0), s * w * .42, 0, 0, i / 5 * 6.283 + q), '#cdd4da')); out.push(tint(at(new THREE.CylinderGeometry(r * .15, r * .15, .04, 12).rotateZ(Math.PI / 2), s * w * .46, 0, 0), '#aeb6bd')); }
  out.push(tint(new THREE.CylinderGeometry(r * .62, r * .62, w * .4, 22).rotateZ(Math.PI / 2), '#2a2e33')); return merge(out);
}

/* ---------- riders ---------- */
const leg = me => me ? '#2c3a55' : '#3a3f4a';
// The moving parts of someone cycling: legs hang from the hip and follow the pedals
let pedals; export const PEDAL = { x: .1, y: .32, z: -.02, arm: .165, hip: [.98, -.24], thigh: .43, shin: .42 };
export const pedalParts = () => pedals ||= {
  crank: merge([tube(V(.06, 0, 0), V(.06, PEDAL.arm, 0), .012, '#cdd4da'), box(.1, .02, .07, .11, PEDAL.arm, 0, '#15181c'), tube(V(-.06, 0, 0), V(-.06, -PEDAL.arm, 0), .012, '#cdd4da'), box(.1, .02, .07, -.11, -PEDAL.arm, 0, '#15181c')]),
  legs: [false, true].map(me => ({ thigh: merge(limb(V(0, 0, 0), V(0, PEDAL.thigh, 0), .082, leg(me))), shin: merge(limb(V(0, 0, 0), V(0, PEDAL.shin, 0), .06, leg(me))), shoe: merge([box(.1, .08, .25, 0, 0, .04, '#f2f2ee')]) })),
};
const riders = {};
export function rider(kind, me) {
  const shirt = (Math.random() * 3) | 0; return riders[kind + (me ? 'me' : shirt)] ||= dressed(kind, me, shirt);
}
function dressed(kind, me, shirt) {
  const top = me ? '#f0a51e' : ['#d8513c', '#3f8fd0', '#6d9a5b'][shirt], jeans = leg(me), skin = '#c98f68', b = kind === 'bicycle', sc = kind === 'scooter', hip = V(0, b ? .98 : sc ? .82 : .84, b ? -.24 : sc ? -.34 : -.3), neck = V(0, b ? 1.46 : sc ? 1.36 : 1.32, sc ? -.24 : .06), g = [];
  g.push(...limb(hip, neck, .15, top), ball(.125, .14, .13, 0, neck.y + .2, neck.z + .07, skin)); if (kind !== 'bicycle') g.push(ball(.155, .165, .175, 0, neck.y + .23, neck.z + .06, me ? '#f4f1ea' : '#22262c'), ball(.128, .06, .07, 0, neck.y + .23, neck.z + .18, '#0e1116')); else g.push(ball(.145, .09, .17, 0, neck.y + .3, neck.z + .05, me ? '#1d1613' : '#f0f0ea'));
  if (b) { for (const s of [-1, 1]) g.push(ball(.022, .017, .01, s * .045, neck.y + .21, neck.z + .183, '#fbfaf6'), ball(.011, .015, .008, s * .044, neck.y + .209, neck.z + .192, '#2a1c14')); g.push(ball(.015, .024, .02, 0, neck.y + .18, neck.z + .195, '#b98260'), ball(.028, .006, .009, 0, neck.y + .125, neck.z + .175, '#9a5a4c')); }
  for (const s of [-1, 1]) { const sh = V(s * .19, neck.y - .04, neck.z), el = V(s * .27, neck.y - .28, neck.z + .2), ha = V(s * (b ? .24 : .3), b ? 1.05 : .98, b ? .4 : sc ? .36 : .42), h = V(s * .1, hip.y, hip.z), k = V(s * .15, b ? .72 + s * .08 : .72, b ? .1 : .1), f = V(s * .13, b ? .32 + s * .12 : sc ? .32 : .34, b ? .02 : sc ? .14 : -.12); g.push(...limb(sh, el, .055, top), ...limb(el, ha, .045, skin)); if (!b) g.push(...limb(h, k, .085, jeans), ...limb(k, f, .065, jeans), box(.1, .08, .25, f.x, f.y - .05, f.z + .05, '#f2f2ee')); } return weld(merge(g));
}

/* ---------- whole vehicles ---------- */
const cache = {}, GLASS = '#1a2b38';
const put = (g, name, v) => { g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1)); return g; };
// lo = the light version used in the distance and for shadows of far cars
export function model(type, lo = 0) { const was = lod; try { lod = lo; return build(type, lo); } finally { lod = was; } }
function build(type, lo) {
  const key = type + lo; if (cache[key]) return cache[key]; const t = TYPES[type], l = t.L / 2, w = t.W / 2, D = '#15181c', S = '#cdd4da', m = { paint: [], glass: [], trim: [], head: [], tail: [], extra: [] };
  if (type === 'scooter') {
    m.paint.push(ball(.17, .2, .36, 0, .56, -.44, '#fff'), slab(.34, .07, .5, .03, 0, .3, .06, '#fff'), tint(at(new THREE.BoxGeometry(.38, .62, .05), 0, .62, .38, -.22), '#fff'), ball(.09, .07, .22, 0, .42, .64, '#fff'), slab(.4, .34, .34, .05, 0, 1.0, -.78, '#fff')); m.trim.push(ball(.14, .06, .34, 0, .78, -.36, '#4a3024'), tube(V(0, .28, -.2), V(0, .24, -.6), .05, D)); m.fork = merge([tube(V(0, .24, .64), V(0, 1.0, .38), .03, S), tube(V(-.31, 1.02, .34), V(.31, 1.02, .34), .018, D), ball(.045, .03, .02, .33, 1.16, .34, D), ball(.045, .03, .02, -.33, 1.16, .34, D)]); m.head.push(ball(.07, .07, .04, 0, .95, .44, '#fff')); m.tail.push(box(.12, .05, .04, 0, .66, -.82, '#fff'));
  } else if (type === 'moto') {
    m.paint.push(ball(.15, .15, .3, 0, .86, .12, '#fff'), ball(.13, .19, .2, 0, .84, .55, '#fff'), tint(at(new THREE.SphereGeometry(1, 14, 10).scale(.1, .09, .3), 0, .92, -.66, .35), '#fff'), tint(new THREE.TorusGeometry(.36, .05, 6, 14, 1.7).rotateY(-Math.PI / 2).rotateX(-.5).translate(0, .34, .74), '#fff'));
    m.trim.push(ball(.13, .06, .34, 0, .87, -.32, '#22201f'), box(.26, .3, .36, 0, .5, .02, '#565d64'), box(.3, .1, .3, 0, .62, .05, '#8b939a'), tube(V(.14, .42, .1), V(.17, .42, -.75), .055, S, .07), tube(V(0, .7, .3), V(0, .45, -.55), .05, D), tube(V(.09, .34, -.72), V(.09, .5, -.1), .035, D), tube(V(-.09, .34, -.72), V(-.09, .5, -.1), .035, D)); m.fork = merge([tube(V(.1, .33, .76), V(.1, .96, .46), .032, S), tube(V(-.1, .33, .76), V(-.1, .96, .46), .032, S), tube(V(-.34, 1.0, .38), V(.34, 1.0, .38), .02, D), ball(.05, .03, .03, .36, 1.13, .4, D), ball(.05, .03, .03, -.36, 1.13, .4, D)]); m.head.push(ball(.09, .075, .05, 0, .87, .73, '#fff')); m.tail.push(box(.16, .05, .05, 0, .93, -.95, '#fff'));
  } else if (type === 'bicycle') {
    const P = '#fff', a = V(0, .34, -.52), s = V(0, .9, -.2), h = V(0, .86, .36), b = V(0, .32, -.02); m.paint.push(tube(b, s, .02, P), tube(s, h, .02, P), tube(b, h, .024, P), tube(V(.05, .34, -.52), s, .012, P), tube(V(-.05, .34, -.52), s, .012, P), tube(V(.05, .34, -.52), b, .013, P), tube(V(-.05, .34, -.52), b, .013, P));
    m.trim.push(ball(.075, .035, .14, 0, .96, -.23, '#2a211c'), tint(at(new THREE.TorusGeometry(.09, .012, 6, 18), .05, .32, -.02, 0, Math.PI / 2), S), box(.24, .18, .22, 0, .93, .62, '#a87c4a')); m.fork = merge([tube(V(.045, .34, .54), V(.02, .84, .37), .015, S), tube(V(-.045, .34, .54), V(-.02, .84, .37), .015, S), tube(V(0, .84, .37), V(0, 1.02, .33), .016, S), tube(V(-.26, 1.04, .36), V(.26, 1.04, .36), .014, D)]); m.head.push(ball(.035, .035, .03, 0, .92, .76, '#fff')); m.tail.push(ball(.03, .03, .02, 0, .8, -.3, '#fff'));
  } else if (t.bus) {
    m.paint.push(slab(t.W, 1.2, t.L, .2, 0, .96, 0, '#fff')); m.extra.push(slab(t.W - .02, 1.62, t.L - .06, .3, 0, 2.24, 0, '#f7f0dc')); m.trim.push(box(t.W - .2, .3, t.L - .4, 0, .42, 0, D), box(t.W + .015, .07, t.L - .3, 0, 1.55, 0, '#f7f0dc'), slab(1.6, .22, 2.4, .08, 0, 3.12, -2.4, '#dcd6c4'), slab(1.5, .2, 1.8, .08, 0, 3.12, 2, '#dcd6c4'));
    for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) if (!(s < 0 && (i === 6 || i === 3))) m.glass.push(slab(.04, .92, 1.22, .015, s * (w - .005), 2.14, -4.4 + i * 1.42, '#fff')); if (s < 0) for (const z of [-.14, 4.12]) { m.glass.push(slab(.05, 1.9, .5, .02, s * (w - .002), 1.62, z - .28, '#fff'), slab(.05, 1.9, .5, .02, s * (w - .002), 1.62, z + .28, '#fff')); } m.trim.push(box(.05, .34, .24, s * (w + .2), 2.25, l - .1, D), box(.3, .05, .05, s * (w + .08), 2.45, l - .1, D)); m.head.push(ball(.15, .15, .06, s * .92, .82, l + .0, '#fff')); m.tail.push(box(.16, .42, .06, s * 1.06, 1.15, -l + .0, '#fff')); }
    m.glass.push(slab(2.2, 1.2, .07, .03, 0, 2.02, l - .02, '#fff'), slab(1.9, .8, .07, .03, 0, 2.25, -l + .02, '#fff')); m.trim.push(box(2.0, .3, .06, 0, 2.82, l - .015, '#101216'), box(2.2, .2, .12, 0, .5, l, D), box(2.2, .2, .12, 0, .5, -l, D)); m.sign = [1.9, .26, 0, 2.82, l + .02];
  } else {
    const p = loft(t, lo); m.paint.push(...p.paint); m.glass.push(...p.glass); if (p.roof) m.extra.push(...p.roof); const deck = curve(t.deck), n = deck(l - .15), q = deck(-l + .12), front = l + .01, C = t.chrome ? '#dfe4e8' : D;
    m.trim.push(box(t.W - .62, t.r * 1.1, t.L - 1.1, 0, t.r + t.c * .4, 0, '#0d0f12'), slab(t.W * .84, t.chrome ? .16 : .12, .14, .05, 0, t.c + .13, front - .02, C, lo ? 1 : 3)); if (t.from === undefined) m.trim.push(slab(t.W * .84, .15, .14, .05, 0, t.c + .15, -front + .02, C, lo ? 1 : 3), box(.48, .13, .04, 0, q - (t.rear === 'bar' ? .34 : .27), -front - .03, '#f2eedd'));
    // the face: grille and lights are what tell one car from the next
    const gr = t.grille || 'slot', gy = n - .27, gh = { slot: .17, big: .34, chrome: .36, bars: .3, wide: .2, none: 0 }[gr]; if (gh) m.trim.push(slab(t.W * (gr === 'big' || gr === 'chrome' ? .56 : gr === 'wide' ? .8 : gr === 'bars' ? .5 : .62), gh, .09, .04, 0, gy - (gh - .17) / 2, front, D, lo ? 1 : 3));
    if (!lo && gr === 'chrome') { for (let k = 0; k < 3; k++) m.trim.push(box(t.W * .53, .035, .04, 0, gy + .06 - k * .11, front + .045, '#dfe4e8')); m.trim.push(slab(t.W * .6, .035, .1, .015, 0, gy + .085, front + .01, '#dfe4e8', 1)); } if (!lo && gr === 'bars') for (let k = -2; k <= 2; k++) m.trim.push(box(.05, .24, .04, k * .15, gy - .07, front + .045, '#aeb6bd'));
    if (!lo) for (const z of t.wb) for (const s of [-1, 1]) if (t.from === undefined || z > t.from) m.trim.push(tint(at(new THREE.TorusGeometry(t.r + .075, t.sq > .9 ? .05 : .028, 6, 22, Math.PI), s * (w - .035 + (t.wide || .02) * .7), t.r, z, 0, Math.PI / 2), D));
    const face = t.face || (type === 'coupe' ? 'slim' : 'oval'), rear = t.rear || (type === 'coupe' ? 'slim' : t.glassFrom || t.bed ? 'tall' : 'wide');
    for (const s of [-1, 1]) {
      const hx = s * w * .66;
      if (face === 'slim') { m.head.push(slab(.42, .07, .1, .03, hx, n - .09, front - .1, '#fff', 1)); m.trim.push(slab(.48, .12, .1, .04, hx, n - .09, front - .125, D, 1)); }
      else if (face === 'led') { m.head.push(slab(.46, .055, .1, .02, hx, n - .12, front - .035, '#fff', 1)); m.trim.push(slab(.5, .1, .1, .03, hx, n - .13, front - .055, D, 1), ball(.07, .05, .03, hx * 1.02, t.c + .3, front - .02, '#dfe6ea')); }
      else if (face === 'square') { m.head.push(slab(.36, .17, .09, .03, s * w * .7, n - .2, front - .02, '#fff', 1)); m.trim.push(slab(.42, .23, .09, .04, s * w * .7, n - .2, front - .035, '#8d959c', 1)); }
      else if (face === 'twin') for (const o of [.52, .76]) { m.head.push(ball(.08, .08, .05, s * w * o, n - .2, front + .025, '#fff')); }
      else if (face === 'round') { m.head.push(ball(.125, .125, .07, hx, n - .17, front - .02, '#fff')); m.trim.push(ball(.155, .155, .06, hx, n - .17, front - .035, t.chrome ? '#dfe4e8' : '#aeb6bd')); }
      else { m.head.push(ball(.17, .115, .07, hx, n - .16, front - .045, '#fff')); m.trim.push(ball(.2, .145, .06, hx, n - .16, front - .055, '#aeb6bd')); }
      if (t.from === undefined) {
        if (rear === 'slim') m.tail.push(slab(.62, .075, .06, .03, s * .5, q - .12, -front + .01, '#fff', 1)); else if (rear === 'tall') m.tail.push(slab(.15, .36, .07, .04, s * w * .76, q - .2, -front + .01, '#fff', 1)); else if (rear === 'bar') m.tail.push(slab(w * .86, .075, .07, .02, s * w * .43, q - .13, -front + .01, '#fff', 1));
        else if (rear === 'fin') { m.tail.push(ball(.06, .1, .08, s * w * .74, q - .02, -front + .05, '#fff')); m.paint.push(tint(at(new THREE.ConeGeometry(.09, 1.3, 6).rotateX(-Math.PI / 2 - .07), s * w * .76, q + .06, -l + .72), '#fff')); } else m.tail.push(slab(.36, .14, .07, .04, s * w * .72, q - .2, -front + .01, '#fff', 1));
      }
      const f0 = t.cab[3], mx = s * (w + .07), my = t.belt + .1, big = t.cargo || t.glassFrom ? 1.6 : 1; if (!lo) m.paint.push(ball(.095, .07 * big, .06, mx, my, f0 - .42, '#fff')); m.trim.push(lo ? box(.17, .12 * big, .1, mx - s * .02, my - .06 * big, f0 - .42, D) : ball(.07, .052 * big, .03, mx, my, f0 - .46, '#9fb4c4')); if (!lo) m.trim.push(box(.16, .03, .04, s * (w - .04), my - .04, f0 - .42, D));
      if (t.rails) m.trim.push(slab(.045, .045, t.cab[2] - t.cab[1] - .1, .015, s * w * .62, t.roof + .045, (t.cab[2] + t.cab[1]) / 2, '#8d959c', 1)); if (t.steps) m.trim.push(slab(.2, .07, t.wb[1] - t.wb[0] - t.r * 2.5, .03, s * (w - .02), t.c + .02, (t.wb[0] + t.wb[1]) / 2, D, 1)); if (t.chrome && !lo) m.trim.push(box(.02, .035, t.L - 1.1, s * (w + .012), t.belt - .3, 0, '#dfe4e8'));
    }
    if (type === 'coupe') { m.paint.push(slab(1.62, .045, .3, .02, 0, 1.08, -2.02, '#fff')); for (const s of [-1, 1]) m.trim.push(box(.045, .24, .16, s * .58, .96, -2.0, D), tube(V(s * .5, .3, -2.1), V(s * .5, .3, -2.3), .05, S)); }
    if (t.scoop) { m.trim.push(slab(.62, .09, .7, .035, 0, t.belt + .05, 1.45, '#1b1e22', 1)); for (const s of [-1, 1]) m.trim.push(tube(V(s * .55, .27, -2.25), V(s * .55, .27, -2.48), .05, S)); m.paint.push(slab(1.5, .04, .22, .015, 0, 1.07, -2.28, '#fff', 1)); }
    if (t.open) { // windscreen, cockpit, two seats and roll hoops
      m.trim.push(slab(t.W * .74, .06, 1.35, .03, 0, .84, -.16, '#1a1614', 1), tint(at(new THREE.BoxGeometry(t.W * .74, .035, .04), 0, 1.215, .2), D)); m.glass.push(tint(at(new THREE.BoxGeometry(t.W * .74, .46, .025), 0, 1.02, .4, -.72), '#fff')); for (const s of [-1, 1]) m.trim.push(slab(.46, .5, .16, .06, s * .34, 1.02, -.52, '#8a4b32', 1), slab(.46, .12, .5, .05, s * .34, .86, -.26, '#8a4b32', 1), tint(at(new THREE.TorusGeometry(.17, .025, 6, 14, Math.PI), s * .34, 1.12, -.72), '#cdd4da')); m.trim.push(tint(at(new THREE.TorusGeometry(.17, .018, 6, 16), -.34, .98, .16, -.5), D));
    }
    if (t.spare) m.trim.push(tint(at(new THREE.CylinderGeometry(.4, .4, .22, 18).rotateX(Math.PI / 2), .1, 1.05, -l - .12), '#17181b'), tint(at(new THREE.CylinderGeometry(.22, .22, .24, 14).rotateX(Math.PI / 2), .1, 1.05, -l - .12), '#9aa2a8'));
    if (t.rack) { for (let k = 0; k < 5; k++) m.trim.push(box(1.4, .04, .05, 0, t.roof + .1, -1.6 + k * .42, D)); for (const s of [-1, 1]) m.trim.push(box(.05, .1, 1.85, s * .7, t.roof + .06, -.78, D)); if (!lo) for (const o of [-.45, -.15, .15, .45]) m.head.push(ball(.07, .07, .04, o, t.roof + .13, .3, '#fff')); }
    if (t.taxi) m.extra.push(slab(.74, .2, .26, .05, 0, t.roof + .12, -.3, '#fff3c4', 1)); if (t.police) m.extra.push(slab(.58, .12, .26, .04, .32, t.roof + .09, -.25, '#2f5fd8', 1), slab(.58, .12, .26, .04, -.32, t.roof + .09, -.25, '#d8322a', 1), box(.2, .1, .24, 0, t.roof + .03, -.25, '#e8e8e4'));
    if (t.bed) { const a = t.cab[0] - .18, b0 = -l + .14, top = t.deck[1][1] + .03; m.trim.push(slab(t.W - .22, .06, a - b0, .02, 0, top, (a + b0) / 2, '#23272c', 1)); if (type === 'pickup') { for (const s of [-1, 1]) m.trim.push(tube(V(s * .75, 1.12, -.86), V(s * .7, 1.8, -.72), .035, D)); m.trim.push(tube(V(-.7, 1.8, -.72), V(.7, 1.8, -.72), .035, D)); } }
    if (type === 'van' || t.logo) m.trim.push(box(.03, .05, t.L * .47, w - .02, t.belt + .38, -t.L * .19, '#8b949b'), box(.03, .05, t.L * .47, -w + .02, t.belt + .38, -t.L * .19, '#8b949b')); if (t.logo) m.art = [3.2, 1, w * .968, t.belt + .82, -.95];
    if (t.cone) { m.extra.push(tint(at(new THREE.ConeGeometry(.34, 1.0, 12).rotateX(Math.PI), 0, t.roof + .55, .7), '#d9a25a'), ball(.38, .34, .38, 0, t.roof + 1.16, .7, '#fff6ee'), ball(.27, .25, .27, 0, t.roof + 1.45, .7, '#f3a6b8'), ball(.07, .07, .07, 0, t.roof + 1.73, .7, '#c12f25')); m.trim.push(slab(.5, .05, 2, .02, w + .22, 2.05, -.9, '#c12f25', 1)); }
    if (t.cargo) { m.extra.push(slab(2.4, 2.35, 5.05, .06, 0, 2.02, -1.28, '#f2ecdc')); m.trim.push(box(1, .2, 6.6, 0, .72, -.4, D), box(2.2, .14, .1, 0, .62, -3.8, D)); for (const s of [-1, 1]) m.tail.push(box(.3, .13, .06, s * .85, .78, -3.84, '#fff')); m.trim.push(box(.035, 2.1, .02, 0, 2.02, -3.815, '#8f897a'), ...[-.62, -.3, .3, .62].map(x => box(.035, 2.1, .04, x, 2.02, -3.82, '#aeb6bd')), ...[-.46, .46].map(x => box(.3, .06, .05, x, 1.7, -3.83, D))); m.art = [4.7, 1.95, 1.206, 2.06, -1.28]; }
  }
  const out = { t, panels: lo ? model(type).panels : panels(type, t), fork: m.fork, sign: m.sign, art: m.art }, spots = t.bike ? [[0, 1], [0, 0]] : [[1, 1], [-1, 1], [1, 0], [-1, 0]];
  out.wheel = wheel(t.r, t.bike ? type === 'scooter' ? .1 : .1 : t.twin ? .3 : .25, t.bike ? type === 'bicycle' ? type : 'moto' : null, lo, t.whitewall); out.hubs = spots.map(([sx, f]) => [sx * (w - (t.twin ? .19 : .13 - (t.wide || 0) * .6)), t.r, t.wb[f]]);
  if (t.bike) for (const k of ['paint', 'glass', 'trim', 'head', 'tail', 'extra']) if (m[k].length) out[k] = weld(merge(m[k]));
  // For batches: bodywork, everything else in one piece, and the lamps
  const stat = lo || t.bike ? out.hubs.map(([x, y, z]) => put(out.wheel.clone().translate(x, y, z), 'rough', .6)) : [], solid = [...m.trim.map(g => put(g, 'rough', .5)), ...m.extra.map(g => put(g, 'rough', .42)), ...(t.bike && m.fork ? [put(m.fork.clone(), 'rough', .5)] : []), ...(type === 'bicycle' ? [put(pedalParts().crank.clone().translate(0, PEDAL.y, PEDAL.z), 'rough', .5)] : []), ...stat];
  const rest = [...solid.map(g => g.setAttribute('pane', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)))]; if (m.glass.length) { const hood = t.deck && curve(t.deck), g = mapPanes(merge(m.glass.map(g => put(tint(g, GLASS), 'rough', .27))), (y, z) => !hood || y > hood(z) + .035, lo && model(type).box); out.box = g.box; rest.unshift(g); }
  out.body = t.bike ? out.paint : weld(merge(m.paint)); out.rest = weld(merge(rest)); out.lamp = weld(merge([...m.head.map(g => put(g, 'part', 0)), ...m.tail.map(g => put(g, 'part', 1))])); out.wheel = weld(out.wheel); return cache[key] = out;
}
let arts; export const truckArt = () => arts ||= [sideArt([['SHIP IT', 250, 210], ['Same-day deploys', 360, 74]], '#f2ecdc', '#c8402f'), sideArt([['DOCKER & SONS', 230, 122], ['Moving containers since layer 1', 340, 60]], '#f2ecdc', '#1f63a8'), sideArt([['BYTE SIZED', 230, 150], ['Frozen snacks. Never thaws in prod.', 340, 56]], '#f2ecdc', '#2f8f5a')];
const logos = {}; export const vanArt = t => logos[t.name] ||= sideArt([[t.logo[0], 250, 118], [t.logo[1], 345, 54]], t.paint || '#f4efe2', '#2a3340');
let dest; export const busSign = () => { if (dest) return dest; const c = document.createElement('canvas'); c.width = 512; c.height = 70; const g = c.getContext('2d'); g.fillStyle = '#14100a'; g.fillRect(0, 0, 512, 70); g.fillStyle = '#ffb52e'; g.font = '900 50px Overpass, sans-serif'; g.textAlign = 'center'; g.fillText('404 NOT IN SERVICE', 256, 53, 490); dest = new THREE.CanvasTexture(c); dest.colorSpace = THREE.SRGBColorSpace; return dest; };
