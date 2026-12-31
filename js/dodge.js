// Getting out of the way of a car, the way people do it: a quick sidestep, a run for it, stumbling backwards, or a dive that ends flat on the ground,
// in a shoulder roll or in tumbling over and over. Then they get up again, and some of them shake a fist at you.
// A move is a short list of poses. Between them three rules keep it honest: in the air the weight of the body follows gravity, on the ground its lowest
// point always touches the ground (worked out from the same joints figure.js bends), and the body turns about its middle, not about its feet.
import * as THREE from '../lib/three.js';
import { groundHeight } from './world.js';
import { walk, pace, S, mix } from './gait.js';
import { DODGE } from './tuning.js';
const PI = Math.PI, R = Math.random, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), G = 9.8;

/* ---------- who has to move ---------- */
// Is this car about to reach them? Looks along the bend it is driving. Gives back how long they have, which side of its path they are on, and how wide that path is
const T = {};
export function threat(q, c) {
  const sp = c.speed; if (!(sp > 1.2)) return null; const dx = q.x - c.x, dz = q.z - c.z, far = 5 + sp * 1.5; if (Math.abs(dx) > far || Math.abs(dz) > far || Math.abs((c.y || 0) - q.y) > 2.5) return null; // on another floor
  const ux = c.vx / sp, uz = c.vz / sp, turn = Math.abs(Math.sin(Math.atan2(ux, uz) - c.h)), L = c.t.L / 2, W = (c.t.W || 2.4) / 2, along = dx * ux + dz * uz - L; if (along < -L) return null;
  const time = Math.max(0, along) / sp, nerve = q.nerve ||= mix(...DODGE.nerve, R()); if (sp < DODGE.calm ? along > .5 + sp * .3 : time > nerve) return null;
  const half = mix(W, L, turn * .8), t = Math.min(time, 1), side = dx * uz - dz * ux - .5 * (c.yaw || 0) * sp * t * t; if (Math.abs(side) > half + (sp < DODGE.calm ? .3 : DODGE.margin)) return null;
  return Object.assign(T, { c, sp, time, half, side, nx: uz, nz: -ux });
}

