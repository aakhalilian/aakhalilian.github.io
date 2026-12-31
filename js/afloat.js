// Life on the water: boats that are going somewhere, each with someone at the wheel, people on the boats at anchor and on the docks, and the wakes behind it all.
// They keep to the right, crawl past the marina, and stop when you come alongside. Swap with one and its skipper sails off in the boat you had.
import * as THREE from '../lib/three.js';
import { CRAFT, AFLOAT as T } from './tuning.js';
import { LEVEL, seaLevel, foamTexture } from './sea.js';
import { someone, summer } from './figure.js';
import { walk, pace, attend, gesture } from './gait.js';
import { flee, back } from './bodies.js';
import { stream } from './nature.js';
import { surface } from './sky.js';

const R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), M = new THREE.Matrix4(), N = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P0 = new THREE.Vector3(), ONE = new THREE.Vector3(), STEP = 6;
// Round trips: [x, z, seconds to wait there]. low: goes under the bridge, so nothing tall
const river = (from, to, off) => { const l = []; for (let z = from; z >= to; z -= 40) l.push([stream(z) + off, z]); return l; };
const TRIPS = {
  south: { who: ['cruiser1', 'runabout2', 'dinghy0', 'sloop1'], P: [[-1018, -14], [-990, -16], [-966, -8], [-961, 40], [-961, 100], [-961, 150], [-966, 192], [-992, 212], [-1016, 180], [-1020, 80]] },
  north: { who: ['runabout0', 'cruiser2', 'dinghy1', 'runabout1'], P: [[-1018, -44], [-990, -42], [-966, -52], [-961, -100], [-961, -160], [-961, -210], [-966, -250], [-992, -272], [-1016, -240], [-1020, -140]] },
  coast: { who: ['runabout1', 'cruiser0', 'yacht0', 'runabout0', 'trawler1', 'runabout2'], P: [[-1040, 250], [-980, 380], [-820, 455], [-560, 480], [-300, 505], [0, 515], [260, 500], [440, 440], [560, 400], [560, 320], [440, 310], [350, 370], [250, 462], [60, 452], [-120, 462], [-330, 440], [-560, 425], [-800, 400], [-920, 320], [-985, 250]] },
  tour: { low: true, who: ['runabout1', 'dinghy1', 'runabout2', 'runabout0', 'dinghy2'], P: [[-383, 300], ...river(240, -280, 11), ...river(-310, -390, 0), [-596, -430], [-642, -502], [-705, -592], [-830, -645], [-960, -660], [-1035, -580], [-1048, -400], [-1046, -100], [-1046, 200], [-960, 345], [-850, 398], [-620, 400], [-460, 372]] },
  bay: { who: ['runabout2', 'cruiser1', 'sail1'], P: [[440, -208], [520, -205], [605, -206], [630, -240], [630, -330], [632, -400], [690, -430], [760, -430], [830, -480], [760, -520], [690, -470], [622, -390], [612, -330], [590, -285], [520, -262], [450, -240]] },
  round: { who: ['yacht0', 'trawler0', 'runabout0', 'sail1'], P: [[520, 620], [700, 590], [860, 540], [880, 300], [884, 0], [880, -300], [850, -460], [900, -560], [990, -460], [1000, -100], [1000, 300], [940, 560], [780, 660], [620, 680]] },
  line: { v: 9, who: ['bus0', 'bus1'], P: [[-440, 288], [-505, 286.5, 14], [-560, 296], [-566, 330], [-500, 356], [-380, 402], [-200, 474], [-60, 478], [6, 470], [60, 440], [64, 412], [40, 399], [14, 397.5, 14], [-30, 402], [-120, 452], [-310, 450], [-395, 400], [-425, 330]] },
  open: { who: ['sail0', 'sail2', 'sail1', 'yacht1', 'sail0', 'tug0'], P: [[-1200, -160], [-1230, 120], [-1120, 420], [-860, 590], [-500, 640], [-100, 610], [260, 640], [540, 580], [600, 460], [540, 420], [300, 555], [0, 565], [-400, 570], [-800, 520], [-1060, 340], [-1130, 60], [-1120, -120], [-1160, -220]] },
};
const PULL = [-.07, .09, -.5, -.5, .06, .1, 0, 0, -.95, -.95, 0, 0, .06], SEAT = [-1.5, -1.46, -.62, -.62, 1.42, 1.38, 0, 0, -.62, -.62, 0, 0, .03], REST = [-1.5, -1.46, -.12, -.08, 1.42, 1.38, 0, 0, -.98, -1.02, 0, 0, 0, .02];
// Is this place in the marina or in the canal, where nobody makes waves?
const calm = (x, z) => x < -862 && x > -980 && z > -262 && z < 200 ? 4.5 : Math.abs(x + 394) < 70 && z < 215 && z > -330 ? 7 : 99;

