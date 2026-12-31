// Everything at the airport that moves: planes that land, taxi and leave again, baggage trains, a mobile lounge, travellers with suitcases, crews in orange, and the radar.
// The buildings are in airport.js. All parked planes are in world.planes, each with its kind, place and mesh.
import * as THREE from '../lib/three.js';
import { AIRPORT as T } from './tuning.js';
import { plane, SHAPES } from './planes.js';
import { RUN, TAXI, UP, HALL, PIER } from './airport.js';
import { someone } from './figure.js';
import { walk, pace, attend, gesture } from './gait.js';
import { flee, back } from './bodies.js';

const R = Math.random, PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), pick = a => a[(R() * a.length) | 0], GONE = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(0, -9999, 0), O = new THREE.Object3D();
const REST = [-1.5, -1.46, -.12, -.08, 1.42, 1.38, 0, 0, -.98, -1.02, 0, 0, 0, .02], CALLS = ['Passenger Undefined, please report to gate NaN', 'Flight FRI 500 to Production is cancelled. We do not deploy on Fridays', 'Unattended packages will be deprecated', 'Now boarding groups zero to n minus one', 'The white zone is for loading only. The other zone is for lazy loading', 'Would the owner of the infinite loop please return to baggage claim'];
// A line with round corners, as a point every metre: { p: [x, z, direction], L }
function path(P, closed = false) {
  const c = new THREE.CurvePath(), v = p => new THREE.Vector2(p[0], p[1]), n = P.length, r = 14, cut = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (b[0] - a[0]) * Math.min(d, l * .45) / l, a[1] + (b[1] - a[1]) * Math.min(d, l * .45) / l]; }; let from = closed ? cut(P[0], P[1], r) : P[0];
  for (let i = 1; i < (closed ? n + 1 : n); i++) { const a = P[i % n], z = P[(i + 1) % n]; if (!closed && i === n - 1) { c.add(new THREE.LineCurve(v(from), v(a))); break; } const p = cut(a, P[(i - 1 + n) % n], r), q = cut(a, z, r); c.add(new THREE.LineCurve(v(from), v(p))); c.add(new THREE.QuadraticBezierCurve(v(p), v(a), v(q))); from = q; }
  const L = c.getLength(), m = Math.round(L), pts = c.getSpacedPoints(m); return { L, closed, p: pts.map((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(m, i + 1)]; return [q.x, q.y, Math.atan2(b.x - a.x, b.y - a.y)]; }) };
}
function follow(o, W, s) { if (W.closed) s = (s % W.L + W.L) % W.L; const k = clamp(s / W.L, 0, 1) * (W.p.length - 1), i = Math.min(W.p.length - 2, k | 0), f = k - i, a = W.p[i], b = W.p[i + 1]; o.x = a[0] + (b[0] - a[0]) * f; o.z = a[1] + (b[1] - a[1]) * f; o.h = a[2] + wrap(b[2] - a[2]) * f; return o; }

