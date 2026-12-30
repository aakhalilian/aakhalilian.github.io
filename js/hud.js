// Heads-up display: guide sign, clock, coins, police stars, minimap and the full map.
import { NITRO, POLICE } from './tuning.js';
const $ = id => document.getElementById(id);

export class Hud {
  constructor(game) {
    this.g = game; this.map = game.world.paintMap(); this.mini = $('mini').getContext('2d'); this.slow = 0; this.last = {};
  }
  set(id, v) { if (this.last[id] !== v) { this.last[id] = v; $(id).textContent = v; } }

  meter(id, v, mode, label) { const e = $(id), w = `${Math.round(v * 100)}%`; if (this.last[id] !== w + mode) { this.last[id] = w + mode; e.dataset.mode = mode; e.children[0].textContent = label; e.children[1].firstElementChild.style.width = w; } }

  tick(dt) {
    const g = this.g; if (!g.started) return;
    if ((this.slow -= dt) <= 0) {
      this.slow = .09; const goal = this.goal = g.goal(), c = g.p.car, P = g.progress(); $('guide').hidden = !goal;
      if (goal) {
        const r = this.route = g.route(goal), kind = goal.race ? 'race' : goal.kind; if ($('guide').dataset.kind !== kind) $('guide').dataset.kind = kind;
        this.set('g-tab', goal.race ? `${g.race.street ? 'Street race ' : ''}${g.race.t.toFixed(1)} s` : kind === 'place' ? 'Services' : `Exit ${goal.no}`); this.set('g-name', goal.name); this.set('g-dist', (g.race?.street ? g.street.lead ? '1st, ' : '2nd, ' : '') + (r.length > 995 ? `${(r.length / 1000).toFixed(1)} km` : `${Math.round(r.length / 10) * 10} m`)); this.bearing = r.bearing;
        $('g-arrow').style.transform = `rotate(${Math.round(-this.bearing * 8 / Math.PI) * 22.5}deg)`;
      } else this.route = null;
      this.set('clock', g.sky.clock); this.set('weather', g.weatherLabel()); this.set('count', `${P.found} of ${P.total} projects`); this.set('district', g.place());
      if (this.last.co !== P.coins) { this.last.co = P.coins; $('coins').innerHTML = Array.from({ length: P.of }, (_, i) => `<i${i < P.coins ? ' class="on"' : ''}></i>`).join(''); $('coins').setAttribute('aria-label', `${P.coins} of ${P.of} coins found`); }
      $('speed').hidden = !c; if (c) { this.set('kmh', String(Math.round(Math.abs(c.forward) * 3.6))); this.set('carname', c.name); }
      const N = c?.t.nitro, W = c && c.health < .995; $('m-nitro').hidden = !N; if (N) { const m = c.burning ? 'active' : c.fail || c.nitro < NITRO.again && !c.burning ? 'empty' : 'ready'; this.meter('m-nitro', c.nitro, m, { active: 'Nitro on', empty: 'Nitro empty', ready: 'Nitro' }[m]); }
      $('m-wear').hidden = !W; if (W) this.meter('m-wear', c.health, { ok: 'ready', worn: 'ready', severe: 'low' }[c.state] || 'empty', 'Integrity'); const b = $('t-boost'); b.hidden = !(N || c?.t.p.pedal); if (!b.hidden) this.set('t-boost', N ? 'Nitro' : 'Sprint');
      const w = g.police, on = w.wanted, hid = on && w.unseen > .6, key = on ? `${w.level}${hid}` : ''; if (this.last.want !== key) { this.last.want = key; g.on.wanted(on, w.level, POLICE.cruisers.length, hid); }
      const up = g.walker.seat || g.scope, txt = up ? g.scope ? 'Stop looking' : 'Get up' : g.offer?.label || ''; if (this.last.pr !== txt) { this.last.pr = txt; $('prompt').hidden = !txt; if (txt) { $('prompt').innerHTML = up ? '<kbd>F</kbd>' : '<kbd>E</kbd>'; $('prompt').append(txt); } }
      const H = g.home, lost = !c && (H.state === 'dead' || H.mode === 'off' || Math.hypot(H.x - g.p.x, H.z - g.p.z) > 40), fix = on || g.locked || g.race || g.talk.active || up ? '' : c ? c.state !== 'ok' ? 'Repair' : '' : lost ? 'Bring my car' : ''; $('t-fix').hidden = !fix; if (fix) this.set('t-fix', fix);
      document.body.classList.toggle('foot', !c); this.set('t-swap', c ? 'Get out' : 'Get in'); $('touch').querySelector('[data-hold=hand]').textContent = c ? 'Drift' : 'Jump';
    }
    // The prompt for a person floats above their head; the one for a stop stays put
    const at = g.walker.seat || g.scope ? null : g.promptAt(), P = $('prompt'); P.classList.toggle('float', !!at); P.style.translate = at ? `${at[0].toFixed(1)}px ${at[1].toFixed(1)}px` : '';
    this.drawMini();
  }

