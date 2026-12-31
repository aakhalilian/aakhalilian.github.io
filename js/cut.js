// Cutting shapes along any rule: doors out of bodywork, a cockpit out of a roadster
import * as THREE from '../lib/three.js';
const NAMES = { body: [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]], rest: [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['rough', 1], ['pane', 3]] };
// A shape as a flat list of corners: place 0-2, normal 3-5, uv 6-7, colour 8-10, and for the rest roughness 11 and glass 12-14
export function corners(g, kind) { const A = NAMES[kind].map(([k, n]) => [g.attributes[k], n]), I = g.index, out = []; for (let i = 0; i < (I ? I.count : g.attributes.position.count); i++) { const j = I ? I.getX(i) : i, c = []; for (const [a, n] of A) for (let k = 0; k < n; k++) c.push(a ? a.array[j * n + k] : 0); out.push(c); } return out; }
export function shape(list, kind) { const g = new THREE.BufferGeometry(); let o = 0; for (const [k, n] of NAMES[kind]) { const a = new Float32Array(list.length * n); list.forEach((c, i) => { for (let j = 0; j < n; j++) a[i * n + j] = c[o + j]; }); g.setAttribute(k, new THREE.BufferAttribute(a, n)); o += n; } return g; }
const between = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const fan = (P, out) => { for (let i = 1; i < P.length - 1; i++) out.push(P[0], P[i], P[i + 1]); };
// Cut a shape in two. A corner is inside where every one of the rules is above zero; edge collects the line of the cut, except along the rules after the first few (seams)
export function split(list, rules, seams = rules.length) {
  const inside = [], outside = [], edge = [];
  for (let i = 0; i < list.length; i += 3) {
    let P = [list[i], list[i + 1], list[i + 2]]; if (rules.some(f => f(P[0]) <= 0 && f(P[1]) <= 0 && f(P[2]) <= 0)) { outside.push(...P); continue; } let cuts = [];
    for (const [r, f] of rules.entries()) {
      const v = P.map(f), A = [], B = [], X = []; for (let k = 0; k < P.length; k++) { const n = (k + 1) % P.length; (v[k] > 0 ? A : B).push(P[k]); if (v[k] > 0 !== v[n] > 0) { const q = between(P[k], P[n], v[k] / (v[k] - v[n])); A.push(q); B.push(q); X.push(q); } }
      if (B.length > 2) fan(B, outside); cuts = cuts.map(([a, b]) => { const p = f(a), q = f(b); if (p <= 0 && q <= 0) return null; if (p > 0 && q > 0) return [a, b]; const m = between(a, b, p / (p - q)); return p > 0 ? [a, m] : [m, b]; }).filter(Boolean); if (X.length === 2 && A.length > 2 && r < seams) cuts.push(X); P = A; if (P.length < 3) break;
    }
    if (P.length > 2) { fan(P, inside); edge.push(...cuts); }
  } return { inside, outside, edge };
}
