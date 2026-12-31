// How people walk, jog, run and stand. The feet come first: while a foot carries weight it stays put on the ground and rolls
// from heel to toe, then it swings forward to where the next step lands. Hip, knee and ankle are bent to reach it (two bones and
// a bit of trigonometry), so nobody slides and the knees fold by themselves. The timing follows what is measured on real people:
// a foot is down for about 60% of a walking cycle and a third of a jog, the heel lands first, and arms swing against the legs.
import { GAIT } from './tuning.js';
const HIP = .9, UP = .41, LOW = .415, ANKLE = .075, REACH = .8238, BALL = .125, HEEL = -.075, TAU = Math.PI * 2;
export const S = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const running = v => S(1.9, 2.8, v);

// Metres covered by one cycle, which is two steps. Everyone lengthens their stride as they speed up. v is for somebody of normal height
export const stride = (v, w) => mix(.72 + .47 * v, 1.15 + .41 * v, running(v)) * (w?.step || 1);
// How far along the cycle someone gets in this time: count it up in their st. Feet land at every half
export const pace = (v, dt, size = 1, w) => v > .01 ? v / size * dt / stride(v / size, w) : 0;
// Everybody walks a little differently, and that stays theirs
export const manner = (old, woman) => { const r = (a, b) => a + Math.random() * (b - a); return { step: r(.94, 1.06) * (old ? .8 : 1), arm: r(.7, 1.25) * (old ? .6 : 1), sway: r(.8, 1.2) * (woman ? 1.3 : 1), seed: Math.random() * 99, old: !!old }; };

// One pose, used again for everyone: hips L R, arms L R, knees L R, ankles L R, elbows L R, shoulder turn, hip sway, hands in, lean
export const POSE = new Array(14).fill(0); POSE.drop = POSE.land = POSE.zl = POSE.zr = 0;
const foot = { z: 0, y: 0, p: 0 }, at = [{ z: 0, y: 0, p: 0 }, { z: 0, y: 0, p: 0 }];
// The ankle when the foot is tilted: heel up it turns over the ball, toes up it turns over the heel
function tilt(z, p) { const b = p > 0 ? BALL : HEEL, s = Math.sin(p), c = Math.cos(p); foot.z = z + b + ANKLE * s - b * c; foot.y = ANKLE * c + b * s; foot.p = p; }

// Two bones: how far to bend the knee, then turn the whole leg towards the ankle. z, y: where the ankle is, p: how the foot is tilted, hip: how high the hip is
export function leg(P, i, z, y, p, hip) { const dy = hip - y, d = Math.max(.3, Math.min(REACH + .0008, Math.hypot(z, dy))), k = Math.PI - Math.acos(Math.max(-1, Math.min(1, (UP * UP + LOW * LOW - d * d) / (2 * UP * LOW)))), h = Math.atan2(-z, dy) - Math.asin(Math.min(1, LOW * Math.sin(k) / d)); P[i] = h; P[4 + i] = k; P[6 + i] = p - h - k; }

