// Cars: models, arcade driving physics and the traffic that fills the streets.
import * as THREE from '../lib/three.js';
import { groundHeight, nodeX, nodeZ, COLS, ROWS, EDGE, onPier, hilly, footing } from './world.js';
import { hit } from './land.js';
import { NET, along2, stopAt, startAt, nearest, inCity, cityNode } from './roads.js';
import { surface } from './sky.js';
import { TYPES, paintFor, model, rider, driver, pit, truckArt, vanArt, busSign, pedalParts, PEDAL } from './models.js';
import { doored } from './hinge.js';
import { glassTexture, breakGlass, GLASS_V, GLASS_M, GLASS_F } from './glass.js';
import { CLASSES, CLASS_OF, NITRO, DAMAGE } from './tuning.js';

for (const k in TYPES) Object.assign(TYPES[k], { cls: CLASS_OF[k], p: CLASSES[CLASS_OF[k]], nitro: NITRO.cars.includes(k) });
const clamp = THREE.MathUtils.clamp, ease = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const shared = {};
export function materials() {
  if (shared.glass) return shared;
  shared.glass = new THREE.MeshStandardMaterial({ color: '#1a2b38', roughness: .27, metalness: .3 });
  shared.trim = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .25 });
  shared.extra = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .05 });
  shared.head = new THREE.MeshBasicMaterial({ color: '#fff4d6' });
  return shared;
}
// Damage. Each car carries up to three dents: x, z on the car, strength, and the direction the blow came from.
const DENT_V = `
attribute vec4 hitA, hitB, hitC; flat varying vec4 vHA, vHB, vHC; varying vec3 vDP, vDN;
vec3 dent(vec3 p, vec4 h){ float s=fract(h.z), f=s*smoothstep(1.3+s*.5,.1,length((p.xz-h.xy)*(abs(cos(h.w))>.7?vec2(.55,1.):vec2(1.,.7)))); if(f<=0.) return vec3(0.); float n=sin(p.x*11.+h.x*7.)*sin(p.y*13.)*sin(p.z*9.+h.y*5.); return vec3(-sin(h.w)*f*(.4+n*.2), -f*.07+n*f*.1, -cos(h.w)*f*(.4+n*.2)); }`;
const DENT_M = '\nvHA=hitA; vHB=hitB; vHC=hitC; vDP=position; vDN=normal; if(hitA.z>0.) transformed+=dent(position,hitA)+dent(position,hitB)+dent(position,hitC);';
const DENT_F = `
flat varying vec4 vHA, vHB, vHC; varying vec3 vDP, vDN;
float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float wob(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y); }
float hurt(vec4 h){ return fract(h.z)*smoothstep(1.5,.15,length(vDP.xz-h.xy)); }
float edges(vec2 p){ vec2 i=floor(p), f=fract(p); float a=9., b=9.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(x,y), q=i+g; float d=length(g+vec2(h21(q),h21(q+7.3))-f); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return b-a; }`;
// Bare metal, creases and scratches on the paint
const DENT_PAINT = `
vec2 dq=abs(vDN.y)>.7?vDP.xz:abs(vDN.x)>.6?vDP.zy:vDP.xy; float dpx=length(fwidth(dq)); float dh=vHA.z>0.?min(1.,hurt(vHA)+hurt(vHB)+hurt(vHC)):0.;
if(dh>.02){ float n=wob(dq*7.)*.6+wob(dq*21.)*.4, bare=smoothstep(.0,.12,dh-n*.95), ln=smoothstep(.022+dpx*3.5,.0,edges(dq*3.1+n*.35))*smoothstep(.35,.62,wob(dq*2.3+9.)+dh*.45)*smoothstep(.1,.45,dh), sc=smoothstep(.72,.95,wob(vec2(dq.x*3.,dq.y*70.)))*smoothstep(.02,.2,dh);
  diffuseColor.rgb*=1.-dh*.35; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.35,.37),max(bare*.75,sc*.6)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.032,.035),ln*.85); }`;
const DENT_BUMP = '\nif(dh>.02) normal=normalize(normal+(vec3(wob(dq*6.),wob(dq*6.+31.),wob(dq*6.+67.))-.5)*dh*1.5);';
const dentable = (s, frag) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + DENT_V).replace('#include <begin_vertex>', '#include <begin_vertex>' + DENT_M); if (frag) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + DENT_F); };

