// Things you can use on foot. To add one: give the prop a shape in world.js (makeProps) and describe it here.
//   reach: how close, label: what the prompt says, high: where the prompt floats, use(game, thing): what happens
//   seats: places to sit, as [sideways, forward, height, way to sit, turn]
import { groundHeight } from './world.js';

const pick = a => a[(Math.random() * a.length) | 0];
const say = (g, m) => g.on.toast(m), beep = (g, n = 660, v = .08) => g.sound.beep?.(n, v);
const HEADLINES = ['Local man reads documentation, survives', 'City council votes to keep the pier in beta', 'Hydrant hit again: "I had right of way", says hydrant', 'Weather to remain dynamic', 'Opinion: tabs are fine, actually', 'Missing semicolon found safe'];
const SNACKS = ['A can of Null Cola. Refreshingly empty.', 'Byte-size chips. Eight of them.', 'Out of memory bars. You get the wrapper.', 'Energy drink: Force Push. Now you regret nothing.', 'A warm sandwich. It was cached.'];
export const KINDS = {
  garage: { reach: 4.2, high: 1.7, use: (g, t) => { const d = t.door; d.open = !d.open; g.sound.motor?.(.5, 1.9); if (d.open && !d.told) { d.told = true; setTimeout(() => say(g, `${d.home}: read, write and drive. Borrow it if you like`), 700); } } },
  bench: { reach: 1.9, label: 'Sit down', high: 1.25, seats: [[-.45, .04, .47, 'sit'], [.45, .04, .47, 'sit']] },
  cafe: { reach: 1.8, label: 'Take a seat', high: 1.5, seats: [[-.74, 0, .45, 'desk', Math.PI / 2], [.74, 0, .45, 'desk', -Math.PI / 2]] },
  lounger: { reach: 2, label: 'Lie back', high: 1.2, seats: [[0, -.2, .38, 'lounge']] },
  towel: { reach: 1.6, label: 'Lie down in the sun', high: .9, seats: [[0, -.15, .06, 'floor']] },
  vending: { reach: 1.7, label: 'Buy a snack', high: 2.1, use: g => { beep(g, 520); setTimeout(() => g.sound.burst(.16, 500, .12), 380); say(g, pick(SNACKS)); } },
  atm: { reach: 1.6, label: 'Check your balance', high: 1.9, use: g => { beep(g, 880); say(g, `Balance: ${g.found.size} of ${g.stops.length} stops, ${g.coins.size} coins, ${g.save.wins || 0} races won`); } },
  phone: { reach: 1.6, label: 'Pick up the phone', high: 2.4, use: g => { beep(g, 440); setTimeout(() => beep(g, 440), 300); say(g, `A voice says: "${g.talk.hint()}"`); } },
  news: { reach: 1.5, label: 'Read the headline', high: 1.5, use: g => say(g, pick(HEADLINES)) },
  meter: { reach: 1.35, label: 'Feed the meter', high: 1.75, use: g => { beep(g, 1200, .05); say(g, pick(['Two more hours. Nobody was checking.', 'The meter says thank you. In hex.', 'Paid. This may be the only car park with good manners.'])); } },
  cart: { reach: 2.1, label: 'Order something', high: 2.7, use: g => { beep(g, 700); say(g, pick(['One hot dog. Extra async sauce.', 'A pretzel with infinite loops.', 'Fresh lemonade, squeezed on demand.', 'The special is always the same. They call it a constant.'])); } },
  shower: { reach: 1.8, label: 'Rinse off the sand', high: 2.5, use: (g, t) => { t.on = 3; g.sound.burst(.12, 2600, 2.6, 'highpass'); say(g, 'Sand removed. Mostly.'); } },
  checkin: { reach: 1.7, label: 'Check in', high: 1.9, use: g => { beep(g, 900, .05); say(g, pick(['Checked in. Please write a meaningful commit message', 'Seat 0A. We count from zero', 'Your bag is over the limit: 512 dependencies', 'Boarding pass printed. It expires in 60 seconds, like every token', 'You have been upgraded to the latest major version. Some things may break'])); } },
  flights: { reach: 3, label: 'Read the flight board', high: 2.4, use: g => say(g, pick(['NUL 404 to Not Found: lost. As expected', 'FRI 500 to Production: cancelled. Nobody flies there on a Friday', 'REL 2.0 from Next Quarter: delayed until next quarter', 'DNS 053: propagating. Allow up to 48 hours'])) },
  scope: { reach: 1.7, label: 'Look through the telescope', high: 1.9, use: (g, t) => g.look_through(t) },
  arcade: { reach: 1.6, label: 'Play Reaction Time', high: 2.2, use: (g, t) => g.things.arcade(t) },
};
KINDS.cafeb = KINDS.cafe;

