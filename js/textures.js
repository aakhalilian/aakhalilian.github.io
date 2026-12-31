// Every texture in the city is drawn here on a canvas, so there are no image files.
import * as THREE from '../lib/three.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function tex(c, { srgb = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// One facade tile is 8 bays wide and 8 floors tall (a bay is 3.2 m, a floor 3.4 m). Each bay holds real panes: how many, how big and what shape depends on the kind of building and on the column it is in.
// Returns a colour map and a roughness map. Glass is what is smooth; which rooms are lit is worked out in the shader (rooms, in world.js).
// A pane: [x, y, w, h, shape] in 64ths of a bay from its top left corner. shape: 1 = flat arch, 2 = round arch, 3 = porthole, 4 = with a sash bar, 5 = in small squares
const PANES = {
  glass: (i, j) => j === 6 ? [] : [0, 1, 2, 3].map(k => [k * 16 + 1, 2, 14, 45]), // a glass curtain, with one floor of machines
  dark: i => i % 4 === 3 ? [[4, 6, 16, 38], [44, 6, 16, 38]] : [0, 1, 2].map(k => [k * 21 + 2, 6, 17, 38]),
  strip: i => i % 2 ? [[0, 15, 25, 29], [27, 15, 10, 29], [39, 15, 25, 29]] : [[0, 15, 10, 29], [12, 15, 40, 29], [54, 15, 10, 29]],
  grid: i => i % 4 === 1 ? [[13, 13, 38, 34]] : [[7, 13, 20, 34, 4], [37, 13, 20, 34, 4]],
  pier: i => i % 2 ? [[10, 6, 11, 44, 4], [26, 6, 11, 44, 4], [42, 6, 11, 44, 4]] : [[14, 6, 14, 44, 4], [36, 6, 14, 44, 4]],
  chicago: i => i % 4 === 2 ? [[8, 10, 13, 36, 4], [25, 10, 13, 36, 4], [42, 10, 13, 36, 4]] : [[5, 10, 10, 36, 4], [17, 10, 30, 36], [49, 10, 10, 36, 4]],
  brick: (i, j) => i % 4 === 2 ? [[21, 13, 22, 36, j % 4 === 3 ? 2 : 1]] : [[9, 13, 17, 36, 1], [38, 13, 17, 36, 1]],
  stucco: i => [[[10, 14, 18, 32, 4], [36, 14, 18, 32, 4]], [[17, 8, 30, 49, 4]], [[25, 16, 14, 17]], [[8, 14, 12, 32], [23, 14, 18, 32], [44, 14, 12, 32]]][i % 4],
  loft: i => i % 4 === 0 ? [[7, 8, 22, 44, 5], [35, 8, 22, 44, 5]] : [[7, 8, 50, 44, 5]],
  deco: i => [[[4, 18, 26, 28], [34, 18, 26, 28]], [[4, 18, 56, 28]], [[22, 20, 20, 20, 3]], [[4, 18, 56, 28]]][i % 4],
};
export function facade(style, seed, S = 1024) {
  const N = 8, U = S / 512, r = rng(seed), [cc, c] = canvas(S, S), [rc, g] = canvas(S, S); for (const q of [c, g]) q.scale(U, U);
  c.fillStyle = '#fff'; c.fillRect(0, 0, 512, 512); g.fillStyle = 'rgb(0,225,0)'; g.fillRect(0, 0, 512, 512); const frame = { grid: 1, brick: 1, stucco: 1, loft: 1, deco: 1, chicago: 1 }[style];
  if (style === 'brick') { for (let y = 0; y < 512; y += 8) for (let x = (y / 8 % 2) * 8 - 8; x < 512; x += 16) { const v = 205 + r() * 50; c.fillStyle = `rgb(${v},${v * .97},${v * .95})`; c.fillRect(x, y, 15, 7); } }
  else for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(0,0,0,${r() * .035})`; c.fillRect(r() * 512, r() * 512, 2 + r() * 50, 2 + r() * 18); }
  const shape = (q, x, y, w, h, k, o = 0) => { q.beginPath(); if (k === 3) q.arc(x + w / 2, y + h / 2, w / 2 + o, 0, 7); else if (k === 2) { q.moveTo(x - o, y + h + o); q.lineTo(x - o, y + w / 2); q.arc(x + w / 2, y + w / 2, w / 2 + o, Math.PI, 0); q.lineTo(x + w + o, y + h + o); } else if (k === 1) { q.moveTo(x - o, y + h + o); q.lineTo(x - o, y + 3 - o); q.quadraticCurveTo(x + w / 2, y - 3 - o, x + w + o, y + 3 - o); q.lineTo(x + w + o, y + h + o); } else q.rect(x - o, y - o, w + o * 2, h + o * 2); q.closePath(); q.fill(); };
  const both = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); g.fillStyle = 'rgb(0,200,0)'; g.fillRect(x, y, w, h); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const X = i * 64, Y = j * 64, panes = PANES[style](i, j);
    // What lies between the windows
    if (style === 'glass') { c.fillStyle = 'rgba(52,72,92,.4)'; c.fillRect(X, Y, 64, 64); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(X, Y + 48, 64, 2); c.fillRect(X, Y + 62, 64, 1); if (!panes.length) for (let k = 0; k < 12; k++) { c.fillStyle = k % 2 ? 'rgba(10,14,18,.65)' : 'rgba(190,200,208,.25)'; c.fillRect(X, Y + 2 + k * 5, 64, 3); } }
    if (style === 'dark') { c.fillStyle = 'rgba(16,18,22,.26)'; c.fillRect(X, Y, 64, 64); c.fillStyle = 'rgba(255,255,255,.17)'; c.fillRect(X, Y + 47, 64, 2); if (i % 4 === 3) { c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(X + 24, Y, 16, 64); } }
    if (style === 'pier') { for (const [x, , w] of panes) { c.fillStyle = 'rgba(44,38,34,.6)'; c.fillRect(X + x - 1.5, Y, w + 3, 64); c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(X + x, Y + 54, w, 6); } c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(X + (i % 2 ? 23 : 31), Y, 2, 64); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(X, Y, 2, 64); }
    if (style === 'deco') { c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(X, Y + 13, 64, 3); c.fillRect(X, Y + 48, 64, 3); }
    if (style === 'strip') { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(X, Y + 13, 64, 33); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(X, Y + 46, 64, 2); }
    if (style === 'stucco' && i % 4 === 1) { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(X + 10, Y + 58, 44, 3); c.fillStyle = 'rgba(30,32,36,.7)'; for (let k = 0; k < 9; k++) c.fillRect(X + 11 + k * 5, Y + 44, 1.2, 14); c.fillRect(X + 10, Y + 43, 44, 1.6); }
    for (const [x, y, w, h, k] of panes) {
      const px = X + x, py = Y + y, v = r() * 20, grad = c.createLinearGradient(0, py, 0, py + h);
      if (frame) { c.fillStyle = 'rgba(0,0,0,.3)'; shape(c, px, py, w, h, k, 2.6); if (k !== 3) { c.fillStyle = 'rgba(255,255,255,.78)'; c.fillRect(px - 3.5, py + h + 1.5, w + 7, 3.4); } } if (k === 1 || k === 2) { c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(px - 2, py - 6, w + 4, k === 1 ? 3 : 0); }
      const sky = style === 'glass' ? 1.55 + r() * .75 : style === 'dark' ? 1.15 + r() * .4 : 1; /* glass towers mirror the sky, every pane a little differently */ for (const [o, a, b, d] of [[0, 60, 78, 98], [.55, 40, 52, 68], [1, 30, 40, 54]]) grad.addColorStop(o, `rgb(${(a + v) * sky},${(b + v) * sky},${(d + v) * sky})`); c.fillStyle = grad; shape(c, px, py, w, h, k); g.fillStyle = 'rgb(0,34,0)'; shape(g, px, py, w, h, k);
      if (r() < (style === 'glass' ? .1 : .26) && k !== 3) { const b = h * (.15 + r() * .5); c.fillStyle = `rgba(226,220,205,${style === 'glass' ? .3 : .62})`; c.fillRect(px + .5, py + (k === 2 ? w / 2 : k === 1 ? 2 : 0), w - 1, b * (k === 2 ? .5 : 1)); g.fillStyle = 'rgb(0,104,0)'; g.fillRect(px + .5, py + (k === 2 ? w / 2 : k === 1 ? 2 : 0), w - 1, b * (k === 2 ? .5 : 1)); } // a blind: light still comes through
      const bar = style === 'loft' ? 'rgb(44,46,49)' : style === 'dark' || style === 'glass' ? 'rgb(32,38,44)' : 'rgb(222,220,212)'; if (k === 4 || k === 1) both(bar, px, py + h * .46, w, 1.6); if (k === 2) both(bar, px + w / 2 - .8, py + w / 2, 1.6, h - w / 2); if (k === 5) { const n = Math.round(w / 11); for (let q = 1; q < n; q++) both(bar, px + w * q / n - .7, py, 1.4, h); for (let q = 1; q < 4; q++) both(bar, px, py + h * q / 4 - .7, w, 1.4); }
    }
  }
  return { map: tex(cc), roughnessMap: tex(rc, { srgb: false }) };
}

// Floodlights at the foot of a wall: four beams that fade on their way up
export function uplight() {
  const [c, g] = canvas(256, 128), d = g.createImageData(256, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) { const v = 1 - (y + .5) / 128, u = Math.abs((x / 64) % 1 - .5) * 2, beam = Math.exp(-Math.pow(u / (.28 + v * .75), 2)), i = (y * 256 + x) * 4, k = 255 * Math.pow(1 - v, 1.5) * (.3 + .7 * beam); d.data[i] = d.data[i + 1] = d.data[i + 2] = k; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); const t = tex(c); t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

export function asphalt() {
  const S = 512, r = rng(5), [c, g] = canvas(S, S);
  g.fillStyle = '#46484c'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 26000; i++) {
    const v = 50 + r() * 50; g.fillStyle = `rgba(${v},${v},${v + 4},.5)`; g.fillRect(r() * S, r() * S, 1.5, 1.5);
  }
  for (let i = 0; i < 9; i++) { // patched repairs
    g.fillStyle = `rgba(28,29,32,${.12 + r() * .2})`; g.fillRect(r() * S, r() * S, 30 + r() * 90, 20 + r() * 60);
  }
  g.strokeStyle = 'rgba(22,22,25,.55)'; g.lineWidth = 1.4;
  for (let i = 0; i < 9; i++) {
    let x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 9; k++) { x += (r() - .5) * 60; y += (r() - .5) * 60; g.lineTo(x, y); } g.stroke();
  }
  return tex(c);
}

// Two more kinds of road. brick: a tile is 4 metres. concrete: slabs for the steep streets, grooved so that tyres hold, a tile is 8 metres
export function roadbed(kind) {
  const S = 512, r = rng(21), [c, g] = canvas(S, S); if (kind === 'brick') { g.fillStyle = '#8d6a5a'; g.fillRect(0, 0, S, S); for (let y = 0; y < 24; y++) for (let x = -1; x < 12; x++) { const k = r(); g.fillStyle = `hsl(${9 + k * 9},${40 + r() * 12}%,${41 + r() * 12}%)`; g.fillRect((x + (y % 2) / 2) * S / 12 + 1.5, y * S / 24 + 1.5, S / 12 - 3, S / 24 - 3); } return tex(c); }
  g.fillStyle = '#a19d93'; g.fillRect(0, 0, S, S); for (let i = 0; i < 15000; i++) { const v = 130 + r() * 60; g.fillStyle = `rgba(${v},${v - 2},${v - 8},.35)`; g.fillRect(r() * S, r() * S, 2, 2); }
  for (let y = 0; y < S; y += 16) { g.fillStyle = 'rgba(70,68,64,.16)'; g.fillRect(0, y, S, 4); } for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(60,58,54,${.05 + r() * .07})`; g.beginPath(); g.ellipse(r() * S, r() * S, 16 + r() * 40, 30 + r() * 70, 0, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(60,58,54,.6)'; for (const y of [0, 256]) g.fillRect(0, y, S, 4); for (const x of [0, 192, 384]) g.fillRect(x, 0, 3, S); return tex(c);
}
export function paving() {
  const S = 256, r = rng(9), [c, g] = canvas(S, S);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const v = 222 + r() * 26; g.fillStyle = `rgb(${v},${v},${v - 3})`; g.fillRect(x * 64, y * 64, 64, 64);
    g.fillStyle = 'rgba(70,70,70,.5)'; g.fillRect(x * 64, y * 64, 64, 2); g.fillRect(x * 64, y * 64, 2, 64);
  }
  return tex(c);
}