// Glossy paint, with the wheel arches cut out of the bodywork
function paintMaterial(t, map, color = '#fff', sore = false) {
  const m = new THREE.MeshStandardMaterial({ color, map: t.bike ? null : map, roughness: .24, metalness: .12 }); if (t.bike) return m;
  const arch = { value: new THREE.Vector4(t.wb[0], t.wb[1], t.r, t.armour ? 0 : t.r + .075) };
  m.onBeforeCompile = s => { s.uniforms.uArch = arch; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP; uniform vec4 uArch;').replace('#include <map_fragment>', 'if(length(vec2(min(abs(vLP.z-uArch.x),abs(vLP.z-uArch.y)),vLP.y-uArch.z))<uArch.w) discard;\n#include <map_fragment>' + (sore ? DENT_PAINT : '')); if (sore) { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + DENT_BUMP); dentable(s, true); } };
  m.customProgramCacheKey = () => sore ? 'arch-sore' : 'arch'; return m;
}

// The height of the ground without the step up to the pavement
const bed = (x, z) => { hit.up = 0; return groundHeight(x, z) - hit.up; };
export class Vehicle {
  constructor(scene, type, x, z, h, color) {
    const t = this.t = TYPES[type], g = model(type), M = materials(); this.type = type; this.name = t.name;
    this.x = x; this.z = z; this.y = groundHeight(x, z); this.h = h; this.vx = this.vz = this.vy = 0; this.yaw = 0; this.steer = 0; this.air = false; this.airTime = 0;
    this.pitch = this.roll = 0; this.slip = 0; this.spin = 0; this.mode = 'parked'; this.input = { gas: 0, brake: 0, steer: 0, hand: false, boost: false }; this.nitro = 1; this.tip = this.tipV = this.crank = this.cadence = 0; this.repair();
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.root.rotation.order = 'YXZ';
    this.color = new THREE.Color(color || paintFor(type)); this.tail = 0; this.beamOn = false;
    const add = (geo, mat, cast) => { if (!geo) return null; const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; this.body.add(m); return m; };
    if (g.art) { const tex = t.logo ? vanArt(t) : truckArt()[(Math.random() * 3) | 0], mat = tex.userData.mat ||= new THREE.MeshStandardMaterial({ map: tex, roughness: .6 }), [w, hh, ax, ay, az] = g.art, pg = tex.userData.geo ||= new THREE.PlaneGeometry(w, hh); for (const s of [-1, 1]) { const m = add(pg, mat, false); m.position.set(s * ax, ay, az); m.rotation.y = s * Math.PI / 2; } }
    if (g.sign) { const [w, hh, ax, ay, az] = g.sign, m = add(shared.signGeo ||= new THREE.PlaneGeometry(w, hh), shared.signMat ||= new THREE.MeshBasicMaterial({ map: busSign() }), false); m.position.set(ax, ay, az); }
    const slots = t.bike ? [[0, 1], [0, 0]] : g.hubs.map((_, i) => [i % 2 ? -1 : 1, i < 2 ? 1 : 0]);
    if (t.bike) { // bikes lean and steer, so they are ordinary meshes
      add(g.paint, paintMaterial(t, null, this.color), true); add(g.trim, M.trim, true); add(g.head, M.head, false); add(g.tail, this.tailMat = new THREE.MeshBasicMaterial({ color: '#5a0f0c' }), false);
      this.rider = add(rider(type), M.trim, true); this.rider.visible = false; this.fork = new THREE.Group(); this.body.add(this.fork); const f = new THREE.Mesh(g.fork, M.trim); f.position.z = -t.wb[1]; this.fork.position.z = t.wb[1]; this.fork.add(f); if (t.p.pedal) this.makePedals(M.trim);
    }
    if (t.open) { const P = pit(t); this.driver = add(driver(), M.trim, true); this.driver.position.set(.34 * (P.w / .615 - 1), P.y, P.z); this.driver.visible = false; }
    this.wheels = slots.map(([sx, f], i) => { const p = new THREE.Group(), w = t.bike ? new THREE.Mesh(g.wheel, M.trim) : new THREE.Object3D(); w.castShadow = true; p.position.set(g.hubs[i][0], g.hubs[i][1], t.bike && f ? 0 : g.hubs[i][2]); p.add(w); const k = g.hubs[i][3] || 1; p.scale.setScalar(k); (t.bike ? f ? this.fork : this.body : this.root).add(p); return { p, w, k, front: !!f && !t.bike }; });
    const n = Math.max(2, Math.ceil(t.L / (t.W * .95))), rad = this.rad = t.bike ? .3 : t.W / 2 + .03; /* the ends of a handlebar are forgiven */ this.circles = Array.from({ length: n }, (_, i) => (t.L / 2 - rad) * (1 - 2 * i / (n - 1))); // collision shape: a row of circles
    scene.add(this.root); this.sync(0);
  }
  get mass() { return this.t.L * this.t.W * Math.max(1, this.t.roof || 1.2) * this.t.p.density; }
  // A blow at x, z in the world. k: how hard, 0 to 1. Blows close together make one deeper dent.
  dent(x, z, k) {
    const t = this.t; if (t.bike || k < .03) return; const s = Math.sin(this.h), c = Math.cos(this.h), dx = x - this.x, dz = z - this.z, L = t.L / 2, W = t.W / 2, lx = THREE.MathUtils.clamp(dx * c - dz * s, -W, W), lz = THREE.MathUtils.clamp(dx * s + dz * c, -L, L), end = Math.abs(lz) / L > Math.abs(lx) / W, a = end ? Math.atan2(lx * .3, Math.sign(lz) * W) : Math.atan2(Math.sign(lx) * W, lz * .12);
    this.glass = breakGlass(this.glass, lx / W, lz / L, a, k); const D = this.dents ||= [], near = D.find(d => Math.hypot(d.x - lx, d.z - lz) < .8); if (near) { near.k = Math.min(.98, Math.hypot(near.k, k)); near.a = a; return; }
    if (D.length === 3) { D.sort((p, q) => q.k - p.k); if (D[2].k > k) return; D.pop(); } D.push({ x: lx, z: lz, k: Math.min(.98, k), a });
  }
  // Wear and tear: ok, worn, severe, failing (the engine is dying) and dead
  repair() { this.dents = this.glass = null; this.stun = 0; this.health = 1; this.state = 'ok'; this.fail = 0; this.power = this.pace = this.hold = 1; this.drag = this.pull = 0; }
  harm(k) { // k: how hard the blow was, 0 to 1
    if (k < DAMAGE.least || this.state === 'dead') return; this.health = Math.max(0, this.health - DAMAGE.scale * k ** DAMAGE.curve / this.t.p.tough * (this.armour || 1)); const h = this.health;
    if (this.state !== 'failing') this.state = h <= DAMAGE.critical ? 'failing' : h < DAMAGE.severe ? 'severe' : h < DAMAGE.worn ? 'worn' : 'ok'; this.weaken();
  }
  weaken() {
    const h = this.health, a = 1 - ease(h, DAMAGE.severe, DAMAGE.worn), b = 1 - ease(h, DAMAGE.critical, DAMAGE.severe); this.power = 1 - a * .28 - b * .3; this.pace = 1 - a * .06 - b * .36; this.hold = 1 - a * .1 - b * .18;
    this.pull = b * .02 * (this.dents?.[0]?.x > 0 ? -1 : 1); // a bent wheel drags it to one side
  }
  // The engine doesn't cut out: it coughs, loses power and lets the car roll to a stop
  age(dt) {
    if (this.state !== 'failing') return; this.fail = Math.min(1, this.fail + dt / DAMAGE.fade); const f = this.fail; this.cough = Math.sin(f * 90) + Math.sin(f * 233) > .5 - f ? .15 : 1; this.power = .42 * (1 - f) * this.cough; this.pace = .64 * (1 - f * .5); this.drag = f * f * 5;
    if (f >= 1 && this.speed < .5) { this.state = 'dead'; this.power = 0; }
  }
  burn(dt, vf) { // nitro
    const I = this.input, on = I.boost && I.gas && vf > 2 && !this.air && this.fail === 0 && (this.burning ? this.nitro > 0 : this.nitro > NITRO.again); this.burning = on;
    if (on) { this.nitro = Math.max(0, this.nitro - dt / NITRO.full); this.cool = NITRO.wait; } else if ((this.cool = Math.max(0, (this.cool || 0) - dt)) === 0) this.nitro = Math.min(1, this.nitro + dt / NITRO.refill); return on;
  }
  // How far a point is from the bodywork
  reach(x, z) { const s = Math.sin(this.h), c = Math.cos(this.h), dx = x - this.x, dz = z - this.z; return Math.hypot(Math.max(0, Math.abs(dx * s + dz * c) - this.t.L / 2), Math.max(0, Math.abs(-dx * c + dz * s) - this.t.W / 2)); }
  get speed() { return Math.hypot(this.vx, this.vz); }
  get forward() { return this.vx * Math.sin(this.h) + this.vz * Math.cos(this.h); }

  drive(dt, world, fx) {
    const t = this.t, p = t.p, s = Math.sin(this.h), c = Math.cos(this.h), I = this.input, wet = surface.uWet.value, snow = surface.uSnow.value, under = hilly(this.x, this.z) ? footing(this.x, this.z) : '', sand = this.z > 260 && Math.abs(this.x) > 9 && Math.abs(this.x) < 344 ? .7 : under === 'grass' && (this.z < -286 || this.x < -344 || this.x > 344) ? .82 : 1;
    let vf = this.vx * s + this.vz * c, vl = -this.vx * c + this.vz * s; const hold = 1 - (t.bike ? .55 : .9) * Math.min(1, this.stun || 0); this.stun = Math.max(0, (this.stun || 0) - dt); this.age(dt); // forward and sideways speed; for a moment after a crash the tyres have no hold
    const hot = t.nitro && this.burn(dt, vf), more = this.boost || 1;
    if (!this.air) {
      const top = t.top * more * sand * this.pace * (hot ? NITRO.top : 1), traction = (1 - wet * .28) * (1 - snow * .42) * sand, gas = this.power > 0 ? I.gas : 0;
      if (p.pedal) vf = this.pedal(dt, vf, traction * sand);
      else {
        if (gas) vf += vf < -1 ? p.brake * .85 * dt : t.pow * more * traction * this.power * (hot ? NITRO.pow : 1) * gas * Math.max(0, 1 - vf / top) * dt * (vf < 12 ? 1 : .85);
        if (I.brake) vf += vf > 1 ? -Math.min(vf, p.brake * traction * I.brake * dt) : -(t.bike ? 5 : 11) * I.brake * Math.min(1, this.power * 1.5) * Math.max(0, 1 + vf / (t.bike ? 1.6 : 11)) * dt;
        if (!gas && !I.brake) vf -= Math.sign(vf) * Math.min(Math.abs(vf), p.coast * dt);
      }
      if (this.drag) vf -= Math.sign(vf) * Math.min(Math.abs(vf), this.drag * dt);
      if (I.hand) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 9 * dt);
      vf -= vf * .02 * dt; if (hilly(this.x, this.z)) vf += Math.sin(this.pitch) * (p.pedal && this.pitch < 0 ? 3.6 : 8) * dt; // hills. Nobody wants to push a bicycle up one
      let grip = t.grip * traction * (I.hand ? .16 : 1) * hold * this.hold; if (Math.abs(vl) > 5) grip *= p.slide; // once it slides it keeps sliding
      if (t.bike) this.balance(dt, vf, traction, hold);
      else {
        const lim = p.lock / (1 + Math.abs(vf) * .055 + vf * vf * .0018); this.steer += (clamp(I.steer * this.hold + this.pull * Math.min(1, Math.abs(vf) / 8), -1, 1) * lim - this.steer) * Math.min(1, dt * p.response);
        const want = vf * Math.tan(this.steer) / (t.wb[1] - t.wb[0]) * (I.hand ? 1.75 : 1.15), cap = 2.6; this.yaw += (clamp(want, -cap, cap) - this.yaw) * Math.min(1, dt * (I.hand ? .5 : 1) * p.turn * hold * (.5 + traction * .5));
      }
      vl *= Math.exp(-grip * dt); this.slip = Math.abs(vl) + (I.hand && Math.abs(vf) > 5 ? 2 : 0);
    } else { this.slip = 0; this.yaw *= Math.exp(-dt * .8); this.tipV *= Math.exp(-dt * 3); this.tip *= Math.exp(-dt * .6); }
    this.h -= this.yaw * dt; // steering right turns clockwise
    this.vx = s * vf - c * vl; this.vz = c * vf + s * vl; // momentum carries on; grip pulls it round
    this.integrate(dt, world, fx); this.acc = (vf - (this._vf ?? vf)) / Math.max(dt, .001); this._vf = vf;
  }
  // Legs, not an engine: each push of a pedal gives a little shove, and in between it just rolls
  pedal(dt, vf, traction) {
    const P = this.t.p.pedal, I = this.input, [turns, push, top] = I.boost ? P.sprint : P.easy, on = I.gas && !I.brake && this.power > 0; this.effort = on ? I.boost ? 1 : .45 : 0;
    this.cadence += ((on ? turns * (.7 + .3 * Math.min(1, Math.max(0, vf) / 4)) : 0) - this.cadence) * Math.min(1, dt * (on ? 2.6 : 7)); this.crank += this.cadence * 6.283 * dt;
    if (on) { const stroke = .3 + 1.4 * Math.sin(this.crank) ** 2; vf += push * this.power * stroke * Math.min(1, this.cadence / turns * 1.5) * Math.max(0, 1 - vf / (top * this.pace)) * dt * (.6 + .4 * traction); }
    if (I.brake) vf += vf > .3 ? -Math.min(vf, this.t.p.brake * (.6 + .4 * traction) * I.brake * dt) : -3 * Math.max(0, 1 + vf / 1.3) * dt; // backwards is feet on the ground
    return vf - Math.sign(vf) * Math.min(Math.abs(vf), (P.roll + P.air * vf * vf + (1 - traction) * 1.4) * dt);
  }
  // Two wheels. Your hands set how hard it turns, right away, and speed sets the limit: tan(lean) = speed x turn rate / tyre force.
  // The lean follows from the turn and is only for show. The other way round, a bike goes on turning long after you let go.
  balance(dt, vf, traction, hold) {
    const p = this.t.p, I = this.input, v = Math.abs(vf), wb = this.t.wb[1] - this.t.wb[0], ask = clamp(I.steer * this.hold, -1, 1), was = this.hands || 0, back = Math.abs(ask) < Math.abs(was) || ask * was < 0;
    this.hands = was + clamp(ask - was, -1, 1) * Math.min(1, dt * (back ? p.free : p.quick / (1 + v * .012)) / Math.max(.001, Math.abs(ask - was))); // a steady push, quicker back to the middle than out of it
    const far = p.lean * (.55 + .45 * traction), h = this.hands * (.55 + .45 * Math.abs(this.hands)), most = Math.min(p.spin, v * Math.tan(p.lock) / wb, p.bite * Math.tan(far) / Math.max(v, .1)) * (I.hand ? 1.5 : I.brake && vf > 3 ? 1.2 : 1), want = Math.sign(vf) * h * most; // a tap is a small correction; braking tucks it in
    this.yaw += (want - this.yaw) * Math.min(1, dt * p.turn * hold); this.steer = Math.atan(want * wb / Math.max(v, 1.5)) * Math.sign(vf || 1);
    const lean = Math.atan(v * h * Math.min(most, p.bite * Math.tan(p.lean) / Math.max(v, .1)) / p.bite) * .86, w = p.tilt; this.tipV += ((lean - this.tip) * w * w - 1.7 * w * this.tipV) * dt; this.tip = clamp(this.tip + this.tipV * dt, -1.05, 1.05);
    const shaky = p.wobble * (1 - ease(v, .5, p.steady)) * ease(v, .15, .9); this.sway = (this.sway || 0) + dt * (4.2 + v * .5); this.shake = Math.sin(this.sway) * .7 * shaky + Math.sin(this.sway * 1.7 + 1) * .3 * shaky; // seen in the bars, not felt in the direction
  }

  // Coasting after being hit or abandoned
  coast(dt, world, fx) {
    this.age(dt); this.burning = false; this.tip *= Math.exp(-dt * 4); this.tipV = this.cadence = this.hands = 0; const s = Math.sin(this.h), c = Math.cos(this.h); let vf = this.vx * s + this.vz * c, vl = -this.vx * c + this.vz * s; const f = Math.exp(-dt * 1.4);
    if (!this.air) { vf *= f; vl *= Math.exp(-dt * 5); this.yaw *= Math.exp(-dt * 3); if (Math.abs(vf) < .15) vf = 0; }
    this.h -= this.yaw * dt; this.vx = s * vf - c * vl; this.vz = c * vf + s * vl; this.slip = 0; this.integrate(dt, world, fx);
  }

  integrate(dt, world, fx) {
    const px = this.x, pz = this.z; this.x += this.vx * dt; this.z += this.vz * dt;
    let g = groundHeight(this.x, this.z);
    if (g > this.y + .75) { // the tall side of a ramp is a wall
      this.x = px; this.z = pz; const hit = this.speed, wx = this.vx / (hit || 1), wz = this.vz / (hit || 1); this.vx *= -.25; this.vz *= -.25; if (hit > 3) fx?.crash({ a: this, da: hit * 1.25, x: px + wx * this.t.L / 2, z: pz + wz * this.t.L / 2 }); g = groundHeight(px, pz);
    }
    const hill = hilly(this.x, this.z), v0 = this.speed, far = this.rolled = hill && !this.air && v0 > 1 ? Math.min(3, (this.rolled || 0) + v0 * dt) : 0, rise = far < 3 ? 0 : bed(this.x, this.z) - bed(this.x - this.vx / v0 * 3, this.z - this.vz / v0 * 3);
    // How fast the road lifts you. In the hills over the last 3 m, once you have rolled that far: a kerb is a step, not a steep street, and must not throw you in the air. Neither must a hole behind you, like the gap in the bridge
    const slope = hill && v0 > 1 ? rise < 2.4 ? rise / 3 * v0 : 0 : (g - this.y) / Math.max(dt, .001);
    // Fast over the top of a steep street: when a thrown stone would be above the road by now, so are you
    if (hill && !this.air && this.x < -344 && this.speed > 14) { const v = this.toss = Math.max(slope, (this.toss || 0) - 17 * dt); if (v === slope) this.steep = v; this.over = Math.max(0, (this.over || 0) + (v - slope) * dt); if (v <= slope) this.over = 0; if (this.over > .14 && v > 1.2) { this.air = true; this.airTime = 0; this.vy = Math.min(this.steep * 1.5, 13); /* half as much again as the hill gives: more fun */ this.over = this.toss = 0; } } else this.over = this.toss = 0;
    if (this.air) {
      this.vy -= 17 * dt; this.y += this.vy * dt; this.airTime += dt;
      if (this.y <= g) { const v = hill ? Math.max(0, -this.vy + Math.min(0, (groundHeight(this.x + this.vx * .06, this.z + this.vz * .06) - g) / .06)) : -this.vy; /* coming down on a slope is softer */ this.y = g; this.air = false; this.vy = 0; this.bounce = Math.min(.16, v * .014); if (v > 5) fx?.land(this, v, this.airTime); }
    } else if (g < this.y - .22 - (hill ? this.speed * dt * .85 : 0)) { this.air = true; this.airTime = 0; this.vy = Math.max(0, Math.min(this.climb || 0, 13)); this.y += this.vy * dt; }
    else { this.climb = slope > 0 ? this.climb ? this.climb * .5 + slope * .5 : slope : Math.max(0, (this.climb || 0) - dt * 40); if (g - this.y < .2 && g - this.y > .1) this.y += (g - this.y) * Math.min(1, dt * 16); else this.y = g; }
    const s = Math.sin(this.h), c = Math.cos(this.h), rad = this.rad;
    for (const o of this.circles) {
      world.col.test(this.x + s * o, this.y, this.z + c * o, rad, (nx, nz, d) => {
        this.x += nx * d; this.z += nz * d; const vn = this.vx * nx + this.vz * nz;
        if (vn < 0 && this.t.bike && -vn < this.speed * .6) this.graze(nx, nz, vn, dt, fx, o, s, c); else if (vn < 0) { const e = 1 + Math.max(.08, .34 + vn * .012); this.vx -= nx * vn * e; this.vz -= nz * vn * e; const f = 1 - Math.min(.3, -vn * .02); this.vx *= f; this.vz *= f; this.yaw += (s * nz - c * nx) * Math.sign(o) * Math.min(2, -vn * .12) * Math.min(1, 4.5 / this.t.L); if (vn < -2.5) fx?.crash({ a: this, da: -vn * e, x: this.x + s * o - nx * rad, z: this.z + c * o - nz * rad }); }
      });
    }
    if (fx && this.speed > 1.5) for (const o of [this.t.L / 2 - .4, -this.t.L / 2 + .4]) { const k = world.bump(this.x + s * o, this.y, this.z + c * o, 1, this.vx, this.vz); if (k) { this.vx *= k.slow; this.vz *= k.slow; fx.knock(k, this.speed, this); } }
  }

  // A bike that touches a wall at an angle runs along it and turns with it, instead of bouncing off
  graze(nx, nz, vn, dt, fx, o, s, c) {
    this.vx -= nx * vn * 1.04; this.vz -= nz * vn * 1.04; const f = 1 - Math.min(.12, -vn * .012); this.vx *= f; this.vz *= f; const v = this.speed, back = this.vx * s + this.vz * c < 0 ? -1 : 1; if (v > .5) { const off = Math.atan2(this.vx * back, this.vz * back) - this.h; this.h += Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, .25 + dt * 8); }
    if (vn < -4) fx?.crash({ a: this, da: -vn * .8, x: this.x + s * o - nx * this.rad, z: this.z + c * o - nz * this.rad });
  }

  sync(dt) {
    const s = Math.sin(this.h), c = Math.cos(this.h), L = this.t.L / 2, gf = groundHeight(this.x + s * L * .7, this.z + c * L * .7), gb = groundHeight(this.x - s * L * .7, this.z - c * L * .7);
    const slope = this.air ? THREE.MathUtils.clamp(-this.vy * .03, -.3, .3) : Math.abs(gf - gb) < Math.max(2, L * .7) && gb > -5 && gf > -5 ? -Math.atan2(gf - gb, L * 1.4) : 0, k = Math.min(1, dt * 9 || 1);
    const p = this.t.p, bike = this.t.bike; this.pitch += (slope - this.pitch) * k;
    // The body sits on springs: it dives, squats and rolls, and soft ones keep swinging for a moment
    const spring = (at, v, to) => { this[v] = (this[v] || 0) + ((to - this[at]) * p.spring * p.spring - 1.25 * p.spring * (this[v] || 0)) * Math.min(dt, .03); this[at] += this[v] * Math.min(dt, .03); };
    this.lean ||= 0; spring('lean', 'leanV', clamp(-(this.acc || 0) * .0022 * p.dive, -.05 * p.dive, .06 * p.dive));
    if (!bike) spring('roll', 'rollV', clamp(this.yaw * this.forward * -.0034 * p.roll, -.08 * p.roll, .08 * p.roll));
    else { const want = this.upright !== undefined ? this.upright /* held upright while you get on, see door.js */ : this.mode === 'player' ? this.tip + (this.shake || 0) + (this.speed < .3 ? .13 : 0) : this.mode === 'lane' ? clamp((this.steer || 0) * (this.v || 0) * .13, -.42, .42) : .2; this.roll += (want - this.roll) * Math.min(1, dt * (this.mode === 'player' && this.speed > .3 ? 22 : 7) || 1); }
    if (this.driver) this.driver.visible = this.mode === 'lane' || (this.mode === 'loose' || this.mode === 'race') && !this.empty && !this.spot;
    if (this.rider) { this.rider.visible = this.mode === 'lane'; this.fork.rotation.y = -(this.steer + (this.mode === 'player' ? this.shake || 0 : 0) * 1.5) * .8; if (this.pedals) this.turnPedals(dt); }
    this.bounce = (this.bounce || 0) * Math.exp(-dt * 7);
    this.root.position.set(this.x, this.y, this.z); this.root.rotation.set(this.pitch, this.h, 0); this.body.rotation.set(this.lean, 0, this.roll); this.body.position.y = -this.bounce + (bike ? Math.abs(this.lean) * (this.t.wb[1] - this.t.wb[0]) / 2 : 0); // a wheel in the air lifts the whole bike
    this.spin += this.forward / this.t.r * dt; for (const w of this.wheels) { w.w.rotation.x = this.spin / w.k; if (w.front) w.p.rotation.y = -this.steer; }
    const br = this.input.brake && this.forward > .5 || this.braking; this.tail = br ? 3.2 - Vehicle.lights * 1.5 : .5 + Vehicle.lights * .9; if (this.tailMat) this.tailMat.color.setRGB(this.tail, this.tail * .04, this.tail * .03);
  }

  makePedals(mat) {
    const g = pedalParts(), add = (geo, to) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; to.add(m); return m; }, crank = add(g.crank, this.body); crank.position.set(0, PEDAL.y, PEDAL.z);
    const o = new THREE.Group(), l = g.leg; o.visible = false; this.body.add(o); this.pedals = { crank, legs: o, side: [1, -1].map(s => ({ s, thigh: add(l.thigh, o), shin: add(l.shin, o), shoe: add(l.shoe, o) })) };
  }
  // Feet follow the pedals, knees fold to suit
  turnPedals(dt) {
    const { crank, legs, side } = this.pedals, P = PEDAL; if (this.mode === 'lane') { this.crank += (this.v > .3 ? .5 + this.v * .13 : 0) * 6.283 * dt; this.effort = .4; } crank.rotation.x = this.crank; legs.visible = this.mode === 'lane'; if (!legs.visible) return;
    const bob = Math.sin(this.crank) * .05 * (this.effort || 0); this.rider.rotation.z = bob;
    for (const { s, thigh, shin, shoe } of side) {
      const fx = s * (P.x + .01), fy = P.y + Math.cos(this.crank) * P.arm * s + .1, fz = P.z + Math.sin(this.crank) * P.arm * s - .03, hx = s * .1 - bob * .5, [hy, hz] = P.hip;
      const dx = fx - hx, dy = fy - hy, dz = fz - hz, d = Math.min(Math.hypot(dx, dy, dz), P.thigh + P.shin - .004), a = Math.acos(clamp((P.thigh * P.thigh + d * d - P.shin * P.shin) / (2 * P.thigh * d), -1, 1));
      const l = Math.hypot(dx, dy, dz), ux = dx / l, uy = dy / l, uz = dz / l, n = Math.hypot(uy, uz) || 1, kx = 0, ky = uz / n, kz = -uy / n; // the knee bends forwards
      const tx = ux * Math.cos(a) + kx, ty = uy * Math.cos(a) + ky * Math.sin(a), tz = uz * Math.cos(a) + kz * Math.sin(a), nx = hx + tx * P.thigh, ny = hy + ty * P.thigh, nz = hz + tz * P.thigh;
      thigh.position.set(hx, hy, hz); thigh.quaternion.setFromUnitVectors(UP, DIR.set(tx, ty, tz).normalize()); shin.position.set(nx, ny, nz); shin.quaternion.setFromUnitVectors(UP, DIR.set(fx - nx, fy - ny, fz - nz).normalize()); shoe.position.set(fx, fy - .05, fz + .03); shoe.rotation.x = Math.sin(this.crank) * s * .25;
    }
  }
}
const UP = new THREE.Vector3(0, 1, 0), DIR = new THREE.Vector3();
Vehicle.lights = 0;
Vehicle.beamMat = null;

