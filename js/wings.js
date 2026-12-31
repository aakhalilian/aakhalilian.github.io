// Flying. The small and the middle-sized planes on the airfield can be taken up; the big ones have a crew.
// The wing is real: lift grows with the square of the speed and with the angle of the nose against the air, too much of that angle and it stalls, and in a turn part of the lift pulls you round.
// What makes it easy: you steer where the plane should go, and it finds the angle for that by itself. Let go, and it comes back to level.
import * as THREE from '../lib/three.js';
import { WINGS, AIR, CHUTE } from './tuning.js';
import { SHAPES } from './planes.js';
import { LEVEL } from './sea.js';
import { groundHeight } from './world.js';
import { inField } from './land.js';

const G = 9.81, S = .26, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R = Math.random, V = new THREE.Vector3(); // S: the angle at which a wing stalls, 15 degrees
export class Plane {
  constructor(p, world) {
    const t = WINGS[p.kind], Q = SHAPES[p.kind]; this.spot = p; this.world = world; this.t = { ...t, L: Q.L, W: Q.w * 2, roof: Q.low + Q.h * 2, quiet: true, p: { engine: t.engine } }; this.name = t.name; this.state = 'ok'; this.health = this.power = 1; this.input = { gas: 0, brake: 0, steer: 0, pull: 0 };
    Object.assign(this, { x: p.x, y: p.y ?? groundHeight(p.x, p.z), z: p.z, h: p.a, v: 0, climb: 0, angle: 0, bank: 0, thr: 0, slope: 0, fly: false, stalled: 0, over: 0, time: 0, turn: 0 }); this.eye = new THREE.Vector3(); this.skip = new Set();
    // Where it can touch something: nose, tail, belly, fin and along both wings, as [left, forward, up, size]
    const wing = Q.wing.at(-2), mid = Q.wing[Math.min(2, Q.wing.length - 2)], y = Q.low + Q.h, f = Q.fin.at(-1); this.hull = [[0, Q.L / 2 - .3, y - Q.h * .2, .3], [0, Q.L * .25, y, Q.w * .7], [0, 0, y, Q.w * .7], [0, -Q.L * .25, y, Q.w * .6], [0, -Q.L / 2 + .4, y + Q.h * .5, .3], [0, f[1] - f[2] / 2, f[0], .2]]; for (const e of [1, -1]) this.hull.push([e * wing[0], wing[2] - wing[3] / 2, wing[1], .2], [e * (wing[0] + mid[0]) / 2, (wing[2] + mid[2] - mid[3] / 2) / 2, (wing[1] + mid[1]) / 2, .2], [e * Q.flat.at(-1)[0], Q.flat.at(-1)[2], Q.flat.at(-1)[1], .2]);
    this.touching(this.skip); this.kept = new Set(this.skip);
  }
  get speed() { return Math.abs(this.v); }
  get forward() { return this.v; }
  get vx() { return Math.sin(this.h) * Math.cos(this.climb) * this.v; }
  get vz() { return Math.cos(this.h) * Math.cos(this.climb) * this.v; }
  get vy() { return Math.sin(this.climb) * this.v; }
  get nose() { return this.climb + this.angle + this.slope; }
  get revs() { return .12 + this.thr * .88; } // for the engine sound
  get mode() { return 'plane'; }
  get root() { return this.mesh; }
  at(l, f, u) { // a point of the plane, in the world
    const sp = Math.sin(this.nose), cp = Math.cos(this.nose), sb = Math.sin(this.bank), cb = Math.cos(this.bank), s = Math.sin(this.h), c = Math.cos(this.h), X = l * cb - u * sb, Y = l * sb + u * cb, F = f * cp - Y * sp, U = f * sp + Y * cp; return [this.x + X * c + F * s, this.y + U, this.z - X * s + F * c];
  }
  // What the plane is in right now. With a set: everything goes in there
  touching(all) {
    const air = this.world.air; for (const [l, f, u, r] of this.hull) { const [x, y, z] = this.at(l, f, u); if (all) { air.each(x, z, r + .4, (lo, hi, o) => { if (y > lo - r - .4 && y < hi + r + .4) all.add(o); }); continue; } const o = air.inside(x, y, z, r, this.skip); if (o) return [x, y, z, o]; const g = groundHeight(x, z); if (g > y + .5 && g > this.y + .9) return [x, y, z, null]; /* a hill, not the runway below */ } return null;
  }
  // One step. Tells what happened: { crash }, { splash }, { land: how hard }, { bump } or nothing
  step(dt) {
    const t = this.t, I = this.input, air = this.world.air, was = [this.x, this.y, this.z, this.h, this.bank]; this.time += dt; const want = I.gas ? 1 : I.brake || this.empty ? 0 : this.fly ? t.cruise : 0; this.thr += clamp(want - this.thr, -dt * 1.3, dt * t.spool);
    const v = this.v, q = Math.abs(v) / t.stall, q2 = q * q, push = t.push * this.thr * (1 - .35 * clamp(v / t.top, 0, 1.4)) * (this.health < .35 ? .7 : 1); let slow = t.push * .65 * (v / t.top) ** 2; const lift = () => { const x = this.angle / S; return G * q2 * (x <= 1 ? x : Math.max(.45, 1 - (x - 1) * 2.2)); };
    if (this.fly) {
      const level = Math.cos(this.climb), cb = Math.max(.35, Math.cos(this.bank)), pull = this.stalled ? 0 : I.pull; const slope = I.brake || this.empty ? clamp((this.high ?? 20) * .011 + .016, 0, t.glide) : 0; let need = (level - v * (this.climb + slope) * .9 / G) / cb; // hands off: back to level. Brakes on: down a gentle slope that flattens out just above the ground
      if (Math.abs(pull) > .05) { const top = pull > 0 && this.thr > .3 ? t.steep * clamp((q - 1.08) * 2.2, 0, 1) : t.steep, rate = pull * t.pitch * clamp((top - this.climb * Math.sign(pull)) / .35, -.5, 1); /* with the engine on it climbs only as steeply as it has speed for */ need = (v * rate / G + level) / cb; } need = clamp(need, -1.2, t.load);
      const to = this.stalled ? S * .35 : clamp(S * need / Math.max(q2, .05), -S * .5, S * (pull < .05 ? slope ? .95 : .82 : q > 1.2 ? .97 : 1.3)); /* only a plane that is too slow can be stalled */ this.angle += (to - this.angle) * (1 - Math.exp(-dt * 6)); const L = lift() * (this.stalled ? .7 : 1);
      if (!this.stalled) { this.over = this.angle > S * 1.02 ? this.over + dt : 0; if (this.over > .35) { this.stalled = .01; this.side = R() < .5 ? 1 : -1; } } else if ((this.stalled += dt) > .8 && q > 1.12) this.stalled = this.over = 0;
      this.climb = clamp(this.climb + (L * Math.cos(this.bank) - G * level) / Math.max(v, 8) * dt, -1.25, 1.25); if (this.y > AIR.top && this.climb > 0) this.climb *= Math.exp(-dt * 2.5);
      const tilt = this.stalled ? this.side * .5 * Math.sin(this.time * 2.4) : I.steer * t.bank * clamp(q - .2, 0, 1); this.bank += (tilt - this.bank) * (1 - Math.exp(-dt * t.roll)); this.turn = L * Math.sin(this.bank) / Math.max(v, 8) / Math.max(.4, level) * t.agile; this.h = wrap(this.h - this.turn * dt); this.slope *= Math.exp(-dt * 3);
      slow += G * .09 * (L / G) ** 2 / Math.max(q2, .3) + (I.brake ? (1.6 + 2.4 * (v / t.top) ** 2) * clamp((q - 1.15) * 3, 0, 1) : 0); /* the brakes in the air stop working before it gets too slow */ this.v = Math.max(0, v + (push - slow - G * Math.sin(this.climb)) * dt);
    } else {
      const brake = I.brake; if (brake && v < .4) this.v = Math.max(-AIR.back, v - 1.2 * dt); else { const hold = brake ? AIR.brake : .3; this.v = v + (push - slow * Math.sign(v)) * dt; this.v = Math.abs(this.v) < hold * dt ? 0 : this.v - Math.sign(this.v) * hold * dt; }
      this.turn = I.steer * clamp(v / 5, -1, 1) * .8 / (1 + Math.abs(v) / 11); this.h = wrap(this.h - this.turn * dt); this.bank *= Math.exp(-dt * 5); this.climb = 0;
      const to = q > .72 && I.pull > 0 ? S * .95 * I.pull : I.gas && q > 1.28 ? S * .66 : 0; this.angle += (to - this.angle) * (1 - Math.exp(-dt * 2.6)); /* fast enough, it lifts off by itself */ if (lift() > G * 1.02) { this.fly = true; this.climb = .012; this.since = 0; }
    }
    this.x += this.vx * dt; this.z += this.vz * dt; this.y += this.vy * dt; const g = air.stand(this.x, this.y, this.z, 1.3), out = this.contact(g, was); this.high = this.y - g; if (out) return out;
    if (this.kept.size && this.time % .5 < dt) { const now = new Set(); this.touching(now); for (const o of this.kept) if (!now.has(o)) { this.kept.delete(o); this.skip.delete(o); } } // what it stood next to when you got in does not count until you are clear of it
    const hit = this.touching(); if (!hit) return null; if (this.fly || this.speed > AIR.scrape) return { crash: hit }; [this.x, this.y, this.z, this.h, this.bank] = was; const k = this.speed; this.v *= -.3; return { bump: k, at: hit };
  }
  contact(g, was) {
    const t = this.t; if (groundHeight(this.x, this.z) < LEVEL - .3 && g < LEVEL && this.y < LEVEL + .35) return { splash: true };
    if (this.fly) {
      if (this.y > g) return null; const s = Math.sin(this.h), c = Math.cos(this.h), up = (this.world.air.stand(this.x + s * 2, g, this.z + c * 2, 1.3) - this.world.air.stand(this.x - s * 2, g, this.z - c * 2, 1.3)) / 4, hard = -this.vy + Math.max(0, up) * this.v; if (g - this.y > 1.2 || hard > t.hard || Math.abs(this.bank) > .5 || this.climb < -.42 || Math.abs(up) > .45) return { crash: [this.x, g, this.z] };
      this.y = g; this.stalled = this.over = 0; if (hard > 2.4) { this.climb = Math.min(.12, hard * .22 / Math.max(this.v, 10)); this.y = g + .04; this.angle *= .8; } else { this.fly = false; this.climb = 0; } return { land: hard };
    }
    if (g > this.y + .7) { if (this.speed > AIR.scrape) return { crash: [this.x, g, this.z] }; [this.x, this.y, this.z, this.h] = was; const k = this.speed; this.v *= -.3; return { bump: k, at: [this.x, g, this.z] }; }
    if (g < this.y - 1) { this.fly = true; this.climb = 0; return null; } // over the edge
    const s = Math.sin(this.h), c = Math.cos(this.h), d = t.L * .22, up = Math.atan2(this.world.air.stand(this.x + s * d, g, this.z + c * d) - this.world.air.stand(this.x - s * d, g, this.z - c * d), d * 2); this.slope += (clamp(up, -.2, .2) - this.slope) * .15; this.y = g; return null;
  }
  show() { const m = this.mesh; m.position.set(this.x, this.y, this.z); m.rotation.set(-this.nose, this.h, this.bank + (this.over > 0 && !this.stalled ? Math.sin(this.time * 40) * .012 : 0)); this.eye.set(...this.at(0, this.t.eye[0], this.t.eye[1])); }
  // Hurt by a rough landing. Below a third the engine loses power, at nothing it is over
  harm(k) { this.health = Math.max(0, this.health - k); this.state = this.health < .35 ? 'severe' : this.health < .7 ? 'worn' : 'ok'; return this.health <= 0; }
}

