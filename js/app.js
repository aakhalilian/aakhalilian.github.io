// Page shell: title screen, project list, dialogs and the buttons around the game.
import { SITE, PROJECTS, PLACES } from './projects.js';
import { probe, plan } from './device.js';
import { loading } from './loading.js';
import { Panel } from './panel.js';
import { emit } from './bus.js';

const $ = id => document.getElementById(id), KEY = 'costa-commit';
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const all = [...PROJECTS.map((p, i) => ({ ...p, kind: 'project', tab: `Exit ${i + 1}`, no: i + 1 })), ...PLACES.map(p => ({ ...p, kind: 'place', tab: 'Services', no: p.slug[0].toUpperCase() }))];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
let game, hud, panel, store = { found: [], coins: [], best: 0, tips: [], wins: 0, driven: [] };
try { store = { ...store, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; if (store.stars) { if (!store.coins.length) store.coins = store.stars; delete store.stars; } } catch { /* private mode: play without saving */ }

let last = null; try { last = JSON.parse(localStorage.getItem(KEY + '-at')); } catch { /* start at the beginning */ } // where you were last time. Kept apart, because it is saved every few seconds

document.querySelectorAll('[data-site=name]').forEach(e => { e.textContent = SITE.name; }); document.title = SITE.name; document.body.classList.toggle('touch', touch);

/* ---------- content ---------- */
const links = p => [p.demo && ['Try it', p.demo], p.code && ['View code', p.code], ...(p.links || []).map(l => [l.label, l.url])].filter(Boolean).map(([t, href]) => el('a', { className: 'btn', href, target: '_blank', rel: 'noopener', textContent: t }));
const face = q => { const e = el('span', { className: 'face', textContent: 'AK', ariaHidden: 'true' }), i = el('img', { alt: '', width: 68, height: 68, onload: () => e.replaceChildren(i), src: q.photo }); return e; }; // the picture takes the place of the initials once it is there
const profiles = p => p.profiles ? [el('div', { className: 'profiles' }, ...p.profiles.map(q => el('a', { href: q.url, target: '_blank', rel: 'me noopener' }, face(q), el('span', {}, el('b', { textContent: q.label }), el('span', { textContent: q.handle })))))] : [];
const picture = p => p.banner ? [el('img', { className: 'banner', alt: p.alt || '', width: 1200, height: 600, loading: 'lazy', src: p.banner })] : [];
const tags = p => (p.tags || []).map(t => el('li', { textContent: t }));

$('rows').append(...all.map(p => {
  const sign = el('div', { className: 'sign' }, el('span', { className: 'tab', textContent: p.tab }), el('h2', { textContent: p.title || p.name })); sign.dataset.kind = p.kind;
  return el('article', { className: 'row', id: `row-${p.slug}` }, el('div', {}, sign, ...picture(p)), el('div', { className: 'txt' }, el('strong', { textContent: p.tagline }), ...p.body.map(t => el('p', { textContent: t })), ...profiles(p), el('ul', { className: 'tags' }, ...tags(p)), el('div', { className: 'actions' }, ...links(p))));
}));

async function live(p) { // optional GitHub numbers for projects with a repo
  const out = $('s-live'); out.hidden = true; if (!p.repo) return;
  try {
    const r = await fetch(`https://api.github.com/repos/${p.repo}`); if (!r.ok) return; const d = await r.json(); if ($('stop').dataset.slug !== p.slug) return;
    out.textContent = [d.stargazers_count && `${d.stargazers_count.toLocaleString()} ${d.stargazers_count === 1 ? 'star' : 'stars'}`, !p.tags?.includes(d.language) && d.language, `last push ${new Date(d.pushed_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`].filter(Boolean).join(', '); out.hidden = false;
  } catch { /* offline or rate limited: the page works without it */ }
}

function openStop(slug) {
  const p = all.find(q => q.slug === slug); if (!p) return; const d = $('stop'); d.dataset.slug = slug;
  d.querySelector('.sign').dataset.kind = p.kind; $('s-tab').textContent = p.tab; $('s-name').textContent = p.title || p.name; $('s-tag').textContent = p.tagline;
  $('s-body').replaceChildren(...picture(p), ...p.body.map(t => el('p', { textContent: t })), ...profiles(p)); $('s-tags').replaceChildren(...tags(p)); $('s-tags').hidden = !p.tags?.length;
  const go = el('button', { className: 'btn primary', textContent: game?.started ? 'Keep driving' : 'Close', autofocus: true, onclick: () => d.close() }); $('s-links').replaceChildren(...links(p), go); live(p); show(d); d.querySelector('.body').scrollTop = 0; // a long text would open at its end, where the button is
}

/* ---------- views and dialogs ---------- */
const playing = () => document.body.dataset.view === 'game';
const settle = () => { if (game) game.live = $('tune').open; game?.setPaused(document.body.dataset.view === 'list' || !!document.querySelector('dialog[open]')); };
// Space is also the handbrake. If it is down while a dialog opens, letting go of it must not press the button in there.
let space = false, spare = false;
addEventListener('keydown', e => { if (e.code !== 'Space') return; if (!e.repeat) { space = true; spare = false; } else if (spare) e.preventDefault(); }, true);
addEventListener('keyup', e => { if (e.code !== 'Space') return; space = false; if (spare) { spare = false; e.preventDefault(); } }, true); addEventListener('blur', () => { space = spare = false; });
function show(d) { if (!d.open) { spare = space; d.showModal(); } settle(); }
document.querySelectorAll('dialog').forEach(d => { d.addEventListener('close', () => { settle(); if (playing()) $('view').focus(); if (d.id === 'stop') finished(); }); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }); });

