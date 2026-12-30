// After a crash the edge of the screen cracks for a moment, like a phone that was dropped on one corner. The middle always stays clear.
// This is only a hint and leaves nothing behind; the lasting damage is on the car itself, see glass.js.
// Drawn by the graphics card on top of the finished picture; a separate page layer would make the browser stall at the moment of the crash.
import * as THREE from '../lib/three.js';
import { SCREEN } from './tuning.js';
const hard = ([a, b], k) => a + (b - a) * Math.max(0, k - SCREEN.from) / (1 - SCREEN.from);
const BAND = .115; // cracks stay this close to the edge, as a part of the shorter side of the screen
// Everything is measured from the corner that broke: side says which one it is
const VERT = `attribute vec4 seg; attribute vec3 info; attribute vec2 corner; uniform vec2 res, side; uniform float px; varying vec3 c; varying float far;
void main(){ float S=min(res.x,res.y); vec2 a=seg.xy*S, b=seg.zw*S, d=normalize(b-a+1e-5), n=vec2(-d.y,d.x); c=vec3(corner.y,info.z,info.y); far=info.x;
  vec2 p=(corner.x<0.?a:b)+d*corner.x*.3*px+n*corner.y*(info.y*.8+.7)*px; p=mix(p,res-p,side); gl_Position=vec4(p.x/res.x*2.-1.,1.-p.y/res.y*2.,0.,1.); }`;
const FRAG = `uniform float fade, reach; varying vec3 c; varying float far;
void main(){ float e=1.-smoothstep(.3,1.,abs(c.x)), on=smoothstep(reach,reach*.72,far); gl_FragColor=vec4(mix(vec3(.05,.07,.09),vec3(.86,.92,.95),step(.42,c.y)),e*on*fade*(.4+.6*c.y)*(.35+.65*c.z)); }`;

function pattern() {
  const R = Math.random, seg = [], info = [], corner = [], idx = [], line = (x, y, u, v, d, w, g) => { const n = info.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { seg.push(x, y, u, v); info.push(d, w, g); corner.push(a, b); } idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); };
  // Runs along one edge (flip: down the side instead), drifting in and out of the band, with short splits that end at the edge
  const run = (flip, x, y, len, w) => {
    const put = (a, b, c, d, ...r) => flip ? line(b, a, d, c, ...r) : line(a, b, c, d, ...r); let d = Math.hypot(x, y), g = R(), to = BAND * (.2 + R() * .7); while (d < len) {
      const s = .016 + R() * .04, k = R() < .22 ? (R() - .5) * .05 : 0, qx = x + s, qy = Math.max(.002, Math.min(BAND, y + (to - y) * .16 + (R() - .5) * .006 + k)); if (R() < .3) g = R(); if (R() < .16) to = BAND * (.1 + R() * .85); const thin = w * (1 - .65 * d / len); put(x, y, qx, qy, d, thin, g); d += s; x = qx; y = qy;
      if (R() < .32) { let u = x, v = y, a = R() < .75 ? -(.5 + R() * .7) : .35 + R() * .3, h = R(); for (let i = 0, m = 2 + R() * 4; i < m && v > 0; i++) { const l = .01 + R() * .018, p = u + Math.cos(a) * l, q = Math.min(BAND, v + Math.sin(a) * l); put(u, v, p, q, d + i * .012, thin * .6, h); u = p; v = q; a += (R() - .5) * .4; } }
    }
  };
  for (const flip of [false, true]) { const L = flip ? .5 + R() * .2 : .75 + R() * .3; run(flip, .012, .02 + R() * .02, L, 1); run(flip, .03, .055 + R() * .03, L * (.45 + R() * .3), .85); run(flip, .02, .005 + R() * .01, L * (.4 + R() * .3), .7); run(flip, .05, .08 + R() * .02, L * (.25 + R() * .25), .7); }
  for (let i = 0; i < 16; i++) { let a = R() * 1.57, x = .02 + R() * .015, y = .02 + R() * .015, d = 0; const g = R(); for (let k = 0, m = 2 + R() * 3; k < m; k++) { const s = .008 + R() * .014, u = x + Math.cos(a) * s, v = y + Math.sin(a) * s; line(x, y, u, v, d, .7, g); d += s; x = u; y = v; a += (R() - .5) * .6; } } // the corner itself
  const G = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); G.setAttribute('position', F(new Array(info.length).fill(0), 3)); G.setAttribute('seg', F(seg, 4)); G.setAttribute('info', F(info, 3)); G.setAttribute('corner', F(corner, 2)); G.setIndex(idx); return G;
}

export class Cracks {
  constructor(calm) {
    this.calm = calm; this.set = [0, 1, 2, 3].map(pattern); this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.res = new THREE.Vector2(); this.k = this.hold = 0; this.level = .002; // one rehearsal too faint to see, to get the shader ready
    this.u = { res: { value: this.res }, side: { value: new THREE.Vector2() }, px: { value: 1 }, fade: { value: 0 }, reach: { value: 1 } }; this.mesh = new THREE.Mesh(this.set[0], new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, uniforms: this.u })); this.mesh.frustumCulled = false; this.scene.add(this.mesh);
  }
  // x: where the blow was, -1 left to 1 right; k: how hard, 0 to 1. More blows while it still shows only make it last and reach a little further: it never flashes twice.
  hit(x, k) {
    if (k < SCREEN.from) return;
    if (this.level > .2 || this.level > .03 && this.hold > 0) this.k = Math.min(1, Math.max(this.k, k) + Math.min(this.k, k) * .15); else { this.k = k; this.on = 0; if (this.level < .03) { this.mesh.geometry = this.set[Math.random() * this.set.length | 0]; this.u.side.value.set(x + (Math.random() - .5) * .6 > 0 ? 1 : 0, Math.random() < .35 ? 1 : 0); this.u.reach.value = hard(SCREEN.reach, k) * .7; } } // nearly gone counts as gone, but the same cracks come back rather than jump to another corner
    this.hold = Math.max(this.hold, Math.min(hard(SCREEN.hold, this.k), SCREEN.most - (this.on || 0))); // rapid crashes can't keep it up for ever
  }
  clear() { this.hold = this.level = 0; }
  frame(dt, renderer) {
    if (this.level < .001 && this.hold <= 0) return; const up = this.hold > 0; this.hold -= dt; this.on = (this.on || 0) + dt; const u = this.u;
    this.level = up ? Math.min(1, this.level + dt / .07) : this.level - Math.max(this.level * dt * SCREEN.fade, dt * .25); if (this.level <= .001) { this.level = 0; return; }
    u.reach.value += (hard(SCREEN.reach, this.k) - u.reach.value) * Math.min(1, dt * 5); renderer.getDrawingBufferSize(this.res); u.px.value = Math.max(1, this.res.x / innerWidth); u.fade.value = this.level * hard(SCREEN.strength, this.k);
    const auto = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(null); renderer.render(this.scene, this.cam); renderer.autoClear = auto;
  }
}
