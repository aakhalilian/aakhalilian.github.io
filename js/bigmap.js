// The big map: drag it, zoom it, and pick a stop or any other place to be led there.
import { theme, BOUNDS } from './atlas.js';
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), STEP = 1.6, MOST = 6;
export const far = m => m > 995 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`;

export class BigMap {
  constructor(game, atlas, pick, drop) {
    this.g = game; this.atlas = atlas; this.pick = pick; this.drop = drop; this.el = $('bigmap'); this.c = this.el.getContext('2d'); this.s = 1; this.x = this.z = 0; this.hits = []; this.cars = []; this.fingers = new Map(); const e = this.el;
    const at = q => { const r = e.getBoundingClientRect(); return [q.clientX - r.left, q.clientY - r.top]; };
    e.addEventListener('pointerdown', q => { if (q.button) return; try { e.setPointerCapture(q.pointerId); } catch { /* already lifted */ } this.fly = null; this.fingers.set(q.pointerId, at(q)); this.moved = this.fingers.size > 1 ? 99 : 0; });
    e.addEventListener('pointermove', q => {
      const old = this.fingers.get(q.pointerId), p = at(q); if (!old) { e.style.cursor = this.hit(...p, 4) || this.hit(...p, 4, this.cars) || this.hit(...p, 4, this.atlas.spots) ? 'pointer' : ''; return; } const F = this.fingers;
      if (F.size === 1) { const dx = p[0] - old[0], dy = p[1] - old[1]; this.moved += Math.hypot(dx, dy); if (this.moved > 7) { this.x -= dx / this.s; this.z -= dy / this.s; e.style.cursor = 'grabbing'; this.draw(); } F.set(q.pointerId, p); }
      else { const o = [...F].find(([k]) => k !== q.pointerId)[1], m0 = [(o[0] + old[0]) / 2, (o[1] + old[1]) / 2], m1 = [(o[0] + p[0]) / 2, (o[1] + p[1]) / 2], k = Math.hypot(o[0] - p[0], o[1] - p[1]) / Math.max(20, Math.hypot(o[0] - old[0], o[1] - old[1])); this.x -= (m1[0] - m0[0]) / this.s; this.z -= (m1[1] - m0[1]) / this.s; F.set(q.pointerId, p); this.zoom(k, ...m1); }
    });
    const up = q => { const had = this.fingers.delete(q.pointerId); e.style.cursor = ''; if (had && q.type === 'pointerup' && !this.fingers.size && this.moved < 8) { this.tap(...at(q), q.pointerType === 'mouse' ? 4 : 12); } }; e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
    e.addEventListener('wheel', q => { q.preventDefault(); this.fly = null; this.zoom(Math.exp(-clamp(q.deltaY * (q.deltaMode ? 30 : 1) * (q.ctrlKey ? 5 : 1) /* pinching a trackpad comes in small steps */, -120, 120) * .0026), ...at(q)); }, { passive: false });
    e.addEventListener('keydown', q => { if (q.ctrlKey || q.metaKey || q.altKey) return; /* the browser's own shortcuts */ const d = 70 / this.s, m = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[q.key]; if (m) { this.x += m[0]; this.z += m[1]; this.draw(); } else if (q.key === '+' || q.key === '=') this.glide(this.s * STEP); else if (q.key === '-') this.glide(this.s / STEP); else if (q.key === 'Enter') this.drop(this.x, this.z); else return; q.preventDefault(); });
    e.addEventListener('blur', () => delete e.dataset.quiet); $('map-in').onclick = () => this.glide(this.s * STEP); $('map-out').onclick = () => this.glide(this.s / STEP); $('map-me').onclick = () => this.go(this.g.p.x, this.g.p.z, Math.max(this.s, 1.5));
    new ResizeObserver(() => { if (this.size()) this.draw(); }).observe(e);
  }
  // A stop, a landmark, or just a spot. An empty spot waits a moment, because a second tap means zoom
  tap(X, Y, room) {
    const m = this.hit(X, Y, room)?.m; if (this.wait) { clearTimeout(this.wait); this.wait = 0; if (!m) return this.glide(this.s * STEP, X, Y); } if (m) return m.pin || this.pick(m);
    const o = this.hit(X, Y, room, this.cars); if (o) return this.drop(o.s.x, o.s.z, o.s.name); const s = this.hit(X, Y, room, this.atlas.spots); if (s) return this.drop(s.wx, s.wz, s.sight); const x = this.x + (X - this.W / 2) / this.s, z = this.z + (Y - this.H / 2) / this.s; this.wait = setTimeout(() => { this.wait = 0; if (this.el.clientWidth) this.drop(x, z); }, 260);
  }
  size() { const r = this.el, w = r.clientWidth, h = r.clientHeight, d = Math.min(3, Math.max(1, devicePixelRatio || 1)); if (!w || !h) return false; if (this.W !== w || this.H !== h || this.d !== d) { this.W = w; this.H = h; this.d = d; r.width = Math.round(w * d); r.height = Math.round(h * d); } return true; }
  least() { return Math.min(this.W / (BOUNDS.x1 - BOUNDS.x0), this.H / (BOUNDS.z1 - BOUNDS.z0)); }
  // Zoom around a point of the screen, so what is under the finger stays there
  zoom(k, X = this.W / 2, Y = this.H / 2) { const s = clamp(this.s * k, this.least(), MOST), dx = X - this.W / 2, dy = Y - this.H / 2; this.x += dx / this.s - dx / s; this.z += dy / this.s - dy / s; this.s = s; this.draw(); }
  glide(s, X = this.W / 2, Y = this.H / 2) { s = clamp(s, this.least(), MOST); const dx = X - this.W / 2, dy = Y - this.H / 2; this.go(this.x + dx / this.s - dx / s, this.z + dy / this.s - dy / s, s); }
  go(x, z, s) { if (matchMedia('(prefers-reduced-motion: reduce)').matches) { Object.assign(this, { x, z, s, fly: null }); return this.draw(); } this.fly = { t: performance.now(), a: [this.x, this.z, Math.log(this.s)], b: [x, z, Math.log(s)] }; this.draw(); }
  // The view that has all these points in it, clear of the pins and the card
  around(P, most = 2.4) { const X = P.map(p => p[0]), Z = P.map(p => p[1]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Z), d = Math.max(...Z), s = clamp(Math.min((this.W - 90) / Math.max(60, b - a), (this.H - 210) / Math.max(60, d - c)), this.least(), most); return [(a + b) / 2, (c + d) / 2 + 28 / s, s]; }
  open() { clearTimeout(this.wait); this.wait = 0; this.fly = null; this.fingers.clear(); if (!this.size()) return; const p = this.g.p; this.plan(); if (this.W > 640) { this.s = this.least(); this.x = (BOUNDS.x0 + BOUNDS.x1) / 2; this.z = (BOUNDS.z0 + BOUNDS.z1) / 2; } else [this.x, this.z, this.s] = this.around([[p.x, p.z], ...this.way?.points || [], [p.x - 130, p.z], [p.x + 130, p.z]], 1.5); this.draw(); }
  plan() { const g = this.g, m = g.aimed(), goal = m ? g.goalOf(m) : g.goal(); this.to = goal?.id; this.way = goal && g.route(goal); }
  // After a pick: the whole way there, if it isn't in sight already
  lead() { this.plan(); const P = this.way?.points; if (P?.some(p => { const [X, Y] = this.at(p[0], p[1]); return X < 30 || X > this.W - 30 || Y < 60 || Y > this.H - 100; })) this.go(...this.around(P)); this.draw(); }
  at(x, z) { return [(x - this.x) * this.s + this.W / 2, (z - this.z) * this.s + this.H / 2]; }
  hit(X, Y, room, among = this.hits) { let best = null, d = 1e9; for (const h of among) { const q = Math.hypot(Math.max(h.x - X, 0, X - h.x - h.w), Math.max(h.y - Y, 0, Y - h.y - h.h)), e = q * 1e3 + Math.hypot(h.px - X, h.py - Y); if (q <= room && e < d) { d = e; best = h; } } return best; }
  draw() { this.due ||= requestAnimationFrame(() => { this.due = 0; if (this.el.clientWidth) this.paint(); }); }
  paint() {
    const f = this.fly; if (f) { const k = Math.min(1, (performance.now() - f.t) / 420), e = 1 - (1 - k) ** 3, v = f.a.map((a, i) => a + (f.b[i] - a) * e); this.x = v[0]; this.z = v[1]; this.s = Math.exp(v[2]); if (k < 1) this.draw(); else this.fly = null; }
    const { c, W, H, d, g, s, atlas: A } = this, T = theme(g.sky.night > .5), px = s * d, hw = W / 2 / s, hh = H / 2 / s, mid = (v, a, b, h) => h * 2 >= b - a ? (a + b) / 2 : clamp(v, a + h, b - h); this.x = mid(this.x, BOUNDS.x0, BOUNDS.x1, hw); this.z = mid(this.z, BOUNDS.z0, BOUNDS.z1, hh);
    c.setTransform(px, 0, 0, px, d * (W / 2 - this.x * s), d * (H / 2 - this.z * s)); A.ground(c, px, T, d, this.x - hw, this.z - hh, this.x + hw, this.z + hh); A.route(c, this.way, Math.max(5.5 / s, 3), T);
    c.setTransform(d, 0, 0, d, 0, 0); const at = (x, z) => this.at(x, z), small = W < 640, taken = [[W - 58, H - 170, 58, 170]], pins = [...g.markers, ...g.target === 'pin' ? [g.pin] : []].map(m => { const on = m.id === this.to, r = (small ? 11 : 12) * (on ? 1.4 : 1), [X, Y] = at(m.x, m.z); return { m, on, r, X, Y, name: m.race ? 'Hotfix Run' : m.pin ? m.name : m.stop.name, x: X - r, y: Y - r * 2.5, w: r * 2, h: r * 2.6, px: X, py: Y - r * 1.5 }; }).sort((a, b) => a.on - b.on || a.Y - b.Y); this.hits = pins;
    this.cars = g.supers.filter(q => g.driven.has(q.type)).map(q => { const [X, Y] = at(q.x, q.z), r = small ? 11 : 12; return { s: q, r, x: X - r, y: Y - r, w: r * 2, h: r * 2, px: X, py: Y }; }); for (const q of this.cars) taken.push([q.x - 1, q.y - 1, q.w + 2, q.h + 2]);
    for (const p of pins) taken.push([p.x - 1, p.y - 1, p.w + 2, p.h + 2]); c.textBaseline = 'middle'; const [mx, my] = at(g.p.x, g.p.z); taken.push([mx - 13, my - 13, 26, 26]); const say = []; for (const p of [...pins].reverse()) { c.font = `800 ${p.on ? 15 : 13}px Overpass, sans-serif`; const w = c.measureText(p.name).width + 6, y = p.py - 8; for (const x of [p.X + p.r + 4, p.X - p.r - 4 - w]) if (!taken.some(b => x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + 16 > b[1]) && x > 2 && x + w < W - 2) { taken.push([x, y, w, 16]); say.push([p, x + 3, y + 9]); break; } }
    for (const q of this.cars) { A.car(c, q.px, q.py, q.r, q.s.color); c.font = '800 13px Overpass, sans-serif'; const w = c.measureText(q.s.name).width + 6, y = q.py - 8, x = [q.px + q.r + 4, q.px - q.r - 4 - w].find(x => x > 2 && x + w < W - 2 && !taken.some(b => x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + 16 > b[1])); if (s > .8 && x !== undefined) { taken.push([x, y, w, 16]); c.textAlign = 'left'; A.words(c, q.s.name, x + 3, y + 9, T.text, T.halo, 4); } }
    A.labels(c, at, s, W, H, T, taken); if (g.race) g.race.gates.forEach((q, i) => { if (i < g.race.n) return; const [X, Y] = at(q.x, q.z); c.beginPath(); c.arc(X, Y, 9, 0, 7); c.fillStyle = '#6b4323'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '800 10px Overpass, sans-serif'; c.fillText(String(i + 1), X, Y + 1); });
    A.you(c, mx, my, Math.PI - g.p.h, 1, T); c.textAlign = 'left'; for (const [p, x, y] of say) { c.font = `800 ${p.on ? 15 : 13}px Overpass, sans-serif`; A.words(c, p.name, x, y, T === theme(true) ? '#ffffff' : p.m.signColor, T.halo, 4); } for (const p of pins) A.pin(c, p.X, p.Y, p.r, p.m.signColor, p.m.stop && g.found.has(p.m.stop.slug) ? '✓' : p.m.label);
    // How long a stretch is
    const L = [500, 200, 100, 50, 20].find(v => v * s < 110) || 10; c.strokeStyle = T.text; c.lineWidth = 2; c.lineCap = 'butt'; const x1 = W - 66, y1 = H - 14; c.beginPath(); c.moveTo(x1 - L * s, y1 - 5); c.lineTo(x1 - L * s, y1); c.lineTo(x1, y1); c.lineTo(x1, y1 - 5); c.stroke(); c.font = '700 11px Overpass, sans-serif'; c.textAlign = 'right'; A.words(c, `${L} m`, x1, y1 - 11, T.text, T.halo, 3);
  }
}