export function waterNormals() {
  const S = 256, [c, g] = canvas(S, S), img = g.createImageData(S, S), T = Math.PI * 2 / S;
  const waves = [[1, 2, .9], [3, 1, .6], [2, -3, .7], [5, 4, .35], [-4, 6, .3], [7, -2, .25], [9, 8, .14]];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let dx = 0, dy = 0;
    waves.forEach(([a, b, k], i) => { const v = Math.cos((a * x + b * y) * T + i * 1.7) * k; dx += v * a * .1; dy += v * b * .1; });
    const o = (y * S + x) * 4, n = Math.hypot(dx, dy, 1);
    img.data[o] = (dx / n * .5 + .5) * 255; img.data[o + 1] = (dy / n * .5 + .5) * 255; img.data[o + 2] = (1 / n * .5 + .5) * 255; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return tex(c, { srgb: false });
}

export function glow(stops = [[0, 1], [.25, .45], [1, 0]]) {
  const [c, g] = canvas(128, 128), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([o, a]) => gr.addColorStop(o, `rgba(255,255,255,${a})`));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return tex(c, { repeat: false });
}

const FONT = 'Overpass, "Highway Gothic", "Arial Narrow", sans-serif';
function fit(g, text, max, size, weight = 900) {
  do { g.font = `${weight} ${size}px ${FONT}`; size -= 2; } while (g.measureText(text).width > max && size > 10);
}

