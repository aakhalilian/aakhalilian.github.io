// Street races: pull up next to a sports car, press E, and beat it to the last checkpoint.
import { nodeX, nodeZ, COLS, ROWS, groundHeight } from './world.js';
import { route, street, corner, inCity } from './roads.js';
import { steer, pace, ahead } from './pilot.js';
import { STREET } from './tuning.js';
import { emit } from './bus.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), LINES = ['You are on.', 'Try to keep up.', 'Finally. I was idling.', 'Loser buys the coffee.', 'First one there gets to name the branch.'];
export class Street {
  constructor(game) { this.g = game; this.out = []; }
  // The closest car that would say yes
  rival() {
    const g = this.g, c = g.p.car; if (!c || g.race || g.police.wanted || c.state === 'failing' || c.state === 'dead' || c.t.quiet || c.y > 1 || !inCity(c.x, c.z)) return null; let best = null, bd = STREET.reach;
    for (const v of g.traffic.cars) { if (v === c || v.mode !== 'lane' || !inCity(v.x, v.z) || !STREET.cars.includes(v.type) || this.g.time < (v.tired || 0)) continue; const d = Math.hypot(v.x - c.x, v.z - c.z); if (d < bd) { bd = d; best = v; } } return best;
  }
  // Checkpoints at junctions, finishing by a project you have not seen yet when there is one in range
  plan(i, j, di, dj) {
    const g = this.g, gates = []; let a = i + di, b = j + dj, x = di, y = dj; const seen = new Set([`${i},${j}`]), goal = g.markers.filter(m => m.stop?.kind === 'project' && !g.found.has(m.stop.slug)).map(m => corner(m.x, m.z)).map(([X, Z]) => [Math.round((X - nodeX(0)) / 72), Math.round((Z - nodeZ(0)) / 72)]).find(([p, q]) => { const n = Math.abs(p - a) + Math.abs(q - b); return n > 4 && n < 10; }); // finish at a stop they have not seen yet, if there is one at a good distance
    for (let n = 0; n < STREET.gates; n++) { gates.push({ x: nodeX(a), z: nodeZ(b) }); seen.add(`${a},${b}`); if (goal && a === goal[0] && b === goal[1] && n > 2) break;
      const opts = [[x, y], [-y, x], [y, -x]].filter(([p, q]) => a + p >= 0 && b + q >= 0 && a + p <= COLS && b + q <= ROWS && !seen.has(`${a + p},${b + q}`)); if (!opts.length) break; opts.sort((p, q) => (goal ? Math.hypot(a + p[0] - goal[0], b + p[1] - goal[1]) - Math.hypot(a + q[0] - goal[0], b + q[1] - goal[1]) : 0) + (Math.random() - .5) * (goal ? .8 : 2)); [x, y] = opts[0]; a += x; b += y; }
    return gates;
  }
  // Line both cars up at the last junction behind you, facing the way you were going
  start(v) {
    const g = this.g, c = g.p.car, s = street(c.x, c.z), dir = s.axis === 'z' ? [0, Math.cos(c.h) >= 0 ? 1 : -1] : [Math.sin(c.h) >= 0 ? 1 : -1, 0], cl = (n, m) => clamp(n, 0, m); let i = Math.round((c.x - nodeX(0)) / 72), j = Math.round((c.z - nodeZ(0)) / 72); if (dir[0]) i = cl(dir[0] > 0 ? Math.floor((c.x - nodeX(0)) / 72) : Math.ceil((c.x - nodeX(0)) / 72), COLS); else j = cl(dir[1] > 0 ? Math.floor((c.z - nodeZ(0)) / 72) : Math.ceil((c.z - nodeZ(0)) / 72), ROWS);
    let [di, dj] = dir; if (i + di < 0 || i + di > COLS || j + dj < 0 || j + dj > ROWS) { di = -di; dj = -dj; } const h = Math.atan2(di, dj), rx = -dj, rz = di, sx = nodeX(i) + di * 17, sz = nodeZ(j) + dj * 17, gates = this.plan(i, j, di, dj);
    if (v.mode === 'lane') g.traffic.release(v); v.repair(); v.nitro = 1; const at = (o, k) => ({ x: sx + rx * o, z: sz + rz * o, h, y: groundHeight(sx, sz), vx: 0, vz: 0, vy: 0, yaw: 0, steer: 0, air: false, pitch: 0, roll: 0, stun: 0 });
    for (const o of g.traffic.cars) if (o !== v && o !== c && o.mode !== 'off') { const f = (o.x - sx) * di + (o.z - sz) * dj, l = Math.abs((o.x - sx) * rx + (o.z - sz) * rz); if (f > -14 && f < 52 && l < 7) g.traffic.park(o); }
    Object.assign(v, at(-1.7), { mode: 'race', unit: null, race: { stuck: 0, rev: 0, tries: 0, plan: 0, path: null, n: 0, skill: STREET.skill[0] + Math.random() * (STREET.skill[1] - STREET.skill[0]) } }); v.root.visible = true; v.sync(1); g.placeAt(sx + rx * 2.6, sz + rz * 2.6, h); g.near = null;
    g.race = { street: true, gates, n: 0, t: 0, wait: 3.9, rival: v, name: v.name }; g.gate.g.visible = true; g.setGate(); emit('race_started', { race: 'Street race', vehicle: v.name }); g.on.banner('STREET RACE', `${v.name}: "${LINES[(Math.random() * LINES.length) | 0]}"`); g.sound.beep(440);
  }
  // Who is ahead: gates passed, then distance to the next one
  score(n, x, z) { const G = this.g.race.gates[Math.min(n, this.g.race.gates.length - 1)]; return n * 1000 - Math.hypot(G.x - x, G.z - z); }
  get lead() { const g = this.g, R = g.race, v = R.rival; return this.score(R.n, g.p.x, g.p.z) >= this.score(v.race.n, v.x, v.z); }

