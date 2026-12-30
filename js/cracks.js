// Cracks across the screen after a crash. They shoot out from the point of impact, hold for a moment, then close up again from the tips inwards.
// Drawn by the graphics card on top of the finished picture; a separate page layer would make the browser stall at the moment of the crash.
import * as THREE from '../lib/three.js';
const R = Math.random;
const VERT = `attribute vec4 seg; attribute vec4 info; attribute vec2 corner; uniform vec2 res, at; uniform float far, px, k; varying vec2 c; varying float kind;
void main(){ float S=max(res.x,res.y); kind=info.z; c=corner; vec2 p;
  if(kind>2.5) p=corner*S*far; else if(info.x>far){ gl_Position=vec4(9.,9.,9.,1.); return; }
  else if(kind>1.5) p=seg.xy*S;
  else { vec2 a=seg.xy*S, b=seg.zw*S, d=normalize(b-a+1e-5), n=vec2(-d.y,d.x); float w=(max(.6,((kind>.5?1.5:1.1)+k*1.4)*info.y)*.5+.6)*px; p=(corner.x<0.?a:b)+d*corner.x*.4*px+n*corner.y*w+(kind>.5?1.4*px:0.); }
  p+=at*res; gl_Position=vec4(p.x/res.x*2.-1.,1.-p.y/res.y*2.,0.,1.); }`;
const FRAG = `uniform float fade, k; varying vec2 c; varying float kind;
void main(){ vec4 o; if(kind>2.5) o=vec4(.92,.96,.98,(.22+k*.2)*max(0.,1.-length(c)/.32)); else if(kind>1.5) o=vec4(.94,.97,.99,.5); else { float e=1.-smoothstep(.45,1.,abs(c.y)); o=kind>.5?vec4(.03,.055,.08,.55*e):vec4(.94,.97,.99,.9*e); } gl_FragColor=vec4(o.rgb,o.a*fade); }`;
export class Cracks {
  constructor(calm) { this.calm = calm; this.all = []; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.res = new THREE.Vector2(); this.hit(.5, .5, 1); Object.assign(this.all[0], { faint: .004, hold: .5, heal: .5 }); } // one rehearsal too faint to see, to get the shader ready
  // x, y: 0 to 1 across the screen; k: how hard, 0 to 1
  hit(x, y, k) {
    const lines = [], rays = Math.round(6 + k * 13), reach = .09 + k * .75, turn = R() * 7, arms = [];
    for (let i = 0; i < rays; i++) {
      let a = turn + (i + (R() - .5) * .6) / rays * Math.PI * 2, d = .006, px = Math.cos(a) * d, py = Math.sin(a) * d; const end = reach * (.4 + R() * .75), arm = [[px, py, d]];
      const grow = (a, d, px, py, end, w, arm) => { while (d < end) { const s = .012 + R() * .035 + d * .08; a += (R() - .5) * .34; const qx = px + Math.cos(a) * s, qy = py + Math.sin(a) * s; lines.push([px, py, qx, qy, d, w * (1 - d / end * .75)]); d += s; px = qx; py = qy; arm?.push([px, py, d]); if (w > .6 && d > .04 && R() < .16 + k * .1) grow(a + (R() < .5 ? -1 : 1) * (.35 + R() * .5), d, px, py, d + (end - d) * (.25 + R() * .4), w * .55); } };
      grow(a, d, px, py, end, 1, arm); arms.push(arm);
    }
    for (let r = .016; r < reach * .5; r *= 1.5 + R() * .3) arms.forEach((arm, i) => { // broken rings between the rays
      const next = arms[(i + 1) % rays], at = l => l.find(q => q[2] >= r), p = at(arm), q = at(next); if (p && q && R() < .72 - r) lines.push([p[0], p[1], q[0], q[1], r, .5]);
    });
    const chips = Array.from({ length: Math.round(k * 26) }, () => { const a = R() * 7, d = R() * R() * reach * .3, s = .003 + R() * .012 * (.5 + k); return [Math.cos(a) * d, Math.sin(a) * d, s, R() * 7, d]; });
    // Glow, then dark edges, then bright cracks, then loose chips
    const seg = [], info = [], corner = [], idx = [], quad = (l, w, kind, d) => { const n = corner.length / 2; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { seg.push(...l); info.push(d, w, kind, 0); corner.push(a, b); } idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); };
    quad([0, 0, 0, 0], 0, 3, 0); for (const kind of [1, 0]) for (const l of lines) quad(l.slice(0, 4), l[5] > .66 ? 1 : l[5] > .36 ? .6 : .3, kind, l[4]);
    for (const [cx, cy, s, a, d] of chips) { const n = corner.length / 2; for (let i = 0; i < 3; i++) { seg.push(cx + Math.cos(a + i * 2.1) * s, cy + Math.sin(a + i * 1.8) * s, 0, 0); info.push(d, 1, 2, 0); corner.push(0, 0); } idx.push(n, n + 1, n + 2); }
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', F(new Array(corner.length / 2 * 3).fill(0), 3)); g.setAttribute('seg', F(seg, 4)); g.setAttribute('info', F(info, 4)); g.setAttribute('corner', F(corner, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, uniforms: { res: { value: this.res }, at: { value: new THREE.Vector2(x, y) }, far: { value: 0 }, px: { value: 1 }, k: { value: k }, fade: { value: 0 } } })); m.frustumCulled = false; this.scene.add(m);
    this.all.push({ m, reach: reach * 1.2, t: 0, hold: .5 + k * 1.3, heal: 1.2 + k * 2.6 }); if (this.all.length > 4) this.drop(this.all.shift());
  }
  drop(q) { this.scene.remove(q.m); q.m.geometry.dispose(); q.m.material.dispose(); }
  clear() { this.all.forEach(q => this.drop(q)); this.all = []; }
  frame(dt, renderer) {
    if (!this.all.length) return; this.all = this.all.filter(q => { q.t += dt; const on = q.t < q.hold + q.heal; if (!on) this.drop(q); return on; }); if (!this.all.length) return; renderer.getDrawingBufferSize(this.res);
    for (const q of this.all) { const u = q.m.material.uniforms, heal = Math.max(0, (q.t - q.hold) / q.heal); u.far.value = this.calm ? q.reach : q.reach * Math.min(1, q.t / .09) * (1 - heal * heal * (3 - 2 * heal)); u.px.value = this.res.x / innerWidth; u.fade.value = Math.min(1, (1 - heal) * (this.calm ? 1 : 2.2)) * (q.faint || 1); }
    const auto = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(null); renderer.render(this.scene, this.cam); renderer.autoClear = auto;
  }
}
