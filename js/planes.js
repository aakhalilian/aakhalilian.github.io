// Airplanes. Forward is +z, the ground is at y = 0 and the middle of the length is at z = 0. All sizes are those of the real thing, in metres.
// One set of parts draws them all: a skin over round sections for the body, wings with a real profile, engines, wheels. What differs is in SHAPES.
import * as THREE from '../lib/three.js';
import { skin, pipe } from './boats.js';

const mix = (a, b, k) => a + (b - a) * k, sat = v => Math.max(0, Math.min(1, v)), D = Math.PI / 180, ROOM = '#0c1c26', SCREEN = '#1f3f50', METAL = '#c3c9ce', GREY = '#aab1b7', DARK = '#23262a', TYRE = '#1c1d20';
const at = (g, x, y, z, ry = 0, rx = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z));

// L length, w and h half the width and height of the body, low: how high the belly is, nose and tail: how long those parts are
// wing: [distance from the middle, height, front edge, depth, thickness]; engines: [side, height, front, length, radius]
export const SHAPES = {
  jumbo: { L: 70.6, span: 64.4, w: 3.25, h: 3.4, low: 2.05, nose: 9.5, tail: 25, hump: { w: 2.55, h: 2.1, up: 2.65 },
    wing: [[0, 3.5, 15, 16.5, .13], [3.2, 3.7, 12.6, 15.2, .13], [12, 4.7, 4.2, 9.4, .11], [30.6, 7, -13, 4, .1], [32.1, 7.6, -14.9, 2.6, .08], [32.2, 9.3, -16.8, 1.1, .07]], flat: [[0, 7.6, -23.4, 8.8, .1], [11, 8.7, -31.9, 2.6, .09]], fin: [[7.6, -19.4, 13.6, .1], [9.6, -22.6, 11, .1], [19.4, -31.5, 4.3, .09]],
    engines: [[11.8, 2.75, 9.6, 6.6, 1.42], [21.2, 3.75, .2, 6.4, 1.42]], gear: { nose: [26, 2, .62, .55], main: [[5.4, -1.6, 4], [5.4, 1, 4], [1.95, -4.6, 4], [1.95, -2, 4]], r: .63 }, row: 1.02, rows: [[-24, 29.4, 6.1]], doors: [27.6, 15.5, 2, -10.5, -23], front: [31.9, 34.2] },
  twin: { L: 39.5, span: 35.8, w: 1.88, h: 2, low: 1.28, nose: 5.8, tail: 13.8,
    wing: [[0, 2.1, 6.6, 8.6, .13], [1.8, 2.2, 5.6, 7.7, .13], [6, 2.75, 2.3, 4.7, .12], [16.2, 3.85, -3, 1.9, .1], [17.1, 4.3, -3.7, 1.35, .08], [17.8, 6.5, -5.4, .6, .07]], flat: [[0, 4.9, -14.3, 4, .1], [7.1, 5.8, -18.5, 1.3, .09]], fin: [[4.7, -9.6, 8.6, .09], [6.1, -12.2, 6.2, .1], [12.5, -17.2, 2.2, .09]],
    engines: [[4.9, 1.72, 7.4, 4.3, 1.02]], gear: { nose: [14.4, .7, .36, .3], main: [[2.85, -1.5, 1]], r: .56 }, row: .92, rows: [[-12.6, 13.6, 3.75]], doors: [15, -14.2], front: [16.9, 18.35] },
  hopper: { L: 28.4, span: 22.6, w: 1.35, h: 1.4, low: 1, nose: 4.6, tail: 9.4,
    wing: [[0, 1.5, 2.8, 6, .13], [1.3, 1.55, 1.9, 5.2, .13], [4.2, 1.8, -.4, 3.3, .12], [10.6, 2.35, -3.7, 1.5, .1], [11.1, 2.7, -4, 1.1, .08], [11.3, 3.7, -4.8, .5, .07]], flat: [[0, 7.6, -11.6, 2.6, .1], [4.2, 7.75, -13.4, 1.3, .09]], fin: [[3, -7.6, 5.4, .1], [7.7, -11.3, 2.9, .1]],
    engines: [[2.35, 3, -4.4, 3.7, .74]], rear: true, gear: { nose: [10.4, .4, .24, .25], main: [[1.7, -2, 1]], r: .42 }, row: .86, rows: [[-6.4, 9.2, 2.72]], doors: [10.3], front: [11.9, 13.2] },
  suite: { L: 20.4, span: 19.6, w: 1.12, h: 1.2, low: .85, nose: 4.2, tail: 7.4,
    wing: [[0, 1.2, 1.6, 5, .13], [1.1, 1.25, .9, 4.4, .13], [3.6, 1.45, -1, 2.8, .12], [9.2, 1.85, -3.8, 1.2, .1], [9.6, 2.2, -4.1, .9, .08], [9.8, 3.1, -4.8, .4, .07]], flat: [[0, 6.1, -8.2, 2.1, .1], [3.4, 6.2, -9.7, 1, .09]], fin: [[2.6, -5.2, 4.2, .1], [6.2, -7.9, 2.3, .1]],
    engines: [[1.95, 2.5, -2.7, 2.9, .58]], rear: true, gear: { nose: [6.6, .3, .2, .22], main: [[1.5, -1.5, 1]], r: .34 }, row: 1.35, rows: [[-2, 4.2, 2.3]], doors: [5.6], front: [6.6, 8.1] },
  trainer: { L: 8.3, span: 11, w: .56, h: .66, low: .72, nose: 1.5, tail: 5, prop: true, // the last one is not round: [along, half as wide, bottom, top]
    table: [[-4.15, .05, 1.28, 1.5], [-3, .17, 1.06, 1.56], [-1.9, .36, .86, 1.68], [-1, .53, .74, 1.98], [-.6, .56, .72, 2.04], [.75, .56, .72, 2.04], [1.4, .54, .72, 1.56], [2.6, .48, .74, 1.5], [3.6, .4, .8, 1.42], [4, .32, .88, 1.34], [4.15, .2, .98, 1.26]],
    wing: [[0, 2.02, .95, 1.62, .12], [2.6, 2.06, .95, 1.62, .12], [5.35, 2.17, .8, 1.15, .11], [5.5, 2.17, .6, .7, .08]], flat: [[0, 1.42, -2.75, 1.05, .09], [1.7, 1.42, -3, .75, .08]], fin: [[1.4, -1.9, 1.9, .08], [1.8, -2.75, 1.2, .1], [2.72, -3.35, .7, .09]],
    engines: [], gear: { nose: [2.35, .16, .1, .17], main: [[1.25, .1, 1]], r: .19 }, rows: [], doors: [], front: [] },
};

