// Life on Null Beach. Everyone has something to do for a while, then picks something else.
//   sun (lie on a towel or lounger), sit, read, walk the shore, paddle, look at the sea, chat, and play: volleyball, catch, football
//   They come out by day and in good weather. After dark a few stay round a fire or stroll along the water.
import * as THREE from '../lib/three.js';
import { groundHeight, strand } from './world.js';
import { someone, dress, summer } from './figure.js';
import { REST } from './people.js';
import { seaLevel, depth } from './sea.js';
import { walk, pace } from './gait.js';
import { threat, start, dodging } from './dodge.js';
import { BEACH } from './tuning.js';

const R = Math.random, pick = a => a[(R() * a.length) | 0], span = ([a, b]) => a + R() * (b - a), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), SKINS = ['#ecc4a6', '#e2b18c', '#d6a077', '#c98f68', '#b27a50', '#8d5a3c', '#6d4430', '#4f3022'], HAIR = ['#17120f', '#2e1d14', '#4a2e1c', '#a8743a', '#d9b56a'], TOPS = ['#e0402f', '#2f9bb3', '#f3c13a', '#f4f1ea', '#e87aa6', '#3f6fb0', '#ff8a5c', '#54b88a'], SHORTS = ['#2c3a55', '#e0402f', '#2f9bb3', '#f3c13a', '#f4f1ea', '#54b88a', '#8a4b8a'];
// Someone dressed for the beach
function bather(boat) { const p = summer(someone(), boat); return { ...p, lean: p.who.bend }; }

export class Beach {
  constructor(game, lite) {
    this.g = game; this.p = []; this.balls = []; this.games = []; this.camps = game.world.camps; this.time = 0; this.count = 0; const add = o => { const q = { ...bather(o.night || o.both || o.act === 'vendor'), x: 0, y: 0, z: 0, h: 0, ph: R() * 6, hop: 0, v0: 1.1 + R() * .5, go: null, left: 0, on: false, beach: true, order: R(), act: 'idle', ...o }; q.v = q.v0; this.p.push(q); return q; };
    this.ballMesh(game.scene); const n = lite ? BEACH.lite : BEACH.people; this.camps.forEach((c, i) => { c.busy = [null, null]; }); 
    this.game('volley', BEACH.court, 4, add); this.game('catch', { x: 66, z: 292 }, 2, add); this.game('foot', { x: -70, z: 293 }, 3, add); if (!lite) { this.game('catch', { x: -196, z: 294 }, 2, add); this.game('foot', { x: 262, z: 293 }, 3, add); }
    for (const x of BEACH.towers) add({ act: 'guard', post: { x, z: 293.35, y: 2.36 }, order: 0 }); for (const x of BEACH.carts) add({ act: 'vendor', post: { x, z: 272.1, h: Math.PI }, order: 0 }); // the lifeguard and the vendors have work to do
    for (const q of this.p) if (q.act === 'guard') q.who = dress([q.who.look[0], 2, 0, 4], pick(SKINS), '#e0402f', '#e0402f', pick(HAIR));
    for (let i = 0; i < 3; i++) this.pair(add); while (this.p.length < n) add({}); for (let i = 0; i < 4; i++) { const q = add({ act: 'fire', night: true, order: i / 9 }), a = i * 1.45 + .5; q.post = { x: BEACH.fire.x + Math.sin(a) * 2.1, z: BEACH.fire.z + Math.cos(a) * 2.1, h: a + Math.PI }; }
    for (const [x, z] of [[24, 281], [-34, 283], [140, 279], [-150, 281]]) this.ball(x, z, .3, 0); this.settle();
  }
  pair(add) { const a = add({ act: 'stroll', both: true }), b = add({ act: 'stroll', both: true, mate: a }); b.v0 = a.v0; a.with = b; a.x = -300 + R() * 600; a.dir = R() < .5 ? 1 : -1; }

