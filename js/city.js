// What makes each part of town look like itself: tower types for downtown, neon hotels on the beach, and Runtime Square.
// These are extra methods for World, kept apart because they are about looks. Walls you can hit are still made by col.box.
import * as THREE from '../lib/three.js';
import * as S from './signs.js';

const KERB = .15, FH = 3.4, FW = 3.2, WHITE = '#f7f3ea', C = (r, g, b) => new THREE.Color(r, g, b), NEON = ['#ff3f9f', '#2fdcff', '#ffb02e', '#7a5cff', '#3dffa8', '#ff5a3c'];
export const SQUARE = { x: 72, z0: -112, z1: 36 }; // the avenue that runs through Runtime Square
export const inSquare = (x, z) => Math.abs(x - SQUARE.x) < 34 && z > SQUARE.z0 && z < SQUARE.z1;
// A rectangle with rounded corners, as [x, z, normal x, normal z] going round. r = half the width makes a circle.
const outline = (w, d, r = 0, n = r ? 5 : 1) => { const o = []; for (let q = 0; q < 4; q++) { const sx = q < 2 ? 1 : -1, sz = q === 0 || q === 3 ? 1 : -1; for (let k = 0; k <= n; k++) { const a = (q + k / n) * Math.PI / 2, s = Math.sin(a), c = Math.cos(a); o.push([sx * (w / 2 - r) + s * r, sz * (d / 2 - r) + c * r, s, c]); } } return o; };
const at = (g, x, y, z, ry = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));