// How the paint is laid out. m runs from 0 (belly) to 12 (top), u from 0 (tail) to 1 (nose)
export const LIVERIES = {
  legacy: { name: 'LEGACY AIRWAYS', ink: '#5a2f1c', fin: '#c8622a', fin2: '#f0b23c', engine: '#e9e4d8', paint: m => m < 3 ? '#b9bec2' : m === 5 ? '#f0b23c' : m === 6 ? '#c8622a' : m === 4 ? '#8a3a22' : '#f6f2e8' }, // still flying in the colours of 1974
  monolith: { name: 'AIR MONOLITH', ink: '#ffffff', fin: '#16305c', fin2: '#4fc3e8', engine: '#16305c', paint: (m, u) => m < 3 + (u < .3 ? (.3 - u) * 34 : 0) ? '#16305c' : m < 4 + (u < .3 ? (.3 - u) * 34 : 0) ? '#4fc3e8' : '#f4f6f8', dark: '#16305c' },
  tarball: { name: 'TARBALL CARGO', ink: '#ffffff', fin: '#e2562a', fin2: '#ffffff', engine: '#33383e', cargo: true, paint: (m, u) => m < 3 ? '#33383e' : u < .24 + m * .012 ? '#e2562a' : m > 8 ? '#f4f5f6' : '#3d444b' },
  async: { name: 'async air', ink: '#0e7d86', fin: '#12a5ae', fin2: '#ffd34d', engine: '#12a5ae', paint: (m, u) => m < 3 ? '#cfd4d8' : u < .2 + m * .014 ? '#12a5ae' : u < .215 + m * .014 ? '#ffd34d' : '#f7f8f8' },
  null: { name: 'NULL ISLAND AIR', ink: '#ffffff', fin: '#d6336c', fin2: '#ff9ec0', engine: '#f7f3e8', paint: (m, u) => u < .26 + m * .01 ? '#f28a2e' : m < 4 ? '#f7f3e8' : '#d6336c' },
  lambda: { name: 'lambda lines', ink: '#f7f3e8', fin: '#5b3fa8', fin2: '#c9b6ff', engine: '#5b3fa8', paint: (m, u) => m < 3 ? '#d6d2e4' : m < 4 ? '#c9b6ff' : u < .7 ? '#5b3fa8' : '#5b3fa8' },
  release: { name: 'ROLLING RELEASE', ink: '#1f6f4a', fin: '#1f8a55', fin2: '#b9e84f', engine: '#1f8a55', paint: (m, u) => m < 3 ? '#c9ced2' : m < 5 ? '#1f8a55' : u < .17 + m * .012 ? '#1f8a55' : '#f7f8f6' },
  hopper: { name: 'edge hopper', ink: '#24508f', fin: '#f3c13a', fin2: '#24508f', engine: '#f3f4f2', paint: (m, u) => m < 3 ? '#24508f' : u < .16 + m * .012 ? '#f3c13a' : '#f3f4f2' },
  black: { name: '', ink: '#e8c877', fin: '#1d1f24', fin2: '#e8c877', engine: '#1d1f24', paint: m => m === 3 ? '#e8c877' : '#1d1f24' },
  white: { name: '', ink: '#24508f', fin: '#f4f5f4', fin2: '#24508f', engine: '#f4f5f4', paint: m => m === 4 ? '#24508f' : m === 5 ? '#9fb8d8' : '#f4f5f4' },
  sand: { name: '', ink: '#7a2f4a', fin: '#7a2f4a', fin2: '#d9b98c', engine: '#efe6d6', paint: (m, u) => m < 4 ? '#7a2f4a' : '#efe6d6' },
  red: { name: '', ink: '#ffffff', fin: '#c8372c', fin2: '#f6f5f0', engine: '#f6f5f0', paint: m => m > 2 && m < 5 ? '#c8372c' : '#f6f5f0' },
  blue: { name: '', ink: '#ffffff', fin: '#2466a8', fin2: '#f6f5f0', engine: '#f6f5f0', paint: m => m < 4 ? '#2466a8' : '#f6f5f0' },
  yellow: { name: '', ink: '#26272a', fin: '#f0b72a', fin2: '#26272a', engine: '#f0b72a', paint: m => m === 4 ? '#26272a' : '#f0b72a' },
};