  /* ---------- balls ---------- */
  ballMesh(scene) {
    const g = new THREE.SphereGeometry(1, 18, 12), P = g.attributes.position, c = new Float32Array(P.count * 3), C = ['#ffffff', '#e0402f', '#ffffff', '#f3c13a', '#ffffff', '#2f9bb3'].map(h => new THREE.Color(h)); for (let i = 0; i < P.count; i++) { const k = C[Math.floor((Math.atan2(P.getZ(i), P.getX(i)) / 6.2832 + .5) * 5.99) % 6]; c.set([k.r, k.g, k.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), 12); m.castShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); this.o = new THREE.Object3D();
  }
  ball(x, z, r = .3, tint = 0) { const b = { x, z, y: groundHeight(x, z) + r, r, home: [x, z], vx: 0, vy: 0, vz: 0, spin: new THREE.Quaternion(), kind: 'ball' }; this.balls.push(b); this.mesh.setColorAt(this.balls.length - 1, new THREE.Color(tint || '#ffffff')); return b; }
  // Loose balls roll, bounce and stay on the sand. Walk into one and it goes.
  roll(b, dt) {
    const g = this.g, p = g.p, w = g.walker; if (!p.car && !w.seat) { const dx = b.x - w.x, dz = b.z - w.z, d = Math.hypot(dx, dz); if (d < b.r + .34 && b.y < w.y + 1.3 && w.v > .6) this.kick(b, dx / d, dz / d, 1.5 + w.v * .95, 1 + w.v * .32); } else if (p.car) { const c = p.car, d = Math.hypot(b.x - c.x, b.z - c.z); if (d < c.t.W / 2 + 1 && c.speed > 1.5) this.kick(b, (b.x - c.x) / d, (b.z - c.z) / d, c.speed * 1.1, 3 + c.speed * .2); }
    if (b.still) return; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const [hx, hz] = b.home, f = groundHeight(b.x, b.z), lv = seaLevel(b.x, b.z); if (Math.abs(b.x - hx) > 26) { b.vx = -Math.sign(b.x - hx) * Math.abs(b.vx) * .5; b.x = hx + Math.sign(b.x - hx) * 26; } if (b.z < 267.5) { b.z = 267.5; b.vz = Math.abs(b.vz) * .5; } g.world.col.test(b.x, b.y, b.z, b.r, (nx, nz, d) => { b.x += nx * d; b.z += nz * d; const k = b.vx * nx + b.vz * nz; if (k < 0) { b.vx -= 1.6 * k * nx; b.vz -= 1.6 * k * nz; } });
    if (b.z > 306 && lv > f + .05) { b.vz -= dt * 2.2; if (b.y < lv + b.r * .5) { b.y = lv + b.r * .5; b.vy = 0; b.vx *= 1 - dt * 1.4; b.vz *= 1 - dt * .6; } } else if (b.y < f + b.r) { b.y = f + b.r; b.vy = Math.abs(b.vy) > .9 ? Math.abs(b.vy) * .58 : 0; const q = Math.exp(-dt * 1.5); b.vx *= q; b.vz *= q; if (!b.vy && Math.hypot(b.vx, b.vz) < .15) b.still = true; }
    const s = Math.hypot(b.vx, b.vz); if (s > .02) b.spin.premultiply((this.q ||= new THREE.Quaternion()).setFromAxisAngle((this.ax ||= new THREE.Vector3()).set(b.vz / s, 0, -b.vx / s), s * dt / b.r));
  }
  kick(b, dx, dz, v, up) { b.still = false; b.vx = dx * v; b.vz = dz * v; b.vy = up; this.g.sound.burst(.1, 420, .1); }
  nearBall(p) { let best = null, bd = 1.7; for (const b of this.balls) { if (b.game) continue; const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < bd && b.y < p.y + 1.5) { bd = d; best = b; } } return best; }

  /* ---------- ball games ---------- */
  // One player sends the ball to another, who runs to where it will come down. Now and then somebody misses.
  game(kind, c, n, add) { const G = { kind, x: c.x, z: c.z, who: [], pause: 1 + R() * 2, touch: 0, side: 0 }; for (let i = 0; i < n; i++) { const q = add({ act: 'play', G, slot: i, order: i < 2 ? .2 : .22 }); G.who.push(q); } G.ball = this.ball(c.x, c.z, kind === 'volley' ? .16 : .17, kind === 'foot' ? '#ffffff' : '#ffe27a'); G.ball.game = G; this.games.push(G); for (const q of G.who) { q.home = this.stand(G, q.slot); q.x = q.home.x; q.z = q.home.z; } }
  stand(G, i) { if (G.kind === 'volley') { const s = i < 2 ? -1 : 1; return { x: G.x + s * (3.3 + (i % 2) * 2.2), z: G.z + (i % 2 ? -1.7 : 1.7), s }; } const n = G.who.length || 2, k = G.kind === 'catch' ? 2 : 3, a = i / k * 6.283 + .4; return { x: G.x + Math.cos(a) * (k === 2 ? 5 : 4.2), z: G.z + Math.sin(a) * (k === 2 ? 1.8 : 4.2) }; }
  send(G, from, to) {
    const b = G.ball, V = G.kind === 'volley', y1 = G.kind === 'foot' ? .2 : V ? 2.05 : 1.35; let x = to.home.x, z = to.home.z; if (V) { x = G.x + to.home.s * (1.6 + R() * 5); z = G.z + (R() - .5) * 6; } else { x += (R() - .5) * 2.6; z += (R() - .5) * 2.6; } const reach = V ? 4 : 2.2, dx = x - to.x, dz = z - to.z, d = Math.hypot(dx, dz); if (d > reach) { x = to.x + dx / d * reach; z = to.z + dz / d * reach; }
    const T = G.kind === 'foot' ? .9 + R() * .3 : V ? 1.25 + R() * .45 : 1.1 + R() * .35, gy = groundHeight(x, z); G.t = T; G.to = to; G.spot = { x, z }; G.miss = R() < (V ? .1 : .06); b.vx = (x - b.x) / T; b.vz = (z - b.z) / T; b.vy = (gy + y1 - b.y) / T + 4.9 * T; b.still = false; from.swing = .45; if (Math.hypot(b.x - this.g.p.x, b.z - this.g.p.z) < 45) this.g.sound.burst(.05, V ? 700 : 480, .07);
  }
  play(G, dt) {
    const b = G.ball, on = G.who.filter(q => q.on && q.hop <= 0 && !q.busy && q.act === 'play'); G.live = on.length === G.who.length; if (!G.live) { if (!b.still) this.roll(b, dt); G.to = null; G.pause = 1.5; return; }
    if (G.held) { const q = G.held; b.x = q.x + Math.sin(q.h) * .35; b.z = q.z + Math.cos(q.h) * .35; b.y = groundHeight(q.x, q.z) + (G.kind === 'foot' ? b.r : 1.25); b.vx = b.vy = b.vz = 0; if ((G.pause -= dt) <= 0) { G.held = null; G.touch = 0; this.send(G, q, this.mate(G, q, true)); } return; }
    if (!G.to) { this.roll(b, dt); if ((G.pause -= dt) <= 0) { const q = G.fetch ||= on.reduce((a, c) => Math.hypot(c.x - b.x, c.z - b.z) < Math.hypot(a.x - b.x, a.z - b.z) ? c : a); q.go = { x: b.x, z: b.z, fast: true }; if (Math.hypot(q.x - b.x, q.z - b.z) < .7) { G.fetch = null; G.held = q; q.go = { ...q.home }; G.pause = 1.8; } } return; }
    G.t -= dt; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.spin.premultiply((this.q ||= new THREE.Quaternion()).setFromAxisAngle((this.ax ||= new THREE.Vector3()).set(.6, 0, .8), dt * 5)); G.to.go = { ...G.spot, fast: true, look: b };
    if (G.t <= 0) { const q = G.to; if (G.miss || Math.hypot(q.x - G.spot.x, q.z - G.spot.z) > 1.1) { G.to = null; G.pause = 1 + R(); G.fetch = null; return; } if (G.kind === 'catch') { G.held = q; G.pause = .5 + R() * .9; G.to = null; return; } G.touch++; this.send(G, q, this.mate(G, q)); }
  }
  mate(G, q, serve) { const o = G.who.filter(w => w !== q); if (G.kind !== 'volley') return pick(o); const own = o.find(w => w.home.s === q.home.s), over = o.filter(w => w.home.s !== q.home.s); const cross = serve || G.touch >= 3 || R() < .3; if (cross) G.touch = 0; return cross ? pick(over) : own; }

  /* ---------- people ---------- */
  weather() { const s = this.g.sky, h = s.hours, day = clamp((h - 7.2) / 2, 0, 1) * clamp((19.4 - h) / 1.8, 0, 1); return { day: day * ({ clear: 1, cloudy: .6, fog: .3, rain: .06, storm: 0, snow: .05 }[s.weather] ?? 1), night: h > 19.2 || h < 2.5 ? ({ clear: 1, cloudy: 1, fog: .6 }[s.weather] || 0) : 0 }; }
  wants(q, W) { if (q.night) return W.night > .5; if (q.act === 'stroll' && q.both) return q.order < Math.max(W.day, W.night * .6) || (q.mate || {}).on; return q.order < W.day; }
  seen(q, m = 0) { const p = this.g.p; return Math.hypot(q.x - p.x, q.z - p.z) < 14 + m || this.g.inView(q.x, q.z, 240); }
  // Pick something new to do
  choose(q) {
    this.free(q); const k = R(); q.who.bend = q.lean; q.pose = null; q.wade = false; const near = c => Math.hypot(c.x - q.x, c.z - q.z);
    if (k < .52) { const c = this.camps.filter(c => c.spots.some((s, i) => this.open(c, i))).sort((a, b) => near(a) * (.4 + R()) - near(b) * (.4 + R()))[0]; if (c) { const i = c.spots.findIndex((s, i) => this.open(c, i)), s = c.spots[i]; c.busy[i] = q; q.camp = [c, i]; if (s.thing) s.thing.busy[0] = true; q.act = 'rest'; q.pose = s.lounger ? pick(['lounge', 'lounge', 'read']) : pick(['floor', 'back', 'back', 'floor']); q.go = { x: s.x, z: s.z, h: s.h }; q.left = span(BEACH.rest); return; } }
    if (k < .72) { q.act = 'paddle'; q.wade = true; q.go = this.shore(q.x + (R() - .5) * 30, 312.5 + R() * 3.2); q.left = span([14, 34]); return; }
    if (k < .88) { q.act = 'look'; q.go = this.shore(q.x + (R() - .5) * 40, 305.5 + R() * 2.5); q.go.h = (R() - .5) * .8; q.left = span([8, 22]); return; }
    q.act = 'stroll'; q.dir = R() < .5 ? 1 : -1; q.left = span([25, 60]); q.go = null;
  }
  open(c, i) { const s = c.spots[i]; return !c.busy[i] && !(s.thing && (s.thing.busy[0] || s.thing.knock?.gone)); }
  free(q) { if (!q.camp) return; const [c, i] = q.camp; c.busy[i] = null; const t = c.spots[i].thing; if (t) t.busy[0] = this.g.walker.seat?.thing === t; q.camp = null; }
  shore(x, z) { x = clamp(x, -325, 325); if (Math.abs(x) < 15) x = x < 0 ? -15 : 15; if (x > 8 && x < 50 && z > 322) z = 316; return { x, z: strand(x, z) }; }
  // Everyone in place at once, for the first look
  settle() { const W = this.weather(); for (const q of this.p) { q.on = this.wants(q, W); if (q.post) Object.assign(q, { x: q.post.x, z: q.post.z, h: q.post.h || 0 }); else if (q.act === 'stroll') { if (!q.mate) { q.z = strand(q.x, 307.5); } } else if (q.act !== 'play') { q.x = (R() < .5 ? -1 : 1) * (55 + R() * 260); q.z = strand(q.x, 280 + R() * 22); this.choose(q); if (q.go) { q.x = q.go.x; q.z = q.go.z; q.h = q.go.h ?? R() * 6; if (q.act === 'rest') q.down = 1; } } } }

  update(dt) {
    const g = this.g, p = g.p, live = p.z > BEACH.wake && p.z < 420; this.time += dt; this.draw = live; if (!live && this.time % 1 > dt) return; const W = this.weather(); this.count = 0; // from far away nobody can tell, so they only keep up with the clock
    for (const q of this.p) {
      const want = this.wants(q, W); if (!q.on) { if (want && !this.seen(q, 30)) { q.on = true; q.hop = 0; q.dodge = null; q.left = 0; q.act0 = null; if (q.post) Object.assign(q, { x: q.post.x, z: q.post.z, h: q.post.h || 0 }); else if (q.act === 'home') q.act = q.G ? 'play' : 'idle'; } continue; } this.count++;
      if (!want && !this.seen(q)) { this.free(q); q.on = false; q.down = 0; if (q.act !== 'home' && !q.G && !q.post && !q.both) q.act = 'idle'; q.busy = false; continue; } if (!want && !q.post && !q.both && q.act !== 'home') { this.free(q); q.act = 'home'; q.pose = null; q.go = { x: q.x + (R() - .5) * 12, z: 266 }; }
      if (want && q.act === 'home') { q.act = q.G ? 'play' : 'idle'; q.go = null; }
      this.person(q, dt);
    }
    const F = g.world.fire, lit = W.night > .5 && this.p.some(q => q.act === 'fire' && q.on); this.lit = lit; if (lit && Math.hypot(F.x - p.x, F.z - p.z) < 90) { if (R() < dt * 38) g.puff(F.x, .3 + R() * .3, F.z, 7); if (R() < dt * 3) g.puff(F.x, .8, F.z, 1); } this.glow(lit);
    if (live) { for (const G of this.games) this.play(G, dt); for (const b of this.balls) if (!b.game) this.roll(b, dt); }
  }
  person(q, dt) {
    const g = this.g; q.ph += dt; q.pv = (q.pv || 0) + (q.v - (q.pv || 0)) * Math.min(1, dt * 7); if (!(q.hop > 0)) q.st += pace(q.pv, dt, q.size, q.walk); if (q.swing > 0) q.swing -= dt; 
    this.col ||= { blocked: (x, y, z, r) => z > strand(x, 314) || g.world.col.blocked(x, y, z, r) }; /* nobody dives into the sea */ let t = null; if (!q.dodge && !q.post?.y) for (const c of g.bodies.movers) if (t = threat(q, c)) break; if (t) { // nobody can reach the lifeguard up there
      const lie = q.down > .5, r = REST[q.pose] || REST.floor; q.who.bend = lie ? 0 : q.lean; start(q, t, this.col, !lie ? walk(q.st, (q.pv || 0) / q.size, q.walk, this.time) : q.pose === 'back' ? [-.02, -.5, .12, .1, .03, 1.15] : [r[0], r[1], r[2], r[3], r[4], r[5], 0, 0, r[7], r[8], 0, 0, r[9], r[6]], lie && (q.pose === 'back' ? 'back' : 'sit'), g.vehicles); if (!q.post && !q.G) { this.free(q); q.act = 'idle'; q.go = null; q.left = 2 + R() * 2; } q.down = 0; if (t.sp > 3.5 && t.c === (g.p.car || g.p.boat)) g.police.minor(); }
    if (q.dodge) { q.who.bend = q.lean; dodging(q, dt, g.vehicles, this.col, g.crowd.fx, this.time); q.v = q.pv = 0; if (!q.post) q.z = Math.min(strand(q.x, 314), q.z); return; }
    const held = q.hold != null; q.busy = held || q.curious && q.act !== 'rest'; if (held) { q.says = q.says || 0; if (!q.down) q.h += wrap(q.hold - q.h) * Math.min(1, dt * 5.5); q.go2 = null; q.v = 0; this.level(q); return; }
    if (q.post && !q.post.y && !q.go && Math.hypot(q.x - q.post.x, q.z - q.post.z) > .2) q.go = { h: 0, ...q.post }; // jumped out of the way: back to work
    if (q.act === 'home' && !q.go) { q.dir ||= R() < .5 ? 1 : -1; if (Math.abs(q.x) > 315) q.dir = -Math.sign(q.x); q.go = { x: q.x + q.dir * (14 + R() * 14), z: 262 + q.order * 4 }; } // off along the boulevard until you look away
    if (!q.G && !q.post && q.act !== 'home' && q.act !== 'stroll' && !q.go) { q.left -= dt; if (q.act === 'paddle' && !q.wet && R() < dt * .25) q.go = this.shore(q.x + (R() - .5) * 6, 312.4 + R() * 3.4); if (q.left <= 0) { q.act = 'idle'; if (q.down > 0 && q.camp) { q.down = Math.max(0, q.down - dt * 1.6); return this.level(q); } this.choose(q); } }
    if (q.act === 'stroll') { this.stroll(q, dt); if (q.mate) { q.wet = depth(q.x, q.z, q.y); return this.level(q); } }
    if (q.act === 'play' && q.G.live && !q.go) { const G = q.G; if (Math.hypot(q.x - q.home.x, q.z - q.home.z) > .7) q.go = { ...q.home }; else q.h += wrap(Math.atan2(G.ball.x - q.x, G.ball.z - q.z) - q.h) * Math.min(1, dt * 6); }
    const goal = q.go; let sp = 0; if (goal && !(q.down > 0)) { const dx = goal.x - q.x, dz = goal.z - q.z, d = Math.hypot(dx, dz), top = (goal.fast ? 4.4 : q.act === 'home' ? q.v0 * 1.3 : q.v0) / (1 + (q.wet || 0) * 1.4) * (q.curious ? .35 : 1); if (d < .12 || goal.fast && d < .3) { if (goal.h != null) { const t = wrap(goal.h - q.h); q.h += t * Math.min(1, dt * 7); if (Math.abs(t) < .1) q.go = null; } else q.go = null; if (goal.fast) q.go = null; } else { sp = Math.min(top, d / dt); let hx = dx / d, hz = dz / d; for (const o of this.p) if (o !== q && o.on && !o.G && Math.abs(o.x - q.x) < 1 && Math.abs(o.z - q.z) < 1 && d > 1.4) { const ox = q.x - o.x, oz = q.z - o.z, l = Math.hypot(ox, oz) || .1; if (l < .9) { hx += ox / l * (.9 - l) * 2; hz += oz / l * (.9 - l) * 2; } } q.x += hx * sp * dt; q.z += hz * sp * dt; const face = goal.look && d < 2.5 ? Math.atan2(goal.look.x - q.x, goal.look.z - q.z) : Math.atan2(hx, hz); q.h += wrap(face - q.h) * Math.min(1, dt * 8); g.world.col.test(q.x, groundHeight(q.x, q.z), q.z, .32, (nx, nz, e) => { q.x += nx * e; q.z += nz * e; q.x += nz * e * .8; }); } }
    if (goal && q.go === goal && sp > .2) { const d = Math.hypot(goal.x - q.x, goal.z - q.z); if (q.aim !== goal || d < q.best - .25) { q.aim = goal; q.best = d; q.stuck = 0; } else if ((q.stuck += dt) > 3) { // something is in the way: give up and do something else
      q.stuck = 0; q.go = null; if (q.act === 'home') q.dir = -(q.dir || 1); else if (q.post) { if (!this.seen(q)) Object.assign(q, { x: q.post.x, z: q.post.z, h: q.post.h || 0 }); } else if (!q.G) { this.free(q); q.act = 'idle'; q.left = 0; } } }
    q.v = sp; if (q.act === 'rest' && !q.go) q.down = Math.min(1, (q.down || 0) + dt * 1.4); else if (q.down > 0) q.down = Math.max(0, q.down - dt * 1.6); this.level(q);
    q.wet = depth(q.x, q.z, q.y); if (q.wet > .03 && Math.hypot(q.x - g.p.x, q.z - g.p.z) < 26) { if ((q.sp = (q.sp || R()) - dt) <= 0) { q.sp = sp > .3 ? .38 : 1.4 + R(); g.world.sea.ring(q.x, q.z, sp > .3 ? .6 : .35); if (sp > .3 || q.act === 'paddle' && R() < .4) for (let i = 0; i < 3; i++) g.puff(q.x + Math.sin(q.h) * .3, seaLevel(q.x, q.z) + .06, q.z + Math.cos(q.h) * .3, 6); } }
  }
  level(q) { q.y = q.post?.y ?? groundHeight(q.x, q.z); }
  // Along the water's edge, alone or side by side, turning round at the pier and the ends of the beach
  stroll(q, dt) {
    if (q.mate) { // keeps up with the other one, on foot like anybody else
      const a = q.mate, x = a.x - Math.cos(a.h) * .8, z = a.z + Math.sin(a.h) * .8, dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); q.on = a.on; q.go = null; q.says = a.says0 > 0 ? 0 : .5;
      if (d > 9 && !(q.beside && this.seen(q))) { q.x = x; q.z = z; q.h = a.h; q.v = a.v; q.beside = true; return; } if (a.hold != null || a.hop > 0) { q.h += wrap(Math.atan2(a.x - q.x, a.z - q.z) - q.h) * Math.min(1, dt * 4); q.v = 0; return; }
      const s = Math.min(d, a.v0 * 1.9 * dt); if (d > .001) { q.x += dx / d * s; q.z += dz / d * s; } q.v += (s / dt - q.v) * Math.min(1, dt * 8); q.h += wrap((d > .6 ? Math.atan2(dx, dz) : a.h) - q.h) * Math.min(1, dt * 6); return;
    }
    const b = q.with; if (b?.on && b.beside && (b.hold != null || b.hop > 0 || Math.hypot(b.x - q.x, b.z - q.z) > 2.4)) { q.go = null; q.h += wrap(Math.atan2(b.x - q.x, b.z - q.z) - q.h) * Math.min(1, dt * 4); return; } // wait for them
    q.dir ||= 1; q.says0 = Math.sin(this.time * .4 + q.order * 9); if (!q.both) { q.left -= dt; if (q.left <= 0) { q.act = 'idle'; q.go = null; q.left = 0; return; } } const ahead = q.x + q.dir * 6; if (Math.abs(ahead) > 326 || Math.abs(ahead) < 14) q.dir = -q.dir; q.go = { x: q.x + q.dir * 3, z: strand(q.x + q.dir * 3, 307.3 + Math.sin(q.x * .05 + q.order * 6) * 1.1) };
  }

  // A pool of firelight on the sand
  glow(on) { if (!this.light) { const m = new THREE.Mesh(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.g.world.glowTex, color: '#ff8a30', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.renderOrder = -2; m.position.set(this.g.world.fire.x, .04, this.g.world.fire.z); this.light = m; this.g.scene.add(m); } this.light.visible = on; this.light.material.opacity = .5 + Math.sin(this.time * 9) * .05 + Math.sin(this.time * 23) * .04; }

  // Draw into the same pools as everyone else in town
  put(near, far, eye, sight) {
    if (!this.draw) { this.mesh.visible = false; return; } this.mesh.visible = true; const o = this.o; o.scale.setScalar(1);
    for (const q of this.p) {
      if (!q.on) continue; const dx = q.x - eye.x, dz = q.z - eye.z, d = Math.hypot(dx, dz); if (d > 240 || !sight.sees(q.x, q.y + 1, q.z, 2 + d * .12)) continue; const set = d < 26 && near[q.kind].n < (this.g.crowd.close ?? 24) ? near : far, P = set[q.kind], k = q.down || 0, e = k * k * (3 - 2 * k), g = q.says > 0 ? Math.sin(q.ph * 5 + q.order * 9) * .16 : 0; o.position.set(q.x, q.y, q.z); o.rotation.set(0, q.h, 0, 'YXZ'); o.scale.setScalar(q.size); q.who.bend = q.lean; let a = walk(q.st, (q.pv || 0) / q.size, q.walk, this.time); const drop = a.drop * q.size; if (q.says > 0) { a[3] = -.32 + g; a[9] = -1.15 + g * 1.6; } if (q.dodge) { P.put(q.dodge.m, q.who, ...q.dodge.N); continue; } if (!(k > 0)) o.position.y += drop;
      if (k > 0 && q.pose === 'back') { o.rotation.x = -Math.PI / 2 * e; o.position.y += .13 * e; o.position.x += Math.sin(q.h) * .82 * e * q.size; o.position.z += Math.cos(q.h) * .82 * e * q.size; const b = Math.sin(q.ph * 1.3) * .02; a = [-.02, -.5 * e, .12, -2.9 * e * (q.order > .5 ? 1 : 0) + .1, .03, 1.15 * e + b]; } else if (k > 0) { const r = REST[q.pose] || REST.floor, b = Math.sin(q.ph * 1.3) * .02; a = [r[0] * e, r[1] * e, (r[2] + b) * e, (q.says > 0 ? -.35 + g : r[3] - b) * e, r[4] * e, r[5] * e, 0, 0, -.2 + (r[7] + .2) * e, -.2 + ((q.says > 0 ? -1.2 + g : r[8]) + .2) * e, 0, 0, r[9] * e]; q.who.bend = r[6] * e; o.position.y -= (q.pose === 'floor' ? .8 : .42) * e * q.size; } else if (q.act === 'fire' && q.v < .1) { a = [-1.5, -1.42, -.7, q.says > 0 ? -.9 + g : -.6 + Math.sin(q.ph) * .05, 1.25, 1.1]; o.position.y -= .56 * q.size; } else if (q.swing > 0 && q.G) { const u = Math.sin(q.swing / .45 * Math.PI); if (q.G.kind === 'foot') a = [-1.0 * u, .3 * u, -.4 * u, .5 * u, .2, .2]; else if (q.G.kind === 'volley') a = [.1, -.1, -2.7 * u, -2.7 * u, .3 * u, .3 * u]; else a = [.2, -.3, -.1, -2.2 * u, .1, .1]; } else if (q.G?.held === q && q.G.kind !== 'foot') { a[2] = a[3] = -.75; a[8] = a[9] = -.95; a[10] = 0; } else if (q.G?.to === q && q.G.kind !== 'foot' && q.G.t < .55) { a[2] = a[3] = -1.6; a[8] = a[9] = -1; a[10] = 0; } else if (q.act === 'paddle' && q.wet > .05 && q.v < .2) { const u = Math.sin(q.ph * 3 + q.order * 9), j = q.order > .55 ? Math.max(0, u) : 0; o.position.y += j * .28; a = [-.15 * j, .1, -.5 - j * 1.6, -.5 - j * 1.6 + u * .2, .25 * j, .2]; } else if (q.act === 'guard') a = [.03, -.03, -.15, Math.sin(q.ph * .3) > .6 ? -2.15 : -.1, .03, .03]; else if (q.act === 'vendor' && q.v < .1) a = [.03, -.03, -.75 + Math.sin(q.ph * 1.7) * .12, -.75 + Math.cos(q.ph * 1.4) * .14, .03, .03];
      o.updateMatrix(); P.put(o.matrix, q.who, ...a);
    }
    o.rotation.set(0, 0, 0, 'XYZ'); let n = 0; for (const b of this.balls) { o.position.set(b.x, b.y, b.z); o.quaternion.copy(b.spin); o.scale.setScalar(b.r); o.updateMatrix(); this.mesh.setMatrixAt(n++, o.matrix); } this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; o.rotation.set(0, 0, 0);
  }
}
