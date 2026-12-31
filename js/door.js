// Getting into a car the way people do: walk round to the nearest door, reach for the handle, pull, duck and sit down. Bikes are mounted from the side.
// The door swings with the hand (hinge.js draws it) and falls shut behind you. Getting out is shorter: you climb out while you already have control.
import * as THREE from '../lib/three.js';
import { groundHeight } from './world.js';
import { walk, pace, S as ease } from './gait.js';
import { doorway, SADDLE, PEDAL } from './models.js';
import { doored } from './hinge.js';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Behind the wheel: legs, arms, knees, ankles, elbows, turn, sway, hands, lean
const SAT = [-1.6, -1.55, -.7, -.7, .95, .9, 0, 0, -.8, -.8, 0, 0, .03, .04];
const T = new Array(14).fill(0);
// The lower the seat above the floor, the further the legs stretch out
const seated = o => { const N = [...SAT], k = 1.58 - Math.acos(clamp((o.seat - o.floor - .1) / .42, .06, .8)); N[4] = k; N[5] = k - .04; return N; };

// A limb of two parts that has to end at a point y, z from where it starts. fold: 1 bends like a knee, -1 like an elbow. Gives the angle of the first part, and of the joint
const bend = (y, z, a, b, fold) => { const d = clamp(Math.hypot(y, z), Math.abs(a - b) + .02, a + b - .003), t = Math.atan2(-z, -y), p = Math.acos((a * a + d * d - b * b) / (2 * a * d)), q = Math.acos((b * b + d * d - a * a) / (2 * b * d)); return [t - fold * p, fold * (p + q)]; };
// You on a bike: hands on the grips wherever the handlebar points, feet on the pedals or the rests. foot: how far the right foot is down on the road, 0 to 1.
// The measures of the body are those of figure.js: hip .9, knee .49, ankle .075, shoulder 1.415, elbow 1.15, palm .8
function astride(c, o, foot, N, wide) {
  const B = o.bike, L = B.lean, th = c.fork.rotation.y, wb = c.t.wb[1], dy = .9 - o.seat, dz = -o.sit, tw = clamp(th * .7, -.3, .3), cl = Math.cos(L), sl = Math.sin(L), ct = Math.cos(tw), st = Math.sin(tw), pedal = !B.rest; let out = 0;
  for (const i of [0, 1]) { // 0 right, 1 left
    const s = i ? 1 : -1, gx = s * B.grip[0], gz = B.grip[2] - wb, X = gx * Math.cos(th) + gz * Math.sin(th), Y = B.grip[1] + dy - .95, Z = gz * Math.cos(th) - gx * Math.sin(th) + wb + dz, y = Y * cl + Z * sl, z = Z * cl - Y * sl, [a, e] = bend(y + .95 - 1.415, z * ct + X * st, .265, .35, -1); N[2 + i] = a; N[8 + i] = e; out += .226 - s * (X * ct - z * st);
    const p = c.crank || 0, k = i ? 0 : foot, tip = pedal ? Math.sin(p) * s * .18 * (1 - foot) : 0, fx = mix(pedal ? .11 : B.rest[0], .27, k), fy = mix(pedal ? PEDAL.y + Math.cos(p) * PEDAL.arm * s + .09 : B.rest[1] + .075, .175, k), fz = mix(pedal ? PEDAL.z + Math.sin(p) * PEDAL.arm * s - .07 : B.rest[2], o.sit + .06, k), [A, K] = bend(fy + dy - .9, fz + dz, .41, .415, 1);
    N[i] = A; N[4 + i] = K; N[6 + i] = mix(tip, .35, k) - A - K; wide[i] = fx - .084;
  }
  N[10] = tw; N[11] = pedal ? Math.sin(c.crank || 0) * .03 * (c.effort || 0) : 0; N[12] = out / 2; N[13] = L; return N;
}

