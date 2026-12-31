// The player on foot, and pedestrians who are very good at jumping out of the way.
import * as THREE from '../lib/three.js';
import { groundHeight, nodeX, nodeZ, COLS, ROWS } from './world.js';
import { Figures, KINDS, dress, someone } from './figure.js';
import { depth } from './sea.js';
import { walk, pace } from './gait.js';
import { Laptop } from './laptop.js';
import { EDGES, on } from './land.js';

/* ---------- walking where the streets bend ---------- */
// Outside the grid people keep to one side of a street and turn the corner where the pavement does. net: { e, f (side: 1 right), way, s (metres since the last corner), h }
const WALKS = EDGES.filter(e => e.walk > 1 && !e.bridge && !e.a.city), spot = [0, 0, 0, 0, 0], cutOf = (e, f) => f > 0 ? e.cut.right : e.cut.left;
const pave = (e, f, s) => { on(e, s, spot); const l = f * (e.w + e.walk * .6); return [spot[0] - spot[4] * l, spot[1] + spot[3] * l]; };
function hike(p, d) {
  const n = p.net; let x, z, h; if (n.turn) { n.u += d; const [a, b, c] = n.turn, l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.hypot(c[0] - b[0], c[1] - b[1]); if (n.u >= l + m) n.turn = null; else { const [p0, p1, u] = n.u < l ? [a, b, n.u / l] : [b, c, (n.u - l) / (m || 1)]; x = p0[0] + (p1[0] - p0[0]) * u; z = p0[1] + (p1[1] - p0[1]) * u; h = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]); } }
  if (!n.turn) {
    const { e, f, way } = n; n.s += d; [x, z] = pave(e, f, way > 0 ? n.s : e.L - n.s); h = Math.atan2(spot[3] * way, spot[4] * way); const end = e.L - cutOf(e, f)[way > 0 ? 1 : 0] - .3;
    if (n.s >= end) {
      const N = way > 0 ? e.b : e.a, right = f * way < 0, c = N.corners?.find(c => { const a = right ? c.p : c.q; return a.e === e && a.way === -way; }), a = c && (right ? c.q : c.p); // leaving the crossing, your side is the other way round
      if (a && WALKS.includes(a.e)) { const f2 = right ? -a.way : a.way, s = cutOf(a.e, f2)[a.way > 0 ? 0 : 1] + .3, to = pave(a.e, f2, a.way > 0 ? s : a.e.L - s), O = c.out.length > 2 && c.out[1], mid = O && c.I ? [c.I[0] + (O[0] - c.I[0]) * .6, c.I[1] + (O[1] - c.I[1]) * .6] : [(x + to[0]) / 2, (z + to[1]) / 2]; n.turn = [[x, z], mid, to]; n.u = 0; Object.assign(n, { e: a.e, f: f2, way: a.way, s }); }
      else { n.way = -way; n.s = e.L - n.s; }
    }
  }
  n.h ??= h; const t = h - n.h; n.h += Math.atan2(Math.sin(t), Math.cos(t)) * Math.min(1, .02 + d * 2.2); return [x, z, n.h];
}

const part = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const cap = (r, h, x, y, z) => new THREE.CapsuleGeometry(r, h, 3, 8).translate(x, y, z);

