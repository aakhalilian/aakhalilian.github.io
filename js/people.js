// The player on foot, and pedestrians who are very good at jumping out of the way.
import * as THREE from '../lib/three.js';
import { groundHeight, nodeX, nodeZ, COLS, ROWS } from './world.js';
import { Figures, KINDS, dress, someone } from './figure.js';
import { depth } from './sea.js';

const part = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const cap = (r, h, x, y, z) => new THREE.CapsuleGeometry(r, h, 3, 8).translate(x, y, z);

export class Walker {
  constructor(scene) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), mesh = g => { const m = new THREE.Mesh(g, mat); m.castShadow = true; return m; }, merge = l => THREE.mergeGeometries(l);
    this.root = new THREE.Group(); this.x = this.z = 0; this.y = 0; this.vy = 0; this.h = 0; this.v = 0; this.phase = 0; this.torso = new THREE.Group();
    this.body = new Figures(this.torso, 'man', 0, 1); this.me = dress([0, 0, 0, 3], '#c98f68', '#f0a51e', '#2c3a55', '#1d1613'); this.pose(0, 0, 0, 0, 0, 0);
    // Headphones, for listening to the radio away from the car
    const cup = s => new THREE.CylinderGeometry(.056, .062, .05, 14).rotateZ(Math.PI / 2).translate(s * .146, 1.655, -.004); this.phones = mesh(merge([part(new THREE.TorusGeometry(.158, .017, 8, 22, Math.PI).scale(.95, 1.09, 1).translate(0, 1.68, -.006), '#f4f1ea'), part(cup(1), '#e0402f'), part(cup(-1), '#e0402f')])); this.phones.visible = false; this.torso.add(this.phones);
    this.root.add(this.torso); scene.add(this.root); this.root.visible = false;
  }
  pose(...a) { this.body.put(Walker.still, this.me, ...a); this.body.send(); }
  // seat: { x, z, y, h, way } from things.js. They step over, turn and sit down in one movement.
  sit(s) { this.seat = { ...s, k: 0, from: [this.x, this.z, this.h] }; this.v = this.vy = 0; }
  stand() { const s = this.seat; if (!s) return; this.seat = null; const o = s.way === 'lounge' ? 1.1 : .75; this.x = s.x + Math.sin(s.h) * o; this.z = s.z + Math.cos(s.h) * o; if (s.way === 'lounge') { this.x = s.x + Math.cos(s.h) * .85; this.z = s.z - Math.sin(s.h) * .85; } this.y = groundHeight(this.x, this.z); this.torso.rotation.x = 0; this.torso.position.y = 0; }
  resting(dt, world) {
    const s = this.seat, k = s.k = Math.min(1, s.k + dt * 1.9), e = k * k * (3 - 2 * k), [x, z, h] = s.from; let d = s.h - h; d = Math.atan2(Math.sin(d), Math.cos(d)); this.x = x + (s.x - x) * e; this.z = z + (s.z - z) * e; this.h = h + d * Math.min(1, k * 1.6); const q = Math.max(0, k * 2 - 1), f = q * q * (3 - 2 * q), g = groundHeight(this.x, this.z); this.y = Math.max(g, s.y - .47); this.phase += dt;
    const b = Math.sin(this.phase * 1.4) * .02, P = REST[s.way]; this.me.bend = P[6] * f; this.pose(P[0] * f, P[1] * f, P[2] * f + b, P[3] * f - b, P[4] * f, P[5] * f); this.root.position.set(this.x, g + (s.y - .8 - g) * f, this.z); this.root.rotation.y = this.h; this.torso.rotation.x = 0;
  }
  update(dt, world, mx, mz, run, jump, cars) {
    if (this.seat) return this.resting(dt, world); this.me.bend = 0;
    const wet = this.wet = depth(this.x, this.z, groundHeight(this.x, this.z)), mag = Math.min(1, Math.hypot(mx, mz)), top = (run ? 7.6 : 3.4) / (1 + wet * 2.2); this.v += (mag * top - this.v) * Math.min(1, dt * 9);
    if (mag > .1) { const want = Math.atan2(mx, mz); let d = want - this.h; d = Math.atan2(Math.sin(d), Math.cos(d)); this.h += d * Math.min(1, dt * 11); }
    const ox = this.x, oz = this.z, wall = (x, z) => groundHeight(x, z) > this.y + .6; this.x += Math.sin(this.h) * this.v * dt; this.z += Math.cos(this.h) * this.v * dt;
    if (wall(this.x, this.z)) { if (!wall(this.x, oz)) this.z = oz; else if (!wall(ox, this.z)) this.x = ox; else { this.x = ox; this.z = oz; } } // the side of the pier or a ramp is too high to step on to: slide along it
    const g = groundHeight(this.x, this.z); if (jump && this.y <= g + .05) this.vy = 6.4;
    this.vy -= 18 * dt; this.y += this.vy * dt; if (this.y <= g) { this.y = g; this.vy = 0; }
    world.col.test(this.x, this.y, this.z, .34, (nx, nz, d) => { this.x += nx * d; this.z += nz * d; });
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const k of world.knockMap.get(`${(this.x >> 3) + a},${(this.z >> 3) + b}`) || []) { const R = SOLID[k.kind]; if (!R || k.gone || this.y > k.y + 1) continue; const dx = this.x - k.x, dz = this.z - k.z, d = Math.hypot(dx, dz) || .01; if (R.length) { const s = Math.sin(k.rot), c = Math.cos(k.rot), l = dx * c - dz * s, f = dx * s + dz * c, p = R[0] - Math.abs(l), q = R[1] - Math.abs(f); if (p > 0 && q > 0) { const a = p < q ? Math.sign(l) * p : 0, b = p < q ? 0 : Math.sign(f || 1) * q; this.x += a * c + b * s; this.z += -a * s + b * c; } } else if (d < R) { this.x += dx / d * (R - d); this.z += dz / d * (R - d); } }
    for (const c of cars) { const s = Math.sin(c.h), k = Math.cos(c.h), dx = this.x - c.x, dz = this.z - c.z; if (dx * dx + dz * dz > 16 || this.y > c.y + 1.1) continue; const f = dx * s + dz * k, l = -dx * k + dz * s, W = c.t.W / 2 + .34, L = c.t.L / 2 + .34; if (Math.abs(f) < L && Math.abs(l) < W) { const p = W - Math.abs(l), q = L - Math.abs(f); if (p < q) { const o = Math.sign(l || 1) * p; this.x += -k * o; this.z += s * o; } else { const o = Math.sign(f) * q; this.x += s * o; this.z += k * o; } } }
    this.phase += this.v * dt * (run ? 1.9 : 2.5); const a = Math.sin(this.phase) * Math.min(1, this.v / 3) * (run ? 1.05 : .6), air = this.y > g + .1;
    const go = Math.min(1, this.v / 3), bend = o => Math.max(0, -Math.cos(this.phase + o)) * go * (run ? 1.5 : .75) + (run ? .15 : .04) * go; // the swinging leg folds at the knee
    if (air) this.pose(-.75, .35, -2, -2, .9, .5); else this.pose(a, -a, -a * .9, a * .9, bend(0), bend(Math.PI));
    this.torso.rotation.x = run ? this.v * .018 : 0; this.root.position.set(this.x, this.y + Math.abs(Math.cos(this.phase)) * .03 * Math.min(1, this.v), this.z); this.root.rotation.y = this.h;
  }
}
Walker.still = new THREE.Matrix4();
// Things you cannot walk through: how close you get to the middle, or half the length and half the depth for long ones
const SOLID = { vending: .85, atm: .7, phone: .6, cart: 1.05, arcade: .75, mail: .6, news: .65, scope: .5, cafe: .62, cafeb: .62, lamp: .46, crate: .9, bin: .7, hydrant: .52, meter: .4, psign: .4, para0: .38, para1: .38, para2: .38, para3: .38, bench: [1.24, .6] };
// Ways to rest: legs, arms, knees, lean
export const REST = { sit: [-1.5, -1.46, -.62, -.6, 1.42, 1.38, .02], lounge: [-1.5, -1.42, -.35, -.3, .12, .5, -.55], floor: [-1.5, -1.3, .5, .45, .25, .75, -.22], read: [-1.5, -1.46, -1.05, -1.0, 1.42, 1.38, .1] };

