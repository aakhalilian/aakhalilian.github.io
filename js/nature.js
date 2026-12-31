// The Greenfield: hills, a dirt track, a windmill, and grass and wildflowers that grow around you.
import * as THREE from '../lib/three.js';
import { rng } from './textures.js';

/* ---------- shape of the land ---------- */
const S = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const trackX = z => -216 - 62 * S(-290, -400, z) + 15 * Math.sin((z + 262) * .048) * S(-262, -300, z) + 60 * S(-430, -540, z);
export const TRACK_GLSL = `float ss(float a,float b,float v){float t=clamp((v-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
float trackX(float z){return -216.-62.*ss(-290.,-400.,z)+15.*sin((z+262.)*.048)*ss(-262.,-300.,z)+60.*ss(-430.,-540.,z);}`;
export const MILL = { x: -252, z: -418 };
function wild(x, z) {
  const side = 560 - 130 * (1 - S(-276, -400, z)), n = Math.sin(x * .017 + 1) * .5 + Math.sin(x * .039 + z * .027) * .27 + Math.sin(z * .041 + x * .011) * .3 + Math.sin(x * .09 + z * .07) * .05;
  const rise = S(-286, -480, z), edge = S(side, side - 180, Math.abs(x + 40)) * S(-900, -760, z), far = S(-520, -690, z); // the shore curves in towards the city, and far out the mountains come down to the sea
  return (rise * (52 + n * 17) + far * (70 + 46 * Math.sin(x * .013 + 2) + 20 * Math.sin(x * .037))) * edge - (1 - edge) * 6;
}
function shaped(x, z) {
  let h = wild(x, z); const c = trackX(z), d = Math.abs(x - c); if (z > -575 && d < 16) h += (wild(c, z) - h) * S(16, 4, d);
  const m = Math.hypot(x - MILL.x, z - MILL.z); if (m < 24) h += (wild(MILL.x, MILL.z) - h) * S(24, 9, m); return h;
}
// The middle of the canal. West of it is Upstream Harbor, east of it the city and these hills, which leave it room to flow
export const stream = z => z > -274 ? -394 : -394 - 212 * S(-268, -470, z) - 24 * S(-470, -640, z);
const bank = (x, z) => Math.max(-4.5, -4.5 + (x - stream(z) - 11) * .5);
const G = 6, GX = -700, GZ = -904, NX = 221, NZ = 106, grid = new Float32Array(NX * NZ); // same grid for the mesh, the physics and the grass
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = GX + i * G, z = GZ + j * G; grid[j * NX + i] = z > -660 ? Math.min(shaped(x, z), bank(x, z)) : shaped(x, z); }
export function hillHeight(x, z) {
  const u = Math.max(0, Math.min(NX - 1.001, (x - GX) / G)), v = Math.max(0, Math.min(NZ - 1.001, (z - GZ) / G)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i;
  const p = grid[k], q = grid[k + 1], r = grid[k + NX], s = grid[k + NX + 1]; return a + b < 1 ? p + (q - p) * a + (r - p) * b : s + (r - s) * (1 - a) + (q - s) * (1 - b); // matches the mesh triangles
}
export function hillMesh() {
  const pos = [], idx = []; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) pos.push(GX + i * G, grid[j * NX + i], GZ + j * G);
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const k = j * NX + i, x = GX + i * G, z = GZ + j * G; if (x >= 110 && z >= -610 || Math.max(grid[k], grid[k + 1], grid[k + NX], grid[k + NX + 1]) < -3.5) continue; /* the estates have their own ground, see land.js; the sea hides the rest */ idx.push(k, k + NX, k + 1, k + 1, k + NX, k + NX + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const MEADOW = `{
  float a=fbm(vWP.xz*.035), b=fbm(vWP.xz*.4), dry=smoothstep(.42,.72,a);
  vec3 grass=mix(vec3(.13,.31,.045),vec3(.34,.47,.075),dry)*(.78+.5*b); grass=mix(grass,vec3(.46,.52,.12),smoothstep(.62,.8,b)*.4);
  float rock=smoothstep(.80,.66,vWN.y); grass=mix(grass,vec3(.30,.33,.22),rock*(vWP.x>110.?.12:.6));
  if(vWP.z<-262.&&vWP.z>-585.){ float d=vWP.x-trackX(vWP.z), e=abs(d)+(b-.5)*1.5; vec3 dirt=mix(vec3(.44,.31,.19),vec3(.62,.49,.34),fbm(vWP.xz*1.3)); dirt=mix(dirt,vec3(.72,.66,.56),smoothstep(.76,.80,vnoise(vWP.xz*4.2))*.55);
    float rut=smoothstep(3.6,2.9,e)*mix(1.,smoothstep(.35,.85,e),.85); grass=mix(grass,dirt,rut); }
  if(abs(vWP.x)>338.||vWP.z<-600.){ float beach=1.-smoothstep(-.1,.85,vWP.y+(b-.5)*.9); if(vWP.x>300.&&vWP.z<-197.) beach*=smoothstep(352.,357.,vWP.x); if(vWP.x>343.&&(vWP.z>-185.||vWP.x>648.)) beach=0.; vec3 sand=mix(vec3(.62,.51,.33),vec3(.50,.40,.26),b); sand=mix(sand,sand*vec3(.62,.62,.68),1.-smoothstep(-1.45,-1.1,vWP.y)); grass=mix(grass,sand,beach); } // the shore: grass thins out into sand
  diffuseColor.rgb=grass; }`;

/* ---------- where things grow ---------- */
const MW = 820, MH = 526, MX = -960, MZ = -700, MS = 2;
export function growMap(ground, avoid) { // R height, G how much grows there
  const d = new Float32Array(MW * MH * 4); let o = 0;
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
    const x = MX + (i + .5) * MS, z = MZ + (j + .5) * MS; let m = 0;
    if (z < -262 && z > -640) m = S(3.2, 5.4, Math.abs(x - trackX(z))) * (Math.hypot(x - MILL.x, z - MILL.z) < 7 ? 0 : 1) * (z > -286 ? S(-262, -266, z) : 1);
    else if (x < -302 && x > -342 && z < 256) m = 1;
    else if (Math.abs(x + 36) < 24 && Math.abs(z - 72) < 24) { const r = Math.hypot(x + 36, z - 72); m = r > 15.6 && Math.abs(x + 36) > 2.4 && Math.abs(z - 72) > 2.4 ? 1 : 0; }
    if (m && avoid(x, z)) m = 0; const h = m ? ground(x, z) : -50; d[o++] = h; d[o++] = h < -1 ? 0 : m; d[o++] = 0; d[o++] = 1;
  }
  const t = new THREE.DataTexture(d, MW, MH, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

const HEAD = `attribute vec4 seed; uniform sampler2D uMap; uniform vec3 uEye; uniform float uTime,uWind,uSpan; varying vec3 vTint; varying float vUp;
  vec4 plot(vec2 s){ vec2 p=mod(s*uSpan-uEye.xz,uSpan)-uSpan*.5+uEye.xz; vec4 m=texture2D(uMap,(p-vec2(${MX}.,${MZ}.))/vec2(${MW * MS}.,${MH * MS}.)); return vec4(p,m.rg); }
  float gh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}`;
const TILES = 6, CELL = 8; // the patch of meadow around you is drawn in squares, and only those that grow something and are in view
export class Meadow {
  constructor(scene, map, U, { blades = 52000, flowers = 9000, span = 104 } = {}) {
    this.u = { uMap: { value: map }, uEye: { value: new THREE.Vector3() }, uTime: U.uTime, uWind: U.uWind, uSnow: U.uSnow, uSpan: { value: span } }; const r = rng(6); this.span = span; this.squares = []; this.chart(map.image.data);
    const make = (geo, n, body, frag, cast) => {
      const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; geo.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from(geo.attributes.position.array, (_, i) => i % 3 === 1 ? 1 : 0), 3)); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
      const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 });
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);').replace('#include <begin_vertex>', `vec3 transformed=position; vec4 pl=plot(seed.xy); float far=length(pl.xy-uEye.xz)/uSpan*2.; ${body}`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint; varying float vUp; uniform float uSnow;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;').replace('#include <color_fragment>', frag);
      };
      m.customProgramCacheKey = () => 'meadow' + frag.length; const all = new THREE.Group(), each = Math.round(n / TILES / TILES); scene.add(all); (this.parts ||= []).push(all);
      for (let i = 0; i < TILES; i++) for (let j = 0; j < TILES; j++) {
        const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); const a = new Float32Array(each * 4); for (let k = 0; k < a.length; k += 4) a.set([(i + r()) / TILES, (j + r()) / TILES, r(), r()], k); q.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4)); q.instanceCount = each;
        const mesh = new THREE.Mesh(q, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = cast; all.add(mesh); this.squares.push({ mesh, i, j, each, all });
      } return all;
    };
    // A tuft: five curved blades
    const p = [], idx = []; for (let b = 0; b < 5; b++) { const a = b * 2.4 + r(), dx = Math.cos(a), dz = Math.sin(a), ox = (r() - .5) * .42, oz = (r() - .5) * .42, h = .62 + r() * .5, k = p.length / 3, w = .026; for (const [t, q] of [[0, 1], [.5, .8], [1, 0]]) { const lean = t * t * .3; for (const s of q ? [-1, 1] : [0]) p.push(ox + dx * lean - dz * w * q * s, h * t, oz + dz * lean + dx * w * q * s); } idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); }
    const tuft = new THREE.BufferGeometry(); tuft.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); tuft.setIndex(idx);
    const sway = 'float w=uTime*1.6+pl.x*.22+pl.y*.17; vec2 gust=vec2(sin(w)+.5*sin(w*2.3),cos(w*.8)*.6)*(.05+.13*uWind);';
    this.grass = make(tuft, blades, `float grow=step(seed.z,pl.w)*smoothstep(1.,.72,far)*(.55+.75*seed.w); float patchy=gn(pl.xy*.06); vUp=position.y; ${sway}
      transformed*=vec3(1.15,.62+.5*patchy,1.15)*grow; transformed.xz+=gust*position.y*position.y*grow; transformed+=vec3(pl.x,pl.z-.06,pl.y);
      vTint=mix(mix(vec3(.20,.42,.06),vec3(.50,.62,.11),smoothstep(.3,.75,patchy)),vec3(.66,.70,.20),seed.z*seed.z*.5);`, 'diffuseColor.rgb=mix(vTint*vec3(.34,.42,.42),vTint*1.18,smoothstep(.0,.8,vUp)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.9,.96),uSnow*smoothstep(.2,.9,vUp)*.8);', false);
    // A flower: stem plus a cupped ring of petals
    const f = [], fi = []; const quad = (...v) => { const k = f.length / 3; v.forEach(q => f.push(...q)); fi.push(k, k + 1, k + 2, k, k + 2, k + 3); }; quad([-.008, 0, 0], [.008, 0, 0], [.008, 1, 0], [-.008, 1, 0]);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, c = Math.cos(a), s = Math.sin(a), q = (R, w, y) => [c * R - s * w, y, s * R + c * w]; quad(q(.02, 0, 1), q(.085, -.042, 1.028), q(.15, 0, 1.02), q(.085, .042, 1.028)); } for (let i = 0; i < 2; i++) { const a = i * 1.571, c = Math.cos(a) * .036, s = Math.sin(a) * .036; quad([-c - s, 1.04, -s + c], [c - s, 1.04, s + c], [c + s, 1.04, s - c], [-c + s, 1.04, -s - c]); }
    const fl = new THREE.BufferGeometry(); fl.setAttribute('position', new THREE.Float32BufferAttribute(f, 3)); fl.setIndex(fi);
    this.flowers = make(fl, flowers, `float bed=gn(pl.xy*.09+7.); float grow=step(.5,pl.w)*step(seed.z,bed*1.35-.12)*smoothstep(1.,.75,far); float hh=.42+.42*seed.w, sz=(.85+.8*fract(seed.w*7.3)); vUp=position.y>1.035?2.:position.y; ${sway}
      float ty=.5*sin(seed.x*90.), tx=.4; vec3 q=vec3(position.x,position.y-1.,position.z)*sz; if(position.y>=1.){q.yz=mat2(cos(tx),sin(tx),-sin(tx),cos(tx))*q.yz; q.xz=mat2(cos(seed.w*6.),sin(seed.w*6.),-sin(seed.w*6.),cos(seed.w*6.))*q.xz; transformed=vec3(q.x,hh+q.y,q.z);} else transformed.y=position.y*hh;
      transformed*=grow; transformed.xz+=gust*transformed.y*transformed.y*1.6; transformed+=vec3(pl.x,pl.z-.02,pl.y); float k=fract(seed.x*37.+floor(gn(pl.xy*.05)*3.)*.17);
      vTint=k<.44?vec3(.96,.96,.92):k<.62?vec3(1.,.74,.07):k<.76?vec3(.93,.24,.42):k<.86?vec3(.90,.10,.08):vec3(.22,.42,.95);`, 'diffuseColor.rgb=vUp>1.5?vec3(1.,.66,.05):(vUp>=.999?vTint:vec3(.17,.38,.07));', false);
  }
  // Where anything grows, and how high the ground is there, in squares of 16 metres
  chart(d) {
    const W = this.cw = Math.ceil(MW / CELL), H = this.ch = Math.ceil(MH / CELL); this.lo = new Float32Array(W * H).fill(1e9); this.hi = new Float32Array(W * H).fill(-1e9);
    for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) { const k = (j * MW + i) * 4; if (d[k + 1] <= 0) continue; for (const a of [(i - 1) / CELL | 0, (i + 1) / CELL | 0]) for (const b of [(j - 1) / CELL | 0, (j + 1) / CELL | 0]) { const c = Math.min(H - 1, b) * W + Math.min(W - 1, a); this.lo[c] = Math.min(this.lo[c], d[k]); this.hi[c] = Math.max(this.hi[c], d[k]); } }
  }
  shows(x0, x1, z0, z1, eye, sight) {
    const S = CELL * MS, clip = (v, n) => Math.max(0, Math.min(n - 1, Math.floor(v))); let lo = 1e9, hi = -1e9; if (Math.hypot(Math.max(x0 - eye.x, 0, eye.x - x1), Math.max(z0 - eye.z, 0, eye.z - z1)) > this.span / 2) return false;
    for (let a = clip((x0 - MX) / S, this.cw); a <= clip((x1 - MX) / S, this.cw); a++) for (let b = clip((z0 - MZ) / S, this.ch); b <= clip((z1 - MZ) / S, this.ch); b++) { const c = b * this.cw + a; lo = Math.min(lo, this.lo[c]); hi = Math.max(hi, this.hi[c]); }
    return hi >= lo && sight.sees((x0 + x1) / 2, (lo + hi) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0, hi - lo) / 2 + 2.5, false);
  }
  thin(grass, flowers) { for (const q of this.squares) q.mesh.geometry.instanceCount = Math.round(q.each * (q.all === this.grass ? grass : flowers)); }
  update(eye, sight) {
    this.u.uEye.value.copy(eye); this.grass.visible = this.flowers.visible = this.on !== false; const S = this.span, w = S / TILES, part = (n, e) => { const a = ((n * w - e) % S + S) % S, o = e - S / 2; return a + w > S ? [[a + o, S + o], [o, a + w - S + o]] : [[a + o, a + w + o]]; }; // a square can lie across the seam, half on each side of you
    for (const q of this.squares) { const X = part(q.i, eye.x), Z = part(q.j, eye.z); q.mesh.visible = q.mesh.geometry.instanceCount > 0 && X.some(([a, b]) => Z.some(([c, d]) => this.shows(a, b, c, d, eye, sight))); }
  }
}

