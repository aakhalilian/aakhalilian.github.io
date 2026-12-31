// The signs of the stops: every project has its own shape, colours and logo. One sheet per building holds the sign for the roof, the one above the door, the two that stick out over the pavement and the picture for the big screen.
//   look (in projects.js) picks the design, logo the picture on it. Without a look a stop gets a plain neon sign in its own colour
import * as THREE from '../lib/three.js';

const W = 1024, SANS = 'Overpass, "Arial Narrow", sans-serif', TAU = Math.PI * 2;
export const PARTS = { roof: [0, 0, W, 352], front: [0, 352, W, 256], blade: [0, 608, W, 256], screen: [0, 864, 800, 400] }; // x, y, width, height on the sheet
const H = 1264;

const font = (g, s, size, max, face = `900 1px ${SANS}`) => { g.font = face.replace('1px', `${size}px`); const w = g.measureText(s).width; if (w > max) g.font = face.replace('1px', `${size * max / w}px`); };
const word = (g, s, x, y, size, max, col, face, align = 'left') => { font(g, s, size, max, face); g.textAlign = align; g.textBaseline = 'alphabetic'; const m = g.measureText(s); g.fillStyle = col; g.fillText(s, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); }; // y is the middle of the letters
const slope = (g, x0, y0, x1, y1, ...c) => { const q = g.createLinearGradient(x0, y0, x1, y1); c.forEach((k, i) => q.addColorStop(i / (c.length - 1), k)); return q; };
const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const box = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const glow = (g, c, n, f) => { g.save(); g.shadowColor = c; g.shadowBlur = n; f(); g.restore(); };
const dice = n => { let a = n; return () => (a = (a * 16807) % 2147483647) / 2147483647; };
const cut = (g, i, x0, x1, x, y, w, h) => { const sw = (x1 - x0) * i.width, k = Math.min(w / sw, h / i.height); g.drawImage(i, x0 * i.width, 0, sw, i.height, x + (w - sw * k) / 2, y + (h - i.height * k) / 2, sw * k, i.height * k); }; // a piece of a wide logo, as large as fits

