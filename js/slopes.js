// The ground floor of buildings on a hill, the way San Francisco does it. A shop has to be entered straight from the pavement, so nothing is ever sunk into it:
// the front is cut into bays that step up with the street, every door stands at the uphill end of its bay, level with the pavement, and below the window a base of stone grows downhill.
// Where a bay would climb too much for a shop window there are homes instead, with garages and front doors that each start at the pavement. Corners stay shops: they have a flatter street beside them.
// Upstairs starts 4.2 metres above the highest bay, so lower bays are taller inside. These are extra methods for World; the tools they use are in lots.js and gardens.js.
import * as THREE from '../lib/three.js';
import { landHeight, street, hit } from './land.js';

const C = c => new THREE.Color(c), BASE = ['#6d6a64', '#4d5f58', '#7a5a4a', '#3f4c5c', '#8a8172', '#5c4a44'], STEEP = 1.2, UP = 4.2;
export const Slopes = {
  // How high you stand at a spot in front of a building, whether that is pavement or the paving laid up to its wall (apron, in harbor.js)
  paved(o, l, f) { const [x, z] = this.spot(o, l, f), y = landHeight(x, z); return y === null ? null : street(x, z) && hit.walk ? y - .02 : street(x, z) ? y : y + .19; },
  // Plan the ground floor and lift the building to where its first floor belongs. shops: false makes every bay a home
  terrace(o, shops) {
    const faces = [{ n: [0, 1], off: o.d / 2, len: o.w }]; if (o.corner) faces.push({ n: [o.corner, 0], off: o.w / 2, len: o.d }); let top = -1e9, low = 1e9;
    for (const F of faces) {
      const [nx, nz] = F.n, at = s => this.paved(o, nx * (F.off + .7) + nz * s, nz * (F.off + .7) - nx * s) ?? o.y, m = Math.max(1, Math.round(F.len / 6.5)), W = F.len / m; F.bays = [];
      // Which end of this face is the street corner: +1, -1, or 0 for none
      const end = !o.corner ? 0 : nz ? o.corner : -o.corner;
      for (let i = 0; i < m; i++) { const s0 = -F.len / 2 + i * W, s1 = s0 + W, a = at(s0), b = at(s1), up = b >= a ? 1 : -1, shop = shops && (Math.abs(b - a) < STEEP || end > 0 && i === m - 1 || end < 0 && !i), k = W / 6.5; // the door is 40 cm to 1.5 m from the edge of a shop's picture
        const y = shop ? at((up > 0 ? s1 : s0) - up * .4 * k) + .03 : Math.max(a, b); F.bays.push({ s0, s1, W, up, shop, y, h0: a, h1: b, hs: [0, .25, .5, .75, 1].map(t => at(s0 + t * W)) }); top = Math.max(top, y); low = Math.min(low, a, b); }
    }
    o.y = top; o.faces = faces; o.deep = top - low + 2.5; return faces.some(F => F.bays.some(b => b.shop));
  },
  // Draw it, with the building at the origin and looking towards +z
  terraced(o, wall, trim) {
    const r = this.r, R = this.B.roof, D = this.D.roof, { w, d } = o, pale = '#' + C(wall).multiplyScalar(.86).getHexString(), base = this.pick(BASE), cloth = this.pick(['#b8322f', '#1f6f5c', '#d08a1d', '#27466e', '#c8506a']), shade = r() < .65; let last = -1;
    R.box(0, -o.deep, 0, w, o.deep, d, '#8f877a'); R.walls(0, 0, 0, w, UP, d, pale, () => [0, 0, 1, 1]);
    for (const F of o.faces) {
      const [nx, nz] = F.n, X = (s, e) => nx * (F.off + e) + nz * s, Z = (s, e) => nz * (F.off + e) - nx * s;
      // A block on the wall: middle, bottom, width, height, how far it sticks out
      const block = (b, s, y, l, h, e, c) => { if (h > .01) b.box(X(s, e / 2 - .05), y, Z(s, e / 2 - .05), nz ? l : e + .1, h, nz ? e + .1 : l, c); }, glass = (s, y, l, h, e) => this.pane(X(s, e), y, Z(s, e), nx, nz, l, h);
      F.bays.forEach((b, i) => {
        const y = b.y - o.y, m = (b.s0 + b.s1) / 2, W = b.W, k = W / 6.5, u = b.up, foot = s => { const t = Math.max(0, Math.min(3.999, (s - b.s0) / W * 4)), j = t | 0; return b.hs[j] + (b.hs[j + 1] - b.hs[j]) * (t - j) - o.y; }, least = Math.min(...b.hs) - o.y;
        if (b.shop) {
          let c; do c = ((r() * 2) | 0) * 2 + (u > 0 ? 0 : 1) + ((r() * 4) | 0) * 4; while (c === last); last = c; // in the picture the door is on the right of even columns and on the left of odd ones
          const p = s => [X(s, .15), Z(s, .15)], [x0, z0] = p(b.s0), [x1, z1] = p(b.s1), v = c >> 2; this.B.shop.quad([x0, y, z0], [x1, y, z1], [x1, y + UP, z1], [x0, y + UP, z0], [nx, 0, nz], [(c % 4) / 4, 1 - (v + 1) / 4, (c % 4 + 1) / 4, 1 - v / 4], C('#fff'));
          block(R, m, least - .6, W, y - least + .6, .15, base); block(R, m, y - .1, W, .1, .2, trim); // the base below it
          const door = m + u * (W / 2 - .95 * k); block(R, door, foot(door - u * .6) - .4, 1.4 * k, y - foot(door - u * .6) + .4, .5, '#a9a093'); // one step, as deep as a foot, where the pavement falls away under the door
          const down = m - u * (W / 2 - 1.1), g = foot(down); if (y - g > 1.05) { block(D, down, g + .28, 1.15, .62, .19, trim); glass(down, g + .34, 1, .5, .2); for (const e of [-.25, 0, .25]) block(D, down + e, g + .34, .03, .5, .23, '#2b2f33'); } // a cellar window
          for (const s of [b.s0 + .12, b.s1 - .12]) block(R, s, Math.min(y, foot(s)) - .5, .24, UP - Math.min(y, foot(s)) + .5, .22, trim); // piers between the bays hide the steps
          if (y < -.05) { const gap = -y; block(R, m, y + UP, W, gap, .13, wall); block(R, m, y + UP, W, .12, .24, trim); if (gap > .8) for (let q = 0; q < 4; q++) glass(b.s0 + (q + .5) * W / 4, y + UP + .24, W / 4 - .3, gap - .36, .15); } // taller inside: a row of small windows above the sign
          if (shade) this.awning(X(m - u * .72 * k, .16), Z(m - u * .72 * k, .16), nx, nz, 4.4 * k, cloth, y + 3.12);
        } else {
          block(R, m, least - .6, W, UP - least + .6, .02, wall); const a = m - u * W * .24, e = m + u * W * .25, gate = this.pick(['#e6e1d4', '#7a5a3e', '#4d5f58', '#8a4a3a']);
          // Garage at the downhill side
          const gw = Math.min(2.7, W * .44), gy = foot(a + u * gw / 2) + .02, gl = foot(a - u * gw / 2); block(R, a, gl - .4, gw + .3, gy - gl + .4, .4, '#a9a093'); block(R, a, gy, gw + .4, 2.62, .08, trim); block(R, a, gy, gw, 2.35, .1, gate); for (let q = 0; q < 4; q++) block(D, a, gy + .1 + q * .57, gw - .25, .47, .13, C(gate).multiplyScalar(1.12).getStyle());
          // Front door or window at the uphill side
          const ey = foot(e + u * .65), el = foot(e - u * .65), home = i % 2 === (F.bays.length > 1 && u > 0 ? (F.bays.length - 1) % 2 : 0); let over = ey + 2.9;
          if (home) { const sill = ey + .36; for (let q = 0; q < 2; q++) block(R, e, el - .4, 1.7, ey + .18 * (q + 1) - el + .4, .62 - q * .3, '#a9a093'); block(R, e, sill, 1.5, 2.45, .1, trim); block(D, e, sill, 1.05, 2.1, .13, this.pick(['#a8452f', '#27466e', '#1f6f5c', '#7a2f4a', '#3b3f43'])); block(D, e, sill + 1.2, .6, .7, .15, '#1b2c36'); block(R, e, sill + 2.45, 1.9, .16, .75, trim); over = sill + 2.7; }
          else this.sash(X(e, .02), ey + .95, Z(e, .02), nx, nz, 1.5, 1.6, trim);
          for (const [s, t] of [[a, gy + 2.8], [e, over]]) for (let q = t + .35; q + 1.5 < UP - .35; q += 2.9) this.sash(X(s, .02), q, Z(s, .02), nx, nz, 1.4, 1.35, trim); // a hillside house has more floors at its low end
          block(R, m, UP - .22, W, .22, .16, trim);
        }
      });
    }
    // Signs, if there is a shop to go with them
    for (const F of o.faces) { const b = F.bays.filter(q => q.shop); if (!b.length) continue; const [nx, nz] = F.n, q = b[(r() * b.length) | 0], s = (q.s0 + q.s1) / 2; if (r() < .3) this.shopSign(nx * (F.off + .12) + nz * s, nz * (F.off + .12) - nx * s, nx, nz, 4.75, 4.6 + r()); if (r() < .4) { const e = (F.len / 2 - .4) * (r() < .5 ? 1 : -1); this.blade(nx * (F.off + .02) + nz * e, 4.9, nz * (F.off + .02) - nx * e, nx, nz, 4.4 + r() * 2.4); } }
  },
};
