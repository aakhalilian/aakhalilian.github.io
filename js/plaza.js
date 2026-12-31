// Shell Script Plaza: the lawn where the last avenue meets the hills, with a big crab of polished steel on it.
// It thanks every AI agent that wrote the code a developer asked for. These are extra methods for World.
// The steel is a real mirror. The city is filmed from inside the crab, one of six directions at a time, and the surface shows that film.
import * as THREE from '../lib/three.js';
import { EDGES, FIELDS, KERB, on, street, hit, floor } from './land.js';
import { PAVED } from './world.js';

export const CRAB = { x: 321, z: -231, a: Math.atan2(-.8, .6), r: 15 }; // where it stands, which way it looks, and how big the paved circle is
const { x: CX, z: CZ, a: CA, r: R } = CRAB, SN = Math.sin(CA), CS = Math.cos(CA), W0 = 296, E0 = 352, N0 = -274.2, q = [0, 0, 0, 0, 0], ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const out = (l, f) => [CX + CS * l + SN * f, CZ - SN * l + CS * f]; // from the crab's own directions to the map: l to its left, f in front of it

/* ---------- the shape ---------- */
// How far a point is from the steel, below zero inside. The crab looks along +z. Everything melts together, so there is not one seam
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * h * k / 6; };
const block = (x, y, z, w, h, d, r) => { const a = Math.abs(x) - w + r, b = Math.abs(y) - h + r, c = Math.abs(z) - d + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r; };
export function steel(x, y, z) {
  const X = Math.abs(x), Z = Math.abs(z), u = X / 6, v = Math.abs(y - 6.9) / 4, w = Z / 3.5, k = ((u ** 7 + v ** 7) ** (2.7 / 7) + w ** 2.7) ** (1 / 2.7) || 1e-3;
  let d = Math.hypot(x, y - 6.9, z) * (1 - 1 / k); if (k < .05) d = -3;
  d = smin(d, block(X - 6.5, y - 5.9, z, 1.6, 1, 1.15, .42), .7); // the claws
  for (const l of [2.45, 4.5]) d = smin(d, block(X - l, y - 1.6, Z - 1.75, .56, 2.4, .62, .26), .8); // eight legs, as a crab should have
  return -smin(-d, Math.hypot(x / 1.7, (y - 2.5) / 2.3, z / 2.5) * 1.7 - 1.7, .7); // hollow underneath: stand in there and look up
}
const slope = (x, y, z, e = .06) => { const a = steel(x + e, y, z) - steel(x - e, y, z), b = steel(x, y + e, z) - steel(x, y - e, z), c = steel(x, y, z + e) - steel(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l, l / e / 2]; };
// Turn that into triangles: one corner in every little cube the surface runs through, then pull each corner exactly onto the surface
function cast(S = .25) {
  const x0 = -8.75, y0 = -.4, z0 = -4.25, nx = Math.ceil(17.5 / S) + 1, ny = Math.ceil(11.9 / S) + 1, nz = Math.ceil(8.5 / S) + 1, F = new Float32Array(nx * ny * nz), at = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[at(i, j, k)] = steel(x0 + i * S, y0 + j * S, z0 + k * S);
  const id = new Int32Array(F.length).fill(-1), P = [], N = [], A = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, x = 0, y = 0, z = 0; for (let e = 0; e < 12; e++) { const ax = e >> 2, u = e & 1, v = e >> 1 & 1, a = ax === 0 ? [0, u, v] : ax === 1 ? [u, 0, v] : [u, v, 0], b = [...a]; b[ax] = 1; const p = F[at(i + a[0], j + a[1], k + a[2])], w = F[at(i + b[0], j + b[1], k + b[2])]; if (p < 0 === w < 0) continue; const t = p / (p - w); n++; x += a[0] + (b[0] - a[0]) * t; y += a[1] + (b[1] - a[1]) * t; z += a[2] + (b[2] - a[2]) * t; }
    if (!n) continue; x = x0 + (i + x / n) * S; y = y0 + (j + y / n) * S; z = z0 + (k + z / n) * S; let g; for (let t = 0; t < 4; t++) { g = slope(x, y, z); const d = Math.max(-S, Math.min(S, steel(x, y, z) / Math.max(g[3], .3))); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; } g = slope(x, y, z);
    id[at(i, j, k)] = P.length / 3; P.push(x, y, z); N.push(g[0], g[1], g[2]); let o = 0; for (const d of [.4, 1, 2]) o += Math.max(0, 1 - Math.max(0, Math.min(steel(x + g[0] * d, y + g[1] * d, z + g[2] * d), y + g[1] * d)) / d) / 3; A.push(1 - o);
  }
  const quad = (a, b, c, d, flip) => { if (flip) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const f = F[at(i, j, k)] < 0;
    if (f !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !f);
    if (f !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !f);
    if (f !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !f); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('open', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I); return g;
}