export class Door {
  constructor(game) { this.g = game; this.on = null; this.moving = new Set(); this.sit = null; this.foot = 1; this.apart = [0, 0]; }
  // Where it is on this car: how far along, how far out you stand, how high the seat is, and whether you climb over the side
spec(c) {
    const t = c.t, bike = t.bike && SADDLE[c.type], W = doorway(t), z = bike ? -.1 : t.bus ? 4.12 : t.armour ? .3 : W.a - .12;
    return { z, sit: W ? W.sit : t.bus ? 4.12 : t.armour ? -.1 : bike.hip[1] + .07 * this.foot, out: t.W / 2 + (bike ? .3 : .46), seat: bike ? bike.hip[0] - .05 * this.foot /* off the saddle, with a foot on the road */ : t.armour ? .66 : t.bus ? 1.25 : W.seat, floor: bike ? 0 : t.armour ? .52 : t.bus ? .7 : W.floor, bow: bike ? 0 : clamp(1.5 - t.roof, 0, .5), in: bike || t.armour ? 0 : t.bus ? -.62 : t.W * .2, over: t.armour ? .8 : 0, handle: bike ? 1 : clamp(t.belt || 1, .84, 1.2), bike };
  }
  // The door itself. want: 1 open, 0 shut; speed: how much of the way per second
  swing(c, side, want, speed) {
    if (c.t.bike || !want && !c.door) return; if (want && (!c.door || c.door.side !== side)) { if (!doored(c.type, side)) return; c.door = { side, a: 0, max: this.space(c, side) }; } Object.assign(c.door, { want, speed, wait: 0 }); this.moving.add(c);
  }
  // Next to a wall or another car it opens only part of the way
  space(c, side) { const W = doorway(c.t); if (!W) return 1; for (const [k, far] of [[1, 1.15], [.72, .85], [.5, .6]]) if (this.room(c, side, { out: c.t.W / 2 + far, z: W.b - (W.b - W.a) * .75 })) return k; return .36; }
  update(dt) {
    const g = this.g, w = g.walker; if (w.root.visible && !g.p.car && !g.p.boat && !g.p.plane && !g.fall.on) { let best = null, d = 8; for (const c of g.vehicles) if (!c.t.bike && c.mode !== 'off' && Math.abs(c.x - w.x) < 12) { const q = c.reach(w.x, w.z); if (q < d) { d = q; best = c; } } if (best) doored(best.type, best.t.bus ? -1 : (w.x - best.x) * Math.cos(best.h) - (w.z - best.z) * Math.sin(best.h) > 0 ? 1 : -1, true); } // its door is got ready as you come closer
    for (const c of this.moving) { const D = c.door; if (!D) { this.moving.delete(c); continue; } if (D.wait > 0) { D.wait -= dt; continue; } D.a = D.want ? Math.min(1, D.a + D.speed * dt) : Math.max(0, D.a - D.speed * dt); if (D.want && D.a >= 1 && D.then) { D.want = 0; D.wait = D.then; D.speed = 3.2; D.then = 0; } else if (!D.want && !D.a) { c.door = null; this.moving.delete(c); if (Math.hypot(c.x - g.p.x, c.z - g.p.z) < 14) g.sound.burst(c.t.bus ? .05 : .11, c.t.bus ? 1900 : 220, .26); } }
    if (this.prop) { const P = this.prop, c = P.c; if (c.mode === 'player' || c.mode === 'off' || c.dead || (P.t -= dt) < 0) this.prop = null; else if (c.mode === 'parked') c.sync(dt); } // a bike you left settles on its stand
    const c = g.p.car, bike = c?.t.bike, open = c?.t.open || bike; if (this.shown && this.shown !== c) { this.shown = this.sit = null; w.root.rotation.set(0, w.h, 0); if (c) w.root.visible = false; }
    if (c && (open || this.sit && c.door?.a >= .1) && !g.scope && (bike || g.camMode !== 2)) { // you stay in sight until the door has shut, and all the time in an open car or on a bike
      if (bike) this.foot = clamp(this.foot + (c.speed < .3 ? 4 : -4) * dt, 0, 1); const o = this.spec(c); this.shown = c; this.put(c, this.sit?.side || 1, o); if (bike) { w.torso.visible = true; w.pose(...astride(c, o, ease(0, 1, this.foot), this.wheel ||= new Array(14).fill(0), w.wide)); } else if (open) { const N = this.wheel ||= [], q = clamp(c.steer * 1.1, -.4, .4); seated(o).forEach((v, i) => N[i] = v); N[2] = -1.0 + q; N[3] = -1.0 - q; N[8] = N[9] = -.62; N[10] = -q * .25; N[12] = .02; N[13] = -.1; w.torso.visible = true; w.pose(...N); }
    } else if (this.shown) { this.shown = null; w.root.visible = false; w.root.rotation.set(0, w.h, 0); }
    if (this.sit && !c?.door) this.sit = null; if (!bike && !(this.on?.o.bike && this.on.act === 'in')) { const q = Math.exp(-dt * 7); w.wide[0] *= q; w.wide[1] *= q; } // the legs come together again
  }
  // Your place in the car or on the saddle, as the car stands: on a slope, or a bike that leans. put() also tilts you with it
  place(c, side, o) { c.root.updateMatrixWorld(true); return (this.v ||= new THREE.Vector3()).set(this.inside(c, side, o), o.seat - .9, o.sit).applyMatrix4(c.body.matrixWorld); }
  put(c, side, o) { const r = this.g.walker.root; r.position.copy(this.place(c, side, o)); r.quaternion.setFromRotationMatrix(c.body.matrixWorld); r.visible = true; }
  inside(c, side, o) { return c.t.bus ? -o.in : c.t.open ? o.in : side * o.in; } // a bus is driven from the left, whichever side you board
  at(c, l, f) { const s = Math.sin(c.h), k = Math.cos(c.h); return [c.x + s * f + k * l, c.z + k * f - s * l]; } // l: to the left of the car, f: forward
  room(c, side, o) {
    const [x, z] = this.at(c, side * o.out, o.z), y = groundHeight(x, z); if (Math.abs(y - c.y) > .9 || this.g.world.col.blocked(x, y + .6, z, .22)) return false;
    for (const v of this.g.vehicles) { if (v === c || v.mode === 'off' || Math.abs(v.x - x) > 9 || Math.abs(v.z - z) > 9) continue; const s = Math.sin(v.h), k = Math.cos(v.h), dx = x - v.x, dz = z - v.z; if (Math.abs(dx * s + dz * k) < v.t.L / 2 + .2 && Math.abs(dx * k - dz * s) < v.t.W / 2 + .2) return false; } return true;
  }
  // True if you are on your way in; false if no door can be reached, and then you are simply in
  start(c) {
    if (c.t.bike) this.foot = 1; const w = this.g.walker, o = this.spec(c), s = Math.sin(c.h), k = Math.cos(c.h), dx = w.x - c.x, dz = w.z - c.z, l = dx * k - dz * s, way = [1, -1].sort((a, b) => this.cost(a, l, c, o) - this.cost(b, l, c, o)).find(q => this.room(c, q, o)); if (!way || Math.abs(w.y - c.y) > 1.2) return false;
    doored(c.type, way); this.on = { c, o, side: way, act: 'walk', t: 0, all: 0 }; w.up = false; w.lift[0] = w.lift[1] = 0; return true;
  }
  cost(side, l, c, o) { return Math.max(0, c.t.W / 2 - side * l) + (c.t.bus ? side > 0 ? 9 : 0 : side > 0 ? 0 : .3); } // the side you are on; the driver's if you stand in front or behind. A bus has its door by the kerb
  stop() { const w = this.g.walker; if (!this.on) return; this.let(this.on.c); const a = this.on.act; this.swing(this.on.c, this.on.side, 0, 2.6); this.on = null; w.was = [...w.now]; w.since = 0; w.low = w.drop || 0; w.vy = 0; if (a !== 'walk') w.v = 0; }
  let(c) { if (c.t.bike) { c.upright = undefined; this.prop = { c, t: 1 }; } } // let go of a bike
  // One phase after the other. from: how you stood when it began
  next(act) { const w = this.g.walker; Object.assign(this.on, { act, t: 0, from: [...w.now], x: w.x, z: w.z, h: w.h, y: w.root.position.y }); }

