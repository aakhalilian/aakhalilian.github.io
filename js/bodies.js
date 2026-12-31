// Everybody has a body, wherever they are: on the street, at a corner, on the beach, on the docks or at the airport.
// One set of rules for all of them. They get out of the way of whatever drives at them (the moves are in dodge.js), they walk round each other instead of
// through each other, and you cannot walk through them either: bump into somebody and they feel it, and so do you.
import { groundHeight } from './world.js';
import { threat, start, shove, dodging, inside } from './dodge.js';
import { walk, pace } from './gait.js';
import { BODY } from './tuning.js';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- something drives at them ---------- */
// For everyone who has no special way of doing it. True as long as they are busy with it
export function flee(q, dt, g, time) {
  if (!q.sits && (!q.dodge || q.dodge.prone)) for (const c of g.bodies.movers) {
    const t = threat(q, c); if (!t) continue; if (q.group) q.from ||= [q.x, q.z, q.h];
    start(q, t, g.world.col, q.dodge ? q.dodge.N : walk(q.st, (q.v || 0) / q.size, q.walk, time), q.dodge ? 'prone' : false, g.vehicles); if (c === g.p.car && t.sp > 3.5) g.police.minor(); break;
  }
  return dodging(q, dt, g.vehicles, g.world.col, g.crowd.fx, time);
}
// Afterwards they walk back to where they stood (and to the suitcase they left there). True while they are on their way
export function back(q, dt, g) {
  const F = q.from; if (!F) return false; const dx = F[0] - q.x, dz = F[1] - q.z, l = Math.hypot(dx, dz); q.v = 0;
  if (l > .06) { const v = Math.min(1.25, l * 4 + .1), m = Math.min(l, v * dt), x = q.x + dx / l * m, z = q.z + dz / l * m; q.h += wrap(Math.atan2(dx, dz) - q.h) * Math.min(1, dt * 7); if (inside(x, z, g.vehicles, .35, null, q.y)) return true; q.x = x; q.z = z; q.v = v; q.st += pace(v, dt, q.size, q.walk); return true; }
  const a = wrap(F[2] - q.h); if (!q.go && Math.abs(a) > .06) { q.h += a * Math.min(1, dt * 5); return true; } q.from = null; return false;
}

/* ---------- not through each other ---------- */
// Where a body lies or sits it is longer than it is wide: from lo to hi along the way it faces
const span = q => { const d = q.dodge; if (d) return d.low || d.t > .4 && d.t < d.end - .6 && (d.M?.up || d.kind === 'back') ? [-.65, .65] : FEET; if (q.sits) return [0, .45]; if (q.down > .3) return q.pose === 'back' ? [-.8, .75] : [0, .85]; return q.act === 'fire' ? [0, .4] : FEET; }, FEET = [0, 0];
const speed = q => (q.dodge ? 0 : q.cx !== undefined ? (q.astray ? q.back : q.go) || 0 : q.v || 0), facing = q => q.yaw ?? q.h ?? 0;

