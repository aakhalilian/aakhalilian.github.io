// Costa Commit: streets, buildings, landmarks, props and everything you can crash into.
import { shopRooms } from './shops.js';
import * as THREE from '../lib/three.js';
import * as T from './textures.js';
import { weatherproof, surface } from './sky.js';
import * as N from './nature.js';
import { Sea, WET_SAND } from './sea.js';
import { split } from './sight.js';
import * as S from './signs.js';
import { Brands, boards, PARTS } from './brands.js';
import { City, nightlife, inSquare } from './city.js';
import { Streets } from './streets.js';
import { Rim, onRim } from './rim.js';
import { Lots } from './lots.js';
import { Harbor } from './harbor.js';
import { Slopes } from './slopes.js';
import { gloss } from './boats.js';
import { Estates } from './estates.js';
import { Gardens } from './gardens.js';
import { Plaza } from './plaza.js';
import { Airport } from './airport.js';
import { Solids } from './solid.js';
import { landHeight, joinHeight, makeLand, EDGES, inHarbor, inEstates, inField, street as landStreet, hit, FIELDS, FLOORS } from './land.js';

export const PITCH = 72, HALF = 8, COLS = 8, ROWS = 7, X0 = -288, Z0 = -252;
export const nodeX = i => X0 + i * PITCH, nodeZ = j => Z0 + j * PITCH;
export const EDGE = { w: -344, e: 344, n: -620, s: 312 };
const KERB = .15, PIER = { x0: -9, x1: 9, z0: 258, z1: 392 }, WHEEL_DECK = { x0: 9, x1: 46, z0: 326, z1: 378 };

const inRect = (x, z, r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
export const onPier = (x, z) => inRect(x, z, PIER) || inRect(x, z, WHEEL_DECK);
export const RAMPS = [
  { x: -96, z: 274, h: -Math.PI / 2, w: 6, l: 13, y: 3.2 },
  { x: 322, z: 60, h: 0, w: 7, l: 14, y: 3.6 },
  { x: -322, z: -40, h: Math.PI, w: 6, l: 13, y: 3.2 },
];

function rampHeight(x, z) {
  for (const r of RAMPS) {
    const dx = x - r.x, dz = z - r.z, s = Math.sin(r.h), c = Math.cos(r.h);
    const f = dx * s + dz * c, l = -dx * c + dz * s;
    if (Math.abs(f) < r.l / 2 && Math.abs(l) < r.w / 2) return (f / r.l + .5) * r.y;
  }
  return 0;
}

// The beach bends back to the walls at both ends, so the bay is round and not square
const bend = x => { const u = Math.max(0, Math.min(1, (Math.abs(x) - 264) / 80)); return 1 - Math.sqrt(1 - u * u); }, shore = (x, z) => { const t = bend(x), w = 25 - 22 * t; return -(z - 285 + 24 * t) * 1.55 / w; }; // 0 where the sand starts to fall, see also sea.js
export const strand = (x, z) => { const t = bend(x); return z < 276 ? z : 285 - 24 * t + (z - 285) * (25 - 22 * t) / 25; }; // the place out here that is as deep as z is in the middle of the beach
export function groundHeight(x, z) {
  if (inRect(x, z, PIER) || inRect(x, z, WHEEL_DECK)) return KERB;
  if (Math.abs(x) > 279 && Math.abs(x) < 301) { const j = joinHeight(x, z); if (j !== null) return j; }
  const land = landHeight(x, z); if (land !== null) return land;
  if (z < -274) return N.hillHeight(x, z);
  if (x < EDGE.w || x > EDGE.e) return -7;
  if (z > 260) { const y = shore(x, z); if (y < 0) return Math.max(-7, y); }
  const ramp = rampHeight(x, z); if (ramp > KERB) return ramp; if (onRim(x, z)) return KERB; if (ramp) return ramp;
  if (x > X0 && x < -X0 && z > Z0 && z < Z0 + ROWS * PITCH) {
    const lx = (x - X0) % PITCH, lz = (z - Z0) % PITCH;
    if (lx > HALF && lx < PITCH - HALF && lz > HALF && lz < PITCH - HALF) return KERB;
  }
  return 0;
}

// Sloping ground outside the grid, where gravity counts and cars can leave the road over a crest
export const hilly = (x, z) => z < -274 || x < -344 || x < -298 && z < -240 || x > 344 || x > 296 && z < -170 || x > 293 && z < -260;
// What is under your feet or tyres: hard, grass, dirt, sand or wood
export function footing(x, z) {
  if (onPier(x, z)) return 'wood'; if (!hilly(x, z)) return z > 260 && Math.abs(x) < 344 ? 'sand' : 'hard'; const y = groundHeight(x, z); if (landStreet(x, z)) return 'hard'; const f = PAVED.find(p => p(x, z, y)); if (f) return f(x, z, y);
  return z < -274 && !inHarbor(x, z) && !inEstates(x, z) && Math.abs(x - N.trackX(z)) < 5 ? 'dirt' : 'grass';
}
export const LOTS = []; // gardens and yards, where nothing grows wild
export const PAVED = []; // squares, docks and yards add themselves here: (x, z, height) => 'hard', 'wood' or nothing

export function zone(i, j) {
  if (i === 3 && j === 4) return 'park';
  if (i >= 6 && j >= 4) return 'port';
  if (j === 6) return 'beach';
  if (j === 0) return 'heights';
  if (i >= 4 && i <= 6 && j <= 3) return 'downtown';
  if (i <= 3 && j <= 3) return 'legacy';
  return 'midtown';
}
export function district(x, z) {
  if (inSquare(x, z)) return 'Runtime Square'; if (Math.abs(z + 252) < 12 && x > -446 && x < -300) return 'Breakpoint Bridge';
  if (x < -440 && inHarbor(x, z)) return z < -500 && x < -850 ? 'Cape Heartbeat' : x < -861 ? 'Port Forward Marina' : 'Upstream Harbor'; if (x < -346) return 'The Mainstream';
  if (x > 296 && z > -186 && z < 260 || inField(x, z)) return 'CD International';
  if (x > 296 && x < 350 && z < -186 && z > -274) return 'Shell Script Plaza';
  if (inEstates(x, z) && (x > 344 || x - 190 > (z + 330) * .1)) return 'Root Access Estates';
  if (z < -274) return 'The Greenfield';
  if (z > 258 && Math.abs(x) < 46 && groundHeight(x, z) === KERB) return 'Deprecated Pier';
  if (z > 258) return 'Null Beach';
  const i = Math.floor((x - X0) / PITCH), j = Math.floor((z - Z0) / PITCH);
  if (i < 0) return 'Legacy Coast'; if (i >= COLS) return 'Port 8080';
  return { park: 'Fork Park', port: 'Port 8080', beach: 'Null Beach', heights: 'Merge Heights', downtown: 'Downtown Main', legacy: 'Legacy District', midtown: 'Middleware' }[zone(i, Math.max(0, Math.min(j, ROWS - 1)))];
}

// Where stops go, in order. side = which edge of the block the entrance faces.
const spot = (i, j, side) => {
  const cx = nodeX(i) + 36, cz = nodeZ(j) + 36;
  const [dx, dz] = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }[side];
  return { i, j, side, dx, dz, cx, cz, x: cx + dx * 29.8, z: cz + dz * 29.8, axis: dx ? 'z' : 'x', road: dx ? cx + dx * 36 : cz + dz * 36 };
};
export const PROJECT_SPOTS = [spot(4, 4, 'W'), spot(5, 2, 'S'), spot(2, 2, 'E'), spot(6, 5, 'W'), spot(1, 6, 'S'), spot(1, 0, 'S'), spot(0, 3, 'E'), spot(7, 1, 'W')];
export const PLACE_SPOTS = [spot(3, 5, 'E')];
const PLAIN = spot(5, 6, 'S'); // built like a stop, but without signs: any other building here would change the rest of the city

