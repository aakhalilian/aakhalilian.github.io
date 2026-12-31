// Engine and siren, built from oscillators and noise. The voices are described in tuning.js.
import { ENGINES } from './tuning.js';

const noiseLoop = (ac, buffer) => { const s = ac.createBufferSource(); s.buffer = buffer; s.loop = true; s.start(); return s; };

export class Engine {
  constructor(ac, out, noise) {
    this.ac = ac; const G = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, O = (type, to) => { const o = ac.createOscillator(); o.type = type; o.connect(to); o.start(); return o; }, F = (type, f, q, to) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
    this.out = G(0, out); this.tone = F('lowpass', 500, .8, this.out);
    this.a = O('sine', G(.5, this.tone)); this.b = O('sine', G(.32, this.tone)); this.low = G(0, this.tone); this.c = O('triangle', this.low); // two slightly different banks of cylinders, and the uneven beat below them
    this.rasp = G(0, this.out); this.air = F('bandpass', 900, .8, this.rasp); this.chop = G(.5, this.air); noiseLoop(ac, noise).connect(this.chop); this.a.connect(G(.5, this.chop.gain)); // exhaust noise, chopped up by every bang
    this.clat = G(0, this.out); const cl = F('bandpass', 2600, 2.5, this.clat), cc = G(0, cl); noiseLoop(ac, noise).connect(cc); this.k = O('square', G(.5, cc.gain)); // diesel clatter
    this.hum = G(0, out); this.e1 = O('sine', G(.6, this.hum)); this.e2 = O('triangle', G(.2, this.hum)); // electric motor
    this.nos = G(0, out); noiseLoop(ac, noise).connect(F('highpass', 2400, .6, this.nos)); // nitro hiss
    this.waves = {}; this.rev = 0; this.gear = 0; this.load = 0; this.wait = 0; this.cut = 0; this.at = 0;
  }
  voice(name) {
    if (this.name === name) return ENGINES[name]; this.name = name; const e = ENGINES[name]; this.gear = 0; this.rev = 0; if (!e || e.electric) return e;
    const w = this.waves[name] ||= this.ac.createPeriodicWave(new Float32Array([0, ...e.harm.map((h, i) => i % 2 ? h * .5 : 0)]), new Float32Array([0, ...e.harm])); this.a.setPeriodicWave(w); this.b.setPeriodicWave(w); return e;
  }
  // Which gear, and how fast the engine turns (0 idle, 1 red line)
  gearbox(car, e, dt) {
    if (car.revs !== undefined) { this.load += (car.thr - this.load) * Math.min(1, dt * 4); this.wait = this.cut = 0; return this.rev += (car.revs - this.rev) * Math.min(1, dt * 4); } // a plane has no gears
    const v = Math.abs(car.forward), n = e.gears, gas = car.input.gas && car.power > 0 ? 1 : 0, reach = g => car.t.top * (car.boost || 1) * ((g + 1) / n) ** .85 * (car.burning ? 1.12 : 1); let r = v / reach(this.gear); this.wait -= dt; this.cut = Math.max(0, this.cut - dt);
    if (this.wait <= 0) { if (this.gear < n - 1 && r > (gas ? .93 : .6)) { this.gear++; this.wait = .45; this.cut = .13; } else if (this.gear > 0 && v / reach(this.gear - 1) < (gas ? .72 : .5)) { this.gear--; this.wait = .3; } r = v / reach(this.gear); }
    if (car.air) r = gas ? 1 : .3; else if (this.gear === 0) r = Math.max(r, gas * .34); this.rev += (Math.min(1.04, r) - this.rev) * Math.min(1, dt * (car.air ? 5 : 11)); this.load += ((this.cut ? .1 : gas) - this.load) * Math.min(1, dt * 12); return this.rev;
  }
  frame(car, paused, pop) {
    const ac = this.ac, t = ac.currentTime, dt = Math.min(.1, t - this.at); this.at = t; const set = (p, v, k = .035) => p.setTargetAtTime(v, t, k), e = car && car.t.p.engine && car.state !== 'dead' ? this.voice(car.t.p.engine) : null, on = e && !paused ? 1 : 0;
    set(this.nos.gain, on && car.burning ? .05 : 0, .05); if (!on) { for (const g of [this.out, this.hum, this.rasp, this.clat]) set(g.gain, 0, .08); if (!car) this.name = null; return; }
    const cough = car.state === 'failing' ? car.cough ?? 1 : 1, brake = car.input.brake ? 1 : 0;
    if (e.electric) { const v = Math.abs(car.forward), gas = car.input.gas; this.load += (gas - this.load) * Math.min(1, dt * 8); set(this.out.gain, 0); set(this.e1.frequency, 90 + v * 19); set(this.e2.frequency, 180 + v * 57); set(this.hum.gain, e.gain * (.006 + Math.min(1, v / 30) * .035 + this.load * .03 + brake * Math.min(1, v / 20) * .02) * cough); return; }
    const was = this.load, r = this.gearbox(car, e, dt), L = this.load, rough = car.state === 'severe' || car.state === 'failing' ? 1 : 0, rpm = e.idle + (e.red - e.idle) * r + Math.sin(t * 9) * e.idle * (.012 + rough * .05) * (1 - r), f = rpm / 60 * e.cyl / 2;
    set(this.hum.gain, 0); set(this.a.frequency, f); set(this.b.frequency, f * 1.008 + .7); set(this.c.frequency, f / 2); set(this.k.frequency, f);
    set(this.tone.frequency, e.cut * (.38 + r * .75 + L * .65 - brake * .1)); set(this.low.gain, e.rumble * (.75 - r * .35)); set(this.out.gain, e.gain * (.075 + r * .035 + L * .06) * cough * (this.cut ? .55 : 1));
    set(this.air.frequency, 420 + r * 1500 + L * 500); set(this.rasp.gain, e.rasp * (.25 + r * .7 + L * 1.1 + (car.burning ? 1 : 0))); set(this.clat.gain, e.clatter ? .5 * (1 - r * .4) : 0);
    if (e.rasp > .24 && !e.clatter && was > .75 && L <= .75 && r > .62 && !this.cut) pop?.(); // lift off at high revs and the exhaust crackles
  }
}

// near: metres to the closest siren, side: -1 left to 1 right
export class Siren {
  constructor(ac, out) {
    this.ac = ac; this.g = ac.createGain(); this.g.gain.value = 0; this.pan = ac.createStereoPanner?.(); const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = .7; this.o = ac.createOscillator(); this.o.type = 'sawtooth'; this.o.frequency.value = 700; this.o.connect(f).connect(this.g); if (this.pan) this.g.connect(this.pan).connect(out); else this.g.connect(out); this.o.start(); this.next = 0;
  }
  frame(near, side = 0) {
    const t = this.ac.currentTime, on = near != null; this.g.gain.setTargetAtTime(on ? .085 / (1 + (near / 26) ** 2) : 0, t, .12); if (!on) { this.next = 0; return; } this.pan?.pan.setTargetAtTime(side * .7, t, .1);
    if (this.next < t + .1) { const s = Math.max(t, this.next), fast = near < 30, up = fast ? .16 : .75; this.o.frequency.setValueAtTime(fast ? 720 : 620, s); this.o.frequency.linearRampToValueAtTime(fast ? 1500 : 1350, s + up); this.o.frequency.linearRampToValueAtTime(fast ? 720 : 620, s + up * 2.2); this.next = s + up * 2.2; } // a slow wail far away, a quick yelp up close
  }
}