/* ---------- drawing cars in batches ---------- */
// All cars of a type share a handful of draw calls, however many there are. Near ones are detailed, far ones light.
const NEAR = 40, MID = 95, FAR = 330, level = d => d > MID ? 2 : d > NEAR ? 1 : 0;
export class Fleet {
  constructor(scene) {
    this.scene = scene; this.b = {}; this.m = new THREE.Matrix4(); this.beams = this.make(new THREE.PlaneGeometry(6.5, 13).rotateX(-Math.PI / 2).translate(0, .07, 6.4), Vehicle.beamMat, 160, false); this.beams.receiveShadow = false;
    this.shade = this.make(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, .035, 0), Vehicle.shadeMat, 420, false); this.shade.receiveShadow = false; this.shade.renderOrder = -1; this.size = new THREE.Vector3();
    this.head = { value: materials().head.color }; this.off = { value: 1 }; this.rest = [this.restMat(false), this.restMat(true)]; this.lamp = [this.lampMat(false), this.lampMat(true)];
  }
  // Every material comes in two versions, so that only cars that have been in a crash pay for the damage
  restMat(sore) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: .2 }); m.customProgramCacheKey = () => 'fleet-rest' + sore;
    m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float rough; varying float vRough;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRough=rough;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRough;').replace('#include <roughnessmap_fragment>', sore ? 'float roughnessFactor=max(vRough,dg*.6);' : 'float roughnessFactor=vRough;'); if (!sore) return;
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat dg=0.; if(vHA.z>0.){ if(vRough<.3){ vec3 bk=broken(fwidth(vPane.xy),normalize(vViewPosition)); dg=max(bk.x,bk.z); diffuseColor.rgb=mix(mix(diffuseColor.rgb,vec3(.012,.018,.022),bk.y*.75),vec3(.8,.9,.94),min(.9,dg)); } else diffuseColor.rgb*=1.-.45*min(1.,hurt(vHA)+hurt(vHB)+hurt(vHC)); }'); dentable(s, true); s.uniforms.uGlass = { value: glassTexture() }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + GLASS_V).replace('#include <begin_vertex>', '#include <begin_vertex>' + GLASS_M); s.fragmentShader = s.fragmentShader.replace(DENT_F, DENT_F + GLASS_F); }; return m;
  }
  lampMat(sore) { // lit.x: tail light strength, lit.y: headlights on
    const m = new THREE.MeshBasicMaterial(); m.customProgramCacheKey = () => 'fleet-lamp' + sore;
    m.onBeforeCompile = s => { s.uniforms.uHead = this.head; s.uniforms.uOff = this.off; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float part; attribute vec2 lit; varying float vPart; varying vec2 vLit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart=part; vLit=lit;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPart; varying vec2 vLit; uniform vec3 uHead; uniform float uOff;').replace('#include <color_fragment>', 'diffuseColor.rgb=vPart>.5?vec3(1.,.04,.03)*vLit.x:mix(vec3(.62,.66,.70)*uOff,uHead,vLit.y);' + (sore ? ' diffuseColor.rgb*=1.-.93*smoothstep(.3,.55,hurt(vHA)+hurt(vHB)+hurt(vHC));' : '')); if (sore) dentable(s, true); }; return m;
  }
  // The same shape with room for each copy's dents
  dents(cap) { return [0, 1, 2].map(() => new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage)); }
  own(g, hits) { const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); hits.forEach((h, i) => o.setAttribute('hit' + 'ABC'[i], h)); return o; }
  make(geo, mat, cap, cast) { const m = new THREE.InstancedMesh(geo, mat, cap); m.count = 0; m.visible = false; m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(m); return m; }
  // part: a piece of an open car (hinge.js) instead of a whole one
  batch(type, lo, sore, part) {
    const k = (part ? part.id : type + lo) + (sore ? 'x' : ''); if (this.b[k]) return this.b[k]; const whole = model(type, lo), g = part || whole, t = whole.t, x = +sore, cap = part ? 4 : sore ? 32 : [48, 90, 200][lo], mats = (this[type] ||= [])[x] ||= paintMaterial(t, whole.panels, '#fff', sore), hits = sore ? this.dents(cap) : null, own = q => sore ? this.own(q, hits) : q, lampGeo = g.lamp && this.own(g.lamp, hits || []); lampGeo?.setAttribute('lit', new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2).setUsage(THREE.DynamicDrawUsage));
    const glass = sore ? new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage) : null, restGeo = own(g.rest); if (sore) restGeo.setAttribute('glass', glass);
    const B = this.b[k] = { n: 0, cap, hits, glass, body: this.make(own(g.body), mats, cap, true), rest: this.make(restGeo, this.rest[x], cap, !lo), lamp: lampGeo ? this.make(lampGeo, this.lamp[x], cap, false) : null, wheel: lo || t.bike || !g.wheel ? null : this.make(g.wheel, materials().trim, cap * g.hubs.length, true), per: g.hubs?.length }; B.body.setColorAt(0, new THREE.Color(1, 1, 1)); return B;
  }
  put(type, lo, matrix, color, tail, on, wheels, dents, glass, part) {
    let B = this.batch(type, lo, !!dents, part); if (dents && B.n >= B.cap) B = this.batch(type, lo, false, part); if (B.n >= B.cap) return; const n = B.n++; B.body.setMatrixAt(n, matrix); B.rest.setMatrixAt(n, matrix); B.body.setColorAt(n, color); if (B.lamp) { B.lamp.setMatrixAt(n, matrix); B.lamp.geometry.attributes.lit.setXY(n, tail, on); }
    if (B.hits) for (let i = 0; i < 3; i++) { const d = dents[i]; if (d) B.hits[i].setXYZW(n, d.x, d.z, d.k, d.a); else B.hits[i].setXYZW(n, 0, 0, 0, 0); } if (B.glass) B.glass.setXYZW(n, ...(glass || [0, 0, 0, 0]));
    if (B.wheel && wheels) wheels.forEach((w, i) => B.wheel.setMatrixAt(n * B.per + i, w.w ? w.w.matrixWorld : w));
  }
  // A car with a door open: the shell, and each door on its hinge
  ajar(v) {
    const D = doored(v.type, v.door.side); if (!D) return false; const on = v.mode === 'parked' ? 0 : 1; this.put(v.type, 0, v.body.matrixWorld, v.color, v.tail, on, v.wheels, v.dents, v.glass, D.shell);
    const a = v.door.a, k = a * a * (3 - 2 * a) * v.door.max; for (const l of D.leaves) { l.set(k, this.m); this.put(v.type, 0, this.m.premultiply(v.body.matrixWorld), v.color, 0, 0, null, v.dents, v.glass, l); } return true;
  }
  // The dark patch where a car meets the road
  ground(m, t) { if (this.dark >= 420) return; this.m.copy(m).scale(this.size.set(t.W * (t.bike ? 1.1 : 1.36), 1, t.L * 1.14)); this.shade.setMatrixAt(this.dark++, this.m); }
  draw(vehicles, lot, cam, sight) {
    for (const k in this.b) this.b[k].n = 0; let beams = 0; this.dark = 0; this.off.value = 1 - Vehicle.lights * .9; const L = Vehicle.lights;
    for (const v of vehicles) {
      if (v.mode === 'off' || !v.root.visible) continue; const d = Math.hypot(v.x - cam.x, v.z - cam.z, v.y - cam.y); if (d > FAR || !sight.sees(v.x, v.y + 1, v.z, v.t.L / 2 + (v.beamOn ? 15 : 1.6))) continue; // headlights reach well ahead of the car
      if (v.beamOn && beams < 160) { this.m.copy(v.root.matrixWorld).multiply(Fleet.fwd.makeTranslation(0, 0, v.t.L / 2)); if (v.t.bike) this.m.scale(Fleet.slim); this.beams.setMatrixAt(beams++, this.m); }
      v.root.updateMatrixWorld(true); if (!v.air && d < 120) this.ground(v.root.matrixWorld, v.t); if (v.t.bike || v.door && level(d) === 0 && this.ajar(v)) continue; this.put(v.type, level(d), v.body.matrixWorld, v.color, v.tail, v.mode === 'parked' ? 0 : 1, v.wheels, v.dents, v.glass);
    }
    lot?.each(cam.x, cam.z, 210, s => { if (s.v || s.gone) return; const d = Math.hypot(s.x - cam.x, s.z - cam.z, cam.y); if (d > 210 || !sight.sees(s.x, s.y + 1, s.z, TYPES[s.type].L / 2 + 1.6)) return; if (d < 120) this.ground(s.m, TYPES[s.type]); this.put(s.type, level(d), s.m, s.color, .4 - L * .3, 0, s.wheels ||= model(s.type).hubs.map(h => new THREE.Matrix4().makeTranslation(...h).premultiply(s.m))); });
    const send = (m, n, k = 1) => { m.count = n * k; m.visible = n > 0; if (!n) return; const a = m.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, n * k * 16); a.needsUpdate = true; if (m.instanceColor) { m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, n * 3); m.instanceColor.needsUpdate = true; } };
    for (const k in this.b) { const B = this.b[k]; if (B.n && B.hits) for (const a of [...B.hits, B.glass]) { a.clearUpdateRanges(); a.addUpdateRange(0, B.n * 4); a.needsUpdate = true; } send(B.body, B.n); send(B.rest, B.n); if (B.lamp) send(B.lamp, B.n); if (B.wheel) send(B.wheel, B.n, B.per); if (B.n && B.lamp) { const l = B.lamp.geometry.attributes.lit; l.clearUpdateRanges(); l.addUpdateRange(0, B.n * 2); l.needsUpdate = true; } } send(this.beams, beams); send(this.shade, this.dark);
  }
}
Fleet.fwd = new THREE.Matrix4(); Fleet.slim = new THREE.Vector3(.55, 1, 1);