/* ---------- the poses ---------- */
// Each: seconds, speed sideways, how far the body is pitched forward, the pose (right and left hip, arms, knees, ankles, elbows, then turn, sway, hands in, lean), and
// tilt: leaning sideways, spin: turned about its own length, flat: the soles stay level, wide: how far each leg is out to the side
const K = (t, v, pitch, N, o = {}) => [t, v, pitch, o.tilt || 0, o.spin || 0, o.flat ?? 0, o.wide?.[0] || 0, o.wide?.[1] || 0, ...N];
const STAND = [0, 0, .03, .03, 0, 0, 0, 0, -.18, -.18, 0, 0, .015, 0], CROUCH = [-.95, -.55, .75, .65, 1.45, 1.15, 0, 0, -.5, -.6, 0, 0, 0, .5];
const FLAT = [.02, .1, -2.75, -2.5, .12, .3, .9, .9, -.55, -.8, 0, 0, 0, -.08];
// From flat on the front: hands under the shoulders, on hands and knees, one foot in front, and up with a hand on that knee
const rise = (t, spin = 0) => [K(t, 0, 1.55, FLAT, { spin }), K(t + .32, 0, 1.52, [-.1, .02, .35, .4, .35, .2, .8, .8, -2.05, -2.1, 0, 0, 0, -.12], { spin }), K(t + .68, 0, 1.3, [-1.45, -1.3, -1.35, -1.3, 1.65, 1.5, .5, .5, -.12, -.15, 0, 0, 0, .1], { spin }), K(t + 1.08, .25, .42, [-1.85, -.38, -.75, -.35, 1.45, 1.62, 0, .55, -.5, -.6, .08, 0, 0, .32], { spin, flat: .35 }), K(t + 1.42, .3, .12, [-.72, .1, -.55, -.1, .85, .3, 0, .1, -.35, -.3, .04, 0, 0, .3], { spin, flat: .8 }), K(t + 1.8, 0, 0, STAND, { spin, flat: 1 })];
const MOVES = {
  // Two quick steps sideways, arms up
  step: { off: 0, keys: () => [K(.1, 1.5, .02, [-.35, -.3, -.5, -.6, .65, .55, 0, 0, -1.2, -1.1, 0, 0, 0, .1], { flat: 1, tilt: .05 }), K(.24, 3.4, 0, [-.2, -.5, -1.05, -1.25, .35, .75, 0, 0, -1.35, -1.2, 0, 0, -.05, .02], { flat: 1, tilt: .13, wide: [.12, .3] }), K(.4, 2.9, 0, [-.35, -.2, -1.15, -1.3, .7, .35, 0, 0, -1.3, -1.3, 0, 0, -.04, .04], { flat: 1, tilt: .1, wide: [-.02, .08] }), K(.55, 1.6, 0, [-.15, -.4, -1.0, -1.1, .3, .6, 0, 0, -1.2, -1.25, 0, 0, 0, .06], { flat: 1, tilt: .02, wide: [.1, .22] }), K(.78, 0, 0, [-.2, -.2, -.7, -.8, .35, .35, 0, 0, -1.1, -1.15, 0, 0, 0, .1], { flat: 1, wide: [.04, .06] }), K(1.25, 0, 0, STAND, { flat: 1 })] },
  // Head first and flat, hands out in front, and a slide on the chest
  dive: { off: .25, up: 1.0, turn: .24, keys: lie => [K(.13, .5, .12, CROUCH, { flat: 1 }), K(.25, 3.6, .72, [.35, -.7, -1.35, -1.5, .12, 1.15, .75, .3, -.35, -.4, 0, 0, 0, .3], {}), K(.44, 4.5, 1.25, [.25, .05, -2.65, -2.7, .15, .4, .9, .9, -.15, -.2, 0, 0, 0, -.1], {}), K(.7, 4.3, 1.56, [.1, .22, -2.75, -2.55, .3, .65, .95, .95, -.4, -.55, 0, 0, 0, -.2], {}), K(.86, 2.2, 1.6, [-.02, .08, -2.7, -2.45, .55, .9, .95, .95, -.7, -.9, 0, 0, 0, -.12], {}), K(1.08, .5, 1.56, FLAT, {}), ...rise(1.2 + lie)] },
  // Hands, shoulder, back, feet, and straight on
  roll: { off: .22, up: .85, turn: .2, keys: () => [K(.12, .6, .2, CROUCH, { flat: 1 }), K(.22, 3.4, .75, [.25, -.8, -1.6, -1.7, .2, 1.3, .7, .3, -.35, -.35, 0, 0, 0, .45], {}), K(.4, 4.1, 1.65, [-.7, -1.1, -2.2, -2.0, .9, 1.4, .6, .6, -.6, -.9, .2, 0, .03, .75], { tilt: .16 }), K(.54, 3.9, 2.6, [-1.8, -1.95, -1.4, -1.2, 2.0, 2.15, .4, .4, -1.5, -1.6, .25, 0, .05, 1.05], { tilt: .3 }), K(.72, 3.5, 4.05, [-2.05, -2.1, -.95, -.9, 2.25, 2.3, .3, .3, -1.6, -1.6, .15, 0, .05, 1.1], { tilt: .26 }), K(.9, 3.0, 5.35, [-2.0, -1.8, -.9, -.95, 2.3, 2.2, .1, .1, -1.2, -1.3, 0, 0, .02, 1.0], { tilt: .1 }), K(1.05, 2.6, 6.0, [-1.95, -1.1, -.9, -.7, 2.15, 1.95, 0, .2, -.7, -.8, 0, 0, 0, .75], { flat: .8 }), K(1.24, 2.2, 6.4, [-1.0, -.15, -.3, -.7, 1.2, 1.0, 0, .35, -.7, -.8, .08, 0, 0, .4], { flat: .75 }), K(1.45, 1.5, 6.33, [.2, -.55, -.5, .2, .35, .5, .2, 0, -.55, -.5, -.06, 0, 0, .18], { flat: .7 }), K(1.75, 0, 2 * PI, STAND, { flat: 1 })] },
  // Down on one side, and over and over along the ground
  tumble: { off: .2, up: .75, turn: .28, across: true, keys: lie => [K(.12, .8, .1, CROUCH, { flat: 1, tilt: .12 }), K(.2, 2.9, .4, [-.3, -.5, -.9, -1.0, .6, .5, .4, .2, -.8, -.9, 0, 0, 0, .3], { tilt: .5, wide: [.12, .02] }), K(.42, 3.7, 1.2, [-.15, -.35, -1.2, -1.3, .5, .7, .7, .7, -1.5, -1.6, 0, 0, .04, .2], { tilt: .4, spin: .7 }), K(.62, 3.2, 1.52, [-.1, -.3, -1.1, -1.15, .35, .7, .8, .8, -1.95, -2.0, 0, 0, .06, .12], { tilt: .08, spin: 2.2 }), K(.84, 2.3, 1.56, [.0, -.2, -1.05, -1.1, .2, .5, .8, .8, -2.0, -2.0, 0, 0, .06, .05], { spin: 4.2 }), K(1.06, 1.4, 1.56, [.0, -.05, -1.3, -1.4, .15, .35, .85, .85, -1.7, -1.6, 0, 0, .04, 0], { spin: 5.7 }), K(1.3, 0, 1.56, FLAT, { spin: 2 * PI }), ...rise(1.42 + lie, 2 * PI)] },
  // Backwards on their heels, and down on the seat of their trousers
  back: { off: 0, turn: .22, behind: true, keys: lie => [K(.12, 1.8, -.06, [-.3, .25, -1.0, -1.2, .4, .3, 0, 0, -1.1, -1.2, 0, 0, 0, .02], { flat: .9 }), K(.27, 3.0, -.14, [.35, -.4, -1.35, -1.1, .35, .5, 0, 0, -1.0, -1.1, 0, 0, -.06, .06], { flat: .8 }), K(.42, 3.0, -.24, [-.5, .3, -1.6, -1.5, .5, .45, 0, 0, -.6, -.7, 0, 0, -.1, .15], { flat: .5 }), K(.62, 2.3, -.42, [-1.25, -.95, -.7, -.5, 1.25, 1.1, -.2, -.1, -.35, -.35, 0, 0, -.08, .3], {}), K(.8, 1.1, -.62, [-1.55, -1.35, .75, .7, 1.0, .75, -.3, -.2, -.2, -.25, 0, 0, -.06, .3], { wide: [.05, .05] }), K(1.0, .2, -.64, [-1.5, -1.3, .72, .67, 1.0, .78, -.2, -.1, -.3, -.35, 0, 0, -.06, .3], { wide: [.06, .06] }), K(1.15 + lie, 0, -.6, [-1.5, -1.25, .68, .63, 1.1, .8, 0, 0, -.35, -.4, 0, 0, -.06, .32], { wide: [.05, .05] }), K(1.5 + lie, 0, .15, [-2.15, -1.85, -.3, .5, 2.3, 2.05, 0, 0, -.4, -.25, 0, 0, 0, .55], { flat: 1, wide: [.04, .04] }), K(1.88 + lie, 0, .12, [-1.05, -.95, -.6, -.5, 1.35, 1.25, 0, 0, -.45, -.4, 0, 0, 0, .55], { flat: 1 }), K(2.3 + lie, 0, 0, STAND, { flat: 1 })] },
  // Somebody bumps into them: from the side the shoulder gives and one foot has to follow, from behind they trip a few steps forward
  nudge: { off: 0, across: true, soft: true, keys: () => [K(.1, 1.5, 0, [-.15, .04, -.1, -.35, .25, .15, 0, 0, -.5, -.8, .32, 0, 0, .06], { flat: 1, tilt: .1, wide: [.02, .13] }), K(.26, 1.3, 0, [-.3, .08, -.35, -.6, .5, .15, 0, 0, -.8, -1.0, .24, 0, 0, .1], { flat: 1, tilt: .06, wide: [0, .2] }), K(.45, .5, 0, [-.1, -.15, -.3, -.45, .2, .3, 0, 0, -.7, -.8, .1, 0, 0, .06], { flat: 1, wide: [.05, .06] }), K(.9, 0, 0, STAND, { flat: 1 })] },
  trip: { off: 0, turn: .2, soft: true, keys: () => [K(.12, 1.8, .16, [-.7, .3, -.5, .35, .6, .35, 0, 0, -.7, -.5, 0, 0, 0, .25], { flat: .9 }), K(.3, 2.4, .2, [.3, -.75, .3, -.7, .4, .65, 0, 0, -.5, -.8, .1, 0, 0, .3], { flat: .85 }), K(.5, 1.8, .1, [-.55, .25, -.6, .1, .5, .35, 0, 0, -.7, -.5, -.08, 0, 0, .2], { flat: .9 }), K(.75, .5, .02, [-.1, -.15, -.3, -.3, .2, .3, 0, 0, -.6, -.6, 0, 0, 0, .1], { flat: 1 }), K(1.1, 0, 0, STAND, { flat: 1 })] },
  // The same without falling, for older people
  reel: { off: 0, turn: .24, behind: true, keys: () => [K(.14, 1.6, -.05, [-.25, .3, -1.0, -1.15, .35, .3, 0, 0, -1.1, -1.2, 0, 0, 0, .03], { flat: .9 }), K(.32, 2.7, -.12, [.35, -.35, -1.5, -1.0, .3, .5, 0, 0, -.8, -1.0, .1, 0, -.08, .04], { flat: .85 }), K(.5, 2.5, -.12, [-.4, .3, -1.0, -1.6, .5, .3, 0, 0, -1.0, -.7, -.1, 0, -.1, .08], { flat: .85 }), K(.7, 1.5, -.04, [.22, -.35, -1.3, -1.2, .3, .5, 0, 0, -.9, -.9, .05, 0, -.06, .15], { flat: .9 }), K(.95, .2, .02, [-.25, -.2, -.8, -.9, .45, .4, 0, 0, -1.0, -1.1, 0, 0, 0, .25], { flat: 1 }), K(1.6, 0, 0, [-.12, -.1, -.35, -.5, .22, .2, 0, 0, -1.0, -1.3, 0, 0, .08, .2], { flat: 1 }), K(2.1, 0, 0, STAND, { flat: 1 })] },
};
// How far each one carries them, and how far their middle has to be from the car's path in the end, legs included
const SPACE = { step: .42, dive: 1.1, roll: .6, tumble: .5, back: .95, reel: .5, run: .6, nudge: .3, trip: .3 }, HEAD = { dive: .7, back: .3, tumble: .1 }, REACH = {}; // HEAD: how far the body sticks out in front of that
for (const k in MOVES) { const L = [K(0, .6, 0, STAND), ...MOVES[k].keys(0)]; REACH[k] = 0; for (let i = 1; i < L.length; i++) REACH[k] += (L[i][0] - L[i - 1][0]) * (L[i][1] + L[i - 1][1]) / 2; } REACH.run = 3;

