// People who hang about instead of walking on: friends talking outside the hotels, visitors photographing Runtime Square, the queue at the theatre.
// More of them come out in the evening than at noon, and hardly any in the rain.
import { nodeX, nodeZ, groundHeight } from './world.js';
import { someone } from './figure.js';
import { walk, pace } from './gait.js';
import { CRAB } from './plaza.js';

const R = Math.random, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), S = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Which pavements: block column, block row, side, and the share of people who are there at noon
const PLACES = [...[[4, 2], [4, 3]].map(b => [...b, 1, 0, .55]), [5, 3, -1, 0, .55], [4, 2, 0, 1, .5], [5, 3, 0, -1, .5], [4, 3, 0, -1, .5], ...[0, 2, 3, 4].map(i => [i, 6, 0, 1, .4]), [3, 6, 1, 0, .3], [4, 5, -1, 0, .3], [2, 2, 1, 0, .4], [1, 4, 0, 1, .3]];
const SLOTS = [-19.8, -14.9, -11, -6.1, 6.1, 11, 14.9, 19.8]; // clear of trees, lamps, tables and bins
export class Corner {
  constructor(game, lite) {
    this.g = game; this.p = []; this.time = 0; const add = o => { const q = { ...someone(), y: 0, ph: R() * 6, hop: 0, v: 0, on: false, beach: true, order: R(), ...o }; q.home = [q.x, q.z, q.h]; q.y = groundHeight(q.x, q.z); this.p.push(q); };
    const spot = (P, k, o) => { const [i, j, dx, dz] = P, cx = nodeX(i) + 36, cz = nodeZ(j) + 36; return [cx + dx * o + dz * k, cz + dz * o + dx * k]; };
    PLACES.forEach((P, n) => { const some = [...SLOTS].sort(() => R() - .5).slice(0, lite ? 1 : n < 6 ? 5 : 3); for (const k of some) { const [x, z] = spot(P, k, 26.1), m = 1 + (R() * 3 | 0), a0 = R() * 6, order = R(); if (m === 1) { add({ x, z, h: Math.atan2(P[2], P[3]) + (R() - .5) * 1.4, act: n < 6 ? 'photo' : 'wait', noon: P[4], order }); continue; } for (let q = 0; q < m; q++) { const a = a0 + q / m * 6.283, r = m === 2 ? .48 : .62; add({ x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, h: a + Math.PI, act: n > 5 && R() < .3 ? 'dance' : 'talk', turn: q, of: m, noon: P[4], order }); } } });
    for (let n = lite ? 5 : 14, k = 0; k < n; k++) { const a = k / n * 6.283 + R() * .3, r = 7.6 + R() * 4.2, x = CRAB.x + Math.sin(a) * r, z = CRAB.z + Math.cos(a) * r, order = R(); /* visitors to the crab, most of them with a camera */ if (k % 3) add({ x, z, h: a + Math.PI, act: 'photo', noon: .8, order }); else for (const q of [0, 1]) add({ x: x + (q ? .45 : -.45) * Math.cos(a), z: z - (q ? .45 : -.45) * Math.sin(a), h: a + Math.PI / 2 * (q ? -1 : 1), act: 'talk', turn: q, of: 2, noon: .7, order }); }
    for (const t of game.world.theatres) for (let q = 0; q < (lite ? 3 : 7); q++) add({ x: t.x + t.dx * .75 + t.dz * (1.4 + q * .85), z: t.z + t.dz * .75 - t.dx * (1.4 + q * .85), h: Math.atan2(-t.dz, t.dx), act: 'wait', noon: .1, order: q / 9 });
    const E = this.evening(); for (const q of this.p) q.on = q.order < this.want(q, E);
  }
  evening() { const s = this.g.sky, h = s.hours; return { e: Math.max(S(17, 20, h), 1 - S(.5, 3, h)), day: S(8, 11, h), dry: { clear: 1, cloudy: 1, fog: .7, snow: .4, rain: .2, storm: 0 }[s.weather] ?? 1 }; }
  want(q, { e, day, dry }) { return Math.max(e, day * q.noon) * dry; }
  update(dt) {
    const g = this.g, p = g.p, c = p.car, E = this.evening(), L = p.look; this.time += dt;
    for (const q of this.p) {
      const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), on = q.order < this.want(q, E); if (on !== q.on && q.hold == null && (d > 130 || d > 16 && L && dx * L.x + dz * L.z < -d * .1)) { q.on = on; [q.x, q.z, q.h] = q.home; q.hop = 0; } if (!q.on || d > 230) continue; q.ph += dt; q.pv = (q.pv || 0) + (q.v - (q.pv || 0)) * Math.min(1, dt * 7); q.st += pace(q.pv, dt, q.size, q.walk);
      if (c && c.speed > 3.5 && q.hop <= 0) { const s = -dx * Math.cos(c.h) + dz * Math.sin(c.h); if (dx * dx + dz * dz < 30 + c.speed * 1.4 && dx * c.vx + dz * c.vz > 0 && Math.abs(s) < 2.4) { q.hop = 1; const e = s > 0 ? 1 : -1; q.jx = -Math.cos(c.h) * e * 2.4; q.jz = Math.sin(c.h) * e * 2.4; g.police.minor(); } }
      if (q.hop > 0) { q.hop -= dt * 1.15; const x = q.x + q.jx * dt, z = q.z + q.jz * dt; if (!g.world.col.blocked(x, q.y + .5, z, .3)) { q.x = x; q.z = z; } q.y = groundHeight(q.x, q.z) + Math.sin(Math.max(0, q.hop) * Math.PI) * 2.6; q.away = 5; continue; } q.y = groundHeight(q.x, q.z); q.v = 0;
      if (q.hold != null) { q.h += wrap(q.hold - q.h) * Math.min(1, dt * 5.5); continue; }
      if (q.away > 0) { q.away -= dt; continue; } const [hx, hz, hh] = q.home, ax = hx - q.x, az = hz - q.z, l = Math.hypot(ax, az); if (l > .08) { q.v = Math.min(1.3, l / dt); q.x += ax / l * q.v * dt; q.z += az / l * q.v * dt; q.h += wrap(Math.atan2(ax, az) - q.h) * Math.min(1, dt * 7); } else q.h += wrap(hh + (q.act === 'photo' ? Math.sin(q.ph * .25 + q.order * 9) * .8 : 0) - q.h) * Math.min(1, dt * 4);
    }
  }
  put(o, near, far, eye, sight) {
    for (const q of this.p) {
      if (!q.on) continue; const dx = q.x - eye.x, dz = q.z - eye.z, d = Math.hypot(dx, dz); if (d > 210 || !sight.sees(q.x, q.y + 1, q.z, 2 + d * .12)) continue; const P = (d < 26 && near[q.kind].n < (this.g.crowd.close ?? 24) ? near : far)[q.kind], breathe = Math.sin(q.ph * 1.3) * .02, mine = q.act === 'talk' && Math.floor(this.time / 3 + q.order * 7) % q.of === q.turn;
      const a0 = walk(q.st, (q.pv || 0) / q.size, q.walk, this.time); let y = q.y + (q.hop > 0 ? 0 : a0.drop * q.size), a = a0; if (q.hop > 0) a = [-.7, .4, -2.3, -2.3, 1, .6]; else if (q.v > .1); else if (q.says > 0 || mine) { a[3] = -.35 + Math.sin(q.ph * 5) * .13; a[9] = -1.15 + Math.sin(q.ph * 5 + .7) * .3; a[2] -= .04; } else if (q.act === 'photo') { a[2] = a[3] = -1 + breathe; a[8] = a[9] = -1.4; a[12] = .13; } else if (q.act === 'dance' && q.hold == null) { const b = Math.sin(q.ph * 7.5); y = q.y - .012 + Math.abs(b) * .05; a = [.14 * b, -.14 * b, -.6 - .35 * b, -.6 + .35 * b, .16 + .14 * b, .16 - .14 * b, -.16, -.16, -1.3 + .3 * b, -1.3 - .3 * b, .22 * b, .03 * b, .03]; } else if (q.order > .5) { a[3] = -.38; a[9] = -1.5; a[13] += .05; } // looking at a phone
      o.position.set(q.x, y, q.z); o.rotation.set(0, q.h, 0); o.scale.setScalar(q.size); o.updateMatrix(); P.put(o.matrix, q.who, ...a);
    }
  }
}
