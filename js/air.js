// The air around you when you jump, made here from noise, no recordings. Two stages, like the real thing:
// free fall is a roar that grows with your speed, with your clothes beating in it. The parachute opens, and it is suddenly quiet: a soft rush, the cloth moving above you, and a thin whistle in the lines.
import { FALLING as F, CHUTE } from './tuning.js';
const clamp = v => Math.max(0, Math.min(1, v));
export class Air {
  constructor(ac, out) {
    this.ac = ac; const G = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; }; this.out = G(0, out);
    const len = ac.sampleRate * 5 | 0, buf = ac.createBuffer(2, len, ac.sampleRate); for (const c of [0, 1]) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; } // a different one for each ear, so it is all around you
    const src = (rate, from) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(0, from); return s; }, noise = src(1, 0);
    const band = (type, f, q) => { const b = ac.createBiquadFilter(), g = G(0, this.out); b.type = type; b.frequency.value = f; b.Q.value = q; noise.connect(b).connect(g); return { b, g }; };
    // Uneven beating: very slow noise turns another sound up and down
    const beat = (to, hz, rate, from) => { const l = ac.createBiquadFilter(), g = G(0, to.g.gain); l.type = 'lowpass'; l.frequency.value = hz; src(rate, from).connect(l).connect(g); return g; };
    this.roar = band('lowpass', 300, .5); this.rush = band('bandpass', 900, .5); this.hiss = band('highpass', 4200, .4); this.cloth = band('bandpass', 420, .8); this.lines = band('bandpass', 1500, 16);
    this.flap = beat(this.cloth, 13, .7, 1.3); this.gust = beat(this.rush, 2.2, .45, 2.6);
  }
  // fall: see chute.js. phones: headphones on
  frame(fall, quiet, phones) {
    const on = !!fall?.on && !quiet, t = this.ac.currentTime, set = (p, v, k = .12) => p.setTargetAtTime(v, t, k); set(this.out.gain, on ? F.gain * (phones ? F.phones : 1) : 0, on ? .15 : .12); if (!on) return;
    const v = fall.forward, open = fall.on === 'glide' ? clamp(fall.open * 1.6) : 0, s = clamp(v / CHUTE.fall), dive = s * s * (1 - open), g = clamp((v - 4) / 13) * open, turn = open * clamp(Math.abs(fall.turn) / CHUTE.turn), brake = open * fall.brake, fill = fall.on === 'glide' ? 1 - clamp(fall.open) : 0; // fill: the canopy is still opening
    set(this.roar.g.gain, .5 * dive + .035 * g); set(this.roar.b.frequency, 160 + 420 * s);
    set(this.rush.g.gain, .3 * dive + (.03 + .075 * g + .03 * turn) * open); set(this.rush.b.frequency, 480 + 900 * s + 260 * turn); set(this.gust.gain, 2.4 * dive + .9 * open * (.4 + g));
    set(this.hiss.g.gain, .05 * dive + .006 * g); set(this.cloth.g.gain, .03 * dive); set(this.cloth.b.frequency, open ? 620 : 380); set(this.flap.gain, 5 * dive + open * (.5 + 1.4 * turn + 1.8 * brake) + 9 * fill * (1 - dive), .08);
    set(this.lines.g.gain, open * (.02 + .1 * g + .05 * turn)); set(this.lines.b.frequency, 900 + 48 * v + 160 * turn);
  }
}
