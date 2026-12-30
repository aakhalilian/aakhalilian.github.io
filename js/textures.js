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

// One facade tile is 8 windows wide and 8 floors tall.
// Returns colour, lit-window and roughness maps that line up with each other.
export function facade(style, seed) {
  const S = 512, N = 8, cell = S / N, r = rng(seed);
  const [cc, c] = canvas(S, S), [ec, e] = canvas(S, S), [rc, g] = canvas(S, S);
  c.fillStyle = '#fff'; c.fillRect(0, 0, S, S);
  e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  g.fillStyle = 'rgb(0,225,0)'; g.fillRect(0, 0, S, S);

  if (style === 'brick') {
    for (let y = 0; y < S; y += 8) for (let x = (y / 8 % 2) * 8 - 8; x < S; x += 16) {
      const v = 205 + r() * 50;
      c.fillStyle = `rgb(${v},${v * .97},${v * .95})`; c.fillRect(x, y, 15, 7);
    }
  } else {
    for (let i = 0; i < 900; i++) {
      c.fillStyle = `rgba(0,0,0,${r() * .035})`; c.fillRect(r() * S, r() * S, 2 + r() * 50, 2 + r() * 18);
    }
  }
  const box = {
    glass: [2, 3, cell - 4, cell - 9], grid: [13, 12, cell - 26, cell - 24],
    strip: [0, 16, cell, cell - 34], brick: [18, 13, cell - 36, cell - 24], stucco: [16, 16, cell - 32, cell - 34],
    pier: [19, 5, cell - 38, cell - 22], chicago: [5, 11, cell - 10, cell - 26], dark: [5, 5, cell - 10, cell - 20], loft: [8, 7, cell - 16, cell - 18], deco: [7, 18, cell - 14, cell - 36],
  }[style];
  const litShare = { glass: .34, grid: .4, strip: .3, brick: .42, stucco: .46, pier: .44, chicago: .42, dark: .36, loft: .46, deco: .56 }[style];
  const warm = ['#ffd08a', '#ffc070', '#ffe2b0', '#ffb35c'], cool = ['#cfe6ff', '#e9f3ff', '#ffe9c7', '#ffd9a0'];
  for (let j = 0; j < N; j++) {
    const floorLit = style === 'glass' || style === 'strip' ? (r() < .22 ? .85 : litShare * .6) : litShare;
    for (let i = 0; i < N; i++) {
      const [bx, by, w, h] = box, x = i * cell + bx, y = j * cell + by;
      const k = r() * 16;
      const grad = c.createLinearGradient(0, y, 0, y + h);
      grad.addColorStop(0, `rgb(${58 + k},${74 + k},${92 + k})`);
      grad.addColorStop(1, `rgb(${34 + k},${44 + k},${58 + k})`);
      if (style === 'brick' || style === 'grid' || style === 'stucco') {
        c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x - 3, y - 3, w + 6, h + 6);
        c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(x - 4, y + h + 2, w + 8, 4);
      }
      if (style === 'pier') { c.fillStyle = 'rgba(40,34,30,.62)'; c.fillRect(x - 2, j * cell, w + 4, cell); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x - 5, j * cell, 3, cell); } if (style === 'loft') { c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x - 3, y - 3, w + 6, h + 6); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(x - 4, y + h + 2, w + 8, 4); } if (style === 'deco') { c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(i * cell, y - 5, cell, 3); c.fillRect(i * cell, y + h + 3, cell, 3); }
      c.fillStyle = grad; c.fillRect(x, y, w, h);
      g.fillStyle = 'rgb(0,34,0)'; g.fillRect(x, y, w, h);
      if (style === 'chicago' || style === 'loft') { c.fillStyle = style === 'loft' ? 'rgba(30,32,34,.9)' : 'rgba(240,236,226,.9)'; for (const q of style === 'loft' ? [.25, .5, .75] : [.24, .76]) c.fillRect(x + w * q - 1, y, 2, h); if (style === 'loft') for (const q of [.33, .66]) c.fillRect(x, y + h * q - 1, w, 2); }
      else if (style !== 'strip' && style !== 'glass' && style !== 'dark') {
        c.fillStyle = 'rgba(235,235,230,.8)'; c.fillRect(x + w / 2 - 1, y, 2, h);
      }
      if (r() < .25 && style !== 'glass') { // blinds
        c.fillStyle = 'rgba(226,220,205,.75)'; c.fillRect(x, y, w, h * (.2 + r() * .5));
      }
      if (r() < floorLit) {
        const pal = style === 'glass' || style === 'strip' ? cool : warm;
        e.globalAlpha = .35 + r() * .65; e.fillStyle = pal[(r() * pal.length) | 0];
        e.fillRect(x, y, w, h); e.globalAlpha = 1;
        if (style !== 'strip' && style !== 'glass') { e.fillStyle = '#000'; e.fillRect(x + w / 2 - 1, y, 2, h); }
        if (r() < .3) { e.fillStyle = 'rgba(0,0,0,.6)'; e.fillRect(x + r() * w * .6, y + h * .45, w * .25, h * .55); }
      }
    }
  }
  return { map: tex(cc), emissiveMap: tex(ec), roughnessMap: tex(rc, { srgb: false }) };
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
