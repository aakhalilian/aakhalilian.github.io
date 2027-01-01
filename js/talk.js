// Talking to people. idle -> open (they turn to you) -> thinking -> open -> idle. Only ever one conversation at a time.
import * as THREE from '../lib/three.js';
import { route } from './roads.js';
import { NAMES, PEOPLE, GREET, MOMENT, TOPICS, WAY, HINT, ALL_DONE, NO_COINS, FACTS, DODGE, PLACE, SPOTS, POINT } from './lines.js';
import { SQUARE } from './city.js';
import { TALK } from './tuning.js';
import { emit } from './bus.js';

const pick = a => a[(Math.random() * a.length) | 0], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), KEY = 'costa-commit-model', an = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w, compass = (dx, dz) => { const a = Math.max(Math.abs(dx), Math.abs(dz)), n = Math.round(a / 72), ns = Math.abs(dz) > a * .4, ew = Math.abs(dx) > a * .4; return a < 40 ? 'just around the corner' : `${n < 2 ? 'a block' : `${['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n - 2] || n} blocks`} ${ns ? dz < 0 ? 'north' : 'south' : ''}${ns && ew ? '-' : ''}${ew ? dx > 0 ? 'east' : 'west' : ''}`; };
// Hands out everything once, in random order, before repeating anything
class Bag { constructor() { this.used = new Map(); } draw(list) { let u = this.used.get(list); if (!u || u.size >= list.length) { const last = u?.last; u = new Set(); if (list.length > 1 && last !== undefined) { u.skip = last; } this.used.set(list, u); } let free = list.filter(q => !u.has(q) && q !== u.skip); if (!free.length) free = list.filter(q => !u.has(q)); const c = pick(free); u.add(c); u.last = c; u.skip = undefined; return c; } }

// Everyone gets a name, a job and a temper the first time you come near
export function profile(p) { if (p.role) return p.role; const old = p.kind.startsWith('old'), o = pick(PEOPLE[p.group || (old ? 'old' : 'young')]); return p.role = { ...o, name: pick(NAMES[p.kind]), met: 0, asked: new Set() }; }

/* ---------- the language model ---------- */
class Brain {
  constructor(change) { this.state = 'off'; this.change = change; this.n = 0; this.wait = new Map(); this.progress = 0; this.failed = false; } // off, no, loading, ready
  async able() { if (this.ok === undefined) { try { const a = await navigator.gpu?.requestAdapter(); this.ok = !!a && a.features.has('shader-f16'); } catch { this.ok = false; } if (!this.ok) this.state = 'no'; } return this.ok; }
  get remembered() { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } }
  remember(v) { try { v ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch { /* not saved */ } }
  async load() {
    if (this.state !== 'off' || !await this.able()) return; this.state = 'loading'; this.failed = false; this.progress = 0; this.since = performance.now(); this.change(); const w = this.w = new Worker(new URL('./brain.js', import.meta.url), { type: 'module' }), fail = () => { if (this.w !== w) return; this.stop(); this.failed = true; this.change(true); }, alive = () => { clearTimeout(this.watch); if (this.progress < 99) this.watch = setTimeout(fail, 120000); }; alive(); // two minutes without a single percent: the connection is gone
    w.onerror = fail; w.onmessage = ({ data: d }) => { if (this.w !== w) return; if (d.progress !== undefined) { this.progress = d.progress; alive(); this.change(); } else if (d.ready) { clearTimeout(this.watch); this.state = 'ready'; this.remember(true); this.change(); } else if (d.id) { this.wait.get(d.id)?.(d.text || null); this.wait.delete(d.id); } else fail(); }; w.postMessage({ load: true });
  }
  // Back to the script. It can be started again at any time.
  stop() { clearTimeout(this.watch); this.w?.terminate(); this.w = null; this.state = 'off'; this.remember(false); for (const f of this.wait.values()) f(null); this.wait.clear(); }
  // Resolves to a clean line, or null when the written one should be used
  ask(who, question, line, scene, past = []) {
    if (this.state !== 'ready') return Promise.resolve(null); const id = ++this.n, sys = `You are ${who.name}, ${an(who.job)}. You are ${who.voice}. ${scene} You answer with one short, witty line that mixes seaside town life with software jokes.`;
    const msgs = [{ role: 'system', content: sys }]; // a few lines in the same temper teach it the sense of humour of this town
    for (const t of TOPICS.filter(t => t.free && t.answer?.[who.tone] && !t.ask.includes(question)).sort(() => Math.random() - .5).slice(0, 3)) msgs.push({ role: 'user', content: t.ask[0] }, { role: 'assistant', content: pick(t.answer[who.tone]) }); msgs.push({ role: 'user', content: 'What do you do?' }, { role: 'assistant', content: who.work }); for (const [q, a] of past) msgs.push({ role: 'user', content: q }, { role: 'assistant', content: a }); msgs.push({ role: 'user', content: question });
    return new Promise(done => { const t = setTimeout(() => { this.wait.delete(id); done(null); }, TALK.patience * 1000); this.wait.set(id, x => { clearTimeout(t); done(x && tidy(x, line)); }); this.w.postMessage({ id, ask: msgs }); });
  }
}
// Keep whole sentences only, and nothing out of character
export function tidy(x, line = '') {
  let s = x.replace(/\s+/g, ' ').replace(/^["'“\s]+|["'”\s]+$/g, '').replace(/\s*—\s*/g, ', ').replace(/^\w{2,12}:\s*/, ''); const parts = s.match(/[^.!?…]+[.!?…]+["'”]?/g); if (!parts) return null; s = ''; for (const q of parts.slice(0, 2)) { if ((s + q).length > 170) break; s += q; } s = s.trim();
  if (s.length < 14 || s.split(' ').length < 4 || (s.match(/["“”]/g) || []).length % 2 || /(\.{3}|…)["'”]?$/.test(s) || /witty|software jokes|seaside town life|\b(iphone|ipad|apple|google|android|microsoft|windows \d+|amazon|facebook|instagram|twitter|tesla|starbucks|netflix|openai|chatgpt)\b/i.test(s) || s === line || /\b(\w+ blocks?|north|south|east|west|turn (left|right)|(street|avenue|boulevard))\b/i.test(s) || /https?:|www\.|[<>{}[\]*#_|]|\b(AI|language model|assistant|chatbot|prompt|years? old|sorry, but|i can(no|')t (help|answer|assist))\b|\b(kill|murder|suicide|drugs?|cocaine|weapons?|guns?|rape|sex\w*|nude|porn|nazi|terror\w*|racis\w*|damn|shit|fuck\w*|bitch\w*|whore|slut|kids?|child\w*)\b/i.test(s)) return null; return s;
}

/* ---------- the chat window ---------- */
// A small portrait in the colours they really wear
const css = c => typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c, ME = ['#c98f68', '#f0a51e', '#2c3a55', '#1d1613'];
function portrait(c, [skin, top, , hair], seed, woman, old) {
  const g = c.getContext('2d'), S = c.width / 80, dot = (x, y, w, h, f) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill(); }; g.setTransform(S, 0, 0, S, 0, 0); g.fillStyle = `hsl(${seed * 57 % 360} 42% 78%)`; g.fillRect(0, 0, 80, 80);
  if (woman) { g.fillStyle = css(hair); g.beginPath(); g.roundRect(20, 16, 40, 48, 18); g.fill(); } dot(40, 88, 30, 27, css(top)); g.fillStyle = css(skin); g.fillRect(34, 50, 12, 15); dot(40, 39, 16, 19, css(skin)); g.fillStyle = css(hair); g.beginPath(); g.ellipse(40, 32, 18, old ? 14 : 17, 0, Math.PI * 1.02, Math.PI * 1.98); g.quadraticCurveTo(46, 24, 38, 27); g.quadraticCurveTo(28, 25, 22.5, 34); g.fill();
  for (const x of [34, 46]) dot(x, 41, 2, 2.4, '#1c1410'); g.strokeStyle = 'rgba(70, 25, 15, .75)'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.arc(40, 46, 5.5, .35, Math.PI - .35); g.stroke(); return c;
}
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const DOTS = '<span class="t-dots" aria-label="Typing"><i></i><i></i><i></i></span>';

/* ---------- conversations ---------- */
export class Talk {
  constructor(game, el) {
    this.g = game; this.el = el; this.state = 'idle'; this.near = null; this.bag = new Bag(); this.topics = new Bag(); this.brain = new Brain(bad => { this.model(); if (bad) game.on.toast('No luck with the model, sticking to the script'); }); this.v = new THREE.Vector3(); this.$ = q => el.querySelector(q);
    this.past = []; this.pen = null; this.pane = this.$('.t-log'); this.pane.addEventListener('click', () => this.flush()); this.input = this.$('#t-input'); this.$('.t-form').addEventListener('submit', e => { e.preventDefault(); this.type(this.input.value); });
    el.addEventListener('click', e => { const a = e.target.closest('[data-say]')?.dataset.say; if (a) this.choose(a); });
    addEventListener('keydown', e => { if (!this.active || game.paused || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return; if (e.target === this.input && e.code !== 'Escape') return; if ((e.code === 'Digit3' || e.code === 'Numpad3') && !this.$('.t-form').hidden) { e.preventDefault(); return this.input.focus(); } const a = { Digit1: 'greet', Numpad1: 'greet', Digit2: 'ask', Numpad2: 'ask', Escape: 'bye' }[e.code]; if (a) { e.preventDefault(); this.choose(a); } });
  }
  get active() { return this.state !== 'idle'; }
  choose(a) { if (a === 'bye') this.close(); else if (a === 'model') { const b = this.brain; if (b.state === 'loading') { if (performance.now() - b.since > 800) { b.stop(); this.model(); } } else b.load(); } else if (this.state === 'open') { this.flush(); a === 'greet' ? this.greet() : this.ask(); } }

  // Every frame: who is close enough, and where their prompt goes
  update(dt) {
    const g = this.g, p = g.p; if (this.active) { const d = Math.hypot(this.who.x - p.x, this.who.z - p.z); if (p.car || g.away || g.police.wanted || g.locked || d > TALK.leave || this.who.hop > 0) return this.close(); this.face(dt); return; }
    let best = null, bd = TALK.reach; if (!p.car && !g.away && !g.near && !g.locked && !g.police.wanted && !g.race && !g.sinking) for (const q of [...g.crowd.p, ...g.beach.p, ...g.corner.p, ...g.airfield.p, ...g.afloat.p]) { if (q.hop > 0 || q.on === false || q.beach && (!q.on || q.G?.live) || Math.abs(q.x - p.x) > bd || Math.abs(q.z - p.z) > bd || Math.abs(q.y - p.y) > 1) continue; const d = Math.hypot(q.x - p.x, q.z - p.z) - (q === this.near ? .35 : 0); if (d < bd && Math.hypot(q.x - p.x, q.z - p.z) < TALK.reach) { bd = d; best = q; } }
    if (this.near && this.near !== best) this.near.curious = false; this.near = best; if (best) { profile(best); best.curious = true; } // they slow down for you
  }
  // You turn to each other, and the camera settles beside you
  face(dt) { const g = this.g, w = g.walker, q = this.who, a = Math.atan2(q.x - w.x, q.z - w.z), k = Math.min(1, dt * 6), L = g.look; w.h += wrap(a - w.h) * k; q.hold = Math.atan2(w.x - q.x, w.z - q.z); q.says = Math.max(0, (q.says || 0) - dt); L.yaw += wrap(a + .5 - L.yaw) * Math.min(1, dt * 4); L.pitch += (-.02 - L.pitch) * Math.min(1, dt * 4); L.idle = 0; this.write(dt); }

  open() {
    if (this.active || !this.near) return; const g = this.g, q = this.who = this.near, r = q.role; this.near = null; q.curious = false; this.state = 'open'; emit('talk_started', { person: r.name }); this.turn = (this.turn || 0) + 1; this.was = { yaw: g.look.yaw, pitch: g.look.pitch }; this.past = []; this.now = null; this.input.value = ''; g.keys.clear(); Object.assign(g.touch, { x: 0, y: 0, gas: 0, brake: 0, hand: 0 }); q.hold = Math.atan2(g.walker.x - q.x, g.walker.z - q.z);
    this.$('.t-name').textContent = r.name; this.$('.t-job').textContent = r.job[0].toUpperCase() + r.job.slice(1); const woman = /woman/.test(q.kind), old = q.kind.startsWith('old'), seed = [...r.name].reduce((a, c) => a + c.charCodeAt(0), 0); this.face1 = c => portrait(c, q.who?.cols || ME, seed, woman, old); this.face1(this.$('.t-face'));
    this.pane.replaceChildren(); r.chat ||= []; for (const m of r.chat) this.post(m.me, m.text, m.time, true); this.pane.append(el('div', 't-note', r.met ? 'They remember you' : 'They stop and look up')); this.el.classList.remove('busy'); this.down(); this.el.hidden = false; document.body.classList.add('talking'); this.model(); this.$('[data-say=greet]').focus({ preventScroll: true }); this.brain.able().then(ok => { if (ok && this.brain.remembered) this.brain.load(); this.model(); });
  }
  close() {
    if (!this.active) return; this.flush(); const g = this.g; this.state = 'idle'; this.dots = null; this.turn++; if (this.who) { this.who.hold = null; this.who.says = 0; this.who.curious = false; this.who.role.met++; } this.who = null; if (!g.p.car) { g.look.yaw = this.was.yaw; g.look.pitch = this.was.pitch; g.look.idle = 0; } g.keys.clear(); this.input.blur(); this.past = []; this.el.hidden = true; document.body.classList.remove('talking'); this.on?.();
  }
  down() { this.pane.scrollTop = this.pane.scrollHeight; }
  // One message in the window. Gives back the paragraph, so it can be written letter by letter
  post(me, text, time = this.g.sky.clock, old = false) {
    const m = el('div', 't-msg' + (me ? ' me' : '') + (old ? ' old' : '')), h = el('header'), c = el('canvas'), t = el('p', '', text); c.width = c.height = 72; me ? portrait(c, ME, 5, false, false) : this.face1(c); h.append(el('b', '', me ? 'You' : this.who.role.name), el('time', '', time)); m.append(c, h, t); this.pane.append(m); while (this.pane.children.length > 60) this.pane.firstChild.remove(); this.down(); return t;
  }
  keep(me, text) { const c = this.who.role.chat; c.push({ me, text, time: this.g.sky.clock }); if (c.length > 8) c.splice(0, c.length - 8); }
  // Their answer: first the three dots, then the words at the speed of somebody quick with their thumbs. think: the dots stay until the line is there
  answering(line) { const p = this.dots || this.post(false, ''); this.dots = null; this.pen = { p, line, n: 0, wait: this.g.calm ? 0 : .35 + Math.min(.75, line.length * .007) }; if (!p.firstChild) p.innerHTML = DOTS; this.down(); this.keep(false, line); this.$('.t-live').textContent = `${this.who.role.name}: ${line}`; }
  write(dt) {
    const w = this.pen; if (!w) return; if (this.g.calm) return this.flush(); if ((w.wait -= dt) > 0) return; if (!w.n) { w.p.textContent = ''; w.p.className = 't-typing'; this.who.says = w.line.length / 46 + .5; }
    w.n = Math.min(w.line.length, w.n + dt * 46); const n = Math.floor(w.n); if (n !== w.shown) { w.shown = n; const near = this.pane.scrollHeight - this.pane.scrollTop - this.pane.clientHeight < 60; w.p.textContent = w.line.slice(0, n); if (near) this.down(); } if (n >= w.line.length) this.flush();
  }
  // Show the whole line at once: after a click, or when you are already asking the next thing
  flush() { const w = this.pen; if (!w) return; this.pen = null; w.p.className = ''; w.p.textContent = w.line; this.down(); }
  model() {
    const b = this.$('[data-say=model]'), s = this.brain.state; this.$('.t-form').hidden = s !== 'ready'; b.hidden = this.brain.ok !== true || s === 'no' || s === 'ready' && this.past.length > 0; b.disabled = s === 'ready'; b.classList.toggle('on', s === 'loading'); this.el.classList.toggle('going', !!this.now); /* the offer is short once you are talking */ b.querySelector('b').textContent = { off: this.brain.failed ? 'Try the download again' : 'Let them improvise', loading: `Downloading ${this.brain.progress}%`, ready: 'They are improvising' }[s] || ''; b.querySelector('span').textContent = { off: 'Then you can type your own questions. Downloads a small language model once (273 MB) that runs on your device.', loading: 'Keep chatting. When it is done you can type your own questions. Press here to stop it.', ready: 'Ask them anything. The answers are written on your device, and nothing you type leaves it.' }[s] || '';
  }

  /* ---------- what they say ---------- */
  scene() { const s = this.g.sky, h = s.hours; return { time: h < 5 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening', weather: s.weather, night: s.night > .6 }; }
  fill(t, more = {}) { const v = { ...this.scene(), ...this.who.role, ...more }; if (v.time === 'night') v.time = 'evening'; /* nobody says good night as a hello */ const s = t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? ''); return s[0].toUpperCase() + s.slice(1).replace(/([.?!…] )([a-z])/g, (_, a, b) => a + b.toUpperCase()); }
  greet() {
    const g = this.g, r = this.who.role, c = this.scene(), P = g.progress(), any = []; if (r.met && !r.back) { r.back = true; any.push('again'); } else { if (g.police.arrests > (r.saw || 0)) { any.push('busted'); } if (P.found === P.total) any.push('done'); if (g.sound.phones) any.push('phones'); if (MOMENT[c.weather]) any.push(c.weather); if (c.night) any.push('night'); }
    const first = any[0] === 'again' || any[0] === 'busted'; r.saw = g.police.arrests; const line = any.length && (first || Math.random() < .45) ? this.bag.draw(MOMENT[pick(first ? any.slice(0, 1) : any)]) : this.bag.draw(GREET[r.tone]); r.back = r.back && r.met > 0; this.reply(pick(['Hello!', 'Hi there.', 'Hey, how are you?', `Good ${c.time === 'night' ? 'evening' : c.time}.`]), this.fill(line));
  }
  ask() {
    const r = this.who.role; let list = TOPICS.filter(t => !r.asked.has(t.id)); if (!list.length) { r.asked.clear(); list = TOPICS; } const t = list.includes(this.bagged = this.topics.draw(TOPICS)) ? this.bagged : pick(list); r.asked.add(t.id); this.reply(this.bag.draw(t.ask), this.answer(t), t.free);
  }
  answer(t) {
    const r = this.who.role, g = this.g; if (t.id === 'work') return `I'm ${an(r.job)}. ${r.work}`; if (t.id === 'weather') return this.bag.draw(t.answer[g.sky.weather]); if (t.answer === 'place') return this.way(); if (t.answer === 'coin') return this.hint(); return this.fill(this.bag.draw(t.answer[r.tone]));
  }
  hint() { const left = HINT.filter((_, i) => !this.g.coins.has(i)); return left.length ? pick(left) : NO_COINS[0]; }
  // Point out somewhere they have not been yet, with real directions
  way(slug) {
    const g = this.g, p = g.p, m = g.markers.filter(q => q.stop && (slug ? q.stop.slug === slug : !g.found.has(q.stop.slug))).map(q => [route(p.x, p.z, { x: q.x, z: q.z, spot: q.stop.spot }).length * (q.stop.kind === 'project' ? 1 : 1.6), q]).sort((a, b) => a[0] - b[0]).slice(0, 2); if (!m.length) return pick(ALL_DONE);
    const q = pick(m)[1], where = compass(q.x - p.x, q.z - p.z), place = q.stop.kind === 'place' ? { about: 'the About me building' }[q.stop.slug] || q.stop.name : q.stop.name;
    g.target = q.stop.slug; return this.fill(this.bag.draw(WAY[this.who.role.tone]), { place, where }) + ' I\'ll put it on your sign.';
  }
  // Somewhere without a sign: they point, and your own sign stays as it is
  point(s) { const p = this.g.p; let [x, z] = s.at === 'square' ? [SQUARE.x, (SQUARE.z0 + SQUARE.z1) / 2] : s.at; if (x === null) x = p.x; return this.fill(this.bag.draw(POINT), { place: s.name, where: compass(x - p.x, z - p.z) }); }
  // The stop they mean, if any. Its name has to stand on its own, and for About me it has to be about the way there.
  stop(q) { return this.g.stops.find(s => { const n = s.name.replace(/[^\p{L}\p{N}]+/gu, '.{1,3}'); return new RegExp(`(^|[^\\p{L}\\p{N}])${n}($|[^\\p{L}\\p{N}])`, 'iu').test(q) && (s.kind === 'project' || PLACE.test(q) || q.length < s.name.length + 4); }); }
  // Your own question. What they know for a fact is always a written line; the rest goes to the language model.
  type(text) {
    const q = text.replace(/\s+/g, ' ').trim(); if (!q || this.state !== 'open' || this.brain.state !== 'ready') return; this.input.value = ''; const g = this.g, r = this.who.role, named = this.stop(q), spot = PLACE.test(q) && SPOTS.find(s => s.when.test(q));
    if (named) return this.reply(q, this.way(named.slug)); if (spot) return this.reply(q, this.point(spot)); const f = FACTS.find(f => f.when.test(q)); if (!f) return this.reply(q, this.bag.draw(DODGE[r.tone]), true); if (Array.isArray(f.say)) return this.reply(q, this.bag.draw(g.touchy && f.tap || f.say));
    if (f.say === 'name') return this.reply(q, `I'm ${r.name}. ${r.work}`); this.reply(q, f.say === 'way' ? this.way() : f.say === 'about' ? this.way(f.say) : this.answer(TOPICS.find(t => t.id === f.say || t.answer === f.say)));
  }
  async reply(you, line, free) {
    this.flush(); if (this.now) { this.past.push(this.now); this.past = this.past.slice(-TALK.memory); } this.now = [you, line]; this.model(); this.post(true, you); this.keep(true, you);
    if (!free || this.brain.state !== 'ready') return this.answering(line); this.state = 'thinking'; this.el.classList.add('busy'); this.dots = this.post(false, ''); this.dots.innerHTML = DOTS; const turn = this.turn, c = this.scene(), said = await this.brain.ask(this.who.role, you, line, `It is ${c.time}, the weather is ${c.weather}.`, this.past); if (this.turn !== turn || this.state !== 'thinking') return; this.state = 'open'; this.el.classList.remove('busy'); this.now = [you, said || line]; this.answering(said || line);
  }
}