function trip(q) {
  const c = new THREE.CatmullRomCurve3(q.P.map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'centripetal'), n = Math.round(c.getLength() / STEP), p = c.getSpacedPoints(n).slice(0, n).map(v => [v.x, v.z]), stops = new Map();
  for (const w of q.P) if (w[2]) { let k = 0, best = 1e9; p.forEach((a, i) => { const d = Math.hypot(a[0] - w[0], a[1] - w[1]); if (d < best) { best = d; k = i; } }); stops.set(k, w[2]); } return { ...q, p, n, stops };
}

export class Afloat {
  constructor(game) {
    this.g = game; this.w = game.world; this.helm = game.helm; this.trips = Object.entries(TRIPS).map(([name, q]) => ({ name, ...trip(q) })); this.crews = []; this.p = []; this.time = 0;
    for (const t of this.trips) t.who.forEach((w, i) => { const c = { trip: t, kind: w.slice(0, -1), k: +w.at(-1), s: (i + .35) / t.who.length * t.n % t.n, v: 0, wait: 0, stuck: 0, rev: 0, hold: 0, boat: null, who: /^(bus|tug|trawler)/.test(w) ? someone() : summer(someone(), true), more: Array.from({ length: 8 }, () => /^(bus|tug|trawler)/.test(w) ? someone() : summer(someone(), true)), pals: (i * 7 + w.length) % 3, trail: [] }; this.crews.push(c); this.launch(c); });
    // People on the docks, up and down all day
    for (const [a, b, z] of this.w.dockLines) for (let i = 0; i < T.dock; i++) this.p.push({ ...summer(someone(), true), a: a + 1, b: b - 1, z0: z, x: a + (b - a) * R(), z, y: -.92, d: R() < .5 ? 1 : -1, stay: R() * 9, turn: R() < .5 ? 0 : Math.PI, yaw: null, h: 0, hop: 0, on: true, group: 'dock', go: true }); this.aboard = new Map();
    this.wakes(); this.lamps();
  }
  // Put a skipper in a new boat at its place on the trip
  launch(c) {
    const b = this.w.roamer(c.kind, c.k), [x, z] = c.trip.p[c.s | 0], n = c.trip.p[((c.s | 0) + 1) % c.trip.n]; Object.assign(b, { x, z, a: Math.atan2(n[0] - x, n[1] - z) }); c.trail.length = 0; this.crew(c, this.helm.fit(b)); c.v = Math.min(this.cruise(c), calm(x, z)); this.place(c); c.boat.settle(0);
  }
  crew(c, o) { c.boat = o; o.crew = c; }
  cruise(c) { return Math.min(c.boat.t.top * T.cruise, c.trip.v || 99); }
  // Far away from you a boat only follows its line
  place(c) { const o = c.boat, t = c.trip, i = c.s | 0, f = c.s - i, a = t.p[i], b = t.p[(i + 1) % t.n]; o.x = a[0] + (b[0] - a[0]) * f; o.z = a[1] + (b[1] - a[1]) * f; o.h += wrap(Math.atan2(b[0] - a[0], b[1] - a[1]) - o.h) * .2; o.vx = Math.sin(o.h) * c.v; o.vz = Math.cos(o.h) * c.v; o.yaw = 0; o.push = .5; }
  // You have taken the boat this one was in: they take yours
  swapped(c, o) { this.crew(c, o); if (o.berth.wall) { this.w.col.remove(o.berth.wall); o.berth.wall = null; } c.trail.length = 0; c.hold = 0; c.wait = 2.5; let best = 1e9; const same = c.trip; for (const t of this.trips) { if (t.low && o.t.tall || t.name === 'line') continue; t.p.forEach((q, i) => { const d = Math.hypot(q[0] - o.x, q[1] - o.z) - (t === same ? 60 : 0); if (d < best) { best = d; c.trip = t; c.s = i; } }); } }
  // Once in a while, out of your sight: back to a boat of their own, or to a place nearer to you so there is always something about
  renew(c, near) {
    const g = this.g, p = g.p, seen = (x, z) => g.inView(x, z, 700); if (c.boat && (Math.hypot(c.boat.x - p.x, c.boat.z - p.z) < 430 || seen(c.boat.x, c.boat.z))) return; const t = c.trip; for (let k = 0; k < 6; k++) {
      const s = R() * t.n | 0, [x, z] = t.p[s], d = Math.hypot(x - p.x, z - p.z); if (near && (d < 150 || d > 400) || d < 150 || seen(x, z) || this.crews.some(q => q !== c && q.boat && Math.hypot(q.boat.x - x, q.boat.z - z) < 45)) continue;
      c.s = s; if (!c.boat || !c.boat.berth.roam) { const o = c.boat; if (o) { o.crew = null; this.helm.home(o); } this.launch(c); } else { this.place(c); c.boat.h = Math.atan2(c.boat.vx, c.boat.vz); c.trail.length = 0; } return;
    }
  }
  steer(c, dt, d) {
    const g = this.g, o = c.boat, t = c.trip, me = g.p.boat, f = o.forward; let bi = c.s | 0, bd = 1e9; for (let k = -1; k < 6; k++) { const i = ((c.s | 0) + k + t.n) % t.n, q = Math.hypot(t.p[i][0] - o.x, t.p[i][1] - o.z); if (q < bd) { bd = q; bi = i; } } c.s = bi; c.off = bd;
    const aim = t.p[(bi + 2 + Math.round(Math.abs(f) * .32 + o.t.L * .06)) % t.n]; let err = wrap(Math.atan2(aim[0] - o.x, aim[1] - o.z) - o.h), want = Math.min(this.cruise(c), calm(o.x, o.z)) * (1 - .55 * Math.min(1, Math.abs(err)));
    for (const [i, secs] of t.stops) { const left = ((i - bi + t.n) % t.n) * STEP; if (left < 70 && c.left !== i) { want = Math.min(want, .6 + left * .16); if (left < STEP * 1.5) { c.wait = secs; c.left = i; } } else if (c.left === i && left > 70 && left < t.n * STEP - 60) c.left = null; }
    // Give way: ease off and turn to the right for whatever is ahead
    const s = Math.sin(o.h), k = Math.cos(o.h); for (const q of this.helm.out) { if (q === o) continue; const dx = q.x - o.x, dz = q.z - o.z, a = dx * s + dz * k, l = -dx * k + dz * s, room = (o.t.L + q.t.L) / 2; if (a < -room * .3 || a > room + 6 + f * 2.4 || Math.abs(l) > (o.t.W + q.t.W) / 2 + 3 + a * .12) continue; const gap = a - room; want = Math.min(want, Math.max(gap < 3 ? 0 : 1.2, gap * .4)); if (gap > -room) err += l > -.5 ? .5 : -.5; }
    // Someone comes alongside and slows down: stop for them
    const by = me && Math.hypot(me.x - o.x, me.z - o.z) < (o.t.L + me.t.L) / 2 + T.greet && me.speed < 7 && !o.t.work; c.hold = by ? c.hold + dt : Math.max(0, c.hold - dt * .5); if (by && c.hold < T.patience) want = 0; if (c.wait > 0) { c.wait -= dt; want = 0; }
    const I = o.input; I.hand = false; if (c.rev > 0) { c.rev -= dt; I.gas = 0; I.brake = 1; I.steer = clamp(err * 1.5, -1, 1); } else { I.gas = clamp((want - f) * .7 + want / o.t.top * .75, 0, 1) * (want > .1 ? 1 : 0); I.brake = f > want + 1.2 || want < .1 && f > .4 ? Math.min(1, (f - want) * .5) : 0; I.steer = clamp(-err * 1.9, -1, 1); c.stuck = want > 1.5 && o.speed < .6 ? c.stuck + dt : 0; if (c.stuck > 4) { c.stuck = 0; c.rev = 2.6; } }
    for (let n = Math.ceil(dt / .034), i = 0; i < n; i++) o.drive(dt / n, (v, x, z) => { if (d < 60 && v > 2) for (let j = 0; j < 6; j++) g.puff(x, LEVEL + .1, z, 6); }); c.v = Math.max(0, f);
  }
  update(dt) {
    const g = this.g, p = g.p; this.time += dt; let near = 0, built = false; for (const c of this.crews) {
      const o = c.boat; if (!o) continue; const d = c.d = Math.hypot(o.x - p.x, o.z - p.z); if (d < 380) near++; o.time += dt; if (d > 260 && (c.off || 0) < 10 || d > 520) { const want = Math.min(this.cruise(c), calm(o.x, o.z)); c.v += clamp(want - c.v, -dt, dt); c.s = (c.s + c.v * dt / STEP) % c.trip.n; c.off = 0; this.place(c); } else this.steer(c, dt, d);
      if (d < 700) o.settle(dt); Object.assign(o.berth, { x: o.x, z: o.z, a: o.h }); const fine = o.shape !== 'far' ? d < 95 : d < 85; if (fine !== (o.shape !== 'far') && !(fine && built)) { built ||= fine; this.helm.detail(o, fine); } o.mesh.visible = d < 1500;
    }
    if ((this.look = (this.look || 0) - dt) < 0) { this.look = .5; const l = this.crews.filter(c => !c.boat || !c.boat.berth.roam); for (const c of l) this.renew(c); if (near < T.about) { const c = this.crews[R() * this.crews.length | 0]; if (c.trip.name !== 'line') this.renew(c, true); } }
    for (const q of this.p) { // the docks
      if (Math.abs(q.x - p.x) > 260 || Math.abs(q.z - p.z) > 260 || flee(q, dt, g, this.time) || q.hold == null && back(q, dt, g) || attend(q, dt)) continue; if (q.stay > 0) { q.stay -= dt; q.v = 0; q.h += wrap((q.turn ?? q.h) - q.h) * Math.min(1, dt * 3); if (q.stay <= 0) q.d = q.x < q.a + 4 ? 1 : q.x > q.b - 4 ? -1 : R() < .5 ? 1 : -1; continue; }
      q.v = (q.pace ||= .9 + R() * .5) * (q.curious ? .3 : 1); q.x += q.d * q.v * dt; q.z += (q.z0 - q.d * .8 - q.z) * Math.min(1, dt); q.h += wrap(q.d * Math.PI / 2 - q.h) * Math.min(1, dt * 4); q.st += pace(q.v, dt, q.size, q.walk); if (q.x < q.a || q.x > q.b || R() < dt * .04) { q.x = clamp(q.x, q.a, q.b); q.stay = 4 + R() * 14; q.turn = R() < .5 ? 0 : Math.PI; }
    }
    this.foam(dt); this.shine();
  }

