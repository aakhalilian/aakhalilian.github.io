// Broken car windows. The fracture patterns are worked out once, while the city loads, and every damaged car shares them.
// Each point of a crack knows how badly the window must be hurt before it shows, so more damage makes the same cracks grow.
import * as THREE from '../lib/three.js';
const W = 512, H = 256, REACH = 14; // one pattern in pixels, and how far from a crack its distance is known
const dice = s => () => (s = s * 16807 % 2147483647) / 2147483647;
// Where each pattern starts, on a window two wide and one high: two near a corner, two low along an edge
const FROM = [[.13, .12], [.09, .2], [.52, .06], [.3, .07]];

// Lines of one pattern: x, y, x, y, when it shows (start, end), thickness, how it catches the light
function fracture([ox, oy], seed) {
  const R = dice(seed), L = [], corner = ox < .2;
  // One crack: it wanders, kinks now and then, leans away from the middle of the window and sometimes splits
  const crack = (x, y, a, len, from, w, deep, path) => {
    const lean = (a < .75 ? -1 : 1) * (.05 + R() * .18) * (deep ? .3 : 1); let d = 0, gleam = R(); const at = q => from + (1 - from) * .92 * Math.pow(q / len, 1.25);
    while (d < len) {
      const s = Math.min(len - d + .001, .018 + R() * .04 + d * .03); a += lean * s + (R() - .5) * .07 + (R() < .2 ? (R() - .5) * .75 : 0); const qx = x + Math.cos(a) * s, qy = y + Math.sin(a) * s, thin = w * (1 - .7 * d / len); gleam = R() < .3 ? R() : gleam;
      L.push([x, y, qx, qy, at(d), at(d + s), thin, gleam]); d += s; x = qx; y = qy; path?.push([x, y, d, at(d)]); if (x < -.05 || y < -.05 || x > 2.05 || y > 1.05) return;
      if (deep < 2 && d > .05 && R() < (deep ? .05 : .15)) crack(x, y, a + (R() < .5 ? -1 : 1) * (.2 + R() * .5), (len - d) * (.15 + R() * .45) + .03, Math.min(.95, at(d) + .04 + R() * .16), thin * .6, deep + 1);
    }
  };
  // Direction, length and the damage at which it starts. A few run along the edges, fewer cross the glass.
  const main = (corner ? [[.04, 1.5, .02], [1.5, .95, .02], [.36, .78, .03], [.95, .5, .05], [.62, 1.15, .34], [.17, .85, .45], [1.22, .62, .26]] : [[.1, 1.25, .02], [3.02, .7, .02], [.55, .75, .03], [2.1, .55, .05], [1.35, .42, .24], [.3, 1.1, .4], [2.6, .6, .32]]).map(([a, l, s]) => [a + (R() - .5) * .24, l * (.8 + R() * .4), s]).sort((p, q) => p[0] - q[0]);
  const paths = main.map(([a, l, s]) => { const p = []; crack(ox + Math.cos(a) * .012, oy + Math.sin(a) * .012, a, l, s, 1, 0, p); return p; });
  for (let i = 0; i < 14; i++) crack(ox, oy, R() * 6.28, .05 + R() * .1, R() * R() * .4, .5, 2); // splinters round the blow
  // Uneven pieces between neighbouring cracks, only close to the blow
  for (const [r, odds] of [[.035, .9], [.06, .85], [.095, .75], [.14, .65], [.2, .5], [.28, .4], [.38, .25]]) for (let i = 0; i + 1 < paths.length; i++) {
    if (R() > odds * (corner ? 1 : .42)) continue; const pick = p => p.find(q => q[2] >= r * (.7 + R() * .6)), p = pick(paths[i]), q = pick(paths[i + 1]); if (!p || !q) continue; const k = .3 + R() * .4, mx = p[0] + (q[0] - p[0]) * k + (R() - .5) * r * .35, my = p[1] + (q[1] - p[1]) * k + (R() - .5) * r * .35, t = Math.min(.97, Math.max(p[3], q[3]) + .03 + R() * .14), g = R();
    L.push([p[0], p[1], mx, my, t, t, .6, g], [mx, my, q[0], q[1], t, t, .55, 1 - g]);
  }
  // Very heavy damage gives way at the far edge as well
  for (const [a, l] of [[3.25, .75], [3.72, .34], [4.5, .5]]) crack(1.86, .95, a + (R() - .5) * .35, l * (.7 + R() * .6), .58 + R() * .2, .8, 0);
  return L;
}
let tex;
export function glassTexture() {
  if (tex) return tex; const D = new Uint8Array(W * H * 4 * 4).fill(255);
  FROM.forEach((o, v) => {
    const X0 = v % 2 * W, Y0 = (v >> 1) * H, near = new Float32Array(W * H).fill(REACH + 4);
    for (const [ax, ay, bx, by, t0, t1, w, g] of fracture(o, 90 + v * 37)) {
      const x0 = ax * H, y0 = ay * H, dx = bx * H - x0, dy = by * H - y0, l = dx * dx + dy * dy || 1e-6;
      for (let y = Math.max(0, Math.floor(Math.min(y0, y0 + dy) - REACH)); y < Math.min(H, Math.max(y0, y0 + dy) + REACH); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x0 + dx) - REACH)); x < Math.min(W, Math.max(x0, x0 + dx) + REACH); x++) {
        const k = Math.max(0, Math.min(1, ((x + .5 - x0) * dx + (y + .5 - y0) * dy) / l)), d = Math.hypot(x + .5 - x0 - dx * k, y + .5 - y0 - dy * k), t = t0 + (t1 - t0) * k, i = y * W + x; if (d >= REACH || d + t * 4 >= near[i]) continue; near[i] = d + t * 4; // where two run side by side, the earlier one counts
        D.set([d / REACH * 255, Math.min(254, t * 255), w * 255, g * 255], ((Y0 + y) * W * 2 + X0 + x) * 4);
      }
    }
  });
  tex = new THREE.DataTexture(D, W * 2, H * 2); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; return tex;
}