function view(v) {
  const was = document.body.dataset.view; document.body.dataset.view = v; $('list').hidden = v !== 'list'; $('hud').hidden = v !== 'game'; settle();
  if (v === 'list' && was !== 'list') emit('list_opened', { from: was });
  if (v === 'list') { $('close-list').textContent = game?.started ? 'Back to the city' : 'Back to the start'; $('list').scrollTop = 0; history.replaceState(null, '', '#list'); } else history.replaceState(null, '', location.pathname + location.search);
  if (v === 'list') $('list').focus({ preventScroll: true }); else if (was === 'list') $(v === 'game' ? 'view' : 'show-list').focus(); // so the arrow keys scroll the list, and drive again afterwards
}
$('show-list').onclick = () => view('list'); $('close-list').onclick = () => view(game?.started ? 'game' : 'title');
$('play').onclick = () => { emit('game_started', { returning: !!last || store.found.length > 0 }); game.start(); view('game'); $('view').focus(); $('play').blur(); };

// The map leads you to whatever you pick on it, or in the list next to it. Jumping there is one more press
const STOPS = [...all, { slug: 'race', name: 'Hotfix Run', kind: 'race', no: '⚑' }], sayNo = (e, p) => { e.textContent = store.found.includes(p.slug) ? '✓' : p.no; e.dataset.kind = p.kind; };
function mapCard() {
  const to = game.aimed(), { way, to: id } = hud.big, P = id === 'pin' ? { slug: id, name: to.name, kind: 'pin', no: to.label } : STOPS.find(p => p.slug === id); $('map-card').hidden = !P; for (const b of $('map-list').children) b.setAttribute('aria-pressed', String(b.dataset.slug === P?.slug)); if (!P) return;
  sayNo($('map-no'), P); $('map-name').textContent = P.name; const here = way.length < 12; $('map-far').textContent = here ? 'You are here' : hud.far(way.length); $('map-how').textContent = here ? '' : to ? game.race ? ', after this race' : ', follow the blue line' : ', the nearest one left'; const own = P.kind === 'pin', b = $('map-jump'); b.textContent = own ? 'Remove pin' : 'Jump there'; b.classList.toggle('primary', !own); b.classList.toggle('dark', own); b.onclick = () => { if (own) { game.target = null; hud.big.plan(); hud.big.draw(); mapCard(); return $('bigmap').focus({ preventScroll: true }); } $('map').close(); game.target = P.slug; game.travel(P.slug); };
}
function pickStop(m) { game.target = m.id; hud.big.lead(); mapCard(); }
function dropPin(x, z, name) { game.dropPin(x, z, name); hud.big.plan(); hud.big.draw(); mapCard(); } // your own pin: a landmark, or wherever you tapped
const superCars = go => game.supers.map(s => { const on = game.driven.has(s.type), i = el('i', { textContent: on ? '✓' : '' }), b = el('button', { disabled: !on, className: on ? 'on' : '', onclick: () => go(s) }, i, el('span', { textContent: s.name })); i.style.background = s.color; return b; });
// The challenges, opened from the corner: how far you are, how each one works, and a way there
function openGoals() {
  const P = game.progress(), n = game.driven.size, of = game.supers.length, d = $('goals'), lead = name => { d.close(); toast(`Follow the sign to ${name}`); };
  const fill = (k, a, b, text, items) => { const e = d.querySelector(`[data-goal=${k}]`), [head, bar, p, box] = e.children; head.lastElementChild.textContent = `${a} of ${b}`; bar.firstElementChild.style.width = `${a / b * 100}%`; p.textContent = text; box.replaceChildren(...items); };
  fill('project', P.found, P.total, P.found < P.total ? 'Stop at a green sign and open it to see what I built. Pick one, and the sign at the top leads you there.' : 'You have seen them all. Pick one to go back to it.', all.filter(p => p.kind === 'project').map(p => { const no = el('span', { className: 'no' }); sayNo(no, p); return el('button', { onclick: () => { game.target = p.slug; lead(p.name); } }, no, p.name); }));
  fill('coin', P.coins, P.of, P.coins < P.of ? 'They hang in odd corners, from the marina to the estates. Stuck? Ask people in the street, they know a few spots. The last one gives whatever you are driving a serious upgrade.' : 'You have them all, and the Bugmobile is yours. On foot, it comes when you call your own car.', Array.from({ length: P.of }, (_, i) => el('i', { className: i < P.coins ? 'coin on' : 'coin' })));
  fill('car', n, of, n < of ? 'Four garages in Root Access Estates hide one each. Drive a car to cross it off. After that its garage is on your map, and you can pick it here to go back and borrow it.' : 'You have driven all four. Pick one to go back and borrow it.', superCars(s => { game.dropPin(s.x, s.z, s.name); lead(s.name); }));
  show(d);
}
function openMap() {
  $('map-list').replaceChildren(...STOPS.map(p => { const no = el('span', { className: 'no' }), b = el('button', { onclick: () => pickStop(game.markers.find(m => m.id === p.slug)) }, no, p.name); sayNo(no, p); b.dataset.slug = p.slug; return b; }));
  { const e = $('map-cars').children, n = game.driven.size; e[0].textContent = `Super cars, ${n} of ${game.supers.length} driven`; e[1].textContent = n ? 'Pick one you have driven, and the blue line leads you to its garage.' : 'Four garages in Root Access Estates hide one each. Drive one and it goes on the map.'; e[2].replaceChildren(...superCars(s => { dropPin(s.x, s.z, s.name); hud.big.lead(); })); }
  show($('map')); hud.big.open(); mapCard(); $('bigmap').dataset.quiet = 1; $('bigmap').focus({ preventScroll: true });
}
let done = false; // celebrate once the last project's panel is closed
function finished() { if (!game?.started || done || justFound === null) return; const P = game.progress(); if (justFound && P.found === P.total) { done = true; banner('Every project found', 'Thanks for driving around. The city stays open.'); } justFound = null; }
let justFound = null;