/* ---------- parked cars ---------- */
// Parked cars are only a position and a colour until something comes close; then they become real, drivable vehicles.
const MIX = { crossover: 12, suv: 11, bigsuv: 4, sedan: 11, hatch: 7, wagon: 4, minivan: 4, pickup: 5, ev: 7, coupe: 1, muscle: 2, roadster: 2, cabrio: 1.5, cascade: 2, offroad: 4, micro: 5, classic: 1.2, van: 4, cab: 2 };
const draw = (mix, r) => { let k = r() * Object.values(mix).reduce((a, b) => a + b, 0); for (const t in mix) if ((k -= mix[t]) < 0) return t; return 'sedan'; };
export class Lot {
  constructor(spots, r, keep) {
    this.map = new Map(); this.all = []; const e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    for (const p of spots) {
      const type = p.own ? p.own.car : p.bike ? draw({ bicycle: 5, scooter: 4, moto: 2 }, r) : draw(p.zone === 'port' ? { van: 6, pickup: 5, suv: 3, sedan: 3, parcel: 0 } : p.zone === 'heights' ? { ...MIX, minivan: 9, bigsuv: 7, cabrio: 6, cab: 0 } : p.zone === 'beach' ? { ...MIX, roadster: 6, cabrio: 4, cascade: 6, offroad: 7, micro: 8, classic: 4, muscle: 4 } : MIX, r), t = TYPES[type];
      const off = p.kerb ? .16 + r() * .14 + t.W / 2 : 0, x = p.x + p.dx * off, z = p.z + p.dz * off, h = p.h + (r() - .5) * (p.kerb ? .035 : .06) + (!p.kerb && !p.bike && !p.own && r() < .3 ? Math.PI : 0); if (!keep(x, z)) continue;
      const s = { type, x, z, h, y: groundHeight(x, z), color: new THREE.Color(p.own?.color || paintFor(type, r)), v: null, gone: false, own: p.own }; e.set(p.pitch || 0, h, t.bike ? .2 : 0); s.m = new THREE.Matrix4().compose(new THREE.Vector3(x, s.y, z), q.setFromEuler(e), one); this.all.push(s); const k = this.key(x, z); (this.map.get(k) || this.map.set(k, []).get(k)).push(s);
    }
  }
  key(x, z) { return Math.floor(x / 24) * 4096 + Math.floor(z / 24); }
  each(x, z, rad, f) { for (let a = Math.floor((x - rad) / 24); a <= Math.floor((x + rad) / 24); a++) for (let b = Math.floor((z - rad) / 24); b <= Math.floor((z + rad) / 24); b++) for (const s of this.map.get(a * 4096 + b) || []) f(s); }
  update(game) {
    const { p, scene } = game, wake = (x, z, rad) => this.each(x, z, rad, s => { if (s.v || s.gone || Math.hypot(s.x - x, s.z - z) > rad) return; const v = s.v = new Vehicle(scene, s.type, s.x, s.z, s.h, s.color); v.spot = s; game.vehicles.push(v); });
    wake(p.x, p.z, 15 + (p.car ? p.car.speed * .25 : 0)); for (const v of [...game.vehicles]) if (v !== p.car && v.mode === 'loose' && v.speed > 1) wake(v.x, v.z, 11);
    let drop = false; for (const v of game.vehicles) { const s = v.spot; if (!s || v === p.car) continue; const d = Math.hypot(v.x - p.x, v.z - p.z), home = v.mode === 'parked' && Math.hypot(v.x - s.x, v.z - s.z) < .05; if (home ? d > 45 : d > 270 || s.own && d > 60 && !game.inView(v.x, v.z)) { /* a car from an open garage goes back as soon as you have walked off, so you can borrow it again */ v.dead = drop = true; s.v = null; scene.remove(v.root); } } // anything you moved goes back once you are far away
    if (drop) game.vehicles = game.vehicles.filter(v => !v.dead);
  }
}