// Each design: plate paints the board, mark the emblem (around x, y, with radius r) and name the words (from x to x + w around y, at most h high)
const LOOKS = {
  neon: s => ({
    plate(g, w, h) { box(g, 0, 0, w, h, 40, '#0b0c12'); glow(g, s.color, 26, () => { g.strokeStyle = s.color; g.lineWidth = 10; g.beginPath(); g.roundRect(22, 22, w - 44, h - 44, 34); g.stroke(); }); },
    name(g, x, y, w, h) { const t = s.name.toUpperCase(), a = t.split(' '), two = t.length > 20 && a.length > 1, k = Math.ceil(a.length / 2), rows = two ? [a.slice(0, k).join(' '), a.slice(k).join(' ')] : [t]; glow(g, s.color, 24, () => rows.forEach((r, i) => word(g, r, x + w / 2, y + (two ? (i - .5) * h * .5 : 0), two ? h * .46 : h * .8, w, '#fff', undefined, 'center'))); },
  }),
  // The board of the snake game, with the snake climbing over its edge
  arcade: s => ({
    plate(g, w, h, part) {
      const t = part === 'roof' ? 84 : 0; box(g, 0, t, w, h - t, 44, '#7d1230'); box(g, 0, t, w, h - t - 10, 44, '#c11f3d'); g.save(); g.beginPath(); g.roundRect(20, t + 20, w - 40, h - t - 50, 26); g.clip(); g.fillStyle = '#2a1836'; g.fillRect(0, 0, w, h); g.fillStyle = '#35204a'; for (let x = 0; x < w; x += 44) for (let y = 0; y < h; y += 44) if ((x + y) / 44 % 2) g.fillRect(x, y, 44, 44); g.restore();
      if (!t) return; const p = [[70, 150], [70, 52], [250, 52], [250, 96], [340, 96], [340, 36], [470, 36], [470, 84], [560, 84], [560, 44], [790, 44]], line = (c, n) => { g.strokeStyle = c; g.lineWidth = n; g.lineJoin = g.lineCap = 'round'; g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); };
      line('#ffb69c', 46); line('#ff8d70', 16); dot(g, 800, 44, 34, '#ffb69c'); for (const y of [28, 60]) { dot(g, 812, y, 11, '#fff'); dot(g, 816, y, 6, '#1c0f24'); } dot(g, 930, 50, 33, '#f0324f'); dot(g, 920, 40, 8, '#ff9fae'); g.strokeStyle = '#6fbf4a'; g.lineWidth = 9; g.beginPath(); g.moveTo(930, 20); g.lineTo(944, 5); g.stroke();
    },
    mark(g, x, y, r) { for (const [k, a] of [[-1, 0], [1, Math.PI]]) { g.save(); g.translate(x + k * r * .52, y); g.rotate(a); box(g, -r * .46, -r * .46, r * .92, r * .92, r * .18, '#ffc93c'); g.fillStyle = '#2a1836'; g.beginPath(); g.moveTo(-r * .27, 0); g.lineTo(r * .16, -r * .28); g.lineTo(r * .16, r * .28); g.fill(); g.restore(); } }, // the two keys
    name(g, x, y, w, h) { word(g, s.name, x + w / 2, y, h * .74, w, '#ffeccb', `400 1px Bungee, ${SANS}`, 'center'); },
  }),
  // A postcard: the sun going down behind the name
  sunset: s => ({
    plate(g, w, h, part) {
      if (part !== 'roof') { box(g, 0, 0, w, h, 30, slope(g, 0, 0, 0, h, '#2b1a5e', '#b8327f', '#ff8a4c')); g.strokeStyle = '#ffd9a0'; g.lineWidth = 9; g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, 22); g.stroke(); return; }
      g.save(); g.beginPath(); g.arc(w / 2, 212, 208, Math.PI, 0); g.clip(); g.fillStyle = slope(g, 0, 4, 0, 212, '#ffe06b', '#ff8a4c', '#ff3f8e'); g.fillRect(0, 0, w, h); g.fillStyle = '#4a1660'; for (let i = 0; i < 5; i++) g.fillRect(0, 88 + i * 25, w, 4 + i * 2.4); g.restore();
      for (const [x, k, t] of [[150, 1, 190], [874, -1, 190], [262, 1, 120], [762, -1, 120]]) { g.strokeStyle = '#1b3b46'; g.lineCap = 'round'; g.lineWidth = 15; g.beginPath(); g.moveTo(x, 230); g.quadraticCurveTo(x + k * 6, 230 - t * .5, x + k * 20, 236 - t); g.stroke(); g.fillStyle = '#1f7a5c'; for (const [dx, dy, up] of [[74, 34, -34], [62, -6, -44], [34, -34, -40], [48, 62, -4]]) for (const m of [1, -1]) { const X = x + k * 20, Y = 236 - t; g.beginPath(); g.moveTo(X, Y - 6); g.quadraticCurveTo(X + m * dx * .5, Y + up, X + m * dx, Y + dy); g.quadraticCurveTo(X + m * dx * .45, Y + up + 24, X, Y + 8); g.fill(); } }
      box(g, 20, 186, w - 40, 162, 34, '#ffd9a0'); box(g, 30, 196, w - 60, 142, 26, slope(g, 0, 0, w, 0, '#2b1a5e', '#7a1f78', '#2b1a5e'));
    },
    name(g, x, y, w, h, part) { if (part === 'roof') { x = 60; w = 904; y = 266; h = 128; } glow(g, '#ff3f8e', 22, () => word(g, s.name, x + w / 2, y, h * .8, w, '#fff', `400 1px Pacifico, ${SANS}`, 'center')); },
  }),
  // A cake: icing that runs down over the sponge, and candles on the roof
  icing: (s, logo) => ({
    plate(g, w, h, part) {
      const t = part === 'roof' ? 76 : 0; if (t) for (const [x, c] of [[330, '#8fd3ff'], [512, '#ffe08a'], [694, '#b7f0c0']]) { box(g, x - 11, 24, 22, 80, 6, c); glow(g, '#ffb020', 14, () => { g.fillStyle = '#ffb020'; g.beginPath(); g.ellipse(x, 14, 10, 14, 0, 0, TAU); g.fill(); }); g.fillStyle = '#8a4a3c'; }
      box(g, 0, t, w, h - t, 40, slope(g, 0, t, 0, h, '#d8416a', '#a82750')); g.save(); g.beginPath(); g.roundRect(0, t, w, h - t, 40); g.clip(); g.fillStyle = '#ffd0dc'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); const n = 8, b = w / n; let x = w; g.lineTo(w, t + 26); for (let i = 0; i < n; i++) { const d = [30, 14, 38, 20, 34, 12, 40, 22][i] * (h > 300 ? 1.15 : .8); g.bezierCurveTo(x - b * .12, t + 22 + d, x - b * .42, t + 22 + d, x - b * .5, t + 24); g.bezierCurveTo(x - b * .6, t + 14, x - b * .85, t + 14, x - b, t + 26); x -= b; } g.fill(); g.restore();
    },
    mark(g, x, y, r) { if (logo) cut(g, logo, 0, .153, x - r, y - r * .86, r * 2, r * 1.8); },
    name(g, x, y, w, h) { if (logo) cut(g, logo, .18, 1, x, y - h * .42, w, h * .92); else word(g, s.name, x + w / 2, y, h * .7, w, '#fff', `400 1px "Abril Fatface", ${SANS}`, 'center'); },
  }),
  // A flower with a long petal, on soft blue lights
  flower: (s, logo) => ({
    plate(g, w, h, part) {
      const a = part === 'roof', path = q => { g.beginPath(); if (a) { for (let i = 0; i < 12; i++) { const k = i / 12 * TAU, X = 178 + Math.cos(k) * 134, Y = 176 + Math.sin(k) * 134; g.moveTo(X + 40 - q, Y); g.arc(X, Y, 40 - q, 0, TAU); } g.moveTo(178 + 148 - q, 176); g.arc(178, 176, 148 - q, 0, TAU); g.roundRect(170, 66 + q, w - 172 - q, 220 - q * 2, 110 - q); } else g.roundRect(q, q, w - q * 2, h - q * 2, h / 2 - q); };
      g.fillStyle = '#5bb8ea'; path(0); g.fill(); g.save(); path(11); g.fillStyle = '#12202c'; g.fill(); g.clip(); const r = dice(77); for (let i = 0; i < 26; i++) { g.globalAlpha = .1 + r() * .2; dot(g, r() * w, r() * h, 24 + r() * 60, '#3f9fd4'); } g.restore();
    },
    mark(g, x, y, r) { if (logo) g.drawImage(logo, x - r, y - r, r * 2, r * 2); },
    name(g, x, y, w, h) { glow(g, '#5bb8ea', 20, () => word(g, s.name, x + w / 2, y, h * .92, w, '#f2fbff', `800 1px ${SANS}`, 'center')); },
  }),
  // A cloud at night
  cloud: (s, logo) => ({
    plate(g, w, h, part) {
      const r = dice(41), puffs = part === 'roof' ? [[120, 232, 112], [270, 150, 128], [470, 138, 134], [670, 150, 130], [820, 190, 118], [912, 246, 100]] : [[110, 142, 108], [300, 116, 112], [512, 112, 110], [724, 116, 112], [914, 142, 106]], path = q => { g.beginPath(); for (const [x, y, k] of puffs) { g.moveTo(x + k - q, y); g.arc(x, y, k - q, 0, TAU); } g.roundRect(20 + q, h * .5, w - 40 - q * 2, h * .5 - q, 90 - q); g.rect(130, h * .4, w - 260, h * .4); };
      g.fillStyle = '#e07a55'; path(0); g.fill(); g.save(); path(10); g.fillStyle = slope(g, 0, 0, 0, h, '#060d24', '#12235c'); g.fill(); g.clip(); for (let i = 0; i < 70; i++) dot(g, r() * w, r() * h, 1.5 + r() * 2.6, r() < .3 ? '#ffc2a8' : '#cfe0ff'); g.restore();
    },
    mark(g, x, y, r) { if (logo) glow(g, '#ffe9d6', 26, () => cut(g, logo, 0, .175, x - r, y - r, r * 2, r * 2)); },
    name(g, x, y, w, h) { if (logo) cut(g, logo, .235, 1, x, y - h / 2 + 8, w * .9, h); else word(g, s.name, x + w / 2, y, h * .6, w, '#fff', undefined, 'center'); },
  }),
  // Cut corners, northern lights and a network of dots
  circuit: (s, logo) => ({
    plate(g, w, h) {
      const path = (q, c = 58) => { g.beginPath(); [[c, q], [w - q, q], [w - q, h - c], [w - c, h - q], [q, h - q], [q, c]].forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); }; g.fillStyle = slope(g, 0, 0, w, h, '#18c5f0', '#5a63e8', '#a42be0'); path(0); g.fill(); g.save(); path(11, 64); g.fillStyle = slope(g, 0, 0, w, h, '#0c2438', '#141034', '#2c0f4a'); g.fill(); g.clip();
      const r = dice(23), p = Array.from({ length: 34 }, () => [r() * w, r() * h]); g.strokeStyle = 'rgba(70,170,255,.34)'; g.lineWidth = 2.5; for (const a of p) for (const b of p) if (a !== b && Math.hypot(a[0] - b[0], a[1] - b[1]) < 150) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } p.forEach(q => dot(g, ...q, 5, 'rgba(120,210,255,.6)')); g.restore();
    },
    mark(g, x, y, r) { if (logo) g.drawImage(logo, x - r, y - r, r * 2, r * 2); },
    name(g, x, y, w, h) { glow(g, '#7a5cff', 24, () => word(g, s.name, x + w / 2, y, h * .8, w, '#fff', `800 1px ${SANS}`, 'center')); },
  }),
  // A name badge: a face, the name and what the stop is called
  badge: (s, logo) => ({
    plate(g, w, h) { box(g, 0, 0, w, h, h * .3, '#fff'); box(g, 11, 11, w - 22, h - 22, h * .27, slope(g, 0, 0, 0, h, '#1566c4', '#0b4f9e')); },
    mark(g, x, y, r) { if (!logo) return; dot(g, x, y, r, '#fff'); g.save(); g.beginPath(); g.arc(x, y, r - 9, 0, TAU); g.clip(); g.drawImage(logo, x - r, y - r, r * 2, r * 2); g.restore(); },
    name(g, x, y, w, h, part) { if (part === 'blade') return word(g, s.name, x + w / 2, y, h * .8, w, '#fff', undefined, 'center'); word(g, s.title || s.name, x, y - h * .16, h * .56, w, '#fff'); if (s.title) word(g, s.name, x, y + h * .36, h * .27, w, '#bfe0ff', `700 1px ${SANS}`); },
  }),
};