const RING = [-90, -72, -54, -36, -20, -8, 2, 10, 20, 32, 46, 60, 75, 90], ANGLES = [...RING, ...RING.slice(0, -1).reverse().map(a => 180 - a)].map(a => a * D);
// The outside of the body: the point at z, seen from the middle under this angle. out: how far in front of the skin
function body(S) {
  const cy = S.low + S.h, half = S.L / 2; const cut = z => {
    let f = 1, y = cy; const n = (half - z) / S.nose, t = (z + half) / S.tail; if (n < 1) { const k = sat(n); f = Math.max(.015, (1 - (1 - k) ** 2.1) ** .6); y -= S.h * .26 * (1 - k) ** 1.7; } else if (t < 1) { const k = sat(t); f = .11 + .89 * Math.sin(k * Math.PI / 2) ** .95; y += S.h * (1 - f) * .74; } return [f, y];
  };
  if (S.table) return (z, a, out = 0) => { const T = S.table; let i = 1; while (i < T.length - 1 && z > T[i][0]) i++; const k = sat((z - T[i - 1][0]) / (T[i][0] - T[i - 1][0])), [w, y0, y1] = [1, 2, 3].map(q => mix(T[i - 1][q], T[i][q], k)), c = Math.cos(a), s = Math.sin(a), h = (y1 - y0) / 2, r = (Math.abs(c / w) ** 3 + Math.abs(s / h) ** 3) ** (-1 / 3) + out; return [c * r, (y0 + y1) / 2 + s * r, z]; };
  return (z, a, out = 0) => {
    let [f, y] = cut(z); const c = Math.cos(a), s = Math.sin(a); let r = 1 / Math.hypot(c / (S.w * f), s / (S.h * f)); const H = S.hump; if (H && s > 0) { // the upper deck: a second, smaller tube on top of the first
      const n = half - z, k = Math.min(sat((n - 1.1) / 9.4) ** .62, 1 - sat((n - 22) / 10) ** 1.6), w = H.w * k, h = H.h * k, u = H.up * Math.min(1, k * 1.05); if (w > .1) { const A = c * c / w / w + s * s / h / h, B = -2 * s * u / h / h, C = u * u / h / h - 1, q = B * B - 4 * A * C; if (q > 0) r = Math.max(r, (-B + Math.sqrt(q)) / 2 / A); } }
    r += out; return [c * r, y + s * r, z];
  };
}
// Which way round the corners go, found by looking whether the first good piece faces away from the middle of its ring
export function shell(b, rows, paint) {
  let v = 0; for (let i = 0; i < rows.length - 1 && !v; i++) { const r = rows[i], m = [0, 1, 2].map(k => r.reduce((s, p) => s + p[k], 0) / r.length); for (let j = 0; j < r.length - 1; j++) { const a = r[j], p = r[j + 1], d = rows[i + 1][j], u = p.map((q, k) => q - a[k]), w = d.map((q, k) => q - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; v += n[0] * (a[0] - m[0]) + n[1] * (a[1] - m[1]) + n[2] * (a[2] - m[2]); } } skin(b, rows, paint, v < 0);
}
export const FOIL = [[1, -1], [.7, -1], [.4, -1], [.16, -1], [.03, -1], [0, 0], [.03, 1], [.16, 1], [.4, 1], [.7, 1], [1, 1]], thick = s => 5 * (.2969 * Math.sqrt(s) - .126 * s - .3516 * s * s + .2843 * s ** 3 - .1036 * s ** 4);
export const pieceOf = (S, rows, b, paint) => { shell(b, rows, paint); const e = rows.at(-1); shell(b, [e, e.map(() => [0, 1, 2].map(k => e.reduce((s, p) => s + p[k], 0) / e.length))], paint); };
const wing = (b, secs, paint) => { for (const f of [1, -1]) pieceOf(0, secs.map(([x, y, z, c, t]) => FOIL.map(([s, up]) => [f * x, y + up * thick(s) * t * c * (up < 0 ? .7 : 1), z - s * c])), b, paint); };
const fin = (b, secs, paint) => pieceOf(0, secs.map(([y, z, c, t]) => FOIL.map(([s, up]) => [up * thick(s) * t * c, y, z - s * c])), b, paint);
const ring = (x, y, z, r, n) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; });
function engine(b, x, y, z, l, r, col, n = 20) {
  shell(b, [[0, .6], [.12, .7], [.3, .88], [.55, 1], [.8, 1.01], [.95, .95], [1, .87]].map(([k, q]) => ring(x, y, z - l + k * l, r * q, n)), i => i > 4 ? '#dfe3e6' : col); // from the back to the shiny lip in front
  skin(b, [[1, .87], [.95, .8], [.8, .8]].map(([k, q]) => ring(x, y, z - l + k * l, r * q, n)), i => i ? '#5b6168' : '#dfe3e6', false); skin(b, [ring(x, y, z - l * .2, r * .8, n), ring(x, y, z - l * .2, .01, n)], '#2a2e33', false); // looking in
  for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), c2 = Math.cos(a + .2), s2 = Math.sin(a + .2), f = z - l * .2 + .03; b.quad([x + c * r * .22, y + s * r * .22, f], [x + c * r * .78, y + s * r * .78, f], [x + c2 * r * .78, y + s2 * r * .78, f + .05], [x + c2 * r * .22, y + s2 * r * .22, f + .05], [0, 0, 1], [0, 0, 1, 1], new THREE.Color('#767e86')); }
  b.geo(at(new THREE.ConeGeometry(r * .24, r * .5, 12), x, y, z - l * .2 + r * .25, 0, Math.PI / 2), '#e6e8ea'); b.geo(at(new THREE.CylinderGeometry(r * .46, r * .52, l * .2, 14, 1, true), x, y, z - l * 1.02, 0, Math.PI / 2), '#6b6259'); b.geo(at(new THREE.ConeGeometry(r * .36, l * .3, 12), x, y, z - l * 1.1, 0, -Math.PI / 2), '#4a443e'); b.geo(at(new THREE.CircleGeometry(r * .6, 16), x, y, z - l + .01, Math.PI), '#1b1c1e');
}
// Two wheels side by side, or more of them, and the leg above
function leg(b, x, z, r, up, pairs, w) {
  for (let p = 0; p < pairs; p++) for (const s of [-1, 1]) { const Z = z + (p - (pairs - 1) / 2) * r * 2.35; b.geo(at(new THREE.CylinderGeometry(r, r, w * .62, 16), x + s * w * .52, r, Z, 0, 0, Math.PI / 2), TYRE); b.geo(at(new THREE.CylinderGeometry(r * .5, r * .5, w * .66, 10), x + s * w * .52, r, Z, 0, 0, Math.PI / 2), '#cfd3d6'); }
  if (pairs > 1) b.box(x, r - .09, z, .2, .2, (pairs - 1) * r * 2.35 + .3, '#8d959c'); pipe(b, [[x, r, z], [x, up, z]], w * .16 + .03, METAL, 8); pipe(b, [[x, r + .5, z], [x, up, z - .9]], w * .07 + .02, '#8d959c', 5);
}

