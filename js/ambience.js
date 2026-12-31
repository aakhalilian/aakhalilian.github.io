// The city around you: traffic, people, birds, the sea, passing cars and footsteps. It follows what is really on the street near you.
// A few short recordings loop underneath (sources in audio/CREDITS.txt); everything else is made in the browser.
import { STREETLIFE as L, ENGINES, FALLING } from './tuning.js';
import { flow } from './vehicles.js';
import { inField } from './land.js';
import { LEVEL } from './sea.js';
import { district, groundHeight, onPier, hilly, footing } from './world.js';

const R = Math.random, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), S = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, between = ([a, b]) => a + R() * (b - a);
// Length of the part that repeats, in seconds. spare: a stand-in made of noise when the recording can't be loaded
const BEDS = { road: { len: 22, spare: 260 }, crowd: { len: 22 }, waves: { len: 26, spare: 620 }, birds: { len: 19.994 } }, CALLS = [[0, 4.1], [4.6, 3.1], [8.2, 7.4]];
// How built-up each part of town sounds: traffic, people
const PLACE = { 'Runtime Square': [1, 1], 'Downtown Main': [1, .9], Middleware: [.75, .8], 'Legacy District': [.5, .6], 'Merge Heights': [.34, .45], 'Fork Park': [.3, .6], 'Port 8080': [.55, .35], 'Legacy Coast': [.35, .4], 'Null Beach': [.16, .9], 'Deprecated Pier': [.08, 1], 'The Greenfield': [.05, .15], 'Upstream Harbor': [.6, .75], 'Port Forward Marina': [.12, .8], 'Breakpoint Bridge': [.5, .4], 'The Mainstream': [.3, .3], 'Cape Heartbeat': [.04, .2], 'Root Access Estates': [.12, .25], 'Shell Script Plaza': [.3, .5], 'CD International': [.4, .75] };

export class Ambience {
  constructor(ac, out, noise) {
    this.ac = ac; this.noise = noise; const G = this.G = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
    this.out = G(0, out); this.tone = ac.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 900; this.tone.Q.value = .3; this.tone.connect(this.out); this.near = G(1, out); // your own steps are never muffled
    this.beds = {}; for (const k in BEDS) this.beds[k] = G(0, this.tone); this.lv = { road: 0, crowd: 0, waves: 0, birds: 0 }; this.town = [.5, .5]; this.wait = { horn: 6 + R() * 10, siren: between(L.siren), gull: 3, chat: 4, clink: 1, toot: 12 }; this.tick = 0; this.count = 0;
    this.cars = Array.from({ length: L.passing }, () => this.voice()); this.steps = this.makeSteps(); setTimeout(() => this.load(), 1200);
  }
  pan(to, v = 0) { const p = this.ac.createStereoPanner?.(); if (!p) return { node: to, set() {} }; p.pan.value = v; p.connect(to); return { node: p, set: x => p.pan.setTargetAtTime(x, this.ac.currentTime, .06) }; }
  // Fetched once, after the game has started, and kept
  async load() {
    this.buf = {}; const save = navigator.connection?.saveData; await Promise.all([...Object.keys(BEDS), 'voices', 'gulls'].map(async k => {
      try { if (save) throw 0; const r = await fetch(`audio/${k}.mp3`); if (!r.ok) throw 0; this.buf[k] = await this.ac.decodeAudioData(await r.arrayBuffer()); } catch { /* the city is a little quieter without it */ }
      const B = BEDS[k]; if (!B || !this.buf[k] && !B.spare) return; const s = this.ac.createBufferSource(); s.loop = true; if (this.buf[k]) { s.buffer = this.buf[k]; s.loopStart = .1; s.loopEnd = .1 + B.len; s.connect(this.beds[k]); } else { s.buffer = this.noise; const f = this.ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = B.spare; s.connect(f).connect(this.G(.35, this.beds[k])); } s.start(0, .1 + R() * (this.buf[k] ? B.len : 1));
    }));
  }