/* ---------- messages ---------- */
let tt, bt;
const toast = m => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 2300); };
const banner = (a, b, tone = '') => { const e = $('banner'); e.dataset.tone = tone; e.children[0].textContent = a; e.children[1].textContent = b; e.classList.add('on'); clearTimeout(bt); bt = setTimeout(() => e.classList.remove('on'), 3600); };
let at; const alert = (m, tone = 'warn', secs = 3.4) => { const e = $('alert'); e.textContent = m; e.dataset.tone = tone; e.classList.add('on'); clearTimeout(at); at = setTimeout(() => e.classList.remove('on'), secs * 1000); };
let had = 0; // stars for how badly the Code Police want you. A new one pops in; they blink while nobody can see you
const wanted = (on, n, of, lost) => { const e = $('wanted'), s = e.children[0]; e.hidden = !on; if (!on) { had = 0; return; } e.classList.toggle('lost', lost); s.innerHTML = Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}${i < n && i >= had ? ' new' : ''}">★</i>`).join(''); s.setAttribute('aria-label', `Wanted level ${n} of ${of}`); e.children[1].textContent = lost ? 'Searching for you' : 'In pursuit'; had = n; };
const fade = () => { const f = $('fade'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); };

/* ---------- controls ---------- */
const act = {
  map: openMap, goals: openGoals, list: () => view('list'), help: () => show($('help')), time: () => toast(`Skipping to ${game.sky.nextPhase().toLowerCase()}`), weather: () => toast(`Weather: ${game.sky.cycleWeather().toLowerCase()}`), radio: () => toast(game.sound.tune()), graphics: () => toast(game.cycleQuality()), tune: () => { panel.sync(); show($('tune')); panel.count(); }, full: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(() => toast('Full screen is not available here')),
  mute: () => { const m = !game.sound.muted; game.sound.setMuted(m); document.querySelector('[data-do=mute]').setAttribute('aria-pressed', !m); toast(m ? 'Sound off' : 'Sound on'); },
};
document.querySelector('[data-do=full]').hidden = !document.fullscreenEnabled; // iPhones have none
document.querySelectorAll('[data-do]').forEach(b => { b.onclick = () => { act[b.dataset.do](); b.blur(); }; });
const KEYS = { KeyM: 'map', KeyJ: 'goals', KeyL: 'list', KeyT: 'time', KeyY: 'weather', KeyQ: 'radio', KeyN: 'mute', KeyG: 'graphics', KeyO: 'full' };
addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; if (document.body.dataset.view === 'list') { if ((e.code === 'KeyL' || e.code === 'Escape') && !$('close-list').hidden) { e.stopImmediatePropagation(); $('close-list').click(); } return; } if (!game?.started || game.locked || game.talk.active) return;
  if ($('map').open && e.code === 'KeyM') return $('map').close(); if ($('goals').open && e.code === 'KeyJ') return $('goals').close(); if ($('tune').open && e.code === 'KeyG') { game.cycleQuality(); return panel.sync(); } if (document.querySelector('dialog[open]')) return; if (e.key === '?') return act.help(); if (KEYS[e.code]) act[KEYS[e.code]]();
});
$('prompt').onclick = () => { if (!game.rise()) game.interact(); if (document.activeElement === $('prompt')) $('view').focus(); }; // or the next Space would press it again