  step(dt, a) {
    const g = this.g, w = g.walker, D = this.on, { c, o, side } = D, fast = a.run || g.police.wanted ? 1.45 : 1; D.all += dt; if (c.mode === 'off' || c.dead || c.state === 'dead' || !g.vehicles.includes(c) || Math.hypot(c.x - w.x, c.z - w.z) > c.t.L / 2 + 7) return this.stop();
    if (c.speed > .02) { const q = Math.exp(-dt * 5); c.vx *= q; c.vz *= q; c.yaw *= q; } // whoever drove it hits the brakes
    { const L = g.look; if (L.idle > .5) L.yaw += wrap(c.h - L.yaw) * Math.min(1, dt * 2.2); } // the view comes round behind the car while you get in
    const N = w.now, face = c.h - side * Math.PI / 2, s = Math.sin(c.h), k = Math.cos(c.h); w.time += dt;
    if (D.act === 'walk') {
      const dx = w.x - c.x, dz = w.z - c.z, l = dx * k - dz * s, f = dx * s + dz * k, W = c.t.W / 2 + .26, L = c.t.L / 2 + .28; let tl = side * o.out, tf = o.z, last = true;
      if (side * l < W) { last = false; if (Math.abs(f) >= L - .03) tf = f; else { const e = f + o.z >= 0 ? 1 : -1; tl = l; tf = e * (L + .12); if (Math.abs(l) < W) tl = Math.sign(l || 1) * W; } } // round the end of the car
      const [x, z] = this.at(c, tl, tf), ex = x - w.x, ez = z - w.z, d = Math.hypot(ex, ez), long = d + (last ? 0 : Math.abs(o.z - f) + .5), top = clamp(long * 2.2, 1.7, 5) * fast; w.v += (top - w.v) * Math.min(1, dt * 9); const go = Math.min(d, w.v * dt); if (d > .001) { w.x += ex / d * go; w.z += ez / d * go; }
      g.world.col.test(w.x, w.y, w.z, .24, (nx, nz, q) => { w.x += nx * q; w.z += nz * q; }); const near = last && d < .55; w.h += wrap((near ? face : Math.atan2(ex, ez)) - w.h) * Math.min(1, dt * (near ? 9 : 12)); w.y = groundHeight(w.x, w.z);
      w.st += pace(w.v, dt); w.since += dt; const P = walk(w.st, w.v, w.manner, w.time); w.land = P.land; w.feet[0] = P.zl; w.feet[1] = P.zr; for (let i = 0; i < 14; i++) N[i] += (P[i] - N[i]) * Math.min(1, dt * 18); w.drop = P.drop; w.pose(...N); w.root.position.set(w.x, w.y + w.drop, w.z); w.root.rotation.set(0, w.h, 0);
      if (D.all > 4) return this.done(); if (last && d < .06 && c.speed < .5) this.next('reach'); return;
    }
    if (o.bike) { c.upright = D.act === 'reach' ? .02 : .02 + .11 * ease(.5, 1, D.t / .5); c.sync(dt); } // pull it up straight by the handlebar first
    D.t += dt * fast; const [px, pz] = this.at(c, side * o.out, o.z); w.v = 0;
    if (D.act === 'reach') { // the hand goes to the handle, and the body leans back to pull
      const R = o.bike ? .34 : .24, e = ease(0, R, D.t), pull = o.bike ? 0 : ease(R, R + .3, D.t), P = walk(w.st, 0, w.manner, w.time), hand = side > 0 ? 1 : 0; for (let i = 0; i < 14; i++) T[i] = P[i];
      const up = Math.min(-.98, -Math.acos(clamp((1.36 - o.handle) / .58, -.4, 1))), low = clamp(1.1 - o.handle, 0, .3); T[2 + hand] = mix(up, up + .5, pull); T[8 + hand] = mix(-.1, -1.35, pull); T[3 - hand] = -.08 - pull * .15; T[13] = mix(.2 + low, -.04, pull); T[10] = (hand ? -1 : 1) * mix(.3, -.28, pull); T[hand ? 0 : 1] -= .16 * pull; T[hand ? 4 : 5] += .3 * pull;
      for (let i = 0; i < 14; i++) N[i] = mix(D.from[i], T[i], e); w.h = D.h + wrap((o.bike ? c.h - side * .5 : face + side * (.4 + .15 * pull)) - D.h) * e; w.x = mix(D.x, px, e); w.z = mix(D.z, pz, e); if (pull) { w.x += (k * side * .14 - s * .1) * pull; w.z -= (s * side * .14 + k * .1) * pull; }
      if (!D.click && D.t > R) { D.click = true; this.swing(c, side, 1, (c.t.bus ? 2.2 : 2.6) * fast); if (!o.bike) g.sound.burst(...(c.t.bus ? [.05, 2600, .4] : [.035, 1500, .16])); } w.y = groundHeight(w.x, w.z); w.drop += (0 - w.drop) * Math.min(1, dt * 12); w.pose(...N); w.root.position.set(w.x, w.y + w.drop, w.z); w.root.rotation.set(0, w.h, 0);
      if (D.t > R + (o.bike ? .02 : .32)) { g.police.theft(c); this.next('in'); } return;
    }
    // In: turn to face forward, the leg by the car first, duck under the roof and sit down. Over the side if there is no roof, or if the car is a tank
    const long = (o.over > .5 ? .72 : o.bike ? .5 : .64), u = Math.min(1, D.t / long), e = ease(.05, 1, u), duck = o.bike || o.over ? .18 : clamp(1.95 - c.t.roof, .15, .85), aim = o.bike ? astride(c, o, 1, D.aim ||= new Array(14).fill(0), this.apart) : D.aim ||= seated(o), first = side > 0 ? 0 : 1, { x: tx, y: hip, z: tz } = this.place(c, side, o);
    for (let i = 0; i < 14; i++) N[i] = mix(D.from[i], aim[i], ease(i === first || i === first + 4 ? 0 : .22, i === first || i === first + 4 ? .6 : .95, u)); N[13] += o.bow * ease(.3, 1, u) + duck * Math.sin(Math.PI * Math.min(1, u * 1.12)) ** 2; const lift = Math.sin(Math.PI * u); if (o.bike) for (const i of [0, 1]) w.wide[i] = this.apart[i] * e; if (o.over || o.bike) { N[first] -= .5 * lift; N[4 + first] += .5 * lift; }
    w.h = D.h + wrap(c.h - D.h) * ease(0, .7, u); { /* first along the car, past the post, and then in */ const dx = tx - D.x, dz = tz - D.z, l = dx * k - dz * s, f = dx * s + dz * k, L = o.bike || o.over ? e : ease(.18, 1, u), F = o.bike || o.over ? e : ease(0, .62, u); w.x = D.x + s * f * F + k * l * L; w.z = D.z + k * f * F - s * l * L; } w.y = groundHeight(w.x, w.z); w.pose(...N); w.root.position.set(w.x, mix(D.y, hip, ease(.12, 1, u)) + (o.over + (o.bike ? .1 : 0)) * lift, w.z); w.root.rotation.set(0, w.h, o.bike ? c.roll * e : 0); if (u >= 1) this.done();
  }
  done() { const { c, side } = this.on; this.on = null; c.upright = undefined; this.g.enter(c); if (c.door) { this.sit = { c, side }; this.swing(c, side, 0, 3.4); c.door.wait = .06; this.update(0); } }

  // Climbing out. You already stand next to the car and can walk on; the body follows from the seat
  out(c, side) {
    const w = this.g.walker, o = this.spec(c), P = this.place(c, side, o), x = P.x, z = P.z, N = o.bike ? astride(c, o, ease(0, 1, this.foot), new Array(14).fill(0), w.wide) : seated(o); this.let(c); this.shown = null; w.root.rotation.set(0, w.h, 0); w.now = [...N]; w.was = [...N]; if (!o.bike) w.now[13] = w.was[13] = .5; w.up = false; w.since = 0; w.slow = .5; this.sit = null; this.swing(c, side, 1, 6); if (c.door) c.door.then = .34; w.low = w.drop = 0; w.exit = { t: 0, x: x - w.x, z: z - w.z, y: P.y - w.y, over: o.over, roll: o.bike ? c.roll : 0 };
  }
}