function paint(g, s, logo, shot) {
  const L = (LOOKS[s.look] || LOOKS.neon)(s, logo), on = (part, f) => { const [x, y, w, h] = PARTS[part]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.clearRect(x, y, w, h); g.translate(x, y); f(w, h); g.restore(); }, m = L.mark && (logo || s.look === 'arcade');
  on('roof', (w, h) => { L.plate(g, w, h, 'roof'); const y = { arcade: 212, icing: 230, cloud: 200 }[s.look] || h / 2; if (m) L.mark(g, 178, y, { arcade: 112, icing: 92, cloud: 96, flower: 128 }[s.look] || 126, 'roof'); L.name(g, m ? 326 : 70, y, m ? 630 : w - 140, 190, 'roof'); });
  on('front', (w, h) => { L.plate(g, w, h, 'front'); const y = s.look === 'icing' ? 152 : h / 2; if (m) L.mark(g, 152, y, s.look === 'icing' ? 80 : s.look === 'arcade' ? 96 : 88, 'front'); L.name(g, m ? 276 : 66, y, m ? 680 : w - 132, 160, 'front'); });
  on('blade', (w, h) => { L.plate(g, w, h, 'blade'); const y = s.look === 'icing' ? 152 : h / 2; if (m) { g.save(); g.translate(w - 140, y); g.rotate(Math.PI / 2); L.mark(g, 0, 0, 78, 'blade'); g.restore(); } L.name(g, 60, y, m ? w - 310 : w - 120, 160, 'blade'); }); // this one stands on its left end, so the emblem is drawn lying down
  if (shot) on('screen', (w, h) => g.drawImage(shot, 0, 0, w, h));
}

