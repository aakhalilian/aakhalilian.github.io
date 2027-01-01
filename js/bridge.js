// Breakpoint Bridge: two leaves that open for boats, with bells, lights and gates. It stops everything, and then it lets everything run again.
import * as THREE from '../lib/three.js';
import { EDGES, KERB, DEEP, floor, stream, on } from './land.js';
import { BOATS, sailing } from './boats.js';
import { groundHeight } from './world.js';
import { BRIDGE as T } from './tuning.js';
import { emit } from './bus.js';

const Z = -252, EAST = -374, WEST = -414, MID = -394, TOP = 3.8, LEVEL = -1.55, HALF = 8.6, ROAD = 6.2, GATES = [60, 150], ease = k => k * k * (3 - 2 * k), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RED = '#c4472f', STONE = '#e3d9c6', IRON = '#33373b';
export class Bridge {
  constructor(world, site) {
    this.w = world; this.edge = EDGES.find(e => e.bridge); this.a = 0; this.phase = 'closed'; this.t = 0; this.next = 25; this.boat = null; this.time = 0; this.jumps = 0; this.arms = []; this.rails = [];
    floor({ x0: WEST, x1: EAST, z0: Z - HALF, z1: Z + HALF, at: (x, z) => { if (this.a < .002) return null; const d = x > MID ? EAST - x : x - WEST; return d > T.leaf * Math.cos(this.a) ? DEEP : TOP + d * Math.tan(this.a) + (Math.abs(z - Z) > ROAD ? KERB : 0); } });
  }
  // The parts that never move go in with the rest of the city
  build() {
    const w = this.w, e = this.edge, { pave, mark, roof, tar } = w.B, W = '#e9e9e4', box = (x, y, z, a, h, d, c) => roof.box(x, y, z, a, h, d, c);
    for (const [s0, s1] of [[8, 86], [126, e.L - 8.5]]) {
      w.ribbon(tar, e, s0 === 8 ? 7.6 : s0, s1, -ROAD, ROAD, 0, 0, '#ffffff', (x, z) => [(x + 296) / 592, 1 - (z + 260) / 520]);
      for (const f of [1, -1]) { const from = s0 === 8 ? e.cut[f > 0 ? 'right' : 'left'][0] : s0; w.ribbon(pave, e, from, s1, ...(f > 0 ? [ROAD, HALF] : [-HALF, -ROAD]), KERB, KERB, '#b9b8b2'); w.ribbon(pave, e, from, s1, f * ROAD, f * ROAD, ...(f > 0 ? [-.02, KERB] : [KERB, -.02]), '#d2d0c8'); w.ribbon(pave, e, from, s1, f * (HALF + .03), f * (HALF + .03), ...(f > 0 ? [KERB, -1.3] : [-1.3, KERB]), '#a39c8f'); w.ribbon(mark, e, from, s1, ...(f > 0 ? [ROAD, ROAD + .34] : [-ROAD - .34, -ROAD]), KERB + .012, KERB + .012, '#d2d0c8'); }
      for (const l of [-.16, .16]) w.ribbon(mark, e, Math.max(16, s0), Math.min(s1, e.L - 17), l - .06, l + .06, .03, .03, '#f0b429');
    }
    for (const f of [1, -1]) w.ribbon(pave, e, 8, 56, f * HALF, f * HALF, ...(f > 0 ? [-1.3, -6] : [-6, -1.3]), '#8f887c'); // the ramp up from the city
    for (const [g, way] of [[GATES[0], 1], [GATES[1], -1]]) w.ribbon(mark, e, g - way * 1.2 - .2, g - way * 1.2 + .2, ...(way > 0 ? [.4, ROAD - .4] : [-ROAD + .4, -.4]), .022, .022, W);
    w.halt(e, 1, true); // zebra and rounded kerbs at the city corner
    // Railings and lamps on the fixed spans
    const q = [0, 0, 0, 0, 0]; for (const [s0, s1] of [[14, 86], [126, 168]]) for (const f of [1, -1]) { const n = Math.round((s1 - s0) / 2.4); let was = null; for (let i = 0; i <= n; i++) { on(e, s0 + (s1 - s0) * i / n, q); const p = [q[0], q[2] + KERB, Z + f * (HALF - .2)]; box(p[0], p[1], p[2], .1, 1.05, .1, RED); if (was) for (const h of [.4, .98]) { const m = new THREE.BoxGeometry(Math.hypot(p[0] - was[0], p[1] - was[1]), .08, .08); m.rotateZ(Math.atan2(p[1] - was[1], p[0] - was[0])); m.translate((p[0] + was[0]) / 2, (p[1] + was[1]) / 2 + h, p[2]); roof.geo(m, RED); } was = p; } const a = on(e, s0, q)[0], h0 = q[2], b = on(e, s1, q)[0]; w.col.box((a + b) / 2, Z + f * (HALF - .1), Math.abs(a - b), .25, Math.max(h0, q[2]) + 8.35, -7).air = true; w.lamps.push(...[s0 + 8, s1 - 8, ...(s1 - s0 > 60 ? [s0 + 34] : [])].map(s => { on(e, s, q); return { x: q[0], z: Z + f * (HALF - .55), y: q[2] + KERB, a: f > 0 ? Math.PI : 0, zn: '' }; })); }
    // On the city side the railing opens out like a funnel, so a wide turn ends on the ramp and not behind the railing
    for (const [f, dx, dz] of [[-1, 13, 13.2], [1, 6, 9]]) { const [ax] = on(e, 14, q), az = Z + f * (HALF - .2), L = Math.hypot(dx, dz), a = Math.atan2(dx, f * dz), n = Math.round(L / 2.4); for (let i = 1; i <= n; i++) box(ax + dx * i / n, 0, az + f * dz * i / n, .1, 1.05, .1, RED); for (const h of [.4, .98]) roof.geo(new THREE.BoxGeometry(.08, .08, L).rotateY(a).translate(ax + dx / 2, h, az + f * dz / 2), RED); w.col.obox(ax + dx / 2, az + f * dz / 2, .3, L, a, 1.4); }
    for (const f of [1, -1]) { const o = w.col.box(MID, Z + f * (HALF - .1), 40, .25, TOP + 8.2, -7); o.air = true; /* boats pass below */ this.rails.push(o); }
    // Two piers in the water, each with a pair of houses. The operator sits in the one with the lights on
    for (const [h, d] of [[EAST, 1], [WEST, -1]]) {
      const x = h + d * 4.2; box(x, -8, Z, 9.4, 10.3, 27, '#9a9184'); box(x, 2.3, Z, 10, .5, 27.8, STONE); for (const f of [1, -1]) {
        const z = Z + f * 11.3; box(x, 2.8, z, 4.6, 8.4, 4.4, STONE); box(x, 2.8, z, 5, 1, 4.8, '#c9bda6'); for (const y of [7, 11]) box(x, y, z, 5, .28, 4.8, '#c9bda6'); const g = new THREE.CylinderGeometry(1.9, 3.35, 2.3, 4).rotateY(Math.PI / 4); g.translate(x, 12.45, z); roof.geo(g, '#4f8f7c'); box(x, 13.6, z, 2.9, .2, 2.9, '#3f7364'); box(x, 13.8, z, .12, 2.2, .12, IRON); this.w.beacons.push([x, 16, z]);
        for (const [ox, oz, a, b] of [[2.33, 0, .06, 2.6], [-2.33, 0, .06, 2.6], [0, 2.23, 2.8, .06], [0, -2.23, 2.8, .06]]) { box(x + ox, 8, z + oz, a, 1.9, b, h === EAST && f < 0 ? '#f3cf8a' : '#1b2c36'); box(x + ox, 4.6, z + oz, a, 1.5, b * .5, '#1b2c36'); } w.col.box(x, z, 4.7, 4.5, 14, -7);
      }
    }
    // Where the bridge meets the land: a solid end under the road on both sides, with a wing that closes the corner to the bank
    box(-449, -8, Z, 13, 10.55, 21.4, '#9a9184'); w.col.box(-449, Z, 13, 21.4, 2.5, -9); for (const f of [1, -1]) box(-451, 2.5, Z + f * 9.65, 9, 1.3, 2.3, '#a39c8f'); box(-345, -8, Z, 4.4, 9.2, HALF * 2 + .1, '#9a9184'); w.col.box(-345, Z, 4.4, HALF * 2, 1.1, -9);
    for (const s of [68]) { on(e, s, q); box(q[0], -8, Z, 3, 8 + q[2] - .9, 15, '#9a9184'); box(q[0], q[2] - 1.4, Z, 3.8, .6, 17, STONE); } for (const [a, b] of [[62, 86], [126, 158]]) for (const f of [-1, -.35, .35, 1]) { const x0 = on(e, a, q)[0], y0 = q[2], x1 = on(e, b, q)[0], y1 = q[2]; const m = new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0), .9, .5); m.rotateZ(Math.atan2(y1 - y0, x1 - x0) + (x1 < x0 ? Math.PI : 0)); m.translate((x0 + x1) / 2, (y0 + y1) / 2 - .75, Z + f * 7.2); roof.geo(m, '#8a3324'); }
    // Warning lights beside each gate
    this.lampMat = [0, 1].map(() => new THREE.MeshBasicMaterial({ color: '#300' })); this.lit = []; for (const [g, way] of [[GATES[0], 1], [GATES[1], -1]]) { on(e, g, q); const x = q[0], y = q[2] + KERB, z = Z - way * 7.5; box(x, y, z, .16, 3.6, .16, IRON); box(x + way * .02, y + 2.6, z, .12, .62, 1.7, '#1d1f22'); box(x, y, z + way * .1, .7, 1.2, .7, '#e2b23a'); w.col.round(x, z, .4, y + 3.6); this.arms.push(this.arm(x, y + 1, z, way)); for (const k of [0, 1]) { const m = new THREE.Mesh(new THREE.CircleGeometry(.24, 18), this.lampMat[k]); m.position.set(x + way * .12, y + 2.91, z + (k - .5) * 1); m.rotation.y = way * Math.PI / 2; w.scene.add(m); const b = m.clone(); b.rotation.y *= -1; b.position.x = x - way * .1; w.scene.add(b); } }
    w.boards.push({ x: -303, y: 5.3, z: Z, a: Math.PI / 2, w: 9.4, h: 1.9, lines: ['Breakpoint Bridge', 'Execution may pause here'], legs: [-1, 1], leg: 9.2, base: .2, span: 16.6 }, { x: -458, y: 9.4, z: Z, a: -Math.PI / 2, w: 9.4, h: 1.9, lines: ['Breakpoint Bridge', 'to Downtown Main'], legs: [-1, 1], span: 16.6, base: 4.1 });
  }
  arm(x, y, z, way) { const g = new THREE.Group(), b = new this.w.Builder(), n = 7; for (let i = 0; i < n; i++) b.box(0, -.07, way * (i + .5) * .95, .09, .15, .95, i % 2 ? '#f4f1ea' : '#d8352a'); b.box(0, -.25, -way * .5, .24, .5, .7, IRON); g.add(b.mesh(this.w.mat?.roof || this.w.plain)); g.position.set(x, y, z); this.w.scene.add(g); return { g, x, z, way, up: 1, loose: 0 }; }
  // The leaves, and a boat now and then
  finish() {
    const M = this.w.mat, B = this.w.Builder; this.leaves = [[EAST, Math.PI], [WEST, 0]].map(([x, ry]) => {
      const b = new B(), L = T.leaf, tip = L - .06, deck = '#565b61'; b.box(L / 2, -.42, 0, L, .42, ROAD * 2, deck); for (const f of [1, -1]) {
        b.box(L / 2, -.42, f * (ROAD + HALF) / 2, L, .42 + KERB, HALF - ROAD, '#a9a49a'); const hi = t => 3.3 - 2.1 * t, m = 8, X = i => i / m * L; for (let i = 0; i <= m; i++) { b.box(clamp(X(i), .15, tip - .15), 0, f * (ROAD + .3), .24, hi(i / m), .26, RED); if (i < m) { const y0 = hi(i / m), y1 = hi((i + 1) / m), bar = (ax, ay, bx, by, t) => { const g = new THREE.BoxGeometry(Math.hypot(bx - ax, by - ay), t, .26); g.rotateZ(Math.atan2(by - ay, bx - ax)); g.translate((ax + bx) / 2, (ay + by) / 2, f * (ROAD + .3)); b.geo(g, RED); }; bar(X(i), y0, X(i + 1), y1, .34); i % 2 ? bar(X(i), y0 - .1, X(i + 1), .1, .16) : bar(X(i), .1, X(i + 1), y1 - .1, .16); } }
        for (const h of [.45, 1]) b.box(L / 2, KERB + h, f * (HALF - .2), L, .07, .07, RED); for (let i = 0; i <= 10; i++) b.box(clamp(i * 2, .1, tip), KERB, f * (HALF - .2), .09, 1.05, .09, RED);
        for (const o of [.4, 1]) { const g = new THREE.BufferGeometry(), z = f * 7.2 * o, d = .3, P = [[-4, -.4], [L, -.4], [L, -1], [L * .45, -1.5], [0, -2.5], [-4, -2.3]], v = []; for (const s of [1, -1]) for (let i = 1; i < P.length - 1; i++) for (const p of s > 0 ? [P[0], P[i + 1], P[i]] : [P[0], P[i], P[i + 1]]) v.push(p[0], p[1], z + s * d); for (let i = 1; i < P.length - 1; i++) { const p = P[i], r = P[i + 1]; v.push(p[0], p[1], z + d, r[0], r[1], z + d, r[0], r[1], z - d, p[0], p[1], z + d, r[0], r[1], z - d, p[0], p[1], z - d); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); b.geo(g, '#8a3324'); }
      }
      for (let i = 1; i < 10; i++) b.box(i * 2, -.9, 0, .3, .5, 14, '#8a3324'); b.box(-4.4, -3.4, 0, 3.6, 3, 11, '#5d6368'); // weight at the back, so it takes almost no power to lift
      const g = new THREE.Group(), pivot = new THREE.Group(), lines = new B(); for (const l of [-.16, .16]) lines.top(L / 2, .022, l, L, .12, '#f0b429'); for (const f of [1, -1]) lines.top(L / 2, KERB + .02, f * (ROAD + .1), L, .2, '#d2d0c8'); for (let i = 0; i < 25; i++) lines.top(.4 + i * .8, .012, 0, .06, ROAD * 2, '#44494e'); lines.top(tip, .03, 0, .3, ROAD * 2, '#e2b23a');
      pivot.add(b.mesh(M.roof), lines.mesh(M.mark, { cast: false })); g.add(pivot); g.position.set(x, TOP, Z); g.rotation.y = ry; this.w.scene.add(g); return pivot;
    });
    this.fleet = [b => sailing(b, 0), b => sailing(b, 1), b => BOATS.tug.make(b), b => sailing(b, 2), b => BOATS.trawler.make(b, 1)].map(f => { const b = new B(), g = new THREE.Group(); f(b); g.add(b.mesh(M.boat)); g.visible = false; this.w.scene.add(g); return g; }); for (const a of this.arms) a.g.children[0].material = M.roof;
  }
  get closed() { return this.phase === 'closed'; }
  // How far ahead the gate is for someone s metres along the bridge going this way, or undefined when it's open or behind them
  gate(s, way) { if (this.phase === 'closed' || this.phase === 'lift' && this.arms[0].up > .7) return; const g = way > 0 ? GATES[0] : this.edge.L - GATES[1], d = g - s; return d > -1 ? d : undefined; }
  // For drivers off the rails, like the police: is the way across cut off?
  blocks(x, z, tx) { return this.a > .02 && Math.abs(z - Z) < 40 && (x > MID) !== (tx > MID); }
  // How far a car on its way across may still go before the open part
  brink(x, z, tx) { return this.blocks(x, z, tx) ? Math.max(0, Math.abs(x - MID) - 28) : 1e9; }
  busy(g) { const on = o => o.mode !== 'off' && Math.abs(o.z - Z) < HALF + 1 && o.x > WEST - 3 - (o.t?.L || 0) / 2 && o.x < EAST + 3 + (o.t?.L || 0) / 2; return g.vehicles.some(on) || !g.away && on(g.p) || g.crowd.p.some(on); }

  update(dt, g) {
    this.time += dt; this.t += dt; const p = g.p, near = Math.hypot(p.x - MID, p.z - Z), go = ph => { this.phase = ph; this.t = 0; }, loud = clamp(1 - near / 190, 0, 1);
    if (!this.boat && (this.next -= dt) <= 0) { const m = this.fleet[(this.count = (this.count ?? -1) + 1) % this.fleet.length], dir = this.count % 2 ? 1 : -1; this.boat = { m, dir, z: Z - dir * T.from, v: T.speed }; m.visible = true; }
    const b = this.boat; if (b) {
      const left = (Z - b.z) * b.dir; let want = T.speed; if (left > 0 && this.phase !== 'open') want = Math.min(want, Math.max(0, (left - 34) * .25)); b.v += clamp(want - b.v, -1.2 * dt, .8 * dt); b.z += b.v * b.dir * dt; const x = stream(b.z), x2 = stream(b.z + b.dir * 6), m = b.m; m.position.set(x, LEVEL + Math.sin(this.time * .9) * .05, b.z); m.rotation.set(Math.sin(this.time * .7) * .012, Math.atan2(x2 - x, b.dir * 6), Math.sin(this.time * .8 + 1) * .03);
      if (this.phase === 'closed' && left > 0 && left < T.call) { go('warn'); if (loud) g.sound.boat?.(loud * .8); if (near < 130) g.on.alert('BREAKPOINT HIT: BRIDGE OPENING', 'warn'); } if (left < -T.from) { m.visible = false; this.boat = null; this.next = T.every[0] + Math.random() * (T.every[1] - T.every[0]); }
    }
    const hail = g.helm.hails(Z, T.call * 1.9); if (hail && this.phase === 'closed') { go('warn'); g.sound.boat?.(.6); g.on.alert('BREAKPOINT HIT: BRIDGE OPENING', 'warn'); } // you are at the wheel of something tall
    const down = this.phase !== 'closed' && this.phase !== 'warn' && this.phase !== 'lift'; for (const a of this.arms) {
      a.up = clamp(a.up + (down ? -dt : dt) / T.gates, 0, 1); a.loose = Math.max(0, a.loose - dt); const s = -a.way * (1 - ease(a.up)) * 1.48 + a.way * 1.48; a.g.rotation.x = -s; a.swing = (a.swing || 0) + ((a.loose ? 1.35 : 0) - (a.swing || 0)) * Math.min(1, dt * (a.loose ? 12 : 2)); a.g.rotation.y = a.swing * a.hitWay || 0;
      const c = p.car; if (c && a.up < .5 && !a.loose && c.speed > 3 && Math.abs(c.x - a.x) < c.t.L / 2 && (c.z - a.z) * a.way > -1 && (c.z - a.z) * a.way < 7.2) { a.loose = 6; a.hitWay = Math.sign(c.vx) * a.way || 1; c.vx *= .9; c.vz *= .9; g.fx.knock({ kind: 'gate', x: a.x, z: a.z }, c.speed, c); } // a gate only holds you if you let it
    }
    if (this.phase !== 'closed' && loud && (this.bell = (this.bell || 0) - dt) <= 0) { this.bell = .62; g.sound.beep(1180, .05 * loud, .2); g.sound.beep(1770, .02 * loud, .16); }
    const blink = this.phase !== 'closed', k = Math.floor(this.time * 1.7) % 2; this.lampMat.forEach((m, i) => m.color.setRGB(...(blink && (i === k) ? [4.5, .25, .12] : [.16, .02, .02])));
    if (this.phase === 'warn' && this.t > T.warn) go('gates'); else if (this.phase === 'gates' && this.t > T.gates && !this.busy(g)) { go('raise'); if (loud) g.sound.motor?.(loud, T.move); } else if (this.phase === 'raise') { this.set(ease(Math.min(1, this.t / T.move)) * T.angle); if (this.t >= T.move) go('open'); }
    else if (this.phase === 'open' && !hail && (!b || (Z - b.z) * b.dir < -24)) { go('lower'); if (loud) g.sound.motor?.(loud, T.move); } else if (this.phase === 'lower') { this.set((1 - ease(Math.min(1, this.t / T.move))) * T.angle); if (this.t >= T.move) { this.set(0); go('lift'); if (near < 130) g.on.alert('EXECUTION RESUMED', 'good'); } } else if (this.phase === 'lift' && this.t > T.gates) go('closed');
    // Over the gap in the air: that deserves a mention
    const c = p.car; if (c?.air && this.a > .12 && Math.abs(c.z - Z) < HALF + 2 && c.y > TOP) { this.leapt = Math.sign(c.vx); } else if (this.leapt && c && !c.air) { const over = this.leapt > 0 ? c.x > MID + 3 : c.x < MID - 3; if (over && groundHeight(c.x, c.z) > 0) { this.jumps++; emit('bridge_jumped'); g.on.banner('Breakpoint skipped', 'You stepped right over it'); g.sound.chime(); } this.leapt = 0; }
  }
  set(a) { this.a = a; for (const l of this.leaves) l.rotation.z = a; for (const r of this.rails) r.h = a > .02 ? TOP + 20 : TOP + 1.2; }
}