/* ---------- the ground ---------- */
let bank = null, shore = null; // heights of the hillside, and the bend of Shoreline Drive
const hill = (x, z) => { if (!bank) return 0; const u = (Math.max(344, x) - bank.x0) / 2, v = (z - bank.z0) / 2, i = u | 0, j = v | 0, a = u - i, b = v - j, H = (p, r) => bank.h[r * bank.nx + p]; return (H(i, j) * (1 - a) + H(i + 1, j) * a) * (1 - b) + (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) * b; };
const road = x => { const k = Math.max(0, Math.min(shore.length - 2, (x - 288) | 0)); return shore[k] + (shore[k + 1] - shore[k]) * (x - 288 - k); };
const inLot = (x, z) => x >= (z < -260 ? 293 : W0) && x <= E0 && z >= N0 && z < road(x);
// Flat around the crab. Towards the hillside and up to the pavement of Shoreline Drive it rises to meet them
function lawn(x, z) { let y = KERB; if (x > 339) y = x < 346 ? Math.max(KERB + (hill(346, z) + .06 - KERB) * ease(339, 346, x), x > 344 ? hill(x, z) + .06 : 0) : hill(x, z) + .06; if (street(x, z, 11)) y += (hit.h + KERB - .01 - y) * (1 - ease(1.7, 9.5, hit.d)); return x > 344 ? Math.max(y, hill(x, z) + .05) : y; }

const VERT = 'attribute float open; varying vec3 vP,vN,vL; varying float vO; void main(){ vL=position; vO=open; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }';
const FRAG = `#include <clipping_planes_pars_fragment>
varying vec3 vP,vN,vL; varying float vO; uniform samplerCube tC; uniform vec3 uC,uFog; uniform float uFogD,uCoded,uNight,uBlink; uniform mat3 uTurn;
// What a ray from p meets: the plaza if it goes down, otherwise the city some way off
vec3 plain(vec3 c){ return mix(c,pow(c,vec3(2.2)),uCoded); }
vec3 film(vec3 p,vec3 r){ float t=r.y<-.002?min((uC.y-p.y-5.35)/r.y,75.):75.; return p+r*t-uC; }
void main(){
  gG=vec4(0.); vec3 N=normalize(vN), V=normalize(vP-cameraPosition), r=reflect(V,N); float f=pow(1.-max(dot(-V,N),0.),5.);
  vec3 c=plain(texture(tC,film(vP,r)).rgb), soft=plain(textureLod(tC,N,7.).rgb);
  // looking up from between the legs you see the belly, not the sky
  vec3 l=uTurn*r; float up=(3.2-vL.y)/max(l.y,.001); vec2 h=abs(vL.xz+l.xz*up); float belly=step(.001,l.y)*step(vL.y,3.)*smoothstep(5.8,5.,h.x)*smoothstep(3.4,2.8,h.y); if(belly>0.) c=mix(c,plain(texture(tC,film(vP+r*up,vec3(r.x,-r.y,r.z))).rgb)*vec3(.80,.52,.42),belly);
  vec3 tint=vec3(1.06,.70,.56), steel=c*mix(tint,vec3(1.),f)*.86+dot(soft,vec3(.3,.5,.2))*vec3(.95,.27,.12)*.42; // polished, with a breath of the crab's own colour
  steel+=uNight*vec3(1.,.40,.17)*.085*smoothstep(10.,0.,vL.y)*(1.-uCoded*.5); // lamps in the ground
  steel*=mix(.34,1.,smoothstep(0.,.85,vO));
  // two dark glass eyes. After sunset they light up, and now and then they blink
  vec2 e=vec2(abs(vL.x)-3.5,vL.y-7.9), b=vec2(.56,1.06*mix(1.,uBlink,uNight)); vec2 d=abs(e)-b+.12; float s=length(max(d,0.))+min(max(d.x,d.y),0.)-.12, w=fwidth(s)+.004, eye=step(0.,vL.z)*(1.-smoothstep(-w,w,s)), rim=step(0.,vL.z)*(1.-smoothstep(.05,.05+w*2.,abs(s-.03)));
  steel*=1.-.45*rim; vec3 glass=c*(.07+.6*f)+vec3(.006,.005,.006)+vec3(1.,.72,.45)*uNight*1.5*smoothstep(.1,-.5,s);
  c=mix(steel,glass,eye); if(uFogD>0.){ float z=length(vP-cameraPosition)*uFogD; c=mix(uFog,c,exp(-z*z)); }
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`;

