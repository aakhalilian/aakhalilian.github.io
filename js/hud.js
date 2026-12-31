// Heads-up display: guide sign, clock, weather, challenges, police stars, minimap and the full map.
import { NITRO, POLICE } from './tuning.js';
import { Atlas, theme } from './atlas.js';
import { BigMap } from './bigmap.js';
import { U } from './units.js';
const $ = id => document.getElementById(id);

export class Hud {
  constructor(game, pick, drop) {
    this.g = game; this.atlas = new Atlas(game.world); this.big = new BigMap(game, this.atlas, pick, drop); this.mini = $('mini').getContext('2d'); this.slow = 0; this.last = {}; $('speed-unit').textContent = U.speedName;
  }
  set(id, v) { if (this.last[id] !== v) { this.last[id] = v; $(id).textContent = v; } }

  far(m) { return U.far(m); }
  meter(id, v, mode, label) { const e = $(id), w = `${Math.round(v * 100)}%`; if (this.last[id] !== w + mode) { this.last[id] = w + mode; e.dataset.mode = mode; e.children[0].textContent = label; e.children[1].firstElementChild.style.width = w; } }

  tick(dt) {
    const g = this.g; if (!g.started) return;
    if ((this.slow -= dt) <= 0) {
      this.slow = .09; const goal = this.goal = g.goal(), c = g.p.car || g.p.boat || g.p.plane || (g.fall.on ? g.fall : null), up1 = g.p.plane?.fly ? g.p.plane.high : g.fall.on ? g.fall.high : null, P = g.progress(); $('guide').hidden = !goal;
      if (goal) {
        const r = this.route = g.route(goal), kind = goal.race ? 'race' : goal.kind; if ($('guide').dataset.kind !== kind) $('guide').dataset.kind = kind;
        this.set('g-tab', goal.race ? `${g.race.street ? 'Street race ' : ''}${g.race.t.toFixed(1)} s` : kind === 'place' ? 'Services' : kind === 'race' ? 'Time trial' : kind === 'pin' ? 'Your pin' : `Exit ${goal.no}`); this.set('g-name', goal.name); this.set('g-dist', (g.race?.street ? g.street.lead ? '1st, ' : '2nd, ' : '') + U.far(r.length)); this.bearing = r.bearing;
        $('g-arrow').style.transform = `rotate(${Math.round(-this.bearing * 8 / Math.PI) * 22.5}deg)`;
      } else this.route = null;
      this.set('clock', g.sky.clock); this.set('district', g.place());
      { const w = g.sky.weather, k = g.sky.night > .5 ? { clear: 'night', cloudy: 'dull' }[w] || w : w; if (this.last.sky !== k) { this.last.sky = k; const e = $('sky'); e.firstElementChild.setAttribute('href', `#i-${k}`); e.setAttribute('aria-label', g.weatherLabel()); } }
      const n = [P.found, P.coins, g.driven.size], of = [P.total, P.of, g.supers.length], sum = n.join(); if (this.last.goals !== sum) { const was = this.last.goals?.split(','); this.last.goals = sum; const b = $('goals-open'); b.setAttribute('aria-label', `Challenges: ${n[0]} of ${of[0]} projects, ${n[1]} of ${of[1]} coins, ${n[2]} of ${of[2]} super cars`); [...b.children].forEach((e, i) => { e.children[1].textContent = `${n[i]}/${of[i]}`; e.children[2].firstElementChild.style.width = `${n[i] / of[i] * 100}%`; e.classList.toggle('done', n[i] >= of[i]); if (was && n[i] > was[i]) { e.classList.remove('up'); void e.offsetWidth; e.classList.add('up'); } }); } /* the one that went up hops */
      $('speed').hidden = !c; if (c) { this.set('kmh', String(U.speed(c.forward))); this.set('carname', up1 == null ? c.name : `${c.name} · ${U.high(up1)} up`); }
      const N = c?.t.nitro, W = c && c.health < .995; $('m-nitro').hidden = !N; if (N) { const m = c.burning ? 'active' : c.fail || c.nitro < NITRO.again && !c.burning ? 'empty' : 'ready'; this.meter('m-nitro', c.nitro, m, { active: 'Nitro on', empty: 'Nitro empty', ready: 'Nitro' }[m]); }
      $('m-wear').hidden = !W; if (W) this.meter('m-wear', c.health, { ok: 'ready', worn: 'ready', severe: 'low' }[c.state] || 'empty', 'Integrity'); const b = $('t-boost'); b.hidden = !(N || c?.t.p.pedal); if (!b.hidden) this.set('t-boost', N ? 'Nitro' : 'Sprint');
      const w = g.police, on = w.wanted, hid = on && w.unseen > .6, key = on ? `${w.level}${hid}` : ''; if (this.last.want !== key) { this.last.want = key; g.on.wanted(on, w.level, POLICE.cruisers.length, hid); }
      const rest = g.walker.seat || g.scope, up = rest && !g.walker.seat?.out, txt = up ? g.scope ? 'Stop looking' : 'Get up' : g.offer?.label || ''; if (this.last.pr !== txt) { this.last.pr = txt; $('prompt').hidden = !txt; if (txt) { $('prompt').innerHTML = up ? '<kbd>F</kbd>' : '<kbd>E</kbd>'; $('prompt').append(txt); } }
      const H = g.home, lost = !c && (H.state === 'dead' || H.mode === 'off' || Math.hypot(H.x - g.p.x, H.z - g.p.z) > 40), fix = on || g.locked || g.race || g.talk.active || rest ? '' : g.p.boat ? 'Dock it' : g.p.plane ? 'Return it' : g.fall.on ? '' : c ? c.state !== 'ok' ? 'Repair' : '' : lost ? 'Bring my car' : ''; $('t-fix').hidden = !fix; if (fix) this.set('t-fix', fix);
      document.body.classList.toggle('foot', !c); this.set('t-swap', g.p.boat ? 'Step off' : g.p.plane ? g.p.plane.fly ? 'Jump' : 'Get out' : g.fall.on ? 'Open' : c ? 'Get out' : g.door.on ? 'Stop' : g.boatNear || g.planeNear && !g.ride ? 'Get on' : 'Get in'); { const F = g.fall.on, key = q => $('touch').querySelector(`[data-hold=${q}]`), H = key('hand'); H.textContent = g.p.plane ? 'Climb' : c && !F ? 'Drift' : 'Jump'; H.hidden = key('gas').hidden = !!F; key('brake').hidden = F === 'dive'; $('t-swap').hidden = F === 'glide'; } /* in the air only what does something */
    }
    // The prompt for a person floats above their head; the one for a stop stays put
    const at = g.walker.seat || g.scope ? null : g.promptAt(), P = $('prompt'); P.classList.toggle('float', !!at); P.style.translate = at ? `${at[0].toFixed(1)}px ${at[1].toFixed(1)}px` : '';
    { const T = g.raptors.threat, e = $('threat'); if (this.last.threat !== (T ? T.mode : '')) { this.last.threat = T ? T.mode : ''; e.hidden = !T; if (T) e.dataset.mode = T.mode; } if (T) { this.set('threat-say', T.text); e.firstElementChild.style.transform = `rotate(${(-T.angle).toFixed(3)}rad)`; } }
    this.drawMini();
  }