  /* ---------- cars going by ---------- */
  voice() {
    const ac = this.ac, p = this.pan(this.tone), air = this.G(0, p.node), hum = this.G(0, p.node), f = ac.createBiquadFilter(), l = ac.createBiquadFilter(), n = ac.createBufferSource(), o = ac.createOscillator(); f.type = 'bandpass'; f.Q.value = .5; l.type = 'lowpass'; l.frequency.value = 380; n.buffer = this.noise; n.loop = true; o.type = 'sawtooth'; o.frequency.value = 60;
    n.connect(f).connect(air); o.connect(l).connect(hum); n.start(0, R()); o.start(); return { p, air, hum, f, o, l, car: null, off: 0 };
  }
  passing(g, at, side, on) {
    const t = this.ac.currentTime, set = (p, v, k = .07) => p.setTargetAtTime(v, t, k), far = v => Math.hypot(v.x - at.x, v.z - at.z);
    if (this.tick === 0) { // who is close, four times a second; a car keeps its voice for as long as it is
      const near = on ? [...g.vehicles, ...(g.afloat?.crews || []).filter(c => c.boat && c.boat.speed > .4).map(c => c.boat)].filter(v => v !== g.p.car && v.mode !== 'off' && v.mode !== 'parked' && v.root.visible && !v.t.p.pedal && v.state !== 'dead' && far(v) < L.reach).sort((a, b) => far(a) - far(b)).slice(0, L.passing) : [];
      for (const c of this.cars) if (c.car && !near.includes(c.car)) { c.car = null; c.off = t + .35; } for (const v of near) if (!this.cars.some(c => c.car === v)) { const c = this.cars.find(c => !c.car && t > c.off); if (c) { c.car = v; c.was = far(v); } }
    }
    for (const c of this.cars) {
      const v = c.car; if (!v) { set(c.air.gain, 0, .1); set(c.hum.gain, 0, .1); continue; } const d = far(v), sp = v.mode === 'lane' ? v.v : v.speed, big = v.t.twin ? 1.7 : v.t.bike ? .6 : 1, E = ENGINES[v.t.p.engine], fade = S(L.reach, L.reach * .6, d) / (1 + (d / 9) ** 2), go = clamp(sp / 13); c.near = (c.near || 0) + ((c.was - d) / Math.max(this.dt, .004) - (c.near || 0)) * .1; c.was = d; const shift = 1 + clamp(c.near, -16, 16) * .006; // higher as it comes, lower as it goes
      c.p.set(side(v.x, v.z, d)); set(c.f.frequency, (320 + go * 620) * shift / Math.sqrt(big)); set(c.air.gain, L.cars * .62 * big * go * go * fade); if (!E || E.electric) { set(c.hum.gain, 0); continue; } const r = E.idle + (E.red - E.idle) * .3 * go; set(c.o.frequency, clamp(r / 120 * E.cyl, 24, 260) * shift); set(c.l.frequency, 240 + go * 420); set(c.hum.gain, L.cars * .2 * E.gain * big * (.35 + go * .65) * fade);
    }
  }

  // One jet, the loudest: a roar that carries far, and a whine when it is near
  jet(g, side, on) {
    const f = on && g.airfield?.loudest(g.p), t = this.ac.currentTime, set = (p, v, k = .12) => p.setTargetAtTime(v, t, k); if (!this.jetV) { if (!f || f.k < .004) return; const ac = this.ac, p = this.pan(this.tone), roar = this.G(0, p.node), whine = this.G(0, p.node), l = ac.createBiquadFilter(), b = ac.createBiquadFilter(), n = ac.createBufferSource(); l.type = 'lowpass'; l.frequency.value = 300; b.type = 'bandpass'; b.Q.value = 5; b.frequency.value = 2300; n.buffer = this.noise; n.loop = true; n.connect(l).connect(roar); n.connect(b).connect(whine); n.start(); this.jetV = { p, roar, whine, l, b }; }
    const v = this.jetV; if (!f) { set(v.roar.gain, 0); set(v.whine.gain, 0); return; } v.p.set(side(f.x, f.z, f.d)); set(v.roar.gain, Math.min(1.1, f.k * 1.5)); set(v.whine.gain, Math.min(.35, f.k * .7 / (1 + (f.d / 60) ** 2))); set(v.l.frequency, 190 + 700 * f.power / (1 + f.d / 260)); set(v.b.frequency, 1500 + 1500 * f.power);
  }