// ph: where in the cycle, v: speed for someone of normal height, w: their manner, time: seconds, for breathing, gl, gr: how much higher the ground is under each foot
export function walk(ph, v, w, time = 0, gl = 0, gr = 0) {
  const P = POSE, r = running(v), m = S(0, .75, v), L = stride(v, w), D = mix(w?.old ? .67 : .62, Math.min(.42, .86 / L), r), travel = D * L, front = travel * mix(.41, .37, r), hit = mix(w?.old ? -.2 : -.34, -.1, r), push = mix(w?.old ? .65 : 1, 1.05, r), lift = mix(.035 + .02 * v, Math.min(.26, .05 + .028 * v), r), roll = [mix(.16, .1, r), mix(.56, .42, r)];
  let hip = mix(HIP - .004, HIP - mix(.012, .046 + .003 * v, r) + mix(.012, -.03, r) * Math.cos(2 * TAU * (ph - D / 2)), m);
  for (let i = 0; i < 2; i++) {
    const u = (((ph + i * .5) % 1) + 1) % 1, a = at[i], g = i ? gr : gl;
    if (u < D) { const s = u / D; tilt(front - travel * s, s < roll[0] ? hit * (1 - s / roll[0]) : s > roll[1] ? push * ((s - roll[1]) / (1 - roll[1])) ** 1.9 : 0); a.z = foot.z; a.y = foot.y; a.p = foot.p; }
    else { // in the air: from where it left the ground to where it lands, folding early and reaching out late
      const t = (u - D) / (1 - D), q = L * (1 - D); tilt(front - travel, push); const z0 = foot.z, y0 = foot.y; tilt(front, hit); const z1 = foot.z, y1 = foot.y, t2 = t * t, t3 = t2 * t;
      a.z = z0 * (2 * t3 - 3 * t2 + 1) + z1 * (3 * t2 - 2 * t3) + (t3 - 2 * t2 + t) * -q * .25 + (t3 - t2) * -q * .55; a.p = t < .6 ? push * (1 - S(0, .6, t)) + .12 * r * Math.sin(t / .6 * Math.PI) : hit * S(.6, .95, t);
      a.y = mix(y0, y1, S(0, 1, t)) + lift * Math.sin(Math.PI * t ** mix(.8, .6, r)); const low = ANKLE * Math.cos(a.p) + Math.max(.17 * Math.sin(a.p), -.09 * Math.sin(a.p)), up = .015 * Math.sin(Math.PI * t) + low - a.y; if (up > 0) a.y += up * S(0, .3, t);
    }
    a.z *= m; a.y = mix(ANKLE, a.y, m) + g; a.p *= m;
  }
  for (const a of at) { const long = REACH - .016 * r * m, far = a.y + Math.sqrt(long * long - Math.min(.5, a.z * a.z)); hip = Math.min(hip, far) - .004 * Math.exp(-Math.abs(hip - far) * 120) * m; } // never higher than the legs are long
  for (let i = 0; i < 2; i++) leg(P, i, at[i].z, at[i].y, at[i].p, hip);
  const fast = S(3, 7.5, v); // an easy jog keeps the arms low and loose, only a real run bends them up
  const sw = m * (w?.arm || 1) * GAIT.arms * mix(.1 + .15 * v, .27 + .16 * fast, r); for (let i = 0; i < 2; i++) { const c = Math.cos(TAU * (ph + i * .5 - .03)), fwd = .5 - .5 * c; P[2 + i] = sw * c + mix(.03, .1, r) * m; P[8 + i] = mix(-.16, mix(-.2 - .3 * fwd * Math.min(1, v), -.85 - .4 * fast - .22 * fwd, r), m); }
  P[10] = -m * mix(.05 + .035 * v, .09 + .05 * fast, r) * Math.cos(TAU * ph); P[11] = -m * GAIT.sway * (w?.sway || 1) * mix(.02, .012, r) * Math.cos(TAU * (ph - D / 2)); P[12] = mix(.015, .05, r * m); P[13] = m * mix(.015, .05 + .012 * v, r); P.drop = hip - HIP; P.land = front * m; P.zl = at[0].z; P.zr = at[1].z;
  const still = 1 - S(0, .6, v); if (still > 0) { // nobody stands quite still: they breathe, and shift their weight from one leg to the other. The leg without it goes soft at the knee
    const o = w?.seed || 0, b = Math.sin(time * 1.5 + o) * still, n = Math.sin(time * .31 + o * 3), q = n * Math.min(1, Math.abs(n) * 2.2) * still, bent = q > 0 ? 0 : 1, k = Math.abs(q) * .24 * (1 - S(.02, .07, Math.abs(gl - gr)));
    P[2] += .035 * still + b * .012; P[3] += .02 * still - b * .01; P[8] -= b * .02; P[9] += b * .02; P[10] += q * .06; P[11] += GAIT.sway * q * .024; P[bent] -= k * .52; P[4 + bent] += k; P[6 + bent] -= k * .48;
  } return P;
}

/* ---------- somebody talks to you ---------- */
// Stop and turn to whoever is talking, and afterwards back to the way you stood. True while that is going on. Those on a bench stay seated
export function attend(q, dt) {
  const held = q.hold != null; if (!held && q.stood == null) return false; q.v = 0; if (q.sits) return held; if (held) q.stood ??= q.h; else if (q.go) { q.stood = null; return false; } /* the ones who walk just go on */
  const d = (held ? q.hold : q.stood) - q.h, turn = Math.atan2(Math.sin(d), Math.cos(d)); q.h += turn * Math.min(1, dt * 5.5); if (!held && Math.abs(turn) < .04) q.stood = null; return true;
}
// One hand talks along
export function gesture(q, P) { if (q.says > 0) { const g = Math.sin(q.says * 5) * .16; P[3] = -.32 + g; P[9] = -1.15 + g * 1.6; } return P; }