/* ---------- leafy trees ---------- */
export function leafTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = rng(21);
  for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 46, v = 190 + r() * 65; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 13 + r() * 6, 6 + r() * 3, r() * 6.28, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function plainCrown() { // the same tree as three smooth balls, for machines without a graphics chip
  const pos = [], nor = [], uv = [], col = [], idx = [], c = new THREE.Color(), lo = new THREE.Color('#1f5a2c'), hi = new THREE.Color('#8fbf3f'); for (const [x, y, z, R] of [[0, 5.3, 0, 2.5], [1.5, 4.3, .5, 1.75], [-1.4, 4.4, -.4, 1.9]]) { const g = new THREE.IcosahedronGeometry(R, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getY(i), d = P.getZ(i); idx.push(pos.length / 3); pos.push(a + x, b * .88 + y, d + z); nor.push(a / R, b / R, d / R); uv.push(.5, .5); c.copy(lo).lerp(hi, S(2.6, 7.6, b * .88 + y) * .75 + .1); col.push(c.r, c.g, c.b); } }
  const g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); g.setIndex(idx); return g;
}
export function leafyCrown() { // cards scattered over a few overlapping balls, lit as if they were one soft mass
  const r = rng(33), pos = [], nor = [], uv = [], col = [], idx = [], balls = [[0, 5.2, 0, 2.3], [1.5, 4.3, .6, 1.6], [-1.4, 4.5, -.5, 1.75], [.3, 6.6, -.4, 1.6], [-.5, 4.0, 1.4, 1.4], [.6, 4.4, -1.6, 1.4]], c = new THREE.Color(), lo = new THREE.Color('#1f5a2c'), hi = new THREE.Color('#8fbf3f'), v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const [bx, by, bz, R] of balls) for (let i = 0; i < R * R * 9; i++) {
    const y = 1 - 2 * r(), t = r() * 6.283, q = Math.sqrt(1 - y * y); v.set(Math.cos(t) * q, y, Math.sin(t) * q); const k = R * (.72 + r() * .3), px = bx + v.x * k, py = by + v.y * k * .86, pz = bz + v.z * k, s = .62 + r() * .4;
    a.set(r() - .5, r() - .5, r() - .5).cross(v).normalize(); b.crossVectors(v, a).addScaledVector(v, (r() - .5) * .9).normalize(); const o = pos.length / 3, n = v.clone().add(new THREE.Vector3(px * .22, (py - 4.6) * .22 + .25, pz * .22)).normalize(); c.copy(lo).lerp(hi, S(2.6, 7.6, py) * .75 + r() * .3 - .05);
    for (const [x, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(px + (a.x * x + b.x * w) * s, py + (a.y * x + b.y * w) * s, pz + (a.z * x + b.z * w) * s); nor.push(n.x, n.y, n.z); uv.push(x * .5 + .5, w * .5 + .5); col.push(c.r, c.g, c.b); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