export class Bodies {
  constructor(g) { this.g = g; this.movers = []; this.list = []; this.was = [0, 0]; }
  // Whatever moves by itself and might reach somebody. The cars that keep to their lane stop for people
  look() {
    const g = this.g, p = g.p, M = this.movers; M.length = 0; for (const c of g.vehicles) if (c.mode !== 'lane' && c.mode !== 'off' && c.speed > 1.2) M.push(c); if (p.boat) M.push(p.boat); if (p.plane && !p.plane.fly) M.push(p.plane);
  }
  // One small step to the side, if there is room for it
  shift(q, dx, dz) {
    const w = this.g.world.col, x = q.x + dx, z = q.z + dz, y = q.y + .5; if (w.blocked(x, y, z, .24) && !w.blocked(q.x, y, q.z, .24) || Math.abs(groundHeight(x, z) - groundHeight(q.x, q.z)) > .3 || inside(x, z, this.g.vehicles, .2, null, q.y) && !inside(q.x, q.z, this.g.vehicles, .2, null, q.y)) return false;
    if (q.cx !== undefined && !q.astray) { const a = (q.ox || 0) + dx, b = (q.oz || 0) + dz; if (Math.hypot(a, b) > BODY.aside) return false; q.ox = a; q.oz = b; } q.x = x; q.z = z; return true; // people on their round step aside and drift back to their line, see people.js
  }
  // a walks towards somebody at (x, z), who moves with (vx, vz): pass on the side where there is more room, on the right if it is all the same
  avoid(a, x, z, vx, vz, dt) {
    const v = speed(a); if (v < .25 || a.sits) return; const h = facing(a), s = Math.sin(h), k = Math.cos(h), dx = x - a.x, dz = z - a.z, f = dx * s + dz * k, l = dx * k - dz * s; if (f < 0 || f > BODY.see || Math.abs(l) > .64 || v - (vx * s + vz * k) < .05) return;
    const e = (l > .05 ? -1 : l < -.05 ? 1 : -1) * BODY.quick * Math.min(1, (BODY.see - f) / 1.2) * dt; if (!this.shift(a, k * e, -s * e)) this.shift(a, -k * e, s * e);
  }
  update(dt) {
    const g = this.g, p = g.p, L = this.list, far = BODY.far; L.length = 0;
    if (!g.away || p.plane) for (const l of [g.crowd.p, g.beach.p, g.corner.p, g.airfield.p, g.afloat.p]) for (const q of l) if (q.on !== false && Math.abs(q.x - p.x) < far && Math.abs(q.z - p.z) < far && (q.placed || q.cx === undefined) && !q.post?.y) L.push(q);
    L.sort((a, b) => a.x - b.x);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length && L[j].x - L[i].x < BODY.see; j++) {
      const a = L[i], b = L[j]; if (Math.abs(b.z - a.z) > BODY.see || Math.abs(b.y - a.y) > 1 || a.mate === b || b.mate === a) continue; const A = span(a), B = span(b), la = A !== FEET, lb = B !== FEET; if (la && lb) continue;
      let ax = a.x, az = a.z, bx = b.x, bz = b.z; if (la) [ax, az] = this.nearest(a, A, bx, bz); if (lb) [bx, bz] = this.nearest(b, B, ax, az); const va = speed(a), vb = speed(b), ha = facing(a), hb = facing(b);
      if (!la) this.avoid(a, bx, bz, Math.sin(hb) * vb, Math.cos(hb) * vb, dt); if (!lb) this.avoid(b, ax, az, Math.sin(ha) * va, Math.cos(ha) * va, dt);
      const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz) || .01, r = BODY.r * (a.size + b.size); if (d >= r) continue; const ka = la || a.sits || a.dodge ? 0 : va > .2 ? 1 : .3, kb = lb || b.sits || b.dodge ? 0 : vb > .2 ? 1 : .3, sum = ka + kb; if (!sum) continue; const e = Math.min(r - d, 1.6 * dt) / sum / d;
      if (ka) this.shift(a, -dx * e * ka, -dz * e * ka); if (kb) this.shift(b, dx * e * kb, dz * e * kb);
    }
    this.you(dt);
  }
  nearest(q, [lo, hi], x, z) { const h = facing(q), s = Math.sin(h), k = Math.cos(h), t = clamp((x - q.x) * s + (z - q.z) * k, lo, hi); return [q.x + s * t, q.z + k * t]; }
  // You, on foot
  you(dt) {
    const g = this.g, p = g.p, w = g.walker, on = g.started && !p.car && !p.boat && !p.plane && !g.fall.on && !g.scope && !g.locked && !w.seat && !w.exit && !g.door.on && w.root.visible, [ox, oz] = this.was; if (!on) { this.was = [w.x, w.z]; return; }
    const S = Math.sin(w.h), C = Math.cos(w.h), stepped = Math.hypot(w.x - ox, w.z - oz) < 1.5; let moved = false;
    for (const q of this.list) {
      if (Math.abs(q.x - w.x) > BODY.see || Math.abs(q.z - w.z) > BODY.see || Math.abs(q.y - w.y) > 1.2) continue; const A = span(q), low = A !== FEET; if (!low) this.avoid(q, w.x, w.z, S * w.v, C * w.v, dt);
      const [cx, cz] = low ? this.nearest(q, A, w.x, w.z) : [q.x, q.z], r = BODY.r * (q.size + 1); let nx = w.x - cx, nz = w.z - cz, d = Math.hypot(nx, nz); const bx = ox - cx, bz = oz - cz, b = Math.hypot(bx, bz), through = stepped && b > .1 && nx * bx + nz * bz < 0 && Math.abs(bx * (w.z - oz) - bz * (w.x - ox)) / (Math.hypot(w.x - ox, w.z - oz) || 1) < r; if (d >= r && !through) continue;
      if (through || d < .05) { const o = b || 1; nx = bx / o; nz = bz / o; if (!b) { nx = -S; nz = -C; } d = through ? -d : d; } else { nx /= d; nz /= d; } const v = -(S * nx + C * nz) * w.v, e = r - d;
      if (v < BODY.feel && !low && q.hold == null && this.shift(q, -nx * Math.min(e, 2 * dt), -nz * Math.min(e, 2 * dt)) && e < .12) continue; // they walked into you: they give way
      w.x += nx * e; w.z += nz * e; moved = true; if (v <= 0) continue; const force = v, k = clamp(v / (w.v || 1), 0, 1); w.v *= 1 - k * .5; if (low || force < BODY.feel || q.sits || q.hold != null || q.dodge && !(q.dodge.soft && q.dodge.t > .5)) continue;
      // Shoved the way you were going, and a little aside so that you can get past
      const l = -(q.x - w.x) * C + (q.z - w.z) * S, a = l > .03 || Math.abs(l) <= .03 && Math.random() < .5 ? -1 : 1; let px = -nx + C * a * .7, pz = -nz - S * a * .7; const m = Math.hypot(px, pz) || 1; if (q.group) q.from ||= [q.x, q.z, q.h]; q.h = facing(q); if (q.cx !== undefined) { q.astray = true; q.yaw = null; q.ox = q.oz = 0; }
      shove(q, px / m, pz / m, force, w, g.world.col, walk(q.st, speed(q) / q.size, q.walk, g.crowd.time), g.vehicles); w.jolt(a, force); g.sound.burst(.05 + force * .012, 260, .09); g.sound.burst(.02 + force * .004, 1500, .1);
    }
    if (moved) { w.root.position.x = w.x; w.root.position.z = w.z; g.sync(); } this.was = [w.x, w.z];
  }
}
