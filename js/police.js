// Code Police. Patrol cars only act on what they really see, and never leave their cars.
//   calm -> pursuit (seen or searching) -> busted or calm again
import * as THREE from '../lib/three.js';
import { groundHeight, nodeX, nodeZ, COLS, ROWS, hilly } from './world.js';
import { Vehicle, outOfBounds } from './vehicles.js';
import { route, street, along, corner, inCity, NET, along2 } from './roads.js';
import { steer, pace } from './pilot.js';
import { glow } from './textures.js';
import { POLICE as P, DAMAGE } from './tuning.js';
import { inField } from './land.js';
import { emit } from './bus.js';

const clamp = THREE.MathUtils.clamp, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ROLE = ['ram', 'left', 'block', 'right'];

export class Police {
  constructor(game, lite) {
    this.g = game; this.state = 'calm'; this.level = 0; this.time = 0; this.log = []; this.say = []; this.sayIn = 0; this.crime = null; this.last = { x: 0, z: 0, vx: 0, vz: 0 }; this.unseen = 0; this.hold = 0; this.max = lite ? 3 : 5; this.scan = 0; this.arrests = 0; this.shoved = -9;
    const tex = glow([[0, 1], [.3, .5], [1, 0]]);
    this.units = Array.from({ length: this.max }, (_, i) => {
      const v = new Vehicle(game.scene, 'police', 0, 0, 0); v.unit = { i, role: ROLE[i % 4], back: 0, stuck: 0, rev: 0, plan: i * .06, path: null, gone: 0, tries: 0 }; v.armour = P.tough;
      v.bar = ['#ff2a20', '#2a6bff'].map((c, k) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.set(k ? -.32 : .32, v.t.roof + .2, -.25); s.scale.setScalar(2.2); v.body.add(s); return s; }); this.off(v); return v;
    });
  }
  get wanted() { return this.state === 'pursuit'; }
  off(v) { v.repair(); Object.assign(v, { mode: 'off', x: 9999, z: 9999, y: -60, vx: 0, vz: 0, yaw: 0, beamOn: false }); v.root.visible = false; }
  active() { let n = 0; for (const v of this.units) if (v.mode === 'chase' && v.state !== 'dead' && !v.unit.leaving) n++; return n; }
  // A patrol car that was on its way home turns round and joins in
  recall(v) { Object.assign(v.unit, { leaving: false, out: null, path: null, plan: 0, stuck: 0, rev: 0, tries: 0, gone: 0 }); }
  tell(...lines) { for (const [m, tone] of lines) this.say.push([m, tone]); }

  /* ---------- seeing ---------- */
  clear(ax, az, bx, bz, pad = 0) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 3), hill = hilly(ax, az) || hilly(bx, bz), y0 = hill && groundHeight(ax, az) + 1.6, y1 = hill && groundHeight(bx, bz) + 1.6; for (let i = 1; i < n; i++) { const k = i / n, x = ax + (bx - ax) * k, z = az + (bz - az) * k; if (hill) { const y = y0 + (y1 - y0) * k; if (groundHeight(x, z) > y || this.g.world.col.blocked(x, y, z, pad)) return false; continue; } /* you can hide behind a hill */ if (this.g.world.col.blocked(x, Math.max(0, groundHeight(x, z)) + 1.5, z, pad)) return false; } return true; }
  sees(v, x, z, chasing) {
    const dx = x - v.x, dz = z - v.z, d = Math.hypot(dx, dz); if (d > P.sight || v.state === 'dead') return false; if (d < P.hear) return true;
    return (chasing || Math.abs(wrap(Math.atan2(dx, dz) - v.h)) < P.view) && this.clear(v.x, v.z, x, z);
  }
  witness(x, z) { for (const v of this.g.traffic.cars) if (v.type === 'police' && v.mode === 'lane' && this.sees(v, x, z)) return v; for (const v of this.units) if (v.mode === 'chase' && this.sees(v, x, z, true)) return v; return null; }

  /* ---------- crimes ---------- */
  // Something happened here. If a patrol car sees it in the next few seconds, it is a crime.
  report(kind, secs = .6) { if (this.state === 'busted') return; const p = this.g.p; this.crime = { kind, x: p.x, z: p.z, left: secs, follow: kind === 'theft' }; }
  theft(v) { if (v.taken || v.spot?.own || v === this.g.home || this.g.parked.includes(v) || v.t.quiet) return; v.taken = true; this.report('theft', 4); }
  // k: how hard the player was hit, o: how hard the other car was
  // mine, theirs: how fast each was closing in. Being hit by a patrol car is not a crime.
  crash(k, other, o, mine = 9, theirs = 0) {
    if (this.state === 'busted') return; if (other?.unit && this.wanted) { if (k > .05) other.unit.back = P.back; return; } if (other?.type === 'police') { if (mine <= Math.max(2, theirs * .6)) this.shoved = this.time; else if (Math.max(k, o) > .1) this.start('assault', other); return; } if (this.time - this.shoved < 1.5) return; // nor is whatever they push you into
    if (other && Math.max(k, o) >= P.heavy || !other && k >= P.heavy * 1.6) this.report('collision'); else if (Math.max(k, o) > .1) this.minor();
  }
  // Small stuff only matters when it keeps happening in front of them
  minor() { const p = this.g.p; if (this.state !== 'calm' || !p.car || !this.witness(p.x, p.z)) return; this.log.push(this.time); this.log = this.log.filter(t => this.time - t < P.window); if (this.log.length >= P.reckless) { this.log.length = 0; this.report('reckless'); } }

  /* ---------- pursuit ---------- */
  start(kind, by) {
    if (this.state === 'busted') return; const g = this.g, p = g.p; this.crime = null; this.unseen = 0; Object.assign(this.last, { x: p.x, z: p.z });
    if (this.wanted) { if (kind === 'assault' || kind === 'collision') this.since += 8; return; }
    this.state = 'pursuit'; emit('police_chase', { reason: kind }); this.kind = kind; this.level = 1; this.since = 0; this.hold = 0; this.told = false; this.spawnIn = 2.5; this.say.length = 0; this.sayIn = 0;
    this.tell(['POLICE ALERT: HOSTILE VEHICLE DETECTED', 'bad'], ['DISPATCH: PURSUIT AUTHORIZED', 'warn'], ['WANTED STATUS: ACTIVE', 'bad']);
    if (by?.unit?.leaving && by.state !== 'dead') this.recall(by);
    if (by && !by.unit) { const u = this.free(); if (u) { this.wake(u, by.x, by.z, by.h, by.vx, by.vz); u.dents = by.dents; u.glass = by.glass; u.health = by.health; u.state = by.state; u.weaken(); g.traffic.park(by); by.v = 0; } }
  }
  // You took off with somebody's plane: all the stars at once, and two jets (raptors.js)
  scramble() { if (this.state === 'busted') return; if (!this.wanted) this.start('plane'); this.level = P.cruisers.length; this.since = 0; this.unseen = 0; this.say.length = 0; this.sayIn = 0; this.tell(['POLICE ALERT: AIRCRAFT STOLEN', 'bad'], ['RAPTORS SCRAMBLED', 'bad']); }
  free() { return this.units.find(v => v.mode === 'off'); }
  wake(v, x, z, h, vx = 0, vz = 0) { this.off(v); Object.assign(v, { mode: 'chase', x, z, h, y: groundHeight(x, z), vx, vz, vy: 0, yaw: 0, steer: 0, stun: 0, air: false, pitch: 0, roll: 0 }); Object.assign(v.unit, { back: 0, stuck: 0, rev: 0, path: null, gone: 0, tries: 0, leaving: false }); v.root.visible = true; v.sync(1); }
  // Join in from a street nearby, but never where you can see it appear
  place(v) {
    if (this.apron(this.last)) return this.taxi(v); const p = this.g.p, look = p.look || { x: Math.sin(p.h), z: Math.cos(p.h) }; let best = null; const L = this.last, all = inCity(L.x, L.z) ? NET.city : NET.edges.filter(e => !e.crooked && !e.bridge && Math.hypot(e.mx - L.x, e.mz - L.z) < 200), q = [0, 0, 0, 0, 0]; if (!all.length) return false;
    for (let n = 0; n < 40; n++) {
      const e = all[(Math.random() * all.length) | 0], s = 14 + Math.random() * (e.L - 28); along2(e, 1, s, q); const [x, z, , dx, dz] = q, ox = x - this.last.x, oz = z - this.last.z, d = Math.hypot(ox, oz), dp = Math.hypot(x - p.x, z - p.z); if (d > 190 || dp < 62) continue;
      const seen = (x - p.x) * look.x + (z - p.z) * look.z > 0 && dp < 170 && this.clear(p.x, p.z, x, z); if (seen) continue; if (this.g.vehicles.some(o => o !== v && o.mode !== 'off' && Math.hypot(o.x - x, o.z - z) < 7)) continue; if (!best || d < best[2]) best = [x, z, d, dx, dz];
      if (n > 14 && best) break;
    }
    if (!best) return false; const [x, z, , dx, dz] = best, way = (L.x - x) * dx + (L.z - z) * dz > 0 ? 1 : -1, h = Math.atan2(dx * way, dz * way); this.wake(v, x, z, h, Math.sin(h) * 12, Math.cos(h) * 12); return true;
  }
  // On the airfield there are no streets: they come across the tarmac, out of your view
  apron(q) { return q.x > 397 && inField(q.x, q.z); }
  taxi(v) {
    const p = this.g.p, L = p.look || { x: Math.sin(p.h), z: Math.cos(p.h) }; for (let n = 0; n < 40; n++) { const a = Math.random() * 6.283, r = 75 + Math.random() * 80, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (!this.apron({ x: x - 4, z }) || n < 26 && Math.sin(a) * L.x + Math.cos(a) * L.z > .3) continue; if ([-1.6, 0, 1.6].some(k => this.g.world.col.blocked(x - Math.sin(a) * k, 1, z - Math.cos(a) * k, 1.4)) || this.g.vehicles.some(o => o !== v && o.mode !== 'off' && Math.hypot(o.x - x, o.z - z) < 7) || !this.clear(x, z, p.x, p.z, 1.2) && n < 34) continue; const h = Math.atan2(p.x - x, p.z - z); this.wake(v, x, z, h, Math.sin(h) * 12, Math.cos(h) * 12); return true; } return false;
  }
  // over: called off for good (fast travel, falling in the sea); otherwise you got away
  end(quiet) {
    if (this.state === 'calm') return; this.state = 'calm'; this.level = 0; this.log.length = 0; this.crime = null; this.say.length = 0; this.sayIn = 0; for (const v of this.units) if (v.mode === 'chase') { if (quiet) this.off(v); else v.unit.leaving = true; }
    if (!quiet) emit('police_escaped'); this.tell(['PURSUIT TERMINATED', 'good'], ['WANTED STATUS: CLEARED', 'good']);
  }

  update(dt) {
    const g = this.g, p = g.p; this.time += dt; if ((this.sayIn -= dt) <= 0 && this.say.length) { const [m, tone] = this.say.shift(); g.on.alert(m, tone, 2.4); this.sayIn = 1.7; }
    if (this.crime) { const c = this.crime, by = this.witness(c.follow ? p.x : c.x, c.follow ? p.z : c.z); if (by) this.start(c.kind, by); else if ((c.left -= dt) <= 0) this.crime = null; }
    if (this.state === 'busted') return this.arrest(dt); this.flash(); for (const v of this.units) if (v.mode === 'chase' && v.unit.leaving) if (Math.hypot(v.x - p.x, v.z - p.z) > 45 && !g.inView(v.x, v.z, 330)) this.off(v); if (this.state === 'calm') return;
    this.since += dt; if (this.level < P.cruisers.length && this.since > P.escalate[this.level - 1]) { this.level++; this.since = 0; if (P.cruisers[this.level - 1] > P.cruisers[this.level - 2]) this.tell(['POLICE INTERCEPTORS DEPLOYED', 'warn']); }
    if ((this.scan -= dt) <= 0) { this.scan = .15; this.seen = !!g.raptors.eyes || !(p.y > 14 && this.g.away) && this.units.some(v => v.mode === 'chase' && !v.unit.leaving && this.sees(v, p.x, p.z, true)); }
    if (this.seen) { this.unseen = 0; const c = p.car; Object.assign(this.last, { x: p.x, z: p.z, vx: c ? c.vx : 0, vz: c ? c.vz : 0 }); if (!this.told && this.since > 6) { this.told = true; this.tell(['PURSUIT ACTIVE', 'warn']); } } else if ((this.unseen += dt) > (p.car ? P.lose : P.foot)) return this.end();
    if (p.plane?.fly) this.spawnIn = 1.5; /* nobody on the ground keeps up with a plane */ if ((this.spawnIn -= dt) <= 0) { this.spawnIn = 1.2; if (this.active() < Math.min(this.max, P.cruisers[this.level - 1])) { const back = this.units.find(v => v.mode === 'chase' && v.unit.leaving && v.state !== 'dead' && v.state !== 'failing'), v = this.free(); if (back) this.recall(back); else if (v && this.place(v)) this.spawnIn = 2.5; } }
    // Stopped, out of the car or broken down with a patrol car beside you: that's it
    let near = 1e9; for (const v of this.units) if (v.mode === 'chase' && !v.unit.leaving && v.state !== 'dead' && v.speed < 9) near = Math.min(near, Math.hypot(v.x - p.x, v.z - p.z)); const c = p.car, A = p.plane, still = A ? !A.fly && A.speed < 4 : c ? c.speed < 1.3 : near < P.corner && p.y < 4;
    this.hold = still && near < (c || A ? P.corner + (c || A).t.L / 2 : P.corner) ? this.hold + dt : Math.max(0, this.hold - dt * 2); if (c?.state === 'dead' && near < 30 || this.hold > (c ? P.hold * 1.5 : P.hold)) this.bust();
  }

  /* ---------- driving ---------- */
  drive(dt) {
    for (const v of this.units) {
      if (v.mode !== 'chase') continue; const u = v.unit, I = v.input; if (v.state === 'dead' || this.state === 'busted') { Object.assign(I, { gas: 0, brake: v.speed > .4 && v.forward > 0 ? 1 : 0, steer: 0, hand: v.speed < 2 }); if (v.state === 'dead' && (u.gone += dt) > P.resupply && Math.hypot(v.x - this.g.p.x, v.z - this.g.p.z) > 45 && !this.g.inView(v.x, v.z, 330)) this.off(v); if (v.mode === 'chase') this.step(v, dt); continue; }
      this.steer(v, u, I, dt); this.step(v, dt);
      if (outOfBounds(v.x, v.y, v.z)) { this.off(v); continue; }
      const far = Math.hypot(v.x - this.last.x, v.z - this.last.z); if (!u.leaving && (far > 260 || u.tries > 3 && Math.hypot(v.x - this.g.p.x, v.z - this.g.p.z) > 40) && !this.g.inView(v.x, v.z, 330)) this.off(v); // hopelessly lost: another one takes over
    }
  }
  step(v, dt) { v.drive(dt, this.g.world, this.g.fx); v.sync(dt); }
  steer(v, u, I, dt) {
    const g = this.g, p = g.p, c = p.car, T = this.last, dx = T.x - v.x, dz = T.z - v.z, d = Math.hypot(dx, dz), vf = v.forward; I.hand = false; I.boost = false; u.back = Math.max(0, u.back - dt); v.boost = u.leaving ? 1 : P.chase * (1 + P.catchUp * clamp((d - 40) / 90, 0, 1));
    let ax, az, want = 60;
    if (u.leaving) { if (!u.out || Math.hypot(u.out[0] - v.x, u.out[1] - v.z) < 12) { const i = clamp(Math.round((v.x * 2 - p.x - nodeX(0)) / 72) + (Math.random() * 3 | 0) - 1, 0, COLS), j = clamp(Math.round((v.z * 2 - p.z - nodeZ(0)) / 72) + (Math.random() * 3 | 0) - 1, 0, ROWS); u.out = [nodeX(i), nodeZ(j)]; if (!inCity(v.x, v.z)) { const o = NET.nodes.filter(n => !n.end && Math.hypot(n.x - v.x, n.z - v.z) < 220 && Math.hypot(n.x - p.x, n.z - p.z) > Math.hypot(v.x - p.x, v.z - p.z)), n = o[(Math.random() * o.length) | 0]; if (n) u.out = [n.x, n.z]; } } }
    const goal = u.leaving ? { x: u.out[0], z: u.out[1] } : T, open = !u.leaving && this.seen && (d < 14 || d < 75 && (u.open = (u.look = (u.look || 0) - dt) <= 0 ? (u.look = .12, this.clear(v.x, v.z, T.x, T.z, 1.3)) : u.open));
    const tarmac = !u.leaving && !open && this.apron(v) && this.apron(T); if (tarmac) { ax = T.x + T.vx; az = T.z + T.vz; want = Math.max(6, Math.min(26, d * .7)); } else if (open) { // eyes on you: aim for where you are about to be
      const sp = Math.hypot(T.vx, T.vz), s = sp > 2 ? T.vx / sp : Math.sin(p.h), k = sp > 2 ? T.vz / sp : Math.cos(p.h), close = Math.max(6, v.speed), lead = clamp(d / close, 0, 1.3), side = u.role === 'left' ? -1 : u.role === 'right' ? 1 : 0, L = c ? c.t.L : 1;
      ax = T.x + T.vx * lead; az = T.z + T.vz * lead; want = Math.max(sp + 11, 20);
      if (d < P.ram) { if (side) { ax += -k * side * 1.5 - s * L * .3; az += s * side * 1.5 - k * L * .3; } else if (u.role === 'block') { ax += T.vx * .5; az += T.vz * .5; } } else if (u.role === 'block') { ax += T.vx * 1.4; az += T.vz * 1.4; }
      if (u.back > 0) want = Math.max(0, sp - 5); // hit, then drop back for another go
      if (!c) { ax = T.x; az = T.z; want = Math.max(0, (d - 5) * .9); } else if (sp < 2.5) want = Math.max(0, (d - (L + v.t.L) / 2 - 2.2) * 1.3); // you have stopped: box you in, no shoving
    } else { // follow the streets
      if ((u.plan -= dt) <= 0 || !u.path) { u.plan = .25; const x = goal.x + (u.leaving ? 0 : (T.vx || 0) * Math.min(1.5, this.unseen)), z = goal.z + (u.leaving ? 0 : (T.vz || 0) * Math.min(1.5, this.unseen)); u.path = route(v.x, v.z, { x, z }, u.leaving ? null : street(x, z)).points; if (u.role === 'block' && !u.leaving && d > 90 && Math.hypot(T.vx, T.vz) > 8) { const [cx, cz] = corner(T.x + T.vx * 3, T.z + T.vz * 3); u.path = route(v.x, v.z, { x: cx, z: cz }, null).points; } }
      const q = u.path, at = along(q, 9 + v.speed * .5); [ax, az] = at; want = pace(q, u.leaving ? 14 : 48);
      if (!u.leaving && d < 25) want = Math.min(want, 16); // searching the last known place
    }
    if (!u.leaving && g.fall.on && d < P.ring) want = 0; // you hang under a parachute: they wait in a wide ring, so you land with a head start
    want = Math.min(want, g.world.bridge.brink(v.x, v.z, open ? ax : T.x) * .9); // a raised bridge stops the law as well
    const err = steer(v, u, ax, az, want, g.vehicles, u.leaving ? null : c, dt);
    if (Math.abs(err) > 2.2 && vf < 6 && d < 40 && !u.stuck && !(u.rev > 0)) { u.rev = .8; u.side = err > 0 ? -1 : 1; } // you are behind it: turn round in three points
  }
  flash() { const t = this.time * (this.g.calm ? 1 : 2.2) % 1, n = .55 + this.g.sky.night * .9; for (const v of this.units) { if (v.mode !== 'chase') continue; const on = v.state === 'dead' || v.unit.leaving ? 0 : 1; v.bar[0].material.opacity = on * n * Math.max(0, Math.sin(t * 6.283)); v.bar[1].material.opacity = on * n * Math.max(0, -Math.sin(t * 6.283)); } }
  // For the siren: how far the closest one is, and on which side
  siren() { if (!this.wanted) return null; let d = 1e9, b = null; const p = this.g.p; for (const v of this.units) if (v.mode === 'chase' && !v.unit.leaving && v.state !== 'dead') { const q = Math.hypot(v.x - p.x, v.z - p.z); if (q < d) { d = q; b = v; } } if (!b) return null; const y = this.g.viewYaw(), s = this._s ||= {}; s.near = Math.hypot(d, p.y - (b.y || 0)); s.side = clamp((-(b.x - p.x) * Math.cos(y) + (b.z - p.z) * Math.sin(y)) / Math.max(8, d), -1, 1); return s; }

  /* ---------- busted ---------- */
  bust() {
    const g = this.g; this.state = 'busted'; emit('police_busted'); this.arrests++; this.t = 0; this.hold = 0; this.moved = false; this.crime = null; this.say.length = 0; this.sayIn = 0; g.locked = true; g.on.wanted(false); g.on.banner('BUSTED', g.p.car ? 'VEHICLE IMMOBILIZED' : 'You have been force quit', 'bad'); g.sound.busted(); if (g.race) g.endRace('Race abandoned');
    this.tell(['PURSUIT TERMINATED', 'bad']);
  }
  arrest(dt) {
    const g = this.g; this.flash(); this.t += dt; if (this.t > P.busted * .72 && !this.moved) { // behind a fade: out of the car, onto the nearest free pavement
      this.moved = true; const p = g.p, x = p.x, z = p.z; for (const v of this.units) this.off(v); if (p.car) g.leave(); g.release(x, z);
    }
    if (this.t > P.busted) { this.state = 'calm'; this.level = 0; this.log.length = 0; g.locked = false; this.sayIn = 0; this.tell(['WANTED STATUS: CLEARED', 'good']); }
  }
}
