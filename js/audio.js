// Engine, weather and two house stations are synthesised in the browser. The other stations are real, live radio.
// Every live station here publishes its stream address for outside players; keep it that way when adding one.
// low = a smaller stream for phones, now = where to ask what is playing.
import { Engine, Siren } from './engine.js';
import { Ambience } from './ambience.js';
import { Alarms } from './alarm.js';
import { Air } from './air.js';

const STATIONS = [
  { name: 'Code Radio', by: 'freeCodeCamp', style: 'beats to code to', url: 'https://coderadio-admin-v2.freecodecamp.org/listen/coderadio/radio.mp3', low: 'https://coderadio-admin-v2.freecodecamp.org/listen/coderadio/low.mp3', now: 'https://coderadio-admin-v2.freecodecamp.org/api/nowplaying/coderadio', song: d => (Array.isArray(d) ? d[0] : d).now_playing.song },
  { name: 'KEXP', by: 'Seattle', style: 'indie and alternative', url: 'https://kexp.streamguys1.com/kexp160.aac', low: 'https://kexp.streamguys1.com/kexp64.aac', now: 'https://api.kexp.org/v2/plays/?limit=1', song: d => ({ title: d.results[0].song, artist: d.results[0].artist }) },
  { name: 'Radio Swiss Jazz', by: 'SRG SSR', style: 'jazz, soul and blues', url: 'https://stream.srg-ssr.ch/srgssr/rsj/mp3/128' },
  { name: 'Radio Swiss Classic', by: 'SRG SSR', style: 'classical', url: 'https://stream.srg-ssr.ch/srgssr/rsc_de/mp3/128' },
  { name: 'Radio Swiss Pop', by: 'SRG SSR', style: 'easy pop', url: 'https://stream.srg-ssr.ch/srgssr/rsp/mp3/128' },
  { name: 'Synth 8080', bpm: 104, root: 45, prog: [0, -4, 3, -2], minor: 1, wave: 'sawtooth', drive: 1 },
  { name: 'Lo-Fi Loop FM', bpm: 76, root: 48, prog: [0, 5, -3, 2], minor: 0, wave: 'triangle', drive: 0 },
  { name: 'Radio off' },
];
const HOUSE = STATIONS.findIndex(s => s.bpm), KEEP = 'costa-radio';
const hz = n => 440 * Math.pow(2, (n - 69) / 12);