// A soft-edged rectangle: the shade under a car
export function shade() {
  const S = 64, [c, g] = canvas(S, S), d = g.createImageData(S, S), e = v => { const t = Math.min(1, Math.min(v, S - 1 - v) / 13); return t * t * (3 - 2 * t); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = 255 * e(x) * e(y); } g.putImageData(d, 0, 0); return tex(c, { repeat: false });
}
export function streetNames(names) {
  const [c, g] = canvas(512, names.length * 96); names.forEach((n, i) => { const y = i * 96; g.fillStyle = '#f2f2ee'; g.fillRect(0, y, 512, 96); g.fillStyle = '#0b6b45'; g.fillRect(6, y + 6, 500, 84); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, n, 470, 62); g.fillText(n, 256, y + 52); }); return tex(c, { repeat: false });
}
export function neonSign(text, color) {
  const [c, g] = canvas(1024, 256);
  g.fillStyle = '#0b0c12'; g.fillRect(0, 0, 1024, 256);
  g.strokeStyle = color; g.lineWidth = 10; g.shadowColor = color; g.shadowBlur = 26;
  g.beginPath(); g.roundRect(22, 22, 980, 212, 34); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // Long names go on two lines, and small letters get a thinner outline
  const T = text.toUpperCase(), gaps = [...T.matchAll(/\s+/g)].map(m => m.index).sort((a, b) => Math.abs(a - T.length / 2) - Math.abs(b - T.length / 2)), rows = T.length > 20 && gaps.length ? [T.slice(0, gaps[0]), T.slice(gaps[0]).trim()] : [T], big = rows.length > 1 ? 88 : 150;
  let size = big; for (const r of rows) { fit(g, r, 890, big); size = Math.min(size, +g.font.match(/([\d.]+)px/)[1]); } fit(g, '', 890, size); g.lineWidth = Math.min(4, size * .035);
  g.fillStyle = '#fff'; rows.forEach((r, i) => { const y = rows.length > 1 ? 94 + i * 88 : 140; g.fillText(r, 512, y); g.strokeText(r, 512, y); });
  return tex(c, { repeat: false });
}

export function hillLetter(ch) {
  const [c, g] = canvas(256, 384);
  g.clearRect(0, 0, 256, 384); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = `900 400px ${FONT}`;
  const m = g.measureText(ch), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h = m.actualBoundingBoxAscent;
  g.setTransform(Math.min(240 / w, 1.25), 0, 0, 370 / h, 128, 378); g.fillText(ch, 0, 0);
  return tex(c, { repeat: false });
}
