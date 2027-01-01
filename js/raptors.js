// Two fighter jets that come after you in a stolen plane. First they fly beside you and warn, then they shoot.
//   off -> alarm (a siren at the airport) -> coming -> escort (three warnings) -> hunt (waves of missiles) -> leave, or watch while you hang under a parachute or run
// A missile can only turn so fast. Turn hard when it is close, and it flies past. Each one turns a little better than the last.
import * as THREE from '../lib/three.js';
import { RAPTORS as T } from './tuning.js';
import { shell, pieceOf, FOIL, thick } from './planes.js';
import { LEVEL } from './sea.js';
import { U } from './units.js';
import { glow } from './textures.js';
import { emit } from './bus.js';

const G = 9.81, R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), NAME = ['RAPTOR ONE', 'RAPTOR TWO'];
const WARN = ['You are flying a stolen build. Turn back and land', 'This is not a staging environment. Land it now', 'Final warning. Next we push to production'], MISSED = ['Missile timed out', '404: target not found', 'Missed you by one. Classic', 'Cache miss', 'Target out of scope', 'Connection reset by pilot'], WALL = 'Blocked by a firewall';

/* ---------- models ---------- */
// The jet, 18.9 m long and 13.6 m wide, around its own middle. A flat body with an edge along the side, wings like a clipped diamond, two tails that lean outwards
function jet(b) {
  const GREY = '#7d8790', DARK = '#5f6870', EDGE = '#99a3aa', HOLE = '#15181b';
  // [along, edge out, edge up, shoulder out, shoulder up, top, lower corner out, lower corner down]
  const Z = [[9.46, .03, -.02, .02, 0, .01, .02, -.04], [8.5, .36, 0, .2, .18, .25, .2, -.2], [7, .7, .02, .4, .36, .46, .4, -.36], [5.4, .93, .05, .55, .5, .6, .55, -.5], [3.7, 1.06, .1, .62, .58, .7, .7, -.6], [3.2, 1.92, .2, 1.2, .6, .75, 1.7, -.7], [1, 2.05, .2, 1.3, .68, .86, 1.75, -.76], [-3, 2, .15, 1.35, .64, .8, 1.7, -.7], [-6, 1.9, .1, 1.25, .5, .6, 1.55, -.5], [-8.2, 1.4, .04, 1.1, .34, .36, 1.25, -.3]].reverse();
  shell(b, Z.map(([z, ex, ey, sx, sy, t]) => [[-ex, ey, z], [-sx, sy, z], [0, t, z], [sx, sy, z], [ex, ey, z]]), i => i > 6 ? GREY : i === 4 ? DARK : GREY); shell(b, Z.map(([z, ex, ey, , , , lx, ly]) => [[ex, ey, z], [lx, ly, z], [0, ly - .04, z], [-lx, ly, z], [-ex, ey, z]]), (i, j) => i === 4 && j !== 1 && j !== 2 ? HOLE : DARK);
  for (const f of [1, -1]) {
    const foil = (secs, nx, ny, paint) => pieceOf(0, secs.map(([x, y, z, c, t]) => FOIL.map(([s, up]) => { const h = up * thick(s) * t * c; return [f * (x + nx * h), y + ny * h, z - s * c]; })), b, paint), skin = (i, j) => j === 4 || j === 5 ? EDGE : j === 0 || j === 9 ? DARK : GREY;
    foil([[1.7, .16, 1.7, 8, .05], [2.6, .16, .85, 6.75, .05], [6.4, .14, -2.58, 2.25, .05], [6.78, .14, -3.1, 1.45, .04]], 0, 1, skin); foil([[1.7, .05, -5.5, 3.9, .05], [4.1, .05, -7.75, 1.6, .05], [4.42, .05, -8.15, 1, .04]], 0, 1, skin);
    const a = .48, s = Math.sin(a), c = Math.cos(a); foil([[1.45, .4, -2.7, 4.5, .06], [1.45 + 2.6 * s, .4 + 2.6 * c, -5, 2.2, .06], [1.45 + 3.15 * s, .4 + 3.15 * c, -5.7, 1.3, .05]], c, -s, skin);
    b.box(f * .66, -.27, -8.5, 1, .56, 1.5, '#3d4247'); b.box(f * .66, -.2, -9.27, .84, .4, .06, HOLE);
  }
  b.geo(new THREE.SphereGeometry(1, 16, 10).scale(.43, .46, 1.75).translate(0, .6, 5.1), '#33291a'); b.geo(new THREE.BoxGeometry(.05, .05, 1.1).translate(0, 0, 9.7), DARK);
}
function rocket(b) { const X = Math.PI / 2; b.geo(new THREE.CylinderGeometry(.13, .13, 2.9, 10).rotateX(X), '#eef0ee'); b.geo(new THREE.ConeGeometry(.13, .5, 10).rotateX(X).translate(0, 0, 1.7), '#d8512f'); b.geo(new THREE.CylinderGeometry(.134, .134, .2, 10).rotateX(X).translate(0, 0, .8), '#33373b'); for (const [z, l] of [[-1.2, .42], [.5, .26]]) for (const w of [[l * 2 + .2, .03], [.03, l * 2 + .2]]) b.geo(new THREE.BoxGeometry(w[0], w[1], .4).translate(0, 0, z), '#c3c9ce'); }

