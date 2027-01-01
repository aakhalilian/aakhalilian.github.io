// What visitors do, told to Google Analytics. The only file that knows about it: the game just says what happens (bus.js).
// It has its own script tag, so when an ad blocker stops it, the city opens all the same.
//   SITE.analytics in projects.js holds the measurement ID. While that is empty nothing is loaded and nothing is sent
//   On your own machine nothing is sent either. Add ?debug to the address to see every event in the console, and on the real site also in GA's DebugView
import { SITE } from './projects.js';
import { listen } from './bus.js';

const IDLE = 60, MARKS = [1, 3, 5, 10, 20, 30, 60]; // seconds without any input before you no longer count as playing, and the minutes of play worth an event of their own
const local = /^(localhost|127\.|192\.168\.|10\.|\[::1\]|$)/.test(location.hostname), debug = new URLSearchParams(location.search).has('debug'), live = /^G-\w+$/.test(SITE.analytics || '') && !local;

window.dataLayer ||= []; function gtag() { window.dataLayer.push(arguments); } // Google wants the arguments object itself, not an array
if (live) {
  gtag('js', new Date()); gtag('config', SITE.analytics, { allow_google_signals: false, allow_ad_personalization_signals: false, ...(debug && { debug_mode: true }) }); // for counting visits, not for ads
  document.head.append(Object.assign(document.createElement('script'), { async: true, src: `https://www.googletagmanager.com/gtag/js?id=${SITE.analytics}` }));
}
const send = (name, data = {}) => { if (live) gtag('event', name, data); if (debug) console.info('[visits]', name, data); };

/* ---------- what happens in the game ---------- */
const ALL = { stop_opened: 'all_projects', coin_collected: 'all_coins', super_car_driven: 'all_super_cars' }, rides = new Set(); // finding the last one of a kind is an event of its own
listen((name, data) => {
  if (name === 'ride') { if (rides.has(data.vehicle)) return; rides.add(data.vehicle); } // each kind of vehicle once per visit is enough
  send(name, data); if (ALL[name] && data.first !== false && data.kind !== 'place' && data.count === data.total) send(ALL[name], { minutes: Math.round(played / 60) });
});

// Links to the projects and profiles, wherever they are on the page
addEventListener('click', e => { const a = e.target.closest?.('a[href^=http]'); if (a) send('link_clicked', { label: (a.querySelector('b') || a).textContent.trim(), link: a.href, stop: a.closest('.row')?.id.slice(4) || a.closest('#stop')?.dataset.slug || 'page' }); }, true);

/* ---------- how long people play ---------- */
// Only time in the city counts, in a tab you can see, with somebody at the controls. GA keeps its own count of the time on the page
let played = 0, sent = 0, mark = 0, last = performance.now(), touched = last;
for (const t of ['keydown', 'pointerdown', 'pointermove', 'wheel']) addEventListener(t, () => { touched = performance.now(); }, { capture: true, passive: true });
setInterval(() => {
  const now = performance.now(), dt = Math.min(5, (now - last) / 1000); last = now; if (document.hidden || document.body.dataset.view !== 'game' || now - touched > IDLE * 1000) return;
  played += dt; while (played >= MARKS[mark] * 60) send('play_milestone', { minutes: MARKS[mark++] });
}, 1000);
// Said whenever the page goes out of sight, because a phone may never come back to it. Each one is the time since the one before, so adding them up gives the total
const tell = () => { const s = Math.round(played - sent); if (s < 1) return; sent += s; send('play_time', { seconds: s }); };
document.addEventListener('visibilitychange', () => { if (document.hidden) tell(); }); addEventListener('pagehide', tell);