export class Walker {
  constructor(scene) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), mesh = g => { const m = new THREE.Mesh(g, mat); m.castShadow = true; return m; }, merge = l => THREE.mergeGeometries(l);
    this.root = new THREE.Group(); this.x = this.z = 0; this.y = 0; this.vy = 0; this.h = 0; this.v = 0; this.phase = 0; this.torso = new THREE.Group();
    this.body = new Figures(this.torso, 'man', 0, 1); this.me = dress([0, 0, 0, 3], '#c98f68', '#f0a51e', '#2c3a55', '#1d1613'); this.pose(0, 0, 0, 0, 0, 0);
    // Headphones, for listening to the radio away from the car
    const cup = s => new THREE.CylinderGeometry(.056, .062, .05, 14).rotateZ(Math.PI / 2).translate(s * .146, 1.655, -.004); this.phones = mesh(merge([part(new THREE.TorusGeometry(.158, .017, 8, 22, Math.PI).scale(.95, 1.09, 1).translate(0, 1.68, -.006), '#f4f1ea'), part(cup(1), '#e0402f'), part(cup(-1), '#e0402f')])); this.phones.visible = false; this.torso.add(this.phones);
    this.st = 0; this.time = 0; this.lift = [0, 0]; this.feet = [0, 0]; this.land = 0; this.now = new Array(14).fill(0); this.was = [...this.now]; this.since = 1; this.manner = { step: 1, arm: 1, sway: 1, seed: 3 }; this.laptop = new Laptop(this.torso);
    this.root.add(this.torso); scene.add(this.root); this.root.visible = false;
  }
  pose(...a) { this.body.put(Walker.still, this.me, ...a); this.body.send(); const b = this.me.bend + (a[13] || 0), n = b * .25, p = this.phones; if (p?.parent === this.torso) { p.rotation.x = n; p.position.set((a[11] || 0) * .4, .95 + .55 * Math.cos(b) - 1.5 * Math.cos(n), .55 * Math.sin(b) - 1.5 * Math.sin(n)); } } // leaning bends the waist at .95 and the neck at 1.5, see figure.js: the headphones go with the head
  // Where the foot in front comes down, at the moment it does. The leg is straight then
  foot() { const f = this.land, o = Math.floor(this.st * 2) % 2 ? .084 : -.084, S = Math.sin(this.h), C = Math.cos(this.h); return [this.x + S * f + C * o, this.z + C * f - S * o]; }
  // seat: { x, z, y, h, way } from things.js. They step over, turn and sit down in one movement.
  sit(s) { this.seat = { ...s, k: 0, from: [this.x, this.z, this.h] }; this.v = this.vy = 0; }
  stand() { const s = this.seat; if (!s) return; this.seat = null; const o = s.way === 'lounge' ? 1.1 : .75; this.x = s.x + Math.sin(s.h) * o; this.z = s.z + Math.cos(s.h) * o; if (s.way === 'lounge') { this.x = s.x + Math.cos(s.h) * .85; this.z = s.z - Math.sin(s.h) * .85; } this.y = groundHeight(this.x, this.z); this.torso.rotation.x = 0; this.torso.position.y = 0; }
  resting(dt, world) {
    const s = this.seat, k = s.k = Math.min(1, s.k + dt * 1.9), e = k * k * (3 - 2 * k), [x, z, h] = s.from; let d = s.h - h; d = Math.atan2(Math.sin(d), Math.cos(d)); this.x = x + (s.x - x) * e; this.z = z + (s.z - z) * e; this.h = h + d * Math.min(1, k * 1.6); const q = Math.max(0, k * 2 - 1), f = q * q * (3 - 2 * q), g = groundHeight(this.x, this.z); this.y = Math.max(g, s.y - .47); this.phase += dt;
    const b = Math.sin(this.phase * 1.4) * .02, P = CODING[s.way] || REST[s.way], [tl, tr] = this.laptop.update(dt, CODING[s.way] ? f : 0, P), t = (a, z) => a * f + z * (1 - f); this.me.bend = P[6] * f; this.pose(P[0] * f, P[1] * f, P[2] * f + b * .5, P[3] * f - b * .5, P[4] * f, P[5] * f, 0, 0, t(P[7], -.2) + tl, t(P[8], -.2) + tr, 0, 0, P[9] * f); this.root.position.set(this.x, g + (s.y - .8 - g) * f, this.z); this.root.rotation.y = this.h; this.torso.rotation.x = 0;
  }
  update(dt, world, mx, mz, run, jump, cars) {
    if (this.seat) return this.resting(dt, world); this.me.bend = 0; this.laptop.hide();
    const wet = this.wet = depth(this.x, this.z, groundHeight(this.x, this.z)), mag = Math.min(1, Math.hypot(mx, mz)), top = (run ? 7.6 : 3.4) / (1 + wet * 2.2); this.v += (mag * top - this.v) * Math.min(1, dt * 9);
    if (mag > .1) { const want = Math.atan2(mx, mz); let d = want - this.h; d = Math.atan2(Math.sin(d), Math.cos(d)); this.h += d * Math.min(1, dt * 11); }
    const ox = this.x, oz = this.z, wall = (x, z) => groundHeight(x, z) > this.y + .6; this.x += Math.sin(this.h) * this.v * dt; this.z += Math.cos(this.h) * this.v * dt;
    if (wall(this.x, this.z)) { if (!wall(this.x, oz)) this.z = oz; else if (!wall(ox, this.z)) this.x = ox; else { this.x = ox; this.z = oz; } } // the side of the pier or a ramp is too high to step on to: slide along it
    const air = world.air, g = air.stand(this.x, this.y, this.z), low = groundHeight(this.x, this.z), G = (x, z) => g > low + .01 ? g : groundHeight(x, z); if (jump && this.y <= g + .05) this.vy = 6.4; if (this.y <= g + .05) air.fence(this); /* on a roof you stand on the roof */
    this.vy -= 18 * dt; this.y += this.vy * dt; if (this.y <= g) { this.y = g; this.vy = 0; }
    world.col.test(this.x, this.y, this.z, .34, (nx, nz, d) => { this.x += nx * d; this.z += nz * d; });
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const k of world.knockMap.get(`${(this.x >> 3) + a},${(this.z >> 3) + b}`) || []) { const R = SOLID[k.kind]; if (!R || k.gone || this.y > k.y + 1) continue; const dx = this.x - k.x, dz = this.z - k.z, d = Math.hypot(dx, dz) || .01; if (R.length) { const s = Math.sin(k.rot), c = Math.cos(k.rot), l = dx * c - dz * s, f = dx * s + dz * c, p = R[0] - Math.abs(l), q = R[1] - Math.abs(f); if (p > 0 && q > 0) { const a = p < q ? Math.sign(l) * p : 0, b = p < q ? 0 : Math.sign(f || 1) * q; this.x += a * c + b * s; this.z += -a * s + b * c; } } else if (d < R) { this.x += dx / d * (R - d); this.z += dz / d * (R - d); } }
    for (const c of cars) { const s = Math.sin(c.h), k = Math.cos(c.h), dx = this.x - c.x, dz = this.z - c.z; if (dx * dx + dz * dz > 16 || this.y > c.y + 1.1) continue; const f = dx * s + dz * k, l = -dx * k + dz * s, W = c.t.W / 2 + .34, L = c.t.L / 2 + .34; if (Math.abs(f) < L && Math.abs(l) < W) { const p = W - Math.abs(l), q = L - Math.abs(f); if (p < q) { const o = Math.sign(l || 1) * p; this.x += -k * o; this.z += s * o; } else { const o = Math.sign(f) * q; this.x += s * o; this.z += k * o; } } }
    this.time += dt; const up1 = this.y > g + .1, S = Math.sin(this.h), C = Math.cos(this.h), N = this.now; if (!up1) this.st += pace(this.v, dt);
    for (const i of [0, 1]) { const o = i ? .084 : -.084, f = this.feet[i], up = Math.max(-.22, Math.min(.3, G(this.x + S * f + C * o, this.z + C * f - S * o) - g)); this.lift[i] += ((up1 ? 0 : up) - this.lift[i]) * Math.min(1, dt * 16); } // each foot finds its own ground: one on the kerb and one in the road, or both along a slope
    const P = walk(this.st, this.v, this.manner, this.time, this.lift[0], this.lift[1]); this.land = P.land; this.feet[0] = P.zl; this.feet[1] = P.zr; let drop = P.drop;
    if (up1 !== this.up) { this.up = up1; this.since = 0; for (let i = 0; i < 14; i++) this.was[i] = N[i]; this.low = this.drop || 0; } this.since += dt; const T = up1 ? JUMP : P, e = Math.min(1, this.since / .16), k = e * e * (3 - 2 * e); if (up1) drop = 0; // into and out of a jump
    for (let i = 0; i < 14; i++) N[i] = this.was[i] + (T[i] - this.was[i]) * k; this.drop = k < 1 ? this.low + (drop - this.low) * k : drop; if (k >= 1) for (let i = 0; i < 14; i++) N[i] = T[i];
    this.pose(...N); this.torso.rotation.x = 0; this.root.position.set(this.x, this.y + this.drop, this.z); this.root.rotation.y = this.h;
  }
}
Walker.still = new THREE.Matrix4();
// Things you cannot walk through: how close you get to the middle, or half the length and half the depth for long ones
const SOLID = { vending: .85, atm: .7, phone: .6, cart: 1.05, arcade: .75, mail: .6, news: .65, scope: .5, cafe: .62, cafeb: .62, lamp: .46, crate: .9, bin: .7, hydrant: .52, meter: .4, psign: .4, halt: .3, named: .32, flag: .3, plaque: .5, para0: .38, para1: .38, para2: .38, para3: .38, bench: [1.24, .6] };
// In the air: one knee up, arms out for balance
const JUMP = [-.95, .25, -.7, .35, 1.25, .55, .35, .6, -1.1, -.9, 0, 0, -.06, .08];
// Ways to rest: legs, arms, knees, lean, elbows, hands in. Hands lie on the thighs, or prop you up on the sand
export const REST = { sit: [-1.5, -1.46, -.12, -.08, 1.42, 1.38, .02, -.98, -1.02, .05], lounge: [-1.5, -1.42, .2, .28, .12, .5, -.55, -1.0, -.95, .1], floor: [-1.5, -2.08, .62, .56, .12, 1.27, -.22, -.08, -.08, 0], read: [-1.5, -1.46, -.35, -.33, 1.42, 1.38, .1, -1.5, -1.52, .12] };
// The player gets the laptop out: on the lap on a bench, on the table at a cafe, on the legs in a lounger. After that: how high the laptop stands and how far forward
export const CODING = { sit: [-1.5, -1.48, .17, .17, 1.44, 1.42, .08, -1.5, -1.5, .125, .99, .33], desk: [-1.5, -1.46, -.2, -.2, 1.42, 1.3, .1, -1.4, -1.4, .125, 1.095, .47], lounge: [-1.5, -1.47, .25, .25, .06, .16, -.6, -1.09, -1.09, .125, .985, .23] };