// Tells the corners of a car's windows where they are (above the bonnet, seen(y, z)): x and y on the window, and which one (1 windscreen, 2 rear, 3 and 4 the sides)
export function mapPanes(g, seen, was) {
  const P = g.attributes.position.array, n = P.length / 9, out = new Float32Array(P.length), face = new Uint8Array(n), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), box = [0, 1, 2, 3, 4].map(() => ({ y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9, low: 0, high: 0 }));
  for (let i = 0; i < n; i++) { a.fromArray(P, i * 9); b.fromArray(P, i * 9 + 3).sub(a); c.fromArray(P, i * 9 + 6).sub(a); b.cross(c).normalize(); const f = face[i] = Math.abs(b.x) > .5 && Math.abs(b.x) > Math.abs(b.z) ? b.x < 0 ? 3 : 4 : Math.abs(b.z) > .12 ? b.z > 0 ? 1 : 2 : 0, q = box[f]; for (let k = 0; k < 3; k++) { const y = P[i * 9 + k * 3 + 1], z = P[i * 9 + k * 3 + 2]; if (f > 2 || seen(y, z)) q.y0 = Math.min(q.y0, y); q.y1 = Math.max(q.y1, y); q.z0 = Math.min(q.z0, z); q.z1 = Math.max(q.z1, z); } }
  if (was) was.forEach((q, i) => Object.assign(box[i], q)); // the light versions of a car crack in the same places
  const each = f => { for (let i = 0; i < n; i++) if (face[i]) for (let k = 0; k < 3; k++) { const o = i * 9 + k * 3, q = box[face[i]]; f(o, q, face[i], (P[o + 1] - q.y0) / (q.y1 - q.y0 || 1)); } };
  if (!was) each((o, q, f, v) => { const x = Math.abs(P[o]); if (v < .4) q.low = Math.max(q.low, x); if (v > .6) q.high = Math.max(q.high, x); });
  each((o, q, f, v) => { const half = q.low + (q.high - q.low) * v || 1; out[o] = f < 3 ? P[o] / half * .5 + .5 : (q.z1 - P[o + 2]) / Math.min(q.z1 - q.z0, (q.y1 - q.y0) * 3.4); out[o + 1] = v; out[o + 2] = f; });
  g.setAttribute('pane', new THREE.BufferAttribute(out, 3)); g.box = box; return g;
}