/* ---------- geometry helpers ---------- */
// After dark there is a room behind every window: a ceiling with lamps, a back wall and a floor, seen at the angle you look in. Offices light up by the floor and by the tenant, homes flat by flat.
// The cells are the bays of facade(), in textures.js. Old towers get offices as well, with warmer lamps.
const HOMES = new Set(['brick', 'stucco', 'loft', 'deco']);
function rooms(mat, home) {
  const f = mat.onBeforeCompile; mat.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    float hs(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }`).replace('#include <emissivemap_fragment>', `
    if(emissive.r>.004){
      vec2 g=vRoughnessMapUv*8., id=floor(g), c=g-id, fw=fwidth(g); float far=smoothstep(.45,1.1,max(fw.x,fw.y)), pane=1.-smoothstep(.22,.62,texelRoughness.g), b=floor(dot(vColor.rgb,vec3(97.,331.,713.))+.5);
      float lit=0., warm=.5, k=1.; vec3 lamp;
      ${home ? `vec2 flat2=vec2(floor((id.x+floor(hs(vec2(id.y,b))*2.))*.5),id.y+b*.37); float h=hs(flat2), one=hs(id+b*.71); lit=h<.36?step(one,.86):step(one,.1); k=.4+.95*hs(id*1.7+b); warm=hs(flat2+9.); lamp=mix(vec3(1.,.5,.18),vec3(1.,.74,.42),warm); if(hs(flat2+4.)>.93) lamp=vec3(.42,.66,1.);`
    : `float h=hs(vec2(id.y,b)), w=2.+floor(hs(vec2(id.y+31.,b))*4.); vec2 firm=vec2(floor((id.x+floor(h*9.))/w),id.y+b*.37); float o=hs(firm), one=hs(id+b*.71); lit=h<.15?step(one,.97):h<.3?step(one,.04):max(step(o,.4)*step(one,.93),step(one,.07)); k=(h<.15?.7:.42+.75*hs(firm+3.)); warm=hs(firm+7.); lamp=warm<.7?mix(vec3(1.,.62,.27),vec3(1.,.8,.5),warm*1.43):mix(vec3(.95,.93,.8),vec3(.6,.82,1.),(warm-.7)*3.3);`}
      float room=mix(.34,.86,c.y); // from far away: brighter under the ceiling
      float d=length(vViewPosition), near=1.-smoothstep(120.,260.,d); if(lit*pane*near>.01){
        vec3 up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz, N=normalize(vNormal), T=normalize(cross(up,N)), e=-vViewPosition/d; vec3 v=vec3(dot(e,T),dot(e,up),max(.05,-dot(e,N))), p=vec3(c.x*3.2,c.y*3.4,0.);
        float D=${home ? '3.6' : '6.5'}+2.*hs(id+5.), ty=v.y>0.?(3.15-p.y)/max(v.y,1e-3):(p.y-.1)/max(-v.y,1e-3), t=min(max(ty,0.),D/v.z); ${home ? 'float tx=(v.x>0.?3.2-p.x:p.x)/max(abs(v.x),1e-3); t=min(t,tx);' : ''} vec3 q=p+v*t; float s;
        if(t==ty&&v.y>0.){ s=.62; ${home ? 's+=1.5*(1.-smoothstep(.12,.34,length(q.xz-vec2(1.6,1.7))));' : 'vec2 l=abs(fract(vec2(q.x/1.6,(q.z+.4)/2.2))-.5); s+=1.7*(1.-smoothstep(.16,.2,l.x))*(1.-smoothstep(.07,.12,l.y));'} } // ceiling, with its lamps
        else if(t==ty) s=.2; else { float y=q.y, u=${home ? 't==tx?q.z:q.x' : 'q.x'}+id.x*3.2, f=hs(vec2(floor(u*${home ? '1.1' : '.8'}),b+id.y)); s=mix(.42,.72,smoothstep(.4,2.8,y)); if(y<.55+f*1.25&&f>.3) s*=.34; else if(y>1.4&&y<2.2&&fract(f*7.)>.6&&abs(fract(u*${home ? '1.1' : '.8'})-.5)<.3) s*=${home ? '.55' : '1.35'}; } // furniture, and things on the wall
        s*=1.-.055*q.z; ${home ? 'if(hs(id+b+2.)>.62) s=.5+.1*sin(c.x*75.)*(1.-smoothstep(20.,60.,d)); /* curtains drawn */' : ''} room=mix(room,s*1.15,near); }
      vec3 light=lamp*k*lit*room; light=mix(light,vec3(1.,.7,.4)*${home ? '.17' : '.22'},far);
      totalEmissiveRadiance=emissive*(light*pane*1.12+diffuseColor.rgb*(1.-pane)*(vec3(1.,.6,.3)*.2*exp(-max(vWP.y,0.)*.075)+vec3(.05,.065,.1))); // and the walls catch the glow of the street
    } else totalEmissiveRadiance=vec3(0.);`); }; return mat;
}
const tmpC = new THREE.Color();
export class Builder {
  constructor() { this.p = []; this.n = []; this.t = []; this.c = []; this.i = []; }
  quad(a, b, c, d, n, uv, col) {
    const k = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d);
    for (let q = 0; q < 4; q++) { this.n.push(...n); this.c.push(col.r, col.g, col.b); }
    this.t.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // Four walls. uv(w) gives [u0, v0, u1, v1] for a wall of that width.
  walls(x, y, z, w, h, d, col, uv) {
    const c = tmpC.set(col).clone(), X = w / 2, Z = d / 2, y1 = y + h;
    this.quad([x - X, y, z + Z], [x + X, y, z + Z], [x + X, y1, z + Z], [x - X, y1, z + Z], [0, 0, 1], uv(w), c);
    this.quad([x + X, y, z - Z], [x - X, y, z - Z], [x - X, y1, z - Z], [x + X, y1, z - Z], [0, 0, -1], uv(w), c);
    this.quad([x + X, y, z + Z], [x + X, y, z - Z], [x + X, y1, z - Z], [x + X, y1, z + Z], [1, 0, 0], uv(d), c);
    this.quad([x - X, y, z - Z], [x - X, y, z + Z], [x - X, y1, z + Z], [x - X, y1, z - Z], [-1, 0, 0], uv(d), c);
  }
  top(x, y, z, w, d, col, s = .125) {
    const c = tmpC.set(col).clone(), X = w / 2, Z = d / 2;
    this.quad([x - X, y, z + Z], [x + X, y, z + Z], [x + X, y, z - Z], [x - X, y, z - Z], [0, 1, 0], [(x - X) * s, -(z + Z) * s, (x + X) * s, -(z - Z) * s], c);
  }
  box(x, y, z, w, h, d, col) { this.walls(x, y, z, w, h, d, col, a => [0, 0, a * .125, h * .125]); this.top(x, y + h, z, w, d, col); }
  geo(g, col) { // merge in any three geometry
    g = g.index ? g : g.clone(); const k = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal; tmpC.set(col);
    for (let q = 0; q < P.count; q++) { this.p.push(P.getX(q), P.getY(q), P.getZ(q)); this.n.push(N.getX(q), N.getY(q), N.getZ(q)); this.t.push(0, 0); this.c.push(tmpC.r, tmpC.g, tmpC.b); }
    if (g.index) for (const v of g.index.array) this.i.push(k + v); else for (let q = 0; q < P.count; q++) this.i.push(k + q);
  }
  // A white roof in the midday sun glows so much that you vanish on it. Flat tops above the street stay below that.
  calmTops() { const { p, n, c } = this; for (let i = 0; i < n.length; i += 3) if (n[i + 1] > .9 && p[i + 1] > 4) { const l = .2126 * c[i] + .7152 * c[i + 1] + .0722 * c[i + 2]; if (l > .5) { const k = .5 / l; c[i] *= k; c[i + 1] *= k; c[i + 2] *= k; } } }
  mesh(mat, { cast = true, receive = true } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i);
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = receive; return m;
  }
}
const at = (g, x, y, z, ry = 0, rx = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z));

/* ---------- collision ---------- */
class Colliders {
  constructor() { this.cell = 24; this.map = new Map(); }
  key(a, b) { return a * 4096 + b; }
  add(o, x0, z0, x1, z1) {
    for (let a = Math.floor(x0 / this.cell); a <= Math.floor(x1 / this.cell); a++) for (let b = Math.floor(z0 / this.cell); b <= Math.floor(z1 / this.cell); b++) {
      const k = this.key(a, b); if (!this.map.has(k)) this.map.set(k, []); this.map.get(k).push(o);
    }
  }
  // k: how round the corners are
  box(x, z, w, d, h = 50, y = 0, k = 0) { const o = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h: y + h, y, k }; this.add(o, o.x0, o.z0, o.x1, o.z1); return o; }
  // The same, turned by an angle. It is worked out in its own directions: s and c turn a point into them and back
  obox(x, z, w, d, a, h = 50, y = 0, k = 0) { const s = Math.sin(a), c = Math.cos(a), X = (Math.abs(w * c) + Math.abs(d * s)) / 2, Z = (Math.abs(w * s) + Math.abs(d * c)) / 2, o = { x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2, h: y + h, y, k, x, z, s, c }; this.add(o, x - X, z - Z, x + X, z + Z); return o; }
  round(x, z, r, h = 6, y = 0) { const o = { x, z, r, h, y }; this.add(o, x - r, z - r, x + r, z + r); return o; } // h: how high its top is, y: where it starts
  remove(o) { for (const l of this.map.values()) { const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); } }
  // Calls hit(nx, nz, depth, what) for everything a circle at (x, y, z) overlaps.
  test(x, y, z, rad, hit) {
    const c = this.cell, seen = new Set(), X = x, Z = z, tell = hit;
    for (let a = Math.floor((X - rad) / c); a <= Math.floor((X + rad) / c); a++) for (let b = Math.floor((Z - rad) / c); b <= Math.floor((Z + rad) / c); b++) {
      for (const o of this.map.get(this.key(a, b)) || []) {
        if (seen.has(o) || y > o.h - .25 || y + 1.4 < o.y) continue; seen.add(o); x = X; z = Z; hit = tell; if (o.c !== undefined) { const u = X - o.x, v = Z - o.z; x = u * o.c - v * o.s; z = u * o.s + v * o.c; hit = (nx, nz, e, w) => tell(nx * o.c + nz * o.s, nz * o.c - nx * o.s, e, w); }
        if (o.r) { const dx = x - o.x, dz = z - o.z, l = Math.hypot(dx, dz) || .001; if (l < o.r + rad) hit(dx / l, dz / l, o.r + rad - l, o); continue; }
        const k = o.k, R = rad + k, px = Math.max(o.x0 + k, Math.min(x, o.x1 - k)), pz = Math.max(o.z0 + k, Math.min(z, o.z1 - k)), dx = x - px, dz = z - pz, l2 = dx * dx + dz * dz;
        if (l2 > R * R) continue;
        if (l2 > 1e-6) { const l = Math.sqrt(l2); hit(dx / l, dz / l, R - l, o); continue; }
        const e = [[x - o.x0, -1, 0], [o.x1 - x, 1, 0], [z - o.z0, 0, -1], [o.z1 - z, 0, 1]].sort((p, q) => p[0] - q[0])[0]; // centre is inside
        hit(e[1], e[2], e[0] + rad, o);
      }
    }
  }
  blocked(X, y, Z, pad = .5) {
    for (const o of this.map.get(this.key(Math.floor(X / this.cell), Math.floor(Z / this.cell))) || []) { const t = o.c !== undefined, u = X - o.x, v = Z - o.z, x = t ? u * o.c - v * o.s : X, z = t ? u * o.s + v * o.c : Z;
      if (!o.r && y < o.h + pad && y > o.y && x > o.x0 - pad && x < o.x1 + pad && z > o.z0 - pad && z < o.z1 + pad && (!o.k || Math.hypot(x - Math.max(o.x0 + o.k, Math.min(x, o.x1 - o.k)), z - Math.max(o.z0 + o.k, Math.min(z, o.z1 - o.k))) < o.k + pad)) return true; }
    return false;
  }
  // How far a ball this thick gets along a straight line before it touches a wall, from 0 to 1. Exact, so it changes as smoothly as you move.
  // A wall that is closer than that to begin with counts as thinner: standing right next to one is never in the way.
  reach(X, y, Z, tx, ty, tz, pad) {
    const c = this.cell, dy = ty - y, seen = new Set(); let t = 1;
    for (let a = Math.floor((Math.min(X, tx) - pad) / c); a <= Math.floor((Math.max(X, tx) + pad) / c); a++) for (let b = Math.floor((Math.min(Z, tz) - pad) / c); b <= Math.floor((Math.max(Z, tz) + pad) / c); b++) for (const o of this.map.get(this.key(a, b)) || []) {
      if (o.r || seen.has(o)) continue; seen.add(o); let x = X, z = Z, dx = tx - X, dz = tz - Z; if (o.c !== undefined) { const u = X - o.x, v = Z - o.z, p = dx; x = u * o.c - v * o.s; z = u * o.s + v * o.c; dx = p * o.c - dz * o.s; dz = p * o.s + dz * o.c; } const k = o.k, x0 = o.x0 + k, x1 = o.x1 - k, z0 = o.z0 + k, z1 = o.z1 - k;
      const p = Math.min(pad, Math.max(Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0)) - k, o.y - y, y - o.h) - .02), R = k + p; if (p < 0) continue;
      const slab = (s, d, lo, hi, q) => { if (Math.abs(d) < 1e-9) return s > lo && s < hi; const u = (lo - s) / d, v = (hi - s) / d; q[0] = Math.max(q[0], Math.min(u, v)); q[1] = Math.min(q[1], Math.max(u, v)); return q[0] < q[1]; }, up = [0, t]; if (!slab(y, dy, o.y - p, o.h + p, up)) continue;
      for (const [l, r, n, f] of [[x0 - R, x1 + R, z0, z1], [x0, x1, z0 - R, z1 + R]]) { const q = [up[0], Math.min(up[1], t)]; if (slab(x, dx, l, r, q) && slab(z, dz, n, f, q)) t = q[0]; }
      const A = dx * dx + dz * dz; if (A > 1e-9) for (const [cx, cz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { const e = x - cx, g = z - cz, B = e * dx + g * dz, D = B * B - A * (e * e + g * g - R * R); if (D <= 0) continue; const s = Math.sqrt(D), n = Math.max(up[0], (-B - s) / A); if (n < Math.min(up[1], t, (-B + s) / A)) t = n; } // the rounded corners
    }
    return t;
  }
}

// Avenues run north to south, streets east to west
export const STREETS = ['Fetch Ave', 'Main Ave', 'Branch Ave', 'Rebase Ave', 'Merge Ave', 'Origin Ave', 'Upstream Ave', 'Release Ave', 'Harbor Ave', 'Null St', 'Cache St', 'Legacy St', 'Kernel St', 'Async St', 'Lambda St', 'Socket St', 'Ocean Blvd', ...new Set(EDGES.filter(e => !e.bridge).map(e => e.name))];

/* ---------- the city ---------- */
export class World {
  constructor(scene, site, stops, lite) {
    this.lite = lite; this.spills = []; this.theatres = [];
    this.scene = scene; this.site = site; this.stops = stops; this.brands = new Brands(stops, lite); this.shots = []; this.col = new Colliders(); this.air = new Solids(this.col); this.r = T.rng(2024);
    this.signal = { ns: true, ew: false }; this.boxes = []; this.neon = []; this.lit = []; this.parked = []; this.footprints = []; this.knock = []; this.still = [];
    this.B = { roof: new Builder(), pave: new Builder(), mark: new Builder(), shop: new Builder(), signs: new Builder(), ads: new Builder(), nsR: new Builder(), nsG: new Builder(), ewR: new Builder(), ewG: new Builder(), names: new Builder(), wash: new Builder(), tube: new Builder(), tick: new Builder(), marq: new Builder() };
    this.styles = ['glass', 'grid', 'strip', 'brick', 'stucco', 'pier', 'chicago', 'dark', 'loft', 'deco'];
    this.styles.forEach(s => this.B[s] = new Builder());
    this.lamps = []; this.trees = []; this.palms = []; this.beacons = []; this.props = []; this.spots = []; this.seats = [];
  }
  // Built in small steps, so the page keeps answering while the city goes up
  async build(breathe) {
    this.D = {}; this.LOTS = LOTS; this.surveyHarbor(); this.surveyEstates(); makeLand(); PAVED.push((x, z, y) => { if (inHarbor(x, z)) { if (y < -.4) return 'wood'; if (z > 228 || Math.hypot(x + 629, z + 140) < 6.4) return 'hard'; const F = FIELDS.harbor, i = Math.round((x - F.x0) / 2), j = Math.round((z - F.z0) / 2); return z > -300 && F.near[j * F.nx + i] < 17 ? 'hard' : FLOORS.some(o => x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && o.at(x, z) !== null) ? 'hard' : null; } return inEstates(x, z) && FLOORS.some(o => x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && o.at(x, z) !== null) ? 'hard' : null; }); await breathe(); this.ground(); this.roads(); await breathe(); this.streets(); await breathe();
    for (let i = 0; i < COLS; i++) { for (let j = 0; j < ROWS; j++) this.block(i, j); await breathe(); }
    for (const step of [this.beach, this.promenade, this.hills, this.ramps, this.strings, this.rim, this.harbor, this.plaza, this.estates, this.airport, this.poolWater]) { step.call(this); await breathe(); } await this.finish(breathe);
    for (const step of [this.plants, this.lampposts, this.makeProps, this.launch, this.pier]) { await breathe(); step.call(this); } nightlife(this); this.bridge.finish(); await breathe();
  }
  get names() { return STREETS; }
  nameRow(n) { return STREETS.indexOf(n); }
  pick(a) { return a[(this.r() * a.length) | 0]; }

  ground() {
    const { roof } = this.B, asphalt = weatherproof(new THREE.MeshStandardMaterial({ map: T.asphalt(), roughness: .92, color: 0xffffff }), { puddles: 1 });
    asphalt.map.repeat.set(592 / 14, 520 / 14); this.asphalt = asphalt; this.halts = []; this.named = []; this.flags = []; this.plaques = []; this.boards = []; this.dusk = [];
    this.meadowMat = weatherproof(new THREE.MeshStandardMaterial({ roughness: 1 }), { head: N.TRACK_GLSL, extra: N.MEADOW, key: 'meadow' }); this.meadowMat.defines.UNDERFOOT = ''; // all of it is ground, however steep: see the shadows in sky.js
    const road = new THREE.Mesh(new THREE.PlaneGeometry(592, 520).rotateX(-Math.PI / 2), asphalt); road.receiveShadow = true; this.scene.add(road);
    const strip = (x0, x1, z0, z1, col) => roof.top((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, z1 - z0, col);
    strip(296, 344, -260, -184, '#8d9094'); // edge to edge: sheets that overlap at the same height flicker
    for (const [x, a, b] of [[-344, -276, -262], [-344, -242, 264], [344, -188, -184]]) roof.box(x + Math.sign(x) * .4, -7, (a + b) / 2, 1.2, 7.35, b - a, '#77716a'); // with gaps for the bridge and the road along the shore
    // sand, then a slope down into the water
    const sand = new THREE.PlaneGeometry(688, 96, 172, 48).rotateX(-Math.PI / 2).translate(0, 0, 308), P = sand.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, P.getZ(i) > 260 ? Math.max(-7, Math.min(0, shore(P.getX(i), P.getZ(i)))) : 0);
    sand.computeVertexNormals();
    const sm = new THREE.Mesh(sand, weatherproof(new THREE.MeshStandardMaterial({ color: '#d6b67c', roughness: .95 }), { extra: WET_SAND, key: 'sand' })); sm.receiveShadow = true; this.scene.add(sm);
    const n = T.waterNormals(); n.repeat.set(210, 210); n.anisotropy = 1; this.waterN = n;
    this.sea = new Sea(this.scene, n);
  }

  roads() {
    const m = this.B.mark, W = '#e9e9e4', Y = '#f0b429', y = .025, q = (x, z, w, d, c) => m.top(x, y, z, w, d, c);
    for (let i = 0; i <= COLS; i++) for (let j = 0; j < ROWS; j++) {
      const x = nodeX(i), z = nodeZ(j) + 36; q(x - .16, z, .12, 48.4, Y); q(x + .16, z, .12, 48.4, Y);
      for (const s of [-1, 1]) { for (let k = -6; k <= 6; k += 1.5) q(x + k * 1.2, z + s * 26.6, .7, 2.6, W); q(x + s * -2.8, z + s * 24.3, 4.8, .4, W); }
    }
    for (let j = 0; j <= ROWS; j++) for (let i = 0; i < COLS; i++) {
      const x = nodeX(i) + 36, z = nodeZ(j); q(x, z - .16, 48.4, .12, Y); q(x, z + .16, 48.4, .12, Y);
      for (const s of [-1, 1]) { for (let k = -6; k <= 6; k += 1.5) q(x + s * 26.6, z + k * 1.2, 2.6, .7, W); q(x + s * 24.3, z + s * 2.8, .4, 4.8, W); }
    }
    // Manhole covers, patches and drains: roads are never clean
    const disc = (x, z, R, c, h = y) => m.geo(at(new THREE.CircleGeometry(R, 14), x, h, z, 0, -Math.PI / 2), c), rr = T.rng(99);
    for (let i = 0; i <= COLS; i++) for (let j = 0; j <= ROWS; j++) {
      const x = nodeX(i), z = nodeZ(j); disc(x + 1.5, z - 2, .42, '#2b2d30'); disc(x + 1.5, z - 2, .33, '#3b3e42', y + .004);
      for (const v of [0, 1]) if (v ? j < ROWS : i < COLS) { const a = 14 + rr() * 40, o = (rr() - .5) * 8, px = v ? x + o : x + a, pz = v ? z + a : z + o; if (rr() < .7) { disc(px, pz, .4, '#2b2d30', y + .003); disc(px, pz, .31, '#3e4145', y + .007); } if (rr() < .6) m.top(v ? x - o * .7 : x + 60 - a, .012, v ? z + 60 - a : z - o * .7, v ? 1.6 + rr() * 1.5 : 3 + rr() * 5, v ? 3 + rr() * 5 : 1.6 + rr() * 1.5, rr() < .5 ? '#303236' : '#55575b'); }
      const pole = [x + 8.7, z - 8.7]; if (j === ROWS) { this.named.push({ x: pole[0], y: 0, z: pole[1], h: 5.4, blades: [{ row: i, y: 4.5, a: Math.PI / 2 }, { row: COLS + 1 + j, y: 4.92, a: 0 }] }); continue; } // street names on two blades. Along the beach there is no traffic light to hang them on
      [[0, i], [1, COLS + 1 + j]].forEach(([k, n]) => { const v0 = 1 - (n + 1) / STREETS.length, v1 = 1 - n / STREETS.length, Y0 = 4.5 + k * .42, cx = pole[0], cz = pole[1], c = new THREE.Color(1, 1, 1); for (const f of [1, -1]) k ? this.B.names.quad([cx - f * .95, Y0, cz + f * .13], [cx + f * .95, Y0, cz + f * .13], [cx + f * .95, Y0 + .36, cz + f * .13], [cx - f * .95, Y0 + .36, cz + f * .13], [0, 0, f], [0, v0, 1, v1], c) : this.B.names.quad([cx + f * .13, Y0, cz + f * .95], [cx + f * .13, Y0, cz - f * .95], [cx + f * .13, Y0 + .36, cz - f * .95], [cx + f * .13, Y0 + .36, cz + f * .95], [f, 0, 0], [0, v0, 1, v1], c); });
    }
    // Traffic lights: a mast on the far right of each approach
    const { roof } = this.B, bulb = (b, x, py, z, nx, nz) => {
      const s = .2, rx = nz, rz = -nx; // right vector of the face
      b.quad([x - rx * s, py - s, z - rz * s], [x + rx * s, py - s, z + rz * s], [x + rx * s, py + s, z + rz * s], [x - rx * s, py + s, z - rz * s], [nx, 0, nz], [0, 0, 1, 1], new THREE.Color(1, 1, 1));
    };
    for (let i = 0; i <= COLS; i++) for (let j = 0; j <= ROWS; j++) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ii = i - dx, jj = j - dz; if ((ii < 0 || jj < 0 || ii > COLS || jj > ROWS) && !(i === 0 && j === 0 && dx === 1 || i === COLS && j === 0 && dz === 1 || i === COLS && j === 1 && dx === -1)) continue; // no road on that approach
      const x = nodeX(i), z = nodeZ(j), rx = -dz, rz = dx, px = x + dx * 8.7 + rx * 8.7, pz = z + dz * 8.7 + rz * 8.7;
      roof.box(px, 0, pz, .22, 6.2, .22, '#3b3f43'); this.col.round(px, pz, .15, 6.2);
      const ax = px - rx * 3, az = pz - rz * 3; roof.box(ax, 6, az, Math.abs(rx) * 6 + .16, .16, Math.abs(rz) * 6 + .16, '#3b3f43');
      const hx = px - rx * 5.6, hz = pz - rz * 5.6; roof.box(hx, 5.1, hz, .55, 1.5, .55, '#1d1f22');
      const fx = hx - dx * .3, fz = hz - dz * .3, ns = dz !== 0;
      bulb(ns ? this.B.nsR : this.B.ewR, fx, 6.2, fz, -dx, -dz); bulb(ns ? this.B.nsG : this.B.ewG, fx, 5.5, fz, -dx, -dz);
    }
  }

  // A building made of a facade style, a flat roof, clutter and a collider.
  tower(x, z, w, d, h, style, col, { y = KERB, shop = false, collide = true, parapet = true } = {}) {
    const fw = 3.2, fh = 3.4, b = this.B[style], ou = (this.r() * 8) | 0, ov = (this.r() * 8) | 0;
    if (shop) {
      this.B.shop.walls(x, y, z, w + .3, 4.2, d + .3, '#ffffff', a => { const su = (this.r() * 4) | 0, v = (this.r() * 4) | 0; return [su / 4, 1 - (v + 1) / 4, su / 4 + Math.max(1, Math.round(a / 6.5)) / 4, 1 - v / 4]; });
      this.B.roof.top(x, y + 4.2, z, w + .3, d + .3, '#8d8880'); y += 4.2; h -= 4.2;
    }
    const nf = Math.max(1, Math.round(h / fh)); h = nf * fh; this.boxes.push({ x, z, w, d, y0: y - (shop ? 4.2 : 0), y1: y + h, col, glass: style === 'glass' });
    b.walls(x, y, z, w, h, d, col, a => [ou / 8, ov / 8, (ou + Math.max(1, Math.round(a / fw))) / 8, (ov + nf) / 8]);
    const top = y + h, roof = this.B.roof; roof.top(x, top, z, w, d, '#7c7b78');
    if (parapet) { const c = tmpC.set(col).clone().multiplyScalar(.82).getStyle(); for (const s of [-1, 1]) { roof.box(x + s * (w / 2 - .15), top, z, .3, .9, d, c); roof.box(x, top, z + s * (d / 2 - .15), w, .9, .3, c); } }
    for (let k = 0; k < 2 + this.r() * 3; k++) { const X = x + (this.r() - .5) * w * .6, Z = z + (this.r() - .5) * d * .6 + k * .03, W = 1.4 + this.r() * 2, H = .9 + this.r() * 1.3, D = 1.4 + this.r() * 2; roof.box(X, top, Z, W, H, D, this.pick(['#9a9d9f', '#85888a', '#b1b0aa'])); this.col.box(X, Z, W, D, H, top); }
    if (collide) { this.col.box(x, z, w, d, top).rim = parapet ? .9 : 0; this.footprints.push([x, z, w, d]); }
    if (top < 32 && parapet && this.r() < .3) for (let k = 0; k < 3; k++) this.trees.push({ x: x + (this.r() - .5) * w * .7, y: top - .1, z: z + (this.r() - .5) * d * .7, s: .28 + this.r() * .16 }); // roof gardens
    return top;
  }

  block(i, j) {
    const cx = nodeX(i) + 36, cz = nodeZ(j) + 36, zn = zone(i, j), { pave, roof } = this.B, r = this.r;
    pave.walls(cx, -.05, cz, 56, KERB + .05, 56, '#a9a8a2', a => [0, 0, a * .125, .02]); for (const s of [-1, 1]) { pave.top(cx, KERB, cz + s * 26, 56, 4, '#b9b8b2'); pave.top(cx + s * 26, KERB, cz, 4, 48, '#b9b8b2'); } // nothing under the middle: from the air two sheets this close flicker
    const inner = { park: '#5f8a3c', heights: '#6f9445', port: '#7f8286', downtown: '#a7a49d', legacy: '#958f85', midtown: '#9c9990', beach: '#c9bd9f' }[zn];
    roof.top(cx, KERB + .01, cz, 48, 48, inner);
    const stops = [...this.stops, { spot: PLAIN }].filter(s => s.spot && s.spot.i === i && s.spot.j === j);
    for (const [sd, dx, dz] of [['N', 0, -1], ['S', 0, 1], ['E', 1, 0], ['W', -1, 0]]) this.street(cx, cz, dx, dz, zn, stops.some(s => s.spot.side === sd), (i + j) % 2, i, j);
    if (stops.length) return this.landmark(cx, cz, zn, stops[0]);
    this['zone_' + zn](cx, cz, i, j);
  }

  // One side of a block: kerb, parking, trees in proper pits, lamps and everything people leave on a pavement.
  // k runs along the pavement; o is the distance out from the middle of the block.
  street(cx, cz, dx, dz, zn, stop, odd, i, j) {
    const r = this.r, { mark, roof } = this.B, X = (k, o) => cx + dx * o + dz * k, Z = (k, o) => cz + dz * o + dx * k, yaw = Math.atan2(dx, dz);
    const flat = (k, o, len, wid, c, y = KERB + .012) => mark.top(X(k, o), y, Z(k, o), dx ? wid : len, dx ? len : wid, c), box = (k, o, y, len, h, wid, c) => roof.box(X(k, o), KERB + y, Z(k, o), dx ? wid : len, h, dx ? len : wid, c);
    flat(0, 27.83, 56, .34, '#d2d0c8'); for (const q of [-1, 1]) { flat(q * 23.4, 27.83, 3.2, .34, '#b8463a', KERB + .016); flat(q * 26.6, 27.1, 2.4, 1.0, '#d8a83a'); flat(q * 22.6, 28.35, 1.3, .5, '#1f2124', .03); } flat(0, 28.3, 56, .5, '#3b3d41', .018); // kerb stones, red corners, tactile paving, drains, gutter
    const bus = !stop && zn !== 'park' && zn !== 'heights' && r() < .17, full = { heights: .5, downtown: .86, legacy: .78, midtown: .78, beach: .84, port: .45, park: .8 }[zn], h = Math.atan2(-dz, dx), W = '#e4e4de';
    for (let k = -21.35; k <= 21.4; k += 6.1) if (!(stop && Math.abs(k) < 8) && !(bus && Math.abs(k) < 8.5)) { flat(k, 29.15, .1, 2.2, W, .026); flat(k, 30.25, .7, .1, W, .026); }
    for (let n = 0; n < 7; n++) { const k = -18.3 + n * 6.1; if (stop && Math.abs(k) < 9.5 || bus && Math.abs(k) < 9 || r() > full) continue; this.spots.push({ x: X(k + (r() - .5) * .5, 28), z: Z(k, 28), dx, dz, h, kerb: true, zone: zn }); }
    for (const k of [-17, 17]) this.lamps.push({ x: X(k, 27.2), z: Z(k, 27.2), a: yaw, zn });
    if (zn !== 'heights' && zn !== 'port' && !stop) for (const k of [-15.2, -3, 9.2]) if (!(bus && Math.abs(k) < 9)) this.props.push({ t: 'meter', x: X(k, 27.45), z: Z(k, 27.45), a: yaw });
    if (stop) return;
    const palm = zn === 'beach' || zn === 'downtown' && odd; if (zn !== 'port') for (const k of [-8.6, 8.6]) if (palm || r() < .82) this.pit(X(k, 26.45), Z(k, 26.45), dx, zn, palm);
    if (bus) this.shelter(X, Z, dx, box, flat, yaw); else if (zn !== 'port') { const t = r(); if (t < .3) this.props.push({ t: 'bench', x: X(0, 26.7), z: Z(0, 26.7), a: yaw + Math.PI }); else if (t > .92 && zn !== 'heights') this.props.push({ t: 'cart', x: X(0, 26.6), z: Z(0, 26.6), a: yaw + Math.PI }); else if (t < .55 && zn !== 'heights') { for (const k of [-1.7, 1.7]) this.props.push({ t: r() < .5 ? 'cafe' : 'cafeb', x: X(k, 26.1), z: Z(k, 26.1), a: r() * 6 }); } else if (t < .75 && zn !== 'heights') { for (let k = -2; k <= 2; k++) { box(k * .8, 26.7, 0, .06, .75, .06, '#6a7177'); box(k * .8, 26.7, .72, .06, .06, .7, '#6a7177'); if (r() < .6) this.spots.push({ x: X(k * .8 + .25, 26.7), z: Z(k * .8 + .25, 26.7), dx, dz, h: yaw, bike: true, zone: zn }); } } }
    const at2 = [-13, -4.6, 4.6, 13]; for (const k of at2) if (r() < .55 && !(bus && Math.abs(k) < 8)) this.props.push({ t: this.pick(zn === 'heights' || zn === 'port' ? ['bin', 'hydrant', 'bin', 'news', 'mail', 'bin'] : ['bin', 'hydrant', 'vending', 'news', 'phone', 'mail', 'bin', 'atm', 'vending', 'bin']), x: X(k, 27), z: Z(k, 27), a: yaw + Math.PI });
  }

  // Trees need earth: an edged pit about 1.3 by 2.4 metres, a grate downtown, planting elsewhere
  pit(x, z, dx, zn, palm) {
    const r = this.r, roof = this.B.roof, w = dx ? 1.3 : 2.4, d = dx ? 2.4 : 1.3, y = KERB, stone = zn === 'beach' ? '#e8dcc4' : '#8f8c85';
    for (const q of [-1, 1]) { roof.box(x + q * (w / 2 + .06), y, z, .12, .1, d + .24, stone); roof.box(x, y, z + q * (d / 2 + .06), w, .1, .12, stone); }
    roof.top(x, y + .035, z, w, d, '#54402f');
    if (zn === 'downtown') { for (let k = -.95; k <= .96; k += .19) if (Math.abs(k) > .3) roof.box(x + (dx ? 0 : k), y + .04, z + (dx ? k : 0), dx ? w : .1, .03, dx ? .1 : d, '#33373b'); for (const q of [-1, 1]) roof.box(x + (dx ? q * .4 : 0), y + .04, z + (dx ? 0 : q * .4), dx ? .3 : .6, .03, dx ? .6 : .3, '#33373b'); }
    else if (r() < .7) { const g = zn === 'beach' ? ['#7d9a4a', '#93ab5c'] : ['#4f7a34', '#658f3e', '#3f6a30']; for (let k = 0; k < 9; k++) { const a = r() * 6.28, px = x + Math.cos(a) * w * .36, pz = z + Math.sin(a) * d * .38, R = .13 + r() * .13; roof.geo(at(new THREE.IcosahedronGeometry(R, 1).scale(1, .8, 1), px, y + .1, pz), this.pick(g)); if (r() < .5) roof.geo(at(new THREE.IcosahedronGeometry(.045, 0), px + .05, y + .13 + R * .7, pz), this.pick(['#f4f1e8', '#f2c230', '#e0567c', '#f4f1e8'])); } }
    if (zn === 'legacy' || zn === 'midtown') for (const q of [-1, 1]) { const ax = dx ? 0 : q, az = dx ? q : 0; roof.box(x + ax * (w / 2), y + .42, z + az * (d / 2), dx ? w : .04, .04, dx ? .04 : d, '#2f3337'); for (const e of [-.45, 0, .45]) roof.box(x + ax * (w / 2) + (dx ? e * w : 0), y, z + az * (d / 2) + (dx ? 0 : e * d), .04, .44, .04, '#2f3337'); }
    (palm ? this.palms : this.trees).push({ x, z, y: y + .02, s: palm ? .85 + r() * .3 : .62 + r() * .28, street: true });
  }
  // A raised stone planter with seating round the edge, for squares and gaps between buildings
  planter(x, z, s, size = 3.2) {
    const roof = this.B.roof, y = KERB, c = this.pick(['#b9b2a4', '#a89f92', '#c4bcab']); for (const q of [-1, 1]) { roof.box(x + q * (size / 2 - .17), y, z, .34, .52, size, c); roof.box(x, y, z + q * (size / 2 - .17), size - .68, .52, .34, c); } roof.top(x, y + .44, z, size - .6, size - .6, '#54402f');
    for (let k = 0; k < 14; k++) { const a = this.r() * 6.28, d = (.35 + this.r() * .5) * (size / 2 - .4), R = .16 + this.r() * .17; roof.geo(at(new THREE.IcosahedronGeometry(R, 1).scale(1, .85, 1), x + Math.cos(a) * d, y + .5, z + Math.sin(a) * d), this.pick(['#4f7a34', '#658f3e', '#7d9a4a'])); }
    this.trees.push({ x, z, y: y + .42, s, street: true }); this.col.box(x, z, size, size, 1.0);
  }
  // Gaps between buildings: a pocket park or a small car park
  gap(x, z, a, b, zn) {
    if (this.r() < .4) { this.planter(x, z, .95, 4); for (const q of [-1, 1]) this.props.push({ t: 'bench', x: x + q * 4.6, z, a: q * Math.PI / 2 }); this.B.pave.top(x, KERB + .03, z, 14, 14, '#c9bfae'); return; }
    const m = this.B.mark, dx = a && !(b && this.r() < .5) ? a : 0, dz = dx ? 0 : b, h = Math.atan2(dx, dz); this.B.roof.top(x, KERB + .03, z, 15, 15, '#4a4c50');
    for (let k = -3; k <= 2; k++) { const o = (k + .5) * 2.8; m.top(x + dz * o - dx * 1.6 + (dx ? 0 : 0), KERB + .05, z + dx * o - dz * 1.6, dx ? 5.2 : .1, dx ? .1 : 5.2, '#e4e4de'); if (k < 2 && this.r() < .8) this.spots.push({ x: x + dz * (o + 1.4) - dx * 1.6, z: z + dx * (o + 1.4) - dz * 1.6, dx, dz, h, zone: zn }); }
    this.props.push({ t: 'psign', x: x + dx * 7 + dz * 7, z: z + dz * 7 + dx * 7, a: h });
  }
  shelter(X, Z, dx, box, flat, yaw) {
    const g = '#a9c9d6', f = '#3c4247'; box(0, 25.75, .35, 4.2, 1.75, .05, g); for (const k of [-2.1, 2.1]) { box(k, 25.75, 0, .09, 2.45, .09, f); box(k, 26.95, 0, .09, 2.45, .09, f); } box(2.1, 26.35, .3, .05, 1.8, 1.1, '#f0a83a'); box(0, 26.4, 2.45, 4.7, .12, 1.7, f); box(-.4, 26.05, .42, 2.6, .07, .42, '#8a5f3e'); for (const k of [-1.4, .6]) box(k, 26.05, 0, .07, .42, .36, f);
    this.flags.push({ x: X(-3.4, 27.3), y: KERB, z: Z(-3.4, 27.3), a: yaw }); flat(0, 27.83, 15, .34, '#e2b23a', KERB + .018); for (let k = -7; k <= 7; k += 1.4) flat(k, 29.4, .8, .12, '#e2b23a', .028); flat(0, 30.8, 15.6, .12, '#e2b23a', .028);
    this.col.box(X(0, 25.75), Z(0, 25.75), dx ? .3 : 4.3, dx ? 4.3 : .3, 3); this.seats.push({ kind: 'bench', x: X(-.4, 26.05), y: KERB, z: Z(-.4, 26.05), a: yaw });
  }

  // The building for a stop: always the brightest thing on its street.
  landmark(cx, cz, zn, stop) {
    const { dx, dz, side } = stop.spot, h = { downtown: 46, midtown: 27, legacy: 21, heights: 17, beach: 17, port: 17 }[zn], style = { downtown: 'glass', midtown: 'strip', legacy: 'grid', heights: 'strip', beach: 'stucco', port: 'grid' }[zn];
    const w = dx ? 18 : 34, d = dx ? 34 : 18, x = cx + dx * 14, z = cz + dz * 14, top = this.tower(x, z, w, d, h, style, '#dfe3e8', { shop: true });
    if (stop.name) this.marquee(stop, x, z, top);
    const c = new THREE.Color(stop.color || '#8d9299'); this.B.roof.top(x + dx * 11.5, KERB + .03, z + dz * 11.5, dx ? 5 : 16, dx ? 16 : 5, '#' + c.clone().multiplyScalar(.55).getHexString());
    if (inSquare(cx - 17, cz)) for (const e of [-4.4, 4.4]) this.screen(cx - 17, 6.4, cz + 14 + e, -1, 0, 6.8, 1); // its side wall faces Runtime Square
    // something modest behind it
    const bx = cx - dx * 14, bz = cz - dz * 14; if (zn !== 'heights') this.tower(bx, bz, dx ? 16 : 30, dx ? 30 : 16, h * .6, zn === 'downtown' ? 'grid' : 'brick', '#c9b8a4');
    else { this.planter(bx, bz, 1.15, 4.4); this.planter(bx + (dx ? 0 : 9), bz + (dx ? 9 : 0), .95); }
  }

  // The signs of a stop (brands.js): on the roof, above the door, two over the pavement and its picture on a big screen
  marquee(stop, x, z, top) {
    const { dx, dz } = stop.spot, face = Math.atan2(dx, dz), map = this.brands.sheet(stop), mat = new THREE.MeshBasicMaterial({ map, alphaTest: .5 }), tall = 26 * PARTS.roof[3] / PARTS.roof[2]; this.neon.push(mat);
    this.scene.add(new THREE.Mesh(boards([['front', x + dx * 9.35, 7.6, z + dz * 9.35, 20, face], ['roof', x + dx * 7, top + 1 + tall / 2, z + dz * 7, 26, face], ...[-1, 1].map(s => ['blade', x + dx * 10.4 + dz * s * 15, 10.5, z + dz * 10.4 + dx * s * 15, 8.5, face + Math.PI / 2, true])]), mat));
    this.col.box(x + dx * 7, z + dz * 7, dx ? .4 : 26, dx ? 26 : .4, 1 + tall, top); this.B.roof.box(x + dx * 6.6, top, z + dz * 6.6, dx ? .3 : 22, 2.4, dx ? 22 : .3, '#34373b');
    const h = Math.min(9, top - 12.2); if (this.lite || !stop.banner || h < 4) return; const y = 10.9 + h / 2, shot = new THREE.MeshBasicMaterial({ map }); this.shots.push(shot);
    this.B.roof.box(x + dx * 9.12, y - h / 2 - .25, z + dz * 9.12, dx ? .3 : h * 2 + .5, h + .5, dx ? h * 2 + .5 : .3, '#1c1e22'); this.scene.add(new THREE.Mesh(boards([['screen', x + dx * 9.3, y, z + dz * 9.3, h * 2, face, false, true]]), shot));
  }

  perimeter(cx, cz, f) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) f(cx + a * 16, cz + b * 16, a, b); }
  zone_heights(cx, cz) {
    this.perimeter(cx, cz, (x, z, a, b) => {
      if (this.r() < .16) { this.trees.push({ x, z, s: 1.1 }); return; }
      const w = 8 + this.r() * 3, d = 8 + this.r() * 3, h = this.r() < .4 ? 6.8 : 3.4, col = this.pick(['#f0e6d2', '#e7c9a9', '#cfe0dc', '#f2d3c4', '#dcdcd0']);
      const top = this.tower(x, z, w, d, h, 'stucco', col, { parapet: false }), k = this.B.roof, rc = this.pick(['#a8492f', '#8f4a36', '#5e6468']), c = new THREE.Color(rc), W = w / 2 + .6, D = d / 2 + .6, H = top + 2.6;
      this.air.add({ x, z, w: W * 2, d: D * 2, low: () => top - .5, top: l => top + 2.6 * (1 - Math.abs(l) / W) }); const n = new THREE.Vector3(0, W, 2.6).normalize(); // gabled roof
      k.quad([x - W, top, z + D], [x, H, z + D], [x, H, z - D], [x - W, top, z - D], [-n.z, n.y, 0], [0, 0, 1, 1], c); k.quad([x, H, z + D], [x + W, top, z + D], [x + W, top, z - D], [x, H, z - D], [n.z, n.y, 0], [0, 0, 1, 1], c);
      const cw = new THREE.Color(col); for (const s of [1, -1]) { const A = [x - s * W, top, z + s * D], Bq = [x + s * W, top, z + s * D], P = [x, H, z + s * D]; k.quad(A, Bq, P, P, [0, 0, s], [0, 0, 1, 1], cw); }
      { const f = b ? [0, b] : [a, 0], [fx, fz] = f, half = fz ? d / 2 : w / 2, at = (l, o) => [x + fx * o + fz * l, z + fz * o + fx * l], bx = (l, o, y, wl, hh, wo, c, B = k) => { const [X, Z] = at(l, o); B.box(X, KERB + y, Z, fz ? wl : wo, hh, fz ? wo : wl, c); }; // the way in: a door with a step, a path to the pavement and a hedge on both sides of it
        bx(0, half + (8 - half) / 2, -.02, 1.5, .05, 8 - half, '#c9bfae'); bx(0, half + .45, 0, 1.9, .16, .9, '#b7b0a3'); bx(0, half + .04, .16, 1.1, 2.15, .12, '#5a4330'); bx(0, half + .5, 2.5, 2.2, .12, 1.1, rc); for (const s of [-1, 1]) { bx(s * 4.2, 7.4, 0, 6, .75, .6, '#4d7a3a'); bx(s * 4.2, 7.4, .75, 5.8, .1, .45, '#5b8a40'); const [X, Z] = at(s * 4.2, 7.4); this.col.box(X, Z, fz ? 6 : .6, fz ? .6 : 6, 1); } }
      if (this.r() < .45) { k.top(x + a * 1, KERB + .04, z + (b || 1) * 6.6, 5, 2.6, '#39b3c6'); }
      this.trees.push({ x: x + 6.4, z: z + 6.2, s: .55 + this.r() * .3 });
    });
  }
  zone_park(cx, cz) {
    const { roof } = this.B; roof.top(cx, KERB + .02, cz, 50, 2.6, '#c9b48a'); roof.top(cx, KERB + .02, cz, 2.6, 50, '#c9b48a');
    roof.geo(at(new THREE.CircleGeometry(14.6, 40), cx, KERB + .03, cz, 0, -Math.PI / 2), '#b7aa8c');
    const pond = new THREE.Mesh(new THREE.CircleGeometry(13, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#17616b', roughness: .08, metalness: .2, normalMap: this.waterN, normalScale: new THREE.Vector2(.2, .2) }));
    pond.position.set(cx, KERB + .05, cz); pond.receiveShadow = true; this.scene.add(pond);
    roof.geo(at(new THREE.CylinderGeometry(1.2, 1.6, .5, 16), cx, KERB + .25, cz), '#a9a49a');
    for (let k = 0; k < 26; k++) { const a = this.r() * 6.28, d = 17 + this.r() * 10, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (Math.abs(x - cx) > 2.6 && Math.abs(z - cz) > 2.6 && Math.abs(x - cx) < 23 && Math.abs(z - cz) < 23) this.trees.push({ x, z, s: .8 + this.r() * .6 }); }
    for (const [a, b] of [[-5, 17], [5, -17], [17, 5], [-17, -5]]) this.props.push({ t: 'bench', x: cx + a, z: cz + b, a: a * a > 30 ? (a > 0 ? -1 : 1) * Math.PI / 2 : b > 0 ? Math.PI : 0 });
  }
  zone_port(cx, cz, i, j) {
    const cols = ['#b5402f', '#2f6f9a', '#d2902a', '#3d7a55', '#7a7f85', '#8c3f5c'];
    if ((i + j) % 2) { // warehouses
      for (const s of [-1, 1]) { const t = this.tower(cx, cz + s * 12.5, 44, 20, 9, 'strip', this.pick(['#a9b2b5', '#b3a48c', '#8fa3a8'])); if (s > 0) this.billboard(cx, t + 3.4, cz + 20, 0, 1, 14); }
      return;
    }
    for (let a = -2; a <= 2; a++) for (let b = -1; b <= 1; b++) { // container stacks with lanes between
      if (this.r() < .22) continue; const n = 1 + (this.r() * 3 | 0), x = cx + a * 8.6, z = cz + b * 15;
      const gap = {}; for (let k = 0; k < n; k++) for (const q of [-1.3, 1.3]) if (k < 1 || this.r() < .85) { const c = this.pick(cols); if (!gap[q]) this.container(x + q, KERB + k * 2.6, z, c); } else gap[q] = true; // nothing on top of a gap
      this.col.box(x, z, 5.1, 12.2, n * 2.6); this.boxes.push({ x, z, w: 5, d: 12, y0: 0, y1: n * 2.6, col: '#8a5a48' });
    }
  }
  container(x, y, z, col) { this.B.roof.box(x, y, z, 2.4, 2.55, 12, col); for (const s of [-1, 1]) this.B.roof.box(x, y + .1, z + s * 6.02, 2.1, 2.3, .06, '#' + new THREE.Color(col).multiplyScalar(.7).getHexString()); }

  beach() {
    const { roof } = this.B, r = this.r;
    for (let x = -330; x <= 330; x += 22) if (Math.abs(x) > 16) this.palms.push({ x: x + r() * 6, z: 265 + r() * 5, s: .95 + r() * .4 });
    // Camps: an umbrella with towels or loungers beside it. People move in by themselves, see beach.js
    this.camps = []; const q0 = T.rng(515), clear = (x, z) => Math.abs(x) > 52 && ![-230, -140, 90, 190].some(t => Math.abs(x - t) < 7 && z > 283) && !(Math.abs(x + 96) < 14 && z < 285) && Math.hypot(x + 64, z - 281) > 8 && !(Math.abs(x - 128) < 13 && z > 283) && ![[66, 292], [-70, 293], [-196, 294], [262, 293]].some(([a, b]) => Math.hypot(x - a, z - b) < 9.5) && !this.camps.some(c => Math.hypot(c.x - x, c.z - z) < 6.6);
    for (let k = 0; k < 900 && this.camps.length < 54; k++) {
      const x = (q0() < .66 ? 150 : 322) * (q0() * 2 - 1), z = strand(x, 279.5 + q0() * 24); if (!clear(x, z)) continue; const a = (q0() - .5) * .7, s = Math.sin(a), c = Math.cos(a), spots = [], at2 = (l, f) => [x + c * l + s * f, z - s * l + c * f];
      this.props.push({ t: 'para' + ((q0() * 4) | 0), x, z, a: q0() * 6 }); for (const e of q0() < .7 ? [-1, 1] : [1]) { const [px, pz] = at2(e * 1.25, .25), lounger = q0() < .5; spots.push({ x: px, z: pz, h: a, lounger }); if (lounger) this.props.push({ t: 'lounger', x: px, z: pz, a }); else { this.towel(px, pz, a, q0); this.seats.push({ kind: 'towel', x: px, y: groundHeight(px, pz), z: pz, a }); } }
      if (q0() < .6) { const [px, pz] = at2(.1, -.95); this.props.push({ t: 'cooler', x: px, z: pz, a: a + .3 }); } if (q0() < .25) { const [px, pz] = at2(2.5, -.5); this.props.push({ t: 'surf' + ((q0() * 2) | 0), x: px, z: pz, a: a + q0() }); } this.camps.push({ x, z, spots });
    }
    { const { x, z } = { x: 128, z: 291 }, y = groundHeight(x, z); for (const e of [-1, 1]) { roof.box(x, y - .4, z + e * 4.6, .12, 2.9, .12, '#e8e2d5'); this.col.round(x, z + e * 4.6, .15, 3); } for (let k = 0; k < 5; k++) roof.box(x, y + 1.35 + k * .25, z, .025, k === 4 ? .08 : .025, 9.2, k === 4 ? '#f4f1ea' : '#2b3338'); for (let k = -15; k <= 15; k++) roof.box(x, y + 1.35, z + k * .3, .02, 1, .02, '#2b3338'); // volleyball net and lines
      for (const [ox, oz, w, d] of [[-8, 0, .1, 8], [8, 0, .1, 8], [0, -4, 16, .1], [0, 4, 16, .1]]) for (let k = 0; k < 8; k++) { const X = x + ox + (w > 1 ? (k - 3.5) * 2 : 0), Z = z + oz + (d > 1 ? k - 3.5 : 0); roof.top(X, groundHeight(X, Z) + .035, Z, w > 1 ? 2 : w, d > 1 ? 1 : d, '#2f7fb8'); } }
    { const x = -64, z = 281, y = 0; for (let k = 0; k < 9; k++) { const a = k * .7; roof.geo(at(new THREE.IcosahedronGeometry(.2, 0), x + Math.cos(a) * .72, y + .08, z + Math.sin(a) * .72, a), '#8d8880'); } for (let k = 0; k < 4; k++) roof.geo(at(new THREE.CylinderGeometry(.08, .1, 1, 6).rotateZ(1.1).translate(.2, 0, 0).rotateY(k * 1.57 + .3), x, y + .25, z), '#4a3222'); for (let k = 0; k < 4; k++) { const a = k * 1.45 + .5; roof.geo(at(new THREE.CylinderGeometry(.19, .19, 1.3, 8).rotateZ(Math.PI / 2), x + Math.sin(a) * 2.15, y + .19, z + Math.cos(a) * 2.15, a), '#7a5a3e'); } this.fire = { x, z }; }
    for (const [x, z] of [[74, 303], [-118, 302.5], [214, 303]]) { const y = groundHeight(x, z); for (const [a, b, h, r2] of [[0, 0, .5, .3], [.45, .1, .32, .2], [-.4, .2, .3, .2], [.1, -.45, .28, .18]]) { roof.geo(at(new THREE.CylinderGeometry(r2 * .75, r2, h, 10), x + a, y + h / 2, z + b), '#d9b87c'); roof.geo(at(new THREE.ConeGeometry(r2 * .8, .2, 10), x + a, y + h + .1, z + b), '#cba768'); } } // sandcastles
    for (const x of [-230, -140, 90, 190]) { // lifeguard towers
      for (const a of [-1, 1]) for (const b of [-1, 1]) roof.box(x + a * 1.2, -.6, 292 + b * 1.2, .16, 3, .16, '#d8d2c4');
      roof.box(x, 2.2, 292, 3.4, .16, 3.4, '#d8d2c4'); roof.box(x, 2.36, 292, 2.2, 2, 2.2, '#3f9fb8'); roof.box(x, 4.36, 292, 3, .16, 3, '#e8503a'); this.col.box(x, 292, 2.8, 2.8, 4);
    }
  }

  towel(x, z, a, r) {
    const [c1, c2] = [['#f4f1ea', '#e8503a'], ['#2f9bb3', '#f4f1ea'], ['#f3c13a', '#f4f1ea'], ['#e87aa6', '#fbe3ec'], ['#54b88a', '#f4f1ea']][(r() * 5) | 0], s = Math.sin(a), c = Math.cos(a), k = this.B.roof, y = (l, f) => { const X = x + c * l + s * f, Z = z - s * l + c * f; return [X, groundHeight(X, Z) + .035, Z]; };
    for (let n = 0; n < 7; n++) { const f0 = -.98 + n * .28, f1 = f0 + .28; k.quad(y(-.48, f1), y(.48, f1), y(.48, f0), y(-.48, f0), [0, 1, 0], [0, 0, 1, 1], new THREE.Color(n % 2 ? c1 : c2)); }
  }
  // Benches, telescopes and arcade machines on the pier; showers and telescopes along the sand
  promenade() {
    for (const z of [276, 288, 300, 320, 340, 360]) this.props.push({ t: 'bench', x: z > 325 ? -8 : z % 24 ? 8 : -8, z, a: (z > 325 ? 1 : z % 24 ? -1 : 1) * Math.PI / 2 }); for (const [x, z, a] of [[-6.5, 390, 0], [6.5, 390, 0], [44.6, 340, Math.PI / 2]]) this.props.push({ t: 'scope', x, z, a });
    for (const z of [316, 326, 334]) this.props.push({ t: 'arcade', x: -3.6, z, a: Math.PI / 2 }); this.props.push({ t: 'vending', x: -3.6, z: 344, a: Math.PI / 2 });
    for (const x of [-250, -178, -66, 66, 150, 222]) { this.props.push({ t: 'shower', x, z: 271.5, a: 0 }); this.props.push({ t: 'scope', x: x + 14, z: 270, a: 0 }); this.props.push({ t: 'bench', x: x + 18, z: 270, a: 0 }); } for (const x of [-150, -40, 104, 190]) this.props.push({ t: 'cart', x, z: 271, a: Math.PI });
  }

  ramps() {
    for (const r of RAMPS) {
      const g = new THREE.BufferGeometry(), W = r.w / 2, L = r.l / 2, H = r.y;
      const A = [-W, 0, -L], B = [W, 0, -L], C = [W, 0, L], D = [-W, 0, L], E = [W, H, L], F = [-W, H, L];
      g.setAttribute('position', new THREE.Float32BufferAttribute([A, F, E, A, E, B, D, C, E, D, E, F, A, D, F, B, E, C].flat(), 3)); g.computeVertexNormals();
      this.B.roof.geo(at(g, r.x, .02, r.z, r.h), '#c8822e');
      const s = Math.sin(r.h), c = Math.cos(r.h); // chevrons
      const tilt = Math.atan2(r.y, r.l);
      for (let k = -1; k <= 1; k++) this.B.roof.geo(at(new THREE.PlaneGeometry(r.w * .9, .8).rotateX(-Math.PI / 2).rotateX(-tilt), r.x + s * k * 3.5, (k * 3.5 / r.l + .5) * r.y + .07, r.z + c * k * 3.5, r.h), '#f7f3e8');
    }
  }

  hills() {
    const r = T.rng(77), land = new THREE.Mesh(N.hillMesh(), this.meadowMat); land.receiveShadow = land.castShadow = true; this.scene.add(...split(land, 220));
    const signZone = (x, z) => z < -385 && z > -475 && Math.abs(x + 90) < 128;
    for (let i = 0; i < 620; i++) {
      const x = -520 + r() * 940, z = -290 - r() * 330, grove = Math.sin(x * .03 + 2) + Math.sin(z * .045 + x * .02); if (grove < .1 && r() < .72 || Math.abs(x - N.trackX(z)) < 9 || Math.hypot(x - N.MILL.x, z - N.MILL.z) < 17 || signZone(x, z)) continue;
      const y = N.hillHeight(x, z); if (y > .5 && x < 104) this.trees.push({ x, y: y - .25, z, s: .8 + r() * .85, wild: true });
    }
    this.col.box(0, -626, 1300, 12, 300).air = true; // the far mountains are as far as you can go, except by boat
    const gate = N.trackX(-274); for (const [a, b] of [[-344, gate - 7], [gate + 7, 279], [297, 344]]) { this.col.box((a + b) / 2, -274.4, b - a, .5, 1.1); this.B.roof.box((a + b) / 2, .55, -274.4, b - a, .35, .1, '#c9ccce'); for (let x = a; x <= b; x += 6) this.B.roof.box(x, 0, -274.6, .2, .8, .2, '#8a8d8f'); }
    this.windmill(r);
    // Your name, up on the hill
    const text = this.site.hillSign.toUpperCase(), step = Math.min(17, 200 / text.length), x0 = -90 - (text.length - 1) * step / 2;
    this.hillMat = []; const cache = {};
    [...text].forEach((ch, i) => {
      if (ch === ' ') return; const map = cache[ch] ||= T.hillLetter(ch), x = x0 + i * step, z = -452 + Math.sin(i * 1.7) * 2, y = N.hillHeight(x, z);
      const mat = new THREE.MeshStandardMaterial({ map, color: '#cfcac0', alphaTest: .5, side: THREE.DoubleSide, roughness: .8, emissive: '#fff3dc', emissiveMap: map, emissiveIntensity: 0 }); this.hillMat.push(mat);
      const l = new THREE.Mesh(new THREE.PlaneGeometry(step * .95, step * 1.5), mat); l.position.set(x, y + step * .85, z); l.rotation.y = .2; l.castShadow = false; this.scene.add(l);
      for (const s of [-.25, .25]) this.B.roof.box(x + s * step, y - 3, z - 1, .3, step + 3, .3, '#6b6b66');
    });
  }

  // Straight out of the reference painting: stone base, tarred boards, six lattice sails
  windmill(r) {
    const { x, z } = N.MILL, y = N.hillHeight(x, z), k = this.B.roof, g = (geo, col) => k.geo(geo, col), wood = ['#6e4a30', '#7c5436', '#61412a'];
    g(at(new THREE.CylinderGeometry(4.6, 5.2, 3, 12), x, y + 1.2, z), '#a89a86'); g(at(new THREE.CylinderGeometry(6.2, 6.2, .3, 12), x, y + 2.9, z), '#5d4029'); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; k.box(x + Math.cos(a) * 6, y + 3, z + Math.sin(a) * 6, .14, 1, .14, '#5d4029'); } g(at(new THREE.TorusGeometry(6, .09, 5, 24), x, y + 4, z, 0, Math.PI / 2), '#5d4029');
    for (let i = 0; i < 9; i++) g(at(new THREE.CylinderGeometry(4.1 - (i + 1) * .2, 4.16 - i * .2, 1.35, 12), x, y + 3.7 + i * 1.33, z), wood[i % 3]); g(at(new THREE.SphereGeometry(2.7, 14, 8, 0, 6.3, 0, 1.6).scale(1, 1.1, 1), x, y + 15.5, z), '#4c3423');
    for (const [a, h] of [[.5, 6], [2, 9.5], [-.7, 11.5]]) { const q = 4 - h * .14; g(at(new THREE.BoxGeometry(.9, 1.2, .3), x + Math.sin(a) * q, y + h, z + Math.cos(a) * q, a), '#dff0f6'); } g(at(new THREE.BoxGeometry(1.5, 2.6, .5), x + Math.sin(.5) * 5, y + 1.3, z + Math.cos(.5) * 5, .5), '#3d2a1c');
    const b = new Builder(), w = '#5a4230'; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, put = (geo, c) => b.geo(geo.applyMatrix4(new THREE.Matrix4().makeRotationZ(a)), c); put(new THREE.BoxGeometry(.26, 11.5, .26).translate(0, 5.75, 0), w); for (const s of [.75, 1.5]) put(new THREE.BoxGeometry(.1, 8.2, .08).translate(s, 7.3, 0), w); for (let q = 0; q < 9; q++) put(new THREE.BoxGeometry(1.6, .1, .08).translate(.75, 3.3 + q, 0), w); put(new THREE.PlaneGeometry(1.35, 7.8).translate(.8, 7.3, -.05), '#efe6d2'); }
    b.geo(at(new THREE.CylinderGeometry(.6, .6, 1.2, 10), 0, 0, 0, 0, Math.PI / 2), '#3d2a1c'); this.sails = new THREE.Group(); this.sailMesh = b; this.sails.position.set(x + Math.sin(.5) * 3.7, y + 15.4, z + Math.cos(.5) * 3.7); this.sails.rotation.set(0, .5, 0); this.col.round(x, z, 5.4, y + 18);
    for (const [ox, oz, s, c] of [[-13, 7, 1, '#8a5f3e'], [14, -5, .8, '#7a5236'], [17, 5, .65, '#93684a']]) { const X = x + ox, Z = z + oz, Y = N.hillHeight(X, Z) - .5; k.box(X, Y, Z, 5 * s, 3.6 * s, 4.4 * s, c); const W = 3 * s, H = 2 * s, D = 2.7 * s, t = Y + 3.6 * s, n = new THREE.Vector3(0, W, H).normalize(), rc = new THREE.Color('#b0583a'), cw = new THREE.Color(c); k.quad([X - W, t, Z + D], [X, t + H, Z + D], [X, t + H, Z - D], [X - W, t, Z - D], [-n.z, n.y, 0], [0, 0, 1, 1], rc); k.quad([X, t + H, Z + D], [X + W, t, Z + D], [X + W, t, Z - D], [X, t + H, Z - D], [n.z, n.y, 0], [0, 0, 1, 1], rc); for (const q of [1, -1]) k.quad([X - q * W, t, Z + q * D], [X + q * W, t, Z + q * D], [X, t + H, Z + q * D], [X, t + H, Z + q * D], [0, 0, q], [0, 0, 1, 1], cw); this.col.box(X, Z, 5 * s, 4.4 * s, Y + 5); }
    for (let q = -300; q > -560; q -= 4.2) { const X = N.trackX(q) + 5.6, Y = N.hillHeight(X, q); if (r() < .06) continue; k.box(X, Y - .3, q, .16, 1.4, .16, '#7a5a3e'); const X2 = N.trackX(q - 4.2) + 5.6, Y2 = N.hillHeight(X2, q - 4.2); for (const h of [.5, .92]) { const d = new THREE.Vector3(X2 - X, Y2 - Y, -4.2), m = new THREE.BoxGeometry(.07, .12, d.length()); m.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize())); k.geo(at(m, (X + X2) / 2, (Y + Y2) / 2 + h, q - 2.1), '#8a6848'); } }
  }

  pier() {
    const b = new Builder(), wood = '#9b7a55', w = PIER, k = WHEEL_DECK;
    for (let z = w.z0; z < w.z1; z += 2) b.box(0, -.25, z + 1, 18, .4, 1.92, z % 4 ? wood : '#8d6d4a');
    for (let z = k.z0; z < k.z1; z += 2) b.box((k.x0 + k.x1) / 2, -.25, z + 1, k.x1 - k.x0, .4, 1.92, z % 4 ? '#93724e' : wood);
    for (let z = 292; z < 392; z += 12) for (const x of [-8, 8]) b.geo(at(new THREE.CylinderGeometry(.4, .4, 7, 8), x, -3.6, z), '#5d4a37');
    for (let z = k.z0 + 3; z < k.z1; z += 11) for (const x of [24, 44]) b.geo(at(new THREE.CylinderGeometry(.4, .4, 7, 8), x, -3.6, z), '#5d4a37');
    for (const [x, z, c] of [[-6, 312, '#e8503a'], [-6, 330, '#2f9bb3'], [-6, 348, '#f3c13a']]) { // stalls
      b.box(x, KERB, z, 3.6, 2.7, 6, '#efe7d6'); b.box(x + .5, KERB + 2.7, z, 5.2, .3, 6.8, c); this.col.box(x, z, 3.6, 6, 3); this.footprints.push([x, z, 3.6, 6]);
    }
    this.scene.add(b.mesh(this.mat.roof)); this.sails.add(this.sailMesh.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }))); this.scene.add(this.sails);
    // Ferris wheel
    const g = new THREE.Group(), R = 19, B = new Builder(), cols = ['#ff5c7a', '#ffcf5c', '#4fd2ff', '#7ef0a0'];
    for (const s of [-1.6, 1.6]) { B.geo(at(new THREE.TorusGeometry(R, .22, 6, 48), 0, 0, s), '#f2f2ee'); B.geo(at(new THREE.TorusGeometry(R * .55, .14, 6, 40), 0, 0, s), '#f2f2ee'); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; for (const s of [-1.6, 1.6]) B.geo(at(new THREE.BoxGeometry(.16, R, .16).translate(0, R / 2, 0), 0, 0, s, 0, 0, a), '#e6e6e0'); }
    B.geo(at(new THREE.CylinderGeometry(1, 1, 4.6, 14), 0, 0, 0, 0, Math.PI / 2), '#e8503a'); g.add(B.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .3 })));
    const bulbs = [], bc = []; for (let i = 0; i < 96; i++) { const a = i / 96 * Math.PI * 2; for (const s of [-1.9, 1.9]) { bulbs.push(Math.cos(a) * R, Math.sin(a) * R, s); const c = new THREE.Color(cols[(i >> 2) % 4]); bc.push(c.r, c.g, c.b); } }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bulbs, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
    this.bulbMat = new THREE.PointsMaterial({ size: 1.5, map: this.glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); g.add(new THREE.Points(bg, this.bulbMat));
    this.cabins = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, c = new Builder(); c.box(0, -2.6, 0, 1.9, 1, 2.2, cols[i % 4]); c.box(0, -.5, 0, 2.1, .22, 2.4, cols[i % 4]); for (const p of [-.85, .85]) for (const q of [-1, 1]) c.box(p, -1.6, q, .1, 1.1, .1, '#eee'); const m = c.mesh(this.mat.roof); m.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); g.add(m); this.cabins.push(m); }
    g.position.set(28, R + 4.2, 352); this.wheel = g; this.scene.add(g);
    const legs = new Builder(); for (const s of [-3, 3]) for (const q of [-1, 1]) legs.geo(at(new THREE.BoxGeometry(.7, 26, .7).translate(0, -13, 0), 28, R + 4.2, 352 + s, 0, 0, q * .42), '#f2f2ee');
    for (const s of [-2.1, 2.1]) for (const h of [.5, .95]) legs.box(28, KERB + h, 352 + s, 13, .07, .07, '#e8503a'); for (const e of [-6.5, 6.5]) for (const h of [.5, .95]) legs.box(28 + e, KERB + h, 352, .07, .07, 4.2, '#e8503a'); // a fence where the cabins swing low
    for (let k = -3; k <= 3; k++) for (const s of [-2.1, 2.1]) legs.box(28 + k * 6.5 / 3, KERB, 352 + s, .09, 1.02, .09, '#f2f2ee');
    for (const s of [-3, 3]) for (const q of [-1, 1]) this.col.round(28 + q * 10.1, 352 + s, .6, 4); this.scene.add(legs.mesh(this.mat.roof)); this.col.box(28, 352, 13.1, 4.3, 8); this.air.add({ x: 28, z: 352, w: R * 2 + 2, d: 4.4, soft: true, top: l => R + 4.2 + Math.sqrt(Math.max(0, (R + 1) ** 2 - l * l)), low: l => R + 4.2 - Math.sqrt(Math.max(0, (R + 1) ** 2 - l * l)) });
  }

  async finish(breathe) {
    this.putBoards();
    const std = o => weatherproof(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }));
    this.mat = { roof: std({ roughness: .88 }), boat: gloss(std({ roughness: .42, emissive: '#ffcf8a', emissiveIntensity: 0 })), pave: std({ roughness: .9, map: T.paving() }), mark: std({ roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) };
    this.dusk.push(this.mat.boat); this.airportPaint(std);
    for (const [i, s] of this.styles.entries()) { this.mat[s] = rooms(weatherproof(new THREE.MeshStandardMaterial({ vertexColors: true, ...T.facade(s, 40 + i, this.lite ? 512 : 1024), roughness: 1, metalness: s === 'glass' ? .25 : 0, emissive: '#fff', emissiveIntensity: 0 }), { key: HOMES.has(s) ? 'homes' : 'offices' }), HOMES.has(s)); this.lit.push(this.mat[s]); await breathe(); }
    this.mat.shop = shopRooms(new THREE.MeshStandardMaterial({ ...S.frontAtlas(), roughness: .5, emissive: '#fff', emissiveIntensity: 0 })); this.lit.push(this.mat.shop); await breathe();
    this.mat.signs = new THREE.MeshBasicMaterial({ map: S.signAtlas() }); await breathe(); this.mat.ads = S.screenMaterial(S.adAtlas(this.lite), surface.uTime); await breathe(); this.mat.wash = new THREE.MeshBasicMaterial({ vertexColors: true, map: T.uplight(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }); this.mat.wash.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <fog_fragment>', '#include <fog_fragment>\n#ifdef USE_FOG\n gl_FragColor.rgb-=fogColor*fogFactor;\n#endif'); }; /* haze only dims this light, it must not add its own colour to it */ this.mat.tube = new THREE.MeshBasicMaterial({ vertexColors: true }); this.mat.tick = new THREE.MeshBasicMaterial({ map: S.ticker() }); this.mat.marq = new THREE.MeshBasicMaterial({ map: S.marquees() }); this.mat.names = new THREE.MeshStandardMaterial({ map: T.streetNames(STREETS), roughness: .5 }); this.neon.push(this.mat.signs);
    for (const [k, c] of [['nsR', '#ff2a1a'], ['nsG', '#22ff88'], ['ewR', '#ff2a1a'], ['ewG', '#22ff88']]) { this.mat[k] = new THREE.MeshBasicMaterial(); this.mat[k].userData.c = new THREE.Color(c); }
    this.B.roof.calmTops(); for (const k in this.B) { const m = this.B[k].mesh(this.mat[k], { cast: !['pave', 'mark', 'names', 'signs', 'wash', 'ads', 'tube', 'tick', 'marq', 'nsR', 'nsG', 'ewR', 'ewG'].includes(k) }); this.scene.add(...(this.B[k].i.length > 24000 ? split(m, this.bare ? 60 : PITCH * 2) : [m])); await breathe(); }
    this.glowTex = T.glow();
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(this.beacons.flat(), 3));
    this.beaconMat = new THREE.PointsMaterial({ size: 5, map: this.glowTex, color: '#ff3020', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); this.scene.add(new THREE.Points(bg, this.beaconMat));
  }

  instanced(geo, mat, list, place, { cast = true } = {}) {
    const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
    list.forEach((e, i) => { o.position.set(e.x, e.y ?? groundHeight(e.x, e.z), e.z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); place(o, e, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); this.still.push(m); return m;
  }

  plants() {
    const r = T.rng(31), tree = new Builder(), palm = new Builder();
    tree.geo(at(new THREE.CylinderGeometry(.13, .27, 4.4, 8), 0, 2.2, 0), '#6b4a35'); tree.geo(at(new THREE.CylinderGeometry(.25, .46, .5, 8), 0, .2, 0), '#5f4230'); for (let k = 0; k < 5; k++) tree.geo(at(new THREE.ConeGeometry(.12, .7, 5).rotateZ(1.25).translate(.42, 0, 0).rotateY(k * 1.26 + .4), 0, .06, 0), '#5f4230'); for (const [a, q] of [[.4, .55], [2.6, .6], [4.4, .5]]) tree.geo(at(new THREE.CylinderGeometry(.06, .1, 2, 5).translate(0, 1, 0).rotateZ(q).rotateY(a), 0, 2.9, 0), '#6b4a35');
    for (let k = 0; k < 7; k++) palm.geo(at(new THREE.CylinderGeometry(.17 - k * .008, .2 - k * .008, 1.4, 6), Math.sin(k * .22) * .5, .65 + k * 1.28, 0, 0, 0, -.06 * k * .5), k % 2 ? '#8a6f50' : '#7a6146');
    for (let f = 0; f < 11; f++) {
      const g = new THREE.PlaneGeometry(.95, 4, 2, 6).rotateX(-Math.PI / 2).translate(0, 0, 2), P = g.attributes.position, up = f % 3 === 0 ? .9 : .35;
      for (let i = 0; i < P.count; i++) { const z = P.getZ(i), t = z / 4; P.setX(i, P.getX(i) * (1 - t * t * .85) * Math.min(1, t * 5 + .25)); P.setY(i, t * up * 2 - t * t * 3.1 - Math.abs(P.getX(i)) * .5); } g.computeVertexNormals();
      palm.geo(at(g, .5, 9.1, 0, f / 11 * 6.28 + r() * .3), f % 2 ? '#5d8f3a' : '#4b7a30');
    }
    const std = o => new THREE.MeshStandardMaterial({ roughness: .92, side: THREE.DoubleSide, vertexColors: true, ...o }), put = (o, e) => { o.scale.setScalar(e.s); o.rotation.y = e.x * 7.3; };
    const bark = weatherproof(std(), { sway: .5 }), leaves = weatherproof(std({ map: N.leafTexture(), alphaTest: .45 }), { sway: .5, key: 'leaf' }), inner = leaves.onBeforeCompile;
    leaves.onBeforeCompile = s => { inner(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); }; // both sides of a leaf share the crown's shading
    this.instanced(tree.mesh(bark).geometry, bark, this.trees, put); const crown = this.crown = this.instanced(N.leafyCrown(), leaves, this.trees, put), c = new THREE.Color(); this.trees.forEach((t, i) => crown.setColorAt(i, c.setHSL(.2 + r() * .1, .28, .62 + r() * .14).multiplyScalar(1.35)));
    const pm = weatherproof(std(), { sway: 1 }); this.instanced(palm.mesh(pm).geometry, pm, this.palms, put);
    for (const t of this.trees) if (!t.y || t.wild || t.street) this.col.round(t.x, t.z, .3 * Math.max(1, t.s), (t.y || 0) + 6); for (const t of this.palms) this.col.round(t.x, t.z, .32, (t.y || 0) + 6);
    const flat = N.growMap(groundHeight, (x, z) => z > -264.6 && z < -240 || x > -345 && x < -296 && z > -244 || (z < -256 || Math.abs(x) > 296) && landStreet(x, z, 1.6) || hilly(x, z) && (inHarbor(x, z) && z > -372 || LOTS.some(l => l(x, z)))); this.meadow = new N.Meadow(this.scene, flat, surface);
  }

  // Pools of light lie on the ground itself: each is cut where the height changes, so none of it hangs in the air
  // and crosses tyres and ankles. They are drawn before the shade under cars, which then stays dark.
  lightOnGround(list, mat) {
    const pos = [], uv = [], col = [], idx = [], c = new THREE.Color(), xs = [EDGE.w, EDGE.e, -9, 9, 46, -300, 300], zs = [258, 285, 326, 378, 392, -264, 264]; for (let i = 0; i <= COLS; i++) xs.push(X0 + i * PITCH - HALF, X0 + i * PITCH + HALF); for (let j = 0; j <= ROWS; j++) zs.push(Z0 + j * PITCH - HALF, Z0 + j * PITCH + HALF);
    const cut = (o, h, at) => [o - h, ...at.filter(v => v > o - h + .01 && v < o + h - .01).sort((a, b) => a - b), o + h], span = [];
    for (const q of list) {
      if (hilly(q.x, q.z)) { span.push(this.drape(q, pos, uv, col, idx, c.set(q.c || '#fff'))); continue; } const X = cut(q.x, q.s / 2, xs), Z = cut(q.z, q.s / 2, zs), from = pos.length / 3; c.set(q.c || '#fff');
      for (let i = 1; i < X.length; i++) for (let j = 1; j < Z.length; j++) {
        const mx = (X[i] + X[i - 1]) / 2, mz = (Z[j] + Z[j - 1]) / 2, y = groundHeight(mx, mz); if (y < -6) continue; const slope = mz > 262 && y < 0, n = pos.length / 3;
        for (const [x, z] of [[X[i - 1], Z[j - 1]], [X[i - 1], Z[j]], [X[i], Z[j]], [X[i], Z[j - 1]]]) { pos.push(x, (slope ? Math.min(0, groundHeight(x, z)) : y) + (y === KERB ? .06 : .035), z); uv.push((x - q.x) / q.s + .5, .5 - (z - q.z) / q.s); col.push(c.r, c.g, c.b); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
      }
      span.push([from, pos.length / 3]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); mat.vertexColors = true;
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = -2; m.out = i => { const p = g.attributes.position; for (let k = span[i][0]; k < span[i][1]; k++) p.setXYZ(k, 0, -50, 0); p.needsUpdate = true; }; this.scene.add(m); return m;
  }

  // The same light on a slope: a cloth of small squares that follows the ground
  drape(q, pos, uv, col, idx, c) {
    const n = 8, from = pos.length / 3, S = q.s * .82; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = i / n, v = j / n, x = q.x + (u - .5) * S, z = q.z + (v - .5) * S, y = groundHeight(x, z); pos.push(x, (y < -3 ? (q.y || 0) - .2 : y) + .06, z); uv.push(u, 1 - v); col.push(c.r, c.g, c.b); if (i < n && j < n) { const k = from + j * (n + 1) + i; idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } } return [from, pos.length / 3];
  }

  lampposts() {
    // Street banners differ by district: gold stars downtown, a sun over waves by the beach, stripes in Middleware
    const flags = { downtown: ['#c1272d', '#ffd34d'], beach: ['#12a5b5', '#fff0b8'], midtown: ['#5a3f94', '#ff9f6a'] };
    for (const zn of ['', 'downtown', 'beach', 'midtown']) {
      const list = this.lamps.filter(l => (flags[l.zn] ? l.zn : '') === zn), b = new Builder(); if (!list.length) continue; b.geo(at(new THREE.CylinderGeometry(.07, .13, 7.4, 6), 0, 3.7, 0), '#4a4f54'); b.box(0, 7.3, 1.3, .1, .1, 2.8, '#4a4f54'); b.box(0, 7.18, 2.7, .34, .14, .9, '#5d6368');
      if (zn) { const [c, k] = flags[zn], disc = (r, y, n = 20, ry = 0) => b.geo(at(new THREE.CylinderGeometry(r, r, .05, n).rotateX(ry).rotateZ(Math.PI / 2), 0, y, .5), k); b.box(0, 4.1, .5, .03, 1.9, .72, c); for (const y of [4.06, 6]) b.box(0, y, .45, .05, .05, .86, '#33373b'); if (zn === 'downtown') { disc(.2, 5.4, 5); disc(.13, 4.9, 5); disc(.09, 4.55, 5); } else if (zn === 'beach') { disc(.22, 5.4); for (const y of [4.4, 4.6, 4.8]) b.box(0, y, .5, .05, .07, .6, '#f7f3e8'); } else for (const y of [4.4, 4.8, 5.2, 5.6]) b.box(0, y, .5, .05, .16, .72, k); }
      const m = this.instanced(b.mesh(this.mat.roof).geometry, this.mat.roof, list, (o, e) => { o.rotation.y = e.a; }); list.forEach((l, i) => { l.m = m; l.i = i; });
    }
    const pos = [], pools = []; for (const l of this.lamps) { l.y ??= KERB; const x = l.x + Math.sin(l.a) * 2.7, z = l.z + Math.cos(l.a) * 2.7; pos.push(x, l.y + 7.1, z); pools.push({ x, z, s: 21, y: l.y }); }
    const g = new THREE.BufferGeometry(); this.lampPos = new THREE.Float32BufferAttribute(pos, 3); g.setAttribute('position', this.lampPos);
    this.lampMat = new THREE.PointsMaterial({ size: 3.4, map: this.glowTex, color: '#ffb45a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); const pts = new THREE.Points(g, this.lampMat); pts.frustumCulled = false; this.scene.add(pts);
    this.poolMat = new THREE.MeshBasicMaterial({ map: T.glow([[0, .8], [.4, .4], [.75, .1], [1, 0]]), color: '#ffbe78', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.pools = this.lightOnGround(pools, this.poolMat);
    // The light under each lamp, soft at the edges. Thin on a clear night, thick in rain and fog, and gone when you stand in it
    this.coneMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 } }, vertexShader: 'varying float vH,vOut; varying vec3 vN,vV; void main(){ vH=position.y/7.; vOut=smoothstep(3.4,8.,distance(instanceMatrix[3].xz,cameraPosition.xz)); vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.); vN=normalMatrix*mat3(instanceMatrix)*normal; vV=m.xyz; gl_Position=projectionMatrix*m; }', fragmentShader: '#include <clipping_planes_pars_fragment>\nvarying float vH,vOut; varying vec3 vN,vV; uniform float uK; void main(){ float e=abs(dot(normalize(vN),normalize(vV))), d=length(vV); gl_FragColor=vec4(vec3(1.,.68,.36)*uK*vOut*e*e*(.12+.88*vH*vH)*smoothstep(2.,9.,d)*(1.-smoothstep(90.,150.,d)),1.); gG=vec4(0.); }' });
    const o = new THREE.Object3D(); this.cones = new THREE.InstancedMesh(new THREE.CylinderGeometry(.22, 3.6, 7, 20, 1, true).translate(0, 3.5, 0), this.coneMat, pools.length); pools.forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.updateMatrix(); this.cones.setMatrixAt(i, o.matrix); }); this.cones.frustumCulled = false; this.cones.renderOrder = 3; this.scene.add(this.cones);
    this.lamps.forEach((l, i) => this.knock.push({ mesh: l.m, i: l.i, li: i, x: l.x, y: l.y, z: l.z, rot: l.a, rad: .25, kind: 'lamp', slow: .82 }));
  }

  makeProps() {
    for (const s of this.stops) if (s.spot) for (const k of [-3.6, 3.6]) this.props.push({ t: 'cone', x: s.spot.x + (s.spot.dx ? s.spot.dx * 1.4 : k), z: s.spot.z + (s.spot.dz ? s.spot.dz * 1.4 : k) });
    for (let k = 0; k < 26; k++) this.props.push({ t: 'crate', x: 456 + this.r() * 22, z: -178 + this.r() * 12 }); // in front of the cargo shed
    for (const r of RAMPS) for (const s of [-1, 1]) this.props.push({ t: 'cone', x: r.x - Math.sin(r.h) * 9 + Math.cos(r.h) * s * 4.6, z: r.z - Math.cos(r.h) * 9 + Math.sin(r.h) * s * 4.6 });
    const g = { meter: new Builder(), bench: new Builder(), cafe: new Builder(), cafeb: new Builder(), mail: new Builder(), psign: new Builder(), bin: new Builder(), hydrant: new Builder(), news: new Builder(), cone: new Builder(), crate: new Builder(), vending: new Builder(), atm: new Builder(), phone: new Builder(), cart: new Builder(), shower: new Builder(), scope: new Builder(), arcade: new Builder(), lounger: new Builder(), cooler: new Builder(), surf0: new Builder(), surf1: new Builder(), para0: new Builder(), para1: new Builder(), para2: new Builder(), para3: new Builder() };
    this.gadgets(g);
    g.bin.geo(at(new THREE.CylinderGeometry(.36, .3, 1, 10), 0, .5, 0), '#3f5a4a'); g.bin.geo(at(new THREE.CylinderGeometry(.4, .4, .1, 10), 0, 1.03, 0), '#2b3d33');
    g.hydrant.geo(at(new THREE.CylinderGeometry(.17, .2, .7, 8), 0, .35, 0), '#d8352a'); g.hydrant.geo(at(new THREE.SphereGeometry(.18, 8, 6), 0, .74, 0), '#d8352a'); g.hydrant.box(0, .42, 0, .6, .16, .16, '#e8c13a');
    g.meter.geo(at(new THREE.CylinderGeometry(.035, .045, 1.15, 6), 0, .57, 0), '#6a7177'); g.meter.box(0, 1.12, 0, .2, .3, .14, '#3c4247'); g.meter.geo(at(new THREE.CylinderGeometry(.1, .1, .14, 10).rotateX(Math.PI / 2), 0, 1.42, 0), '#3c4247'); g.meter.box(0, 1.3, .075, .12, .1, .01, '#9fd0c0');
    for (const q of [-.75, .75]) { g.bench.box(q, 0, 0, .07, .42, .45, '#33373b'); g.bench.box(q, .42, -.2, .07, .45, .06, '#33373b'); } for (const o of [-.14, .02, .18]) g.bench.box(0, .42, o, 1.8, .05, .13, '#9a6b42'); for (const o of [.58, .74]) g.bench.box(0, o, -.17, 1.8, .11, .04, '#9a6b42');
    for (const [k, a, b] of [['cafe', '#c8402f', '#f4efe2'], ['cafeb', '#2f7f93', '#f4efe2']]) { const c = g[k]; c.geo(at(new THREE.CylinderGeometry(.42, .42, .04, 14), 0, .72, 0), '#e8e2d5'); c.geo(at(new THREE.CylinderGeometry(.03, .03, 2.4, 6), 0, 1.2, 0), '#8d959c'); c.geo(at(new THREE.CylinderGeometry(.26, .28, .05, 12), 0, .03, 0), '#3c4247'); for (let q = 0; q < 8; q++) c.geo(at(new THREE.ConeGeometry(1.25, .5, 3, 1, true, q * Math.PI / 4, Math.PI / 4), 0, 2.35, 0), q % 2 ? a : b); for (const q of [-1, 1]) { c.box(q * .72, .4, 0, .4, .05, .4, a); c.box(q * .9, .45, 0, .05, .45, .4, a); for (const e of [-.16, .16]) for (const f of [-.16, .16]) c.box(q * .72 + e, 0, f, .035, .4, .035, '#3c4247'); } }
    g.mail.box(0, .15, 0, .55, .85, .5, '#24508f'); g.mail.geo(at(new THREE.CylinderGeometry(.25, .25, .55, 12, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).rotateZ(0), 0, 1.0, 0), '#24508f'); for (const q of [-.2, .2]) g.mail.box(q, 0, 0, .07, .15, .4, '#1d3557'); g.mail.box(0, .8, .255, .34, .05, .01, '#e9e9e4');
    g.psign.geo(at(new THREE.CylinderGeometry(.04, .04, 2.6, 6), 0, 1.3, 0), '#6a7177'); g.psign.box(0, 2.1, 0, .7, .7, .05, '#2f6fb0'); g.psign.box(-.1, 2.22, .03, .1, .46, .01, '#fff'); g.psign.box(.05, 2.58, .03, .22, .1, .01, '#fff'); g.psign.box(.05, 2.4, .03, .22, .1, .01, '#fff'); g.psign.box(.16, 2.45, .03, .08, .18, .01, '#fff');
    g.news.box(0, 0, 0, .6, 1.1, .5, '#2f6f9a'); g.news.box(0, .55, .26, .46, .4, .02, '#e9e9e4');
    g.cone.box(0, 0, 0, .55, .06, .55, '#e8602a'); g.cone.geo(at(new THREE.ConeGeometry(.2, .75, 10), 0, .43, 0), '#ff6a2a'); g.cone.geo(at(new THREE.CylinderGeometry(.1, .135, .16, 10), 0, .45, 0), '#fff');
    g.crate.box(0, 0, 0, 1.1, 1.1, 1.1, '#a87c4a'); g.crate.box(0, .5, 0, 1.14, .12, 1.14, '#8a6236');
    for (const t in g) {
      const list = this.props.filter(p => p.t === t); if (!list.length) continue;
      const m = this.instanced(g[t].mesh(this.mat.roof).geometry, this.mat.roof, list, (o, e) => { o.rotation.y = e.a || 0; });
      list.forEach((p, i) => this.knock.push({ mesh: m, i, x: p.x, y: groundHeight(p.x, p.z), z: p.z, rot: p.a || 0, rad: { crate: .7, bench: .8, cafe: .7, cafeb: .7, cart: .9, vending: .5, lounger: .7 }[t] || .35, kind: t, slow: t === 'hydrant' ? .9 : .97 }));
    }
    this.signposts(); this.knockMap = new Map(); for (const k of this.knock) { const q = `${k.x >> 3},${k.z >> 3}`; (this.knockMap.get(q) || this.knockMap.set(q, []).get(q)).push(k); }
    this.flying = [];
  }

  // Things to use. Every one faces +z; what each of them does is in things.js.
  gadgets(g) {
    const { vending: v, atm: a, phone: p, cart: c, shower: s, scope: t, arcade: q, lounger: l } = g, rod = (b, x, y, z, r, h, col, rx = 0, rz = 0) => b.geo(at(new THREE.CylinderGeometry(r, r, h, 8), x, y, z, 0, rx, rz), col), F = '#33373b';
    v.box(0, 0, 0, .95, 1.85, .78, '#d23b2f'); v.box(-.12, .62, .392, .6, 1.08, .02, '#10181d'); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) v.box(-.33 + x * .14, .68 + y * .26, .41, .09, .15, .02, ['#ffd34d', '#4fd2ff', '#f4f1ea', '#7ef0a0', '#ff8a5c'][(x + y * 3) % 5]); v.box(.33, .95, .395, .16, .5, .02, '#f4f1ea'); v.box(.33, 1.25, .41, .1, .12, .01, '#58e08a'); v.box(-.12, .22, .395, .6, .22, .02, '#1a1f22'); v.box(0, 1.72, .395, .85, .1, .02, '#f4f1ea');
    a.box(0, 0, 0, .7, 1.5, .55, '#0b4f9e'); a.box(0, 1.5, .02, .78, .26, .62, '#f4f1ea'); a.box(0, 1.0, .28, .46, .32, .02, '#0d1a20'); a.box(0, 1.03, .295, .4, .26, .01, '#7fd4ff'); a.box(0, .84, .33, .46, .05, .16, '#c3cacc'); a.box(0, .66, .28, .3, .04, .02, '#14181b');
    p.box(0, 0, 0, .14, 1.1, .14, F); p.box(0, 1.05, -.06, .62, .95, .08, '#2f6f9a'); for (const k of [-.31, .31]) p.box(k, 1.05, .1, .05, .95, .34, '#a9c9d6'); p.box(0, 2.0, .1, .7, .16, .46, '#0b4f9e'); p.box(0, 1.25, .03, .32, .5, .12, '#22272b'); p.box(-.09, 1.34, .12, .07, .3, .07, '#0e1012'); p.box(.07, 1.38, .1, .13, .16, .02, '#c3cacc');
    c.box(0, .42, 0, 1.7, .62, .85, '#f4f1ea'); c.box(0, .42, .43, 1.6, .2, .02, '#d8402f'); c.box(0, 1.04, 0, 1.8, .06, .95, '#c3cacc'); for (const k of [-.6, .6]) c.geo(at(new THREE.CylinderGeometry(.3, .3, .08, 14), k, .3, .44, 0, Math.PI / 2), F); rod(c, 0, 1.75, 0, .03, 1.4, '#c3cacc'); for (let k = 0; k < 8; k++) c.geo(at(new THREE.ConeGeometry(1.25, .45, 3, 1, true, k * Math.PI / 4, Math.PI / 4), 0, 2.5, 0), k % 2 ? '#d8402f' : '#ffd34d'); c.box(-.5, 1.1, 0, .4, .28, .4, '#a9c9d6'); c.box(.35, 1.1, .1, .5, .1, .3, '#b5763a'); rod(c, .75, 1.22, -.2, .06, .24, '#ffcf4a'); rod(c, .6, 1.22, -.2, .06, .24, '#d8402f');
    s.box(0, 0, 0, 1.3, .06, 1.3, '#cfc3a4'); rod(s, 0, 1.15, -.1, .06, 2.3, '#8fc1cc'); s.box(0, 2.26, .12, .07, .07, .5, '#8fc1cc'); s.geo(at(new THREE.CylinderGeometry(.06, .13, .1, 10), 0, 2.2, .34), '#c3cacc'); s.box(0, 1.05, -.02, .14, .06, .1, '#d8402f');
    rod(t, 0, .55, 0, .06, 1.1, '#5d6b72'); t.geo(at(new THREE.CylinderGeometry(.2, .24, .08, 12), 0, .04, 0), '#5d6b72'); t.geo(at(new THREE.SphereGeometry(.2, 12, 8).scale(1.1, 1, 1.35), 0, 1.35, 0), '#7f9098'); t.geo(at(new THREE.CylinderGeometry(.13, .11, .34, 12), 0, 1.38, .3, 0, Math.PI / 2), '#5d6b72'); for (const k of [-.07, .07]) rod(t, k, 1.42, -.28, .04, .16, '#14181b', Math.PI / 2);
    q.box(0, 0, 0, .74, .95, .8, '#5a2f9a'); q.box(0, .95, -.12, .74, .95, .56, '#5a2f9a'); q.box(0, .95, .2, .7, .06, .34, '#14181b'); q.box(0, 1.1, .165, .6, .48, .02, '#0b1020'); q.box(-.14, 1.36, .18, .12, .06, .01, '#58e08a'); q.box(.1, 1.22, .18, .2, .06, .01, '#ff5c7a'); q.box(0, 1.68, .18, .68, .18, .03, '#ffcf4a'); rod(q, -.16, 1.07, .24, .015, .14, '#c3cacc'); q.geo(at(new THREE.SphereGeometry(.04, 8, 6), -.16, 1.15, .24), '#ff3b30'); for (const k of [.08, .2]) q.geo(at(new THREE.CylinderGeometry(.035, .035, .03, 8), k, 1.03, .26), k > .1 ? '#4fd2ff' : '#ffcf4a');
    ['#e8503a', '#2f9bb3', '#f3c13a', '#e87aa6'].forEach((col, i) => { const b = g['para' + i]; rod(b, 0, 1.2, 0, .035, 2.5, '#f4f1ea'); for (let n = 0; n < 10; n++) { b.geo(at(new THREE.ConeGeometry(1.75, .62, 2, 1, false, n * Math.PI / 5, Math.PI / 5), 0, 2.42, 0), n % 2 ? col : '#f7f3e8'); b.geo(at(new THREE.CylinderGeometry(1.76, 1.72, .14, 2, 1, true, n * Math.PI / 5, Math.PI / 5), 0, 2.05, 0), n % 2 ? '#f7f3e8' : col); } b.geo(at(new THREE.SphereGeometry(.06, 8, 6), 0, 2.76, 0), col); });
    g.cooler.box(0, 0, 0, .56, .3, .36, '#2f7fb8'); g.cooler.box(0, .3, 0, .6, .08, .4, '#f4f1ea'); for (const k of [-.28, .28]) g.cooler.box(k, .16, 0, .05, .06, .2, '#f4f1ea'); [['#ffb01f', '#e8503a'], ['#54b8c9', '#f7f3e8']].forEach(([m, n], i) => { const b = g['surf' + i]; b.geo(at(new THREE.SphereGeometry(1, 14, 12).scale(.27, 1.1, .05), 0, .85, 0, 0, -.12), m); b.geo(at(new THREE.SphereGeometry(1, 8, 12).scale(.05, 1.09, .055), 0, .85, 0, 0, -.12), n); });
    for (const k of [-.3, .3]) { l.box(k, .28, .2, .05, .05, 1.5, '#f4f1ea'); for (const z of [-.45, .85]) l.box(k, 0, z, .05, .28, .05, '#f4f1ea'); } for (let k = 0; k < 9; k++) l.box(0, .33, -.42 + k * .16, .62, .03, .13, k % 2 ? '#f4f1ea' : '#2f9bb3'); for (let k = 0; k < 5; k++) l.geo(at(new THREE.BoxGeometry(.62, .03, .13), 0, .4 + k * .098, -.55 - k * .128, 0, .65), k % 2 ? '#f4f1ea' : '#2f9bb3');
  }

  // Knock over anything loose near (x, z). Returns what was hit.
  bump(x, y, z, rad, vx, vz) {
    const speed = Math.hypot(vx, vz); if (speed < 1.5 || y > 1.6 && y - groundHeight(x, z) > 1.6) return null; let hit = null;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const k of this.knockMap.get(`${(x >> 3) + a},${(z >> 3) + b}`) || []) {
      if (k.gone || Math.hypot(k.x - x, k.z - z) > rad + k.rad) continue;
      k.gone = true; hit = k; const tall = k.kind === 'lamp' || k.parts, f = k.kind === 'lamp' ? .28 : tall ? .5 + Math.random() * .15 : .9 + Math.random() * .3;
      Object.assign(k, { vx: vx * f, vz: vz * f, vy: k.kind === 'lamp' ? 1 : tall ? 1.4 + speed * .05 : 2 + speed * .16, px: k.x, py: k.y, pz: k.z, ax: vz / speed, az: -vx / speed, ang: 0, w: k.kind === 'lamp' ? 2.4 : tall ? 3.4 + speed * .12 : 5 + speed * .3, life: 14 });
      this.flying.push(k);
      if (k.kind === 'lamp') { this.lampPos.setY(k.li, -50); this.lampPos.needsUpdate = true; this.pools.out(k.li); this.cones.setMatrixAt(k.li, new THREE.Matrix4().makeScale(0, 0, 0)); this.cones.instanceMatrix.needsUpdate = true; }
    }
    return hit;
  }

  update(dt, sky, time) {
    const o = this._o ||= new THREE.Object3D(), q = this._q ||= new THREE.Quaternion(), ax = this._a ||= new THREE.Vector3();
    for (const k of this.flying) {
      k.life -= dt; k.vy -= 18 * dt; k.px += k.vx * dt; k.pz += k.vz * dt; k.py += k.vy * dt; const g = groundHeight(k.px, k.pz) + (k.kind === 'lamp' || k.parts ? .1 : .25);
      if (k.kind === 'lamp' || k.parts) k.ang = Math.min(k.ang + k.w * dt, 1.5); else k.ang += k.w * dt;
      if (k.py < g) { k.py = g; k.vy = Math.abs(k.vy) > 2 ? -k.vy * .35 : 0; const f = Math.exp(-dt * 5); k.vx *= f; k.vz *= f; k.w *= f; }
      o.position.set(k.px, k.py, k.pz); o.quaternion.setFromAxisAngle(ax.set(k.ax, 0, k.az), k.ang).multiply(q.setFromAxisAngle(ax.set(0, 1, 0), k.rot)); o.scale.setScalar(Math.min(1, k.life)); o.updateMatrix(); if (k.parts) for (const q of k.parts) { const m = (q.o ? q.o.matrix : this._m ||= new THREE.Matrix4()).multiplyMatrices(o.matrix, q.m); if (q.o) q.o.matrixWorldNeedsUpdate = true; else { q.mesh.setMatrixAt(q.i, m); q.mesh.instanceMatrix.needsUpdate = true; } } else { k.mesh.setMatrixAt(k.i, o.matrix); k.mesh.instanceMatrix.needsUpdate = true; }
    }
    if (this.flying.length) this.flying = this.flying.filter(k => k.life > .05);

    const L = sky.lights, wet = sky.wet;
    for (const m of this.lit) m.emissiveIntensity = L * .95; this.mat.shop.emissiveIntensity = .08 + L * .72;
    for (const m of this.neon) m.color.setScalar(.9 + L * .4); for (const m of this.shots) m.color.setScalar(.9 + L * .15); this.mat.ads.color.setScalar(.92 + L * .4); this.mat.tube.color.setScalar(.55 + L * 2.1); this.mat.tick.color.setScalar(1 + L); this.mat.marq.color.setScalar(.8 + L * .55); this.mat.tick.map.offset.x = time * .022 % 1;
    this.spillMat.opacity = L * (.2 + wet * .14); this.spill.visible = L > .03; this.beamMat.opacity = sky.night * .07 * (1 - sky.now.cloud * .3); this.beams.forEach((b, i) => { b.visible = sky.night > .4; b.rotation.set(.38 + Math.sin(time * .17 + i * 2) * .2, time * (i ? -.13 : .16) + i * 2, 0); });
    if (this.beam) { this.beam.visible = L > .2; this.beam.rotation.y = time * .55; this.beamMat2.opacity = L * .1; } for (const m of this.dusk) m.emissiveIntensity = L * .7; for (const m of this.hillMat) m.emissiveIntensity = sky.night * .85;
    this.mat.wash.opacity = L * .8; this.mat.wash.visible = L > .03; this.lampMat.opacity = L; this.lampMat.visible = L > .03; this.poolMat.opacity = L * (.17 - wet * .06); this.pools.visible = L > .03; this.coneMat.uniforms.uK.value = L * (this.haze ?? 1) * (.07 + .2 * Math.min(1, sky.now.fog / .006)); this.cones.visible = L > .03 && this.haze !== 0;
    this.beaconMat.opacity = (.25 + .75 * L) * (Math.sin(time * 2.4) > .2 ? 1 : .08);
    this.bulbMat.opacity = .15 + L; this.wheel.rotation.z = time * .09; for (const c of this.cabins) c.rotation.z = -this.wheel.rotation.z;
    this.sails.rotation.z = -time * (.25 + sky.now.wind * .5); this.waterN.offset.set(time * .012, time * .018);
    // Signals: north-south and east-west take turns
    const p = time % 18, ns = p < 7.4, ew = p >= 9 && p < 16.4; this.signal = { ns, ew };
    const set = (m, on) => this.mat[m].color.copy(this.mat[m].userData.c).multiplyScalar(on ? 1.5 + L * 1.6 : .1); set('nsG', ns); set('nsR', !ns); set('ewG', ew); set('ewR', !ew);
  }
}
Object.assign(World.prototype, City, Rim, Streets, Lots, Gardens, Slopes, Harbor, Estates, Plaza, Airport, { Builder });