// Draws one: b takes the paint, t the lettering. words(text) gives its place in the picture of all letters. wheels: false in the air. fine: false leaves out what nobody sees from far away
export function plane(b, t, kind, livery, words, wheels = true) {
  const S = SHAPES[kind], V = LIVERIES[livery], P = body(S), half = S.L / 2, N = S.prop ? 22 : 30, zs = []; for (let i = 0; i <= 11; i++) zs.push(-half + S.tail * (i / 11) ** 1.15); const a0 = -half + S.tail, a1 = half - S.nose; for (let i = 1; i < N - 18; i++) zs.push(mix(a0, a1, i / (N - 18))); for (let i = 0; i <= 13; i++) zs.push(half - S.nose * (1 - i / 13) ** 1.7); if (S.table) { zs.length = 0; for (let i = 1; i < S.table.length; i++) for (let k = 0; k < 3; k++) zs.push(mix(S.table[i - 1][0], S.table[i][0], k / 3)); zs.push(half); }
  shell(b, zs.map(z => ANGLES.map(a => P(z, a))), (i, j) => { const m = j < 13 ? j : 25 - j, u = (zs[i] + half) / S.L; const c = S.prop && u > .985 ? GREY : V.paint(m, u); return S.prop && c === '#f6f5f0' ? '#dddcd5' : c; /* in full sun a small white plane glowed */ }); b.geo(at(new THREE.SphereGeometry(S.h * .12, 8, 6), ...P(-half + .05, -1.57)), '#5d6368');
  // A piece that lies on the skin. Corners may lean: dz moves its upper edge forward
  const patch = (z0, z1, d0, d1, col, { out = .025, n = 2, dz = 0 } = {}) => { for (const f of [0, 1]) { const rows = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => { const a = mix(d0, d1, j / n); return P(mix(z0, z1, i / n) + dz * j / n, (f ? 180 - a : a) * D, out); })); skin(b, rows, col, !!f); } };
  const level = (z, y) => { let a = 0, b1 = 89; for (let k = 0; k < 14; k++) { const m = (a + b1) / 2; P(z, m * D)[1] < y ? a = m : b1 = m; } return (a + b1) / 2; }; // the angle under which the skin is this high
  if (!V.cargo) for (const [z0, z1, y] of S.rows) for (let z = z0; z <= z1; z += S.row) { if (S.doors.some(d => Math.abs(d - z) < 1)) continue; const w = kind === 'suite' ? .26 : .15, h = kind === 'suite' ? .24 : .2, a = level(z, y - h), c = level(z, y + h); patch(z - w, z + w, a, c, ROOM, { n: 1, out: .02 }); }
  if (S.hump) for (let z = half - 25; z < half - 9.6; z += S.row) patch(z - .15, z + .15, level(z, 8.62), level(z, 9), ROOM, { n: 1, out: .02 });
  const door = (z, y, w, h) => { const a = level(z, Math.max(y, S.low + S.h + .02)), low = Math.asin(Math.max(-.95, (y - S.low - S.h) / S.h)) / D, c = level(z, y + h); patch(z - w / 2 - .05, z + w / 2 + .05, low - 1, c + 1, '#7d858c', { out: .012, n: 5 }); patch(z - w / 2, z + w / 2, low, c, V.paint(7, .5), { out: .022, n: 5 }); void a; }; for (const z of S.doors) door(z, S.low + S.h * (kind === 'jumbo' ? .82 : .72), kind === 'suite' ? .85 : 1, kind === 'suite' ? 1.5 : 1.9);
  // The windscreen
  if (S.hump) { for (const [z0, z1, d0, d1, dz] of [[-3.6, -2.75, 69, 72.5, -.35], [-4.6, -3.75, 68.2, 71.8, -.35]]) patch(half + z0, half + z1, d0, d1, SCREEN, { dz, n: 3 }); patch(half - 2.65, half - 2.1, 71.5, 88, SCREEN, { dz: -.55, n: 3 }); }
  else if (S.prop) { patch(.82, 1.36, 44, 90, SCREEN, { out: .012, n: 6 }); patch(-.12, .74, 20, 50, SCREEN, { out: .015, n: 4 }); patch(-.92, -.2, 20, 49, SCREEN, { out: .015, n: 4 }); patch(-1.75, -1.08, 50, 90, SCREEN, { out: .015, n: 4 }); }
  else { const k = S.h / 2, n = S.nose; patch(half - n * .36, half - n * .29, 27, 49, SCREEN, { dz: -n * .012, n: 3 }); patch(half - n * .278, half - n * .205, 27, 53, SCREEN, { dz: -n * .035, n: 3 }); patch(half - n * .2, half - n * .125, 33, 88.5, SCREEN, { dz: -n * .075, n: 5 }); void k; }
  const skinW = (i, j) => j === 4 || j === 5 ? '#e3e6e8' : j === 0 || j === 9 ? '#99a1a8' : S.prop ? '#d9dad4' : '#b4bbc1', tip = S.wing.length - 2; wing(b, S.wing, (i, j) => i >= tip - (S.prop ? 0 : 1) && !S.prop ? V.fin : i === tip && S.prop ? V.fin : skinW(i, j)); wing(b, S.flat, (i, j) => S.prop && j ? '#d9dad4' : skinW(i, j)); fin(b, S.fin, i => V.fin); if (!S.prop) { const [y0, z0, c0, t0] = S.fin.at(-2), [y1, z1, c1, t1] = S.fin.at(-1), q = k => [mix(y0, y1, k), mix(z0, z1, k) + .02, mix(c0, c1, k) + .04, mix(t0, t1, k) * 1.12]; fin(b, [q(.3), q(.5)], () => V.fin2); }
  if (S.rear || S.L > 25) shell(b, [-1, -.7, 0, .7, 1].map(k => ring(0, S.low + S.h * .42, mix(S.wing[1][2] - S.wing[1][3] - 1.2, S.wing[1][2] + 1.6, (k + 1) / 2), Math.max(.02, (S.w * .82) * (1 - k * k) ** .35), 14)), '#c9ced2'); // where the wings go through
  for (const [x, y, z, l, r] of S.engines) for (const f of [1, -1]) { engine(b, f * x, y, z, l, r, V.engine); if (S.rear) b.geo(at(new THREE.BoxGeometry(x - r * .5 - S.w * .5, .26, l * .55), f * (x + S.w * .5 - r * .5) / 2, y, z - l * .5), '#d9dde0'); else { const top = S.wing.findIndex(w => w[0] > x), A = S.wing[top - 1], C = S.wing[top], k = (x - A[0]) / (C[0] - A[0]), wy = mix(A[1], C[1], k), wz = mix(A[2], C[2], k); pieceOf(0, [[y + r * .7, z - l * .22, l * .8 + .6], [wy - .05, Math.min(z - l * .4, wz + 1.2), l * .9 + 1]].map(([Y, Z, c]) => FOIL.map(([s, up]) => [f * x + up * thick(s) * .09 * c, Y, Z - s * c])), b, '#d3d8dc'); } }
  if (S.prop) { // propeller, struts, and shoes on the wheels
    b.geo(at(new THREE.ConeGeometry(.17, .36, 12), 0, 1.24, half + .12, 0, Math.PI / 2), V.fin); if (wheels) for (const f of [1, -1]) b.geo(at(new THREE.BoxGeometry(.13, .95, .035), 0, 1.24 + f * .48, half + .06, 0, 0, .0), '#2b2d30'); for (const f of [1, -1]) { pipe(b, [[f * .5, .95, .2], [f * 2.55, 2, .3]], .045, '#eceff0', 6); pipe(b, [[f * .35, .8, .1], [f * 1.25, .3, .1]], .05, '#eceff0', 6); }
    for (const [x, z] of [[0, 2.35], [1.25, .1], [-1.25, .1]]) { b.geo(at(new THREE.CylinderGeometry(.19, .19, .12, 14), x, .19, z, 0, 0, Math.PI / 2), TYRE); b.geo(at(new THREE.SphereGeometry(.24, 10, 8).scale(.5, .78, 1.55), x, .3, z - .06), '#f6f5f0'); } pipe(b, [[0, .3, 2.35], [0, .8, 2.3]], .04, METAL, 6);
  } else if (wheels) { const G = S.gear, [z, , w, r] = G.nose; leg(b, 0, z, r + .12, S.low + .4, 1, w + .1); for (const [x, Z, n] of G.main) for (const f of [1, -1]) leg(b, f * x, Z, G.r, S.low + S.h * .55, n > 1 ? 2 : 1, G.r * 1.15); for (const f of [1, -1]) b.box(f * (w * .9 + .1), S.low - .3, z, .05, .45, 1.1, V.paint(1, .8)); }
  // Name on both sides, readable from both, and the first letter on the fin
  if (V.name && t) {
    const y = S.hump ? 7.75 : S.low + S.h * 1.62, h = S.hump ? 1.5 : S.h * .5, W = words(V.name), l = h * W.aspect, zc = S.hump ? (V.cargo ? 0 : -1.5) : kind === 'hopper' ? 3 : 3.2; const Y0 = S.hump ? 7.05 : y - h / 2; for (const f of [1, -1]) { const n = 14, col = new THREE.Color(V.ink === '#ffffff' && livery === 'monolith' ? V.dark : livery === 'tarball' ? '#ffffff' : V.ink), y0 = livery === 'tarball' ? 4.6 : Y0; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const q = (i, j) => { const z = zc + f * (.5 - i / n) * l, a = level(z, Math.max(y0 + h * j / 2, S.low + S.h + .02)); const p = P(z, a * D, .035); return [f * p[0], p[1], p[2]]; }, uv = (i, j) => [mix(W.u0, W.u1, i / n), mix(W.v0, W.v1, j / 2)], k = t.p.length / 3; for (const [a, c] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) { t.p.push(...q(a, c)); t.n.push(f, 0, 0); t.t.push(...uv(a, c)); t.c.push(col.r, col.g, col.b); } t.i.push(k, k + 1, k + 2, k, k + 2, k + 3); } }
  }
}
// What of it you can bump into, as [across, along, width, length, from, to]. You can drive under the belly of the big one
export const bumps = kind => { const S = SHAPES[kind], [z, , w] = S.gear.nose, l = S.L - S.tail * .75; return [[0, S.tail * .375 - .5, S.w * 1.9, l, S.low, S.low + S.h * 2 + (S.hump ? 2 : 0)], [0, z, w + .5, 1.2, 0, 3], ...S.gear.main.flatMap(([x, Z, n]) => [1, -1].map(f => [f * x, Z, S.gear.r * 1.6, S.gear.r * (n > 1 ? 4.6 : 2), 0, 3])), ...(S.rear ? [] : S.engines.flatMap(([x, y, Z, L, r]) => [1, -1].map(f => [f * x, Z - L / 2, r * 1.9, L, Math.max(.1, y - r), y + r])))]; };
