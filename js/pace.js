// Keeps the time between pictures, and decides when a machine needs an easier job. It knows nothing about drawing: it is told how long pictures took, and answers with what to change.
const STEP = .15;
export class Pace {
  constructor(cfg) { this.cfg = cfg; this.next = 0; this.reset(); }
  // Is it time for another picture? With limit 30, a screen that shows 60 or 144 a second gets every second or so one, evenly on average
  due(now) { const L = this.cfg.limit; if (!L) return true; const T = 1000 / L; if (now < this.next - 2.5) return false; this.next = Math.max(this.next + T, now + T * .5); if (this.next > now + T * 1.5) this.next = now + T; return true; }
  // Start judging again from here, after a pause for loading and new shaders. secs: how long
  reset(secs = 4) { this.tried = null; this.done = this.cfg.forced; this.bad = this.good = 0; this.ceiling = 1; this.rest(secs); }
  rest(secs) { this.wait = Math.max(secs, this.wait || 0); this.list = []; this.spent = 0; }
  // raw: seconds since the last picture. Returns { level, scale } when something should change. Uses the middle value of a few seconds, so single slow pictures never count
  add(raw) {
    if (this.done) return null; if (this.wait > 0) { this.wait -= Math.min(raw, .25); return null; } this.list.push(raw); this.spent += raw; const n = this.list.length; if (n < 6 || this.spent < 2 || n < 45 && this.spent < 4) return null;
    const p = this.list.sort((a, b) => a - b)[n >> 1], T = 1 / this.cfg.fps, slow = p > T * 1.35, awful = p > T * 2.4, spent = this.spent; this.list = []; this.spent = 0; this.last = p;
    const t = this.tried; if (!slow) { this.bad = 0; if (t && p > t.p * .9) return this.back(); /* no quicker than it was, so the screen or a battery saver sets the pace */ this.tried = null; this.good += spent; return this.up(); }
    this.good = 0; if (this.climbed) { this.climbed = false; this.ceiling = this.cfg.scale - STEP; } if (++this.bad < 2 && !awful) return null; this.bad = 0; return this.down(p, awful);
  }
  down(p, awful) {
    const c = this.cfg; let t = this.tried; if (t && p <= t.p * .9) t = null; /* the last step helped */ else if (t && t.levels >= 2) return this.back();
    const easier = c.level < 3 && !c.mine && (!c.manual || c.level === 2), smaller = !c.size && c.scale > c.floor + .01; /* settings you made yourself stay as they are */ if (!easier && !smaller) { if (t) return this.back(); this.done = true; return null; }
    const level = easier && (awful || !smaller || t?.scaled); this.tried = t ||= { p, level: c.level, scale: c.scale, levels: 0, scaled: false }; if (level) t.levels++; else t.scaled = true; this.rest(1.5);
    return level ? { level: c.level + 1, scale: 1 } : { level: c.level, scale: Math.max(c.floor, c.scale - STEP) };
  }
  back() { const t = this.tried; this.tried = null; this.done = true; return { level: t.level, scale: t.scale }; }
  // Half a minute without trouble: try sharper pictures again. If that is too much, never again
  up() { const c = this.cfg; if (c.size || c.scale >= this.ceiling - .01 || this.good < 30) return null; this.good = 0; this.climbed = true; this.rest(1.5); return { level: c.level, scale: Math.min(this.ceiling, c.scale + STEP) }; }
}