export class Things {
  constructor(game) {
    this.g = game; this.used = 0; this.map = new Map(); this.list = []; for (const k of game.world.knock) if (KINDS[k.kind]) this.add(k.kind, k.x, k.y, k.z, k.rot, k); for (const t of game.world.seats) this.add(t.kind, t.x, t.y, t.z, t.a, null); for (const d of game.world.garages) { const t = this.add('garage', d.x, d.y, d.z, d.a); t.door = d; Object.defineProperty(t, 'label', { get: () => d.open ? 'Close the garage' : 'Open the garage' }); }
  }
  add(kind, x, y, z, a = 0, knock = null) { const t = { kind, d: KINDS[kind], x, y, z, a, knock, busy: [], id: this.list.length }; this.list.push(t); const k = `${x >> 3},${z >> 3}`; (this.map.get(k) || this.map.set(k, []).get(k)).push(t); return t; }
  // Where a seat really is
  seat(t, i) { const [side, fwd, high, way, turn = 0] = t.d.seats[i], s = Math.sin(t.a), c = Math.cos(t.a); return { thing: t, i, way, x: t.x + c * side + s * fwd, z: t.z - s * side + c * fwd, y: t.y + high, h: t.a + turn }; }
  free(t, i) { return !t.busy[i]; }
  nearest(p) {
    let best = null, bd = 9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of this.map.get(`${(p.x >> 3) + a},${(p.z >> 3) + b}`) || []) {
      if (t.knock?.gone || Math.abs(t.y - p.y) > 1.2 || t.on > 0) continue; const d = Math.hypot(t.x - p.x, t.z - p.z); if (d > t.d.reach || d >= bd || t.d.seats && !t.d.seats.some((_, i) => this.free(t, i))) continue; bd = d; best = t; }
    this.d = bd; return best;
  }
  // Driving up to one of the garages
  drive(p) { if (p.car.speed > 9) return null; return this.list.find(t => t.door && Math.abs(t.y - p.y) < 2 && Math.hypot(t.x - p.x, t.z - p.z) < 10) || null; }
  use(t) {
    this.used++; if (!t.d.seats) return t.d.use(this.g, t); let best = null; t.d.seats.forEach((_, i) => { if (!this.free(t, i)) return; const s = this.seat(t, i), d = Math.hypot(s.x - this.g.p.x, s.z - this.g.p.z); if (!best || d < best[0]) best = [d, s]; }); if (best) this.g.sit(best[1]);
  }
  update(dt) {
    for (const t of this.list) if (t.on > 0) { t.on -= dt; if (Math.random() < dt * 60) this.g.puff(t.x + Math.sin(t.a) * .35, t.y + 2.1, t.z + Math.cos(t.a) * .35, 6); }
    const G = this.game; if (!G) return; const g = this.g; if (Math.hypot(G.t.x - g.p.x, G.t.z - g.p.z) > 3 || g.p.car) { this.game = null; return; } G.wait -= dt; if (G.wait <= 0 && !G.at) { G.at = g.time; g.on.alert('NOW!', 'good', 1.2); beep(g, 990, .12); }
  }
  // Reaction Time: press again the moment it says NOW
  arcade(t) {
    const g = this.g, G = this.game; if (!G) { this.game = { t, wait: 1.4 + Math.random() * 2.6, at: 0 }; g.on.alert('GET READY...', 'warn', 4); beep(g, 330); return; }
    this.game = null; if (!G.at) return say(g, 'Too early. That was a race condition.'); const ms = Math.round((g.time - G.at) * 1000), best = !g.save.react || ms < g.save.react; if (best) g.save.react = ms; g.persist(); say(g, `${ms} ms${best ? '. New high score!' : `. High score: ${g.save.react} ms`}`);
  }
}
