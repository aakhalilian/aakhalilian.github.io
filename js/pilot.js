// Driving shared by everyone who isn't on rails: police and street racers.
import { along } from './roads.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// Fastest safe speed for the next bend on a route. corner: speed carried through it, squared. grip: how late they dare to brake.
export function pace(path, top, corner = 110, grip = 17, early = 8) {
  let run = 0, bend = 0; for (let i = 1; i < path.length - 1; i++) { const [ax, az] = path[i - 1], [bx, bz] = path[i], [cx, cz] = path[i + 1]; const l = Math.hypot(bx - ax, bz - az); run += l; bend = bend * Math.max(0, 1 - l / 22) + wrap(Math.atan2(cx - bx, cz - bz) - Math.atan2(bx - ax, bz - az)); /* a bend can be one sharp corner or many small ones */ if (Math.abs(bend) > .5 && run > 2) return Math.min(top, Math.sqrt(corner + 2 * grip * Math.max(0, run - early))); if (run > 130) break; } return top;
}
// Something in the way? Returns how much to turn (positive: right) and how near it is
const out = { turn: 0, gap: 1e9 };
export function avoid(v, vehicles, skip) {
  const s = Math.sin(v.h), k = Math.cos(v.h), vf = v.forward, reach = 7 + Math.max(0, vf) * .7; out.turn = 0; out.gap = reach;
  for (const o of vehicles) { if (o === v || o === skip || o.mode === 'off') continue; const ox = o.x - v.x, oz = o.z - v.z; if (Math.abs(ox) > reach || Math.abs(oz) > reach || Math.abs(o.y - v.y) > 2) continue; const f = ox * s + oz * k, r = -ox * k + oz * s, w = (v.t.W + (Math.abs(Math.sin(o.h - v.h)) > .6 ? o.t.L : o.t.W)) / 2 + .45; if (f < 1 || f > reach || Math.abs(r) > w) continue; if (f < out.gap) { out.gap = f; out.turn = clamp((r > 0 ? -1 : 1) * (w - Math.abs(r)) / Math.max(4, f - 2) * 1.6, -.5, .5); } } return out;
}
// Point the car at (ax, az) and hold a speed. u: small memory for getting unstuck.
export function steer(v, u, ax, az, want, vehicles, skip, dt) {
  const I = v.input, vf = v.forward; let err = wrap(v.h - Math.atan2(ax - v.x, az - v.z)); const a = avoid(v, vehicles, skip); if (a.turn) { err += a.turn; if (a.gap < 9 + vf * .25) want = Math.min(want, Math.max(9, vf * .8)); } if (Math.abs(err) > .7) want = Math.min(want, Math.abs(err) > 1.5 ? 8 : 13);
  I.hand = false; if (u.rev > 0) { u.rev -= dt; I.gas = 0; I.brake = 1; I.steer = u.side; return err; }
  I.steer = clamp(err * 2.6 - v.yaw * .16, -1, 1); I.gas = vf < want ? 1 : 0; I.brake = vf > want + 2.5 && vf > .5 ? 1 : 0; if (want < .4 && vf < 1) { I.gas = I.brake = 0; I.hand = true; } if (Math.abs(err) > .9 && vf > 13) I.hand = true;
  if (I.gas && v.speed < 1.2 && !v.air) { if ((u.stuck += dt) > .8) { u.stuck = 0; u.rev = .9 + Math.random() * .5; u.side = err > 0 ? -1 : 1; u.path = null; u.tries = (u.tries || 0) + 1; } } else { u.stuck = Math.max(0, u.stuck - dt); if (v.speed > 9) u.tries = 0; } return err;
}
export const ahead = (v, path, far = 9) => along(path, far + v.speed * .5);