  blip(c, x, y, r, col, label) { if (label === 'car') return this.atlas.car(c, x, y, r, col); c.beginPath(); c.roundRect(x - r, y - r, r * 2, r * 2, r * .4); c.fillStyle = col; c.fill(); c.lineWidth = r * .16; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#fff'; c.font = `900 ${r * 1.35}px Overpass, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, x, y + r * .12); }
  drawMini() {
    const c = this.mini, W = 440, H = 300, g = this.g, p = g.p, A = this.atlas, yaw = g.viewYaw(), z = 2.1 - Math.min(.7, ((p.car || p.boat || p.plane)?.speed || 0) * .018), oy = H * .62, turn = yaw - Math.PI, T = theme(this.night = g.sky.night > (this.night ? .4 : .6)), u = document.body.classList.contains('touch') ? 1.45 : 1, s = Math.sin(turn), k = Math.cos(turn), R = Math.hypot(W / 2, oy) / z, at = (x, y) => { const dx = (x - p.x) * z, dy = (y - p.z) * z; return [W / 2 + dx * k - dy * s, oy + dx * s + dy * k]; };
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = T.water; c.fillRect(0, 0, W, H);
    // Rotate so the way you are looking is up
    c.translate(W / 2, oy); c.rotate(turn); c.scale(z, z); c.translate(-p.x, -p.z); A.near(c, p.x, p.z, R, this.night); if (this.route) A.route(c, this.route, 5.5 * u, T);
    c.setTransform(1, 0, 0, 1, 0, 0); if (u === 1) A.streets(c, at, turn, z, R, p.x, p.z, T, 19); const in0 = 48 * u;
    for (const q of g.afloat.crews) { const b = q.boat; if (!b || Math.hypot(b.x - p.x, b.z - p.z) > R) continue; const [X, Y] = at(b.x, b.z), l = Math.max(9, b.t.L * z * .55) * (u > 1 ? 1.2 : 1); c.save(); c.translate(X, Y); c.rotate(turn - b.h); c.beginPath(); c.moveTo(0, l); c.quadraticCurveTo(l * .5, l * .25, l * .34, -l * .8); c.lineTo(-l * .34, -l * .8); c.quadraticCurveTo(-l * .5, l * .25, 0, l); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#2a5a78'; c.stroke(); c.restore(); } // boats under way
    const put = (x, y, col, label, clampIt, r = 17, h) => { let [X, Y] = at(x, y); r *= u; const off = X < in0 - 4 || X > W - in0 + 4 || Y < in0 - 4 || Y > H - in0 + 4; /* the edge belongs to the compass */ if (off && !clampIt) return; if (off) { X = Math.max(in0, Math.min(W - in0, X)); Y = Math.max(in0, Math.min(H - in0, Y)); } if (off) r *= .85; if (h !== undefined) A.arrow(c, X, Y, yaw - h, r / 12.5, col, '#fff'); else this.blip(c, X, Y, r, col, label); };
    for (const s of g.supers) if (g.driven.has(s.type)) put(s.x, s.z, s.color, 'car', false, 16);
    if (g.race && this.goal) { for (let i = g.race.gates.length - 1; i > g.race.n; i--) put(g.race.gates[i].x, g.race.gates[i].z, '#6b4323', i === g.race.gates.length - 1 ? '⚑' : String(i + 1), false, 13); put(this.goal.x, this.goal.z, '#d98a3c', g.race.street && g.race.n < g.race.gates.length - 1 ? String(g.race.n + 1) : '⚑', true); if (g.race.rival) put(g.race.rival.x, g.race.rival.z, '#c0392b', 'R', true, 14); } else for (const m of g.markers) { const done = m.stop && g.found.has(m.stop.slug); put(m.x, m.z, m.signColor, done ? '✓' : m.label, m.stop?.kind === 'project' && !done || m.id === g.target); } if (g.target === 'pin' && !g.race) put(g.pin.x, g.pin.z, g.pin.signColor, g.pin.label, true);
    A.compass(c, turn, W, H, W / 2, oy, u, T); for (const v of g.police.units) if (v.mode === 'chase' && v.state !== 'dead') put(v.x, v.z, g.time * (g.calm ? 1 : 3) & 1 ? '#e0261c' : '#1f56e0', '', g.police.wanted, 16, v.h); if (g.raptors.phase !== 'off') { for (const j of g.raptors.jets) if (j.m.visible) put(j.x, j.z, '#39434c', '▲', g.raptors.eyes, 14); for (const s of g.raptors.shots) if (!s.lost) put(s.x, s.z, '#d8322a', '!', true, 11); } A.you(c, W / 2, oy, yaw - p.h, 1.5 * u, T);
  }
}