export const Plaza = {
  plaza() {
    /* the land under it, measured before anything here covers it */
    const S = EDGES.find(e => e.a.key === '8,1' && e.b.key === 'k1'); shore = new Float32Array(70).fill(-180); for (let s = 0; s < 80; s += .25) { on(S, s, q); const k = Math.round(q[0] - 288); if (k >= 0 && k < 70) shore[k] = q[1]; }
    bank = FIELDS.estates;
    floor({ x0: 293, x1: E0, z0: N0, z1: -180, at: (x, z) => !inLot(x, z) || street(x, z) ? null : lawn(x, z) }); this.LOTS.push((x, z) => inLot(x, z)); PAVED.push((x, z) => inLot(x, z) && (Math.hypot(x - CX, z - CZ) < R || x < W0 + 3.4 || this.onPath(x, z)) ? 'hard' : null);
    const paths = this.paths = [], way = (x0, z0, x1, z1, w) => paths.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, l: Math.hypot(x1 - x0, z1 - z0), w, a: Math.atan2(x1 - x0, z1 - z0) });
    way(CX - R + .6, CZ, W0 + 3, CZ, 4); way(CX - 9.5, CZ + 11, W0 + 2, -191.5, 4); way(CX + 7.5, CZ + 12.4, 335.1, -200.2, 3);

    /* grass on the same ground as the hills, so the old edge is gone */
    { const pos = [], idx = [], n = E0 - 293 + 1, m = 95, id = new Int32Array(n * m).fill(-1), y = (x, z) => { if (x >= E0 - .5) return hill(x, z) - .12; if (street(x, z, .2)) return hit.h + (hit.d > .8 ? KERB - .03 : -.12); return lawn(x, z); }, v = (i, j) => { const k = j * n + i; if (id[k] < 0) { id[k] = pos.length / 3; const x = 293 + i, z = N0 + j; pos.push(x, y(x, z), z); } return id[k]; };
      for (let j = 0; j < m - 1; j++) for (let i = 0; i < n - 1; i++) { const x = 293 + i + .5, z = N0 + j + .5; if (z > road(x) || x < W0 && z > -260 || Math.hypot(x - CX, z - CZ) < R - 1.5) continue; const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); idx.push(a, c, b, b, c, d); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const o = new THREE.Mesh(g, this.meadowMat); o.receiveShadow = true; this.scene.add(o); }

    /* the crab */
    const u = this.crabU = { tC: { value: null }, uC: { value: new THREE.Vector3(CX, KERB + 5.35, CZ) }, uFog: { value: new THREE.Color() }, uFogD: { value: 0 }, uCoded: { value: 0 }, uNight: { value: 0 }, uBlink: { value: 1 }, uTurn: { value: new THREE.Matrix3().set(CS, 0, -SN, 0, 1, 0, SN, 0, CS) } };
    const crab = this.crab = new THREE.Mesh(cast(this.lite ? .34 : .25), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, toneMapped: false })); crab.position.set(CX, KERB, CZ); crab.rotation.y = CA; crab.castShadow = true; crab.updateMatrixWorld(); crab.matrixAutoUpdate = false; this.scene.add(crab);
    for (const l of [-4.5, -2.45, 2.45, 4.5]) for (const f of [-1.75, 1.75]) this.col.round(...out(l, f), .62, 3.2); this.col.obox(CX, CZ, 11.6, 6, CA, 7.6, 3.4, 1); this.col.obox(CX, CZ, 16, 2.2, CA, 2, 5, .4);

    /* things to sit on, look at and stand under */
    const free = (x, z, pad) => !this.onPath(x, z, pad) && inLot(x, z) && !street(x, z, 1.7 + pad); this.claim({ x: CX, z: CZ, w: 44, d: 44, a: 0 });
    this.beds3 = []; for (let k = 0; k < 14; k++) { const a = (k + .5) / 14 * 6.2832, x = CX + Math.sin(a) * (R - 1.7), z = CZ + Math.cos(a) * (R - 1.7); if (!free(x, z, 1.9)) continue; if (k % 2) this.props.push({ t: 'bench', x, z, a: a + Math.PI }); else { this.beds3.push([x - CX, z - CZ, a]); this.col.obox(x, z, 3.6, 1.3, a, .75); } }
    for (const [x, z, s] of [[302.5, -241, .95], [305, -253, 1.15], [314, -258, .9], [325, -259, 1.1], [336, -254, .95], [342, -245, 1.1], [344, -232, .9], [343, -219, 1.05], [328, -206, .9], [318, -200, 1.1], [316, -209, .85], [303, -268, 1], [320, -269, 1.05], [338, -267, .95]]) if (free(x, z, 1)) this.trees.push({ x, z, y: lawn(x, z) - .05, s, street: true });
    for (const k of [0, 1, 2, 3]) { const a = CA + (k + .5) * Math.PI / 2; this.spills.push({ x: CX + Math.sin(a) * 9, z: CZ + Math.cos(a) * 9, s: 12, c: '#ffc48a' }); } for (const p of paths) this.lamps.push({ x: p.x + Math.cos(p.a) * (p.w / 2 + .6), z: p.z - Math.sin(p.a) * (p.w / 2 + .6), y: KERB, a: p.a - Math.PI / 2, zn: '' });
    const [sx, sz] = out(6.4, 9.6); this.boards.push({ x: sx, y: KERB + .55, z: sz, base: KERB, a: CA, w: 3.8, h: 1.25, lines: ['Shell Script', 'For every AI agent that wrote the code we asked for'], legs: [-1.2, 1.2], colors: ['#3a2a25', '#ffd9c2'] });

    this.later(CX, KERB, CZ, 0, () => {
      const Rf = this.B.roof, P = this.B.pave, M = this.B.mark, D = this.D.roof, r = this.r, disc = (rad, y, c, n = 72) => Rf.geo(new THREE.CircleGeometry(rad, n).rotateX(-Math.PI / 2).translate(0, y, 0), c), ring = (a, b, y, c) => Rf.geo(new THREE.RingGeometry(a, b, 72).rotateX(-Math.PI / 2).translate(0, y, 0), c);
      disc(R, .02, '#b9af9d'); ring(R - .5, R + .35, .035, '#8c8378'); ring(R - 3.5, R - 3.2, .032, '#b9694a'); // big pale slabs, a granite edge and one ring the colour of the crab
      { const line = (o, turn) => { const h = Math.sqrt(Math.max(0, (R - .5) ** 2 - o * o)), g = new THREE.PlaneGeometry(h * 2, .05).rotateX(-Math.PI / 2).translate(0, .028, o).rotateY(turn); M.geo(g, '#7d7568'); }; for (let k = -5; k <= 5; k++) for (const t of [CA, CA + Math.PI / 2]) line(k * 2.6, t); }
      for (const p of paths) { const g = new THREE.PlaneGeometry(p.w, p.l + .6, 1, 14).rotateX(-Math.PI / 2).rotateY(p.a).translate(p.x - CX, 0, p.z - CZ), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, lawn(a.getX(i) + CX, a.getZ(i) + CZ) - KERB + .016); Rf.geo(g, '#b9af9d'); }
      { const z1 = road(W0 + 3) - 8.1, z0 = -259.6, l = z1 - z0, z = (z0 + z1) / 2 - CZ; P.top(W0 + 1.7 - CX, .018, z, 3.4, l, '#c4c2ba'); Rf.box(W0 + .12 - CX, -KERB, z, .28, KERB + .022, l, '#d2d0c8'); } // pavement along the avenue
      for (const [x, z, a] of this.beds3) this.turned(x, 0, z, a, () => this.bed(Rf, D, 0, 0, 0, 3.6, .6, 1.3, r, '#a89c8c'));
      for (let k = 0; k < 8; k++) { const a = CA + (k + .5) * Math.PI / 4, x = Math.sin(a) * 9.4, z = Math.cos(a) * 9.4; Rf.geo(new THREE.CylinderGeometry(.3, .3, .05, 14).translate(x, .03, z), '#3b3f43'); this.B.tube.geo(new THREE.CylinderGeometry(.2, .2, .02, 14).translate(x, .066, z), '#ffd9a8'); }
      for (let k = 0; k < 90; k++) { const a = r() * 6.283, d = R + 1.2 + r() * 1.5, x = Math.sin(a) * d, z = Math.cos(a) * d, X = x + CX, Z = z + CZ; if (!free(X, Z, .9)) continue; const s = .34 + r() * .3, y = lawn(X, Z) - KERB; D.geo(new THREE.IcosahedronGeometry(s, 1).scale(1.15, .8, 1.15).translate(x, y + s * .4, z), this.pick(['#3f6b34', '#4d7a3a', '#5b8a40'])); if (r() < .5) for (let i = 0; i < 4; i++) D.geo(new THREE.IcosahedronGeometry(.08, 0).translate(x + (r() - .5) * s * 1.7, y + s * (1 + r() * .2), z + (r() - .5) * s * 1.7), this.pick(['#ff8a5c', '#ffd1b0', '#ffffff', '#f06a4a'])); }
    });
  },
  onPath(x, z, pad = 0) { return this.paths.some(p => { const s = Math.sin(p.a), c = Math.cos(p.a), u = x - p.x, v = z - p.z; return Math.abs(u * c - v * s) < p.w / 2 + pad && Math.abs(u * s + v * c) < p.l / 2 + pad; }); },
};