  /* ---------- people ---------- */
  put(o, near, far, eye, sight) {
    const day = this.g.sky.hours > 7 && this.g.sky.hours < 21.5, sit = (who, base, [x, y, z, s, turn = 0], pose, d) => { const S = d < 26 && near[who.kind].n < 20 ? near : far; N.compose(P0.set(x, y - (s ? .33 : 0), z + (s ? .06 : 0)), Q.setFromEuler(E.set(0, turn, 0)), ONE.setScalar(who.size)); M.multiplyMatrices(base, N); S[who.kind].put(M, who.who, ...pose); };
    for (const c of this.crews) { const b = c.boat; if (!b) continue; const d = Math.hypot(b.x - eye.x, b.z - eye.z); if (d > 190 || !sight.sees(b.x, 2, b.z, b.t.L)) continue; if (!b.t.inside) sit(c.who, b.mesh.matrixWorld, b.helm, b.helm[3] ? SEAT : PULL, d); (b.seats || []).slice(0, b.t.work ? 8 : c.pals).forEach((s, i) => sit(c.more[i], b.mesh.matrixWorld, s, s[3] ? REST : walk(0, 0, c.more[i].walk, this.time + i), d)); }
    if (day) for (const b of this.w.boatList) { if (!b.party || b.out) continue; const d = Math.hypot(b.x - eye.x, b.z - eye.z); if (d > 120 || !sight.sees(b.x, 2, b.z, b.L)) continue; const f = this.helm.shape(b, true), l = this.aboard.get(b) || this.aboard.set(b, Array.from({ length: 3 }, () => summer(someone(), R() < .4))).get(b); const m = this._m ||= new THREE.Matrix4(); m.makeRotationY(b.yaw ?? b.a).setPosition(b.x, seaLevel(b.x, b.z), b.z); [...(f.seats || [])].slice(0, b.party).forEach((s, i) => sit(l[i], m, s, REST, d)); }
    for (const q of this.p) { const d = Math.hypot(q.x - eye.x, q.z - eye.z); if (d > 170 || !sight.sees(q.x, q.y + 1, q.z, 2 + d * .12)) continue; const S = d < 26 && near[q.kind].n < 20 ? near : far; if (q.dodge) { S[q.kind].put(q.dodge.m, q.who, ...q.dodge.N); continue; } const P = gesture(q, walk(q.st, q.stay > 0 && !q.from ? 0 : q.v / q.size, q.walk, this.time + q.a)); o.position.set(q.x, q.y + P.drop * q.size, q.z); o.rotation.set(0, q.h, 0); o.scale.setScalar(q.size); o.updateMatrix(); S[q.kind].put(o.matrix, q.who, ...P); }
  }

