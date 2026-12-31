// Add ?debug to the address to see what the systems are thinking, and to trigger them by hand.
const f = (n, d = 1) => Number(n || 0).toFixed(d);
export class Debug {
  constructor(g) {
    this.g = g; this.t = 0; const e = this.e = document.createElement('pre'); e.style.cssText = 'position:fixed;left:220px;bottom:10px;margin:0;padding:8px 10px;font:12px/1.4 ui-monospace,monospace;color:#d8ffe0;background:rgba(0,0,0,.72);border-radius:6px;pointer-events:none;z-index:5'; document.body.append(e);
    const keys = { Digit7: () => g.p.car?.harm(.6), Digit8: () => g.police.wanted ? g.police.end() : g.police.start('test'), Digit9: () => { if (g.p.car) g.p.car.nitro = 1; }, Digit0: () => g.police.wanted && g.police.bust() }; addEventListener('keydown', k => { if (g.started && !g.paused && !g.locked) keys[k.code]?.(); });
  }
  tick(dt) {
    if ((this.t -= dt) > 0) return; this.t = .15; const g = this.g, c = g.p.car, P = g.police, E = g.sound.engine, L = ['7 damage  8 wanted  9 nitro  0 bust'];
    if (c) L.push(`${c.type} (${c.t.cls})  ${c.state}  health ${f(c.health, 2)}  power ${f(c.power, 2)}  slip ${f(c.slip)}`, `gear ${(E?.gear || 0) + 1}  rev ${f(E?.rev, 2)}  nitro ${f(c.nitro, 2)}  lean ${f(c.tip, 2)}  pedals ${f(c.cadence)}`); else L.push(`on foot  ${f(g.p.x)}, ${f(g.p.z)}`);
    L.push(`police ${P.state}  sev ${P.level}  seen ${!!P.seen}  unseen ${f(P.unseen)}  hold ${f(P.hold)}  crime ${P.crime?.kind || '-'}`); for (const v of P.units) if (v.mode === 'chase') L.push(`  ${v.unit.role.padEnd(5)} ${f(Math.hypot(v.x - g.p.x, v.z - g.p.z), 0).padStart(3)} m  ${f(v.forward * 3.6, 0).padStart(3)} km/h  ${v.state}${v.unit.back ? ' back' : ''}${v.unit.rev > 0 ? ' reverse' : ''}${v.unit.leaving ? ' leaving' : ''}`);
    { const x = g.gfx, s = g.canvas; L.push(`graphics ${x.preset}${x.manual ? ' (yours)' : ''}  tier ${x.tier}  aim ${x.fps}  drawn ${s.width} x ${s.height}  scale ${f(x.scale, 2)}  ${f((g.pace.last || 0) * 1000)} ms`, `  ${x.why.join(', ')}`); } if (g.talk) L.push(`talk ${g.talk.state}  ${(g.talk.who || g.talk.near)?.role?.name || ''}  model ${g.talk.brain?.state || 'off'}`); this.e.textContent = L.join('\n');
  }
}