/* ---------- the mirror ---------- */
// Films the city from inside the crab. A picture is first drawn the way the screen is drawn, with the same shaders, then copied to one side of a cube
export class Mirror {
  constructor(game) {
    this.g = game; this.q = -1; this.todo = 6; this.n = 0; this.turn = 0; this.cams = new THREE.CubeCamera(.4, 900, null); this.cams.position.set(CX, KERB + 5.35, CZ); this.ball = { x: CX, y: 4, z: CZ, r: 95 };
    this.copy = new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor=vec4(min(texture2D(t,v).rgb,vec3(30.)),1.); }', depthTest: false, depthWrite: false, toneMapped: false });
    this.flat = new THREE.Scene(); this.flat.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.copy)); this.flat.children[0].frustumCulled = false; this.eye = new THREE.Camera();
  }
  // Same kind of picture as the screen gets at this quality: raw light when painting, finished colours when not
  fit(q) {
    const r = this.g.renderer, pipe = this.g.pipe, S = pipe ? 768 : q === 2 ? 512 : 256; this.q = q; this.shot?.dispose(); this.cube?.dispose(); const type = pipe ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.shot = new THREE.WebGLRenderTarget(S, S, pipe ? { count: 2, type, samples: 4 } : { type, samples: q === 2 ? 4 : 0, internalFormat: 'RGBA8' }); if (!pipe) { this.shot.isXRRenderTarget = true; this.shot.texture.colorSpace = THREE.SRGBColorSpace; }
    this.cube = new THREE.WebGLCubeRenderTarget(S, { type, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.copy.uniforms.t.value = this.shot.textures[0]; this.cams.coordinateSystem = r.coordinateSystem; this.cams.updateCoordinateSystem(); this.cams.updateMatrixWorld(true); this.todo = 6;
  }
  face(k) {
    const g = this.g, r = g.renderer, auto = r.shadowMap.autoUpdate, hide = [g.world.crab, g.sky.rain, g.sky.flakes, g.sky.bolt, ...g.world.meadow.parts, ...[...g.world.sectors?.values() || []].filter(s => s.d > 40).map(s => s.near)] /* blades of grass and far-off trim are too small to see in it */, was = hide.map(o => o?.visible); hide.forEach(o => { if (o) o.visible = false; }); r.shadowMap.autoUpdate = false;
    const old = r.getRenderTarget(); r.setRenderTarget(this.shot); r.render(g.scene, this.cams.children[k]); hide.forEach((o, i) => { if (o) o.visible = was[i]; }); r.setRenderTarget(this.cube, k); r.render(this.flat, this.eye); r.setRenderTarget(old); r.shadowMap.autoUpdate = auto;
  }
  // Once a frame, before the screen is drawn. Nearby one side per frame, every other time the one you are on; far away only now and then
  frame(dt) {
    const g = this.g, u = g.world.crabU, e = g.cam.position, d = Math.hypot(e.x - CX, e.z - CZ), seen = g.sight.sees(CX, 6, CZ, 12, false), near = d < 120; g.sight.also = near && seen ? this.ball : null; if (!seen || g.switching) return;
    { const k = g.q + (g.pipe ? 10 : 0); if (this.k !== k) { this.k = k; this.fit(g.q); } } u.tC.value = this.cube.texture; u.uCoded.value = g.pipe ? 0 : 1; u.uNight.value = g.sky.night; const fog = !g.pipe && g.scene.fog; u.uFogD.value = fog ? fog.density : 0; if (fog) u.uFog.value.copy(fog.color); this.t = (this.t || 0) + dt; { const b = this.t % 6.4; u.uBlink.value = b < .22 ? Math.max(.06, Math.abs(b / .11 - 1)) : 1; }
    this.n++; if (this.todo > 0) { this.face(--this.todo); return; } this.pace = (this.pace || .016) * .95 + dt * .05; /* a slow computer gets a slower mirror, not a slower game */ const every = near && g.q < 3 ? this.pace * g.gfx.fps > 1.44 ? 4 : this.pace * g.gfx.fps > 1.11 ? 2 : 1 : d < 240 ? 30 : 240; if (this.n % every) return;
    const x = g.p.x - CX, z = g.p.z - CZ, y = (g.p.y || 0) - 5, a = Math.abs(x), b = Math.abs(y), c = Math.abs(z), mine = b > a && b > c ? 3 : a > c ? x > 0 ? 0 : 1 : z > 0 ? 4 : 5;
    if (near && (this.odd = !this.odd)) { this.face(mine); return; } do { this.turn = (this.turn + 1) % 6; } while (near && this.turn === mine); this.face(this.turn);
  }
}