/* ---------- traffic ---------- */
const right = (dx, dz) => [-dz, dx], LANE = 2.6, STOP = 11.6, spot5 = [0, 0, 0, 0, 0], spot6 = [0, 0, 0, 0, 0];
const FLOW = { crossover: 9, suv: 9, bigsuv: 3, sedan: 9, cab: 8, hatch: 5, wagon: 3, minivan: 3, pickup: 4, crew: 3, ev: 7, coupe: 2, muscle: 2, roadster: 2, cabrio: 1.5, cascade: 2, offroad: 3, micro: 4, classic: 1.5, police: 5, parcel: 3, icecream: 1, van: 3, box: 3, bus: 4, moto: 4, scooter: 4, bicycle: 5 };
// Share of traffic on the road by hour: quiet nights, two rush hours, a busy day
const HOURS = [[0, .3], [4.5, .16], [6.5, .6], [8, 1], [9.5, .88], [16, .9], [17.5, 1], [19.5, .7], [22, .52], [24, .3]];
export const flow = h => { let i = 0; while (h > HOURS[i + 1][0]) i++; const [a, x] = HOURS[i], [b, y] = HOURS[i + 1]; return x + (y - x) * (h - a) / (b - a); };
export class Traffic {
  constructor(scene, count) {
    this.cars = []; this.scene = scene; const bag = Object.keys(FLOW).sort(() => Math.random() - .5); while (bag.length < count) bag.push(draw(FLOW, Math.random)); bag.length = count; // at least one of everything
    for (const t of bag) { const v = new Vehicle(scene, t, 0, 0, 0); v.id = this.cars.length; this.place(v); this.cars.push(v); }
  }
  // Keep the right number of cars out for the time of day
  crowd(hour, dim, player) {
    let roads = 0; for (const n of NET.nodes) if (Math.hypot(n.x - player.x, n.z - player.z) < 235) roads++; // fewer streets around you at the edge of town, so fewer cars
    const want = Math.round(this.cars.length * flow(hour) * (.75 + .25 * dim) * Math.min(1, Math.max(inCity(player.x, player.z) ? .4 : .22, roads / 30))); let on = 0; for (const v of this.cars) if (v.mode !== 'off') on++;
    for (const v of this.cars) { if (on > want && v.mode === 'lane' && Math.hypot(v.x - player.x, v.z - player.z) > 120 && !this.seen(v.x, v.z, 330)) { this.park(v); on--; } else if (on < want && v.mode === 'off') { v.root.visible = true; this.place(v, player); on++; } }
  }
  seen() { return false; } // the game puts in a real answer
  park(v) { if (v.turn?.at?.lock === v) v.turn.at.lock = null; v.turn = null; v.repair(); Object.assign(v, { mode: 'off', x: 9999, z: 9999, y: -60, vx: 0, vz: 0, v: 0 }); v.root.visible = false; v.beamOn = false; }
  // Narrow lanes are for small vehicles
  fits(v, e) { return !e.quiet && (!e.estate || !v.t.twin && v.t.L < 6.2) && (!e.crooked); }
  lane(v, e) { return e.city ? v.t.lane || LANE : v.t.lane > 3 ? Math.min(v.t.lane, e.w - (e.w > 6 ? 2.9 : .9)) : e.w > 6 ? 2.3 : e.lane; /* parked cars take the rest */ }
  place(v, near) { v.repair(); v.empty = v.taken = false; v.pass = null; v.rest = 0; const P = spot5, all = near ? NET.edges.filter(e => this.fits(v, e) && Math.hypot(e.mx - near.x, e.mz - near.z) < 235 + e.L / 2) : NET.city;
    if (all.length) for (let tries = 0; tries < 60; tries++) {
      const e = all[(Math.random() * all.length) | 0], way = Math.random() < .5 ? 1 : -1, s = 15 + Math.random() * (e.L - 34); if (e.bridge && s > 30) continue; along2(e, way, s, P); const [cx, cz, , dx, dz] = P, [rx, rz] = right(dx, dz), lane = this.lane(v, e), x = cx + rx * lane, z = cz + rz * lane;
      if (near && tries < 45) { const ox = x - near.x, oz = z - near.z, d = Math.hypot(ox, oz), ahead = near.look ? (ox * near.look.x + oz * near.look.z) / d : 0; if (d > 235 || d < (ahead > .2 ? 170 : 75)) continue; } else if (near && Math.hypot(x - near.x, z - near.z) < 75) continue; // appear out of sight, but not far away
      if (this.cars.some(o => o !== v && Math.hypot(o.x - x, o.z - z) < 5 + (o.t.L + v.t.L) / 2)) continue; if (near && this.seen(x, z, 330)) continue;
      Object.assign(v, { x, z, y: groundHeight(x, z), h: Math.atan2(dx, dz), vx: 0, vz: 0, vy: 0, yaw: 0, mode: 'lane', v: 6, e, way, s, turn: null, wait: 0, air: false, pitch: 0, roll: 0 }); v.sync(0); return true; // the model moves in the same moment
    }
    if (near) this.park(v); return false;
  }
  release(v) { v.mode = 'loose'; v.idle = 0; v.rest = 0; v.turn = v.pass = null; }
  put(v, e, way, s) { v.e = e; v.way = way; v.s = s; }
  // After a bump: if the car still runs and someone is in it, curve back into the nearest lane and drive on
  rejoin(v, world, all) {
    if (!inCity(v.x, v.z)) return this.curve(v, world, all); const P = nodeX(1) - nodeX(0), i = Math.round((v.x - nodeX(0)) / P), j = Math.round((v.z - nodeZ(0)) / P), offX = Math.abs(v.x - nodeX(i)), offZ = Math.abs(v.z - nodeZ(j)), s = Math.sin(v.h), k = Math.cos(v.h); if (i < 0 || j < 0 || i > COLS || j > ROWS || Math.min(offX, offZ) > 9.5) return false;
    const ns = offX < 9.5 && offZ < 9.5 ? Math.abs(k) > Math.abs(s) : offX < offZ, first = (ns ? k : s) >= 0 ? 1 : -1, lane = v.t.lane || LANE;
    for (const q of [first, -first]) {
      const d = ns ? [0, q] : [q, 0], [rx, rz] = right(...d), at = ns ? v.z - nodeZ(0) : v.x - nodeX(0), m = q > 0 ? Math.ceil(at / P) : Math.floor(at / P), gap = Math.abs(m * P - at), top = ns ? ROWS : COLS, near = gap < STOP + v.t.L / 2 + 14.5, n = near ? m + q : m; if (m < 0 || m > top || n < 0 || n > top) continue;
      const far = near ? m * P + q * 9 : at + q * 14, a = [v.x, v.z], b = ns ? [nodeX(i) + rx * lane, nodeZ(0) + far] : [nodeX(0) + far, nodeZ(j) + rz * lane], c = [v.x + s * 3, v.z + k * 3]; let free = true;
      for (const u of [.2, .4, .6, .8, 1]) { const w = 1 - u, x = w * w * a[0] + 2 * w * u * c[0] + u * u * b[0], z = w * w * a[1] + 2 * w * u * c[1] + u * u * b[1]; if (world.col.blocked(x, 1, z, v.t.W / 2 - .1)) { free = false; break; }
        if (all.some(o => { if (o === v || o.mode === 'off' || o.mode === 'lane' && o.v > 1) return false; const ox = x - o.x, oz = z - o.z, S = Math.sin(o.h), K = Math.cos(o.h); if (!o.t) return Math.hypot(ox, oz) < v.t.W / 2 + .5; return Math.abs(ox * S + oz * K) < o.t.L / 2 + .8 && Math.abs(-ox * K + oz * S) < (o.t.W + v.t.W) / 2 + .1; })) { free = false; break; } }
      if (!free) continue; const N = ns ? cityNode(i, n) : cityNode(n, j), arm = N.arms.find(m => m.e.city && m.dx === -d[0] && m.dz === -d[1]); if (!arm) continue; const s0 = P - ((N.x - b[0]) * d[0] + (N.z - b[1]) * d[1]);
      Object.assign(v, { mode: 'lane', v: 0, vx: 0, vz: 0, vy: 0, yaw: 0, steer: 0, pitch: 0, roll: 0, e: arm.e, way: -arm.way, s: s0, wait: 0, push: 0, held: 0, pass: null, turn: { a, b, c, d, e: arm.e, way: -arm.way, s0, s: 0, len: Math.hypot(a[0] - c[0], a[1] - c[1]) + Math.hypot(b[0] - c[0], b[1] - c[1]) } }); return true;
    }
    return false;
  }
  // The same outside the grid, where streets bend
  curve(v, world, all) {
    const q = nearest(v.x, v.z, e => this.fits(v, e)); if (!q || q.d > 9) return false; const S = Math.sin(v.h), K = Math.cos(v.h), first = S * q.dx + K * q.dz >= 0 ? 1 : -1;
    for (const way of [first, -first]) {
      const s = (way > 0 ? q.s : q.e.L - q.s) + 14, P = spot5; if (s < startAt(q.e, way) || s > q.e.L - stopAt(q.e, way) - v.t.L / 2 - 4) continue; along2(q.e, way, s, P); const d = [P[3], P[4]], [rx, rz] = right(...d), lane = this.lane(v, q.e), a = [v.x, v.z], b = [P[0] + rx * lane, P[1] + rz * lane], c = [v.x + S * 3, v.z + K * 3]; let free = true;
      for (const u of [.25, .5, .75, 1]) { const w = 1 - u, x = w * w * a[0] + 2 * w * u * c[0] + u * u * b[0], z = w * w * a[1] + 2 * w * u * c[1] + u * u * b[1]; if (world.col.blocked(x, groundHeight(x, z) + 1, z, v.t.W / 2 - .1) || all.some(o => o !== v && o.mode !== 'off' && !(o.mode === 'lane' && o.v > 1) && Math.hypot(o.x - x, o.z - z) < (o.t ? o.t.L / 2 : .4) + v.t.W / 2 + .3)) { free = false; break; } }
      if (free) { Object.assign(v, { mode: 'lane', v: 0, vx: 0, vz: 0, vy: 0, yaw: 0, steer: 0, pitch: 0, roll: 0, wait: 0, push: 0, held: 0, pass: null, turn: { a, b, c, d, e: q.e, way, s0: s, s: 0, len: Math.hypot(a[0] - c[0], a[1] - c[1]) + Math.hypot(b[0] - c[0], b[1] - c[1]) } }); this.put(v, q.e, way, s); return true; }
    } return false;
  }
  // Something is standing in the lane: find room to one side of it, without getting in the way of oncoming cars
  around(v, o, lat, lane, dx, dz, all) {
    const [rx, rz] = right(dx, dz), L = q => lat + (q.x - v.x) * rx + (q.z - v.z) * rz, wide = q => { const c = Math.abs(Math.sin(q.h) * dx + Math.cos(q.h) * dz); return q.t.W * c + q.t.L * Math.sqrt(Math.max(0, 1 - c * c)); }, room = (v.t.W + wide(o)) / 2 + .35, at = L(o);
    return [at - room, at + room].filter(p => p > -.4 && p < 4.5 && !all.some(q => { if (q === v || q === o || q.mode === 'off' || !q.t) return false; const f = (q.x - v.x) * dx + (q.z - v.z) * dz; return f > -v.t.L && f < 17 && Math.abs(L(q) - p) < (v.t.W + wide(q)) / 2 + .15; })).sort((p, q) => Math.abs(p - lane) - Math.abs(q - lane))[0];
  }

