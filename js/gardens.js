// What makes the new districts look lived in: gardens behind the houses, fences, power lines, planters along the quay and the green things round a villa.
// These are extra methods for World; the tools they use are in lots.js.
import * as THREE from '../lib/three.js';
import { COASTS, KERB, NODES, landHeight, street, hit } from './land.js';
import { facing } from './lots.js';

const C = c => new THREE.Color(c), FENCE = ['#a98256', '#8f7350', '#9c8f7c', '#e9e4d8', '#7d8f86', '#b8926a'], LEAF = ['#4f7a34', '#658f3e', '#3f6a30', '#5b8437'], BLOOM = ['#e0567c', '#f2c230', '#f4f1e8', '#9a6fd0', '#e8503a', '#ff9fc0'];
export const Gardens = {
  // From a building's own directions to the world: l metres to its right, f metres to its front
  spot(o, l, f) { const s = Math.sin(o.a), c = Math.cos(o.a); return [o.x + l * c + f * s, o.z - l * s + f * c]; },
  // Is the space beside this building empty? Party walls stay blank, the others get windows. e: 1 right, -1 left
  open(o, e) { return [-.3, 0, .3].every(k => !this.inside(...this.spot(o, e * (o.w / 2 + 1.3), k * o.d), 0, true)); },

  /* ---------- behind the houses ---------- */
  // Give every building the ground behind it, as far as nobody else wants it
  yards(skip) {
    const r = this.r; for (const o of this.homes) {
      let deep = 0; for (let t = 1.2; t <= 19.3; t += 1) { if (![-.48, 0, .48].every(k => { const [x, z] = this.spot(o, k * o.w, -o.d / 2 - t); return !skip(x, z) && !this.inside(x, z, .15, true) && !street(x, z, .4) && (landHeight(x, z) ?? 0) > .8; })) break; deep = t; }
      if (deep < 3) continue; const L = deep - .4, [x, z] = this.spot(o, 0, -o.d / 2 - L / 2); o.yard = L; this.claim({ x, z, w: o.w, d: L, a: o.a }); const fence = this.pick(FENCE), home = o.t === 'house';
      for (const [l, f, w, d] of [[-o.w / 2, -o.d / 2 - L / 2, .16, L], [o.w / 2, -o.d / 2 - L / 2, .16, L], [0, -o.d / 2 - L, o.w, .16]]) { const [X, Z] = this.spot(o, l, f), y = landHeight(X, Z) ?? o.y; this.col.obox(X, Z, w, d, o.a, 4.6, y - 3); }
      const shed = home && L > 5 && r() < .3 ? (r() < .5 ? 1 : -1) : 0; if (L > 4.5 && r() < (home ? .5 : .25)) { const [X, Z] = this.spot(o, (shed ? -shed : r() < .5 ? 1 : -1) * o.w * .24, -o.d / 2 - L + 1.8); this.trees.push({ x: X, z: Z, y: (landHeight(X, Z) ?? o.y) - .1, s: .42 + r() * .32, street: true }); }
      this.later(o.x, o.y, o.z, o.a, () => this.yard(o, L, fence, shed));
    }
  },
  yard(o, L, fence, shed) {
    const r = this.r, D = this.D.roof, P = this.B.pave, back = -o.d / 2, H = (l, f) => (landHeight(...this.spot(o, l, f)) ?? o.y) - o.y, home = o.t === 'house', w = o.w - .2;
    // Paving that follows the ground
    const kind = home ? r() : 0, far = !home ? Math.min(L, 8) : kind < .45 ? Math.min(L, 3 + r() * 2) : 0, col = home ? this.pick(['#c9a78a', '#c9c2b4', '#b9a184']) : this.pick(['#a9a59b', '#b3aea3']); if (far) { const n = Math.max(1, Math.round(far / 2)), m = Math.max(2, Math.round(w / 2)); for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const l0 = -w / 2 + w * i / m, l1 = -w / 2 + w * (i + 1) / m, f0 = back - far * j / n, f1 = back - far * (j + 1) / n; P.quad([l0, H(l0, f0) + .09, f0], [l1, H(l1, f0) + .09, f0], [l1, H(l1, f1) + .09, f1], [l0, H(l0, f1) + .09, f1], [0, 1, 0], [l0 * .125, f0 * .125, l1 * .125, f1 * .125], C(col)); } }
    // Boards all round, a step at a time where the ground climbs
    const cap = '#' + C(fence).multiplyScalar(.8).getHexString(), side = (l0, f0, l1, f1) => { const len = Math.hypot(l1 - l0, f1 - f0), n = Math.max(1, Math.round(len / 2.1)), along = Math.abs(l1 - l0) > .1; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, h0 = H(l0 + (l1 - l0) * a, f0 + (f1 - f0) * a), h1 = H(l0 + (l1 - l0) * b, f0 + (f1 - f0) * b), lo = Math.min(h0, h1) - .25, hi = Math.max(h0, h1) + 1.65, l = l0 + (l1 - l0) * (a + b) / 2, f = f0 + (f1 - f0) * (a + b) / 2, s = len / n; D.box(l, lo, f, along ? s : .07, hi - lo, along ? .07 : s, i % 2 ? fence : '#' + C(fence).multiplyScalar(.94).getHexString()); D.box(l, hi, f, along ? s : .13, .06, along ? .13 : s, cap); } };
    side(-o.w / 2 + .08, back, -o.w / 2 + .08, back - L); side(o.w / 2 - .08, back, o.w / 2 - .08, back - L); side(-o.w / 2 + .08, back - L, o.w / 2 - .08, back - L);
    if (!home) { for (let k = 0; k < 2; k++) if (r() < .7) { const l = (r() - .5) * w * .6, f = back - 1.2 - r() * 1.5; D.box(l, H(l, f), f, 1.9, 1.3, 1.1, this.pick(['#2f5d46', '#3a5f7d', '#5d6368'])); D.box(l, H(l, f) + 1.3, f, 2, .12, 1.2, '#2b2f33'); } return; }
    if (shed) { const l = shed * (o.w / 2 - 1.6), f = back - L + 1.4, y = H(l, f) - .2; D.box(l, y, f, 2.3, 2.2, 1.9, this.pick(['#8fa3a0', '#b08a5e', '#c9b9a4'])); D.box(l, y + 2.2, f, 2.6, .16, 2.2, '#5e6468'); D.box(l, y + .1, f + .97, .9, 1.8, .05, '#5a4330'); }
    // A wooden deck upstairs with steps down, when the hill leaves room under it
    const y = 3.2, g = H(0, back - 1); if (g < y - 1.6 && g > y - 6.5 && L > 4.6 && r() < .6) { const dw = w * .62, s = r() < .5 ? 1 : -1, x = s * (w - dw) / 2, wood = this.pick(['#a98256', '#8f7350', '#9c8468']); D.box(x, y - .2, back - 1, dw, .2, 2, wood); for (const e of [-1, 1]) { D.box(x + e * (dw / 2 - .1), g - .3, back - 1.9, .14, y - g + 1.3, .14, wood); D.box(x + e * (dw / 2 - .05), y + .95, back - 1, .07, .07, 2, wood); } for (const u of [.5, .95]) D.box(x - s * .5, y + u, back - 1.95, dw - 1, .06, .06, wood); const run = Math.min(L - 2.6, (y - g) * 1.1), X = x + s * (dw / 2 - .5), g2 = H(X, back - 2 - run), n = Math.max(3, Math.round((y - g2) / .24)); for (let k = 0; k < n; k++) D.box(X, y - (k + 1) * (y - g2) / (n + 1) - .06, back - 2 - (k + .5) * run / n, .9, .06, run / n + .06, wood); for (const e of [-.48, .48]) for (const [u, h] of [[-.12, .2], [.85, .06]]) D.geo(new THREE.BoxGeometry(.06, h, Math.hypot(run, y - g2)).rotateX(-Math.atan2(y - g2, run)).translate(X + e, (y + g2) / 2 + u, back - 2 - run / 2), wood); }
    else if (r() < .5) { D.box(0, g + .4, back - 1.4, 1.5, .08, .8, '#a98256'); for (const e of [-.6, .6]) D.box(e, g, back - 1.4, .08, .4, .7, '#8f7350'); }
    for (let k = 0; k < 7; k++) { const e = r() < .5 ? -1 : 1, l = e * (o.w / 2 - .55), f = back - .6 - r() * (L - 1), s = .3 + r() * .3; if (shed === e && f < back - L + 2.8) continue; D.geo(new THREE.IcosahedronGeometry(s, 1).scale(1, .85, 1).translate(l, H(l, f) + s * .5, f), this.pick(LEAF)); if (r() < .5) D.geo(new THREE.IcosahedronGeometry(.11, 0).translate(l - e * s * .8, H(l, f) + s * .9, f), this.pick(BLOOM)); }
  },

  // An open space between two houses gets a low fence, a hedge and some shade instead of being a hole in the street
  pocket(e, f, s, len) {
    const r = this.r, o = e.w + e.walk + .35, [x, z, h, a] = this.beside(e, s + len / 2, f, o), H = (l, d) => (landHeight(x + l * Math.cos(a) - d * Math.sin(a), z - l * Math.sin(a) - d * Math.cos(a)) ?? h) - h; if (this.inside(x, z, -.2, true)) return; const [X, Z] = this.beside(e, s + len / 2, f, o + 4.4); if (len > 5) this.trees.push({ x: X, z: Z, y: (landHeight(X, Z) ?? h) - .1, s: .6 + r() * .3, street: true }); const white = r() < .6 ? '#f4f1ea' : '#3b3f43';
    this.later(x, h, z, a, () => { const D = this.D.roof, r = this.r, n = Math.round(len / .36); for (let k = 0; k <= n; k++) { const l = (k / n - .5) * (len - .5), g = H(l, 0); D.box(l, g - .1, 0, .1, 1.15, .06, white); if (k % 3 === 0 && k + 3 <= n) { const l2 = l + (len - .5) * 1.5 / n, g2 = H(l2, 0); for (const u of [.35, .8]) D.box(l2, g2 + u, -.03, (len - .5) * 3 / n, .08, .05, white); } } for (let k = 0; k < len * 3; k++) { const l = (r() - .5) * (len - 1), d = .7 + r() * 2.4, s = .28 + r() * .36; D.geo(new THREE.IcosahedronGeometry(s, 1).scale(1, .85, 1).translate(l, H(l, d) + s * .45, -d), this.pick(LEAF)); if (r() < .55) D.geo(new THREE.IcosahedronGeometry(.12, 0).translate(l + .1, H(l, d) + s * 1.15, -d + s * .4), this.pick(BLOOM)); } });
  },
  // Corners nobody built on: paved, with a planter to sit on
  corners() {
    const r = this.r; for (const k in NODES) for (const c of NODES[k].corners || []) {
      if (!c.C || !c.p.e.cross || !c.q.e.cross || c.out.length < 3) continue; const [ox, oz] = c.out[1], dx = c.p.dx + c.q.dx, dz = c.p.dz + c.q.dz, l = Math.hypot(dx, dz); if (l < .6) continue; const a = facing(-dx, -dz), x = ox + dx / l * 6, z = oz + dz / l * 6, o = { x, z, a }; if (this.inside(x, z, 2.6, true) || (landHeight(x, z) ?? 0) < 1) continue;
      this.claim({ x, z, w: 6, d: 6, a }); (this.nooks ||= []).push([x, z]); const y = landHeight(x, z), s = 3.4; this.trees.push({ x, z, y: y + .35, s: .7 + r() * .3, street: true }); this.col.obox(x, z, s, s, a, 4, y - 3.4); for (const e of [-1, 1]) { const [bx, bz] = this.spot(o, e * 1.1, 3); this.props.push({ t: 'bench', x: bx, z: bz, a }); }
      this.later(x, y, z, a, () => { const R = this.B.roof, D = this.D.roof, r = this.r, P = this.B.pave, H = (l, f) => (landHeight(...this.spot(o, l, f)) ?? y) - y; for (let i = -3; i < 3; i++) for (let j = -2; j < 3; j++) { const l0 = i * 1.8, f0 = j * 1.8, l1 = l0 + 1.8, f1 = f0 + 1.8; if (Math.abs(l0 + .9) + f0 > 6.4) continue; P.quad([l0, H(l0, f1) + .1, f1], [l1, H(l1, f1) + .1, f1], [l1, H(l1, f0) + .1, f0], [l0, H(l0, f0) + .1, f0], [0, 1, 0], [l0 * .125, -f1 * .125, l1 * .125, -f0 * .125], C('#c9bfae')); } this.bed(R, D, 0, -.6, 0, s, 1.15, s, r); });
    }
  },
  // A stone planter full of shrubs and flowers, w by d
  bed(R, D, x, y, z, w, h, d, r, stone = '#b9b0a0') {
    for (const e of [-1, 1]) { R.box(x + e * (w / 2 - .14), y, z, .28, h, d, stone); R.box(x, y, z + e * (d / 2 - .14), w - .56, h, .28, stone); } R.top(x, y + h - .1, z, w - .5, d - .5, '#54402f'); const n = Math.round(w * d * 1.5); for (let k = 0; k < n; k++) { const X = x + (r() - .5) * (w - .9), Z = z + (r() - .5) * (d - .9), s = .2 + r() * .2; D.geo(new THREE.IcosahedronGeometry(s, 1).scale(1, .85, 1).translate(X, y + h + s * .3, Z), this.pick(LEAF)); if (r() < .7) for (let i = 0; i < 3; i++) D.geo(new THREE.IcosahedronGeometry(.07 + r() * .04, 0).translate(X + (r() - .5) * s * 1.6, y + h + s * (.9 + r() * .3), Z + (r() - .5) * s * 1.6), this.pick(BLOOM)); }
  },
  // Flower beds and bollards along the water
  quayside(skip) {
    const r = this.r, P = COASTS.harbor; let run = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (a[2] > 1 || b[2] > 1) continue; run += l; if (run < 11) continue; const nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, x = a[0] + nx * 1.9, z = a[1] + nz * 1.9, y = landHeight(x + nx * 3, z + nz * 3); if (y === null || skip(x, z) || Math.abs(z + 252) < 13) continue; run = 0; this.col.round(x, z, .3, y + .75); this.later(x, y + .05, z, 0, () => { const D = this.D.roof; D.geo(new THREE.CylinderGeometry(.17, .22, .55, 10).translate(0, .27, 0), '#33373b'); D.geo(new THREE.CylinderGeometry(.27, .24, .16, 10).translate(0, .6, 0), '#33373b'); }); }
    for (const p of this.beds2 || []) { const y = landHeight(p.x, p.z); if (y === null || this.inside(p.x, p.z, 1.4)) continue; this.claim({ x: p.x, z: p.z, w: 5.4, d: 1.9, a: p.a }); this.col.obox(p.x, p.z, 5.4, 1.9, p.a, 3.6, y - 3); this.later(p.x, y, p.z, p.a, () => this.bed(this.B.roof, this.D.roof, 0, -.3, 0, 5.4, .85, 1.9, this.r, '#cfc6b4')); }
  },

  /* ---------- power lines ---------- */
  // Poles along one side of an avenue, before its trees are planted so that none grows through them
  poles(e) {
    const r = this.r, f = -1, cut = e.cut.left, a = cut[0] + 6, b = e.L - cut[1] - 6, n = Math.max(1, Math.round((b - a) / 34)), chain = this.lines ||= new Map(); for (let i = 0; i < n; i++) {
      const s = a + (b - a) * (i + .2) / n, [x, z, h, an] = this.beside(e, s, f, e.w + .5), p = { x, z, y: h + KERB, a: an, s, e }, last = chain.get(e.name); if (street(x, z) && !hit.walk) continue; (this.masts ||= []).push(p); this.col.round(x, z, .17, p.y + 9.5); const can = r() < .4;
      this.later(x, p.y, z, an, () => { const R = this.B.roof, D = this.D.roof, w = '#5e4a38'; R.geo(new THREE.CylinderGeometry(.12, .18, 9.8, 8).translate(0, 4.6, 0), w); for (const [y, l] of [[9, 2.5], [8.1, 2]]) { D.box(0, y, .14, .12, .14, l, w); for (const k of [-.45, 0, .45]) D.geo(new THREE.CylinderGeometry(.05, .06, .2, 6).translate(0, y + .24, .14 + k * l), '#8fa39a'); } if (can) { R.geo(new THREE.CylinderGeometry(.3, .3, 1, 12).translate(.42, 7.1, 0), '#9aa0a2'); D.geo(new THREE.CylinderGeometry(.33, .33, .06, 12).translate(.42, 7.63, 0), '#7d8487'); } });
      if (last && Math.hypot(last.x - x, last.z - z) < 62) { const L = last; this.later(x, 0, z, 0, () => { for (const [y, k] of [[9.24, -1.1], [9.24, .14], [9.24, 1.2], [8.34, -.8], [8.34, 1]]) { const t = q => [q.x + Math.sin(q.a) * k - x, q.y + y, q.z + Math.cos(q.a) * k - z]; this.wire(t(L), t(p), .55 + Math.abs(k) * .1); } }); } chain.set(e.name, p);
    }
  },
  // And from every pole a line to the houses around it
  drops() { for (const p of this.masts || []) { const near = this.homes.filter(o => Math.hypot(o.x - p.x, o.z - p.z) < 25).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 3); this.later(p.x, 0, p.z, 0, () => { for (const o of near) { const [x, z] = this.spot(o, 0, o.d / 2 + .15); this.wire([0, p.y + 8.1, 0], [x - p.x, o.y + Math.min(o.H - .5, 9.5), z - p.z], .35, .016); } }); } },
  // A cable that hangs a little, thin but visible from every side
  wire(a, b, sag, t = .022, c = '#23262a') {
    const D = this.D.roof, n = 7, k = C(c), dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, u = -dz / l, v = dx / l, at = i => { const s = i / n; return [a[0] + dx * s, a[1] + (b[1] - a[1]) * s - sag * 4 * s * (1 - s), a[2] + dz * s]; }; let p = at(0); for (let i = 1; i <= n; i++) { const w = at(i), P = (o, s, y) => [o[0] + u * s * t, o[1] + y * t, o[2] + v * s * t]; for (const [s0, y0, s1, y1, m] of [[-1, -.6, 1, -.6, [0, -1, 0]], [1, -.6, 0, 1, [u, .5, v]], [0, 1, -1, -.6, [-u, .5, -v]]]) D.quad(P(p, s0, y0), P(w, s0, y0), P(w, s1, y1), P(p, s1, y1), m, [0, 0, 1, 1], k); p = w; }
  },

  /* ---------- round a villa ---------- */
  cypress(D, x, y, z, h) { const c = this.pick(['#2f5a34', '#37633a', '#2b5230']); D.geo(new THREE.CylinderGeometry(.09, .12, .6, 6).translate(x, y + .2, z), '#5a4330'); D.geo(new THREE.IcosahedronGeometry(1, 1).scale(.52, h * .4, .52).translate(x, y + .3 + h * .4, z), c); D.geo(new THREE.IcosahedronGeometry(1, 1).scale(.36, h * .32, .36).translate(x, y + h * .7, z), '#3d6b3e'); },
  // Flowers that climb a wall, from the ground up to h. nz: which way the wall looks
  climber(D, x, z, w, h, c, nz = 1) { const r = this.r; for (let k = 0; k < 70; k++) { const t = r() ** .7, X = x + (r() - .5) * w * (.35 + t * .9), s = .12 + r() * .15; D.geo(new THREE.IcosahedronGeometry(s, 0).scale(1.2, .9, .6).translate(X, .2 + t * h, z + nz * .1), r() < .4 ? this.pick(LEAF) : c); } },
};