const stick = $('stick'), knob = stick.firstElementChild; let sid = null;
const move = e => { const r = stick.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } knob.style.transform = `translate(${x * 36}px,${y * 36}px)`; game.touch.x = Math.abs(x) < .12 ? 0 : x; game.touch.y = Math.abs(y) < .12 ? 0 : -y; };
stick.addEventListener('pointerdown', e => { sid = e.pointerId; stick.setPointerCapture(sid); move(e); }); stick.addEventListener('pointermove', e => { if (e.pointerId === sid) move(e); });
for (const t of ['pointerup', 'pointercancel']) stick.addEventListener(t, () => { sid = null; knob.style.transform = ''; game.touch.x = game.touch.y = 0; });
document.querySelectorAll('[data-hold]').forEach(b => { b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); game.touch[b.dataset.hold] = 1; }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { game.touch[b.dataset.hold] = 0; }); });
document.querySelector('[data-tap=swap]').onclick = () => game.swap(); $('t-fix').onclick = () => game.recover();

/* ---------- boot ---------- */
const reading = location.hash === '#list'; if (reading) view('list');
// The picture of the city stays until the real one is there to take its place
const uncover = () => { const c = $('cover'); if (!c) return; c.classList.add('gone'); setTimeout(() => c.remove(), 900); };
async function boot() {
  const slug = location.hash.slice(1), step = loading(v => { const n = `${Math.floor(v * 100)}%`; $('built').textContent = n; $('play').style.setProperty('--built', v); });
  // The first part of the wait is files arriving, so count those
  const files = window.PerformanceObserver && new PerformanceObserver(l => l.getEntries().forEach(e => { if (/\.js(\?|$)/.test(e.name)) step('code'); })); files?.observe({ type: 'resource', buffered: true });
  try {
    const device = probe(), forced = new URLSearchParams(location.search).get('q'); if (!device.webgl2) throw new Error('This browser has no WebGL 2'); const gfx = plan(device, store.look, forced === null || !/^[0-3]$/.test(forced) ? null : +forced, store.tune); gfx.meter = !!store.meter;
    const code = Promise.all([import('./game.js'), import('./hud.js')]), fonts = Promise.all(['900 40px Overpass', ...['Pacifico', 'Monoton', 'Limelight', 'Bungee', 'Abril Fatface', 'Press Start 2P'].map(f => `40px "${f}"`)].map(f => document.fonts.load(f).catch(() => {}))), wait = s => new Promise(r => setTimeout(r, s * 1000)), least = wait(8);
    const [{ Game }, { Hud }] = await code; await Promise.race([fonts, Promise.all([least, wait(2.5)])]); // the signs are painted once, so give their lettering a fair chance on a slow connection
    await new Promise(r => setTimeout(r, 30)); files?.disconnect(); // let the title paint first
    const g = new Game($('view'), { site: SITE, projects: PROJECTS, places: PLACES, calm, touch, gfx, progress: step, save: store, at: last, on: {
      toast, banner, alert, wanted, fade, car: n => { toast(n); emit('ride', { vehicle: n }); }, hud: dt => hud?.tick(dt), stop: (slug, first, P) => { const { kind } = all.find(p => p.slug === slug); justFound = first && kind === 'project'; openStop(slug); emit('stop_opened', { stop: slug, kind, first, count: P.found, total: P.total }); }, save: s => { store = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* not saved */ } }, keep: s => { try { localStorage.setItem(KEY + '-at', s); } catch { /* not saved */ } } } }); await g.build(); game = g;
    hud = new Hud(game, pickStop, dropPin); panel = new Panel(game, $('tune'), $('rate')); if (new URLSearchParams(location.search).has('debug')) { const { Debug } = await import('./debug.js'); game.debug = new Debug(game); } await game.ready(); window.game = game; uncover(); settle(); $('play').classList.remove('building'); $('play').disabled = false; $('play').textContent = store.found.length || Number.isFinite(last?.x) ? 'Keep exploring' : 'Start driving';
    emit('city_ready', { seconds: Math.round(performance.now() / 1000), machine: gfx.tier, controls: touch ? 'touch' : 'keyboard' });
    if (all.some(p => p.slug === slug)) openStop(slug);
  } catch (err) {
    console.error(err); emit('city_failed', { reason: String(err?.message || err).slice(0, 100) }); $('cover')?.remove(); $('note').textContent = 'The city could not start in this browser, so here is everything as a list.'; $('note').hidden = false; $('play').hidden = true; view('list'); $('close-list').hidden = true; $(`row-${slug}`)?.scrollIntoView();
  }
}
if (reading) $('close-list').addEventListener('click', boot, { once: true }); else boot(); // whoever comes for the list is not made to load a city