  update(dt) {
    const g = this.g, R = g.race; if (!R?.street) return;
    if (R.wait > 0) { const was = Math.ceil(R.wait); R.wait -= dt; const n = Math.ceil(R.wait); if (n !== was && n <= 3) { if (n > 0) { g.on.alert(String(n), 'warn', 1); g.sound.beep(440, .12); } else { g.on.alert('GO!', 'good', 1.2); g.sound.beep(880, .16); } } return; }
    const v = R.rival, G = R.gates[v.race.n]; if (Math.hypot(G.x - v.x, G.z - v.z) < 11) { v.race.n++; v.race.path = null; if (v.race.n >= R.gates.length) return this.finish(false); }
  }
  finish(won, why) {
    const g = this.g, R = g.race; if (!R) return; const v = R.rival; g.race = null; g.gate.g.visible = false; if (won) { g.save.wins = (g.save.wins || 0) + 1; g.persist(); } g.sound.chime(won); emit('race_finished', { race: 'Street race', result: won ? 'won' : 'lost', seconds: Math.round(R.t), vehicle: R.name });
    g.on.banner(won ? 'RACE WON' : 'RACE LOST', why || `${R.t.toFixed(1)} s against the ${R.name}${won ? `. ${g.save.wins} won so far` : ''}`, won ? 'good' : 'bad'); this.leave(v);
  }
  // Back to being traffic: drive off normally, and slip into a lane once nobody is looking
  leave(v) { if (!v.race) return; v.race.path = null; v.race.off = true; v.tired = this.g.time + STREET.rest; if (!this.out.includes(v)) this.out.push(v); }

  drive(dt) {
    const g = this.g, R = g.race; if (R?.street) this.pilot(R.rival, dt, R); for (let i = this.out.length - 1; i >= 0; i--) { const v = this.out[i], d = Math.hypot(v.x - g.p.x, v.z - g.p.z), L = g.p.look; if (v === g.p.car) { v.race = null; this.out.splice(i, 1); continue; } if (d > 170 || d > 55 && L && (v.x - g.p.x) * L.x + (v.z - g.p.z) * L.z < 0 || v.race.tries > 3 && d > 30) { v.race = null; this.out.splice(i, 1); g.traffic.place(v, g.p); continue; } this.pilot(v, dt, null); }
  }
  pilot(v, dt, R) {
    const g = this.g, u = v.race, I = v.input; I.boost = false; if (v.state === 'dead' || R?.wait > 0) Object.assign(I, { gas: 0, brake: 0, steer: 0, hand: true });
    else {
      if (u.off && (!u.to || Math.hypot(u.to.x - v.x, u.to.z - v.z) < 14)) { const [x, z] = corner(v.x, v.z), o = [[72, 0], [-72, 0], [0, 72], [0, -72]].map(([a, b]) => ({ x: x + a, z: z + b })).filter(q => q.x >= nodeX(0) && q.x <= nodeX(COLS) && q.z >= nodeZ(0) && q.z <= nodeZ(ROWS)); u.to = o[(Math.random() * o.length) | 0] || { x, z }; u.path = null; }
      if ((u.plan -= dt) <= 0 || !u.path) { u.plan = .2; if (u.off) u.path = route(v.x, v.z, u.to, null).points; else { const G = R.gates[u.n], N = R.gates[u.n + 1], q = [[v.x, v.z], [G.x, G.z]]; if (N) q.push([N.x, N.z]); u.path = q; } } else { u.path[0][0] = v.x; u.path[0][1] = v.z; }
      const straight = R && Math.hypot(R.gates[u.n].x - v.x, R.gates[u.n].z - v.z) > 40, far = R ? this.score(u.n, v.x, v.z) - this.score(R.n, g.p.x, g.p.z) : 0; // a long way in front they ease off a little; they never cheat to catch up
      v.boost = R ? u.skill : 1; const want = u.off ? 13 : pace(u.path, far > 90 ? 26 : 60, 150 * u.skill, 19 * u.skill, 9), [ax, az] = ahead(v, u.path, 8); const e = steer(v, u, ax, az, want, g.vehicles, null, dt); I.boost = !!straight && !u.off && Math.abs(e) < .1 && v.t.nitro && v.nitro > .35 && far < 40;
    }
    v.drive(dt, g.world, g.fx); v.sync(dt);
  }
}