  blip(c, x, y, r, col, label) { c.beginPath(); c.roundRect(x - r, y - r, r * 2, r * 2, r * .4); c.fillStyle = col; c.fill(); c.lineWidth = r * .16; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#fff'; c.font = `900 ${r * 1.35}px Overpass, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, x, y + r * .12); }
  drawMini() {
    const c = this.mini, W = 440, H = 300, g = this.g, p = g.p, M = this.map, yaw = g.viewYaw(), z = 2.1 - Math.min(.7, (p.car?.speed || 0) * .018), oy = H * .62;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#1b4a5c'; c.fillRect(0, 0, W, H);
    // Rotate so the way you are looking is up
    c.translate(W / 2, oy); c.rotate(yaw - Math.PI); c.scale(z, z); c.translate(-p.x, -p.z); c.drawImage(M.canvas, M.x, M.z, M.w, M.h);
    if (this.route) { c.beginPath(); this.route.points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.strokeStyle = '#ffb01f'; c.lineWidth = 5; c.lineJoin = c.lineCap = 'round'; c.stroke(); }
    c.setTransform(1, 0, 0, 1, 0, 0); const s = Math.sin(yaw - Math.PI), k = Math.cos(yaw - Math.PI);
    const put = (x, y, col, label, clampIt, r = 17) => { const dx = (x - p.x) * z, dy = (y - p.z) * z; let X = W / 2 + dx * k - dy * s, Y = oy + dx * s + dy * k; const off = X < 22 || X > W - 22 || Y < 22 || Y > H - 22; if (off && !clampIt) return; X = Math.max(22, Math.min(W - 22, X)); Y = Math.max(22, Math.min(H - 22, Y)); this.blip(c, X, Y, off ? r * .85 : r, col, label); };
    if (g.race && this.goal) { for (let i = g.race.gates.length - 1; i > g.race.n; i--) put(g.race.gates[i].x, g.race.gates[i].z, '#6b4323', i === g.race.gates.length - 1 ? '⚑' : String(i + 1), false, 13); put(this.goal.x, this.goal.z, '#d98a3c', g.race.street && g.race.n < g.race.gates.length - 1 ? String(g.race.n + 1) : '⚑', true); if (g.race.rival) put(g.race.rival.x, g.race.rival.z, '#c0392b', 'R', true, 14); } else for (const m of g.markers) { const done = m.stop && g.found.has(m.stop.slug); put(m.x, m.z, m.signColor, done ? '✓' : m.label, m.stop?.kind === 'project' && !done || m.stop?.slug === g.target); }
    for (const v of g.police.units) if (v.mode === 'chase' && v.state !== 'dead') put(v.x, v.z, g.time * 2 & 1 ? '#d8322a' : '#2a5fd8', 'P', g.police.wanted, 14);
    c.translate(W / 2, oy); c.rotate(yaw - p.h); c.beginPath(); c.moveTo(0, -15); c.lineTo(11, 12); c.lineTo(0, 6); c.lineTo(-11, 12); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#14181b'; c.stroke();
  }

  drawBig(canvas) {
    const small = innerWidth < 761, up = small ? 1.9 : 1, M = this.map, W = 1800, k = W / M.w, H = Math.round(M.h * k), c = canvas.getContext('2d'), g = this.g, X = v => (v - M.x) * k, Y = v => (v - M.z) * k; canvas.width = W; canvas.height = H; c.drawImage(M.canvas, 0, 0, W, H);
    if (this.route) { c.beginPath(); this.route.points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](X(x), Y(y))); c.strokeStyle = '#ffb01f'; c.lineWidth = 7 * up; c.lineJoin = c.lineCap = 'round'; c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.92)'; c.textAlign = 'center'; c.font = `800 ${small ? 60 : 25}px Overpass, sans-serif`; c.shadowColor = '#000'; c.shadowBlur = 8;
    // on a phone there is only room for the big names
    for (const [t, x, z] of small ? [['The Greenfield', -60, -350], ['Upstream Harbor', -700, 60], ['Root Access Estates', 380, -625], ['Breakpoint Bridge', -400, -282], ['Null Beach', 30, 372]] : [['Downtown Main', 108, -108], ['Legacy District', -180, -72], ['Merge Heights', -36, -216], ['Fork Park', -74, 92], ['Middleware', -200, 108], ['Null Beach', -190, 290], ['Port 8080', 216, 108], ['Deprecated Pier', 110, 338], ['The Greenfield', -60, -350], ['Windmill', -262, -398], ['Upstream Harbor', -652, 60], ['Port Forward Marina', -870, -166], ['Breakpoint Bridge', -394, -270], ['Root Access Estates', 452, -640], ['Memory Pool', 470, -490], ['Shell Script Plaza', 452, -200], ['Heartbeat Lighthouse', -862, -606], ['Shipping Containers', -757, 282]]) c.fillText(t, X(x), Y(z)); if (!small) { c.save(); c.font = 'italic 700 23px Overpass, sans-serif'; c.fillStyle = 'rgba(170,215,235,.95)'; c.translate(X(-396), Y(20)); c.rotate(-Math.PI / 2); c.fillText('The Mainstream', 0, 8); c.restore(); c.save(); c.font = '900 25px Overpass, sans-serif'; c.letterSpacing = '6px'; c.fillText('AAKHALILIAN', X(-90), Y(-432)); c.restore(); } c.shadowBlur = 0;
    for (const m of g.markers) this.blip(c, X(m.x), Y(m.z), 21 * up, m.signColor, m.stop && g.found.has(m.stop.slug) ? '✓' : m.label);
    if (g.race) g.race.gates.forEach((q, i) => { if (i >= g.race.n) this.blip(c, X(q.x), Y(q.z), 17 * up, '#d98a3c', String(i + 1)); });
    c.save(); c.translate(X(g.p.x), Y(g.p.z)); c.rotate(Math.PI - g.p.h); c.scale(up, up); c.beginPath(); c.moveTo(0, -24); c.lineTo(17, 19); c.lineTo(0, 10); c.lineTo(-17, 19); c.closePath(); c.fillStyle = '#ffb01f'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#14181b'; c.stroke(); c.restore();
  }
}