  /* ---------- footsteps ---------- */
  // Heel, sole and what lies under them: drawn into short clips once, four of each
  makeSteps() {
    const ac = this.ac, r = ac.sampleRate, out = {}; const kinds = { hard: [.2, (t, n, l) => Math.sin(560 * t - 900 * t * t) * Math.exp(-t * 60) * .55 + l(.35) * Math.exp(-t * 95) * 1.1 + n * .05 * Math.exp(-(((t - .075) / .025) ** 2))], wood: [.26, (t, n, l) => (Math.sin(1130 * t) * .5 + Math.sin(1930 * t) * .28) * Math.exp(-t * 34) + l(.3) * Math.exp(-t * 80) * .8],
      grass: [.26, (t, n, l) => l(.22) * Math.min(1, t * 60) * Math.exp(-t * 17) * (.6 + .4 * Math.sin(t * 310)) + n * .12 * Math.exp(-(((t - .07) / .04) ** 2))], sand: [.3, (t, n, l) => l(.12) * Math.min(1, t * 34) * Math.exp(-t * 13) * 1.6], snow: [.3, (t, n, l) => (l(.5) * (.35 + .65 * (Math.sin(t * 800 + Math.sin(t * 97) * 5) > .2)) + l(.1)) * Math.min(1, t * 40) * Math.exp(-t * 12)], wet: [.24, (t, n, l) => (n - l(.4)) * Math.min(1, t * 90) * Math.exp(-t * 22)] };
    for (const k in kinds) { const [len, f] = kinds[k]; out[k] = [0, 1, 2, 3].map(() => { const b = ac.createBuffer(1, len * r | 0, r), d = b.getChannelData(0), low = {}, q = .85 + R() * .3; let top = 0; for (let i = 0; i < d.length; i++) { const n = R() * 2 - 1; d[i] = f(i / r * q, n, c => low[c] = (low[c] || 0) + (n - (low[c] || 0)) * c * 44100 / r); top = Math.max(top, Math.abs(d[i])); } for (let i = 0; i < d.length; i++) d[i] *= .9 / top * Math.min(1, (d.length - i) / 200); return b; }); } return out;
  }
  step(kind, v, side) { const s = this.ac.createBufferSource(), p = this.pan(this.near, side); s.buffer = this.steps[kind][R() * 4 | 0]; s.playbackRate.value = .9 + R() * .2; s.connect(this.G(v * (.85 + R() * .3), p.node)); s.start(); }
  ground(x, z, sky) { return sky.snow > .35 ? 'snow' : hilly(x, z) ? { dirt: 'grass' }[footing(x, z)] || footing(x, z) : onPier(x, z) ? 'wood' : z > 259 ? 'sand' : z < -274 || this.where === 'Fork Park' && Math.min(Math.abs(x + 36), Math.abs(z - 72)) > 1.4 && Math.max(Math.abs(x + 36), Math.abs(z - 72)) < 25 && Math.hypot(x + 36, z - 72) > 14.6 ? 'grass' : 'hard'; }
  // Each time a foot comes down, for you and for the two people closest to you
  walk(g, side, on) {
    const w = g.walker, sky = g.sky, n = Math.floor(w.st * 2), feet = groundHeight(w.x, w.z), down = w.y <= feet + .06, wade = feet < -.35; if (on && !g.p.car && !w.seat && !wade) {
      const run = S(3, 7, w.v), kind = this.ground(w.x, w.z, sky); if (down && (n !== this.foot && w.v > .4 || this.air > .16)) { const v = L.steps * (.4 + run * .5 + (this.air > .16 ? .35 : 0)); this.step(kind, v, n % 2 ? .07 : -.07); if (kind === 'hard' && sky.wet > .25) this.step('wet', v * .4 * sky.wet, 0); this.count++; }
    } this.air = down ? 0 : (this.air || 0) + this.dt; this.foot = n; if (!on) return;
    for (const q of this.close || []) { const m = Math.floor(q.st * 2); if (q.trod !== undefined && m !== q.trod && q.hop <= 0) { const d = Math.hypot(q.x - this.at.x, q.z - this.at.z); if (d < 11 && q.y < feet + 1) this.step(this.ground(q.x, q.z, sky), L.others / (1 + (d / 4) ** 2) * this.open, side(q.x, q.z, d)); } q.trod = m; }
  }

