// The graphics panel behind the gear: the three levels, and every setting on its own for people who like to try what runs best.
// The city stays in view next to it and keeps being drawn, so you see at once what a setting does and what it costs. What there is to set is in tuning.js.
import { KNOBS, LEVELS } from './tuning.js';
import { standard } from './device.js';

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
// A row of choices, one of them on
function choices(name, label, of, pick) {
  const all = of.map(([value, text]) => { const input = el('input', { type: 'radio', name, onchange: () => pick(value) }); return { value, input, box: el('label', {}, input, el('span', { textContent: text })) }; }), box = el('div', { className: 'seg', role: 'radiogroup', ariaLabel: label }, ...all.map(a => a.box));
  return { box, set(value, off = false) { for (const a of all) { a.input.checked = a.value === value; a.input.disabled = typeof off === 'function' ? off(a.value) : off; } } };
}

export class Panel {
  constructor(game, dialog, tile) {
    this.g = game; this.d = dialog; this.tile = tile; const box = dialog.querySelector('.knobs'), again = () => this.sync();
    this.level = choices('g-level', 'Graphics level', [[2, 'Fast'], [1, 'Medium'], [0, 'High'], ['own', 'Custom']], v => { v === 'own' ? game.custom() : game.preset(v); again(); }); dialog.querySelector('.levels').append(this.level.box);
    this.rows = KNOBS.map(k => { const c = choices(`g-${k.id}`, k.name, k.of, v => { game.tune(k.id, v); again(); }), note = el('p', { textContent: k.text }); box.append(el('div', { className: 'knob' }, el('b', { textContent: k.name }), c.box, note)); return { k, c, note }; });
    this.meter = dialog.querySelector('#g-meter'); this.meter.onchange = () => { game.gfx.meter = this.meter.checked; game.persist(); this.count(); }; this.live = dialog.querySelector('.g-live'); this.was = [game.drawn || 0, performance.now()]; setInterval(() => this.count(), 500);
  }
  // Show what is on now. While a change is loading, that is what was asked for
  sync() {
    const g = this.g.gfx, q = this.g.want ?? this.g.aim, own = g.mine, v = { ...standard(g, q), ...own }, weak = g.best > 0; if (weak) for (const k of KNOBS) if (k.pipe) v[k.id] = 0; const pipe = v.rays || v.paint || v.ao || v.light;
    this.level.set(own ? 'own' : Math.min(q, 2), x => x === 'own' ? !g.kept : x < g.best); this.meter.checked = !!g.meter;
    for (const { k, c, note } of this.rows) { const why = k.pipe && weak ? 'This browser can’t do that.' : k.id === 'smooth' && !pipe ? 'Only with ray tracing, painted look, corner shading or light effects on. Without those the browser decides.' : ''; c.set(why && k.id === 'smooth' ? null : v[k.id], !!why); note.textContent = why || k.text; }
  }
  // Twice a second: how many pictures were really drawn, and how big
  count() {
    const g = this.g, now = performance.now(), [n, t] = this.was, c = g.canvas, open = this.d.open; if (now - t > 250) { this.fps = Math.round(((g.drawn || 0) - n) / (now - t) * 1000); this.was = [g.drawn || 0, now]; } const fps = this.fps ?? 0; /* also called in between, when the panel opens: too short to measure */ this.tile.hidden = !g.gfx.meter; if (g.gfx.meter && (!g.paused || g.live)) this.tile.textContent = `${fps} fps`;
    if (!open) return; this.live.textContent = g.switching ? 'Changing…' : `${fps} fps, ${c.width} × ${c.height} pixels`; if (g.switching !== this.busy) { this.busy = g.switching; this.sync(); }
  }
}