export const City = {
  // Walls round any outline. top narrows it towards the roof.
  prism(b, x, z, O, y, h, col, uv = L => [0, 0, L * .125, h * .125], top = 1) {
    const c = new THREE.Color(col), n = O.length, L = [0]; for (let i = 0; i < n; i++) { const p = O[i], q = O[(i + 1) % n]; L.push(L[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); } const [u0, v0, u1, v1] = uv(L[n]), k = b.p.length / 3;
    for (let i = 0; i <= n; i++) { const p = O[i % n], u = u0 + (u1 - u0) * L[i] / L[n]; b.p.push(x + p[0], y, z + p[1], x + p[0] * top, y + h, z + p[1] * top); for (let q = 0; q < 2; q++) { b.n.push(p[2], 0, p[3]); b.c.push(c.r, c.g, c.b); } b.t.push(u, v0, u, v1); if (i < n) { const a = k + i * 2; b.i.push(a, a + 2, a + 3, a, a + 3, a + 1); } }
  },
  cap(b, x, z, O, y, col, s = 1, up = 1) {
    const c = new THREE.Color(col), k = b.p.length / 3, n = O.length; b.p.push(x, y, z); for (const p of O) b.p.push(x + p[0] * s, y, z + p[1] * s); for (let i = 0; i <= n; i++) { b.n.push(0, up, 0); b.c.push(c.r, c.g, c.b); b.t.push(b.p[(k + i) * 3] * .125, b.p[(k + i) * 3 + 2] * .125); }
    for (let i = 0; i < n; i++) { const p = k + 1 + i, q = k + 1 + (i + 1) % n; up > 0 ? b.i.push(k, p, q) : b.i.push(k, q, p); }
  },
  slab(x, z, O, y, t, col) { const r = this.B.roof; this.prism(r, x, z, O, y, t, col); this.cap(r, x, z, O, y + t, col); this.cap(r, x, z, O, y, col, 1, -1); },
  // Floodlit walls: light laid just in front of them. top narrows it like the wall behind
  wash(x, z, w, d, y, h, col, rad = 0, top = 1) { this.prism(this.B.wash, x, z, outline(w + .14, d + .14, rad), y, h, col, L => [0, 0, Math.max(1, Math.round(L / 12)), 1], top); },
  tubeRing(x, z, O, y, col, t = .11) { this.prism(this.B.tube, x, z, O, y, t, col); },
  // Same job as tower(), for buildings that are not plain boxes
  mass(x, z, w, d, rad, h, style, col, { y = KERB, shop = false, collide = true, top = 1, n = 5 } = {}) {
    const O = outline(w, d, rad, n), r = this.r, y0 = y;
    if (shop) { const F = outline(w + .3, d + .3, rad + .15, n), row = (r() * 4) | 0, u = (r() * 4 | 0) / 4; this.prism(this.B.shop, x, z, F, y, 4.2, '#fff', L => [u, 1 - (row + 1) / 4, u + Math.round(L / 6.5) / 4, 1 - row / 4]); this.cap(this.B.roof, x, z, F, y + 4.2, '#8d8880'); y += 4.2; h -= 4.2; }
    const nf = Math.max(1, Math.round(h / FH)); h = nf * FH; const ou = (r() * 8 | 0) / 8, ov = (r() * 8 | 0) / 8; this.prism(this.B[style], x, z, O, y, h, col, L => [ou, ov, ou + Math.round(L / FW) / 8, ov + nf / 8], top); const t = y + h;
    this.cap(this.B.roof, x, z, O, t, '#7c7b78', top); this.boxes.push({ x, z, w: w * (1 + top) / 2, d: d * (1 + top) / 2, y0, y1: t, col, glass: style === 'glass' }); if (collide) { this.col.box(x, z, w, d, t, 0, rad); this.footprints.push([x, z, w, d]); } return t;
  },

  /* ---------- signs ---------- */
  face(b, x, y, z, dx, dz, w, h, uv, col) { const rx = dz, rz = -dx, a = w / 2; b.quad([x - rx * a, y, z - rz * a], [x + rx * a, y, z + rz * a], [x + rx * a, y + h, z + rz * a], [x - rx * a, y + h, z - rz * a], [dx, 0, dz], uv, col); },
  plate(x, y, z, dx, dz, w, h, t, col) { this.B.roof.box(x, y, z, dx ? t : w, h, dx ? w : t, col); },
  // An advert on a wall. Tall ones are twice as high as wide, wide ones two and a half times as wide as high. live = a screen that changes
  screen(x, y, z, dx, dz, w, tall = 0, { live = true, k = 0, spill = true, post = false } = {}) {
    const r = this.r, h = tall ? w * 2 : w * .4, s = (this.ns = (this.ns ?? .1) + .618034) % 1;  if (!live) k = k || (r() * (tall ? S.N_TALL : S.N_WIDE)) | 0; if (post) for (const q of [-.3, .3]) this.B.roof.box(x + dz * w * q, y - 3.4, z - dx * w * q, .3, 3.6 + h, .3, '#4a4d50');
    this.plate(x + dx * .15, y - .22, z + dz * .15, dx, dz, w + .44, h + .44, .34, '#1c1e22'); this.face(this.B.ads, x + dx * .36, y, z + dz * .36, dx, dz, w, h, [0, 0, 1, 1], C(tall, live ? 0 : (k + 11) / 20, s)); if (spill && y < 16) this.spills.push({ x: x + dx * 4, z: z + dz * 4, s: Math.min(18, 8 + w * .5), c: NEON[(s * 6) | 0] });
  },
  // Upright sign sticking out over the pavement, readable from both directions. kind: 0 short word, 1 long name
  blade(x, y, z, dx, dz, h, k = (this.r() * S.BLADES.length) | 0, name = false) {
    const w = h / (name ? 8 : 4), px = x + dx * (w / 2 + .35), pz = z + dz * (w / 2 + .35), uv = name ? S.uvName(k) : S.uvBlade(k); this.B.roof.box(px, y, pz, dx ? w : .26, h, dx ? .26 : w, '#1c1e22'); for (const q of [.2, .8]) this.B.roof.box(x + dx * .2, y + h * q, z + dz * .2, dx ? .4 : .08, .08, dx ? .08 : .4, '#33373b');
    for (const s of [-1, 1]) this.face(this.B.signs, px + dz * s * .14, y, pz + dx * s * .14, dz * s, dx * s, w, h, uv, C(1, 1, 1)); const c = new THREE.Color((name ? [...S.HOTELS, ...S.THEATRES] : S.BLADES)[k][1]); if (y < 9) this.spills.push({ x: x + dx * 2.6, z: z + dz * 2.6, s: 9, c: '#' + c.getHexString() });
  },
  shopSign(x, z, dx, dz, y, w = 5.4) { const k = (this.r() * S.SHOPS.length) | 0; this.plate(x, y - .06, z, dx, dz, w + .12, w / 4 + .12, .2, '#1c1e22'); this.face(this.B.signs, x + dx * .12, y, z + dz * .12, dx, dz, w, w / 4, S.uvShop(k), C(1, 1, 1)); if (this.r() < .6) this.spills.push({ x: x + dx * 2.4, z: z + dz * 2.4, s: 8, c: S.SHOPS[k][1] }); },
  billboard(x, y, z, dx, dz, w = 13) { this.col.box(x, z, dx ? .5 : w, dx ? w : .5, w * .5, y); this.screen(x, y, z, dx, dz, w, 0, { live: this.r() < .4, spill: false, post: true }); },
  awning(x, z, dx, dz, w, col, y = 3.1) {
    const b = this.B.roof, n = Math.max(4, Math.round(w / .55)), rx = dz, rz = -dx, P = (k, o, h) => [x + rx * (k / n - .5) * w + dx * o, h, z + rz * (k / n - .5) * w + dz * o];
    for (let k = 0; k < n; k++) { const c = new THREE.Color(k % 2 ? WHITE : col); b.quad(P(k, 1.15, y - .5), P(k + 1, 1.15, y - .5), P(k + 1, 0, y), P(k, 0, y), [dx * .4, .92, dz * .4], [0, 0, 1, 1], c); b.quad(P(k, 1.15, y - .72), P(k + 1, 1.15, y - .72), P(k + 1, 1.15, y - .5), P(k, 1.15, y - .5), [dx, 0, dz], [0, 0, 1, 1], c); b.quad(P(k + 1, 1.15, y - .5), P(k, 1.15, y - .5), P(k, 0, y), P(k + 1, 0, y), [0, -1, 0], [0, 0, 1, 1], c.clone().multiplyScalar(.7)); }
  },
  // Text that runs round a building
  ticker(x, y, z, dx, dz, w, h = 1.5) { this.plate(x + dx * .12, y - .1, z + dz * .12, dx, dz, w + .2, h + .2, .3, '#1c1e22'); const u = this.r(); this.face(this.B.tick, x + dx * .3, y, z + dz * .3, dx, dz, w, h, [u, 0, u + w / (h * 64), 1], C(1, 1, 1)); },
  // A theatre: lit canopy over the pavement, bulbs underneath and the name in lights above
  theatre(x, z, dx, dz, w, k) {
    this.theatres.push({ x, z, dx, dz }); const y = 4.4, h = 2.3, d = 3.1, rx = dz, rz = -dx, cx = x + dx * d / 2, cz = z + dz * d / 2, v = k % 2 ? 0 : .5, uv = [0, v, 1, v + .5]; this.plate(cx, y, cz, dx, dz, w, h, d, '#7a0f1e'); this.B.roof.quad([cx - rx * w / 2 - dx * d / 2, y - .02, cz - rz * w / 2 - dz * d / 2], [cx + rx * w / 2 - dx * d / 2, y - .02, cz + rz * w / 2 - dz * d / 2], [cx + rx * w / 2 + dx * d / 2, y - .02, cz + rz * w / 2 + dz * d / 2], [cx - rx * w / 2 + dx * d / 2, y - .02, cz - rz * w / 2 + dz * d / 2], [0, -1, 0], [0, 0, 1, 1], new THREE.Color('#e8c27a'));
    this.face(this.B.marq, x + dx * (d + .03), y, z + dz * (d + .03), dx, dz, w, h, uv, C(1, 1, 1)); for (const s of [-1, 1]) this.face(this.B.marq, cx + rx * s * (w / 2 + .03), y, cz + rz * s * (w / 2 + .03), rx * s, rz * s, d, h, [.18, uv[1], .82, uv[3]], C(1, 1, 1));
    for (let a = 0; a < 9; a++) for (let o = 0; o < 3; o++) { const e = (a / 8 - .5) * (w - .7), q = .5 + o * 1.05; this.B.tube.box(x + rx * e + dx * q, y - .14, z + rz * e + dz * q, .16, .1, .16, '#ffd98a'); } for (const e of [y - .02, y + h]) this.plateTube(cx, e, cz, dx, dz, w + .12, d + .12, k % 2 ? '#ff4f8a' : '#ffd34d'); this.spills.push({ x: x + dx * 3, z: z + dz * 3, s: 17, c: '#ffd08a' }, { x: x + dx * 3, z: z + dz * 3, s: 11, c: '#ffd08a' });
    this.blade(x, y + h + .4, z, dx, dz, 15, S.HOTELS.length + k % S.THEATRES.length, true);
  },
  plateTube(x, y, z, dx, dz, w, d, col) { this.prism(this.B.tube, x, z, outline(dx ? d : w, dx ? w : d), y, .1, col); },

  /* ---------- downtown ---------- */
  zone_downtown(cx, cz, i, j) {
    const r = this.r, kinds = ['deco', 'glass', 'chicago', 'brace', 'crown', 'corn', 'bundle', 'blue'];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = cx + sx * 12.4, z = cz + sz * 12.4, near = 1 - Math.hypot(i - 5, j - 2) / 3.4, h = 26 + near * 48 + r() * 30, kind = kinds[(this.nd = (this.nd ?? 0) + 3) % 8], sq = [[sx, 0], [0, sz]].filter(([dx, dz]) => dx ? x + dx * 20 > 60 && x + dx * 20 < 84 && inSquare(x + dx * 12, z) : inSquare(x, z + dz * 12) && Math.abs(z + dz * 20 + 36) < 14);
      const T = this['tower_' + kind](x, z, h, sq.length ? 19.5 : 13 + r() * 5, sq.length), out = [[sx, 0], [0, sz]]; this.beacons.push([x, T.top + 1, z]);
      for (const [dx, dz] of out) {
        const X = x + dx * 11.02, Z = z + dz * 11.02; if (sq.some(q => q[0] === dx && q[1] === dz)) { this.lights(X, Z, dx, dz, T); continue; }
        if (r() < .5) this.awning(x + dx * 11.17, z + dz * 11.17, dx, dz, 5.6, this.pick(['#b8322f', '#1f6f5c', '#27466e', '#17181c'])); if (r() < .5) this.shopSign(X + dx * .1, Z + dz * .1, dx, dz, 5, 6.4); else if (r() < .6) this.screen(X, 5.6, Z, dx, dz, 13, 0, { live: r() < .5 }); if (r() < .7) this.blade(X + dz * 9.4, 5.2, Z - dx * 9.4, dx, dz, 6 + r() * 3);
      }
    }
  },
  // One wall of Runtime Square, covered from the shop fronts up
  lights(x, z, dx, dz, T) {
    const n = this.nl = (this.nl ?? -1) + 1, rx = dz, rz = -dx, on = (e, y, w, tall, o) => this.screen(x + rx * e, y, z + rz * e, dx, dz, w, tall, o), lay = n % 4, r = this.r;
    if (lay === 0) { for (const e of [-7.2, 0, 7.2]) on(e, 5.3, 6.6, 1); } else if (lay === 1) { on(-3.7, 5.3, 13.6, 0); on(-3.7, 11.5, 13.6, 0); on(7.3, 5.3, 6.5, 1); } else if (lay === 2) { this.theatre(x, z, dx, dz, 10, this.nt = (this.nt ?? -1) + 1); for (const e of [-7.6, 7.6]) on(e, 7.2, 5.6, 1); } else { this.ticker(x, 4.9, z, dx, dz, 21.4); on(0, 7.2, 21, 0); this.ticker(x, 16.4, z, dx, dz, 21.4); }
    if (lay !== 2) for (const e of [-10.6, 10.6]) if (r() < .75) this.blade(x + rx * e, 5.4, z + rz * e, dx, dz, 8.4);
    if (T.half) { const o = 11.02 - T.half; if (n % 2) on2(this, 9.5, 1); else { on2(this, 14, 0); on2(this, 14, 0, 6.6); } function on2(w, s, tall, up = 0) { w.screen(x - dx * o, T.base + 2 + up, z - dz * o, dx, dz, s, tall); } }
  },
  tower_deco(x, z, h, b) { // stepped stone, narrow windows, a lit crown
    const c = this.pick(['#e2d3b8', '#d8c5a6', '#cfc8ba']), g = this.pick(['#ffc85c', '#ff9a3c', '#ffe3a0']); let y = this.tower(x, z, 22, 22, b, 'pier', c, { shop: true }); const base = y; for (const [w, q] of [[17, .45], [13, .3], [9.4, .2]]) { const t = this.tower(x, z, w, w, h * q, 'pier', c, { y, collide: false }); this.col.box(x, z, w, w, t - y, y - 1).rim = .9; if (w < 17) this.tubeRing(x, z, outline(w + .5, w + .5), y + .5, g, .4); this.wash(x, z, w, w, y + .4, Math.min(t - y - .4, w === 17 ? 11 : 20), w === 17 ? '#8a5526' : '#d98a3c'); y = t; }
    for (const [w, q] of [[7, 2.4], [5, 2.2], [3.2, 2]]) { this.col.box(x, z, w, w, q, y); this.B.roof.box(x, y, z, w, q, w, c); this.tubeRing(x, z, outline(w + .1, w + .1), y + q - .5, g, .45); y += q; } this.B.roof.geo(at(new THREE.ConeGeometry(1.3, 11, 8), x, y + 5.5, z), '#b7a06a'); this.col.round(x, z, .7, y + 9.5, y); return { top: y + 11, base, half: 8.52 };
  },
  tower_glass(x, z, h, b) { const c = this.pick(['#9cc9e6', '#a6ddd6']), base = this.tower(x, z, 22, 22, b, 'strip', '#dfe3e6', { shop: true }), t = this.mass(x, z, 16.5, 16.5, 3.6, h * 1.05, 'glass', c, { y: base, collide: false }); this.col.box(x, z, 16.5, 16.5, t); this.col.box(x, z, 17.3, 17.3, .5, t, 4); this.col.box(x, z, 9, 9, 6.5, t + .5, 2); this.slab(x, z, outline(17.3, 17.3, 4), t, .5, '#eef2f4'); this.mass(x, z, 9, 9, 2, 6, 'glass', c, { y: t + .5, collide: false }); this.tubeRing(x, z, outline(17.4, 17.4, 4.05), t + .05, '#7fdcff', .4); return { top: t + 7, base, half: 8.27 }; },
  tower_blue(x, z, h, b) { // a blade of glass with a slanted roof
    const c = this.pick(['#5f9fd6', '#d9a066']), base = this.tower(x, z, 22, 22, b, 'grid', '#cfcac0', { shop: true }), t = this.tower(x, z, 18, 13, h * .95, 'glass', c, { y: base, collide: false, parapet: false }), k = this.B.roof, q = new THREE.Color(c); this.col.box(x, z, 18, 13, t); this.air?.add({ x, z, w: 18, d: 13, low: () => t - 1, top: l => t + (l + 9) / 2 }); const H = t + 9, a = [x - 9, t, z + 6.5], e = [x + 9, t, z + 6.5], f = [x + 9, t, z - 6.5], g = [x - 9, t, z - 6.5], u = [x + 9, H, z + 6.5], v = [x + 9, H, z - 6.5], w = [0, 0, 1, 1];
    k.quad(a, e, u, u, [0, 0, 1], w, q); k.quad(f, g, v, v, [0, 0, -1], w, q); k.quad(e, f, v, u, [1, 0, 0], w, q); k.quad(a, u, v, g, [-.45, .89, 0], w, new THREE.Color('#e4eef4')); this.B.tube.box(x + 9.02, H - .1, z, .14, .14, 13, '#5cb8ff'); return { top: H, base, half: 0 };
  },
  tower_chicago(x, z, h, b) { // terracotta, wide windows, a deep cornice and a water tank
    const c = this.pick(['#f4eddc', '#e9dcc4', '#c98a63']), H = Math.max(b + 6, 27 + h * .16), t = this.mass(x, z, 22, 22, 2.6, H, 'chicago', c, { shop: true }), k = this.B.roof; for (const [y, e, q] of [[KERB + 4.2, .9, .5], [KERB + 4.2 + FH * 2, .6, .3], [t - .4, 2.6, .7], [t - 1.1, 1.4, .5]]) this.slab(x, z, outline(22 + e, 22 + e, 2.6 + e / 2), y, q, e > 2 ? c : '#d8cdb8'); this.wash(x, z, 22, 22, KERB + 4.8, 9, '#a8733a', 2.6); this.tank(x + 4, t, z - 4); this.col.round(x + 4, z - 4, 1.7, t + 6, t + 2); this.col.box(x - 5, z + 4, 5, 4, 3, t); k.box(x - 5, t, z + 4, 5, 3, 4, '#a8a197'); return { top: t + 7, base: b, half: 11.02 };
  },
  tank(x, y, z) { const k = this.B.roof; for (const s of [-1, 1]) for (const q of [-1, 1]) k.box(x + s, y, z + q, .18, 2.4, .18, '#444'); k.geo(at(new THREE.CylinderGeometry(1.7, 1.7, 3, 12), x, y + 3.8, z), '#7a5238'); k.geo(at(new THREE.ConeGeometry(2, 1.3, 12), x, y + 5.9, z), '#5a4a40'); },
  tower_brace(x, z, h, b) { // dark, tapering, with crossed bracing on the outside
    const base = this.tower(x, z, 22, 22, b, 'dark', '#6b7078', { shop: true }), W = 18, tp = .62, y0 = base, t = this.mass(x, z, W, W, 0, h * 1.2, 'dark', '#6b7078', { y: base, collide: false, top: tp }), k = this.B.roof, H = t - y0, c = new THREE.Color('#2a2d32'), n = 3; for (let i = 0, m = 14; i < m; i++) { const e = W * (1 - (1 - tp) * i / m); this.col.box(x, z, e, e, H / m, y0 + H * i / m); } /* narrower step by step */ 
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const P = (e, q, o = .14) => { const w = W / 2 * (1 - (1 - tp) * q); return [x + dx * (w + o) + dz * w * e, y0 + H * q, z + dz * (w + o) - dx * w * e]; }; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = P(-s, i / n), e = P(s, (i + 1) / n), up = 1.1, A = [a, e], q = p => [p[0], p[1] + up, p[2]]; s > 0 ? k.quad(A[0], A[1], q(A[1]), q(A[0]), [dx, 0, dz], [0, 0, 1, 1], c) : k.quad(A[1], A[0], q(A[0]), q(A[1]), [dx, 0, dz], [0, 0, 1, 1], c); } }
    for (const s of [-2, 2]) { k.box(x + s, t, z, .5, 9, .5, '#d8dcde'); k.box(x + s, t + 9, z, .2, 7, .2, '#c1342a'); } this.tubeRing(x, z, outline(W * tp + .3, W * tp + .3), t - .6, '#fff6e0', .35); return { top: t + 15, base, half: 0 };
  },
  tower_corn(x, z, h, b) { // round, a balcony on every floor
    const base = this.tower(x, z, 22, 22, b, 'strip', '#e8e2d5', { shop: true }), R = 8.6, H = Math.round(h * .85 / FH) * FH, t = this.mass(x, z, R * 2, R * 2, R, H, 'strip', '#efe8da', { y: base, collide: false, n: 6 }), O = outline(R * 2 + 2.2, R * 2 + 2.2, R + 1.1, 6); this.col.box(x, z, R * 2 + 2.2, R * 2 + 2.2, t + .7 - base, base, R + 1.1); this.col.box(x, z, 7, 7, 5.4, t + .7, 3.5); for (let y = base + .1; y < t; y += FH) this.slab(x, z, O, y, .5, '#f1ebdf'); this.slab(x, z, O, t, .7, '#f1ebdf'); this.mass(x, z, 7, 7, 3.5, 5, 'strip', '#d9d2c4', { y: t + .7, collide: false }); this.tubeRing(x, z, outline(R * 2 + 2.3, R * 2 + 2.3, R + 1.15, 6), t + .15, '#ff8a3c', .4); return { top: t + 7, base, half: 0 };
  },
  tower_bundle(x, z, h, b) { // square tubes tied together, each stopping at its own height
    const c = this.pick(['#8a7a68', '#59616b']), base = this.tower(x, z, 22, 22, b, 'dark', c, { shop: true }); let m = 0; [[-1, -1, 1.25], [1, -1, .85], [1, 1, .55], [-1, 1, 1.02]].forEach(([a, e, q]) => { const t = this.tower(x + a * 4.3, z + e * 4.3, 8.6, 8.6, h * q, 'dark', c, { y: base, collide: false }); this.col.box(x + a * 4.3, z + e * 4.3, 8.6, 8.6, t).rim = .9; m = Math.max(m, t); }); this.B.roof.box(x - 4.3, m, z - 4.3, .3, 12, .3, '#d8dcde'); this.wash(x - 4.3, z - 4.3, 8.6, 8.6, m - 7, 7, '#5a7fb0'); return { top: m + 12, base, half: 8.62 };
  },
  tower_crown(x, z, h, b) { // pale tower with a pointed copper roof
    const c = this.pick(['#e6e0d4', '#d6b89c']), base = this.tower(x, z, 22, 22, b, 'grid', c, { shop: true }), t = this.tower(x, z, 16, 16, h * .85, 'pier', c, { y: base, collide: false }), k = this.B.roof; this.col.box(x, z, 16, 16, t).rim = .9; this.col.box(x, z, 12, 12, 3.4, t); for (let i = 0; i < 6; i++) this.col.box(x, z, 11.9 * (1 - i / 6), 11.9 * (1 - i / 6), 2.17, t + 3.4 + i * 2.17); this.tubeRing(x, z, outline(16.5, 16.5), t + .4, '#3dffc0', .45); this.wash(x, z, 16, 16, base + .4, 13, '#7a5a34'); this.wash(x, z, 12, 12, t + .1, 3.3, '#e0b070'); this.prism(this.B.wash, x, z, outline(12.1, 12.1), t + 3.5, 12.6, '#58e0b4', L => [0, 0, 4, .8], .03); k.box(x, t, z, 12, 3.4, 12, c); k.geo(at(new THREE.ConeGeometry(8.4, 13, 4, 1, false, Math.PI / 4), x, t + 9.9, z), '#4f9c86'); k.box(x, t + 16, z, .22, 5, .22, '#d8dcde'); return { top: t + 21, base, half: 8.02 };
  },

  /* ---------- the beach front: rounded corners, ledges over the windows, a fin with the name in neon ---------- */
  hotel(x, z, a) {
    const r = this.r, n = this.nh = (this.nh ?? -1) + 1, k = n % S.HOTELS.length, wall = ['#ffd9d0', '#bfeee4', '#fff0c0', '#fdfaf2', '#dccbf2', '#ffd9b0', '#bfe4f7'][n % 7], trim = ['#ff7fa0', '#2fb8ac', '#ff9a4d', '#4fb3d9', '#9a7ad0', '#ff6f59', '#f2a93b'][n % 7], neon = S.HOTELS[k][1], neon2 = NEON[(n * 5 + 1) % 6], w = 15, d = 14.6, rad = [3.4, 1.6, 4.6][n % 3], floors = 2 + (r() * 3 | 0), h = 4.2 + floors * FH, t = this.mass(x, z, w, d, rad, h, 'deco', wall, { shop: true }), roof = this.B.roof, fz = z + d / 2, y0 = KERB + 4.2;
    this.slab(x, z, outline(w + 1.7, d + 1.7, rad + .85), y0 - .12, .3, WHITE); this.tubeRing(x, z, outline(w + 1.8, d + 1.8, rad + .9), y0, neon2); for (let f = 1; f <= floors; f++) { const y = y0 + f * FH - .82; this.slab(x, z, outline(w + .9, d + .9, rad + .45), y, .15, f % 2 ? WHITE : trim); if (f === floors || n % 2) this.tubeRing(x, z, outline(w + .98, d + .98, rad + .5), y + .02, f % 2 ? neon : neon2, .09); }
    this.slab(x, z, outline(w + .3, d + .3, rad + .15), t, .75, trim); for (const [e, q] of [[8.4, 1.5], [5.4, 2.7]]) { roof.box(x, t, fz - .55, e, q, 1.2, wall); roof.box(x, t + q, fz - .55, e + .2, .16, 1.4, trim); }
    const top = t + 4.4, H = top - y0 - .6; if (n % 2) { roof.box(x, y0 + .3, fz + .25, 2.8, top - y0, .9, trim); const sw = H / 8; this.face(this.B.signs, x, y0 + .5, fz + .73, 0, 1, sw, H, S.uvName(k), C(1, 1, 1)); for (const e of [-1.15, 1.15]) this.B.tube.box(x + e, y0 + .4, fz + .74, .12, top - y0 - .2, .1, neon2); } else { roof.box(x, y0 + .3, fz + .95, .5, top - y0, 2.2, trim); this.blade(x, y0 + .6, fz + .1, 0, 1, Math.min(H, 13), k, true); this.B.tube.box(x, y0 + .4, fz + 2.1, .14, top - y0 - .2, .12, neon2); }
    for (const e of n % 3 ? [-1, 1] : [1]) for (let f = 0; f < floors; f++) { const px = x + e * 2.6, y = y0 + f * FH + 1.75; roof.geo(at(new THREE.CylinderGeometry(.62, .62, .16, 18).rotateX(Math.PI / 2), px, y, fz + .03), WHITE); roof.geo(at(new THREE.CylinderGeometry(.44, .44, .2, 16).rotateX(Math.PI / 2), px, y, fz + .04), '#25506a'); }
    this.spills.push({ x, z: fz + 3.4, s: 17, c: neon }, { x: x + 4, z: fz + 6, s: 13, c: neon2 }); if (a) this.spills.push({ x: x + a * (w / 2 + 3), z, s: 14, c: neon2 });
  },
  zone_beach(cx, cz) {
    this.perimeter(cx, cz, (x, z, a, b) => {
      if (b === 1) return this.hotel(x, z, a); if (b === -1 && a === 0) return this.gap(x, z, 0, -1, 'beach'); const t = this.mass(x, z, 15, 14.6, this.pick([0, 1.6, 3.2]), 9 + this.r() * 9, this.pick(['deco', 'stucco', 'deco']), this.pick(['#f6b8a8', '#a8dcd4', '#f7e3a4', '#f2f0ea', '#c9b6e4', '#f5cfa0']), { shop: true }); this.slab(x, z, outline(15.8, 15.4, 2), t, .4, WHITE); this.dress(x, z, a, b, 7.5, 'beach');
    });
  },

  /* ---------- the older streets ---------- */
  // Awnings, signs and blades on the outer walls of a building
  dress(x, z, a, b, off, zn) {
    for (const [dx, dz] of [[a, 0], [0, b]]) { if (!dx && !dz) continue; const r = this.r, X = x + dx * (off + .17), Z = z + dz * (off + .17); if (r() < .6) for (const e of r() < .5 ? [-3.7, 3.7] : [0]) this.awning(X + dz * e, Z - dx * e, dx, dz, 4.6, this.pick(['#b8322f', '#1f6f5c', '#d08a1d', '#27466e', '#c8506a'])); if (r() < .5) this.shopSign(X - dx * .05, Z - dz * .05, dx, dz, 4.75, 4.6 + r() * 2); if (r() < .4) this.blade(X - dx * .15 + dz * 6.4, 4.9, Z - dz * .15 - dx * 6.4, dx, dz, 4.4 + r() * 2.4); }
  },
  escape(x, z, dx, dz, y, top) { // iron stairs down the front
    const b = this.B.roof, c = '#2b2f33', rx = dz, rz = -dx; for (let f = y + FH; f < top - 1; f += FH) { const X = x + dx * .6, Z = z + dz * .6; this.plate(X, f - .1, Z, dx, dz, 4.4, .08, 1.1, c); this.plate(x + dx * 1.12, f + .85, z + dz * 1.12, dx, dz, 4.4, .06, .06, c); for (let k = -2; k <= 2; k++) b.box(x + dx * 1.12 + rx * k * 1.08, f, z + dz * 1.12 + rz * k * 1.08, .05, .9, .05, c); if (f + FH < top - 1) for (let k = 0; k < 9; k++) { const e = -1.7 + k * .4; b.box(x + dx * .75 + rx * e, f + k * FH / 9, z + dz * .75 + rz * e, dx ? .5 : .34, .06, dx ? .34 : .5, c); } }
  },
  zone_midtown(cx, cz, i, j) {
    this.perimeter(cx, cz, (x, z, a, b) => {
      const r = this.r; if (r() < .16) return this.gap(x, z, a, b, 'midtown'); const st = this.pick(['grid', 'strip', 'stucco', 'brick', 'chicago', 'pier', 'loft']), c = this.pick(['#e4d6bd', '#d9b99a', '#cfd5d6', '#c98f73', '#e8e2d5', '#a9bcc0', '#9fb39a', '#d99a86']), h = 11 + r() * 17, t = st === 'chicago' ? this.mass(x, z, 15.4, 15.4, 2, h, st, c, { shop: true }) : this.tower(x, z, 15.4, 15.4, h, st, c, { shop: true }); if (r() < .5) this.slab(x, z, outline(16.6, 16.6, st === 'chicago' ? 2.6 : 0), t - .5, .6, '#e8e0d0');
      this.dress(x, z, a, b, 7.7, 'midtown'); const [dx, dz] = a && !b ? [a, 0] : [0, b || 1]; if (r() < .16) this.billboard(x + a * 5, t + 3.4, z + b * 5, dx, dz, 12); else if (r() < .2 && t > 17) this.screen(x + dx * 7.72, 8.2, z + dz * 7.72, dx, dz, 10, 0, { live: r() < .5 }); if (r() < .1 && !this.midTheatre) { this.midTheatre = true; this.theatre(x + dx * 7.8, z + dz * 7.8, dx, dz, 9, 3); }
    });
  },
  zone_legacy(cx, cz) {
    this.perimeter(cx, cz, (x, z, a, b) => {
      const r = this.r; if (r() < .18) return this.gap(x, z, a, b, 'legacy'); const st = this.pick(['brick', 'loft', 'brick', 'loft', 'grid']), c = this.pick(['#c56d50', '#a65a48', '#d3946a', '#9a6252', '#e0c09a', '#a88674', '#8fa08f']), shop = r() < .75, t = this.tower(x, z, 15.6, 15.6, 9 + r() * 9, st, c, { shop }); if (r() < .6) this.slab(x, z, outline(16.7, 16.7), t - .45, .6, '#cbbba0'); if (shop) this.dress(x, z, a, b, 7.8, 'legacy');
      const [dx, dz] = a && (!b || r() < .5) ? [a, 0] : [0, b]; if (r() < .45 && t > 12) this.escape(x + dx * 7.82, z + dz * 7.82, dx, dz, shop ? KERB + 4.2 : KERB, t); else if (r() < .3 && t > 13) this.screen(x + dx * 7.55, 5.4 + r(), z + dz * 7.55, dx, dz, r() < .5 ? 11 : 3.4, 0, { live: false, spill: false }); if (r() < .35) this.tank(x + 3, t, z - 3);
    });
  },
  // Strings of bulbs across the street that leads to the pier
  strings() { for (let z = 116; z < 250; z += 11) { if (Math.abs(((z + 252) % 72) - 0) < 9 || (z + 252) % 72 > 63) continue; for (let k = 0; k <= 26; k++) { const t = k / 26, x = -12.4 + t * 24.8, y = 8 - Math.sin(t * Math.PI) * 1.3; this.B.tube.box(x, y, z + Math.sin(k * 2) * .05, .13, .17, .13, k % 3 ? '#ffd08a' : NEON[(k / 3 + z | 0) % 6]); if (k < 26) this.B.roof.box(x + .48, y + .15, z, .96, .02, .02, '#22252a'); } } },
};

/* ---------- night glow ---------- */
export function nightlife(world) {
  world.spillMat = new THREE.MeshBasicMaterial({ map: world.poolMat.map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); world.spill = world.lightOnGround(world.spills, world.spillMat);
  const g = new THREE.CylinderGeometry(9, .7, 190, 20, 1, true).translate(0, 95, 0), n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const f = Math.max(0, 1 - g.attributes.position.getY(i) / 190); col.fill(f, i * 3, i * 3 + 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); world.beamMat = new THREE.MeshBasicMaterial({ color: '#cfe4ff', vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }); world.beams = [[48.4, 20, -48.4], [95, 20, 12]].map(([x, y, z]) => { const b = new THREE.Mesh(g, world.beamMat); b.position.set(x, y, z); b.rotation.order = 'YXZ'; world.scene.add(b); return b; });
}