  /* ---------- now and then ---------- */
  once(buffer, from, len, v, side, tone) { const ac = this.ac, t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = this.G(0, this.pan(this.tone, side).node), e = Math.min(.6, len * .2); s.buffer = buffer; f.type = 'lowpass'; f.frequency.value = tone; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + e); g.gain.setValueAtTime(v, t + len - e); g.gain.linearRampToValueAtTime(0, t + len); s.connect(f).connect(g); s.start(t, from, len); }
  horn() { // a few streets away: dull, with an echo off the buildings
    const ac = this.ac, f = ac.createBiquadFilter(), side = R() * 1.6 - .8, g = this.G(1, this.pan(this.tone, side).node), echo = ac.createDelay(1), back = this.G(.35, this.pan(this.tone, -side * .6).node), base = 300 + R() * 170, two = 1.2 + R() * .1; f.type = 'lowpass'; f.frequency.value = 700 + R() * 700; f.connect(g); echo.delayTime.value = .16 + R() * .16; f.connect(echo); echo.connect(back);
    let t = ac.currentTime + .02; for (let i = 0, n = R() < .35 ? 2 : 1; i < n; i++) { const len = n > 1 ? .1 + R() * .08 : .18 + R() * .4, e = ac.createGain(), v = .02 + R() * .025; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v, t + .02); e.gain.setValueAtTime(v, t + len); e.gain.linearRampToValueAtTime(0, t + len + .05); e.connect(f); for (const k of [1, two]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = base * k; o.connect(e); o.start(t); o.stop(t + len + .1); } t += len + .09 + R() * .06; }
  }
  siren() { // somewhere across town, never the police that are after you
    const ac = this.ac, t = ac.currentTime, len = 7 + R() * 5, o = ac.createOscillator(), f = ac.createBiquadFilter(), side = R() < .5 ? -.8 : .8, p = this.pan(this.tone, side), g = this.G(0, p.node); o.type = 'triangle'; f.type = 'lowpass'; f.frequency.value = 900; for (let i = 0; i * 1.9 < len; i++) { o.frequency.setValueAtTime(560, t + i * 1.9); o.frequency.linearRampToValueAtTime(980, t + i * 1.9 + .8); o.frequency.linearRampToValueAtTime(560, t + i * 1.9 + 1.9); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.022, t + len * .45); g.gain.linearRampToValueAtTime(0, t + len); o.connect(f).connect(g); o.start(t); o.stop(t + len);
  }

  // Wires that tap against the masts, and a ship's horn far out
  clink(side, v) { const ac = this.ac, p = this.pan(this.tone, side), f = 1900 + R() * 1500; let t = ac.currentTime + .02; for (let i = 0, n = 1 + (R() * 4 | 0); i < n; i++) { for (const [k, q] of [[1, 1], [2.76, .4], [5.4, .15]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * q * (1 - i * .15), t + .003); g.gain.exponentialRampToValueAtTime(.00004, t + .32 / k ** .4); o.connect(g).connect(p.node); o.start(t); o.stop(t + .4); } t += .16 + R() * .22; } }
  toot() { const ac = this.ac, t = ac.currentTime, p = this.pan(this.tone, R() * 1.4 - .7), f = ac.createBiquadFilter(), g = this.G(0, p.node), b = 92 + R() * 60, l = 1.1 + R() * 1.4; f.type = 'lowpass'; f.frequency.value = 380; f.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05 + R() * .04, t + .25); g.gain.setValueAtTime(.06, t + l); g.gain.linearRampToValueAtTime(0, t + l + .8); for (const k of [1, 1.5, 2.01]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = b * k; o.connect(f); o.start(t); o.stop(t + l + 1); } }

  // Called every frame. quiet: paused or not started yet
  frame(g, dt, quiet, phones) {
    const t = this.ac.currentTime, set = (p, v, k) => p.setTargetAtTime(v, t, k), p = g.p, sky = g.sky, n = sky.now, car = p.car, on = !quiet; this.dt = dt; const at = this.at = { x: p.x, z: p.z }, c = g.cam.matrixWorld.elements, side = (x, z, d) => clamp(((x - g.cam.position.x) * c[0] + (z - g.cam.position.z) * c[2]) / Math.max(4, d + 2), -1, 1) * .85; // left or right of the picture
    const open = this.open = !car ? L.foot : car.t.open || car.t.bike ? L.open : L.car; const high = car || p.boat ? 0 : p.y - Math.max(LEVEL, groundHeight(p.x, p.z)), low = this.low = 1 - S(FALLING.street[0], FALLING.street[1], high); /* the street stays down there when you are not */ set(this.out.gain, quiet ? 0 : L.gain * open * low * (phones ? L.phones : 1), quiet ? .15 : car ? .3 : .6); set(this.tone.frequency, !car ? 16000 : open > L.car ? 5200 : 850, car ? .15 : .45); set(this.near.gain, phones ? .6 : 1, .3); // fades up as you get out, and closes with the door
    this.tick = (this.tick + 1) % 15; this.passing(g, at, side, on); this.jet(g, side, on); this.walk(g, side, on); if (this.tick || quiet) return; const slow = Math.min(1, dt * 15 / 1.6); // the rest changes slowly, so it is enough to look now and then
    this.where = district(p.x, p.z); const [a, b] = PLACE[this.where] || [.5, .5]; this.town[0] += (a - this.town[0]) * slow; this.town[1] += (b - this.town[1]) * slow;
    // What is really around: moving cars and people, the close ones counting most
    let cars = 0, people = 0; const all = []; for (const v of g.traffic.cars) if (v.mode !== 'off' && v !== car) { const d = Math.hypot(v.x - p.x, v.z - p.z); if (d < 170) cars += (.3 + clamp(v.speed / 9)) / (1 + (d / 45) ** 2); }
    const count = (q, d) => { if (d < 60) { people += 1 / (1 + (d / 13) ** 2); if (d < 18) all.push([d, q]); } }; for (const q of g.crowd.p) count(q, Math.hypot(q.x - p.x, q.z - p.z)); for (const l of [g.beach?.p, g.corner?.p, g.afloat?.p, g.airfield?.p]) for (const q of l || []) if (q.on) count(q, Math.hypot(q.x - p.x, q.z - p.z)); all.sort((x, y) => x[0] - y[0]); this.close = all.filter(([, q]) => q.d !== undefined && q.v > 0 && q.yaw == null).slice(0, 2).map(x => x[1]);
    const h = sky.hours, busy = flow(h), up = Math.min(S(6, 9.5, h), 1 - S(20.5, 24, h) * .72) * .85 + .15, dry = 1 - n.rain * .7 - n.snow * .45, west = p.x < -440 ? Math.max(S(-805, -868, p.x), S(-470, -446, p.x) * .4, S(185, 232, p.z), S(-440, -540, p.z)) : p.x < -300 ? S(-300, -360, p.x) * .45 : 0, sea = Math.max(p.x < -345 ? west : S(222, 292, p.z), p.x > 344 ? inField(p.x, p.z) ? .12 : S(-300, -200, p.z) * .6 : 0), green = this.where === 'Upstream Harbor' ? .12 : S(-215, -285, p.z), park = this.where === 'Fork Park' ? 1 : 0, light = 1 - sky.night, talk = g.talk?.active ? .55 : 1;
    const want = { road: this.town[0] * (.22 + .78 * busy) * (.45 + .55 * clamp(cars / 3)) * (1 - n.snow * .35), crowd: this.town[1] * up * dry * clamp(people / 5) ** .7 * talk, waves: sea * (.75 + n.wind * .2), birds: Math.max(green, park, .16 * (1 - sea) * (1.3 - this.town[0])) * light * (1 - n.rain) * (1 - n.snow * .8) }; this.around = { cars, people };
    for (const k in want) { this.lv[k] += (want[k] - this.lv[k]) * slow; set(this.beds[k].gain, L[k] * this.lv[k], .4); }
    const W = this.wait, due = (k, rate) => { W[k] -= dt * 15 * rate; if (W[k] > 0) return false; W[k] = between(L[k]); return true; };
    if (due('horn', this.town[0] * (.15 + .85 * busy))) this.horn(); if (due('siren', this.town[0] > .3 ? .5 + sky.night : 0) && !g.police.wanted) this.siren();
    if (this.buf?.gulls && due('gull', sea * light * (1 - n.rain))) { const [s, l] = CALLS[R() * 3 | 0]; this.once(this.buf.gulls, s, l, L.gulls * (.35 + R() * .65), R() * 1.6 - .8, 3500 + R() * 4000); }
    if (sea > .25) { const l = g.world.boatList.filter(b => /sloop|yawl|sail/.test(b.kind) && Math.hypot(b.x - p.x, b.z - p.z) < 55); if (l.length && due('clink', clamp(l.length / 5, .15, 1) * (.5 + n.wind * .8))) { const b = l[R() * l.length | 0], d = Math.hypot(b.x - p.x, b.z - p.z); this.clink(side(b.x, b.z, d), .02 / (1 + (d / 14) ** 2)); } if (due('toot', sea)) this.toot(); }
    const some = all.filter(([d]) => d > 2.5); if (this.buf?.voices && some.length && !g.talk?.active && due('chat', clamp(people / 2) * up)) { const [d, q] = some[Math.min(some.length - 1, R() * 4 | 0)], l = 2.2 + R() * 2.4; this.once(this.buf.voices, .1 + R() * (23 - l), l, L.chatter * (.5 + R() * .5) / (1 + (d / 9) ** 2), side(q.x, q.z, d), 1300 + R() * 900); } // a snatch of conversation, too far off to make out
  }
}