export class Wings {
  constructor(game) { this.g = game; this.w = game.world; this.loose = []; this.smoke = []; this.lost = []; this.down = 0; this.said = {}; }
  say(k, msg, every = 12) { if (this.g.time - (this.said[k] ?? -99) < every) return; this.said[k] = this.g.time; this.g.on.toast(msg); }
  // The plane you could get into from here: { p, d }
  near(x, y, z, far = 2.8) {
    let best = null; if (x < 340 && !this.strays) return null; for (const p of this.w.planes) { if (!WINGS[p.kind] || p.gone || p.air || Math.abs(p.x - x) > 24 || Math.abs(p.z - z) > 24 || Math.abs((p.y || 0) - y) > 3) continue; const Q = SHAPES[p.kind], s = Math.sin(p.a), c = Math.cos(p.a), dx = x - p.x, dz = z - p.z, d = Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - Q.w), Math.max(0, Math.abs(dx * s + dz * c) - Q.L * .4)); if (d < far && (!best || d < best.d)) best = { p, d }; } return best;
  }
  // The picture of it on the ground and in the air: wheels up, or a propeller that turns
  dress(o, up) {
    const f = this.g.airfield, p = o.spot, small = p.kind === 'trainer', still = f.shape(p.kind, p.livery), flying = f.shape(p.kind, p.livery, false), m = new THREE.Group(); m.rotation.order = 'YXZ'; m.add(still, flying); o.mesh = m; o.looks = [still, flying]; o.up = null; this.wheels(o, small || up);
    if (small) { const b = new this.w.Builder(); for (const e of [1, -1]) b.geo(new THREE.BoxGeometry(.13, .95, .035).translate(0, e * .48, 0), '#2b2d30'); o.prop = new THREE.Group(); o.prop.position.set(0, 1.24, SHAPES.trainer.L / 2 + .06); o.prop.add(b.mesh(this.w.mat.boat)); this.disc ||= new THREE.MeshBasicMaterial({ color: '#3a3d42', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }); const d = new THREE.Mesh(new THREE.CircleGeometry(.97, 28), this.disc); o.prop.add(d); m.add(o.prop); } this.g.scene.add(m);
  }
  wheels(o, up) { if (o.up === up) return; o.up = up; o.looks[0].visible = !up; o.looks[1].visible = up; }
  board(p) {
    const g = this.g, f = g.airfield; if (g.sinking || g.locked) return; if (!p.mesh) { f.todo.splice(f.todo.indexOf(p), 1); f.raise(p); } p.home ||= { x: p.x, z: p.z, a: p.a, y: 0 }; for (const w of p.walls || []) this.w.col.remove(w); p.walls = null; const o = new Plane(p, this.w); p.mesh.visible = false; p.air = true; this.away = false; this.dress(o); o.show(); g.p.plane = o; Object.assign(g.look, { yaw: 0, pitch: 0, idle: 9 }); g.cy = o.h; g.blend = .3; g.keys.clear(); g.sound.burst(.06, 420, .2); g.on.car(o.name); const w = g.walker; w.v = w.vy = 0; w.laptop.hide(); w.root.visible = false; this.seat(); this.w.sight?.stale?.();
  }
  seat() { const w = this.g.walker, o = this.g.p.plane; w.x = o.x; w.y = o.y; w.z = o.z; w.h = o.h; }
  // Leave it standing where it is
  park(o) { const p = o.spot; Object.assign(p, { x: o.x, y: o.y, z: o.z, a: o.h, air: false }); this.g.scene.remove(o.mesh); p.mesh.visible = true; p.mesh.position.set(p.x, p.y, p.z); p.mesh.rotation.set(0, p.a, 0); p.mesh.updateMatrix(); p.mesh.updateMatrixWorld(true); p.walls = this.w.chocks(p); this.strays = this.w.planes.some(q => q.home && !inField(q.x, q.z)); }
  // Back on its own stand, as good as new
  home(p) { for (const w of p.walls || []) this.w.col.remove(w); Object.assign(p, p.home, { gone: false, air: false }); p.mesh.visible = true; p.mesh.position.set(p.x, 0, p.z); p.mesh.rotation.set(0, p.a, 0); p.mesh.updateMatrix(); p.mesh.updateMatrixWorld(true); p.walls = this.w.chocks(p); this.strays = this.w.planes.some(q => q.home && !inField(q.x, q.z)); }
  // A free spot beside a parked plane
  beside(p) { const Q = SHAPES[p.kind], s = Math.sin(p.a), c = Math.cos(p.a), y = p.y || 0; for (const f of [Q.L * .22, 0, Q.L * .36, -Q.L * .2]) for (const l of [Q.w + 1.1, -Q.w - 1.1, Q.w + 2.4, -Q.w - 2.4]) { const x = p.x + c * l + s * f, z = p.z - s * l + c * f; if (Math.abs(this.w.air.stand(x, y, z) - y) < 1 && !this.w.air.inside(x, y + .9, z, .4)) return { x, z, h: Math.atan2(p.x - x, p.z - z) + Math.PI }; } return null; }
  // F: get out on the ground, or jump
  step() {
    const g = this.g, o = g.p.plane, w = g.walker; if (this.down) return; const high = o.y - this.w.air.stand(o.x, o.y, o.z);
    if (!o.fly) { if (o.speed > 3) return g.on.toast('Slow down to get out'); o.v = 0; o.angle = 0; this.park(o); const q = this.beside(o.spot); g.p.plane = null; w.root.visible = true; if (q) Object.assign(w, { x: q.x, z: q.z, h: q.h }); w.y = this.w.air.stand(w.x, o.y, w.z); this.out(o.h); g.sound.burst(.05, 500, .12); return; }
    if (high < CHUTE.least) return g.on.toast('Too low to jump. Climb a little, or land it'); const [x, y, z] = o.at(o.t.W / 2 + .9, 0, .4); Object.assign(w, { x, y, z, h: o.h }); g.p.plane = null; w.root.visible = true; o.empty = true; Object.assign(o.input, { gas: 0, brake: 0, pull: 0, steer: (R() - .5) * .3 }); this.loose.push(o); this.out(o.h); g.fall.start(o.vx * .9, o.vy + 1.5, o.vz * .9); g.sound.burst(.14, 900, .5);
  }
  out(h) { const g = this.g; g.look.yaw = wrap(h + g.look.yaw); g.look.pitch = .1; g.look.idle = 0; g.keys.clear(); }
  // R, or anything else that takes you away
  recall(msg) { const g = this.g, o = g.p.plane; if (!o) return; const p = o.spot; g.scene.remove(o.mesh); g.p.plane = null; this.down = 0; this.home(p); g.walker.root.visible = true; if (!msg) return; const q = this.beside(p) || { x: p.x + 6, z: p.z + 6, h: 0 }; g.placeAt(q.x, q.z, q.h, msg); g.look.yaw = q.h; g.look.pitch = .1; }
  // Fire, smoke and a bang
  wreck(o, at, wet) {
    const g = this.g, [x, , z] = at, y = Math.max(at[1], wet ? LEVEL : -99), d = Math.hypot(x - g.p.x, z - g.p.z), near = 1 / (1 + (d / 90) ** 2), p = o.spot, bx = x - Math.sin(o.h) * 2.5, bz = z - Math.cos(o.h) * 2.5; /* on this side of the wall */ g.sound.crash(1, near); g.sound.burst(.5 * near, wet ? 900 : 240, wet ? .9 : 1.5); if (d < 60) g.jolt(1, x, y, z, !!g.p.plane); if (wet) for (let i = 0; i < 46; i++) g.puff(x + (R() - .5) * 8, LEVEL + .1, z + (R() - .5) * 8, i % 2 ? 2 : 6); else { for (let i = 0; i < 110; i++) { g.puff(bx + (R() - .5) * 5, y + .5 + R() * 3, bz + (R() - .5) * 5, [7, 7, 5, 1, 5][i % 5]); const q = g.pd[g.pi]; q.s *= 2.6; q.grow *= i % 5 === 2 || i % 5 === 4 ? 2.4 : 1.3; q.life = q.max = q.max * (1.2 + R() * .8); q.vy += R() * 5; q.vx *= 2.5; q.vz *= 2.5; } this.smoke.push({ x: bx, y, z: bz, t: 9 }); }
    g.scene.remove(o.mesh); p.gone = true; p.x = x; p.z = z; this.lost.push({ p, t: 6 });
  }
  crash(e) {
    const g = this.g, o = g.p.plane; this.wreck(o, e.splash ? [o.x, LEVEL, o.z] : e.crash, e.splash); this.down = 3; o.v = 0; o.climb = o.bank = o.turn = 0; o.state = 'dead'; o.thr = 0; this.at = [o.x, o.z]; this.news = (e.splash ? ['Deployed to the sea', 'Floating points are not supported by this plane'] : ['CORE DUMPED', 'The plane hit an unhandled exception']); if (g.police.wanted) g.police.end(true);
  }
  // You come to on the ground, not far from where it happened
  wake() { const g = this.g, w = g.walker, [x, z] = this.at, p = g.p.plane.spot; g.p.plane = null; w.root.visible = true; Object.assign(w, { x, z, y: 0, v: 0, vy: 0 }); const msg = 'Restored from the last backup'; if (inField(x, z)) { const q = p.home, s = { ...p, ...q }, b = this.beside(s) || { x: q.x + 6, z: q.z + 6, h: 0 }; g.placeAt(b.x, b.z, b.h, msg); g.look.yaw = b.h; g.look.pitch = .1; } else g.ashore(msg); }

  // What the pilot wants, from the keyboard or the stick. Space or down pulls the nose up
  hands(a) {
    const g = this.g, o = g.p.plane, k = c => g.keys.has(c) ? 1 : 0, t = g.touch, q = o.v / o.t.stall, roll = !o.fly, low = roll && q < .6; return { gas: k('KeyW') || a.gas || (roll ? k('ArrowUp') : 0), brake: k('KeyS') || a.brake || (low ? k('ArrowDown') : 0), steer: a.x, pull: clamp((a.act ? 1 : 0) + (low ? 0 : k('ArrowDown')) - (roll ? 0 : k('ArrowUp')) - (a.boost ? 1 : 0) - t.y, -1, 1) };
  }
  drive(dt, a, still) {
    const g = this.g, o = g.p.plane; if (this.down) { if (this.news && this.down < 2.35) { g.on.banner(...this.news, 'bad'); this.news = null; } if ((this.down -= dt) <= 0) { this.down = 0; this.wake(); } return; } Object.assign(o.input, still ? { gas: 0, brake: 0, steer: 0, pull: 0 } : this.hands(a));
    { const dx = Math.abs(o.x) - AIR.x, dz = o.z < 0 ? AIR.n - o.z : o.z - AIR.s; if (dx > 0 || dz > 0) this.away = true; else if (dx < -160 && dz < -160) this.away = false; if (this.away && o.fly) { const to = Math.atan2(-o.x, 60 - o.z), d = wrap(to - o.h); if (Math.abs(d) > .5) o.input.steer = -Math.sign(d); this.say('edge', 'End of the map. The autopilot turns you around.'); } } if (o.y > AIR.top) this.say('top', 'Rate limited: this is as high as it goes');
    const e = o.step(dt); this.seat(); if (!e) return; if (e.crash || e.splash) return this.crash(e);
    if (e.bump !== undefined) { if (e.bump > 1.2) { const k = clamp(e.bump / 22, .05, .5); g.sound.crash(k); g.jolt(k, ...e.at.slice(0, 3), false); if (o.harm(k * .3)) this.crash({ crash: [o.x, o.y, o.z] }); } return; }
    const k = e.land, x = o.x, z = o.z; if (o.since > 1 && o.v > 8) { g.sound.burst(.1 + Math.min(.2, k * .04), 1900, .3, 'bandpass'); for (let i = 0; i < 8; i++) g.puff(x + (i % 2 ? 1 : -1) * o.t.W * .7, o.y + .2, z); } if (k > 3.2) { g.jolt(k * .07, x, o.y, z, false); g.sound.crash(k * .05); if (o.harm((k - 3.2) * .11)) return this.crash({ crash: [x, o.y, z] }); } if (o.since > 6) { this.greet = k < 1.3 ? 'Smooth landing. All tests passed' : k < 3.2 ? 'Landed' : 'Landed, with warnings'; } o.since = 0;
  }
  // Once a picture
  update(dt) {
    const g = this.g, o = g.p.plane; for (const l of [...this.lost]) if ((l.t -= dt) < 0 && l.p !== o?.spot && !g.inView(l.p.home.x, l.p.home.z, 200)) { this.lost.splice(this.lost.indexOf(l), 1); this.home(l.p); }
    for (const s of [...this.smoke]) { s.t -= dt; if (s.t < 0) this.smoke.splice(this.smoke.indexOf(s), 1); else if (Math.hypot(s.x - g.p.x, s.z - g.p.z) < 400) for (let n = dt * 16; n > R(); n--) { g.puff(s.x + (R() - .5) * 3, s.y + .6, s.z + (R() - .5) * 3, R() < .3 ? 7 : 5); const q = g.pd[g.pi]; q.grow *= 1.8; q.vy += 1.5; } }
    for (const q of [...this.loose]) { let e = null; for (let i = 0, n = Math.ceil(dt * 40); i < n && !e; i++) { e = q.step(dt / n); if (e?.land !== undefined) { q.input.brake = 1; q.input.steer = 0; e = null; } } q.show(); this.spin(q, dt); if (q.burning) for (let n = dt * 60; n > R(); n--) { g.puff(...q.at((R() - .5) * 3, (R() - .5) * q.t.L * .5, q.t.roof * .6), R() < .6 ? 7 : 5); const s = g.pd[g.pi]; s.s *= 2.2; s.grow *= 1.8; } if (e?.crash || e?.splash || e?.bump || Math.abs(q.x) > 2600 || Math.abs(q.z) > 2600) { this.loose.splice(this.loose.indexOf(q), 1); this.wreck(q, e?.crash || [q.x, q.y, q.z], e?.splash); } else if (!q.fly && q.speed < .3) { this.loose.splice(this.loose.indexOf(q), 1); q.angle = 0; this.park(q); } }
    if (!o) return; if (!o.fly && o.speed < 12 && this.greet) { g.on.toast(this.greet); this.greet = null; } if (o.fly) o.since = (o.since || 0) + dt; if (this.down) return; o.show(); this.spin(o, dt); const high = o.high; if (o.t.gear) { if (high > 14 && o.climb > -.02) this.wheels(o, true); else if (high < 45 && o.v < o.t.stall * 1.9 || !o.fly) this.wheels(o, false); }
    if (o.fly && (o.stalled || o.over > .1)) { if ((this.beep = (this.beep || 0) - dt) < 0) { this.beep = .28; g.sound.burst(.05, 1500, .12, 'bandpass'); } if (o.stalled && !this.warned) { this.warned = true; g.on.alert('STALL: NOSE DOWN, POWER UP', 'bad', 2.4); } } else if (!o.stalled) this.warned = false;
    if (o.health < .7 && R() < dt * (o.health < .35 ? 26 : 8)) { g.puff(...o.at(0, o.t.L * .3, o.t.roof * .7), o.health < .35 ? 5 : 0); if (o.hits) { g.puff(...o.at((R() - .5) * 1.2, -o.t.L * .1, o.t.roof * .75), 7); const q = g.pd[g.pi]; q.vx += o.vx * .93; q.vy += o.vy; q.vz += o.vz * .93; q.life = q.max = .4; } } this.others(o, dt);
  }
  spin(o, dt) { if (!o.prop) return; o.prop.rotation.z += dt * (4 + o.thr * 46) * (o.thr > .01 || o.speed > 1 ? 1 : 0); this.disc.opacity = clamp(o.thr * .5, 0, .2); o.prop.children[0].visible = o.thr < .32; }
  // Cars and other planes do not stand in the lists of solid things, because they move
  others(o, dt) {
    const g = this.g, s = Math.sin(o.h), c = Math.cos(o.h); for (const f of g.airfield.flights) { if (f.state === 'away') continue; const d = Math.hypot(f.x - o.x, f.y - o.y, f.z - o.z); if (d < (f.S.L + o.t.L) * .34) return this.crash({ crash: [(f.x + o.x) / 2, o.y, (f.z + o.z) / 2] }); }
    for (const m of [...g.vehicles, ...g.airfield.movers.flatMap(q => q.parts)]) { const dx = m.x - o.x, dz = m.z - o.z; if (Math.abs(dx) > 22 || Math.abs(dz) > 22 || o.y > (m.y || 0) + 2.4 || m.mode === 'off') continue; const f = dx * s + dz * c, l = dx * c - dz * s, L = o.t.L / 2 + 1.6, W = o.t.W / 2 + .9; if (Math.abs(f) > L || Math.abs(l) > W) continue; const k = Math.hypot(o.vx - (m.vx || 0), o.vz - (m.vz || 0)); if (k > AIR.scrape * 1.4) return this.crash({ crash: [m.x, o.y + .5, m.z] }); if (Math.sign(f) === Math.sign(o.v || 1)) { if (k > 1.5) { g.sound.crash(.08); g.jolt(.1, m.x, o.y, m.z, false); } o.v = -Math.sign(o.v || 1) * Math.min(1.5, k * .3); } }
  }
  // Behind the plane and a little above it, looking where it goes. The third view is from the front window
  camera(pos, at, L, mode, dt, snap) {
    const o = this.g.p.plane, v = o.v, k = snap ? 1 : 1 - Math.exp(-dt * 3.6); this.up = (this.up ?? 0) + ((o.fly ? o.climb : 0) - (this.up ?? 0)) * k; this.lean = (this.lean || 0) + (o.bank * .32 - (this.lean || 0)) * k; const g = this.g; g.cy = g.cy === undefined || snap ? o.h : g.cy + wrap(o.h - o.turn * .22 - g.cy) * (1 - Math.exp(-dt * 4.2)); if (L.idle > 1.6 && v > 3) { const q = Math.exp(-dt * 2.6); L.yaw *= q; L.pitch *= q; }
    if (mode === 2 && !this.down) { const A = o.h + L.yaw, P = o.nose - L.pitch * .9; pos.copy(o.eye); at.set(pos.x + Math.sin(A) * Math.cos(P) * 10, pos.y + Math.sin(P) * 10 - .4, pos.z + Math.cos(A) * Math.cos(P) * 10); this.tilt = -o.bank; return 68; }
    this.wide = (this.wide || 0) + ((g.raptors.shots.length && !snap ? 1 : 0) - (this.wide || 0)) * (1 - Math.exp(-dt * 1.8)); /* a missile: further back, so you see it come */ const y = g.cy + L.yaw, d = (mode ? 1.5 : 1) * (o.t.L * .72 + 5.2 + (this.down ? 9 : 0)) + v * .03 + this.wide * 15, el = clamp(.2 + this.wide * .1 + L.pitch * .9 - this.up * .55, -1.2, 1.35), mid = o.t.roof * .75, X = Math.sin(y), Z = Math.cos(y); at.set(o.x + Math.sin(g.cy) * 2, o.y + mid + Math.sin(this.up) * 5 + .6, o.z + Math.cos(g.cy) * 2); pos.set(o.x - X * d * Math.cos(el), o.y + mid + Math.sin(el) * d + .5, o.z - Z * d * Math.cos(el)); this.tilt = -this.lean * Math.max(0, Math.cos(L.yaw)); return 58 + Math.min(17, v * .16);
  }
}