  update(dt, world, player, all, fx) {
    // Sort everything into 24 m squares, so each car only looks at what is close to it
    const grid = this.grid ||= new Map(); for (const l of grid.values()) l.length = 0; for (const o of all) { if (o.mode === 'off') continue; const k = Math.floor(o.x / 24) * 4096 + Math.floor(o.z / 24); (grid.get(k) || grid.set(k, []).get(k)).push(o); }
    for (const v of this.cars) {
      if (v === player.car || v.mode === 'off' || v.mode === 'race') continue; // racers drive themselves, see street.js
      const far = Math.hypot(v.x - player.x, v.z - player.z); if (far > 262 && v.mode === 'lane' && Math.random() < dt * 2 && !this.seen(v.x, v.z, 330)) { this.place(v, player); continue; }
      if (v.mode === 'loose') { v.coast(dt, world, far < 90 ? fx : null); v.sync(dt); v.idle += dt; v.rest = v.speed < .6 && !v.air ? (v.rest || 0) + dt : 0; if (v.idle > 7 && far > 60 && !this.seen(v.x, v.z, 330) || v.y < -2.2) this.place(v, player); else if (v.rest > 1.6 + v.id % 4 * .5 && !v.empty && v.state !== 'failing' && v.state !== 'dead' && !this.rejoin(v, world, all)) v.rest = 0; continue; }
      const E = v.e, way = v.way, N = way > 0 ? E.b : E.a, C = along2(E, way, v.s, spot5), cx = C[0], cz = C[1], dx = C[3], dz = C[4], nx = N.x, nz = N.z, town = !!N.city, hx = v.turn ? Math.sin(v.h) : dx, hz = v.turn ? Math.cos(v.h) : dz; const cruise = v.t.cruise || (v.t.twin ? 10 : v.t.bike ? 13.5 : 12), lane = this.lane(v, E); let want = Math.min(cruise, v.turn ? 6.5 : 99);
      if (!E.city && !v.turn) { const q = along2(E, way, Math.min(E.L, v.s + 5 + v.v * .6), spot6), bend = Math.acos(Math.min(1, dx * q[3] + dz * q[4])); want = Math.min(want, E.estate ? 8.5 : 10.5, Math.max(4, Math.sqrt(3.2 * (5 + v.v * .6) / Math.max(.02, bend)))); } // slower on narrow streets, and slower still where they bend
      const left = E.L - v.s - stopAt(E, way) - v.t.L / 2; // distance to the stop line
      const mine = !N.lock || N.lock === v || N.lock.turn?.at !== N, go = town ? Math.abs(dz) > .5 ? world.signal.ns : world.signal.ew : mine, lat = (v.z - cz) * dx - (v.x - cx) * dz; let block = null; if (!v.turn && left < 16 && left > -.5 && !go) want = Math.min(want, Math.max(0, left - 1.5) * .9); else if (!v.turn && !town && N.arms.length > 2 && left < 14 && left > -.5) want = Math.min(want, Math.max(2.6, left * .8)); // no lights out here: slow down, and one at a time
      if (E.bridge && !v.turn) { const gate = world.bridge?.gate(v.s, way); if (gate !== undefined) want = Math.min(want, Math.max(0, gate - v.t.L / 2 - 1.5) * .9); }
      let jam = false;
      const ga = Math.floor(v.x / 24), gb = Math.floor(v.z / 24); for (let ia = ga - 1; ia <= ga + 1; ia++) for (let ib = gb - 1; ib <= gb + 1; ib++) for (const o of grid.get(ia * 4096 + ib) || []) {
        if (o === v || Math.abs((o.y || 0) - v.y) > (E.city ? 2 : 3.6) || v.turn && o.turn && (v.push > 0 && v.id < o.id || v.push > 3) || v.turn && !o.turn && !o.pass && o.mode === 'lane' && o.e === v.turn.e && o.way !== v.turn.way) continue; /* two turning cars facing off: one goes first. And who waits in the oncoming lane is not in the way */ const ox = o.x - v.x, oz = o.z - v.z, ahead = ox * hx + oz * hz; const gap = ahead - v.t.L / 2 - (o.t ? o.t.L / 2 : .4); const still = o.t && o.mode !== 'lane' && o.mode !== 'race' && o.speed < .6; if (ahead < 0 || gap > (still && !v.turn ? 5 : 1.4) + v.v * .9 || v.pass?.o === o) continue; const side = Math.abs(-ox * hz + oz * hx);
        if (side < (v.t.W + (o.t ? o.t.W : .5)) / 2 + .12) { const w = Math.max(0, gap - (still && !v.turn ? 4.5 : 1.5)) * 1.1; if (still && w < .5) block = o; want = Math.min(want, w); if (want < .5) jam = true; }
      }
      if (v.pass) { const o = v.pass.o, f = (o.x - v.x) * dx + (o.z - v.z) * dz; if (v.turn || o.mode === 'off' || o.speed > 2 || f > 24 || f < -(v.t.L + Math.max(o.t.L, o.t.W)) / 2 - 1) v.pass = null; else want = Math.min(want, 4); }
      else if (block && v.wait > 3 && (go || left > 14)) { const p = this.around(v, block, lat, lane, dx, dz, all); if (p !== undefined) { v.pass = { o: block, lat: p }; v.wait = 0; } }
      else if (block && v.turn && v.wait > 3 && Math.sin(v.h) * v.turn.d[0] + Math.cos(v.h) * v.turn.d[1] > .75) { this.put(v, v.turn.e, v.turn.way, Math.max(0, v.turn.s0 - (v.turn.b[0] - v.x) * v.turn.d[0] - (v.turn.b[1] - v.z) * v.turn.d[1])); v.turn = null; } // blocked at the end of a turn: straighten up, then go round
      v.wait = jam ? v.wait + dt : 0; v.push = !v.turn ? 0 : v.push > 0 ? v.push + (jam ? dt : 0) : v.wait > 1.5 ? .01 : 0; if (v.wait > 24 && far > 70 && !this.seen(v.x, v.z, 330)) { this.place(v, player); continue; }
      v.braking = want < v.v - 1; v.v += THREE.MathUtils.clamp(want - v.v, -16 * dt, 5 * dt); if (v.v < .05) v.v = 0;
      let step = v.v * dt;
      if (v.turn) {
        const t = v.turn; t.s += step / t.len; const u = Math.min(t.s, 1), q = 1 - u, ox = v.x, oz = v.z; v.x = q * q * t.a[0] + 2 * q * u * t.c[0] + u * u * t.b[0]; v.z = q * q * t.a[1] + 2 * q * u * t.c[1] + u * u * t.b[1];
        if (step > .001) { const h = Math.atan2(v.x - ox, v.z - oz); let d = h - v.h; d = Math.atan2(Math.sin(d), Math.cos(d)); v.h += d * Math.min(1, dt * 12); v.steer = THREE.MathUtils.clamp(-d * 4, -.5, .5); }
        if (u >= 1) { this.put(v, t.e, t.way, t.s0); if (t.at?.lock === v) t.at.lock = null; v.turn = null; v.steer = 0; v.h = Math.atan2(Math.sin(v.h), Math.cos(v.h)); }
      } else {
        const to = (v.pass ? v.pass.lat : lane) - lat, d = THREE.MathUtils.clamp(to, -step * (v.pass ? .6 : .32), step * (v.pass ? .6 : .32)), ox = v.x, oz = v.z; if (E.city) { v.s += step; v.x += dx * step - dz * d; v.z += dz * step + dx * d; } else { v.s = Math.min(E.L, v.s + step); const q = along2(E, way, v.s, spot6), l = lat + d; v.x = q[0] - q[4] * l; v.z = q[1] + q[3] * l; }
        if (step > .001) { const e = Math.atan2(v.x - ox, v.z - oz) - v.h, q = Math.atan2(Math.sin(e), Math.cos(e)); v.h += Math.abs(q) < .002 ? q : q * Math.min(1, dt * 9); }
        if (left - step <= 0) { // pick a way out of the junction, never a U-turn
          const arms = N.arms.filter(a => a.e !== E && this.fits(v, a.e)), ahead = a => a.dx * dx + a.dz * dz, opts = arms.flatMap(a => Array(ahead(a) > .85 ? v.t.twin ? 4 : 2 : 1).fill(a)); if (!opts.length) { if (far > 70 && !this.seen(v.x, v.z, 330)) this.place(v, player); else { v.v = 0; v.s -= step; } continue; }
          const out = opts[(Math.random() * opts.length) | 0], s0 = startAt(out.e, out.way), Q = along2(out.e, out.way, s0, spot6), d = [Q[3], Q[4]], l2 = this.lane(v, out.e), r2 = right(d[0], d[1]), same = ahead(out) > .96, a = [v.x, v.z], b = [Q[0] + r2[0] * l2, Q[1] + r2[1] * l2], D = dx * d[1] - dz * d[0], k1 = ((b[0] - a[0]) * d[1] - (b[1] - a[1]) * d[0]) / D, k2 = ((b[0] - a[0]) * dz - (b[1] - a[1]) * dx) / D, c = same || Math.abs(D) < .1 || k1 < .5 || k2 > -.5 ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : [a[0] + dx * k1, a[1] + dz * k1]; // turns follow the two lanes to where they meet
          if (all.some(o => o.t && o !== v && o.mode !== 'off' && !(o.t.bike && lane === LANE) && (o.x - b[0]) * d[0] + (o.z - b[1]) * d[1] < v.t.L + o.t.L / 2 + 1.5 && (o.x - b[0]) * d[0] + (o.z - b[1]) * d[1] > -4 && Math.abs((o.x - b[0]) * d[1] - (o.z - b[1]) * d[0]) < 1.6 && (o.v < 2.5 || o.mode !== 'lane'))) { if (E.city) { v.x -= dx * step; v.z -= dz * step; } v.s -= step; v.v = 0; v.held = (v.held || 0) + dt; if (v.held < 12) continue; } v.held = 0; // never stop in the middle of a junction: wait until the way out is clear
          if (!town) N.lock = v; v.turn = { a, b, c, d, e: out.e, way: out.way, s0, at: town ? null : N, s: 0, len: Math.hypot(a[0] - c[0], a[1] - c[1]) + Math.hypot(b[0] - c[0], b[1] - c[1]) };
        }
      }
      v.y = groundHeight(v.x, v.z); v.vx = Math.sin(v.h) * v.v; v.vz = Math.cos(v.h) * v.v; v.yaw = 0; if (far < 330) v.sync(dt); v.root.visible = far < 330;
    }
  }
}