const load = src => src ? new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }) : Promise.resolve(null);

export class Brands {
  // Start fetching early. A picture that comes in after its building is up is painted in then
  constructor(stops, lite) { this.lite = lite; this.art = new Map(stops.map(s => { const a = {}; a.wait = Promise.all([load(s.logo), lite ? null : load(s.banner)]).then(q => { [a.logo, a.shot] = q; a.in = true; a.late?.(); }); return [s, a]; })); }
  sheet(s) {
    const k = this.lite ? .5 : 1, c = document.createElement('canvas'), a = this.art.get(s) || {}; c.width = W * k; c.height = H * k; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const draw = () => { g.setTransform(k, 0, 0, k, 0, 0); paint(g, s, a.logo, a.shot); t.needsUpdate = true; }; draw(); if (!a.in) a.late = draw; return t;
  }
}

// Signs of one building in a single mesh, readable from both sides. Each: [part, x, y, z, width, the way it faces, standing on its end, only the front]
export function boards(list) {
  const pos = [], nor = [], uv = [], idx = [];
  for (const [part, x, y, z, w, face, up, single] of list) for (const s of single ? [1] : [1, -1]) {
    const [px, py, pw, ph] = PARTS[part], h = w * ph / pw, n = [Math.sin(face) * s, 0, Math.cos(face) * s], r = [Math.cos(face) * s, 0, -Math.sin(face) * s], b = pos.length / 3; // r: to the right, for whoever looks at it
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const a = i * w / 2, q = j * h / 2, R = up ? -q : a, U = up ? a : q; pos.push(x + r[0] * R + n[0] * .06, y + U, z + r[2] * R + n[2] * .06); nor.push(...n); uv.push((px + (i + 1) / 2 * pw) / W, 1 - (py + (1 - j) / 2 * ph) / H); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