  /* ---------- wakes ---------- */
  // Strips of foam that lie on the water behind every boat but yours, in one mesh. Across: outer wave, trough, white middle, trough, outer wave
  wakes() {
    const n = T.wakes * T.long * 7, g = new THREE.BufferGeometry(), a = (k, l) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * l), l).setUsage(THREE.DynamicDrawUsage)), I = []; a('position', 3); a('normal', 3); a('color', 4); a('uv', 2); for (let i = 0; i < n; i++) g.attributes.normal.setY(i, 1);
    for (let w = 0; w < T.wakes; w++) for (let i = 0; i < T.long - 1; i++) for (let j = 0; j < 6; j++) { const k = (w * T.long + i) * 7 + j; I.push(k, k + 7, k + 1, k + 1, k + 7, k + 8); } g.setIndex(I);
    const m = new THREE.MeshLambertMaterial({ map: foamTexture(), vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); m.customProgramCacheKey = () => 'wakes'; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '').replace('#include <color_fragment>', 'vec4 bub=texture2D(map,vMapUv); float m=vColor.a; diffuseColor=vec4(.93,.97,1.,smoothstep(.78-m*.6,1.12-m*.5,bub.r*.7+bub.g*.62)*min(1.,m*3.)*.92);'); };
    this.strip = new THREE.Mesh(g, m); this.strip.frustumCulled = false; this.strip.renderOrder = 3; this.strip.receiveShadow = true; this.g.scene.add(this.strip);
  }
  foam() {
    const t = surface.uTime.value, g = this.strip.geometry, A = g.attributes, P = A.position.array, C = A.color.array, U = A.uv.array; let w = 0; for (const c of this.crews) {
      const o = c.boat, L = c.trail; while (L.length && t - L.at(-1)[2] > 8) L.pop(); if (!o || c.d > T.reach) { L.length = 0; continue; } const s = Math.sin(o.h), k = Math.cos(o.h), x = o.x - s * o.t.L * .44, z = o.z - k * o.t.L * .44, q = [x, z, t, clamp(o.speed / 6.5, 0, 1) * clamp(.55 + o.t.W / 6, 0, 1), s, k, o.t.W]; if (L.length < 2 || Math.hypot(L[1][0] - x, L[1][1] - z) > 2.4 + o.t.W * .4) L.unshift(q); else L[0] = q; L.length = Math.min(L.length, T.long); if (L.length < 2 || w >= T.wakes) continue;
      for (let i = 0; i < T.long; i++) { const [px, pz, at, pow, ps, pk, W] = L[Math.min(i, L.length - 1)], age = t - at, end = i >= L.length - 1 ? 0 : 1, fade = pow * end * (1 - clamp((age - 2) / 6, 0, 1)), out = W * .45 + age * .9; for (let j = 0; j < 7; j++) { const u = [-1.25, -1, -.7, 0, .7, 1, 1.25][j], l = u * out, v = ((w * T.long + i) * 7 + j), X = px - pk * l, Z = pz + ps * l; P[v * 3] = X; P[v * 3 + 1] = seaLevel(X, Z) + .035; P[v * 3 + 2] = Z; U[v * 2] = X * .21; U[v * 2 + 1] = Z * .21; C[v * 4 + 3] = fade * [0, .74, .2, Math.max(0, 1.25 - age * .2), .2, .74, 0][j]; } } w++;
    }
    g.setDrawRange(0, w * (T.long - 1) * 36); this.strip.visible = w > 0; for (const k of ['position', 'color', 'uv']) A[k].needsUpdate = w > 0;
  }

  /* ---------- lights at night ---------- */
  lamps() { const n = this.crews.length * 3, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => [[2.4, .16, .12], [.12, 2.2, .5], [2.4, 2.2, 1.8]][i % 3]).flat()), 3)); this.dots = new THREE.Points(g, new THREE.PointsMaterial({ size: .32, vertexColors: true, map: this.w.dot || null, transparent: true, depthWrite: false })); this.dots.frustumCulled = false; this.g.scene.add(this.dots); }
  shine() { const on = this.dots.visible = this.g.sky.night > .25; if (!on) return; const a = this.dots.geometry.attributes.position; this.crews.forEach((c, i) => { const o = c.boat; [[-1, .28, .62], [1, .28, .62], [0, -.44, .8]].forEach(([l, f, h], j) => { if (!o) return a.setXYZ(i * 3 + j, 0, -99, 0); P0.set(-l * o.t.W * .43, h * (.7 + o.t.L * .08) + .5, f * o.t.L).applyMatrix4(o.mesh.matrixWorld); a.setXYZ(i * 3 + j, P0.x, P0.y, P0.z); }); }); a.needsUpdate = true; }
}