const LEAVE = path([[RUN.x, -150], [RUN.x, -200], [TAXI, -200], [TAXI, 464], [702, 464]]), ENTER = path([[702, 464], [RUN.x, 464], [RUN.x, 430]]);
export class Airfield {
  constructor(game) {
    this.g = game; this.w = game.world; this.time = 0; this.shapes = new Map(); this.todo = [...this.w.planes]; this.wait = 1.5; this.pa = 6; this.people(); this.vehicles(); const { uDry, uDryY } = game.sky.rainU; uDry.value[0].set(381, 447, -42, 114); uDryY.value[0].set(16.2, 419, .08); uDry.value[1].set(PIER.x0, PIER.x1, 24.5, 47.5); uDryY.value[1].set(10.5, 0, 0);
    this.flights = [['twin', 'release'], ['hopper', 'hopper']].map(([kind, livery], i) => ({ kind, livery, S: SHAPES[kind], x: 0, y: -99, z: 0, h: PI, v: 0, pitch: 0, bank: 0, s: 0, t: 0, power: 0, state: i ? 'away' : 'taxi' })); Object.assign(this.flights[0], { s: 260, v: T.taxi }); this.flights[1].t = 8;
    const m = new THREE.Points(this.w.fieldDots, this.dotMat = new THREE.PointsMaterial({ size: 3, fog: false, vertexColors: true, map: this.w.glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; this.dots = m; game.scene.add(m);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(36).fill(-999), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array([0, 0, 0].flatMap(() => [2.6, .2, .1, .2, 2.4, .5, 3, 3, 3, 3, 3, 2.6])), 3)); this.nav = new THREE.Points(g, new THREE.PointsMaterial({ size: 2, vertexColors: true, map: this.w.glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.nav.frustumCulled = false; game.scene.add(this.nav);
    const [rx, rz] = this.w.radar, b = new this.w.Builder(); b.box(0, 0, 0, .5, 1, .5, '#8d959c'); for (let i = -4; i <= 4; i++) { const a = i * .11; b.box(i * .82, 1, .06 * i * i, .8, 2.2, .14, i % 2 ? '#e8e6df' : '#d6d4cc'); void a; } b.box(0, 1.9, 1.8, .16, .16, 3, '#8d959c'); this.dish = b.mesh(this.w.mat.roof); this.dish.position.set(rx, 13.5, rz); game.scene.add(this.dish);
  }
  /* ---------- planes ---------- */
  // Every kind in every paint is made once. That takes a moment, so it happens one by one while you play
  shape(kind, livery, wheels = true) { const k = kind + livery + (wheels ? '' : '-'); let s = this.shapes.get(k); if (!s) { const b = new this.w.Builder(), t = new this.w.Builder(); plane(b, t, kind, livery, x => this.w.letter(x), wheels); s = [b.mesh(this.w.mat.boat).geometry]; this.w.pack(s[0], true); if (t.i.length) s.push(t.mesh(this.w.mat.print).geometry); this.shapes.set(k, s); } const g = new THREE.Group(), m = new THREE.Mesh(s[0], this.w.mat.boat); m.castShadow = m.receiveShadow = true; g.add(m); if (s[1]) g.add(new THREE.Mesh(s[1], this.w.mat.print)); g.rotation.order = 'YXZ'; return g; }
  raise(p) { p.mesh = this.shape(p.kind, p.livery); p.mesh.position.set(p.x, 0, p.z); p.mesh.rotation.y = p.a; p.mesh.updateMatrixWorld(); p.mesh.matrixAutoUpdate = false; this.g.scene.add(p.mesh); }
  grow(dt) { if (!this.todo.length || (this.wait -= dt) > 0) return; const p = this.g.p; let k = 0, bd = 1e9; this.todo.forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; k = i; } }); this.raise(this.todo.splice(k, 1)[0]); this.wait = bd < 500 ? .05 : .4; }
  fly(f, o, dt) {
    const g = this.g, p = g.p, go = s => { f.state = s; f.t = 0; f.s = 0; }, near = (v, want, up, down) => v + clamp(want - v, -down * dt, up * dt); f.t += f.state === 'away' ? -dt : dt; let pitch = 0, bank = 0, power = .12;
    // Whoever is in front of a taxiing plane is waited for
    const ahead = () => { const dx = p.x - f.x, dz = p.z - f.z, a = dx * Math.sin(f.h) + dz * Math.cos(f.h), l = Math.abs(dx * Math.cos(f.h) - dz * Math.sin(f.h)); return !g.away && p.y < 4 && a > 0 && a < f.S.L / 2 + 24 && l < f.S.w + 5; };
    if (f.state === 'away') { f.y = -99; if (f.t <= 0 && !['enter', 'takeoff'].includes(o.state)) { go('final'); Object.assign(f, { x: RUN.x, z: T.from, h: PI, v: T.land }); } power = 0; }
    else if (f.state === 'final') { f.z -= f.v * dt; f.x = RUN.x; const up = (f.z - T.touch) * .052; f.y = Math.max(0, up < 6 ? up * .5 + up * up / 12 : up); pitch = up < 14 ? .075 : .035; power = .45; if (f.z <= T.touch) { f.y = 0; go('roll'); if (Math.hypot(p.x - f.x, p.z - f.z) < 500) g.sound.burst(.16, 1900, .35, 'bandpass'); for (let i = 0; i < 12; i++) g.puff(f.x + (i % 2 ? 1 : -1) * 2.8, .3, f.z); } }
    else if (f.state === 'roll') { f.v = Math.max(T.taxi, f.v - (T.land ** 2 - T.taxi ** 2) / 2 / (T.touch + 140) * dt); f.z -= f.v * dt; f.y = 0; pitch = Math.max(0, .075 - f.t * .04); power = f.t < 9 ? .75 : .2; /* the engines blow forwards to stop it */ if (f.z <= -150) go('taxi'); }
    else if (f.state === 'taxi') { const left = LEAVE.L - f.s; f.v = near(f.v, ahead() ? 0 : Math.min(T.taxi, 1.2 + left * .2), 1.2, 4); f.s += f.v * dt; follow(f, LEAVE, f.s); f.y = 0; if (left < .6) { f.v = 0; go('hold'); } }
    else if (f.state === 'hold') { f.v = 0; if (f.t > 5 && !['final', 'roll', 'takeoff', 'enter'].includes(o.state) && !ahead()) go('enter'); }
    else if (f.state === 'enter') { f.v = near(f.v, ahead() ? 0 : 6, 1, 4); f.s += f.v * dt; follow(f, ENTER, f.s); power = .2; if (f.s >= ENTER.L - .5) go('takeoff'); }
    else if (f.state === 'takeoff') {
      power = clamp(f.t / 3, .2, 1); if (f.t > 2.5) f.v += 3.7 * dt; f.h += wrap((f.y > 45 ? 1.9 : PI) - f.h) * Math.min(1, dt * .22); f.x += Math.sin(f.h) * f.v * dt; f.z += Math.cos(f.h) * f.v * dt; f.v = Math.min(f.v, 92); if (f.v > T.lift) { pitch = .2; f.up = Math.min(11, (f.up || 0) + 3 * dt); f.y += f.up * dt; } if (f.y > 45) bank = .32 * Math.min(1, Math.abs(wrap(1.9 - f.h)) * 2); if (Math.hypot(f.x - RUN.x, f.z) > 2700) { f.up = 0; go('away'); f.t = 14 + R() * 20; }
    }
    f.pitch += (pitch - f.pitch) * Math.min(1, dt * 1.4); f.bank += (bank - f.bank) * Math.min(1, dt); f.power += (power - f.power) * Math.min(1, dt * 1.5);
    const on = f.state !== 'away'; if (on && !f.mesh && !this.todo.length) { f.mesh = this.shape(f.kind, f.livery); g.scene.add(f.mesh); } if (!f.mesh) return; f.mesh.visible = on; f.mesh.position.set(f.x, f.y, f.z); f.mesh.rotation.set(-f.pitch, f.h, f.bank); if (on && f.y < 3) this.push(f, f.S.w * 2, f.S.L * .94, f.v);
  }
  // Something big comes through: you are moved out of its way, and a car feels it
  push(o, W, L, v) {
    const g = this.g, p = g.p, m = p.car || (g.away ? null : g.walker); if (!m || m.y > 4.5) return; const s = Math.sin(o.h), c = Math.cos(o.h), dx = m.x - o.x, dz = m.z - o.z, f = dx * s + dz * c, l = dx * c - dz * s, r = p.car ? 1.2 : .4, side = W / 2 + r - Math.abs(l), end = L / 2 + r - Math.abs(f); if (side <= 0 || end <= 0) return;
    const [nx, nz, d] = side < end ? [c * Math.sign(l || 1), -s * Math.sign(l || 1), side] : [s * Math.sign(f), c * Math.sign(f), end]; m.x += nx * d; m.z += nz * d; if (!p.car) return; const hit = -(m.vx - s * v) * nx - (m.vz - c * v) * nz; if (hit > 0) { m.vx += nx * hit * 1.2; m.vz += nz * hit * 1.2; if (hit > 5) { const k = clamp((hit - 3) / 26, 0, 1); m.dent(m.x - nx * r, m.z - nz * r, k); m.harm(k); g.jolt(k, m.x - nx * r, m.y + .7, m.z - nz * r); g.sound.crash(k); } }
  }

  /* ---------- vehicles ---------- */
  unit(kind, h = 0) { const w = this.w, keep = [w.B, w.D], set = () => new Proxy({}, { get: (o, k) => o[k] ||= new w.Builder() }), B = w.B = set(), D = w.D = set(), g = new THREE.Group(); w.drawServe(kind, h); [w.B, w.D] = keep; for (const o of [B, D]) for (const k in o) if (o[k].i.length) g.add(o[k].mesh(w.mat[k])); this.g.scene.add(g); return g; }
  vehicles() {
    const loop = (x0, x1, z0, z1) => path([[(x0 + x1) / 2, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], true), add = (W, v, s, parts) => ({ W, v, s, now: v, parts: parts.map(([kind, back, width, long]) => ({ m: this.unit(kind), back, width, long, x: 0, z: 0, h: 0 })) }), train = [['tug', 0, 2.4, 5], ['carts', 8.6, 1.8, 9.4]];
    this.movers = [add(loop(602, 629, -64, 100), 6.5, 20, train), add(loop(464, 597, -106, -66), 6, 150, train), add(loop(464, 626, 139, 168), 4.5, 60, [['lounge', 0, 4.8, 16]])];
  }
  drive(m, dt) { const p = this.g.p, a = m.parts[0], dx = p.x - a.x, dz = p.z - a.z, f = dx * Math.sin(a.h) + dz * Math.cos(a.h), l = Math.abs(dx * Math.cos(a.h) - dz * Math.sin(a.h)), stop = (!this.g.away || p.plane) && p.y < 3 && f > 0 && f < a.long / 2 + 9 && l < a.width / 2 + 1.6; m.now += clamp((stop ? 0 : m.v) - m.now, -7 * dt, 2 * dt); m.s += m.now * dt; for (const q of m.parts) { follow(q, m.W, m.s - q.back); q.m.position.set(q.x, 0, q.z); q.m.rotation.y = q.h; if (dx * dx + dz * dz < 1600) this.push(q, q.width, q.long, m.now); } }

  /* ---------- people ---------- */
  people() {
    this.p = []; const add = o => { const q = { ...someone(), v: 0, st: R() * 9, stay: R() * 8, d: R() < .5 ? 1 : -1, on: true, yaw: null, h: 0, y: 0, hop: 0, bag: false, group: 'trip', order: this.p.length * .618 % 1, ...o }; q.y0 = q.y; this.p.push(q); return q; };
    const lane = (n, x0, x1, a, b, y, bag = .7) => { for (let i = 0; i < n; i++) add({ x: x0 + R() * (x1 - x0), z: a + R() * (b - a), a, b, x0, x1, y, bag: R() < bag, go: true }); }; lane(9, 413, 416, -32, 104, UP); lane(6, 398.6, 402.6, -8, 68, UP); lane(8, 390.8, 394.6, -33, 105, UP); lane(4, 360.4, 362.6, -34, 10, 0); lane(4, 360.4, 362.6, 62, 105, 0); for (let i = 0; i < 6; i++) add({ x: 452 + R() * 130, z: 34.2 + R() * 3.6, a: 446, b: 590, z0: 34, z1: 38, y: UP, bag: R() < .7, go: true, across: true });
    [-28, -22, -16, -10, -4, 76, 82, 88, 94, 100].forEach((z, i) => { add({ x: 428.4, z, h: -PI / 2, y: UP, group: 'desk' }); for (let k = 0, n = i * 7 % 4; k < n; k++) add({ x: 425.2 - k * 1.4, z: z + (R() - .5) * .5, h: PI / 2 + (R() - .5) * .4, y: UP, bag: true }); });
    for (let i = 0; i < 12; i++) { const z = i < 6 ? -30 + i * 6.6 : 62 + (i - 6) * 7; add({ x: 366.6 + R() * 2.6, z: z + R() * 3, h: -PI / 2 + (R() - .5) * .9, y: 0, bag: R() < .8 }); }
    for (const b of this.w.seats) if (b.kind === 'bench' && b.y === UP) for (const l of [-.45, .45]) if (R() < .42) add({ x: b.x + Math.cos(b.a) * l + Math.sin(b.a) * .1, z: b.z - Math.sin(b.a) * l + Math.cos(b.a) * .1, h: b.a, y: UP + .01, sits: true, bench: b, i: l < 0 ? 0 : 1 });
    for (const p of this.w.planes) if (p.gate) for (const [l, f] of [[2.6, .52], [-(SHAPES[p.kind].w + 5), .3], [-(SHAPES[p.kind].w + 7), .2]]) { const s = Math.sin(p.a), c = Math.cos(p.a), F = f * SHAPES[p.kind].L + (f > .5 ? 3 : 0), q = add({ x: p.x + c * l + s * F, z: p.z - s * l + c * F, h: p.a + (f > .5 ? PI : R() * 6), y: 0, group: 'crew' }); q.who.cols = [...q.who.cols]; q.who.cols[1] = 0xf47a1f; q.who.cols[2] = 0x22304a; }
    const b = new this.w.Builder(); b.box(0, .06, 0, .4, .62, .26, '#ffffff'); b.box(0, .68, -.08, .24, .34, .03, '#33373b'); const n = this.p.filter(q => q.bag).length; this.bags = new THREE.InstancedMesh(b.mesh(this.w.mat.roof).geometry, this.w.mat.roof, n); this.bags.frustumCulled = false; this.bags.castShadow = true; let i = 0; for (const q of this.p) if (q.bag) { q.bag = i; this.bags.setColorAt(i, new THREE.Color(pick(['#d8513c', '#24508f', '#33373b', '#f1c453', '#6d9a5b', '#5a4b8a', '#12a5ae']))); this.bags.setMatrixAt(i++, GONE); } else q.bag = -1; this.g.scene.add(this.bags);
  }
  // Fewer of them at night. The ones on a bench keep their place there
  crowdNow() { const h = this.g.sky.hours, k = h > 6 && h < 22 ? 1 : .4, list = this.g.things.list; for (const q of this.p) { q.on = q.order < k || q.hold != null; /* nobody leaves in the middle of a talk */ if (q.bench) { q.thing ||= list.find(t => t.kind === 'bench' && Math.hypot(t.x - q.bench.x, t.z - q.bench.z) < .1 && Math.abs(t.y - q.bench.y) < 1); const mine = this.g.walker.seat; if (q.thing && !(mine?.thing === q.thing && mine.i === q.i)) q.thing.busy[q.i] = q.on; else if (mine?.thing === q.thing) q.on = false; } } }
  stroll(q, dt) {
    if (q.stay > 0) { q.stay -= dt; q.v = 0; if (q.stay <= 0) { const s = q.across ? q.x : q.z; q.d = s < q.a + 4 ? 1 : s > q.b - 4 ? -1 : R() < .5 ? 1 : -1; } return; } q.v = (q.pace ||= .95 + R() * .5) * (q.curious ? .3 : 1); 
    if (q.across) { q.x += q.d * q.v * dt; q.h += wrap(q.d * PI / 2 - q.h) * Math.min(1, dt * 5); if (q.x < q.a || q.x > q.b) { q.x = clamp(q.x, q.a, q.b); q.stay = 2 + R() * 8; } q.z += (clamp(q.z, q.z0, q.z1) - q.z) * Math.min(1, dt); } else { q.x += (clamp(q.x, q.x0, q.x1) - q.x) * Math.min(1, dt); /* back into their line after passing somebody */ q.z += q.d * q.v * dt; q.h += wrap((q.d > 0 ? 0 : PI) - q.h) * Math.min(1, dt * 5); if (q.z < q.a || q.z > q.b || R() < dt * .03) { q.z = clamp(q.z, q.a, q.b); q.stay = 2 + R() * 9; } } q.st += pace(q.v, dt, q.size, q.walk);
  }
  put(o, near, far, eye, sight) {
    if (Math.abs(eye.x - 480) > 420 || Math.abs(eye.z - 36) > 420) { if (this.bags.visible) this.bags.visible = false; return; } this.bags.visible = true;
    for (const q of this.p) {
      const d = Math.hypot(q.x - eye.x, q.z - eye.z), show = q.on && d < 170 && sight.sees(q.x, q.y + 1, q.z, 2 + d * .12); if (q.bag >= 0) { if (show) { const s = Math.sin(q.h), c = Math.cos(q.h), b = q.v > 0 ? -.55 : -.1; O.position.set(q.x + c * -.42 + s * b, q.y, q.z + s * .42 + c * b); if (q.from) { const [x, z, h] = q.from, s = Math.sin(h), c = Math.cos(h); O.position.set(x + c * -.42 - s * .1, q.y, z + s * .42 - c * .1); } /* they left it standing there */ O.rotation.set(q.v > 0 && !q.from ? -.45 : 0, q.from ? q.from[2] : q.h, 0); O.scale.setScalar(1); O.updateMatrix(); this.bags.setMatrixAt(q.bag, O.matrix); } else this.bags.setMatrixAt(q.bag, GONE); } if (!show) continue;
      const S = d < 26 && near[q.kind].n < 20 ? near : far; if (q.dodge) { S[q.kind].put(q.dodge.m, q.who, ...q.dodge.N); continue; } const P = gesture(q, q.sits ? [...REST] : walk(q.st, q.v / q.size, q.walk, this.time + q.order * 9)); o.position.set(q.x, q.y + (P.drop || 0) * q.size, q.z); o.rotation.set(0, q.h, 0); o.scale.setScalar(q.size); o.updateMatrix(); S[q.kind].put(o.matrix, q.who, ...P);
    } this.bags.instanceMatrix.needsUpdate = true;
  }

  /* ---------- every frame ---------- */
  update(dt) {
    const g = this.g, p = g.p, dist = Math.hypot(p.x - 560, p.z - 40), night = g.sky.night; this.time += dt; this.grow(dt); const [a, b] = this.flights; this.fly(a, b, dt); this.fly(b, a, dt); this.dish.rotation.y = this.time * .9; for (const m of this.movers) { const on = dist < 900; for (const q of m.parts) q.m.visible = on; if (on) this.drive(m, dt); }
    if ((this.look = (this.look || 0) - dt) < 0) { this.look = 1; this.crowdNow(); } if (dist < 420) for (const q of this.p) { if (!q.on || flee(q, dt, g, this.time) || q.hold == null && back(q, dt, g) || attend(q, dt)) continue; if (q.go) this.stroll(q, dt); else if (!q.sits) { const H = q.spot ||= [q.x, q.z, q.h]; if (Math.hypot(H[0] - q.x, H[1] - q.z) > .12) q.from = [...H]; } } this.dots.visible = night > .15; this.dotMat.opacity = Math.min(1, night * 1.4);
    const n = this.nav.geometry.attributes.position; const mine = this.g.p.plane, all = [...this.flights, mine && !this.g.wings.down ? { mesh: mine.mesh, S: SHAPES[mine.spot.kind], x: mine.x, y: mine.y, z: mine.z, state: 'takeoff' } : { S: SHAPES.trainer }]; all.forEach((f, i) => { const on = f.mesh?.visible && night > .1, t = this.time * 1.1 % 1; const W = f.S.span / 2; [[-W, .5, true], [W, .5, true], [0, -f.S.L / 2, t < .08], [0, f.S.L * .42, f.state === 'final' || f.state === 'roll' || f.state === 'takeoff']].forEach(([l, z, lit], j) => { if (!on || !lit) return n.setXYZ(i * 4 + j, 0, -999, 0); O.position.set(-l, f.S.low + f.S.h, z).applyEuler(f.mesh.rotation); n.setXYZ(i * 4 + j, f.x + O.position.x, f.y + O.position.y, f.z + O.position.z); }); }); n.needsUpdate = true;
    // Announcements, for whoever is upstairs
    if (p.y > 5 && p.y < 7 && !p.car && (p.x > HALL.x0 && p.x < HALL.x1 && p.z > HALL.z0 && p.z < HALL.z1 || p.x > PIER.x0 && p.x < PIER.x1 && p.z > PIER.z0 && p.z < PIER.z1) && (this.pa -= dt) < 0) { this.pa = T.call[0] + R() * (T.call[1] - T.call[0]); g.sound.beep(784, .035, .4); setTimeout(() => g.sound.beep(622, .035, .6), 330); this.said = ((this.said ?? R() * 6 | 0) + 1) % CALLS.length; setTimeout(() => g.on.toast(`Announcement: ${CALLS[this.said]}`), 700); }
  }
  // The lamps in the hall also shine on the people there. Called when the light of the sky is known
  light(dt) {
    const c = this.g.cam.position, S = this.g.sky, inside = c.y > UP - .5 && (c.x > HALL.x0 - 4 && c.x < HALL.x1 && c.z > HALL.z0 && c.z < HALL.z1 && c.y < 22 || c.x >= PIER.x0 && c.x < PIER.x1 && c.z > PIER.z0 && c.z < PIER.z1 && c.y < 10.5), k = (this.lit = clamp((this.lit || 0) + (inside ? 2.5 : -2.5) * dt, 0, 1)) * (.25 + .75 * S.night);
    if (k) { S.hemi.color.lerp(this.warm ||= new THREE.Color('#ffe0b4'), k * .75); S.hemi.groundColor.lerp(this.warm, k * .6); S.hemi.intensity += k * 1.1; } this.w.mat.hall.emissiveIntensity = .34 + S.night * (.34 - k * .3);
  }
  // The loudest engine around, for ambience.js: { x, z, d, power }
  loudest(p) { let best = null; for (const f of this.flights) { if (f.state === 'away' || !f.mesh) continue; const d = Math.hypot(f.x - p.x, f.y, f.z - p.z), k = f.power / (1 + (d / T.loud) ** 2); if (!best || k > best.k) best = { x: f.x, z: f.z, d, k, power: f.power }; } return best; }
}
