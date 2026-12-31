// Alarms, all made here from plain tones, no recordings: the air raid siren of the airport, and what a cockpit does when the plane is hit.
// The siren has two notes, like the old ones with four and five openings in the wheel. "Whoop whoop" runs from 400 to 800 Hz in .3 s and gets louder, like the real ground warning.
export class Alarms {
  constructor(ac, out) {
    this.ac = ac; const G = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
    this.far = G(0, out); this.pit = G(0, out); this.raids = []; this.hit = 0; this.next = 0; this.n = 0; // far: how much of the siren reaches you, pit: the cockpit
    const cut = this.cut = ac.createBiquadFilter(); cut.type = 'lowpass'; cut.frequency.value = 1700; cut.connect(this.far); const d = ac.createDelay(1), b = G(.32, d); d.delayTime.value = .34; cut.connect(d); d.connect(b); d.connect(G(.4, this.far)); // it comes back from the hills
  }
  // One long howl: up, down a little, up again, and slowly out
  raid(at = this.ac.currentTime) {
    this.hush(.1); const ac = this.ac, t = at + .02, g = ac.createGain(), end = t + 12.6; g.connect(this.cut); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.16, t + 1.5); g.gain.setValueAtTime(.16, t + 8); g.gain.linearRampToValueAtTime(.0001, end);
    const os = [1, .8].map(k => { const o = ac.createOscillator(); o.type = 'sawtooth'; const f = o.frequency; f.setValueAtTime(110 * k, t); for (const [s, hz] of [[2.4, 520], [3.1, 520], [5, 330], [6.7, 520], [7.6, 520], [12.6, 95]]) f.exponentialRampToValueAtTime(hz * k, t + s); o.connect(g); o.start(t); o.stop(end + .1); return o; }); this.raids.push({ g, os, end });
  }
  hush(k = .5) { const t = this.ac.currentTime; for (const r of this.raids) if (r.end > t) { r.g.gain.cancelScheduledValues(t); r.g.gain.setTargetAtTime(0, t, k / 3); for (const o of r.os) o.stop(t + k * 2); } this.raids.length = 0; }
  tone(type, f0, f1, at, len, v0, v1) { const ac = this.ac, o = ac.createOscillator(), g = ac.createGain(), b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 2600; o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.linearRampToValueAtTime(f1, at + len); g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(v0, at + .012); g.gain.linearRampToValueAtTime(v1, at + len - .02); g.gain.linearRampToValueAtTime(.0001, at + len); o.connect(b).connect(g).connect(this.pit); o.start(at); o.stop(at + len + .02); }
  // hit: 0 fine, 1 damaged, 2 hit just now or falling fast. near: how much of the siren you hear, 0 to 1
  frame(hit, near, quiet) {
    const t = this.ac.currentTime; this.far.gain.setTargetAtTime(quiet ? 0 : near, t, .15); this.pit.gain.setTargetAtTime(quiet || !hit ? 0 : 1, t, .03); if (quiet || !hit) { if (!hit) { this.hit = 0; this.next = 0; } return; }
    if (!this.hit) { this.n = 0; this.next = t + .25; } else if (hit > this.hit) { this.next = Math.min(this.next, t + .05); this.n = Math.max(1, this.n); } this.hit = hit; if (this.next > t + .12) return; const at = Math.max(t + .02, this.next); this.next = at + this.play(hit, this.n++, at);
  }
  // One round, and how long it lasts
  play(hit, n, at) {
    if (n === 0) { for (let i = 0; i < 12; i++) this.tone('square', i % 2 ? 930 : 620, i % 2 ? 930 : 620, at + i * .11, .1, .1, .1); return 1.65; } // the big one: something is badly wrong
    if (hit > 1) { for (const s of [0, .4]) { this.tone('sawtooth', 400, 800, at + s, .32, .035, .2); this.tone('square', 400, 800, at + s, .32, .015, .08); } return 1.25; }
    for (let i = 0; i < 3; i++) this.tone('triangle', 1050, 1050, at + i * .2, .16, .13, .03); return 3.4; // it stays broken: three soft chimes now and then
  }
}
