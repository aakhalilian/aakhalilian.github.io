// First-time hints in the corner of the screen. Each one shows once, ever, and goes away when you do the thing.
//   text: for the keyboard, with keys in front    tap: the same for a phone
//   when: is it worth saying now    done: they just did it, or it no longer applies    first: order, lowest first    secs: how long it stays
const foot = g => !g.p.car && !g.away, wheels = g => !!g.p.car;
export const TIPS = [
  { id: 'out', first: 1, keys: ['F'], tap: 'Tap Get out to leave the car', text: 'Get out of the car', when: g => wheels(g) && g.played > 2.5, done: foot },
  { id: 'talk', first: 2, keys: ['E'], tap: 'Get close to people and tap the yellow button to talk', text: 'Talk to people in the street when you are on foot', when: g => foot(g) && (g.talk.near || g.played > 11), done: g => g.talk.active },
  { id: 'signs', first: 3, text: 'Follow the green sign. Every exit is a project.', when: g => wheels(g) && g.played > 19 && !g.found.size, done: g => g.found.size > 0 },
  { id: 'police', first: 0, text: 'Code Police are after you. More stars, more patrol cars. Stay out of their sight to lose them.', secs: 9, when: g => g.police.wanted, done: g => !g.police.wanted },
  { id: 'repair', first: 1, keys: ['R'], text: 'Repair the car and put it back on the road', desk: true, when: g => wheels(g) && !g.police.wanted && (g.p.car.state === 'severe' || g.p.car.state === 'failing'), done: g => foot(g) || g.p.car.state === 'ok' },
  { id: 'in', first: 1, keys: ['F'], tap: 'Tap Get in. Any car, bus, truck or bike will do.', text: 'Get in. Any car, bus, truck or bike will do.', when: g => foot(g) && !g.walker.seat && g.ride, done: wheels },
  { id: 'swap', first: 1, keys: ['E'], tap: 'Tap the yellow button to swap boats.', text: 'Swaps to the boat next to you. Slow down beside any of them, they stop for you.', secs: 8, when: g => g.p.boat && g.crews(60), done: g => !g.p.boat },
  { id: 'boat', first: 1, keys: ['F'], tap: 'Gas and Brake work the engine. Tap Step off next to a dock or the beach.', text: 'Step off next to a dock, a quay or the beach. W and S work the engine.', secs: 9, when: g => g.p.boat?.speed > 1, done: g => !g.p.boat },
  { id: 'fly', first: 0, keys: ['W'], tap: 'Hold Gas to take off, then pull the stick down to climb. Left and right turn.', text: 'Hold for power down the runway, then Space lifts the nose, Shift lowers it. A and D turn.', secs: 11, when: g => g.p.plane && !g.p.plane.fly, done: g => !g.p.plane || g.p.plane.fly && g.p.plane.high > 40 },
  { id: 'dodge', first: -1, text: 'Let the missile come close, then turn as hard as you can: A or D together with Space', tap: 'Let the missile come close, then turn as hard as you can: stick to the side and pull', secs: 9, when: g => g.raptors.phase === 'hunt', done: g => !g.p.plane },
  { id: 'bail', first: 1, keys: ['F'], tap: 'Tap Jump to leave the plane. You always wear a parachute.', text: 'Jump out. You always wear a parachute.', secs: 9, when: g => g.p.plane?.fly && g.p.plane.high > 60, done: g => !g.p.plane },
  { id: 'land', first: 2, text: 'To land, line up and hold S: it glides down by itself. Space lifts the nose for a softer touch', tap: 'To land, line up and hold Brake: it glides down by itself. Climb lifts the nose for a softer touch', secs: 10, when: g => g.p.plane?.fly && g.p.plane.time > 60, done: g => !g.p.plane || !g.p.plane.fly },
  { id: 'chute', first: 0, keys: ['Space'], tap: 'Tap Open for the parachute. It opens by itself if you forget.', text: 'Opens the parachute. It opens by itself if you forget.', secs: 6, when: g => g.fall.on === 'dive' && g.fall.high > 60, done: g => g.fall.on !== 'dive' },
  { id: 'glide', first: 0, tap: 'Steer with the stick. Pull it down just before you land.', text: 'A and D steer, W dives, S brakes. Brake just before you land.', secs: 8, when: g => g.fall.on === 'glide' && g.fall.open > .9, done: g => g.fall.on !== 'glide' },
  { id: 'nitro', first: 2, keys: ['Shift'], tap: 'Hold the Nitro button for a burst of speed', text: 'Hold for nitro', when: g => wheels(g) && g.p.car.t.nitro && g.p.car.forward > 9 && g.played > 24, done: g => foot(g) || g.p.car.burning },
  { id: 'race', first: 1, keys: ['E'], tap: 'Tap the yellow button to challenge a sports car to a street race', text: 'Challenge a sports car to a street race', when: g => g.offer?.kind === 'race', done: g => foot(g) || !!g.race },
  { id: 'use', first: 1, keys: ['E'], tap: 'Tap the yellow button to use things: benches, beach chairs, machines, phones', text: 'Use things around the city: benches, beach chairs, machines, phones', when: g => g.offer?.kind === 'thing' || g.offer?.kind === 'ball', done: g => !!g.walker.seat || g.things.used > 0 || wheels(g) },
  { id: 'pedal', first: 2, keys: ['Shift'], tap: 'Hold Sprint to pedal harder', text: 'Hold to pedal harder', when: g => wheels(g) && g.p.car.t.p.pedal && g.p.car.forward > 3, done: g => foot(g) || g.p.car.input.boost },
];

export class Tips {
  constructor(game, el, seen) { this.g = game; this.el = el; this.seen = new Set(seen); this.now = null; this.rest = 0; this.t = 0; el.querySelector('button').onclick = () => this.hide(); }
  update(dt) {
    const g = this.g, quiet = g.talk.active || g.locked || g.race?.wait > 0 || g.sinking;
    if (this.now) { this.t -= dt; if (this.t <= 0 || this.now.done(g) || quiet) this.hide(); return; }
    if ((this.rest -= dt) > 0 || quiet) return; let best = null; for (const t of TIPS) if (!this.seen.has(t.id) && !(t.desk && g.touchy) && (!best || t.first < best.first) && t.when(g) && !t.done(g)) best = t; if (best) this.show(best);
  }
  show(t) {
    this.now = t; this.t = t.secs || 7; this.seen.add(t.id); this.g.persist(); const [k, p] = [this.el.querySelector('.tip-keys'), this.el.querySelector('p')]; k.replaceChildren(...(this.g.touchy ? [] : t.keys || []).map(n => Object.assign(document.createElement('kbd'), { textContent: n }))); k.hidden = !k.children.length;
    p.textContent = this.g.touchy && t.tap || t.text; this.el.classList.add('on');
  }
  hide() { this.now = null; this.rest = 1.6; this.el.classList.remove('on'); }
}
