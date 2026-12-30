// Riding boats. Any moored boat with an open helm can be taken out: walk up, get on, and step off again next to a dock, a quay or the beach.
// A boat you leave stays where you left it. R brings it back to its own berth, and you with it.
import * as THREE from '../lib/three.js';
import { CRAFT, BRIDGE } from './tuning.js';
import { LEVEL, seaLevel } from './sea.js';
import { groundHeight } from './world.js';
import { outOfBounds } from './vehicles.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), V = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ');
const SPAN = { z: -252, w: -414, e: -374 }, EDGE = { w: -1450, e: 1200, n: -1100, s: 1050 }; // the part of the bridge that opens, and how far out you may go
// How deep the water is here, for a boat: the height of the ground, or of anything a hull cannot go through
export function bed(x, z, bridge, tall) {
  if (Math.abs(z - SPAN.z) < 13.6 && x > SPAN.w - 9.2 && x < SPAN.e + 9.2) return x < SPAN.w + .7 || x > SPAN.e - .7 || tall && Math.abs(z - SPAN.z) < 9 && bridge.a < BRIDGE.angle * .85 ? 0 : -7; return groundHeight(x, z);
}

export class Boat {
  constructor(berth, shape, world, peers) {
    this.peers = peers; this.seats = shape.seats; this.crew = null;
    const t = CRAFT[berth.kind], { L, W, helm } = shape; this.berth = berth; this.t = { ...t, L, W, quiet: true, p: { engine: t.engine } }; this.name = t.name; this.helm = helm; this.world = world; this.state = 'ok'; this.health = this.power = 1; this.input = { gas: 0, brake: 0, steer: 0, hand: false };
    this.vx = this.vz = this.yaw = this.steer = this.push = this.pitch = this.roll = this.heave = 0; this.time = berth.ph; this.eye = new THREE.Vector3(); this.mesh = new THREE.Mesh(shape.geometry, world.mat.boat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.rotation.order = 'YXZ'; world.scene.add(this.mesh);
    const r = W / 2 * .96, n = Math.max(2, Math.ceil(L / (W * .95))); this.circles = Array.from({ length: n }, (_, i) => i === n - 1 ? [L / 2 - r * .55, r * .55] : [-(L / 2 - r) + i * (L - 1.7 * r) / (n - 1), r]); // from stern to bow, and the bow is narrow
    this.x = berth.x; this.z = berth.z; this.h = berth.yaw ?? berth.a; this.settle(0);
  }
  // So that the street's ears take it for a vehicle
  get root() { return this.mesh; }
  get mode() { return 'boat'; }
  get speed() { return Math.hypot(this.vx, this.vz); }
  get forward() { return this.vx * Math.sin(this.h) + this.vz * Math.cos(this.h); }
  // Is there room for it here? Gives the way out, or null when it is free
  hits(x, z, h) {
    const w = this.world, s = Math.sin(h), c = Math.cos(h), low = LEVEL - this.t.draft; let nx = 0, nz = 0, arm = 0, n = 0; this.by = null; const others = this.peers.filter(q => q !== this && !q.berth.wall && Math.abs(q.x - x) < 22 && Math.abs(q.z - z) < 22 && Math.hypot(q.x - x, q.z - z) < (q.t.L + this.t.L) / 2 + 1); for (const [o, r] of this.circles) {
      const X = x + s * o, Z = z + c * o; let ax = 0, az = 0; for (let k = 0; k < 8; k++) { const a = h + k * Math.PI / 4, i = Math.sin(a), j = Math.cos(a); if (bed(X + i * r, Z + j * r, w.bridge, this.t.tall) > low) { ax -= i; az -= j; } } if (ax || az) { nx += ax; nz += az; arm += o; n++; }
      w.col.test(X, LEVEL + .3, Z, r, (i, j, d, q) => { if (q.air) return; nx += i; nz += j; arm += o; n++; }); for (const q of others) { const a = Math.sin(q.h), b = Math.cos(q.h); for (const [e, m] of q.circles) { const i = X - q.x - a * e, j = Z - q.z - b * e, d = Math.hypot(i, j) || 1; if (d < r + m) { nx += i / d; nz += j / d; arm += o; n++; this.by = q; } } } const b = w.bridge.boat; if (b) { const p = b.m.position; for (const q of [-4, 0, 4]) { const i = X - p.x, j = Z - (p.z + q), d = Math.hypot(i, j) || 1; if (d < r + 1.9) { nx += i / d; nz += j / d; arm += o; n++; } } }
    } if (!n) return null; const l = Math.hypot(nx, nz) || 1; return { nx: nx / l, nz: nz / l, arm: arm / n };
  }
  drive(dt, bump) {
    const t = this.t, I = this.input, s = Math.sin(this.h), c = Math.cos(this.h), f = this.forward, side = this.vz * s - this.vx * c, q = Math.abs(f) / t.top; this.time += dt;
    this.steer += (I.steer - this.steer) * Math.min(1, dt * t.hands); let to = I.gas; if (I.brake) to = f > 1 ? -1.1 : -.5; this.push += (to - this.push) * Math.min(1, dt * t.throttle);
    // The water holds it back more the faster it goes, sideways most of all. Hold the drift key and it lets go
    let a = this.push * t.pow * (I.hand ? .7 : 1) - Math.sign(f) * t.pow * q * (.35 + .65 * q); if (!I.gas && !I.brake) a -= f * .16; const S = side * Math.exp(-dt * t.grip * (I.hand ? .4 : 1) * (.6 + q)), F = f + a * dt + Math.sign(f) * Math.max(0, Math.hypot(f, side) - Math.hypot(f, S)) * .55 /* turning costs speed, but not all of it */, bite = clamp(f / (t.top * .22), -1, 1) * (1 - q * .38) + Math.max(0, this.push) * .3; // side: to the right
    this.yaw += (-this.steer * t.turn * bite * (I.hand ? 1.35 : 1) - this.yaw) * (1 - Math.exp(-dt * t.answer)); this.vx = s * F - c * S; this.vz = c * F + s * S; const over = (v, lo, hi) => v < lo ? lo - v : v > hi ? hi - v : 0, ox = over(this.x, EDGE.w, EDGE.e), oz = over(this.z, EDGE.n, EDGE.s); this.lost = !!(ox || oz); const back = (v, o) => !o || v * Math.sign(o) > 2 ? v : v * (v * o < 0 ? Math.exp(-dt * 2.5) : 1) + clamp(o, -12, 12) * dt; /* a current, stronger than any engine here, that lets go once you are on your way back */ this.vx = back(this.vx, ox); this.vz = back(this.vz, oz);
    const x = this.x + this.vx * dt, z = this.z + this.vz * dt, h = wrap(this.h + this.yaw * dt), hit = this.hits(x, z, h); const by = this.by; if (!hit) { this.x = x; this.z = z; this.h = h; } else {
      const { nx, nz, arm } = hit, vn = this.vx * nx + this.vz * nz; if (vn < 0) { if (by) { const m = clamp(t.L * t.W / (by.t.L * by.t.W), .05, 1.2) * -vn * .55; by.vx -= nx * m; by.vz -= nz * m; } this.vx -= nx * vn * 1.25; this.vz -= nz * vn * 1.25; const w = (nx * c - nz * s) * arm; this.yaw = clamp(this.yaw * -.2 + -vn * w * .5 / t.L, -.7, .7); if (vn < -1.5) bump(-vn, this.x - nx * t.W * .5 + s * arm, this.z - nz * t.W * .5 + c * arm); } else this.yaw *= .5;
      // It was free where it was, so slide along whatever is there. If something moved into it, get out of the way
      const X = this.x + this.vx * dt + nx * .02, Z = this.z + this.vz * dt + nz * .02; if (!this.hits(X, Z, this.h)) { this.x = X; this.z = Z; } else if (this.hits(this.x, this.z, this.h)) { this.x += nx * .05; this.z += nz * .05; } else if (!this.hits(this.x + nx * .06, this.z + nz * .06, this.h)) { this.x += nx * .06; this.z += nz * .06; }
    }
    // Bow up when it gets going, flatter again once it planes, and it leans into a turn
    const hump = q * Math.exp(1 - q * 2.2), want = -t.lift * (hump * .75 + this.push * .45 * (1 - q * .6)); this.pitch += (want - this.pitch) * Math.min(1, dt * 2.6); this.roll += (clamp(-this.yaw * f * t.lean, -.3, .3) - this.roll) * Math.min(1, dt * 3.4); this.heave += (t.rise * sat(q * 1.3) - this.heave) * Math.min(1, dt * 2);
  }
  // Put it on the water as it is now
  settle(dt) {
    const s = Math.sin(this.h), c = Math.cos(this.h), k = this.t.L * .36, t = this.time, q = Math.min(1, this.speed / this.t.top), W = this.t.W * .4, a = seaLevel(this.x + s * k, this.z + c * k), b = seaLevel(this.x - s * k, this.z - c * k), m = seaLevel(this.x, this.z), l = seaLevel(this.x + c * W, this.z - s * W), r = seaLevel(this.x - c * W, this.z + s * W), e = 1 - Math.exp(-dt * 5) || 1;
    this.wy = (this.wy ?? m) + ((a + b + m) / 3 - (this.wy ?? m)) * e; this.wp = (this.wp || 0) + (Math.atan2(b - a, k * 2) - (this.wp || 0)) * e; this.wr = (this.wr || 0) + (Math.atan2(l - r, W * 2) * .7 - (this.wr || 0)) * e; const small = 6 / this.t.L; this.y = this.wy + this.heave + Math.sin(t * .9) * .04 + Math.abs(Math.sin(t * 5.3) * Math.sin(t * 1.7)) * q * q * .09 * small;
    this.mesh.position.set(this.x, this.y, this.z); this.mesh.rotation.set(this.pitch + this.wp + Math.sin(t * .7) * .008 + Math.sin(t * 5.3 + 1) * q * q * .012 * small, this.h, this.roll + this.wr + Math.sin(t * .8 + 1) * .014 * small); this.mesh.updateMatrixWorld();
  }
}
const sat = v => clamp(v, 0, 1);

export class Helm {
  constructor(game) { this.g = game; this.w = game.world; this.out = []; this.shapes = new Map(); this.said = -99; }
  // What a boat looks like, and where its wheel and its seats are. rough: the plain one will do
  shape(b, rough) {
    const k = b.kind + b.k + (rough ? '-' : ''); let s = this.shapes.get(k); if (s) return s; const f = this.w.fleets.find(f => f.l[0].kind === b.kind && f.l[0].k === b.k), geometry = (rough ? f?.far : f?.near)?.geometry || this.w.boatShape(b, !rough); s = { geometry, ...geometry.userData }; this.shapes.set(k, s); return s;
  }
  fit(b) { const o = b.boat = new Boat(b, this.shape(b, true), this.w, this.out); o.shape = 'far'; this.out.push(o); return o; }
  detail(o, fine) { o.mesh.geometry = this.shape(o.berth, !fine).geometry; o.shape = fine ? 'near' : 'far'; }
  // The boat you could reach from here, moored or left somewhere: { b, d }
  near(x, z, far = 2.6, L = 0) {
    let best = null; for (const b of this.w.boatList) { if (b === this.g.p.boat?.berth || Math.abs(b.x - x) > 16 + L || Math.abs(b.z - z) > 16 + L) continue; const s = Math.sin(b.a), c = Math.cos(b.a), dx = x - b.x, dz = z - b.z, z0 = -b.L / 2 - (b.back || 0), l = Math.max(0, Math.abs(dx * c - dz * s) - b.W / 2), q = dx * s + dz * c, d = Math.hypot(l, Math.max(0, z0 - q, q - b.L / 2)); if (d < far && (!best || d < best.d)) best = { b, d }; } return best;
  }
  board(b) {
    const g = this.g, p = g.p, had = p.boat, c = b.boat?.crew; if (g.sinking) return; if (CRAFT[b.kind].work) return g.on.toast('Working boat: you have no write access'); if (had) this.off(null); if (c) { b.boat.crew = null; if (had) g.afloat.swapped(c, had); else c.boat = null; } if (b.wall) this.w.col.remove(b.wall); b.wall = null; let o = b.boat; if (!o) { o = b.boat = new Boat(b, this.shape(b), this.w, this.out); this.w.unmoor(b); this.out.push(o); }
    for (const q of [...this.out]) if (q !== o && !q.crew && Math.hypot(q.x - o.x, q.z - o.z) > 260) this.home(q); // boats forgotten far away find their own way back
    this.detail(o, true); p.boat = o; o.vx = o.vz = o.yaw = o.push = 0; g.walker.v = g.walker.vy = 0; g.walker.laptop.hide(); g.look.yaw = g.look.pitch = 0; g.look.idle = 9; g.cy = o.h; g.blend = .3; g.keys.clear(); g.sound.burst(.06, 420, .2); g.on.car(o.name); if (had) g.on.toast(c ? `Swap merged. You have the ${o.name}.` : `Checked out the ${o.name}`); this.w.sea.wake.length = 0; this.steady(0);
  }
  // Another boat right next to yours, slow enough to step across: { b, d }
  alongside() {
    const o = this.g.p.boat; if (!o || o.speed > 5) return null; const s = Math.sin(o.h), c = Math.cos(o.h); let best = null; for (const [f, r] of o.circles) { const q = this.near(o.x + s * f, o.z + c * f, r + 3.4, 4); if (q && !CRAFT[q.b.kind].work && (!best || q.d - r < best.d) && Math.hypot((q.b.boat?.vx || 0) - o.vx, (q.b.boat?.vz || 0) - o.vz) < 5) best = { b: q.b, d: q.d - r }; } return best;
  }
  // Somewhere to stand next to the boat: a dock, a quay or shallow water. The closest one
  landing(o) {
    const s = Math.sin(o.h), c = Math.cos(o.h), L = o.t.L / 2, W = o.t.W / 2; for (const far of [.55, 1.1, 1.8, 2.6, 3.4]) {
      let best = null; const spot = (l, f) => { const x = o.x + c * l + s * f, z = o.z - s * l + c * f, y = groundHeight(x, z); if (y < LEVEL - .32 || y > LEVEL + 3.2 || outOfBounds(x, y, z) || Math.abs(z - SPAN.z) < 14 && x < -300 && x > -460 || this.w.col.blocked(x, y + .5, z, .32)) return; const d = Math.hypot(l - o.helm[0], f - o.helm[2]) + Math.max(0, LEVEL - y) * 25; if (!best || d < best.d) best = { x, y, z, d }; };
      for (let f = -L - far; f <= L + far; f += .7) { spot(W + far, f); spot(-W - far, f); } for (let l = -W; l <= W; l += .7) { spot(l, -L - far - (o.berth.back || 0)); spot(l, L + far); } if (best) return best;
    } return null;
  }
  step() {
    const g = this.g, o = g.p.boat; if (o.speed > 2.5) return g.on.toast('Slow down to step off'); const q = this.landing(o); if (!q) { const n = this.alongside(); if (n) return this.board(n.b); } if (!q) return g.on.toast('Get next to a dock, a quay or the beach to step off'); this.off(q); g.sound.burst(.05, 500, .12);
  }
  off(q) {
    const g = this.g, o = g.p.boat, w = g.walker, b = o.berth; o.vx = o.vz = o.yaw = o.push = o.steer = o.pitch = o.roll = o.heave = 0; Object.assign(o.input, { gas: 0, brake: 0, steer: 0, hand: false }); o.settle(0); Object.assign(b, { x: o.x, z: o.z, a: o.h }); b.wall = this.w.wall(b);
    g.p.boat = null; w.root.rotation.set(0, 0, 0); w.torso.visible = true; w.v = w.vy = 0; if (q) { Object.assign(w, { x: q.x, y: q.y, z: q.z, h: Math.atan2(q.x - o.x, q.z - o.z) }); } g.look.yaw = wrap(g.cy + g.look.yaw); g.look.pitch = .1; g.look.idle = 0; g.keys.clear(); g.sound.horn(false);
  }
  // Back to its own berth
  home(o) {
    const b = o.berth; if (b.roam) { if (b.wall) this.w.col.remove(b.wall); b.wall = null; this.w.scene.remove(o.mesh); this.out.splice(this.out.indexOf(o), 1); this.w.boatList.splice(this.w.boatList.indexOf(b), 1); return; } /* it has no berth: its skipper picks it up */ for (const q of [...this.out]) if (q !== o && !q.crew && q !== this.g.p.boat && Math.hypot(q.x - b.home.x, q.z - b.home.z) < (q.t.L + o.t.L) / 2) { this.out.splice(this.out.indexOf(o), 1); this.home(q); this.out.push(o); } // somebody else is in it: that one goes home as well
    if (b.wall) this.w.col.remove(b.wall); this.w.scene.remove(o.mesh); this.out.splice(this.out.indexOf(o), 1); b.boat = null; Object.assign(b, b.home); this.w.moorAgain(b);
  }
  // R, or anything else that takes you away: the boat goes back, and you stand on the dock beside it
  recall(msg) {
    const g = this.g, o = g.p.boat; if (!o) return; if (o.berth.roam) { this.off(null); this.home(o); return msg && g.ashore('Boat rolled back to its owner'); } this.off(null); const H = o.berth.home; Object.assign(o, { x: H.x, z: H.z, h: H.a }); const q = this.landing(o); this.home(o); if (!msg) return; if (!q) return g.ashore(msg); g.placeAt(q.x, q.z, Math.atan2(H.x - q.x, H.z - q.z), msg); g.look.yaw = g.walker.h;
  }
  // The one at the wheel moves with the boat
  steady(dt) {
    const o = this.g.p.boat, w = this.g.walker, [x, y, z, sit] = o.helm, t = o.steer * .22, b = Math.sin(o.time * 1.4) * .02; o.settle(dt); V.set(x, y, z + (sit ? .06 : 0)).applyMatrix4(o.mesh.matrixWorld); w.x = V.x; w.y = V.y; w.z = V.z; w.h = o.h; w.me.bend = 0;
    w.root.position.copy(V.set(x, y - (sit ? .33 : 0), z + (sit ? .06 : 0)).applyMatrix4(o.mesh.matrixWorld)); w.root.quaternion.setFromEuler(E.set(o.mesh.rotation.x, o.h, o.mesh.rotation.z, 'YXZ')); w.torso.rotation.x = 0; w.torso.position.y = 0; const A = sit ? -.62 : -.5, k = sit ? -.62 : -.95; w.pose(...(sit ? [-1.5, -1.46, A + t + b, A - t - b, 1.42, 1.38] : [-.07, .09, A + t + b, A - t - b, .06, .1]), 0, 0, k, k, 0, 0, sit ? .03 : .06);
    o.eye.set(x, y + (sit ? 1.5 : 1.7), z + .16).applyMatrix4(o.mesh.matrixWorld);
  }
  drive(dt, a, still) {
    const g = this.g, o = g.p.boat; Object.assign(o.input, still ? { gas: 0, brake: 0, steer: 0, hand: false } : { gas: Math.max(a.up, a.gas), brake: Math.max(a.down, a.brake), steer: a.x, hand: a.act });
    o.drive(dt, (v, x, z) => { const k = clamp((v - 1) / 16, 0, 1); if (o.time - (o.knock || -1) < .35) return; o.knock = o.time; g.sound.crash(k * .7 + .04); g.jolt(k * .8, x, o.y + .5, z, false); for (let i = 0; i < 4 + k * 20; i++) g.puff(x, LEVEL + .1, z, i % 3 ? 6 : 2); }); this.steady(dt); if (o.lost && g.time - this.said > 9) { this.said = g.time; g.on.toast('End of the map. Everything past here is null.'); }
  }
  // Once a picture: boats you left somewhere rock gently, and the one you ride throws up water
  update(dt) {
    const g = this.g, o = g.p.boat, sea = this.w.sea; for (const q of this.out) if (q !== o && !q.crew && Math.hypot(q.x - g.p.x, q.z - g.p.z) < 260) { q.time += dt; q.settle(dt); }
    if (!o) return sea.trail(null); const s = Math.sin(o.h), c = Math.cos(o.h), v = o.speed, L = o.t.L, W = o.t.W, f = o.forward; sea.trail(o.x - s * L * .46, o.z - c * L * .46, sat(v / 7) * sat(.35 + W / 5), W);
    const drop = (l, f, up, k) => { g.puff(o.x + c * l + s * f, LEVEL + .12, o.z - s * l + c * f, 6); const d = g.pd[g.pi]; d.vx += c * l * k * .5 + o.vx * .55; d.vz += -s * l * k * .5 + o.vz * .55; d.vy += up; d.s *= 1.5; }; if (f > 4) for (let n = dt * Math.min(f, 22) * 3.2; n > Math.random(); n--) { const e = Math.random() < .5 ? 1 : -1; drop(e * W * (.3 + Math.random() * .16), L * (.12 + Math.random() * .2), f * .05, 2.4); if (o.t.planes) drop((Math.random() - .5) * W * .6, -L * .5 - .3, f * .09, .4); }
    if (v > 5 && (this.slap = (this.slap || 0) - dt) < 0) { this.slap = .25 + Math.random() * .7; g.sound.burst(Math.min(.05, v * .0022), 700, .28); }
  }
  // The bridge asks: is a boat that needs it open on its way?
  hails(z0, call) { const o = this.g.p.boat; if (!o?.t.tall || Math.abs(o.x + 394) > 60) return false; const d = Math.abs(o.z - z0), closer = (z0 - o.z) * o.vz > .3 || (z0 - o.z) * Math.cos(o.h) > 0; return d < 24 + o.t.L / 2 || d < call && closer; }
}
