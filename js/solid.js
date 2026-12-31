// What is solid high up. On the ground the walls in world.col are enough, but a plane or somebody under a parachute also meets roofs, domes and cranes.
// Everything in world.col counts here too, with its real top. This adds the shapes a box cannot describe, and roofs you can stand on.
import { groundHeight } from './world.js';

const CELL = 24, key = (a, b) => a * 4096 + b, THIN = .26;
export class Solids {
  constructor(col) { this.col = col; this.map = new Map(); }
  // A shape over a turned rectangle. top and low give its height at a spot, in its own directions. soft: you slide off instead of standing on it
  add({ x, z, w, d, a = 0, top, low = () => -99, soft = false }) {
    const s = Math.sin(a), c = Math.cos(a), X = (Math.abs(w * c) + Math.abs(d * s)) / 2, Z = (Math.abs(w * s) + Math.abs(d * c)) / 2, o = { x, z, s, c, w: w / 2, d: d / 2, top, low, soft };
    for (let i = Math.floor((x - X) / CELL); i <= Math.floor((x + X) / CELL); i++) for (let j = Math.floor((z - Z) / CELL); j <= Math.floor((z + Z) / CELL); j++) { const k = key(i, j); (this.map.get(k) || this.map.set(k, []).get(k)).push(o); } return o;
  }
  // Two slopes with the ridge along x, or a roof that slopes on all four sides
  pitched(x, z, w, d, y, h, a = 0, hip = false) { const m = Math.min(w, d) / 2, over = w < d; return this.add({ x, z, w, d, a, low: () => y - 1, top: (l, f) => { const e = over ? w / 2 - Math.abs(l) : d / 2 - Math.abs(f), g = hip ? Math.min(w / 2 - Math.abs(l), d / 2 - Math.abs(f)) : e; return y + h * Math.min(1, Math.max(0, g / m)); } }); }
  // Everything over or under this spot, r wider than it is: tell(low, top, what)
  each(x, z, r, tell) {
    const A = Math.floor((x - r) / CELL), B = Math.floor((x + r) / CELL), C = Math.floor((z - r) / CELL), D = Math.floor((z + r) / CELL);
    for (let i = A; i <= B; i++) for (let j = C; j <= D; j++) {
      for (const o of this.col.map.get(key(i, j)) || []) {
        if (o.air) continue; if (o.r) { if (o.r > THIN && Math.hypot(x - o.x, z - o.z) < o.r + r) tell(o.y, o.h, o); continue; }
        const t = o.c !== undefined, u = x - o.x, v = z - o.z, X = t ? u * o.c - v * o.s : x, Z = t ? u * o.s + v * o.c : z; if (X > o.x0 - r && X < o.x1 + r && Z > o.z0 - r && Z < o.z1 + r && (!o.k || Math.hypot(X - Math.max(o.x0 + o.k, Math.min(o.x1 - o.k, X)), Z - Math.max(o.z0 + o.k, Math.min(o.z1 - o.k, Z))) < o.k + r)) tell(o.y, o.h, o); /* k: rounded corners */
      }
      for (const o of this.map.get(key(i, j)) || []) { const u = x - o.x, v = z - o.z, l = u * o.c - v * o.s, f = u * o.s + v * o.c; if (Math.abs(l) > o.w + r || Math.abs(f) > o.d + r) continue; const L = Math.max(-o.w, Math.min(o.w, l)), F = Math.max(-o.d, Math.min(o.d, f)), t = o.top(L, F); if (t !== null) tell(o.low(L, F), t, o); }
    }
  }
  // What a ball at this spot is inside of, or null. skip: things that do not count
  inside(x, y, z, r = 0, skip) { let hit = null; this.each(x, z, r, (lo, hi, o) => { if (!hit && y > lo - r && y < hi + r && !skip?.has(o)) hit = o; }); return hit; }
  // The highest thing below you that you can stand on. from: how far above your feet it may be
  stand(x, y, z, from = .6) { let g = groundHeight(x, z); this.on = null; this.each(x, z, 0, (lo, hi, o) => { if (hi > g && hi <= y + from && !o.soft) { g = hi; this.on = o; } }); return g; }
  // A low wall runs round the edge of flat roofs. You stay behind it unless you jump over
  fence(w) {
    const o = this.on; if (!o?.rim || w.y > o.h + o.rim - .3) return; const t = o.c !== undefined, u = w.x - o.x, v = w.z - o.z, X = t ? u * o.c - v * o.s : w.x, Z = t ? u * o.s + v * o.c : w.z, e = .62, a = Math.max(o.x0 + e, Math.min(o.x1 - e, X)), b = Math.max(o.z0 + e, Math.min(o.z1 - e, Z));
    if (a === X && b === Z) return; if (t) { w.x = o.x + a * o.c + b * o.s; w.z = o.z - a * o.s + b * o.c; } else { w.x = a; w.z = b; }
  }
}