export class Raptors {
  constructor(game) { this.g = game; this.w = game.world; this.phase = 'off'; this.jets = []; this.shots = []; this.threat = null; this.t = 0; this.wave = 0; this.beat = null; this.dodged = 0; }
  // While they are here, the police always know where you are
  get eyes() { return !['off', 'alarm', 'leave'].includes(this.phase); }
  make() {
    const mat = this.w.mat.boat, shape = f => { const b = new this.w.Builder(); f(b); return b.mesh(mat).geometry; }, tex = glow([[0, 1], [.25, .6], [1, 0]]), light = (c, size) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size); return s; };
    const A = shape(jet); this.rocket = shape(rocket); this.jets = [1, -1].map((side, i) => { const m = new THREE.Group(), q = new THREE.Mesh(A, mat); q.castShadow = true; m.add(q); m.rotation.order = 'YXZ'; const fire = [.66, -.66].map(x => { const s = light('#ff9a4a', 1.6); s.position.set(x, 0, -9.6); m.add(s); return s; }), tips = [['#ff3a2a', 6.8], ['#2aff6a', -6.8]].map(([c, x]) => { const s = light(c, .9); s.position.set(x, .15, -3.8); m.add(s); return s; }); m.visible = false; this.g.scene.add(m); return { i, side, m, fire, tips, x: 0, y: 0, z: 0, h: 0, vx: 0, vy: 0, vz: 0, bank: 0, pitch: 0, burn: 0 }; });
    this.spare = Array.from({ length: 4 }, () => { const m = new THREE.Group(); m.add(new THREE.Mesh(this.rocket, mat)); const s = light('#ffb060', 4.2); s.position.z = -1.8; m.add(s); m.rotation.order = 'YXZ'; m.visible = false; this.g.scene.add(m); return m; });
  }
  say(i, line, tone = 'warn', secs = 3.6) { this.g.on.alert(`${NAME[i]}: ${line}`, tone, secs); this.g.sound.beep(980, .03, .05); }
  go(phase) { this.phase = phase; this.t = 0; }
  scramble(o) {
    if (!this.jets.length) this.make(); this.go('coming'); this.wave = this.told = this.dodged = 0; this.wait = 1; this.pair = 0; const s = Math.sin(o.h), c = Math.cos(o.h); for (const j of this.jets) { const l = j.side * 160, f = -T.from - j.i * 60; Object.assign(j, { x: o.x + c * l + s * f, z: o.z - s * l + c * f, y: o.y + 90, h: o.h, vx: s * 150, vy: 0, vz: c * 150, bank: 0, pitch: 0 }); j.m.visible = true; } this.g.police.scramble();
  }
  leave() { if (this.phase === 'off' || this.phase === 'leave') return; this.g.sound.alarms?.hush(2); this.go('leave'); this.lock = false; for (const j of this.jets) j.out = j.h + j.side * .7; }

  /* ---------- once a picture ---------- */
  update(dt) {
    const g = this.g, o = g.p.plane, up = !!o?.fly && !g.wings.down; if (!g.started) return; if (this.phase === 'off' || this.phase === 'alarm') {
      if (this.phase === 'off') { if (up && o !== this.beat && o.since > .4 && o.high > 1 && !g.locked) { this.go('alarm'); g.sound.alarms?.raid(); g.on.alert('TOWER: THAT PLANE WAS NEVER CHECKED OUT', 'warn', 2.8); } }
      else { this.t += dt; if (!o || g.wings.down || this.t > 25) { this.phase = 'off'; g.sound.alarms?.hush(); } else if (up && this.t > T.alarm && (o.high > T.over || this.t > T.alarm * 2.5)) this.scramble(o); }
      if (this.shots.length) this.missiles(dt); this.threat = null; return; }
    this.t += dt; const F = g.fall, w = g.walker, P = o || w, v = this.aim ||= {}; Object.assign(v, { x: P.x, y: P.y, z: P.z, h: o ? o.h : F.on ? Math.atan2(F.vx, F.vz) : w.h, vx: o ? o.vx : F.on ? F.vx : 0, vy: o ? o.vy : F.on ? F.vy : 0, vz: o ? o.vz : F.on ? F.vz : 0 }); v.v = Math.hypot(v.vx, v.vz); if (this.eyes && !g.police.wanted) this.leave();
    if (this.phase === 'coming') { if (!up) this.go('watch'); else if (this.t > 2 && this.jets.every(j => j.off < 30) || this.t > 14) this.go('escort'); }
    else if (this.phase === 'escort') { if (!up) this.down(); else { if (this.told < 3 && this.t > this.told * T.gap + .3) { this.say(this.told % 2, WARN[this.told], this.told === 2 ? 'bad' : 'warn', 4.4); this.told++; } if (this.t > T.gap * 3 - 1) this.go('hunt'); } }
    else if (this.phase === 'hunt') { if (!up) this.down(); else this.hunt(dt, o); }
    else if (this.phase === 'watch') { if (up) this.go(this.told < 3 ? 'escort' : 'hunt'); else if (F.on) this.t = 0; else if (this.t > T.stay) this.leave(); }
    else if (this.phase === 'leave' && this.t > 11) { for (const j of this.jets) j.m.visible = false; this.phase = 'off'; }
    for (const j of this.jets) this.fly(j, v, dt, up); this.missiles(dt); this.warn(dt, up);
  }
  down() { this.go('watch'); this.lock = false; if (this.g.fall.on) this.say(0, 'Pilot is out. Ground units, this ticket is yours', 'bad'); }
  hunt(dt, o) {
    if (this.pair && (this.pair -= dt) <= 0) { this.pair = 0; this.fire(this.jets[this.wave % 2], o, this.wave - 1); }
    if (this.wave >= T.waves.length) { if (this.shots.length || this.pair) return; this.beat = o; emit('jets_beaten', { hits: o.hits || 0 }); this.g.on.banner('YOU OWN THE SKY', o.hits ? 'Out of missiles. The Raptors are rolled back' : 'Every single missile dodged. The Raptors are rolled back', 'good'); this.g.sound.chime(true); return this.leave(); }
    if (this.shots.some(s => !s.lost) || this.pair) return; const j = this.jets[this.wave % 2]; if (o.high < T.low) { this.lock = false; this.wait = Math.max(this.wait, 2); return; } // not over the roofs, and not while you are landing
    this.wait -= dt; this.lock = this.wait < T.lock; if (this.wait > 0 || Math.hypot(j.x - o.x, j.z - o.z) < T.back * .6 && this.wait > -5) return; const n = this.wave++; if (!n) this.say(j.i, 'Fox two. Shipping it', 'bad', 2.4); this.fire(j, o, n); if (T.waves[n] > 1) this.pair = .9; this.lock = false; this.wait = Math.max(T.rest[1], T.rest[0] - n * .7);
  }

  /* ---------- the jets ---------- */
  // Where it wants to be next to you: [left, forward, up]
  spot(j, up) { const o = this.g.p.plane; if (this.phase === 'hunt' && o) return this.jets[this.wave % 2] === j || this.pair ? [j.side * 14, -T.back, 11] : [j.side * (o.t.W / 2 + 24), o.t.L * .5 + 8, 5]; if (o) return [j.side * (o.t.W / 2 + 11.5), o.t.L * .45 + 9 - j.i * 3, 1.5]; return null; }
  fly(j, v, dt, up) {
    const S = this.spot(j, up); let X, Y, Z, vx = v.vx, vy = v.vy, vz = v.vz, lim = T.close;
    if (this.phase === 'leave') { X = j.x + Math.sin(j.out) * 400; Z = j.z + Math.cos(j.out) * 400; Y = j.y + 90; vx = vz = vy = 0; lim = 210; }
    else if (!S || !up) { const a = this.g.time * .42 + j.i * Math.PI, r = 150; X = v.x + Math.sin(a) * r; Z = v.z + Math.cos(a) * r; Y = Math.max(v.y + 30, 75) + j.i * 12; vx = Math.cos(a) * r * .42; vz = -Math.sin(a) * r * .42; vy = 0; } // round and round above you
    else { const s = Math.sin(v.h), c = Math.cos(v.h), sway = Math.sin(this.g.time * .7 + j.i * 2) * .8; X = v.x + c * S[0] + s * S[1]; Z = v.z - s * S[0] + c * S[1]; Y = v.y + S[2] + sway; }
    const ex = X - j.x, ey = Y - j.y, ez = Z - j.z, d = j.off = Math.hypot(ex, ey, ez), k = Math.min(1.1, lim / Math.max(d, 1)); let wx = vx + ex * k, wy = clamp(vy + ey * Math.max(k, .9), -60, 60), wz = vz + ez * k; const fs = Math.sin(v.h), fc = Math.cos(v.h); if (S && up) { const f = wx * fs + wz * fc, need = 20 - f; if (need > 0) { wx += fs * need; wz += fc * need; } } // it can fly slowly, but not backwards
    const air = this.w.air, floor = Math.max(air.stand(j.x, 900, j.z), air.stand(j.x + j.vx * .8, 900, j.z + j.vz * .8), LEVEL) + 13; if (j.y < floor) wy = Math.max(wy, (floor - j.y) * 2.4 + 6); else if (j.y < floor + 15) wy = Math.max(wy, -(j.y - floor)); // over the roofs, not through them
    const q = 1 - Math.exp(-dt * 2.6), h0 = j.h; j.vx += (wx - j.vx) * q; j.vy += (wy - j.vy) * q; j.vz += (wz - j.vz) * q; j.x += j.vx * dt; j.y = Math.max(j.y + j.vy * dt, floor - 9); j.z += j.vz * dt;
    { const c = this.g.camPos, dx = j.x - c.x, dy = j.y - c.y, dz = j.z - c.z, l = Math.hypot(dx, dy, dz) || 1, e = 17 - l; if (e > 0) { const q = Math.min(1, dt * 9) * e / l; j.x += dx * q; j.y += (dy + 4) * q; j.z += dz * q; } } // never right through your view
    if (up) { const o = this.g.p.plane, dx = j.x - v.x, dy = j.y - v.y, dz = j.z - v.z, l = Math.hypot(dx, dy, dz) || 1, r = o.t.W / 2 + 8.5; if (l < r) { j.x += dx / l * (r - l); j.y += dy / l * (r - l); j.z += dz / l * (r - l); } } // they get out of your way
    const sp = Math.hypot(j.vx, j.vz), to = sp > 6 ? Math.atan2(j.vx, j.vz) : j.h; j.h += wrap(to - j.h) * (1 - Math.exp(-dt * 5)); const turn = dt ? wrap(j.h - h0) / dt : 0, own = up && S && d < 60 ? this.g.p.plane.bank * .6 : 0; j.bank += (clamp(own - turn * sp / G * .45, -1.25, 1.25) - j.bank) * (1 - Math.exp(-dt * 3.4)); j.pitch += (Math.atan2(j.vy, Math.max(sp, 20)) + clamp((62 - sp) * .006, 0, .22) - j.pitch) * (1 - Math.exp(-dt * 4)); // slow: nose up
    j.burn += ((sp > v.v + 25 || this.phase === 'leave' ? 1 : .25) - j.burn) * Math.min(1, dt * 3); j.m.position.set(j.x, j.y, j.z); j.m.rotation.set(-j.pitch, j.h, j.bank); for (const s of j.fire) { s.scale.setScalar(1 + j.burn * 2.2 + R() * .3); s.material.opacity = .25 + j.burn * .75; } const n = this.g.sky.night; for (const s of j.tips) s.material.opacity = n * (this.g.time * 1.4 % 1 < .6 ? 1 : .3);
  }

  /* ---------- the missiles ---------- */
  // How hard your plane can turn at its best (m/s2). Missiles are measured against that, so every plane has a fair chance
  static nimble(t) { return Math.min(t.load, 2.9) * G * Math.sin(t.bank) * t.agile; }
  fire(j, o, n) {
    const m = this.spare.pop(); if (!m) return; const s = { m, n, x: j.x, y: j.y - 1.2, z: j.z, t: 0, side: j.side, lost: false, ...this.level(n, o) }, d = [o.x - s.x, o.y + 1 - s.y, o.z - s.z], l = Math.hypot(...d); s.d = d.map(q => q / l); m.visible = true; this.shots.push(s); this.g.sound.burst(.22, 2600, .9, 'bandpass'); this.g.sound.burst(.2, 300, .7);
  }
  // What the nth one can do: v speed, a how sharply it turns, lead how far it thinks ahead, r how close it must get
  level(n, o) { const k = n / (T.waves.length - 1); return { v: o.speed + T.speed[0] + (T.speed[1] - T.speed[0]) * k, a: Raptors.nimble(o.t) * (T.turn[0] + (T.turn[1] - T.turn[0]) * k), lead: T.lead * k, r: 2.6 + o.t.W * .14, life: 7 }; }
  // One step towards (x, y, z). Tells 'hit', 'miss' the moment it has flown past, or nothing
  static step(s, dt, x, y, z, vx, vy, vz) {
    s.t += dt; if (!s.lost) {
      let ex = x - s.x, ey = y - s.y, ez = z - s.z, d = Math.hypot(ex, ey, ez); s.dist = d; if (d < s.r) return 'hit'; if (d < 60 && s.d[0] * ex + s.d[1] * ey + s.d[2] * ez < 0 || s.t > s.life) { s.lost = true; s.left = 1.15; return 'miss'; } const t = Math.min(1.4, d / s.v) * s.lead; ex += vx * t; ey += vy * t; ez += vz * t; d = Math.hypot(ex, ey, ez) || 1; ex /= d; ey /= d; ez /= d;
      const c = clamp(s.d[0] * ex + s.d[1] * ey + s.d[2] * ez, -1, 1), a = Math.acos(c), k = a < 1e-4 ? 1 : Math.min(1, s.a / s.v * Math.min(1, s.t * 1.5) * dt / a), D = s.d; D[0] += (ex - D[0]) * k; D[1] += (ey - D[1]) * k; D[2] += (ez - D[2]) * k; const l = Math.hypot(...D) || 1; D[0] /= l; D[1] /= l; D[2] /= l;
    } else if (s.past) { const k = 1 - Math.exp(-dt * 11), D = s.d; for (let i = 0; i < 3; i++) D[i] += (s.past[i] - D[i]) * k; const l = Math.hypot(...D) || 1; for (let i = 0; i < 3; i++) D[i] /= l; } // beaten: it shoots past you and blows up ahead, where you can see it
    s.x += s.d[0] * s.v * dt; s.y += s.d[1] * s.v * dt; s.z += s.d[2] * s.v * dt; return null;
  }
  missiles(dt) {
    const g = this.g; for (const s of [...this.shots]) {
      const n = Math.ceil(dt * 90); let end = null; for (let i = 0; i < n && !end; i++) {
        const o = g.p.plane; if (!s.lost && (!o?.fly || g.wings.down)) { s.lost = true; s.left = .7; } const e = Raptors.step(s, dt / n, o?.x, (o?.y || 0) + 1, o?.z, o?.vx, o?.vy, o?.vz); if (e === 'hit') { end = 'hit'; break; } if (e === 'miss') this.missed(s);
        if (s.lost && (s.left -= dt / n) < 0) end = 'air'; if (s.t > .4 && (s.y < this.w.air.stand(s.x, s.y + 3, s.z) + .2 || s.y < LEVEL || this.w.air.inside(s.x, s.y, s.z, .2))) end = 'wall';
        { g.puff(s.x - s.d[0] * 2, s.y - s.d[1] * 2, s.z - s.d[2] * 2, 0); const q = g.pd[g.pi]; Object.assign(q, { life: 1.5, max: 1.5, s: 1.5, grow: 2.6, a: .62, c: g.sky.night > .5 ? [.5, .52, .58] : [.98, .98, 1], vx: q.vx * .6, vy: .2, vz: q.vz * .6 }); }
      }
      s.m.position.set(s.x, s.y, s.z); s.m.rotation.set(-Math.asin(clamp(s.d[1], -1, 1)), Math.atan2(s.d[0], s.d[2]), 0); if (!end) continue; if (end === 'wall' && !s.lost) this.missed(s, true); this.shots.splice(this.shots.indexOf(s), 1); s.m.visible = false; this.spare.push(s.m); if (end === 'hit') this.strike(g.p.plane, s); else this.boom(s.x, s.y, s.z, .5);
    }
  }
  missed(s, wall) {
    s.lost = true; s.left ??= .9; const o = this.g.p.plane; if (o && !wall) { const v = o.speed || 1, d = [s.x - o.x, s.y - o.y, s.z - o.z], l = Math.hypot(...d) || 1; s.past = [o.vx, o.vy, o.vz].map((q, i) => q / v + d[i] / l * .07); s.v = v + 95; }
    if (this.phase !== 'hunt') return; this.dodged++; this.g.on.toast(`${wall ? WALL : MISSED[(this.dodged - 1) % MISSED.length]}. Dodged: ${this.dodged}`); this.g.sound.burst(.3, 2200, .6, 'bandpass');
  }
  boom(x, y, z, k, vx = 0, vy = 0, vz = 0) {
    const g = this.g, d = Math.hypot(x - g.p.x, y - g.p.y, z - g.p.z), near = 1 / (1 + (d / 80) ** 2); g.sound.crash(k, near); g.sound.burst(.5 * near * k, 260, 1.3); for (let i = 0, n = 20 + k * 60; i < n; i++) { g.puff(x + (R() - .5) * 2, y + (R() - .5) * 2, z + (R() - .5) * 2, [7, 7, 5, 1][i % 4]); const q = g.pd[g.pi], a = 5 + R() * 9; q.vx = vx + (R() - .5) * a; q.vy = vy + (R() - .5) * a; q.vz = vz + (R() - .5) * a; if (i % 4 < 3) { q.s *= 1.5 + k; q.grow *= 1.5; } q.max = q.life *= 1 + R() * .5; }
  }
  // The first one hurts the plane, the second one is the end of it, and throws you out
  strike(o, s) {
    const g = this.g, hits = o.hits = (o.hits || 0) + 1, [x, y, z] = o.at(s.side * o.t.W * .3, -1, 1.2); this.boom(x, y, z, 1, o.vx * .8, o.vy, o.vz * .8); g.jolt(hits > 1 ? 1 : .8, x, y, z, true);
    if (hits < 2) { o.hurt = g.time; o.health = Math.min(o.health, .32); o.harm(0); o.bank += s.side * .7; o.v *= .92; o.climb -= .08; this.wait += 2.5; this.say(s.n % 2, 'Good hit. One more and it is garbage collected', 'bad', 3); g.on.toast(g.touchy ? 'The engine is burning. Tap Jump to get out, or keep dodging' : 'The engine is burning. F jumps out, or keep dodging'); return; }
    this.lock = false; this.pair = 0; o.harm(1); o.state = 'dead'; const w = g.walker, W = g.wings; [w.x, w.y, w.z] = o.at(0, 1, o.t.roof + 1.4); w.h = o.h; g.p.plane = null; w.root.visible = true; o.empty = o.burning = true; Object.assign(o.input, { gas: 0, brake: 0, pull: -1, steer: s.side * .6 }); W.loose.push(o); W.out(o.h); g.fall.start(o.vx * .5, Math.max(13, o.vy + 13), o.vz * .5); this.go('watch'); emit('jets_shot_you_down'); g.on.banner('EJECTED', 'The plane has been garbage collected', 'bad'); g.on.toast(g.touchy ? 'Tap Open for the parachute' : 'Space opens the parachute');
  }

  /* ---------- telling you ---------- */
  // For the screen: { mode, text, angle seen from where you look, k how close }
  warn(dt, up) {
    const g = this.g, o = g.p.plane; let best = null; if (up) for (const s of this.shots) if (!s.lost && s.dist && (!best || s.dist < best.dist)) best = s; const p = best || (up && this.lock ? this.jets[this.wave % 2] : null); if (!p) { this.threat = null; this.beep = 0; return; }
    const close = best ? clamp(1 - best.dist / T.back, 0, 1) : 0, soon = best && best.n < 2 && best.dist / Math.max(20, best.v - o.v) < T.cue, t = this.threat ||= {}; t.mode = best ? soon ? 'turn' : 'shot' : 'lock'; t.text = best ? soon ? 'Turn hard now' : `Missile ${U.near(best.dist)}` : 'Missile lock'; t.angle = wrap(Math.atan2(p.x - o.x, p.z - o.z) - g.viewYaw()); t.k = close;
    if ((this.beep = (this.beep || 0) - dt) < 0) { this.beep = best ? .3 - close * .23 : .42; g.sound.beep(best ? 1250 + close * 500 : 880, .045, .06); }
  }
  // What the cockpit has to say about it, for alarm.js: 0 nothing, 1 still broken, 2 just hit, or falling towards the ground
  hurt() { const g = this.g, o = g.p.plane; if (!o?.fly || !o.hits || g.wings.down) return 0; return g.time - o.hurt < T.shock || o.vy < -T.sink && o.high < 140 ? 2 : 1; }
  // How much of the siren reaches you: it stands at the control tower
  heard() { const p = this.g.p, d = Math.hypot(p.x - 418, p.y, p.z - 146); return 1 / (1 + (d / 800) ** 2); }
  // The roar of the nearest one, for audio.js
  roar() { if (this.phase === 'off') return 0; let k = 0; for (const j of this.jets) if (j.m.visible) k = Math.max(k, (.5 + j.burn * .5) / (1 + (Math.hypot(j.x - this.g.p.x, j.y - this.g.p.y, j.z - this.g.p.z) / 38) ** 2)); return k; }
}