/* ---------- starting one ---------- */
const recent = [];
// w: what they could run into, { blocked(x, y, z, r) }. cars: parked ones are in the way too. now: the pose they are in. low: 'back' if they lie on their back, true if they sit
export function start(q, t, w, now, low, cars = []) {
  const y = q.y, free = (x, z) => !w.blocked(x, y + .5, z, .3) && !inside(x, z, cars, .15, t.c, y) && Math.abs(groundHeight(x, z) - y) < .45, reach = s => { let d = 0; while (d < 4.4 && free(q.x + t.nx * s * (d + .4), q.z + t.nz * s * (d + .4))) d += .4; return d; };
  let s = t.side >= 0 ? 1 : -1, need = t.half - Math.abs(t.side), room = reach(s); if (room < need + .4 && t.time > .4) { const r = reach(-s), n = t.half + Math.abs(t.side); if (r > n + .4) { s = -s; need = n; room = r; } }
  const ex = t.nx * s, ez = t.nz * s, A = Math.atan2(ex, ez), h = q.h, old = q.kind[0] === 'o', off = Math.abs(wrap(A - h)), fast = t.sp >= DODGE.calm, ok = k => need + SPACE[k] < room && REACH[k] * .65 + (HEAD[k] || 0) < room; let kind = t.kind || 'step';
  if (t.kind); else if (low) kind = ok('tumble') ? 'tumble' : 'step';
  else if (fast) { // what somebody does depends on their age, the time they have, how far it is and which way they face. Not twice the same next to each other
    const W = { step: need < .5 ? 3 : .3, run: t.time > .55 && off < 1.9 ? 1.6 : 0, reel: old && off > 1.2 ? 4 : 0, back: old || off < 1.2 || need > 1.1 ? 0 : 2, dive: old ? .4 : off < 2.2 ? 3 : .8, roll: old ? 0 : off < 2.2 ? 3 : .6, tumble: old ? .3 : 2.6 }; let sum = 0;
    for (const k in W) { if (!ok(k)) W[k] = 0; recent.forEach((r, i) => { if (r === k) W[k] *= i ? .45 : .15; }); sum += W[k]; } let r = R() * sum; if (sum > 0) for (const k in W) if ((r -= W[k]) < 0) { kind = k; break; }
    recent.unshift(kind); recent.length = Math.min(recent.length, 2);
  }
  const M = MOVES[kind], lie = R() * R() * 1.1, go = need + SPACE[kind], d = q.dodge = { kind, M, t: 0, ex, ez, h, car: t.c, y, air: 0, vy: 0, cy: 0, N: new Array(16).fill(0), far: 0, mad: R() < DODGE.angry && fast ? 1.5 : 0, look: t.kind ? .8 : 0, soft: !!M?.soft || kind === 'reel' && !!t.kind, tempo: mix(.94, 1.08, R()), g: y, m: new THREE.Matrix4() };
  // The side they go to, and whether left and right change places. Those who tumble or step face along the road, whichever way is nearer
  let H = A + (R() - .5) * .4; if (M?.behind) H = A + PI + (R() - .5) * .5; else if (kind === 'step' || M?.across) H = A + (wrap(h - A) > 0 ? PI / 2 : -PI / 2); d.H = H; d.side = ex * Math.cos(H) - ez * Math.sin(H) >= 0 ? 1 : -1; d.flip = kind === 'step' || M?.across ? d.side < 0 : R() < .5;
  d.k = kind === 'run' ? 1 : clamp(go / REACH[kind], kind === 'step' ? .55 : .85, 1.3); if (kind !== 'run') d.k = Math.min(d.k, Math.max(.55, (room - (HEAD[kind] || 0)) / REACH[kind])); d.D = clamp(go + .3 + R() * .8, 1.2, room); if (kind === 'run') { d.v = 1; q.hop = 1; return kind; }
  if (t.kind) d.k = Math.min(t.k, Math.max(.4, room / REACH[kind])); d.rush = t.kind ? 1 : clamp((.22 + (need + .3) / (3.4 * d.k)) / Math.max(.2, t.time), 1, 1.7); // late? then everything goes faster until they are down
  let first = K(0, .6, 0, now ? Array.from({ length: 14 }, (_, i) => now[i] || 0) : STAND, { flat: 0 }), keys = M.keys(lie); if (d.flip) { const F = first; for (const i of [8, 10, 12, 14, 16]) [F[i], F[i + 1]] = [F[i + 1], F[i]]; F[18] *= -1; F[19] *= -1; } // the poses are for one side; the first one is already right
  if (low) { keys = keys.filter(k => k[0] > .5); if (low === 'back') { first[2] = PI / 2; first[4] = PI; d.h = h + PI; for (const k of keys) k[4] = Math.max(k[4], PI + .3); } const t0 = keys[0][0] - .3; for (const k of keys) k[0] -= t0; d.low = true; if (low === 'prone') first[2] = PI / 2; }
  d.keys = [first, ...keys]; d.end = d.keys[d.keys.length - 1][0]; q.hop = 1; return kind;
}