export class Sound {
  // say(text) shows a message. Nothing is requested from any station until the player starts driving.
  constructor({ lite = false, say = () => {} } = {}) {
    this.muted = false; this.step = 0; this.lite = lite; this.say = say; let kept = null; try { kept = localStorage.getItem(KEEP); } catch { /* not saved */ }
    const i = STATIONS.findIndex(s => s.name === kept); this.station = i >= 0 ? i : lite || navigator.connection?.saveData ? HOUSE : 0; // phones only stream when asked to
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.ac?.suspend(); else this.ac?.resume(); this.sync(); }); addEventListener('online', () => this.sync());
    for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, () => { if (this.ac && this.ac.state !== 'running') this.ac.resume(); if (this.blocked && t !== 'pointerdown') { this.blocked = false; this.sync(); } });
  }
  // The radio belongs to the car. On foot, or on a bicycle, it only plays through headphones.
  get playing() { return !!(this.inCar || this.phones); }
  seat(car) { this.inCar = !!car && !car.t.quiet; if (this.inCar) this.phones = false; this.sync(); }
  start(car) {
    this.inCar = !!car && !car.t.quiet;
    if (this.ac) return this.ac.resume(); const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = this.ac = new AC(), G = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
    this.master = G(this.muted ? 0 : .8, ac.destination); const n = this.noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = G(0, this.master); s.buffer = n; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(g); s.start(); return { g, b }; };
    this.skid = loop('bandpass', 1150, 5); this.rain = loop('highpass', 1900, .4); this.wind = loop('lowpass', 320, .6); this.jets = loop('lowpass', 620, .8);
    this.engine = new Engine(ac, this.master, n); this.siren = new Siren(ac, this.master); this.alarms = new Alarms(ac, this.master); this.street = new Ambience(ac, this.master, n); this.air = new Air(ac, this.master);
    this.music = G(.2, this.master); this.next = ac.currentTime + .1; this.hiss = loop('bandpass', 2600, .5); this.sync(true);
  }

  /* ---------- live radio ---------- */
  // Connect to, or hang up from, whichever station should be playing right now
  sync(hello) {
    const S = STATIONS[this.station], want = this.ac && S.url && this.playing && !this.muted && !document.hidden ? S : null; if (want === (this.live || null)) return; this.hangUp(); if (!want) return;
    this.live = want; const a = this.radio = new Audio(); a.preload = 'none'; a.volume = 0; a.src = this.lite && want.low || want.url; this.tuning = true; const mine = () => this.radio === a;
    const wait = () => { this.tuning = true; clearTimeout(this.giveUp); this.giveUp = setTimeout(() => { if (mine()) this.offAir(want); }, 12000); };
    a.addEventListener('playing', () => { if (!mine()) return; this.tuning = false; clearTimeout(this.giveUp); if (!this.asking) this.ask(want, hello); }); a.addEventListener('waiting', () => { if (mine()) wait(); }); for (const t of ['error', 'ended']) a.addEventListener(t, () => { if (mine()) this.offAir(want); });
    wait(); a.play().catch(e => { if (mine() && e.name === 'NotAllowedError') { this.hangUp(); this.blocked = true; } }); // the browser wants a click first: try again on the next one
  }
  hangUp() { clearTimeout(this.giveUp); clearInterval(this.asking); this.asking = this.live = null; this.tuning = false; this.track = ''; const a = this.radio; this.radio = null; if (a) { a.pause(); a.removeAttribute('src'); a.load(); } }
  offAir(S) { this.hangUp(); this.station = HOUSE; this.next = this.ac.currentTime + .1; this.say(`${S.name} is off the air. Playing ${STATIONS[HOUSE].name}`); }
  ask(S, hello) {
    const go = async first => {
      let song = null; try { const r = S.now && await fetch(S.now, { signal: AbortSignal.timeout?.(8000) }), q = r?.ok && S.song(await r.json()); if (q?.title) song = [q.artist, q.title].filter(Boolean).join(', '); } catch { /* the music matters, the title does not */ }
      if (this.live !== S) return; if (song && song !== this.track) { this.track = song; this.say(`${S.name}: ${song}`); } else if (first && hello) this.say(`${S.name}: ${S.style}`);
    }; go(true); this.asking = setInterval(go, 30000);
  }
  setMuted(m) { this.muted = m; this.master?.gain.setTargetAtTime(m ? 0 : .8, this.ac.currentTime, .05); this.sync(); }
  tune() {
    const S0 = STATIONS[this.station], off = s => !s.url && !s.bpm, putOn = !this.playing; if (putOn) this.phones = true; if (!putOn || off(S0)) this.station = (this.station + 1) % STATIONS.length; // headphones pick up where the car left off
    const S = STATIONS[this.station]; if (off(S)) this.phones = false; this.step = 0; if (this.ac) this.next = this.ac.currentTime + .25; this.burst(.12, 2400, .12, 'bandpass'); try { localStorage.setItem(KEEP, S.name); } catch { /* not saved */ } this.sync();
    const name = S.url ? `${S.name} (${S.by}): ${S.style}` : S.name; return putOn && this.phones ? `Headphones on. ${name}` : off(S) && !this.inCar ? 'Headphones off' : name;
  }

  // siren: { near, side } while police are after you
  frame(car, slip, sky, paused, siren, jets = 0, hit = 0, near = 0) {
    if (!this.ac) return; const t = this.ac.currentTime, set = (p, v, k = .06) => p.setTargetAtTime(v, t, k);
    const v = car ? Math.abs(car.forward) : 0; this.engine.frame(car, paused, () => { for (let i = 0; i < 3; i++) setTimeout(() => this.burst(.05 + Math.random() * .05, 900, .07), i * 70 + Math.random() * 40); }); this.siren.frame(paused ? null : siren?.near, siren?.side);
    set(this.skid.g.gain, paused ? 0 : Math.min(.16, Math.max(0, slip - 2.6) * .035)); set(this.rain.g.gain, paused ? .01 : sky.now.rain * .085, .4); set(this.wind.g.gain, paused ? 0 : Math.min(.2, sky.now.wind * .05 + (car?.t.falls ? 0 : v * .0022)), .3);
    this.alarms.frame(hit, near, paused || this.muted); set(this.jets.g.gain, paused ? 0 : jets * .3, .1); set(this.music.gain, !this.playing ? 0 : paused ? .07 : .2, this.playing ? .25 : .04); this.sequence(t);
    const on = paused ? .15 : .6; set(this.hiss.g.gain, this.live && this.tuning ? on * .06 : 0, .05); if (this.radio) { const a = this.radio, to = this.tuning ? 0 : on; a.volume = Math.max(0, Math.min(1, a.volume + (to - a.volume) * .08)); } // static while tuning, then fade in
  }
  note(f, t, len, wave, vol, cut) { const ac = this.ac, o = ac.createOscillator(), g = ac.createGain(), b = ac.createBiquadFilter(); o.type = wave; o.frequency.value = f; b.type = 'lowpass'; b.frequency.value = cut; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(b).connect(g).connect(this.music); o.start(t); o.stop(t + len + .05); }
  hit(t, vol, freq, len) { const ac = this.ac, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = this.noise; b.type = 'highpass'; b.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(b).connect(g).connect(this.music); s.start(t, Math.random()); s.stop(t + len); }
  kick(t) { const o = this.ac.createOscillator(), g = this.ac.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + .12); g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + .26); o.connect(g).connect(this.music); o.start(t); o.stop(t + .3); }
  sequence(now) {
    const S = STATIONS[this.station]; if (!S.bpm || !this.playing) return; if (this.next < now - .5) this.next = now + .05;
    while (this.next < now + .18) {
      const n = this.step++, t = this.next + (n % 2 && !S.drive ? .035 : 0), q = n % 16, bar = (n >> 4) % 8, ch = S.root + S.prog[bar % 4], third = S.minor && S.prog[bar % 4] === 0 ? 3 : 4, tri = [0, third, 7, 12]; this.next += 60 / S.bpm / 4;
      if (S.drive) {
        if (q % 4 === 0) this.kick(t); if (q % 8 === 4) this.hit(t, .5, 1200, .16); if (q % 2) this.hit(t, .13, 7000, .04);
        this.note(hz(ch - 12 + (q % 4 === 3 ? 12 : 0)), t, .16, 'sawtooth', .42, 520 + Math.sin(n * .05) * 260); this.note(hz(ch + 24 + tri[[0, 2, 1, 3, 2, 1, 3, 2][n % 8]]), t, .22, 'square', .07, 2100);
        if (q === 0) for (const k of tri.slice(0, 3)) this.note(hz(ch + 12 + k), t, 2.2, S.wave, .11, 1100);
      } else {
        if (q === 0 || q === 7 || q === 10) this.kick(t); if (q === 4 || q === 12) this.hit(t, .34, 1500, .13); if (q % 2 === 0) this.hit(t, .07, 6000, .05);
        if (q === 0 || q === 6) for (const k of [0, third, 7, 11]) this.note(hz(ch + 12 + k), t, 1.5, 'triangle', .19, 1300); if (q % 8 === 0) this.note(hz(ch - 12), t, .7, 'sine', .55, 400);
        if (Math.random() < .2) this.note(hz(ch + 24 + [0, 2, 4, 7, 9][(Math.random() * 5) | 0]), t, .5, 'sine', .14, 2400);
      }
    }
  }
  burst(vol, freq, len, type = 'lowpass') { const ac = this.ac; if (!ac) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(freq, t); b.frequency.exponentialRampToValueAtTime(Math.max(40, freq * .2), t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(b).connect(g).connect(this.master); s.start(t, Math.random()); s.stop(t + len); }
  // k: how hard, 0 to 1; near: 1 right here, 0 out of earshot. Bigger crashes are deeper, longer and end in breaking glass.
  crash(k, near = 1) {
    const ac = this.ac, t = ac?.currentTime, loud = (.25 + k * .75) * near; if (!t || loud < .02 || t - (this.lastHit ?? -9) < (loud > (this.lastLoud || 0) * 1.4 ? .03 : .14)) return; this.lastHit = t; this.lastLoud = loud;
    if (!this.bang) { const c = this.bang = ac.createDynamicsCompressor(); c.threshold.value = -9; c.ratio.value = 9; c.attack.value = .002; c.release.value = .18; const w = ac.createWaveShaper(), g = ac.createGain(); w.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 2.2) / Math.tanh(2.2)); g.gain.value = .95; c.connect(w).connect(g).connect(this.master); } // loud, but never past the limit
    const env = (v, at, len, to = this.bang) => { const g = ac.createGain(); g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(Math.max(.0002, v), at + .004); g.gain.exponentialRampToValueAtTime(.0001, at + len); g.connect(to); return g; };
    const dust = (v, type, f, f2, q, at, len) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, at); b.frequency.exponentialRampToValueAtTime(f2, at + len); s.connect(b).connect(env(v, at, len)); s.start(at, Math.random() * 1.2); s.stop(at + len); };
    const tone = (v, type, f, f2, at, len) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f2, at + len); o.connect(env(v, at, len)); o.start(at); o.stop(at + len); };
    tone(loud, 'sine', 130 - k * 45, 30, t, .22 + k * .5); dust(loud, 'lowpass', 1400 + k * 2600, 120, .7, t, .2 + k * .55); dust(loud * .6, 'bandpass', 900, 380, 2.5, t + .02, .16 + k * .3); // thump, crunch, crumple
    for (const f of [311, 523, 787, 1240]) tone(loud * .09, 'square', f * (.85 + Math.random() * .3), f * .7, t + Math.random() * .03, .1 + k * .35); // sheet metal
    if (k > .22) for (let i = 0, n = Math.round(4 + k * 20); i < n; i++) { const at = t + .04 + Math.random() ** 1.6 * (.25 + k * 1.1); tone(near * k * .1 * Math.random(), 'sine', 2600 + Math.random() * 4800, 2200 + Math.random() * 2500, at, .05 + Math.random() * .16); if (i % 3 === 0) dust(near * k * .16, 'highpass', 4200, 6500, .8, at, .07); }
    if (k > .45) for (let i = 0; i < 4; i++) dust(loud * .3, 'bandpass', 500 + Math.random() * 900, 300, 5, t + .3 + Math.random() * .7, .09); // bits landing on the road
  }
  thunder(delay) { setTimeout(() => { this.burst(.6, 240, 2.6); this.burst(.3, 900, .5); }, delay * 1000); }
  chime(up = true, by = 0) { if (!this.ac) return; const t = this.ac.currentTime; [0, 4, 7, 12].forEach((n, i) => { const o = this.ac.createOscillator(), g = this.ac.createGain(), s = t + i * .075; o.type = 'triangle'; o.frequency.value = hz(72 + by + (up ? n : 12 - n)); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.16, s + .01); g.gain.exponentialRampToValueAtTime(.001, s + .5); o.connect(g).connect(this.master); o.start(s); o.stop(s + .55); }); }
  beep(f = 660, vol = .08, len = .12) { const ac = this.ac; if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(this.master); o.start(t); o.stop(t + len + .02); }
  busted() { if (!this.ac) return; this.burst(.5, 180, .5); this.chime(false, -17); }
  // Somewhere on the water: a ship's horn, and the motors of a bridge
  boat(v = 1) { const ac = this.ac; if (!ac) return; const t = ac.currentTime; for (const [f, k] of [[98, .5], [147, .3], [196, .16]]) { const o = ac.createOscillator(), g = ac.createGain(), b = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; b.type = 'lowpass'; b.frequency.value = 420; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22 * v * k, t + .12); g.gain.setValueAtTime(.22 * v * k, t + 1.3); g.gain.linearRampToValueAtTime(0, t + 1.8); o.connect(b).connect(g).connect(this.master); o.start(t); o.stop(t + 1.9); } }
  motor(v = 1, len = 6) { const ac = this.ac; if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), b = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(38, t); o.frequency.linearRampToValueAtTime(64, t + 1.2); o.frequency.setValueAtTime(64, t + len - 1); o.frequency.linearRampToValueAtTime(34, t + len); b.type = 'lowpass'; b.frequency.value = 260; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12 * v, t + .5); g.gain.setValueAtTime(.12 * v, t + len - .5); g.gain.linearRampToValueAtTime(0, t + len); o.connect(b).connect(g).connect(this.master); o.start(t); o.stop(t + len + .1); }
  bell() { for (const k of [0, 130]) setTimeout(() => { this.beep(2350, .05); this.beep(3520, .025); }, k); }
  horn(on) { if (!this.ac) return; if (on && !this.hornO) { const g = this.ac.createGain(); g.gain.value = .07; g.connect(this.master); this.hornO = [392, 494].map(f => { const o = this.ac.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(g); o.start(); return o; }); } else if (!on && this.hornO) { this.hornO.forEach(o => o.stop()); this.hornO = null; } }
}