export class Crowd {
  constructor(scene, count, more = 0) {
    this.o = new THREE.Object3D(); this.p = []; this.near = {}; this.far = {}; for (const k of KINDS) { this.near[k] = new Figures(scene, k, false, 24); this.far[k] = new Figures(scene, k, true, count + more); }
    for (let i = 0; i < count; i++) {
      const q = someone(); this.p.push({ ...q, cx: nodeX((Math.random() * COLS) | 0) + 36, cz: nodeZ((Math.random() * ROWS) | 0) + 36, s: Math.random() * 204, d: Math.random() < .5 ? 1 : -1, ph: Math.random() * 6, hop: 0, x: 0, y: 0, z: 0 });
    }
  }
  seen() { return false; } // the game puts in a real answer
  update(dt, cars, focus, eye, look) {
    const o = this.o;
    this.p.forEach(p => {
      const S = 49.5 + p.d * .55; // keep to the shop side, clear of the tables, one line each way
      if (Math.hypot(p.x - focus.x, p.z - focus.z) > 190 && p.placed && Math.random() < dt * .4 && !this.seen(p.x, p.z)) { // keep the streets near you busy, but never where you can see it happen
        const a = Math.round((focus.x - 36 + 288) / 72 + Math.random() * 3 - 1.5), b = Math.round((focus.z - 36 + 252) / 72 + Math.random() * 3 - 1.5); const cx = nodeX(Math.max(0, Math.min(COLS - 1, a))) + 36, cz = nodeZ(Math.max(0, Math.min(ROWS - 1, b))) + 36, t = p.s % S - S / 2, H = S / 2, [x, z] = [[t, -H], [H, t], [-t, H], [-H, -t]][Math.min(3, Math.floor(p.s / S))]; if (Math.hypot(cx + x - focus.x, cz + z - focus.z) > 30 && !this.seen(cx + x, cz + z)) { p.cx = cx; p.cz = cz; }
      }
      p.placed = true; let scared = false;
      for (const c of cars) { const dx = p.x - c.x, dz = p.z - c.z, d = dx * dx + dz * dz, sp = c.speed; if (sp > 3.5 && d < 30 + sp * 1.3 && (dx * c.vx + dz * c.vz) > 0 && Math.abs(-dx * Math.cos(c.h) + dz * Math.sin(c.h)) < 2.3 && c.mode !== 'lane') { if (c === focus.car && p.hop <= 0) this.onScare?.(); scared = true; } }
      if (scared && p.hop <= 0) p.hop = 1; p.hop = Math.max(0, p.hop - dt * 1.15);
      const held = p.hold != null, walk = p.hop > 0 ? 2.6 : held || p.yaw != null ? 0 : p.curious ? p.v * .3 : p.v; p.s = (p.s + p.d * walk * dt + S * 4) % (S * 4); p.ph += walk * dt * 3.1;
      const e = Math.floor(p.s / S), t = p.s % S - S / 2, H = S / 2, [x, z, a] = [[t, -H, Math.PI / 2], [H, t, 0], [-t, H, -Math.PI / 2], [-H, -t, Math.PI]][e];
      p.x = p.cx + x; p.z = p.cz + z; p.y = groundHeight(p.x, p.z) + Math.sin(p.hop * Math.PI) * 2.7; // up and over the bonnet
      if (held || p.yaw != null) { const base = a + (p.d < 0 ? Math.PI : 0); p.yaw ??= base; const q = (held ? p.hold : base) - p.yaw, turn = Math.atan2(Math.sin(q), Math.cos(q)); p.yaw += turn * Math.min(1, dt * 5.5); if (!held && Math.abs(turn) < .06) p.yaw = null; } // stop and turn to whoever is talking to them, then go on their way
      const dx = p.x - eye.x, dz = p.z - eye.z, far = Math.hypot(dx, dz, p.y - eye.y); if (far > 230 || far > 25 && dx * look.x + dz * look.z < -far * .3) return;
      o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.yaw ?? a + (p.d < 0 ? Math.PI : 0), 0); o.scale.setScalar(p.size); o.updateMatrix(); const swing = Math.min(.55, p.v * .36), w = Math.sin(p.ph) * swing, bend = q => Math.max(0, -Math.cos(p.ph + q)) * swing * 1.5 + .03, set = far < 26 && this.near[p.kind].n < 24 ? this.near : this.far, c = p.who.look[2], old = p.kind[0] === 'o';
      if (p.yaw != null) { const g = p.says > 0 ? Math.sin(p.says * 5) * .16 : 0; set[p.kind].put(o.matrix, p.who, .03, -.03, .04, c === 3 ? -.3 : p.says > 0 ? -.55 + g : .04, .03, .03); return; } // standing, one hand talking
      if (p.hop > 0) set[p.kind].put(o.matrix, p.who, -.7, .4, -2.3, -2.3, 1, .6); else set[p.kind].put(o.matrix, p.who, w, -w, -w * .85, c === 3 ? old ? w * .4 - .15 : -.75 : w * .85, bend(0), bend(Math.PI)); // a phone or a stick keeps that arm busy
    });
    this.beach?.put(this.near, this.far, eye, look); this.corner?.put(o, this.near, this.far, eye, look); for (const k of KINDS) { this.near[k].send(); this.far[k].send(); }
  }
}