// Somebody on foot bumps into them, with this much speed (metres a second), pushing towards (nx, nz). At a run it can knock them over
export function shove(q, nx, nz, force, by, w, now, cars) {
  const off = Math.abs(wrap(Math.atan2(nx, nz) - q.h)), old = q.kind[0] === 'o', hard = force > 5 && !old && R() < .3, kind = off > 2.1 ? hard ? 'back' : 'reel' : off < .9 ? hard ? 'tumble' : 'trip' : hard ? 'tumble' : force > 5 ? 'step' : 'nudge';
  start(q, { c: by, sp: force, time: 0, half: 0, side: 1, nx, nz, kind, k: kind === 'nudge' ? clamp(force / 3, .8, 1.5) : hard ? .7 : clamp(force / 6, .4, .9) }, w, now, false, cars);
}

/* ---------- the body ---------- */
// The points of the body that can touch the ground, bent the way figure.js does it, and its middle
const P = Array.from({ length: 17 }, () => [0, 0, 0, 0]), C = [0, 0, 0]; let Y = 0, Z = 0, n = 0; const tn = (o, a) => { const s = Math.sin(a), c = Math.cos(a), y = Y - o; Y = y * c - Z * s + o; Z = y * s + Z * c; }, put = (x, r) => { const p = P[n++]; p[0] = x; p[1] = Y; p[2] = Z; p[3] = r; };
function points(N, bend) {
  n = 0; const L = N[13] + bend, ts = Math.sin(N[10]), tc = Math.cos(N[10]); let ky = 0, kz = 0;
  for (const i of [0, 1]) {
    const s = i ? 1 : -1, x = s * (.084 + N[14 + i]); for (const z of [-.09, .18]) { Y = 0; Z = z; tn(.075, N[6 + i]); tn(.49, N[4 + i]); tn(.9, N[i]); put(x, .005); } Y = .49; Z = 0; tn(.9, N[i]); put(x, .06); ky += Y; kz += Z; Y = .95; Z = 0; put(s * .08, .1);
    const X = s * (.226 - N[12]); Y = .75; Z = 0; tn(1.15, N[8 + i]); tn(1.415, N[2 + i]); const z = Z, xx = X * tc + z * ts; Z = z * tc - X * ts; tn(.95, L); put(xx, .025); Y = 1.15; Z = 0; tn(1.415, N[2 + i]); { const z = Z, x = X * tc + z * ts; Z = z * tc - X * ts; tn(.95, L); put(x, .045); } Y = 1.42; Z = 0; tn(.95, L); put(s * .17, .06);
  }
  Y = 1.66; Z = .01; tn(1.5, -L * .75); tn(.95, L); put(0, .13); Y = 1.28; Z = .06; tn(.95, L); put(0, .075); Y = 1.28; Z = -.06; tn(.95, L); put(0, .075); Y = 1.24; Z = 0; tn(.95, L); C[1] = .52 * Y + .2 * .93 + .14 * ky; C[2] = .52 * Z + .14 * kz;
}
const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3(), at = new THREE.Vector3(), size = new THREE.Vector3(), AX = [1, 0, 0].map((_, i) => new THREE.Vector3(+(i === 0), +(i === 1), +(i === 2))), row = new Array(24).fill(0);
// Between two poses the joints do not stop: a curve through all of them
function blend(L, t) {
  let i = 0; while (i < L.length - 2 && t >= L[i + 1][0]) i++; const a = L[i], b = L[i + 1], z = L[Math.max(0, i - 1)], e = L[Math.min(L.length - 1, i + 2)], w = b[0] - a[0], u = clamp((t - a[0]) / w, 0, 1), u2 = u * u, u3 = u2 * u; row[1] = mix(a[1], b[1], u);
  for (let k = 2; k < 22; k++) { const p = i ? (b[k] - z[k]) / (b[0] - z[0]) : 0, q = i < L.length - 2 ? (e[k] - a[k]) / (e[0] - a[0]) : 0; let v = (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * w * p + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * w * q; if (k > 2) { const lo = Math.min(a[k], b[k]), hi = Math.max(a[k], b[k]), m = (hi - lo) * .12; v = clamp(v, lo - m, hi + m); } row[k] = v; }
  return row;
}

/* ---------- every frame ---------- */
// Moves them on. cars: those they have to stay clear of. fx: { land(x, y, z) }. True as long as it lasts
export function dodging(q, dt, cars, w, fx, time = 0) {
  const d = q.dodge; if (!d) return false; const N = d.N, go = (x, z) => { const y = groundHeight(x, z); if (w.blocked(x, y + .5, z, .25) && (w.blocked(x, y + .5, z, .06) || !w.blocked(q.x, q.y + .5, q.z, .25)) || y > d.g + .5 || y < d.g - .6 || inside(x, z, cars, .1, d.car, q.y) && !inside(q.x, q.z, cars, .1, d.car, q.y)) return false; q.x = x; q.z = z; return true; }; let v = 0;
  const toCar = () => { const c = d.car; q.h += wrap(Math.atan2(c.x - q.x, c.z - q.z) - q.h) * Math.min(1, dt * 5); }, ground = () => { const y = groundHeight(q.x, q.z); d.g += (y - d.g) * Math.min(1, dt * 16); return d.g; };
  if (d.kind === 'run') { // on their feet: the same steps as everybody, only quick
    d.t += dt; const left = d.D - d.far, top = q.kind[0] === 'o' ? 3 : 4.8; d.v += clamp((left > .5 ? top : 0) - d.v, -9 * dt, 15 * dt); if (d.v > .05) { if (!go(q.x + d.ex * d.v * dt, q.z + d.ez * d.v * dt)) d.v = Math.min(d.v, .2), d.far = d.D; d.far += d.v * dt; q.h += wrap(d.H - q.h) * Math.min(1, dt * 13); } else { d.v = 0; d.rest = (d.rest || 0) + dt; toCar(); }
    q.st += pace(d.v, dt, q.size, q.walk); const p = walk(q.st, d.v / q.size, q.walk, time); for (let i = 0; i < 14; i++) N[i] += (p[i] - N[i]) * Math.min(1, dt * 16); q.y = ground(); d.up = p.drop * q.size; angry(d, d.rest || 0); keep(q, d, cars, go, dt); at.set(q.x, q.y + d.up, q.z); d.m.compose(at, Q.setFromAxisAngle(AX[1], q.h), size.setScalar(q.size)); if (d.rest > .7 + d.mad) finish(q); return true;
  }
  const M = d.M; d.prone = false; const down = d.t > (M.off ? .85 : .5); d.t += dt * d.tempo * (down ? 1 : d.rush); const t = Math.min(d.t, d.end), r = blend(d.keys, t), s = d.side; d.prone = d.t < d.end && r[2] > 1.2 && r[2] < 1.7 && t > 1; v = r[1] * d.k * (down ? 1 : d.rush);
  for (let i = 0; i < 14; i++) N[i] = r[8 + i]; N[14] = r[6]; N[15] = r[7]; if (d.flip) { for (const i of [0, 2, 4, 6, 8, 14]) { const a = N[i]; N[i] = N[i + 1]; N[i + 1] = a; } N[10] *= -1; N[11] *= -1; }
  for (const i of [0, 1]) if (r[5] > 0) N[6 + i] = mix(N[6 + i], clamp(-(N[i] + N[4 + i] + wrap(r[2])), -.75, .95), clamp(r[5], 0, 1));
  if (d.t < d.end) q.h = d.h + wrap(d.H - d.h) * S(0, d.low ? .4 : M.turn || .3, t); else { toCar(); angry(d, d.t - d.end); }
  if (v > .02 && !go(q.x + d.ex * v * dt, q.z + d.ez * v * dt)) { const m = v * dt * .8, a = Math.abs(d.ex) > Math.abs(d.ez), X = [q.x + Math.sign(d.ex) * m, q.z], Z = [q.x, q.z + Math.sign(d.ez) * m]; if (!go(...(a ? X : Z)) && !go(...(a ? Z : X))) d.k *= .9; } /* along whatever stands there */ keep(q, d, cars, go, dt);
  // Which way up they are, and from there how high
  points(N, q.who.bend || 0); Q.setFromAxisAngle(AX[1], q.h).multiply(Q2.setFromAxisAngle(AX[2], -s * r[3])).multiply(Q2.setFromAxisAngle(AX[0], r[2])).multiply(Q2.setFromAxisAngle(AX[1], -s * r[4])); let low = 9; for (const p of P) { V.set(p[0], p[1] - C[1], p[2] - C[2]).applyQuaternion(Q); low = Math.min(low, V.y - p[3]); }
  const g = ground(), lie = g - low * q.size; if (M.off && !d.low && !d.flew && d.t >= M.off) { d.flew = true; d.air = 1; d.vy = d.look ? M.up * .25 : M.up; /* knocked over by somebody on foot they hardly leave the ground */ d.cy = Math.max(lie, d.cy); } if (d.air) { const T = dt * d.rush; d.cy += d.vy * T - G * T * T / 2; d.vy -= G * T; if (d.cy <= lie && d.vy < 0) { d.air = 0; fx?.land?.(q.x, g, q.z); } }
  if (!d.air) d.cy = lie; else d.cy = Math.max(d.cy, lie); q.y = g; at.set(0, -C[1], -C[2]).applyQuaternion(Q).multiplyScalar(q.size); at.x += q.x; at.y += d.cy; at.z += q.z; d.m.compose(at, Q, size.setScalar(q.size)); if (d.t >= d.end + (d.mad || d.look)) finish(q); return true;
}
const finish = q => { q.hop = 0; q.dodge = null; };
// A fist in the air, for the one who drove off
function angry(d, t) { if (!(d.mad > 0) || t <= 0) return; const e = S(0, .25, t) * (1 - S(d.mad - .3, d.mad, t)), f = Math.sin(t * 19) * .16; d.N[2] = mix(d.N[2], -2.35 + f, e); d.N[8] = mix(d.N[8], -1.0 + f, e); d.N[13] = mix(d.N[13], .1, e); }
// Is this place inside a car (or closer to it than m)? If so BOX says where: how far along it and to its left, and how far they would have to go to be out of it
const BOX = { c: null, l: 0, W: 0 };
export function inside(x, z, cars, m = .35, not, y) {
  for (const c of cars) {
    const dx = x - c.x, dz = z - c.z, L = c.t.L / 2 + m, W = (c.t.W || 2.4) / 2 + m; if (c === not || y !== undefined && Math.abs((c.y || 0) - y) > 2.5 || c.mode === 'off' || c.mode === 'lane' || Math.abs(dx) > L + 1 || Math.abs(dz) > L + 1) continue; const s = Math.sin(c.h), k = Math.cos(c.h), l = dx * k - dz * s; if (Math.abs(dx * s + dz * k) > L || Math.abs(l) > W) continue; return Object.assign(BOX, { c, l, W });
  } return null;
}
// Whatever happens, the car does not go through them: it brushes them aside
function keep(q, d, cars, go, dt) {
  const b = inside(q.x, q.z, cars, .35, null, q.y); if (!b) { d.out = 0; return; } const c = b.c, s = Math.sin(c.h), k = Math.cos(c.h), e = d.out || Math.sign(b.l) || Math.sign(d.ex * k - d.ez * s) || 1, r = (4 + c.speed) * dt, m = Math.min(b.W - b.l * e, r);
  if (go(q.x + k * e * m, q.z - s * e * m)) return; d.out = -e; const n = Math.min(b.W + b.l * e, r); if (!go(q.x - k * e * n, q.z + s * e * n)) go(q.x + c.vx * dt * 1.3, q.z + c.vz * dt * 1.3); // a wall on that side? Then out on the other, or along in front of it
}
