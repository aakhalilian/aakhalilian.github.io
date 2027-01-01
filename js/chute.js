// Falling and the parachute. You always carry one: jump out of a plane or off a tower, open it, and steer it down.
// It is a wing of cloth: hands off it glides about three metres for each one it drops. Lean forward and it dives, pull both handles and it slows down.
import * as THREE from '../lib/three.js';
import { CHUTE as T } from './tuning.js';
import { LEVEL } from './sea.js';
import { groundHeight } from './world.js';
import { pipe } from './boats.js';
import { emit } from './bus.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), mix = (a, b, k) => a + (b - a) * k, G = 9.81;
// Legs, arms, knees, ankles, elbows, twist, sway, hands, lean: see POSE in gait.js
const DIVE = [.5, .42, -2.2, -2.3, .95, .85, .5, .5, -.75, -.7, 0, 0, -.42, -.12], HANG = [-.42, -.2, -2.85, -2.8, .42, .3, .35, .3, -.35, -.4, 0, 0, -.1, .02];
export class Fall {
  constructor(game) { this.g = game; this.w = game.world; this.on = null; this.t = { p: {}, quiet: true, falls: true }; this.health = 1; this.state = 'ok'; this.input = {}; this.now = [...HANG]; this.lean = this.tip = this.wide = 0; }
  // The parts that make the speed display and the wind take it for something you ride
  get forward() { return Math.hypot(this.vx, this.vy, this.vz); }
  get speed() { return this.forward; }
  get name() { return this.on === 'glide' ? 'Parachute' : 'Free fall'; }
  // The canopy: nine cells side by side on an arc, and the lines
  make() {
    const b = new this.w.Builder(), cells = 9, n = 5, half = .74, C = ['#e2562a', '#f6f1e6', '#e2562a', '#f6f1e6', '#ffc93c', '#f6f1e6', '#e2562a', '#f6f1e6', '#e2562a'].map(c => new THREE.Color(c)), prof = [[1.5, .06], [1.34, .34], [.8, .46], [0, .36], [-.8, .18], [-1.4, .02]], P = (i, j, low) => { const u = i / (cells * n), a = mix(-half, half, u), puff = Math.abs(Math.sin(u * cells * Math.PI)), r = 6.1 + (low ? 0 : prof[j][1] * (.72 + .28 * puff)) - (low ? .1 * puff : 0), w = 1 - .16 * Math.abs(a / half) ** 2; return [Math.sin(a) * r * 1.26, 1.5 + Math.cos(a) * r, prof[j][0] * w]; };
    for (let i = 0; i < cells * n; i++) for (let j = 0; j < prof.length - 1; j++) for (const low of [0, 1]) { const A = P(i, j, low), B = P(i + 1, j, low), D = P(i + 1, j + 1, low), E = P(i, j + 1, low), m = Math.sin(mix(-half, half, i / (cells * n))), q = low ? -1 : 1, c = C[(i / n) | 0].clone(); if (low) c.multiplyScalar(.72); b.quad(...(low ? [E, D, B, A] : [A, B, D, E]), [m * q, Math.sqrt(1 - m * m) * q, 0], [0, 0, 1, 1], c); }
    for (let i = 0; i < cells * n; i++) { const A = P(i, 0, 1), B = P(i + 1, 0, 1), D = P(i + 1, 0, 0), E = P(i, 0, 0); b.quad(A, B, D, E, [0, 0, 1], [0, 0, 1, 1], new THREE.Color('#3a2a26')); } // the open mouths in front
    for (let i = 0; i <= cells; i += 1.5) for (const j of [1, 3]) { const p = P(i * n, j, 1); pipe(b, [[p[0] > 0 ? .2 : -.2, 1.52, j === 1 ? .06 : -.06], p], .012, '#e9e6df', 3); }
    const m = b.mesh(this.cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide })); m.castShadow = true; this.mesh = new THREE.Group(); this.mesh.add(m); this.mesh.rotation.order = 'YXZ'; this.mesh.visible = false; this.g.scene.add(this.mesh);
  }
  start(vx, vy, vz) { const w = this.g.walker; if (!this.mesh) this.make(); Object.assign(this, { on: 'dive', vx, vy, vz, time: 0, open: 0, turn: 0, brake: 0, fast: 0, flat: 0, lean: 0, tip: 0, held: true }); this.mesh.visible = false; this.fold = 0; w.v = Math.hypot(vx, vz); this.now = [...w.now]; this.high = w.y - this.w.air.stand(w.x, w.y, w.z); }
  pull() { if (this.on !== 'dive' || this.time < .35) return false; if (this.high < T.floor) return false; const g = this.g, w = g.walker; this.on = 'glide'; this.open = 0; this.mesh.visible = true; this.h = w.h = Math.hypot(this.vx, this.vz) > 3 ? Math.atan2(this.vx, this.vz) : w.h; this.air = Math.hypot(this.vx, this.vz); g.sound.burst(.3, 700, .55); g.sound.burst(.16, 180, .35); g.shake = Math.max(g.shake, .22); return true; }
  // You step off something high: more than a jump
  watch(w) { if (this.on || w.seat) return; const high = w.y - this.w.air.stand(w.x, w.y, w.z); if (high > 6.5 && w.vy < -3) this.start(Math.sin(w.h) * w.v, w.vy, Math.cos(w.h) * w.v); }
  stop() { this.on = null; if (this.mesh) this.mesh.visible = false; const w = this.g.walker; w.root.rotation.set(0, w.h, 0); w.torso.rotation.x = 0; w.torso.position.set(0, 0, 0); }
  drive(dt, a) {
    const g = this.g, w = g.walker, air = this.w.air; this.time += dt; if (!a.act) this.held = false; const down = Math.max(a.down, a.brake, -a.y), up = Math.max(a.up, a.gas, a.y); this.high = w.y - air.stand(w.x, w.y, w.z);
    if (this.on === 'dive') {
      if (a.act && !this.held) this.pull(); const y = g.look.yaw, X = Math.sin(y) * (up - down) - Math.cos(y) * a.x, Z = Math.cos(y) * (up - down) + Math.sin(y) * a.x, m = Math.max(1, Math.hypot(X, Z)), k = 1 - Math.exp(-dt * T.drift); this.vx += (X / m * T.track - this.vx) * k; this.vz += (Z / m * T.track - this.vz) * k; this.vy -= G * (1 - Math.min(1.6, (this.vy / T.fall) ** 2) * (this.vy < 0 ? 1 : -1)) * dt;
      const go = Math.hypot(this.vx, this.vz); if (go > 2) w.h += wrap(Math.atan2(this.vx, this.vz) - w.h) * Math.min(1, dt * 3); if (this.on === 'dive' && this.high > T.floor && this.vy < -8 && this.high < -this.vy * 1.35 + 8) this.pull(); // nobody forgets it here
    } else {
      this.open = Math.min(1, this.open + dt / 1.1); const o = this.open * this.open; this.turn += (a.x * T.turn - this.turn) * (1 - Math.exp(-dt * 2.6)); this.h = wrap(this.h - this.turn * dt * o); this.brake += (down - this.brake) * (1 - Math.exp(-dt * 3.2)); this.fast += (Math.max(0, up) - this.fast) * (1 - Math.exp(-dt * 2)); const b = this.brake, f = this.fast * (1 - b);
      const go = T.go + (T.dive[0] - T.go) * f + (T.slow[0] - T.go) * b, sink = T.sink + (T.dive[1] - T.sink) * f + (T.slow[1] - T.sink) * b + Math.abs(this.turn) * 1.4, was = this.air; this.air += (go - this.air) * (1 - Math.exp(-dt * 1.1)); const flare = Math.max(0, was - this.air) / dt * .42; /* speed you brake away holds you up for a moment */ this.vy += (-Math.max(.6, sink - flare) - this.vy) * (1 - Math.exp(-dt * (1.2 + o * 3.2))); this.vx = Math.sin(this.h) * this.air; this.vz = Math.cos(this.h) * this.air; w.h = this.h;
    }
    const x = w.x, z = w.z; w.x += this.vx * dt; w.z += this.vz * dt; w.y += this.vy * dt; let nx = 0, nz = 0; this.w.col.test(w.x, w.y, w.z, .5, (i, j, d, o) => { if (o.air && w.y > 60) return; w.x += i * d; w.z += j * d; nx += i; nz += j; }); if (!nx && !nz) { const o = air.inside(w.x, w.y + 1, w.z, .3); if (o && w.y + .6 < (o.h ?? 1e9) && air.stand(w.x, w.y, w.z) < w.y - .4) { nx = x - w.x; nz = z - w.z; w.x = x; w.z = z; } }
    if (nx || nz) { const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const vn = this.vx * nx + this.vz * nz; if (vn < 0) { this.vx -= nx * vn * 1.3; this.vz -= nz * vn * 1.3; if (vn < -4 && this.time - (this.knock || -1) > .5) { this.knock = this.time; g.sound.burst(.16, 500, .16); g.jolt(Math.min(.3, -vn / 40), w.x - nx, w.y, w.z - nz, false); } if (this.on === 'glide') { this.air = Math.max(2, Math.hypot(this.vx, this.vz) * .7); const along = Math.atan2(this.vx + nx * 3, this.vz + nz * 3); this.h = wrap(this.h + wrap(along - this.h) * Math.min(1, dt * 9 + .12)); } } } // a wall turns you away
    w.v = Math.hypot(this.vx, this.vz); const y = air.stand(w.x, w.y, w.z, .8); if (w.y <= y || w.y < LEVEL && groundHeight(w.x, w.z) < LEVEL - .8) return this.land(y); this.pose(dt); air.on = null;
  }
  land(y) {
    const g = this.g, w = g.walker, hard = -this.vy, glide = this.on === 'glide', wet = y < LEVEL - .8; w.y = wet ? w.y : y; w.vy = 0; w.v = glide ? Math.min(4, this.air) : w.v * .3; w.since = 0; w.was = [...this.now]; w.up = false; w.low = -.12; this.on = null; this.fold = glide ? 1 : 0; w.torso.rotation.x = 0; w.torso.position.set(0, 0, 0); this.lean = this.tip = 0; if (wet) { w.root.rotation.set(0, w.h, 0); return; } g.look.yaw = wrap(g.look.yaw); g.sound.burst(.1 + Math.min(.2, hard * .012), 420, .2); for (let i = 0; i < 5; i++) g.puff(w.x, y + .1, w.z);
    if (glide) { this.jumps = (this.jumps || 0) + 1; emit('parachute_landed'); g.on.toast(hard < T.soft ? 'Soft landing. Zero downtime' : 'Landed. Pull S just before the ground to land softer'); } else if (hard > 9) g.jolt(clamp(hard / 45, .1, .5), w.x + Math.sin(w.h), y, w.z + Math.cos(w.h), false);
  }
  pose(dt) {
    const g = this.g, w = g.walker, N = this.now, glide = this.on === 'glide', P = glide ? HANG : DIVE, k = 1 - Math.exp(-dt * 6), t = this.time, tr = glide ? this.turn / T.turn : 0; for (let i = 0; i < 14; i++) { let v = P[i]; if (glide) { if (i === 2) v += .9 * this.brake + Math.max(0, -tr) * .8; if (i === 3) v += .9 * this.brake + Math.max(0, tr) * .8; if (i < 2) v += Math.sin(t * 1.3 + i * 2) * .06; } else if (i < 6) v += Math.sin(t * 7 + i * 1.7) * .045; N[i] += (v - N[i]) * k; }
    const flat = this.flat += ((glide ? 0 : clamp(this.time * 1.6, 0, 1)) - this.flat) * (1 - Math.exp(-dt * 4)); this.lean += (tr * .42 * (this.open || 0) - this.lean) * (1 - Math.exp(-dt * 3)); this.tip += (((glide ? this.fast * .3 - this.brake * .22 : 0) + (glide ? (1 - this.open) * Math.sin(t * 7) * .3 : 0)) - this.tip) * (1 - Math.exp(-dt * 4));
    w.me.bend = 0; w.pose(...N); w.torso.rotation.x = flat * 1.32; w.torso.position.set(0, flat * .5, -flat * .85); w.root.position.set(w.x, w.y, w.z); w.root.rotation.order = 'YXZ'; w.root.rotation.set(this.tip * .8, w.h, glide ? this.lean : clamp(0, -1, 1)); // you hang below it, and swing out in a turn
  }
  // Once a picture: the canopy over you, and after the landing it falls down behind you
  update(dt) {
    const m = this.mesh, w = this.g.walker; if (!m) return; const r = w.root.rotation;
    if (!this.on && !this.g.away && (r.x || r.z)) { const k = Math.exp(-dt * 11); r.x = Math.abs(r.x) < .004 ? 0 : r.x * k; r.z = Math.abs(r.z) < .004 ? 0 : r.z * k; } // landed in a turn: you swing upright over your feet
    if (this.on === 'glide') { const o = this.open, e = 1 - (1 - o) ** 3; m.position.set(w.x, w.y, w.z); m.rotation.set(this.tip * .8, w.h, this.lean); m.scale.set(.12 + .88 * e * (1 - this.brake * .05), mix(.55, 1, Math.min(1, o * 2.4)), .3 + .7 * e); m.visible = true; return; }
    if (this.fold > 0) { this.fold -= dt / 1.7; const k = Math.max(0, this.fold); m.scale.set(.5 + .5 * k, .04 + .96 * k * k, .7 + .3 * k); m.position.x -= Math.sin(this.h) * dt * 2.6; m.position.z -= Math.cos(this.h) * dt * 2.6; m.rotation.x = -(1 - k) * .5; m.visible = this.fold > 0; }
  }
}