// Bumps between any two cars. Traffic that gets shoved stops being on rails.
export function collideCars(cars, traffic, fx) {
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j]; if (a.mode === 'off' || b.mode === 'off') continue; const span = (a.t.L + b.t.L) / 2 + .5; if (Math.abs(a.x - b.x) > span || Math.abs(a.z - b.z) > span || Math.abs(a.y - b.y) > (hilly(a.x, a.z) ? 2.2 : 1.3)) continue;
    if (a.mode === 'lane' && b.mode === 'lane' || a.mode === 'parked' && b.mode === 'parked') continue;
    const ma = a.mass, mb = b.mass, sa = 2 * mb / (ma + mb), sb = 2 - sa, Ia = ma * (a.t.L ** 2 + a.t.W ** 2) / 8, Ib = mb * (b.t.L ** 2 + b.t.W ** 2) / 8; // heavier things move less, longer things turn less
    for (const ka of a.circles) for (const kb of b.circles) {
      const ax = a.x + Math.sin(a.h) * ka, az = a.z + Math.cos(a.h) * ka, bx = b.x + Math.sin(b.h) * kb, bz = b.z + Math.cos(b.h) * kb;
      const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz) || .01, pen = a.rad + b.rad - .06 - d; if (pen <= 0) continue;
      const nx = dx / d, nz = dz / d; a.x -= nx * pen / 2 * sa; a.z -= nz * pen / 2 * sa; b.x += nx * pen / 2 * sb; b.z += nz * pen / 2 * sb;
      for (const v of [a, b]) if (v.mode === 'lane') traffic.release(v); else if (v.mode === 'parked') { v.mode = 'loose'; v.idle = 0; }
      // The blow itself: how fast the two bodies close in at the point where they touch, spin included, shared out by weight
      const x = ax + nx * a.rad, z = az + nz * a.rad, ux = x - a.x, uz = z - a.z, wx = x - b.x, wz = z - b.z, rx = a.vx - a.yaw * uz - b.vx + b.yaw * wz, rz = a.vz + a.yaw * ux - b.vz - b.yaw * wx, rel = rx * nx + rz * nz; if (rel <= 0) continue;
      const push = (px, pz, want, cap) => { const ca = uz * px - ux * pz, cb = wz * px - wx * pz, J = THREE.MathUtils.clamp(want / (1 / ma + 1 / mb + ca * ca / Ia + cb * cb / Ib), -cap, cap); a.vx -= px * J / ma; a.vz -= pz * J / ma; b.vx += px * J / mb; b.vz += pz * J / mb; a.yaw = THREE.MathUtils.clamp(a.yaw + ca * J / Ia, -5, 5); b.yaw = THREE.MathUtils.clamp(b.yaw - cb * J / Ib, -5, 5); return J; };
      const va = a.vx * nx + a.vz * nz, vb = -(b.vx * nx + b.vz * nz), J = push(nx, nz, rel * (1 + Math.max(.06, .36 - rel * .016)), Infinity); push(-nz, nx, rz * nx - rx * nz, J * .35); // hard crashes crumple instead of bouncing; the sides rub
      for (const v of [a, b]) if (v.t.bike && v.mode === 'player') v.yaw = THREE.MathUtils.clamp(v.yaw, -1.2, 1.2); // a knock moves a bike, it does not spin it round
      if (rel > 1.8) fx.crash({ a, b, da: J / ma, db: J / mb, x, z, va, vb });
    }
  }
}

export function initBeams(tex, dark) { Vehicle.shadeMat = new THREE.MeshBasicMaterial({ map: dark, color: '#05070c', transparent: true, depthWrite: false, opacity: .8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); Vehicle.beamMat = new THREE.MeshBasicMaterial({ map: tex, color: '#ffe9b8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); }
export const outOfBounds = (x, y, z) => y < -2 || z > EDGE.s + 6 && Math.abs(x) < 345 && !onPier(x, z);
