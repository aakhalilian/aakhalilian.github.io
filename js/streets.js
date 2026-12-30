// Draws the land across the canal and behind the Greenfield: ground, bending streets, kerbs, crossings and quay walls. Where everything goes is in land.js.
// These are extra methods for World.
import * as THREE from '../lib/three.js';
import { NODES, EDGES, FIELDS, COASTS, KERB, on, landHeight } from './land.js';
import { split } from './sight.js';
import { Bridge } from './bridge.js';
import { groundHeight } from './world.js';

const W = '#e9e9e4', Y = '#f0b429', C = {}, col = c => C[c] ||= new THREE.Color(c), q = [0, 0, 0, 0, 0], STONE = '#d2d0c8', GUTTER = '#3b3d41';
const tar = (x, z) => [(x + 296) / 592, 1 - (z + 260) / 520], flags = (x, z) => [x * .125, -z * .125]; // the same pattern as in the city, so the two run into each other
export const Streets = {
  // A strip along a street, from s0 to s1 and from l0 to l1 metres right of its middle. y0, y1: how high its two sides are above the road. The same l twice makes a wall
  ribbon(b, e, s0, s1, l0, l1, y0, y1, c, uv = flags) {
    if (s1 - s0 < .05) return; const S = [s0]; for (let i = 0; i < e.n; i++) if (e.s[i] > s0 + .3 && e.s[i] < s1 - .3) S.push(e.s[i]); S.push(s1); const k = b.p.length / 3, wall = l0 === l1, hue = col(c);
    S.forEach((s, i) => {
      const a = on(e, Math.max(0, s - .7), q)[2], h1 = on(e, Math.min(e.L, s + .7), q)[2], g = (h1 - a) / 1.4; on(e, s, q); const [x, z, h, tx, tz] = q, rx = -tz, rz = tx, m = Math.hypot(1, g); for (const [l, y] of [[l0, y0], [l1, y1]]) {
        const X = x + rx * l, Z = z + rz * l; b.p.push(X, h + y, Z); if (wall) { const f = y1 > y0 ? -1 : 1; b.n.push(rx * f, 0, rz * f); b.t.push(s * .125, y * .125); } else { b.n.push(-tx * g / m, 1 / m, -tz * g / m); b.t.push(...uv(X, Z)); } b.c.push(hue.r, hue.g, hue.b);
      } if (i) { const o = k + i * 2; b.i.push(o - 2, o - 1, o + 1, o - 2, o + 1, o); }
    });
  },
  // Any flat shape, given as points round its edge: [x, y, z]
  sheet(b, P, c, uv = flags, n = [0, 1, 0]) {
    const k = b.p.length / 3, hue = col(c); let area = 0; P.forEach((p, i) => { const r = P[(i + 1) % P.length]; area += p[0] * r[2] - r[0] * p[2]; b.p.push(...p); b.n.push(...n); b.t.push(...uv(p[0], p[2])); b.c.push(hue.r, hue.g, hue.b); });
    for (let i = 1; i < P.length - 1; i++) area < 0 ? b.i.push(k, k + i, k + i + 1) : b.i.push(k, k + i + 1, k + i);
  },
  // Upright faces below a row of points, seen from the right when you walk along it
  curtain(b, P, down, c) { const hue = col(c); let s = 0; for (let i = 1; i < P.length; i++) { const [a, r] = [P[i - 1], P[i]], dx = r[0] - a[0], dz = r[2] - a[2], l = Math.hypot(dx, dz); if (l < .02) continue; b.quad([a[0], a[1] - down, a[2]], [r[0], r[1] - down, r[2]], r, a, [-dz / l, 0, dx / l], [s * .125, 0, (s + l) * .125, down * .125], hue); s += l; } },

  streets() {
    const { pave, mark, roof } = this.B, A = this.B.tar = new this.Builder(), S = this.site; this.ground2();
    for (const e of EDGES) {
      if (e.bridge) continue; const { right, left } = e.cut, s0 = e.a.city ? 8 : 0, s1 = e.L - (e.b.city ? 8 : 0), w = e.w, o = w + e.walk, r0 = Math.max(right[0], s0), r1 = Math.min(e.L - right[1], s1), l0 = Math.max(left[0], s0), l1 = Math.min(e.L - left[1], s1), shoulder = e.estate ? '#b9b2a2' : '#b9b8b2';
      this.ribbon(A, e, s0, s1, -w, w, 0, 0, e.crooked ? '#c98a72' : '#ffffff', tar);
      if (e.walk) for (const [f, a, b] of [[1, r0, r1], [-1, l0, l1]]) {
        this.ribbon(pave, e, a, b, ...(f > 0 ? [w, o] : [-o, -w]), KERB, KERB, shoulder); this.ribbon(pave, e, a, b, f * w, f * w, ...(f > 0 ? [-.02, KERB] : [KERB, -.02]), STONE); this.ribbon(pave, e, a, b, f * o, f * o, ...(f > 0 ? [KERB, -.9] : [-.9, KERB]), '#8d8a83');
        this.ribbon(mark, e, a, b, ...(f > 0 ? [w, w + .34] : [-w - .34, -w]), KERB + .012, KERB + .012, STONE); this.ribbon(mark, e, a, b, ...(f > 0 ? [w - .45, w] : [-w, -w + .45]), .016, .016, GUTTER);
      } else for (const [f, a, b] of [[1, r0, r1], [-1, l0, l1]]) { this.ribbon(pave, e, a, b, ...(f > 0 ? [w, w + .7] : [-w - .7, -w]), .01, -.12, e.crooked ? '#a9603f' : '#8f8a78'); if (!e.crooked) this.ribbon(mark, e, a, b, ...(f > 0 ? [w - .5, w - .36] : [-w + .36, -w + .5]), .02, .02, W); }
      const from = e.a.arms.length > 2 || e.a.city ? Math.max(r0, l0) + (e.cross ? 4.6 : 1.4) : 0, to = e.L - (e.b.arms.length > 2 || e.b.city ? e.L - Math.min(r1, l1) + (e.cross ? 4.6 : 1.4) : e.b.end || 0);
      if (e.crooked) continue; if (e.estate) for (let s = from; s < to - 3; s += 9) this.ribbon(mark, e, s, s + 3, -.06, .06, .02, .02, W); else for (const l of [-.16, .16]) this.ribbon(mark, e, from, to, l - .06, l + .06, .02, .02, Y);
      if (!e.cross) continue; for (const [n, way] of [[e.a, 1], [e.b, -1]]) if (n.arms.length > 2) { // zebra stripes and the line to stop at
        const c = way > 0 ? Math.max(r0, l0) : e.L - Math.min(r1, l1), at = s => way > 0 ? c + s : e.L - c - s; for (let k = -4; k <= 4; k++) this.ribbon(mark, e, Math.min(at(.9), at(3.4)), Math.max(at(.9), at(3.4)), k * 1.25 - .35, k * 1.25 + .35, .02, .02, W); this.ribbon(mark, e, Math.min(at(4.1), at(4.5)), Math.max(at(4.1), at(4.5)), ...(way > 0 ? [-5.8, -.4] : [.4, 5.8]), .02, .02, W);
      }
    }
    // Where streets meet: road in the middle, and the pavement going round each corner
    for (const k in NODES) {
      const n = NODES[k]; if (n.city) continue; if (n.end) { this.turnaround(n, A); continue; } const rim = [];
      for (const c of n.corners) {
        const y = (a, s) => on(a.e, a.way > 0 ? s : a.e.L - s, q)[2], m = c.arc.length - 1, hp = y(c.p, c.p.cut[1]), hq = y(c.q, c.q.cut[0]), H = j => j === 0 ? hp : j === m ? hq : n.h, arc = c.arc.map((p, j) => [p[0], H(j), p[1]]); rim.push(...arc);
        if (!c.p.e.walk && !c.q.e.walk) continue; const M = c.out.length - 1, out = c.out.map((p, j) => [p[0], (j === 0 ? hp : j === M ? hq : n.h) + KERB, p[1]]), up = p => [p[0], p[1] + KERB, p[2]], shoulder = c.p.e.estate ? '#b9b2a2' : '#b9b8b2';
        this.sheet(pave, [...arc.map(up), ...out.reverse()], shoulder); this.curtain(pave, arc.map(up).reverse(), KERB + .02, STONE); this.curtain(pave, [...out].reverse(), 1, '#8d8a83');
        if (c.C && c.p.e.cross && c.q.e.cross) { const [x, z] = c.arc[3], d = Math.hypot(x - c.C[0], z - c.C[1]), ux = (c.C[0] - x) / d, uz = (c.C[1] - z) / d; this.sheet(mark, [[x + ux * .3 - uz * 1.1, n.h + KERB + .015, z + uz * .3 + ux * 1.1], [x + ux * .3 + uz * 1.1, n.h + KERB + .015, z + uz * .3 - ux * 1.1], [x + ux * 1.4 + uz * 1.1, n.h + KERB + .015, z + uz * 1.4 - ux * 1.1], [x + ux * 1.4 - uz * 1.1, n.h + KERB + .015, z + uz * 1.4 + ux * 1.1]], '#d8a83a'); }
      }
      for (let i = 0; i < rim.length; i++) this.sheet(A, [[n.x, n.h, n.z], rim[i], rim[(i + 1) % rim.length]], '#ffffff', tar); if (n.arms.length > 2) this.crossing(n);
    }
    this.bridge = new Bridge(this); this.bridge.build(); const mesh = A.mesh(this.asphalt, { cast: false }); this.scene.add(...split(mesh, 300)); delete this.B.tar;
  },
  // The round end of a cul-de-sac, with a tree in the middle
  turnaround(n, A) {
    const { pave, mark, roof } = this.B, R = n.end, o = n.arms[0].e.walk ? 1.7 : .7, a0 = Math.atan2(n.arms[0].dz, n.arms[0].dx), gap = Math.asin(n.arms[0].e.w / R), N = 40, P = (r, a, y) => [n.x + Math.cos(a) * r, n.h + y, n.z + Math.sin(a) * r], ring = (r0, r1, y, b, c) => { for (let i = 0; i < N; i++) { const a = a0 + gap + (6.2832 - gap * 2) * i / N, t = a0 + gap + (6.2832 - gap * 2) * (i + 1) / N; this.sheet(b, [P(r0, a, y), P(r0, t, y), P(r1, t, y), P(r1, a, y)], c); } }, y = n.arms[0].e.walk ? KERB : 0;
    this.sheet(A, Array.from({ length: 48 }, (_, i) => P(R, i / 48 * 6.2832, 0)), '#ffffff', tar); ring(R, R + o, y, pave, y ? '#b9b2a2' : '#8f8a78'); const at = Array.from({ length: N + 1 }, (_, i) => a0 + gap + (6.2832 - gap * 2) * i / N); if (y) this.curtain(pave, at.map(a => P(R, a, KERB)), KERB, STONE); this.curtain(pave, at.map(a => P(R + o, a, y)).reverse(), 1, '#8d8a83');
    if (n.key[0] !== 'u') return; const r = 2.7, all = Array.from({ length: 25 }, (_, i) => -i / 24 * 6.2832); this.curtain(pave, all.map(a => P(r, a, .22)), .25, STONE); this.sheet(pave, all.slice(1).map(a => P(r, a, .22)), STONE); this.sheet(roof, all.slice(1).map(a => P(r - .3, a, .25)), '#5f8a3c'); this.trees.push({ x: n.x, z: n.z, y: n.h + .2, s: 1.15, street: true }); this.col.round(n.x, n.z, r, n.h + .6);
  },
  // Street names at one corner, and a sign at every way in: nobody has right of way out here
  crossing(n) {
    const c = n.corners.find(c => c.C); if (!c) return; const post = (x, z, h, c = '#3b3f43') => { this.B.roof.box(x, n.h, z, .12, h, .12, c); this.col.round(x, z, .12, n.h + h); }, [x, z] = [c.C[0] + (c.I[0] - c.C[0]) * .62, c.C[1] + (c.I[1] - c.C[1]) * .62]; post(x, z, 3.5);
    [c.p, c.q].forEach((a, k) => { const i = this.nameRow(a.e.name), v0 = 1 - (i + 1) / this.names.length, v1 = 1 - i / this.names.length, y = n.h + 2.75 + k * .4, dx = a.dx, dz = a.dz; for (const f of [1, -1]) this.B.names.quad([x - dx * f * .95 - dz * f * .07, y, z - dz * f * .95 + dx * f * .07], [x + dx * f * .95 - dz * f * .07, y, z + dz * f * .95 + dx * f * .07], [x + dx * f * .95 - dz * f * .07, y + .36, z + dz * f * .95 + dx * f * .07], [x - dx * f * .95 - dz * f * .07, y + .36, z - dz * f * .95 + dx * f * .07], [-dz * f, 0, dx * f], [0, v0, 1, v1], col('#ffffff')); });
    if (n.key[0] > 'e' && n.key[0] !== 'n') return; for (const a of n.arms) { const s = Math.max(...a.cut) + 4.4, l = -a.e.w - .5; on(a.e, a.way > 0 ? s : a.e.L - s, q); const tx = q[3] * a.way, tz = q[4] * a.way, X = q[0] - tz * l, Z = q[1] + tx * l, y = q[2] + KERB; if (!a.e.walk) continue; this.B.roof.box(X, y, Z, .07, 2.3, .07, '#8d959c'); this.col.round(X, Z, .08, y + 2.3); this.halts.push({ x: X, y: y + 2.35, z: Z, a: Math.atan2(tx, tz) }); }
  },

  // Signs with words on them. Each: where, which way it faces (a), how big, its lines and its colours; legs: posts at these places along it
  putBoards() {
    this.faces = []; // hidden when too far off to read
    for (const b of this.boards) {
      const c = document.createElement('canvas'), W = c.width = 1024, H = c.height = Math.round(1024 * b.h / b.w), g = c.getContext('2d'), [bg, fg] = b.colors || ['#0b6b45', '#ffffff']; g.fillStyle = fg; g.fillRect(0, 0, W, H); g.fillStyle = bg; g.beginPath(); g.roundRect(10, 10, W - 20, H - 20, 26); g.fill(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      const n = b.lines.length; b.lines.forEach((t, i) => { let s = H * (n === 1 ? .56 : i ? .23 : .42); do { g.font = `${i ? 700 : 900} ${s}px Overpass, sans-serif`; s *= .96; } while (g.measureText(t).width > W * .9); g.fillText(t, W / 2, H * (n === 1 ? .54 : i ? .77 : .38)); }); const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8;
      const mat = new THREE.MeshStandardMaterial({ map: m, roughness: .6, emissive: '#ffffff', emissiveMap: m, emissiveIntensity: 0 }); this.dusk.push(mat); const p = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), mat), s = Math.sin(b.a), k = Math.cos(b.a); p.position.set(b.x + s * .13, b.y + b.h / 2, b.z + k * .13); p.rotation.y = b.a; this.scene.add(p); this.faces.push(p); const add = (l, y, w, h, d, col) => { const o = new THREE.BoxGeometry(w, h, d).rotateY(b.a); o.translate(b.x + k * l, y + h / 2, b.z - s * l); this.B.roof.geo(o, col); };
      add(0, b.y - .05, b.w + .1, b.h + .1, .12, '#5d6368'); const y0 = b.base ?? groundHeight(b.x, b.z); if (b.span) add(0, b.y + b.h * .4, b.span, .22, .2, '#3b3f43'); for (const l of b.legs || []) { const o = b.span ? l * b.span / 2 : l; add(o, y0, .18, b.y + b.h * .55 - y0, .18, '#3b3f43'); this.col.round(b.x + k * o, b.z - s * o, .16, b.y + b.h); }
    }
    if (this.halts.length) { // a stop sign, in our own words
      const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), oct = (r, f) => { g.fillStyle = f; g.beginPath(); for (let i = 0; i < 8; i++) g.lineTo(128 + Math.cos((i + .5) * Math.PI / 4) * r, 128 + Math.sin((i + .5) * Math.PI / 4) * r); g.fill(); }; oct(126, '#f7f5ef'); oct(116, '#c0281f'); g.fillStyle = '#fff'; g.font = '900 74px Overpass, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('await', 128, 134);
      const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8; const G = new THREE.CircleGeometry(.42, 8, Math.PI / 8); const f = this.instanced(G, new THREE.MeshStandardMaterial({ map: m, roughness: .5 }), this.halts, (o, e) => { o.position.x -= Math.sin(e.a) * .05; o.position.z -= Math.cos(e.a) * .05; o.rotation.y = e.a + Math.PI; }, { cast: false }), k = this.instanced(G.clone(), new THREE.MeshStandardMaterial({ color: '#8d959c' }), this.halts, (o, e) => { o.position.x -= Math.sin(e.a) * .04; o.position.z -= Math.cos(e.a) * .04; o.rotation.y = e.a; });
    }
  },

  /* ---------- ground ---------- */
  ground2() {
    const make = (F, keep) => {
      const { nx, nz, x0, z0, h } = F, id = new Int32Array(nx * nz).fill(-1), pos = [], nor = [], idx = [], v = k => { if (id[k] < 0) { id[k] = pos.length / 3; const i = k % nx, j = k / nx | 0, l = h[k - (i > 0)], r = h[k + (i < nx - 1)], u = h[j ? k - nx : k], d = h[j < nz - 1 ? k + nx : k], a = l - r, b = u - d, m = Math.hypot(a, 4, b); pos.push(x0 + i * 2, h[k], z0 + j * 2); nor.push(a / m, 4 / m, b / m); } return id[k]; };
      for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i, a = h[k], b = h[k + 1], c = h[k + nx], d = h[k + nx + 1]; if (Math.max(a, b, c, d) < -3 || !keep(x0 + i * 2 + 1, z0 + j * 2 + 1)) continue; if (Math.min(a, b, c, d) < -6 && Math.max(a, b, c, d) > -1) continue; /* a quay wall stands here */ const A = v(k), B = v(k + 1), Q = v(k + nx), D = v(k + nx + 1); idx.push(A, Q, B, B, Q, D); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, this.meadowMat); m.receiveShadow = m.castShadow = true; this.scene.add(...split(m, 260));
    };
    make(FIELDS.harbor, () => true); make(FIELDS.estates, (x, z) => z < -274 || x > 344);
    // Quay walls: stone down into the water, with an edge you can see
    for (const k in COASTS) { const P = COASTS[k], n = P.length; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; if (a[2] > 1 || b[2] > 1) continue; const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l, y = x => (landHeight(x[0] + nx * 4, x[1] + nz * 4) ?? 0), ya = y(a), yb = y(b); this.quay(a, b, ya, yb, nx, nz); } }
  },
  quay(a, b, ya, yb, nx, nz) {
    const p = this.B.pave, o = 1.1, up = .32; this.curtain(p, [[b[0], yb + up, b[1]], [a[0], ya + up, a[1]]], 9, '#8f887c'); this.curtain(p, [[a[0] + nx * o, ya + up, a[1] + nz * o], [b[0] + nx * o, yb + up, b[1] + nz * o]], up + .4, '#a9a297');
    this.sheet(p, [[a[0], ya + up, a[1]], [b[0], yb + up, b[1]], [b[0] + nx * o, yb + up, b[1] + nz * o], [a[0] + nx * o, ya + up, a[1] + nz * o]], '#b7b0a3');
    this.sheet(p, [[a[0] + nx * o, ya + .05, a[1] + nz * o], [b[0] + nx * o, yb + .05, b[1] + nz * o], [b[0] + nx * 8, yb + .05, b[1] + nz * 8], [a[0] + nx * 8, ya + .05, a[1] + nz * 8]], '#c4bba8');
  },
};