export class Crowd {
  constructor(scene, count, more = 0) {
    this.time = 0;
    this.o = new THREE.Object3D(); this.p = []; this.near = {}; this.far = {}; for (const k of KINDS) { this.near[k] = new Figures(scene, k, false, 24); this.far[k] = new Figures(scene, k, true, count + more); }
    for (let i = 0; i < count; i++) {
      const q = someone(); this.p.push({ ...q, cx: nodeX((Math.random() * COLS) | 0) + 36, cz: nodeZ((Math.random() * ROWS) | 0) + 36, s: Math.random() * 204, d: Math.random() < .5 ? 1 : -1, ph: Math.random() * 6, hop: 0, x: 0, y: 0, z: 0 });
    }
  }
  seen() { return false; } // the game puts in a real answer
  update(dt, cars, focus, eye, sight) {
    const o = this.o; this.time += dt;
    this.p.forEach(p => {
      const S = 49.5 + p.d * .55; // keep to the shop side, clear of the tables, one line each way
      if (Math.hypot(p.x - focus.x, p.z - focus.z) > 190 && p.placed && Math.random() < dt * .4 && !this.seen(p.x, p.z)) { // keep the streets near you busy, but never where you can see it happen
        if (focus.x < -345 || focus.z < -274 || focus.x > 345) { for (let k = 0; k < 4; k++) { const e = WALKS[(Math.random() * WALKS.length) | 0], f = Math.random() < .5 ? 1 : -1, c = cutOf(e, f), s = c[0] + Math.random() * (e.L - c[0] - c[1]); if (e.estate && Math.random() < .6) continue; const [x, z] = pave(e, f, s), d = Math.hypot(x - focus.x, z - focus.z); if (d > 30 && d < 175 && !this.seen(x, z)) { p.net = { e, f, way: 1, s }; if (Math.random() < .5) { p.net.way = -1; p.net.s = e.L - s; } break; } } }
        else {
        const a = Math.round((focus.x - 36 + 288) / 72 + Math.random() * 3 - 1.5), b = Math.round((focus.z - 36 + 252) / 72 + Math.random() * 3 - 1.5); const cx = nodeX(Math.max(0, Math.min(COLS - 1, a))) + 36, cz = nodeZ(Math.max(0, Math.min(ROWS - 1, b))) + 36, t = p.s % S - S / 2, H = S / 2, [x, z] = [[t, -H], [H, t], [-t, H], [-H, -t]][Math.min(3, Math.floor(p.s / S))]; if (Math.hypot(cx + x - focus.x, cz + z - focus.z) > 30 && !this.seen(cx + x, cz + z)) { p.cx = cx; p.cz = cz; p.net = null; } }
      }
      p.placed = true; let scared = false;
      for (const c of cars) { const dx = p.x - c.x, dz = p.z - c.z, d = dx * dx + dz * dz, sp = c.speed; if (sp > 3.5 && d < 30 + sp * 1.3 && (dx * c.vx + dz * c.vz) > 0 && Math.abs(-dx * Math.cos(c.h) + dz * Math.sin(c.h)) < 2.3 && c.mode !== 'lane') { if (c === focus.car && p.hop <= 0) this.onScare?.(); scared = true; } }
      if (scared && p.hop <= 0) p.hop = 1; p.hop = Math.max(0, p.hop - dt * 1.15);
      const held = p.hold != null, want = p.hop > 0 ? 2.6 : held || p.yaw != null ? 0 : p.curious ? p.v * .3 : p.v, go = p.go = p.go === undefined || p.hop > 0 ? want : p.go + (want - p.go) * Math.min(1, dt * 6); if (!p.net) p.s = (p.s + p.d * go * dt + S * 4) % (S * 4); p.st += pace(go, dt, p.size, p.walk);
      const e = Math.floor(p.s / S), t = p.s % S - S / 2, H = S / 2, [x, z, a] = p.net ? hike(p, go * dt) : [[t, -H, Math.PI / 2], [H, t, 0], [-t, H, -Math.PI / 2], [-H, -t, Math.PI]][e], back = !p.net && p.d < 0 ? Math.PI : 0;
      p.x = p.net ? x : p.cx + x; p.z = p.net ? z : p.cz + z; p.y = groundHeight(p.x, p.z) + Math.sin(p.hop * Math.PI) * 2.7; // up and over the bonnet
      if (held || p.yaw != null) { const base = a + back; p.yaw ??= base; const q = (held ? p.hold : base) - p.yaw, turn = Math.atan2(Math.sin(q), Math.cos(q)); p.yaw += turn * Math.min(1, dt * 5.5); if (!held && Math.abs(turn) < .06) p.yaw = null; } // stop and turn to whoever is talking to them, then go on their way
      const dx = p.x - eye.x, dz = p.z - eye.z, far = Math.hypot(dx, dz, p.y - eye.y); if (far > 230 || !sight.sees(p.x, p.y + 1, p.z, 2 + far * .12)) return; // the camera moves after this, so leave room for it to turn
      const set = far < 26 && this.near[p.kind].n < (this.close ?? 24) ? this.near : this.far, c = p.who.look[2], old = p.kind[0] === 'o', P = walk(p.st, go / p.size, p.walk, this.time); let y = p.y;
      if (p.hop <= 0) { // carrying something keeps that arm busy
        y += P.drop * p.size; if (p.says > 0) { const g = Math.sin(p.says * 5) * .16; P[3] = -.32 + g; P[9] = -1.15 + g * 1.6; } else if (c === 3) { if (old) { P[3] = P[3] * .5 - .16; P[9] = -.22; } else { P[3] = -.38; P[9] = -1.5; P[13] += .03; } } else if (c === 2 && p.kind === 'man') { P[2] *= .5; P[8] *= .4; }
      }
      o.position.set(p.x, y, p.z); o.rotation.set(0, p.yaw ?? a + back, 0); o.scale.setScalar(p.size); o.updateMatrix(); if (p.hop > 0) set[p.kind].put(o.matrix, p.who, -.7, .4, -2.3, -2.3, 1, .6, .3, .5, -.5, -.4); else set[p.kind].put(o.matrix, p.who, ...P);
    });
    this.beach?.put(this.near, this.far, eye, sight); this.corner?.put(o, this.near, this.far, eye, sight); this.afloat?.put(o, this.near, this.far, eye, sight); this.airfield?.put(o, this.near, this.far, eye, sight); for (const k of KINDS) { this.near[k].send(); this.far[k].send(); }
  }
}