// A blow against the windows. at: where on the car, across and along, -1 to 1; a: where it came from; k: how hard, 0 to 1.
// The first blow decides where a window breaks and how; every later one adds to it. Each value is pattern + damage (0 to .98).
export function breakGlass(glass, across, along, a, k) {
  const G = glass || [0, 0, 0, 0], way = [[0, 1], [0, -1], [-1, 0], [1, 0]]; way.forEach(([x, z], i) => {
    const hard = k * (.5 + .5 * Math.max(0, x * Math.sin(a) + z * Math.cos(a))) * (i > 1 ? .8 : 1); if (hard < .06) return;
    const had = G[i] % 1, id = had ? Math.floor(G[i]) : (((i < 2 ? across : -along) + (Math.random() - .5) * .5 > 0 ? 1 : 0) + (Math.random() < .3 ? 2 : 0) + 4 * (Math.random() * 4 | 0)); G[i] = id + Math.min(.98, Math.hypot(had, hard) + .02);
  }); return G;
}

export const GLASS_V = '\nattribute vec3 pane; attribute vec4 glass; varying vec3 vPane; flat varying vec4 vGlass;', GLASS_M = '\nvPane=pane; vGlass=glass;';
// How much light a crack throws back (x), how dark its edge is (y), and crushed glass where it was hit (z)
export const GLASS_F = `
varying vec3 vPane; flat varying vec4 vGlass; uniform sampler2D uGlass;
vec3 broken(vec2 fw, vec3 eye){
  float f=vPane.z, g=f<.5?0.:f<1.5?vGlass.x:f<2.5?vGlass.y:f<3.5?vGlass.z:vGlass.w, lv=fract(g), id=floor(g); if(lv<.02) return vec3(0.);
  vec2 p=vPane.xy; if(mod(id,2.)>.5) p.x=1.-p.x; if(mod(floor(id*.5),2.)>.5) p.y=1.-p.y; if(p.x<.002||p.y<.004||p.x>.998||p.y>.996) return vec3(0.);
  float n=floor(id*.25), px=max(length(fw*vec2(2.,1.))*.7,.0006); vec2 cell=vec2(mod(n,2.),floor(n*.5)); vec4 t=texture2D(uGlass,(cell+clamp(p,vec2(.002,.004),vec2(.998,.996)))*.5), u=texture2D(uGlass,(cell+clamp(p+vec2(.0035,-.009),vec2(.002,.004),vec2(.998,.996)))*.5);
  float w=.0007+.0026*t.b*(.6+.4*lv), show=smoothstep(lv+.012,lv-.012,t.g), line=(1.-smoothstep(w*.5,w+px,t.r*${(REACH / H).toFixed(5)}))*show*min(1.,.35+w*2./px), edge=(1.-smoothstep(w*.5,w*1.6+px,u.r*${(REACH / H).toFixed(5)}))*smoothstep(lv+.012,lv-.012,u.g)*min(1.,.3+w*2./px);
  float glint=.5+.5*sin(t.a*31.+eye.x*7.+eye.y*5.); vec2 o=n<.5?vec2(${FROM[0].join()}):n<1.5?vec2(${FROM[1].join()}):n<2.5?vec2(${FROM[2].join()}):vec2(${FROM[3].join()}), q=p*vec2(2.,1.)-o; float r=length(q*vec2(.85,1.)), big=.03+.085*lv, crush=smoothstep(big,big*.25,r+.02*wob(q*46.));
  return vec3(line*(.12+.2*t.b+.62*glint*glint*t.a),edge*(1.-line),crush*(.22+.6*smoothstep(.16,.02,edges(q*46.))*(.4+.6*glint)));
}`;
