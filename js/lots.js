// What the new districts share: finding room for buildings along bending streets, drawing them at any angle, and furniture for the pavements.
// Everything you can touch is planned while the page loads. The buildings are drawn afterwards, a little each frame, whatever is closest first. These are extra methods for World.
import * as THREE from '../lib/three.js';
import * as T from './textures.js';
import { EDGES, KERB, on, street, hit, landHeight } from './land.js';

const q = [0, 0, 0, 0, 0], SECTOR = 300, CELL = 40, sink = { push() {} }, still = { box: () => ({}), round: () => ({}), obox: () => ({}) };
export const facing = (x, z) => Math.atan2(x, z);
export const Lots = {
  // Draw something as if it stood at the origin and looked towards +z. It ends up at (x, y, z), turned by a
  turned(x, y, z, a, draw) {
    const s = Math.sin(a), c = Math.cos(a), all = [this.B, this.D], from = all.map(o => Object.fromEntries(Object.keys(o).map(k => [k, o[k].p.length]))); draw();
    all.forEach((o, i) => { for (const k in o) { const { p, n } = o[k]; for (let j = from[i][k] || 0; j < p.length; j += 3) { const X = p[j], Z = p[j + 2], N = n[j], M = n[j + 2]; p[j] = x + X * c + Z * s; p[j + 1] += y; p[j + 2] = z - X * s + Z * c; n[j] = N * c + M * s; n[j + 2] = -N * s + M * c; } } });
  },
  // Put off drawing something until the game runs. seed keeps it the same on every visit
  later(x, y, z, a, draw) { const k = `${Math.floor(x / SECTOR)},${Math.floor(z / SECTOR)}`, S = this.sectors ||= new Map(); let s = S.get(k); if (!s) S.set(k, s = { x: (Math.floor(x / SECTOR) + .5) * SECTOR, z: (Math.floor(z / SECTOR) + .5) * SECTOR, jobs: [], all: [], near: null, sets: null, d: 0 }); s.jobs.push({ x, y, z, a, draw, seed: (Math.abs(x * 73 + z * 179) | 0) + 1 }); },
  // Called every frame with a few milliseconds to spend. Returns false when there is nothing left to draw
  grow(px, pz, ms = 3) {
    if (!this.sectors) return false; let s = this.growing; if (!s) { let bd = 1e9; for (const o of this.sectors.values()) if (o.jobs.length) { const d = Math.hypot(o.x - px, o.z - pz); if (d < bd) { bd = d; s = o; } } if (!s) return false; this.growing = s; }
    const t = performance.now(), set = () => new Proxy({}, { get: (o, k) => o[k] ||= new this.Builder() }); if (!s.sets) { s.sets = [set(), set()]; s.queue = null; } 
    const keep = [this.B, this.D, this.r, this.col, this.boxes, this.footprints, this.trees, this.beacons, this.spills, this.props, this.theatres]; [this.B, this.D] = s.sets; this.col = still; this.boxes = this.footprints = this.trees = this.beacons = this.spills = this.props = this.theatres = sink;
    while (s.jobs.length && performance.now() - t < ms) { const j = s.jobs.pop(); this.r = T.rng(j.seed); this.turned(j.x, j.y, j.z, j.a, j.draw); }
    [this.B, this.D, this.r, this.col, this.boxes, this.footprints, this.trees, this.beacons, this.spills, this.props, this.theatres] = keep; if (s.jobs.length) return true;
    s.queue ||= s.sets.flatMap((o, i) => Object.keys(o).filter(k => o[k].i.length).map(k => [o[k], k, i])); s.near ||= new THREE.Group(); if (!s.near.parent) this.scene.add(s.near);
    while (s.queue.length && performance.now() - t < ms) { const [b, k, i] = s.queue.pop(); if (k === 'roof') b.calmTops(); const m = b.mesh(this.mat[k], { cast: !['pave', 'mark', 'glazing', 'print', 'signs', 'ads', 'tube', 'tick', 'marq'].includes(k) }); m.matrixAutoUpdate = false; m.geometry.computeBoundingSphere(); this.pack(m.geometry, k === 'roof'); m.userData.casts = m.castShadow; s.all.push(m); (i ? s.near : this.scene).add(m); }
    if (!s.queue.length) { this.growing = s.sets = null; } return true;
  },
  // The same shape in half the memory: directions and colours do not need full numbers, and plain paint has no picture on it
  pack(g, plain) {
    const { normal, color } = g.attributes, n = normal.count, N = new Int8Array(n * 4), K = new Uint16Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { N[i * 4 + k] = Math.round(normal.array[i * 3 + k] * 127); K[i * 3 + k] = Math.round(Math.min(1, color.array[i * 3 + k]) * 65535); }
    g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(K, 3, true)); if (plain) g.deleteAttribute('uv');
  },
  growAll() { while (this.grow(0, 0, 50)); },
  // Trim, railings and steps are only drawn when you are close enough to see them
  // and buildings so far off that their shadows are lost in the haze stop casting them
  trim(eye, far = 250, shade = 330) {
    for (const p of this.faces) p.visible = Math.abs(eye.x - p.position.x) + Math.abs(eye.z - p.position.z) < 420;
    if (this.sectors) for (const s of this.sectors.values()) if (s.near) { s.near.visible = (s.d = Math.hypot(Math.max(0, Math.abs(eye.x - s.x) - SECTOR / 2), Math.max(0, Math.abs(eye.z - s.z) - SECTOR / 2))) < far; const on = s.d < shade; if (s.on !== on || s.n !== s.all.length) { s.on = on; s.n = s.all.length; for (const m of s.all) m.castShadow = on && m.userData.casts; } }
  },
  /* ---------- finding room ---------- */
  // Is there room for a building here? Not on a street, not on another one
  room(x, z, w, d, a, pad = .3) {
    const s = Math.sin(a), c = Math.cos(a), nx = Math.ceil(w / 4), nz = Math.ceil(d / 4); for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const l = (i / nx - .5) * (w - .7), f = (j / nz - .5) * (d - .7); if (street(x + l * c + f * s, z - l * s + f * c, .1) && hit.d < hit.e.walk) return false; }
    const C = this.claims ||= new Map(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of C.get(`${Math.floor(x / CELL) + i},${Math.floor(z / CELL) + j}`) || []) if (this.meets({ x, z, w: w + pad, d: d + pad, a }, o)) return false; return true;
  },
  // All four corners on land, with a little to spare at the back?
  dry(x, z, w, d, a) { const o = { x, z, a }; return [[-1, -1], [1, -1], [0, -1], [-1, 1], [1, 1]].every(([i, j]) => (landHeight(...this.spot(o, i * w / 2, j < 0 ? -d / 2 - 2.5 : d / 2)) ?? -9) > .9); },
  meets(A, B) { const dx = B.x - A.x, dz = B.z - A.z; for (const o of [A, B]) for (const t of [o.a, o.a + Math.PI / 2]) { const ux = Math.cos(t), uz = -Math.sin(t), R = p => Math.abs(Math.cos(p.a) * ux - Math.sin(p.a) * uz) * p.w / 2 + Math.abs(Math.sin(p.a) * ux + Math.cos(p.a) * uz) * p.d / 2; if (Math.abs(dx * ux + dz * uz) > R(A) + R(B) - .02) return false; } return true; },
  claim(o) { const k = `${Math.floor(o.x / CELL)},${Math.floor(o.z / CELL)}`, C = this.claims ||= new Map(); (C.get(k) || C.set(k, []).get(k)).push(o); return o; },
  // plan: leave out trees, only what is built counts
  inside(x, z, pad = 0, plan = false) { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of this.claims?.get(`${Math.floor(x / CELL) + i},${Math.floor(z / CELL) + j}`) || []) { if (plan && o.green) continue; const s = Math.sin(o.a), c = Math.cos(o.a), dx = x - o.x, dz = z - o.z; if (Math.abs(dx * c - dz * s) < o.w / 2 + pad && Math.abs(dx * s + dz * c) < o.d / 2 + pad) return true; } return false; },
  // A place beside a street: s metres along it, on side f (1 = right), with its middle o metres from the middle of the road. Gives [x, z, height of the road, the angle that looks at the street, slope]
  beside(e, s, f, o) { on(e, Math.min(e.L, s + 1), q); const h1 = q[2]; on(e, Math.max(0, s - 1), q); const g = (h1 - q[2]) / 2; on(e, s, q); const nx = -q[4] * f, nz = q[3] * f; return [q[0] + nx * o, q[1] + nz * o, q[2], facing(-nx, -nz), g]; },
  // Walk along one side of a street and fill it with buildings. next(x, z, first, last) says what comes next: { w, d, back, ... }, or a number to leave open; put gets each one that fits
  row(e, f, next, put) {
    const cut = f > 0 ? e.cut.right : e.cut.left, s0 = cut[0] + .5, s1 = e.L - cut[1] - .5, o = e.w + e.walk; let s = s0, n = 0; while (s < s1 - 6 && n++ < 80) {
      const [mx, mz] = this.beside(e, Math.min(s + 5, s1), f, o + 8), k = next(mx, mz, s === s0, s1 - s < 22); if (typeof k === 'number') { if (s + k < s1) this.pocket(e, f, s, k); s += k; continue; } if (s + k.w > s1 + .3) { if (k.w <= 7) break; k.w = Math.max(6.9, s1 - s); if (s + k.w > s1 + .3) break; }
      const back = (k.back || 0) + .12, [x, z, , a, g] = this.beside(e, s + k.w / 2, f, o + back + k.d / 2); if (!this.room(x, z, k.w, k.d, a) || !this.dry(x, z, k.w, k.d, a)) { s += 2; continue; }
      // The ground floor meets the pavement on its lower side
      on(e, s + k.w / 2, q); this.claim(Object.assign(k, { x, z, a, y: q[2] + KERB - Math.min(Math.abs(g) * k.w * .3, 1.2), g: g * f, e })); put(k); s += k.w + (k.gap || 0);
    }
  },
  solid(o, h, { col = '#cfc8ba', k = 0 } = {}) { const b = Math.max(5, o.deep || 0); /* on a hill the wall goes down to the lowest pavement */ this.col.obox(o.x, o.z, o.w, o.d, o.a, h - 5 + b, o.y - b, k); const s = Math.abs(Math.sin(o.a)), c = Math.abs(Math.cos(o.a)), t = Math.min(s, c) > .25 ? .82 : 1; this.boxes.push({ x: o.x, z: o.z, w: (o.w * c + o.d * s) * t, d: (o.w * s + o.d * c) * t, y0: o.y - b + 1, y1: o.y - 5 + h, col }); this.footprints.push([o.x, o.z, o.w, o.d, o.a]); },

  /* ---------- pavements ---------- */
  // Lamps, trees, parked cars and small things along one street
  furnish(e, { lamps = 32, trees = 15, park = .62, props = 1, sides = [1, -1], zone = 'legacy', tree = 'trees', skip = () => false } = {}) {
    const r = this.r, { mark, roof } = this.B, o = e.w; for (const f of sides) {
      const cut = f > 0 ? e.cut.right : e.cut.left, a = cut[0] + 6, b = e.L - cut[1] - 6; if (b - a < 8) continue; const at = (s, l) => { const p = this.beside(e, s, f, o + l); return skip(p[0], p[1]) ? null : p; };
      const n = Math.max(1, Math.round((b - a) / lamps)); for (let i = 0; i < n; i++) { const p = at(a + (b - a) * (i + (f > 0 ? .3 : .7)) / n, .6); if (p) this.lamps.push({ x: p[0], z: p[1], y: p[2] + KERB, a: p[3], zn: zone }); }
      if (trees) for (let s = a + 4 + r() * 4; s < b; s += trees + r() * 5) { const p = at(s, e.walk > 2 ? 1 : e.walk + 1.6); if (!p || r() < .14 || this.lamps.some(l => Math.abs(l.x - p[0]) < 3 && Math.abs(l.z - p[1]) < 3) || this.masts?.some(l => Math.abs(l.x - p[0]) < 2.6 && Math.abs(l.z - p[1]) < 2.6)) continue; const pit = e.walk > 2; if (pit) this.sheet(roof, [[-1.1, -.55], [1.1, -.55], [1.1, .55], [-1.1, .55]].map(([u, v]) => { const g = this.beside(e, s + u, f, o + 1 + v); return [g[0], g[2] + KERB + .025, g[1]]; }), '#54402f'); this[tree].push({ x: p[0], z: p[1], y: p[2] + (pit ? KERB : -.1), s: (pit ? .55 : .85) + r() * .3, street: true }); }
      if (park) for (let s = a + 5; s < b - 3; s += 6.2) { if (r() > park) continue; const p = at(s, 0); if (!p) continue; const nx = Math.sin(p[3]), nz = Math.cos(p[3]); on(e, s, q); this.spots.push({ x: p[0], z: p[1], dx: nx, dz: nz, h: Math.atan2(q[3] * f, q[4] * f), pitch: -Math.atan(p[4] * f), kerb: true, zone }); this.ribbon(mark, e, s - 3.15, s - 3.05, ...(f > 0 ? [e.w - 2.3, e.w - .1] : [.1 - e.w, 2.3 - e.w]), .02, .02, '#e4e4de'); }
      if (props) for (let s = a + r() * 9; s < b; s += 9 + r() * 14) { const p = at(s, .55); if (p && Math.abs(p[4]) < .2) this.props.push({ t: this.pick(['bin', 'hydrant', 'news', 'mail', 'bin', 'meter', 'meter', 'phone', 'bench']), x: p[0], z: p[1], a: p[3] + Math.PI }); }
    }
  },
  // Steps that follow the ground from one point to another, with a handrail on both sides. You can walk on them, and yes, drive down them
  steps(P, w, col = '#b9b0a0', rail = '#3b3f43') {
    const { roof } = this.B; for (let i = 1; i < P.length; i++) { const in0 = i > 1 ? 2 : 0, in1 = i < P.length - 1 ? 2 : 0; /* the rails leave the landings open */ const [x0, y0, z0] = P[i - 1], [x1, y1, z1] = P[i], L = Math.hypot(x1 - x0, z1 - z0), a = facing(x1 - x0, z1 - z0), n = Math.max(1, Math.round(Math.abs(y1 - y0) / .17)), flat = Math.abs(y1 - y0) < .1; this.later((x0 + x1) / 2, 0, (z0 + z1) / 2, a, () => {
      const R = this.B.roof, D = this.D.roof, m = flat ? 1 : n; for (let k = 0; k < m; k++) { const y = y0 + (y1 - y0) * (k + (y1 > y0 ? 1 : 0)) / m, z = -L / 2 + (k + .5) * L / m; R.box(0, y - 1.4, z, w, 1.4, L / m + .02, k % 2 ? col : '#c4bbab'); } for (const s of [-1, 1]) { const l = L - in0 - in1; if (l < 1) continue; const t0 = in0 / L, t1 = 1 - in1 / L, tm = (t0 + t1) / 2, dy = (y1 - y0) * (t1 - t0), Y = t => y0 + (y1 - y0) * t, g = new THREE.BoxGeometry(.06, .06, Math.hypot(l, dy)); g.rotateX(-Math.atan2(dy, l)); g.translate(s * (w / 2 - .12), Y(tm) + .95, (tm - .5) * L); D.geo(g, rail); const m = Math.max(1, Math.round(l / 2.4)); for (let k = 0; k <= m; k++) { const t = t0 + (t1 - t0) * k / m; D.box(s * (w / 2 - .12), Y(t), (t - .5) * L, .05, .95, .05, rail); } }
    }); }
  },
};
