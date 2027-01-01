// Ties it together: the loop, the player, the camera, stops, coins and the race.
import * as THREE from '../lib/three.js';
import { World, groundHeight, district, nodeX, nodeZ, COLS, ROWS, PROJECT_SPOTS, PLACE_SPOTS } from './world.js';
import { Sky, WEATHER } from './sky.js';
import { Vehicle, Traffic, Fleet, Lot, collideCars, initBeams, outOfBounds, materials } from './vehicles.js';
import { Cracks } from './cracks.js';
import { Pipeline, rehearse, kinds } from './render.js';
import { openShops } from './shops.js';
import { Mirror } from './plaza.js';
import { settle, standard, density } from './device.js';
import { Pace } from './pace.js';
import { model, TYPES } from './models.js';
import { hillHeight, trackX, plainCrown } from './nature.js';
import { Walker, Crowd } from './people.js';
import { Sound } from './audio.js';
import { glow, shade } from './textures.js';
import { route, along, nearest, inCity, NET, along2 } from './roads.js';
import { makePin, reached, wayTo } from './pin.js';
import { Police } from './police.js';
import { depth, seaLevel } from './sea.js';
import { Helm, bed } from './helm.js';
import { Wings } from './wings.js';
import { Fall } from './chute.js';
import { Raptors } from './raptors.js';
import { Afloat } from './afloat.js';
import { onFootOnly } from './airport.js';
import { Bodies } from './bodies.js';
import { Airfield } from './airfield.js';
import { inField } from './land.js';
import { Talk } from './talk.js';
import { emit } from './bus.js';
import { Tips } from './tips.js';
import { Door } from './door.js';
import { Things } from './things.js';
import { Street } from './street.js';
import { Beach } from './beach.js';
import { Corner } from './corner.js';
import { inSquare } from './city.js';
import { Sight } from './sight.js';
import { WINGS, BEACH, LEVELS, CRAFT } from './tuning.js';

const breathe = () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); }); // let the page answer clicks and draw itself before going on
const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const COINS = [
  { x: -118, y: 4.6, z: 274 }, // off the beach ramp
  { x: 0, y: 1.5, z: 387 }, // end of the pier
  { x: -36, y: 2.1, z: 72 }, // the fountain in the park
  { x: 322, y: 4.8, z: 84 }, // off the dock ramp
  { x: trackX(-428), y: hillHeight(trackX(-428), -428) + 1.4, z: -428 }, // up the track, by the windmill
  { x: -394, y: 11, z: -252, lift: 18 }, // over the middle of Breakpoint Bridge, for those who don't wait for it to close. It rises as the bridge opens, like the cars that jump
  { x: -923, z: -584 }, // between Heartbeat Lighthouse and the cliff
  { x: -949.4, z: -34 }, // the far end of Dock 2
  { x: 321, z: -231 }, // underneath the crab
  { garage: '/home/admin', reach: 2.5 }, // on top of the car in a closed garage. Not to be had through the wall
]; // New ones go at the end: a saved game remembers them by number. Without a height they float over the ground
const GOLD = 5; // how many there used to be. Whoever found them all back then keeps the golden paint, until all ten bring the Bugmobile
const RACE_START = { x: 180, z: 245.8, dx: 0, dz: 1, axis: 'x', road: 252 };
const RACE = [[6, 7], [4, 7], [2, 7], [1, 7], [1, 5], [1, 3], [3, 3], [4, 3], [4, 1], [6, 1], [7, 1], [7, 3], [7, 4], [6, 4], [6, 6], [6, 7]].map(([i, j]) => ({ x: nodeX(i), z: nodeZ(j) }));

export class Game {
  constructor(canvas, about) { this.canvas = canvas; this.about = about; }
  // One step of the building is done: count it, and let the page breathe
  step(stage, of) { this.about.progress?.(stage, of); return breathe(); }
  async build() {
    const canvas = this.canvas, { site, projects, places, calm, touch, gfx, save, at, on } = this.about, { lite } = gfx; this.at = at; canvas.style.visibility = 'hidden'; this.redraw = 2; this.gfx = gfx; this.pace = new Pace(gfx); this.want = null;
    this.on = on; this.touchy = touch; this.calm = calm; this.save = save; this.started = false; this.paused = false; this.time = 0; this.keys = new Set(); this.touch = { x: 0, y: 0 };
    this.stops = [...projects.map((p, i) => ({ ...p, kind: 'project', spot: PROJECT_SPOTS[i] })), ...places.map((p, i) => ({ ...p, kind: 'place', spot: PLACE_SPOTS[i] }))].filter(s => s.spot);
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: gfx.smooth, powerPreference: 'high-performance' });
    { const gl = r.getContext(), x = gl.getExtension('EXT_polygon_offset_clamp'); if (x) gl.polygonOffset = (f, u) => x.polygonOffsetClampEXT(f, u, Math.sign(f) * 1e-5); } // paint on a road is pulled a little towards you. Seen from the side that pull would grow until it shows through walls, so it gets a limit
    canvas.addEventListener('webglcontextlost', () => { if (!gfx.mine) return; gfx.mine = null; gfx.pick = 'fast'; if (this.tips) { this.persist(); this.remember(); } else on.save({ ...save, look: 'fast' }); /* still being built */ setTimeout(() => location.reload(), 600); }); // your own settings were more than the graphics card could take: start again on Fast
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(58, 1, .3, 3000);
    this.sky = new Sky(this.scene, r, { calm, lite }); this.sky.slow = true; await breathe(); for (const t in TYPES) for (const lo of [0, 1, 2]) { model(t, lo); await this.step('cars', Object.keys(TYPES).length * 3); }
    this.world = new World(this.scene, site, this.stops, lite); this.world.bare = gfx.fast === 3; /* drawn by the processor: small pieces, so less is sent that turns out to be out of view */ await this.world.build(() => this.step('city')); this.sight = this.world.sight = new Sight(); this.world.still.forEach(m => this.sight.keep(m, 1)); /* trees sway a little */ this.sound = new Sound({ lite: touch, say: m => on.toast(m) }); this.sky.onThunder = d => this.sound.thunder(d);
    initBeams(glow([[0, .9], [.5, .35], [1, 0]]), shade());
    this.traffic = new Traffic(this.scene, lite ? 40 : 110); await this.step('people'); this.crowd = new Crowd(this.scene, lite ? 30 : 84, BEACH.people + 230); this.walker = new Walker(this.scene); this.makeParked(); this.fleet = new Fleet(this.scene); this.fleet.batch('coupe', 0, true); /* so the damage shaders are ready before the first crash */

    this.car = new Vehicle(this.scene, new Set(save.coins).size >= COINS.length ? 'bugmobile' : 'coupe', 2.6, 222, Math.PI, new Set(save.coins).size >= COINS.length ? undefined : '#e8a51c'); this.car.mode = 'player';
    this.home = this.car; this.helm = new Helm(this); this.wings = new Wings(this); this.fall = new Fall(this); this.raptors = new Raptors(this); this.afloat = this.crowd.afloat = new Afloat(this); this.airfield = this.crowd.airfield = new Airfield(this); this.police = new Police(this, touch); this.talk = new Talk(this, document.getElementById('talk')); this.talk.on = () => canvas.focus(); this.crowd.onScare = () => this.police.minor(); this.bodies = new Bodies(this); this.crowd.movers = this.bodies.movers; this.crowd.col = this.world.col; this.crowd.fx = { land: (x, y, z) => { const d = Math.hypot(x - this.p.x, z - this.p.z); if (d < 45) for (let i = 0; i < 4; i++) this.puff(x + (Math.random() - .5) * .8, y + .06, z + (Math.random() - .5) * .8, 9); if (d < 26) { this.sound.burst(.16 / (1 + (d / 7) ** 2), 190, .16); this.sound.burst(.05 / (1 + (d / 7) ** 2), 1300, .22); } } }; /* somebody lands on the pavement: a little dust, a thud and the rub of clothes */ this.traffic.seen = this.crowd.seen = (x, z, far) => this.inView(x, z, far); this.street = new Street(this); this.things = new Things(this); for (const c of this.world.camps) for (const s of c.spots) if (s.lounger) s.thing = this.things.list.find(t => t.kind === 'lounger' && Math.hypot(t.x - s.x, t.z - s.z) < .3); this.beach = this.crowd.beach = new Beach(this, lite); this.corner = this.crowd.corner = new Corner(this, lite); this.played = 0; this.vehicles = [this.car, ...this.parked, ...this.traffic.cars, ...this.police.units];
    await this.step('people'); this.p = { car: this.car, x: 2.6, y: 0, z: 222, h: Math.PI }; this.look = { yaw: 0, pitch: 0, idle: 9 }; this.camMode = 0; this.shake = 0; this.kick = new V3(); this.lean = new V3(); this.cracks = new Cracks(calm); this.blend = 0;
    this.camPos = new V3(); this.camAt = new V3(); this.makeLights(); this.makeMarkers(); this.makeFx();
    this.found = new Set((save.found || []).filter(k => this.stops.some(s => s.slug === k))); /* stops come and go */ this.coins = new Set(save.coins); this.best = save.best || 0; this.markers.forEach(m => this.paintMarker(m)); this.coinMeshes.forEach((m, i) => m.visible = !this.coins.has(i)); this.gold = save.gold ?? this.coins.size >= GOLD; if (this.gold && this.home.type === 'coupe') { this.home.boost = 1.18; this.home.color.set('#ffcf40').multiplyScalar(1.25); }
    this.supers = this.world.garages.filter(d => d.rare).map(d => ({ type: d.car, name: TYPES[d.car].name, color: d.color, x: d.x, z: d.z, home: d.home })); this.driven = new Set((save.driven || []).filter(t => this.supers.some(s => s.type === t))); // the four super cars, and which of them you have driven
    this.door = new Door(this); this.tips = new Tips(this, document.getElementById('tip'), save.tips); this.bindInput(canvas);
    addEventListener('resize', () => this.resize()); if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(canvas); /* also turning a phone, and toolbars that come and go */ document.addEventListener('visibilitychange', () => { this.redraw = 2; this.pace.rest(1); if (document.hidden) this.remember(); }); addEventListener('pagehide', () => this.remember()); this.resize(); this.last = performance.now();
  }
  // Shaders compile in the background, so the page never freezes while the city is being built.
  async ready() { await this.step('people'); this.sky.update(0, new V3()); this.updateLights(); this.camera(0); this.fleet.draw(this.vehicles, this.lot, this.cam.position, this.sight); /* so every kind of car is there to get ready */ const q = this.gfx.level, mine = this.gfx.mine; this.gfx.mine = null; if (this.gfx.fast === 3) this.scene.traverse(o => { const m = o.material; for (const k in m || {}) if (m[k]?.isTexture) m[k].anisotropy = 1; }); /* costly without a graphics chip */ await this.setQuality(Math.max(q, 2), this.about.progress); await rehearse(this.renderer, this.scene, this.cam, null, of => this.step('trial', of)); this.last = performance.now(); this.frame(this.last); await breathe(); this.canvas.style.visibility = ''; this.renderer.setAnimationLoop(t => this.frame(t)); this.pace.reset(); this.gfx.mine = mine; if (q < 2 || mine) this.setQuality(this.want ?? q).catch(e => console.warn('Staying on fast graphics', e)); } // the plain picture shows at once, the painted one takes over when it is ready

  makeParked() {
    // One of each of the unusual ones, lined up near the start so they are easy to find
    this.parked = [['moto', 7.2, 214, Math.PI], ['bicycle', -7.2, 226, 0], ['bus', -34, 245.6, -Math.PI / 2], ['box', 40, 245.6, -Math.PI / 2], ['muscle', -6.8, 196, 0], ['roadster', 6.8, 196, Math.PI], ['cabrio', 6.8, 222.1, Math.PI], ['cascade', -6.8, 234.3, 0], ['classic', -6.7, 208, 0], ['icecream', -54, 245.4, -Math.PI / 2]].map(a => new Vehicle(this.scene, ...a));
    const taken = [...this.parked, { x: 2.6, z: 222 }, { x: RACE_START.x, z: RACE_START.z }], r = this.world.r;
    this.lot = new Lot(this.world.spots, r, (x, z) => !taken.some(q => Math.hypot(q.x - x, q.z - z) < 5 + (q.t ? q.t.L / 2 : 5)));
  }
  makeLights() {
    this.spot = new THREE.SpotLight('#ffe8bf', 0, 75, .5, .65, 1.6); this.spot.position.set(0, .9, 1.6); this.spot.target.position.set(0, -1.2, 16); this.lampRig = new THREE.Group(); this.lampRig.add(this.spot, this.spot.target); this.scene.add(this.lampRig);
    this.glow = new THREE.PointLight('#ffdfb8', 0, 34, 1.5); this.scene.add(this.glow); // stands in for the street lamps around you
  }

  /* ---------- markers, coins ---------- */
  makeMarkers() {
    const geo = new THREE.CylinderGeometry(2.7, 2.7, 3.4, 40, 1, true).translate(0, 1.7, 0), ring = new THREE.RingGeometry(2.35, 2.75, 48).rotateX(-Math.PI / 2);
    const mk = (x, z, label, o) => {
      const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() }, t: this.sky.u.uTime }, vertexShader: 'varying float h; void main(){h=position.y/3.4; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: '#include <clipping_planes_pars_fragment>\nvarying float h; uniform vec3 c; uniform float t; void main(){float a=pow(max(1.-h,0.),2.2)*(.75+.25*sin(t*3.)); gl_FragColor=vec4(c*a*1.3,a); gG=vec4(0.);}' });
      const g = new THREE.Group(), cyl = new THREE.Mesh(geo, mat), rm = new THREE.MeshBasicMaterial({ transparent: true, opacity: .9 }), rg = new THREE.Mesh(ring, rm); rg.position.y = .09; g.position.set(x, groundHeight(x, z), z);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false })); sp.position.y = 4.3; sp.scale.set(1.9, 1.9, 1); g.add(cyl, rg, sp); this.scene.add(g); return { ...o, x, z, g, mat, rm, sp, label };
    };
    let n = 0; this.markers = this.stops.map(s => mk(s.spot.x, s.spot.z, s.kind === 'project' ? String(++n) : s.slug[0].toUpperCase(), { stop: s })); for (const m of this.markers) { const s = m.stop.spot, x = m.x + s.dz * 10, z = m.z - s.dx * 10; for (const q of this.lot.all) if (Math.hypot(q.x - x, q.z - z) < 7) q.gone = true; } /* where fast travel sets you down */ this.markers.push(mk(RACE_START.x, RACE_START.z, '⚑', { race: true })); for (const m of this.markers) m.id = m.race ? 'race' : m.stop.slug;
    this.gate = mk(0, 0, '', {}); this.gate.g.scale.set(2.6, 2.2, 2.6); this.gate.g.visible = false; this.gate.sp.visible = false; this.gate.mat.uniforms.c.value.set('#ffb01f'); this.gate.rm.color.set('#ffb01f');
    this.flag = mk(0, 0, '', {}); this.flag.g.scale.set(1.5, 2.4, 1.5); this.flag.g.visible = this.flag.sp.visible = false; this.flag.mat.uniforms.c.value.set('#ff5a4d'); this.flag.rm.color.set('#ff5a4d'); // where your own pin is
// A thick gold coin with a raised rim, and < > on both sides
    const bits = [new THREE.CylinderGeometry(.82, .82, .15, 40).rotateX(Math.PI / 2), new THREE.TorusGeometry(.82, .1, 10, 40)], marks = []; for (const q of [-1, 1]) for (const r of [-1, 1]) marks.push(new THREE.BoxGeometry(.13, .46, .24).rotateZ(q * r * .62).translate(q * .36, r * .165, 0)); const sg = THREE.mergeGeometries(bits), mg = THREE.mergeGeometries(marks), mm = new THREE.MeshStandardMaterial({ color: '#7a4300', roughness: .6 }), sm = new THREE.MeshStandardMaterial({ color: '#ffc93c', emissive: '#ff9d00', emissiveIntensity: .75, metalness: .5, roughness: .3 });
    this.hoard = COINS.map(p => { const d = p.garage && this.world.garages.find(g => g.home === p.garage), x = d ? d.x - Math.sin(d.a) * 3.2 : p.x, z = d ? d.z - Math.cos(d.a) * 3.2 : p.z; return { ...p, x, z, y: p.y ?? groundHeight(x, z) + (d ? 2.3 : 1.45), reach: p.reach || 3.4 }; });
    this.coinMeshes = this.hoard.map(p => { const m = new THREE.Mesh(sg, sm); m.add(new THREE.Mesh(mg, mm)); m.position.set(p.x, p.y, p.z); this.scene.add(m); return m; });
  }
  // Road-sign colours: amber = not visited, green = visited, blue = services, brown = recreation
  paintMarker(m) {
    const done = m.stop && this.found.has(m.stop.slug), col = m.race ? '#d98a3c' : m.stop.kind === 'place' ? '#4aa3ff' : done ? '#2fd08a' : '#ffb01f', sign = m.race ? '#6b4323' : m.stop.kind === 'place' ? '#0b4f9e' : '#00694e';
    m.mat.uniforms.c.value.set(col); m.rm.color.set(col); m.color = col; m.signColor = sign;
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = sign; g.beginPath(); g.roundRect(4, 4, 120, 120, 22); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.roundRect(12, 12, 104, 104, 16); g.stroke();
    g.fillStyle = '#fff'; g.font = '900 78px Overpass, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(done ? '✓' : m.label, 64, 70); m.sp.material.map?.dispose(); m.sp.material.map = new THREE.CanvasTexture(c); m.sp.material.map.colorSpace = THREE.SRGBColorSpace; m.sp.material.needsUpdate = true;
  }

  /* ---------- smoke, sparks, tyre marks ---------- */
  makeFx() {
    const N = this.pn = 900, g = new THREE.BufferGeometry(); this.pp = new Float32Array(N * 3).fill(-99); this.pc = new Float32Array(N * 4); this.ps = new Float32Array(N); this.pd = Array.from({ length: N }, () => ({ life: 0 })); this.pi = 0;
    g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.pc, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.ps, 1)); this.pg = g; this.ppx = { value: 500 };
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: this.ppx }, vertexShader: 'attribute vec4 col; attribute float size; uniform float px; varying vec4 c; void main(){c=col; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=size*px/max(-m.z,.5); gl_Position=projectionMatrix*m; vec4 n=projectionMatrix*(m+vec4(0.,0.,size*.8,0.)); gl_Position.z=n.z/n.w*gl_Position.w;}', fragmentShader: '#include <clipping_planes_pars_fragment>\nvarying vec4 c; void main(){gG=vec4(0.); float d=length(gl_PointCoord-.5); gl_FragColor=vec4(c.rgb,c.a*smoothstep(.5,.1,d));}' })); pts.frustumCulled = false; this.scene.add(pts);
    const K = this.kn = 700, k = new THREE.BufferGeometry(); this.kp = new Float32Array(K * 12); const idx = []; for (let i = 0; i < K; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); k.setAttribute('position', new THREE.BufferAttribute(this.kp, 3)); k.setIndex(idx); this.kg = k; this.ki = 0; this.ktrail = [null, null];
    const sk = new THREE.Mesh(k, new THREE.MeshBasicMaterial({ color: '#08080a', transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); sk.frustumCulled = false; this.scene.add(sk);
    this.fx = {
      // da, db: how suddenly each car changed speed (m/s). That decides everything you see, hear and feel.
      crash: ({ a, b, da, db = 0, x, z, va, vb }) => {
        const me = this.p.car, far = me && (a === me || b === me) ? 0 : Math.hypot(x - this.p.x, z - this.p.z), hard = d => clamp((d - 1.5) / 22, 0, 1), ka = hard(da), kb = hard(db), mine = a === me ? ka : b === me ? kb : 0, big = Math.max(ka, kb), y = a.y + .65;
        a.dent(x, z, ka); b?.dent(x, z, kb); a.harm(ka); b?.harm(kb); a.stun = Math.max(a.stun || 0, ka * 1.1); if (b) b.stun = Math.max(b.stun || 0, kb * 1.1); if (far > 110) return;
        this.sound.crash(big, 1 / (1 + (far / 22) ** 2)); if (far > 60) return; for (let i = 0, n = 3 + big * 34; i < n; i++) this.puff(x, y, z, 1); if (big > .22) for (let i = 0, n = big * 26; i < n; i++) this.puff(x, y + .4, z, 3); if (big > .3) for (let i = 0; i < 5; i++) this.puff(x, y, z);
        if (mine || a === me || b === me) { this.jolt(mine, x, y, z); this.police.crash(mine, a === me ? b : a, a === me ? kb : ka, a === me ? va : vb, a === me ? vb : va); }
      },
      land: (v, k, air) => { if (v !== this.p.car) return; const h = clamp((k - 4) / 22, 0, 1); v.harm(h * .8); this.jolt(h * .7, v.x, v.y, v.z, false); this.sound.crash(h * .5); if (air > .7) this.on.toast(`Stunt jump: ${air.toFixed(1)} s of air`); },
      knock: (k, sp, v) => { const h = clamp(sp / 110, .04, .4) * (k.parts ? .55 : 1); /* a sign on a thin post costs less than a hydrant */ v?.dent(k.x, k.z, h * .6); v?.harm(h * .6); const far = Math.hypot(k.x - this.p.x, k.z - this.p.z); this.sound.crash(h, 1 / (1 + (far / 22) ** 2)); if (k.parts && far < 40) { this.sound.burst(.16, 3400, .1, 'bandpass'); setTimeout(() => this.sound.burst(.07, 2300, .16, 'bandpass'), 260); } /* thin metal, and again when it lands */ if (v === this.p.car) { this.jolt(h, k.x, .7, k.z, false); this.police.minor(); } if (k.kind === 'hydrant') this.geyser = { x: k.x, z: k.z, t: 7 }; },
    };
  }
  // The player felt that: shake the camera, throw it towards the blow and, briefly, crack the edge of the screen, all by how hard it was
  jolt(k, x, y, z, glass = true) {
    this.shake = Math.min(1, Math.max(this.shake, k) + Math.min(this.shake, k) * .3); const dx = x - this.p.x, dz = z - this.p.z, d = Math.hypot(dx, dz) || 1; this.kick.x += dx / d * k * 7; this.kick.z += dz / d * k * 7; this.kick.y -= k * 2;
    if (!glass) return; const q = new V3(x, y, z).project(this.cam); this.cracks.hit(Math.abs(q.x) < 3 && q.z < 1 ? q.x : 0, k);
  }
  puff(x, y, z, kind = 0) {
    const i = this.pi = (this.pi + 1) % this.pn, d = this.pd[i], q = () => Math.random() - .5; this.pp.set([x + q() * .5, y, z + q() * .5], i * 3); d.low = Math.min(y, groundHeight(x, z) + .05); // where it lands: the beach is lower than the streets
    if (kind === 1) Object.assign(d, { life: .5, max: .5, vx: q() * 9, vy: 2 + Math.random() * 4, vz: q() * 9, g: 14, s: .16, grow: 0, c: [3.5, 1.9, .6], a: 1 });
    else if (kind === 3) Object.assign(d, { life: 1, max: 1, vx: q() * 8, vy: 2 + Math.random() * 4, vz: q() * 8, g: 13, s: .09, grow: 0, c: [.8, .95, 1.05], a: .95 }); // glass
    else if (kind === 2) Object.assign(d, { life: 1.1, max: 1.1, vx: q() * 1.6, vy: 10 + Math.random() * 3, vz: q() * 1.6, g: 15, s: .8, grow: 1, c: [.75, .87, .95], a: .55 });
    else if (kind === 7) Object.assign(d, { life: .75, max: .75, vx: q() * .5, vy: 1.5 + Math.random(), vz: q() * .5, g: -.6, s: .8, grow: -.6, c: Math.random() < .4 ? [3.4, 2.2, .6] : [3, .95, .18], a: .75 }); // campfire
    else if (kind === 9) Object.assign(d, { life: .7, max: .7, vx: q() * 1.6, vy: .35 + Math.random() * .4, vz: q() * 1.6, g: .5, s: .3, grow: 1.1, c: [.62, .58, .5], a: .16 }); // dust
    else if (kind === 6) Object.assign(d, { life: .55, max: .55, vx: q() * 2.4, vy: 1.2 + Math.random() * 1.9, vz: q() * 2.4, g: 9, s: .17, grow: .25, c: [.82, .93, .98], a: .75 }); // drops
    else if (kind === 8) { const v = .3 + .45 * (1 - this.sky.night); Object.assign(d, { life: .6, max: .6, vx: q() * .8, vy: .7 + Math.random() * .8, vz: q() * .8, g: 2.5, s: .3, grow: 1.3, c: [v * .94, v, v * 1.06], a: .05 }); } // spray off a wet road
    else if (kind === 4) Object.assign(d, { life: .16, max: .16, vx: q() * .6, vy: q() * .4, vz: q() * .6, g: 0, s: .34, grow: -.24, c: Math.random() < .55 ? [.5, 1.3, 3.6] : [3.2, 1.5, .5], a: .9 }); // nitro flame
    else if (kind === 5) { const v = .05 + Math.random() * .08; Object.assign(d, { life: 1.9, max: 1.9, vx: q() * .8, vy: 1.7, vz: q() * .8, g: -.3, s: .5, grow: 2.6, c: [v, v, v * 1.1], a: .5 }); } // burnt oil
    else { const v = .35 + .4 * (1 - this.sky.night); Object.assign(d, { life: 1, max: 1, vx: q(), vy: .7, vz: q(), g: -.4, s: 1, grow: 3, c: [v, v, v], a: .3 }); }
  }
  updateFx(dt) {
    if (this.geyser && (this.geyser.t -= dt) > 0) for (let i = 0; i < 2; i++) this.puff(this.geyser.x, groundHeight(this.geyser.x, this.geyser.z) + .15, this.geyser.z, 2);
    this.pd.forEach((d, i) => { if (d.life <= 0) { this.pc[i * 4 + 3] = 0; return; } d.life -= dt; d.vy -= d.g * dt; this.pp[i * 3] += d.vx * dt; this.pp[i * 3 + 1] = Math.max(d.low, this.pp[i * 3 + 1] + d.vy * dt); this.pp[i * 3 + 2] += d.vz * dt; const k = d.life / d.max; this.ps[i] = d.s + d.grow * (1 - k); this.pc.set([...d.c, d.a * Math.max(0, k)], i * 4); });
    for (const a of ['position', 'col', 'size']) this.pg.attributes[a].needsUpdate = true;
    for (const v of this.vehicles) { // steam, then smoke, then the odd spark
      if (v.state === 'ok' || v.state === 'worn' || v.mode === 'off' || Math.abs(v.x - this.p.x) > 80 || Math.abs(v.z - this.p.z) > 80) continue; const f = v.t.bike ? 0 : v.t.L * .36, x = v.x + Math.sin(v.h) * f, z = v.z + Math.cos(v.h) * f, y = v.y + (v.t.bike ? .5 : v.t.belt || 1.4);
      if (Math.random() < dt * { severe: 5, failing: 15, dead: 4 }[v.state]) this.puff(x, y, z, v.state === 'severe' ? 0 : 5); if (v.state === 'failing' && Math.random() < dt * 5) for (let i = 0; i < 4; i++) this.puff(x, y, z, 1);
    }
    const rate = this.gfx.effects.spray * Math.max(0, this.sky.wet - .3); if (rate > 0) for (const v of this.vehicles) { // tyres on a wet road
      if (v.mode === 'off' || v.mode === 'parked' || v.air || !v.root.visible || Math.abs(v.x - this.camPos.x) > 45 || Math.abs(v.z - this.camPos.z) > 45) continue; const sp = v.mode === 'lane' ? v.v : v.speed; if (!(sp > 6)) continue;
      const s = Math.sin(v.h), k = Math.cos(v.h); for (let n = dt * Math.min(sp, 30) * (v === this.p.car ? 14 : 6) * rate; n > Math.random(); n--) { const o = v.t.bike ? 0 : (v.t.W / 2 - .15) * (Math.random() < .5 ? -1 : 1), b = v.t.wb[0] - .3; this.puff(v.x + s * b + k * o, v.y + .15, v.z + k * b - s * o, 8); const d = this.pd[this.pi]; d.vx += s * sp * .35; d.vz += k * sp * .35; d.vy += sp * .03; }
    }
    const c = this.p.car; if (c?.burning) { const s = Math.sin(c.h), k = Math.cos(c.h), r = -c.t.L / 2 - .12, [high, wide] = c.t.jet || [.3, .5]; /* two pipes, or one jet */ for (const o of [-wide, wide]) for (let i = 0; i < (c.t.jet ? 3 : 2); i++) { this.puff(c.x + s * r + k * o, c.y + high, c.z + k * r - s * o, 4); const d = this.pd[this.pi]; this.pp[this.pi * 3] = c.x + s * r + k * o; this.pp[this.pi * 3 + 2] = c.z + k * r - s * o; d.vx += c.vx - s * 5; d.vz += c.vz - k * 5; } }
    const skid = c && !c.air && c.slip > 3.2 && c.speed > 4 && this.sky.snow < .5, s = c && Math.sin(c.h), k = c && Math.cos(c.h);
    for (const w of [0, 1]) {
      if (!skid) { this.ktrail[w] = null; continue; } const o = (w ? 1 : -1) * (c.t.W / 2 - .15), x = c.x - s * 1.35 + k * o, z = c.z - k * 1.35 - s * o, y = c.y + .045, l = this.ktrail[w];
      if (Math.random() < dt * 26 * (1 - this.sky.wet * .6)) this.puff(x, y + .2, z);
      if (l && Math.hypot(x - l[0], z - l[2]) < .5) continue; if (l && Math.hypot(x - l[0], z - l[2]) < 4) { const dx = x - l[0], dz = z - l[2], n = Math.hypot(dx, dz), px = -dz / n * .11, pz = dx / n * .11; this.kp.set([l[0] - px, l[1], l[2] - pz, l[0] + px, l[1], l[2] + pz, x - px, y, z - pz, x + px, y, z + pz], this.ki * 12); this.ki = (this.ki + 1) % this.kn; this.kg.attributes.position.needsUpdate = true; } this.ktrail[w] = [x, y, z];
    }
  }

  // Splashes: v is anyone or anything moving through shallow water
  paddle(v, dt) {
    if (v.z < 304) return; const car = !!v.t, sp = car ? v.speed : v.v, g = groundHeight(v.x, v.z), n = car ? 0 : Math.floor(v.st * 2), step = n !== v.trod; v.trod = n; v.splash = (v.splash || 0) - dt; if (v.y > depth(v.x, v.z, g) + g || !(step && sp > .4) && v.splash > 0) return; // on foot: every time a foot comes down
    const go = Math.min(1, sp / 4), s = Math.sin(v.h), c = Math.cos(v.h), wheel = () => { const f = v.t.wb[Math.random() * 2 | 0], o = (v.t.bike ? 0 : v.t.W / 2) * (Math.random() < .5 ? -1 : 1); return [v.x + s * f + c * o, v.z + c * f - s * o]; }, at = car ? [v.x, v.z] : sp > .4 ? v.foot() : [v.x, v.z], d = depth(...at, groundHeight(...at)); if (d < .02) return; v.splash = car ? sp > .4 ? .07 : .9 : sp > .4 ? 2 : .9;
    this.world.sea.ring(at[0] + (Math.random() - .5) * .1, at[1] + (Math.random() - .5) * .1, .35 + go * .65); if (sp > 1) { for (let i = 0; i < (car ? 6 : 3 + go * 6); i++) { const [x, z] = car ? wheel() : at; this.puff(x, seaLevel(x, z) + .04, z, 6); if (!car) { const k = this.pi * 3; this.pp[k] = x + (this.pp[k] - x) * .4; this.pp[k + 2] = z + (this.pp[k + 2] - z) * .4; } } if (!car || Math.random() < .3) this.sound.burst(.03 + go * .05, 1700, .16, 'bandpass'); }
  }

  /* ---------- input ---------- */
  bindInput(canvas) {
    const once = { KeyF: () => this.swap(), KeyE: () => this.interact(), KeyC: () => { this.camMode = (this.camMode + 1) % 3; }, KeyR: () => this.recover(), KeyH: () => { const c = this.p.car; if (this.p.boat) this.sound.boat(.7); else if (c?.t.p.pedal) this.sound.bell(); else if (c) this.sound.horn(true); }, Escape: () => { this.door.stop(); this.rise(); } };
    addEventListener('keydown', e => { if (!this.started || this.paused || this.locked || this.talk.active || e.ctrlKey || e.metaKey || e.altKey) return; if (/^(Arrow|Space)/.test(e.code) && !e.target.closest('button,a')) e.preventDefault(); if (!e.repeat) once[e.code]?.(); this.keys.add(e.code); });
    addEventListener('keyup', e => { this.keys.delete(e.code); if (e.code === 'KeyH') this.sound.horn(false); }); addEventListener('blur', () => { this.keys.clear(); this.sound.horn(false); });
    let drag = null; canvas.addEventListener('pointerdown', e => { drag = [e.pointerId, e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!drag || drag[0] !== e.pointerId || !this.started || this.talk.active) return; const f = this.scope ? .25 : 1; this.look.yaw -= (e.clientX - drag[1]) * .0052 * f; this.look.pitch = clamp(this.look.pitch + (e.clientY - drag[2]) * .0035 * f, -.32, .9); this.look.idle = 0; drag = [e.pointerId, e.clientX, e.clientY]; });
    for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { drag = null; });
  }
  axis() {
    const k = c => this.keys.has(c), t = this.touch; return {
      x: clamp((k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0) + t.x, -1, 1), up: k('KeyW') || k('ArrowUp') ? 1 : 0, down: k('KeyS') || k('ArrowDown') ? 1 : 0, y: t.y, gas: t.gas ? 1 : 0, brake: t.brake ? 1 : 0, act: k('Space') || !!t.hand, go: ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].some(k) || Math.hypot(t.x, t.y) > .3, run: k('ShiftLeft') || k('ShiftRight') || Math.hypot(t.x, t.y) > .92, boost: k('ShiftLeft') || k('ShiftRight') || !!t.boost };
  }

  start() { const first = !this.started; this.started = true; this.paused = false; this.sky.slow = false; this.blend = 0; if (first && this.at) this.resume(this.at); this.sound.start(this.p.car); this.last = performance.now(); }
  // Remember where you are, so the next visit goes on from there. Not in the air, in the sea, in a race or under arrest: then the last good place counts.
  remember() {
    const p = this.p, c = p.car, H = this.home, o = c || this.walker, n = v => Math.round(v * 100) / 100; if (!this.started || this.away || this.locked || this.sinking || this.race || this.scope || !c && this.walker.seat || c && (c.air || c.state === 'dead') || !this.safe(o.x, o.z) || Math.abs(o.y - groundHeight(o.x, o.z)) > .6) return;
    const at = { x: n(o.x), z: n(o.z), h: n(wrap(o.h)), ride: c ? c === H ? 'own' : c.type : '', paint: c && c !== H ? '#' + c.color.getHexString() : '', home: c === H || H.state === 'dead' || !this.safe(H.x, H.z) ? null : [n(H.x), n(H.z), n(wrap(H.h))] }, s = JSON.stringify(at); if (s !== this.kept) { this.kept = s; this.on.keep(s); }
  }
  safe(x, z) { return Number.isFinite(x) && Number.isFinite(z) && Math.abs(x) < 1500 && Math.abs(z) < 1500 && !outOfBounds(x, groundHeight(x, z), z); }
  // Back to where you were, in what you were driving, with your own car where you left it. The city may have changed since: if something stands there now, you start next to it.
  resume(s) {
    const { x, z, h } = s, p = this.p, H = this.home, w = this.walker; if (!this.safe(x, z) || !Number.isFinite(h)) return; this.world.grow(x, z, 200); let c = s.ride === 'own' ? H : null;
    if (s.ride && !c && Object.hasOwn(TYPES, s.ride) && s.ride !== 'police') { c = new Vehicle(this.scene, s.ride, x, z, h, /^#[0-9a-f]{6}$/i.test(s.paint) ? s.paint : undefined); c.empty = true; this.vehicles.push(c); const own = this.lot.all.find(q => q.own?.rare && q.type === s.ride); if (own) { if (own.v) { own.v.root.visible = false; this.vehicles = this.vehicles.filter(v => v !== own.v); } own.v = c; c.spot = own; } /* the one from its garage: there is no second */ }
    if (c !== H) { H.mode = 'parked'; const q = s.home; if (Array.isArray(q) && this.safe(q[0], q[1]) && Number.isFinite(q[2]) && !this.world.col.blocked(q[0], groundHeight(q[0], q[1]) + .5, q[1], .8)) { this.makeRoom(q[0], q[1], H); Object.assign(H, { x: q[0], z: q[1], h: q[2], y: groundHeight(q[0], q[1]) }); } H.sync(1); p.car = c; w.root.visible = !c; }
    if (c) { c.mode = 'player'; this.told = c.state; this.makeRoom(x, z, c); } this.placeAt(x, z, h); if (!c) { this.look.yaw = h; this.look.pitch = .1; } else c.sync(1); for (const m of this.markers) if (Math.hypot(m.x - x, m.z - z) < 6) m.dismissed = true; // you have just read that one
    const y = groundHeight(x, z), shut = c ? c.circles.some(o => this.world.col.blocked(x + Math.sin(h) * o, y + .3, z + Math.cos(h) * o, c.rad * .7)) : this.world.col.blocked(x, y + .3, z, .2); if (!shut) this.on.toast('Resumed from your last commit'); else if (c) this.recover('Resumed close to your last commit'); else this.ashore('Resumed close to your last commit');
  }
  // Take away whatever is parked or driving where one of your cars has to stand
  makeRoom(x, z, mine) {
    for (const s of this.lot.all) if (!s.v && !s.own && Math.hypot(s.x - x, s.z - z) < 6) s.gone = true;
    for (const v of this.vehicles) if (v !== mine && v !== this.home && v !== this.p.car && v.mode !== 'off' && Math.hypot(v.x - x, v.z - z) < 7) { if (this.traffic.cars.includes(v)) this.traffic.place(v, { x, z }); else if (v.spot && !(v.spot.own && v.mode === 'parked' && Math.hypot(v.x - v.spot.x, v.z - v.spot.z) < .05)) { if (v.spot.own) v.spot.v = null; else v.spot.gone = true; v.dead = true; v.root.visible = false; } } this.vehicles = this.vehicles.filter(v => !v.dead || v === this.home);
  }
  setPaused(p) { this.paused = p; this.redraw = 2; this.keys.clear(); Object.assign(this.touch, { x: 0, y: 0, gas: 0, brake: 0, hand: 0, boost: 0 }); this.sound.horn(false); }

  // Neither in a car nor on foot: on the water, in a plane or falling
  get away() { return !!(this.p.boat || this.p.plane || this.fall.on); }
  // Step out of the car, on whichever side is free
  leave() {
    const p = this.p, c = p.car; c.vx *= .3; c.vz *= .3; Object.assign(c.input, { gas: 0, brake: 0, steer: 0, hand: false, boost: false }); c.mode = 'loose'; /* it rolls to a stop by itself */ c.idle = 0; this.sound.horn(false);
      const w = this.walker, s = Math.sin(c.h), k = Math.cos(c.h); const O = this.door.spec(c), sides = c.t.bus ? [-1, 1] : [1, -1]; let side = sides.find(q => this.door.room(c, q, O)); if (side) [w.x, w.z] = this.door.at(c, side * O.out, O.z); else for (const q of sides) { const o = (c.t.W / 2 + .75) * q; side = q; w.x = c.x + k * o; w.z = c.z - s * o; if (!this.world.col.blocked(w.x, groundHeight(w.x, w.z) + 1, w.z, .3)) break; } w.h = c.h; w.y = groundHeight(w.x, w.z); w.v = 0; w.vy = 0; w.root.visible = true; this.look.yaw = wrap(c.h + this.look.yaw); this.look.pitch = .1; p.car = null; this.door.out(c, side); this.sound.seat(null); if (this.race) this.endRace('Race abandoned');
  }
  // The airport terminal is for people on foot: whatever you ride stops at the door, and you get off. If it is inside already, it is brought round to the road
  doorman(c) {
    if (!onFootOnly(c)) { const f = this.free ||= {}; f.c = c; f.x = c.x; f.z = c.z; f.h = c.h; return; } if (this.locked || this.sinking) return; const f = this.free, w = this.walker, near = f?.c === c && Math.hypot(f.x - c.x, f.z - c.z) < 8, was = { x: c.x, z: c.z, h: c.h };
    const q = near ? f : { x: 384.6, z: clamp(c.z, -28, 100), h: Math.PI }; if (!near) this.makeRoom(q.x, q.z, c); Object.assign(c, { x: q.x, z: q.z, h: q.h, y: groundHeight(q.x, q.z), vx: 0, vz: 0, vy: 0, yaw: 0, steer: 0, air: false, climb: 0 }); c.sync(1); this.leave(); if (!near) { w.exit = null; Object.assign(w, was, { y: groundHeight(was.x, was.z) }); this.snap = true; }
    this.sound.burst(.12, 700, .16); this.on.toast(`Protected branch: the terminal is on foot only. ${c.name} is parked outside`);
  }
  // Sit on something, or lean in to a telescope. rise() ends either; now: without taking the time to get up
  sit(s) { this.walker.sit(s); s.thing.busy[s.i] = true; this.sound.burst(.05, 500, .12); this.keys.clear(); }
  look_through(t) { this.scope = t; this.walker.root.visible = false; this.look.yaw = t.a; this.look.pitch = 0; this.look.idle = 0; this.keys.clear(); document.body.classList.add('scope'); }
  rise(now) {
    if (this.scope) { this.look.pitch = .1; this.scope = null; this.walker.root.visible = !this.p.car; document.body.classList.remove('scope'); return true; } const s = this.walker.seat; if (!s) return false; if (now) this.walker.stand(); else if (!s.out) { this.sound.burst(.05, 420, .14); this.walker.leave(this.world); } return true;
  }
  swap() {
    if (this.door.on) return this.door.stop(); if (this.locked || this.talk.active || this.rise()) return; const p = this.p; if (p.boat) return this.helm.step(); if (p.plane) return this.wings.step(); if (this.fall.on) return this.fall.pull(); if (p.car) { if (p.car.speed > 7) return this.on.toast('Slow down to get out'); this.leave(); }
    else {
      const w = this.walker, reach = this.vehicles.map(v => [v.mode === 'off' ? 1e9 : v.reach(w.x, w.z), v]).sort((a, b) => a[0] - b[0]), n = reach.find(q => q[1].type !== 'police'), b = this.helm.near(w.x, w.z), f = this.wings.near(w.x, w.y, w.z); if (b && b.d < n[0]) return this.helm.board(b.b); if (f && f.d < n[0]) return this.wings.board(f.p); if (n[0] > 2.8) return this.on.toast(reach[0][0] <= 2.8 ? 'Permission denied: police cars are read only' : 'Nothing to drive close enough'); if (n[1].state === 'dead') return this.on.toast('This one has crashed for good');
      const c = n[1]; if (c.mode === 'lane' || c.mode === 'loose') this.traffic.release(c); c.empty = true; if (!this.door.start(c)) this.enter(c);
    }
  }
  // Behind the wheel
  enter(c) {
    const p = this.p, w = this.walker; p.car = c; this.told = c.state; this.police.theft(c); c.mode = 'player'; c.empty = true; c.steer = c.hands = 0; w.exit = null; w.root.visible = false; this.look.yaw = this.look.pitch = 0; this.look.idle = 9; this.cy = c.h; this.blend = .3; this.sound.seat(c); this.on.car(c.name); this.drove(c);
  }
  recover(msg) {
    if (this.locked || this.sinking) return; this.door.stop(); this.rise(); this.talk.close(); if (this.police.wanted) { if (!msg) return this.on.toast('No repairs during a pursuit'); this.police.end(true); } if (this.p.boat) return this.helm.recall(msg || 'Boat rolled back to its berth'); if (this.wings.down) return; if (this.p.plane) return this.wings.recall(msg || 'Plane rolled back to its stand'); if (this.fall.on && !msg) return this.on.toast('You can only commit to this. Land first'); msg ||= 'Back on the road';
    if (!this.p.car) return this.release(this.p.x, this.p.z, true); // on foot: your own car comes to you
    if (!inCity(this.p.x, this.p.z) && !(Math.abs(this.p.x) < 345 && this.p.z > -274)) { const { e, s: s0, dx, dz } = nearest(this.p.x, this.p.z), s = e.bridge ? s0 < 106 ? 36 : e.L - 18 : s0 /* the bridge may be open: before the gates, never in between */, way = Math.sin(this.p.h) * dx + Math.cos(this.p.h) * dz < 0 ? -1 : 1, q = along2(e, way, clamp(way > 0 ? s : e.L - s, 16, Math.max(16, e.L - 16)), [0, 0, 0, 0, 0]), l = e.lane; this.placeAt(q[0] - q[4] * l, q[1] + q[3] * l, Math.atan2(q[3], q[4]), msg); this.p.car?.repair(); this.told = 'ok'; this.cracks.clear(); return; } // out of the grid: the nearest lane, the way you were going
    const i = clamp(Math.round((this.p.x + 288) / 72), 0, COLS), j = clamp(Math.round((this.p.z + 252) / 72), 0, ROWS); this.placeAt(nodeX(i) + 2.6, nodeZ(j) + (j ? -14 : 14), j ? Math.PI : 0, msg); this.p.car?.repair(); this.told = 'ok'; this.cracks.clear();
  }
  // Out of the sea on foot: back on dry land, and your car stays where you left it
  ashore(msg) {
    this.talk.close(); if (this.police.wanted && !this.raptors.eyes) this.police.end(true); const w = this.walker; if (Math.abs(w.x) > 420 || w.z < -200) { const { e, x, z, dx, dz } = nearest(w.x, w.z, e => !e.bridge), s = (w.x - x) * -dz + (w.z - z) * dx > 0 ? 1 : -1, o = s * (e.w + (e.walk || 1.6) * .6), X = x - dz * o, Z = z + dx * o, h = Math.atan2(x - X, z - Z); this.placeAt(X, Z, h, msg); this.look.yaw = h; this.look.pitch = .1; return; } const side = Math.abs(w.x) > 340; let x = clamp(w.x, -334, 334); const z = clamp(w.z, -250, 288); if (Math.abs(x) < 15) x = x < 0 ? -15 : 15; for (let n = 0; n < 12 && this.world.col.blocked(x, 1, z, .6); n++) x += x > 0 ? -3 : 3;
    const h = side ? Math.atan2(-x, 0) : Math.PI; this.placeAt(x, z, h, msg); this.look.yaw = h; this.look.pitch = .1;
  }
  // Your own car, repaired and waiting at the kerb. After an arrest you start again next to it; if you called for it (R) and it can get close, you stay where you are.
  release(x, z, called) {
    const H = this.home, kerb = 7.8 - H.t.W / 2; let best = null; // every kerb in town: beside an avenue (ns) or a street, on either side
    for (let i = 0; i <= COLS; i++) for (let j = 0; j <= ROWS; j++) for (const ns of [true, false]) for (const a of [1, -1]) for (const b of [-30, -24, -18, 18, 24, 30]) {
      const X = nodeX(i), Z = nodeZ(j), q = ns ? X + a * 10.5 : X + b, r = ns ? Z + b : Z + a * 10.5, d = Math.abs(Math.hypot(q - x, r - z) - (called ? 7 : 22)); if (Math.abs(q) > 288 || r < -252 || r > 262 || best && d >= best.d) continue;
      if (this.world.col.blocked(q, 1, r, .6) || this.markers.some(m => Math.hypot(m.x - q, m.z - r) < 12)) continue; best = { d, wx: q, wz: r, cx: ns ? X + a * kerb : q, cz: ns ? r : Z + a * kerb, h: ns ? a > 0 ? Math.PI : 0 : a > 0 ? Math.PI / 2 : -Math.PI / 2 };
    }
    if (!inCity(x, z)) { best = null; const q = [0, 0, 0, 0, 0], far = e => Math.hypot(e.mx - x, e.mz - z) - e.L / 2, ok = NET.edges.filter(e => !e.crooked && !e.bridge && e.L > 40), one = ok.reduce((a, e) => far(e) < far(a) ? e : a); /* far from any street: the nearest one */ for (const e of ok) if (far(e) < 160 || e === one) for (let s = 16; s < e.L - 16; s += 6) for (const way of [1, -1]) { along2(e, way, s, q); const [X, Z, , dx, dz] = q, a = e.w + (e.walk || 1.5) * .7, b = e.w - H.t.W / 2 - .25, wx = X - dz * a, wz = Z + dx * a, d = Math.abs(Math.hypot(wx - x, wz - z) - (called ? 7 : 22)); if (best && d >= best.d || this.world.col.blocked(wx, groundHeight(wx, wz) + 1, wz, .6)) continue; best = { d, wx, wz, cx: X - dz * b, cz: Z + dx * b, h: Math.atan2(dx, dz) }; } }
    if (called && inField(x, z) && x > 397 && this.p.y < 3) for (let i = 0; i < 24; i++) { const a = this.walker.h + i * 2.4, r = 5 + i * .3, h = this.walker.h, cx = x + Math.sin(a) * r, cz = z + Math.cos(a) * r; if (!inField(cx, cz) || H.circles.some(o => this.world.col.blocked(cx + Math.sin(h) * o, 1, cz + Math.cos(h) * o, H.rad + .2))) continue; best = { wx: x, wz: z, cx, cz, h }; break; } // on the airfield there is room anywhere
    const { wx, wz, cx, cz, h } = best; H.repair(); this.makeRoom(cx, cz, H);
    Object.assign(H, { mode: 'parked', x: cx, z: cz, h, y: groundHeight(cx, cz), vx: 0, vz: 0, vy: 0, yaw: 0, steer: 0, air: false, pitch: 0, roll: 0, nitro: 1 }); H.sync(1); this.cracks.clear(); const to = Math.atan2(cx - wx, cz - wz); if (called && Math.hypot(cx - x, cz - z) < 45) this.on.fade(); else { this.placeAt(wx, wz, to); this.look.yaw = to; this.look.pitch = .1; } this.on.toast(`Your ${H.name} has been rolled back and is waiting`);
  }
  placeAt(x, z, h, msg) {
    if (this.p.boat) this.helm.recall(); if (this.p.plane) this.wings.recall(); if (this.fall.on) this.fall.stop(); this.on.fade(); this.door.stop(); this.walker.exit = null; this.rise(true); if (this.p.car) Object.assign(this.p.car, { x, z, h, y: groundHeight(x, z), vx: 0, vz: 0, vy: 0, yaw: 0, steer: 0, air: false, climb: 0, pitch: 0 }); else Object.assign(this.walker, { x, z, h, y: groundHeight(x, z), vy: 0, v: 0 });
    for (const v of this.traffic.cars) if (v !== this.p.car && v.mode !== 'race' && Math.hypot(v.x - x, v.z - z) < 14) this.traffic.place(v, { x, z }); this.sync(); this.snap = true; if (msg) this.on.toast(msg);
  }
  travel(slug) {
    const m = this.markers.find(q => q.id === slug); if (!m) return; const s = m.stop?.spot || RACE_START; if (this.locked) return; this.talk.close(); this.police.end(true); if (this.race) this.endRace('Race abandoned');
    const hx = -s.dz, hz = s.dx; this.placeAt(m.x - hx * 10, m.z - hz * 10, Math.atan2(hx, hz)); m.dismissed = false; // facing the way traffic flows, just short of the stop
  }

  /* ---------- stops, coins, race ---------- */
  interact() { if (this.locked || this.talk.active) return; const o = this.offer; if (!o || this.walker.seat || this.scope) return; if (o.kind === 'talk') this.talk.open(); else if (o.kind === 'race') this.street.start(o.v); else if (o.kind === 'ball') { const w = this.walker, y = this.look.yaw; w.h = y; this.beach.kick(o.b, Math.sin(y), Math.cos(y), 9 + Math.random() * 3, 4.5); this.things.used++; } else if (o.kind === 'thing') this.things.use(o.t); else if (o.kind === 'boat') this.helm.board(o.b); else if (o.kind === 'plane') this.wings.board(o.p); else if (o.m.race) this.startRace(); else this.open(o.m); }
  crews(d) { const p = this.p; return this.afloat.crews.some(c => c.boat && !c.boat.t.work && Math.hypot(c.boat.x - p.x, c.boat.z - p.z) < d); } // is somebody out there you could swap with?
  // The one thing E would do right now. A stop comes first, then whatever is closest.
  choose() {
    const p = this.p; if (this.door.on) return null; if (this.near) return { kind: 'stop', m: this.near, label: this.near.race ? 'Start the Hotfix Run' : `Open ${this.near.stop.name}` }; if (p.boat && this.boatNear) return { kind: 'boat', b: this.boatNear.b, label: `Swap to the ${CRAFT[this.boatNear.b.kind].name}`, at: this.boatNear.at, high: .6 }; if (this.away || this.talk.active || this.sinking || this.walker.seat || this.scope || this.door.on) return null;
    if (p.car) { const v = this.street.rival(), d = !v && !this.police.wanted && this.things.drive(p); if (d) return { kind: 'thing', t: d, label: d.label, at: d, high: 1.7 }; return v && { kind: 'race', v, label: `Race the ${v.name}`, at: v, high: v.t.roof + .7 }; } if (this.police.wanted || this.race) return null;
    const b = p.z > 262 && this.beach.nearBall(p); if (b) return { kind: 'ball', b, label: 'Kick the ball', at: b, high: .7 };
    const t = this.things.nearest(p), q = this.talk.near; if (q && (!t || Math.hypot(q.x - p.x, q.z - p.z) < this.things.d + .3)) return { kind: 'talk', q, label: `Talk to ${q.role.name}`, at: q, high: 1.82 * q.size + .3 }; if (t) return { kind: 'thing', t, label: t.label || t.d.label, at: t, high: t.d.high }; const f = this.planeNear; if (f && !this.ride) return { kind: 'plane', p: f.p, label: `Fly the ${WINGS[f.p.kind].name}`, at: f.at, high: 0 }; const s = this.boatNear; return s && !CRAFT[s.b.kind].work ? { kind: 'boat', b: s.b, label: `Take the ${CRAFT[s.b.kind].name} out`, at: s.at, high: 0 } : null;
  }
  // Where the prompt goes: just above whatever it is about, in pixels. null: its usual place. On a phone it always stays where a thumb can reach it.
  promptAt() { const o = this.offer; if (!o?.at || this.touchy) return null; const v = (this._v ||= new V3()).set(o.at.x, o.at.y + o.high, o.at.z).project(this.cam); return v.z > 1 || Math.abs(v.x) > .92 || v.y > .8 || v.y < -.75 ? null : [(v.x * .5 + .5) * innerWidth, (.5 - v.y * .5) * innerHeight]; }
  open(m) {
    m.dismissed = true; const first = !this.found.has(m.stop.slug); this.found.add(m.stop.slug); this.paintMarker(m); if (first) { this.sound.chime(); this.persist(); } this.on.stop(m.stop.slug, first, this.progress());
  }
  progress() { const all = this.stops.filter(s => s.kind === 'project'); return { found: all.filter(s => this.found.has(s.slug)).length, total: all.length, coins: this.coins.size, of: COINS.length, best: this.best }; }
  persist() { this.on.save({ found: [...this.found], coins: [...this.coins], driven: [...this.driven], gold: !!this.gold, best: this.best, tips: [...this.tips.seen], wins: this.save.wins || 0, react: this.save.react || 0, look: this.gfx.manual ? this.gfx.pick || this.save.look : undefined, tune: this.gfx.kept || undefined, meter: !!this.gfx.meter }); /* tune: your own graphics settings, meter: whether the frame rate is shown */ }
  startRace() { if (!this.p.car) return this.on.toast('You need wheels for this one'); this.race = { n: 0, t: 0, gates: RACE }; this.gate.g.visible = true; this.sound.chime(); this.on.toast('Hotfix Run: hit every gate'); emit('race_started', { race: 'Hotfix Run' }); this.setGate(); }
  setGate() { const g = this.race.gates[this.race.n]; this.gate.g.position.set(g.x, 0, g.z); }
  endRace(msg) { const R = this.race; this.race = null; emit('race_finished', { race: R?.street ? 'Street race' : 'Hotfix Run', result: 'abandoned' }); if (R?.rival) this.street.leave(R.rival); this.gate.g.visible = false; this.on.toast(msg); }
  // The tenth coin: whatever you are driving turns into the Bugmobile on the spot, in the middle of a jump if need be. On foot, in a boat or in the air it is your own car that changes. From then on it is yours
  upgrade() {
    const p = this.p, c = p.car, old = c || this.home, H = this.home, v = new Vehicle(this.scene, 'bugmobile', old.x, old.z, old.h); if (H.type === 'bugmobile') return; for (const k of ['y', 'vx', 'vz', 'vy', 'yaw', 'steer', 'air', 'airTime', 'climb', 'pitch', 'bounce']) if (old[k] !== undefined) v[k] = old[k]; v.empty = v.taken = true; v.mode = c ? 'player' : 'parked';
    if (this.traffic.cars.includes(old)) this.traffic.park(old); else { this.scene.remove(old.root); old.root.visible = false; old.dead = true; if (old.spot) { if (old.spot.own) old.spot.v = null; else old.spot.gone = true; } this.vehicles = this.vehicles.filter(q => q !== old); }
    if (H !== old) H.taken = true; /* your old car stays where you left it, and is still yours */ this.home = v; this.vehicles.push(v); v.sync(1); if (c) { p.car = v; this.told = v.state; this.cracks.clear(); this.sound.seat(v); }
    this.shake = Math.max(this.shake, c ? .5 : 0); this.sound.burst(.45, 160, .9); this.sound.burst(.2, 2600, .5, 'bandpass'); for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283; this.puff(v.x + Math.sin(a) * 1.9, v.y + .3 + i % 4 * .4, v.z + Math.cos(a) * 2.5, i % 3 ? 0 : 4); }
    this.on.banner('All ten coins', c ? `Your ${old.name} has been refactored into the Bugmobile` : `Your ${old.name} is now the Bugmobile. ${this.touchy ? 'Tap Bring my car' : 'Press R'} on foot to call it`);
  }
  // The four super cars: each is crossed off the first time you drive it, and its garage goes on the map
  drove(c) {
    const s = this.supers.find(q => q.type === c.type); if (!s || this.driven.has(s.type)) return; this.driven.add(s.type); this.persist(); this.sound.chime(); const n = this.driven.size, of = this.supers.length; emit('super_car_driven', { vehicle: s.name, count: n, total: of });
    if (n < of) this.on.banner(s.name, `${n} of ${of} super cars driven. Its garage is on your map now`); else this.on.banner('Every super car driven', 'Their garages stay on your map, so you can borrow them whenever you like');
  }
  // Tell the driver once each time the car gets worse
  report() {
    const c = this.p.car; if (!c || this.locked || c.state === this.told) return; this.told = c.state;
    if (c.state === 'severe') this.on.alert('VEHICLE INTEGRITY: CRITICAL', 'warn'); else if (c.state === 'failing') this.on.alert('WARNING: VEHICLE SYSTEM FAILURE IMMINENT', 'bad'); else if (c.state === 'dead') { emit('car_wrecked', { vehicle: c.name }); this.on.alert('VEHICLE IMMOBILIZED', 'bad', 5); if (!this.police.wanted) this.on.toast(this.touchy ? 'Repair fixes it, or get out and find another ride' : 'R repairs it, F gets you out to find another ride'); }
  }
  logic(dt) {
    const p = this.p; this.played += dt; if ((this.keepIn = (this.keepIn ?? 2) - dt) <= 0) { this.keepIn = 2; this.remember(); } this.near = null; this.report(); this.police.update(dt); if (this.locked) { this.offer = null; this.tips.update(dt); return; } if ((this.lookIn = (this.lookIn || 0) - dt) <= 0) { this.lookIn = .3; const w = this.walker; this.ride = p.car ? null : this.vehicles.find(v => v.mode !== 'off' && v.type !== 'police' && v.state !== 'dead' && Math.abs(v.x - w.x) < 9 && Math.abs(v.z - w.z) < 9 && v.reach(w.x, w.z) < 2.8); const s = this.boatNear = p.car ? null : p.boat ? this.helm.alongside() : this.helm.near(w.x, w.z); const f = this.planeNear = p.car || this.away ? null : this.wings.near(w.x, w.y, w.z); if (f) f.at = { x: w.x + (f.p.x - w.x) * .3, y: w.y + 1.5, z: w.z + (f.p.z - w.z) * .3 }; if (s) s.at = { x: w.x + (s.b.x - w.x) * .3, y: w.y + 1.5, z: w.z + (s.b.z - w.z) * .3 }; }
    const w0 = this.walker.seat || this.door.on; for (const m of this.markers) {
      const d = Math.hypot(m.x - p.x, m.z - p.z); m.g.visible = !(m.race && this.race); m.sp.visible = d > 15; if (d < 3.6 && p.y < 2 && !p.plane && !this.fall.on && !this.race && !this.talk.active) { this.near = m; const slow = p.car ? p.car.speed < 1 : this.walker.v < .5; m.dwell = slow ? (m.dwell || 0) + dt : 0; if (m.stop && !m.dismissed && m.dwell > .45 && !w0) this.open(m); } else if (d > 6) { m.dismissed = false; m.dwell = 0; }
    }
    this.flag.g.visible = this.target === 'pin' && !this.race; this.talk.update(dt);
    this.hoard.forEach((s, i) => { const m = this.coinMeshes[i]; if (this.coins.has(i)) return; m.rotation.y += dt * 2; if (s.lift) s.y = COINS[i].y + Math.max(0, this.world.bridge.a - .3) * s.lift; m.position.y = s.y + Math.sin(this.time * 2 + i) * .15; if (Math.hypot(s.x - p.x, (s.y - p.y - .8) * .8, s.z - p.z) < s.reach) { this.coins.add(i); m.visible = false; this.sound.chime(); emit('coin_collected', { coin: i + 1, count: this.coins.size, total: COINS.length }); if (this.coins.size === COINS.length) this.upgrade(); this.persist(); if (this.coins.size < COINS.length) this.on.banner('Coin found', `${this.coins.size} of ${COINS.length}. Unlike most coins, this one keeps its value.`); } });
    this.street.update(dt); if (this.race?.street && p.car?.state === 'dead') this.street.finish(false, 'Your car crashed for good'); else if (this.race?.street && this.race.rival.state === 'dead') this.street.finish(true, 'They broke down');
    if (this.race && !(this.race.wait > 0)) { const R = this.race, G = R.gates[R.n]; R.t += dt; if (Math.hypot(G.x - p.x, G.z - p.z) < (R.street ? 11 : 8.5)) { R.n++; if (R.n < R.gates.length || !R.street) this.sound.chime(R.n < R.gates.length); if (R.n >= R.gates.length) { if (R.street) return this.street.finish(true); const t = R.t, rec = !this.best || t < this.best; if (rec) this.best = t; emit('race_finished', { race: 'Hotfix Run', result: rec ? 'record' : 'finished', seconds: Math.round(t) }); this.persist(); this.race = null; this.gate.g.visible = false; this.on.banner(rec ? 'New best time' : 'Hotfix deployed', `${t.toFixed(1)} s${rec ? '' : ` (best ${this.best.toFixed(1)} s)`}`); } else this.setGate(); } }
    if (!this.away && outOfBounds(p.x, p.y, p.z) && !this.sinking) { this.sinking = 1.1; for (let i = 0; i < 30; i++) this.puff(p.x, -1.4, p.z, 2); this.sound.burst(.4, 1500, .9); } if (this.sinking) { this.sinking -= dt; if (this.sinking <= 0) { this.sinking = 0; const m = 'Swimming is not a supported feature'; if (p.car) this.recover(m); else this.ashore(m); } }
    this.world.sea.focus.value.set(p.x, p.z); if (!this.away) this.paddle(p.car || this.walker, dt); this.offer = this.choose(); this.things.update(dt); this.tips.update(dt); if ((this.walker.seat?.k >= 1 || this.scope) && this.axis().go) this.rise(); if (this.walker.seat?.thing.knock?.gone) this.rise();
  }

  // Next place to head for, and a driving route to it.
  goal() {
    if (this.race) return { ...this.race.gates[this.race.n], name: `${this.race.street ? 'Checkpoint' : 'Gate'} ${this.race.n + 1} of ${this.race.gates.length}`, race: true }; let m = this.aimed();
    if (m && (m.pin ? reached(m, this.p.x, this.p.z) : Math.hypot(m.x - this.p.x, m.z - this.p.z) < 5)) { this.target = null; if (m.pin) { this.sound.chime(); this.on.toast(`You made it: ${m.name}`); } m = null; } if (!m) m = this.markers.filter(q => q.stop?.kind === 'project' && !this.found.has(q.stop.slug)).sort((a, b) => Math.hypot(a.x - this.p.x, a.z - this.p.z) - Math.hypot(b.x - this.p.x, b.z - this.p.z))[0]; return m && this.goalOf(m);
  }
  dropPin(x, z, name) { this.pin = makePin(x, z, name); this.target = 'pin'; const [a, b] = this.pin.at; this.flag.g.position.set(a, groundHeight(a, b), b); }
  aimed() { if (this.target === 'pin') return this.pin; return this.target ? this.markers.find(q => q.id === this.target) : undefined; } // the one picked on the map, if any
  goalOf(m) { const s = m.stop; return { id: m.id, x: m.x, z: m.z, name: s ? s.name : m.pin ? m.name : 'Hotfix Run', no: m.label, kind: s ? s.kind : m.pin ? 'pin' : 'race', spot: s ? s.spot : RACE_START, pin: m.pin && m }; }
  route(goal) {
    const { x, z } = this.p; if (this.away) { const d = [goal.x - x, goal.z - z]; return { points: [[x, z], [goal.x, goal.z]], length: Math.hypot(...d), pin: true, bearing: wrap(Math.atan2(...d) - this.viewYaw()) }; } /* as the gull flies */ const { points, length } = goal.pin ? wayTo(goal.pin, x, z) : route(x, z, goal), dir = along(points, 26); if (this.race) for (const g of this.race.gates.slice(this.race.n + 1, this.race.n + 3)) points.push([g.x, g.z]);
    return { points, length, pin: !!goal.pin, bearing: dir ? wrap(Math.atan2(dir[0] - x, dir[1] - z) - this.viewYaw()) : 0 };
  }
  viewYaw() { return Math.atan2(this.camAt.x - this.camPos.x, this.camAt.z - this.camPos.z); }

  // Could you see something standing there right now? Asked before anyone is moved, added or taken away.
  inView(x, z, far = 230) {
    const L = this.p.look, c = this.camPos; if (!L) return false; const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz); if (d > far) return false; if (d < 14) return true;
    return dx * L.x + dz * L.z > d * .35 && this.police.clear(c.x, c.z, x, z);
  }

  /* ---------- loop ---------- */
  sync() { const p = this.p, o = p.car || this.walker; p.x = o.x; p.y = o.y; p.z = o.z; p.h = o.h; }
  simulate(dt) {
    this.lot.update(this); const p = this.p, a = this.axis(), c = p.car;
    if (this.started) {
      if (c) { Object.assign(c.input, { gas: Math.max(a.up, a.gas), brake: Math.max(a.down, a.brake), steer: a.x, hand: a.act, boost: a.boost }); if (this.sinking) Object.assign(c.input, { gas: 0, brake: 0 }); if (this.locked || this.race?.wait > 0) Object.assign(c.input, { gas: 0, brake: c.forward > .5 ? 1 : 0, steer: 0, hand: true, boost: false }); c.drive(dt, this.world, this.fx); this.doorman(c); c.sync(dt); }
      else if (p.boat) this.helm.drive(dt, a, this.locked);
      else if (p.plane) this.wings.drive(dt, a, this.locked);
      else if (this.fall.on) this.fall.drive(dt, a);
      else if (this.door.on && !this.locked) this.door.step(dt, a);
      else if (this.locked || this.talk.active || this.scope) this.walker.update(dt, this.world, 0, 0, false, false, this.vehicles); else { const y = this.look.yaw, fwd = a.up - a.down + a.y, mx = Math.sin(y) * fwd - Math.cos(y) * a.x, mz = Math.cos(y) * fwd + Math.sin(y) * a.x; this.walker.update(dt, this.world, mx, mz, a.run, a.act, this.vehicles); this.fall.watch(this.walker); }
      this.police.drive(dt); this.street.drive(dt); this.sync(); this.door.update(dt);
    }
    for (const v of this.vehicles) if (v !== c && v.mode === 'loose' && !this.traffic.cars.includes(v)) { v.coast(dt, this.world, this.fx); v.sync(dt); if (v.speed < .05 && !v.air) v.mode = 'parked'; }
    const near = this.crowd.p.filter(q => Math.abs(q.x - p.x) < 200 && Math.abs(q.z - p.z) < 200); this.traffic.update(dt, this.world, p, [...this.vehicles, ...near, ...(c ? [] : p.plane ? p.plane.fly ? [] : [p.plane] : this.fall.on ? [] : [this.walker])], this.fx); collideCars(this.vehicles, this.traffic, this.fx); if (!this.started) Object.assign(c, { x: 2.6, z: 222, h: Math.PI, vx: 0, vz: 0, yaw: 0 }); /* nobody pushes your car away while you read the title */ if (c && this.started) { this.sync(); c.root.position.set(c.x, c.y, c.z); }
  }
  frame(now) {
    if (!this.pace.due(now)) return; const raw = Math.max(0, now - this.last) / 1000; this.last = now; const dt = Math.min(raw, .1); this.watchSpeed(raw); // time always counts in seconds, so 30 pictures a second drive as far as 144
    if (!this.paused || !this.time) { // always draw one real frame, even if a dialog is already open
      this.time += dt; const n = Math.max(1, Math.ceil(dt * 50 - .01)); /* never more than a fiftieth of a second at once */ for (let i = 0; i < n; i++) this.simulate(dt / n); this.bodies.look(); this.afloat.update(dt); this.airfield.update(dt); this.helm.update(dt); this.wings.update(dt); this.fall.update(dt); this.raptors.update(dt); this.beach.update(dt); this.corner.update(dt); this.bodies.update(dt); this.world.bridge.update(dt, this); this.world.tend(dt, this); { const q = !this.started && this.at && this.safe(this.at.x, this.at.z) ? this.at : this.p; this.world.grow(q.x, q.z, 3); } /* before you start, the place you will go on from comes first */ this.world.trim(this.cam.position, this.q === 3 ? 90 : 250); this.crowd.close = this.q === 3 ? 0 : 24; this.world.bob?.(this.p.x, this.p.z); this.crowd.update(dt, this.vehicles, this.p, this.cam.position, this.sight); if (this.started) this.logic(dt); this.debug?.tick(dt); this.updateFx(dt);
      this.sky.update(dt, this.started ? this.p : this.camAt.clone().setY(0)); this.world.update(dt, this.sky, this.time); this.airfield.light(dt); this.updateLights(); this.camera(dt); this.on.hud(dt);
    }
    const hp = this.walker.phones, ride = this.p.car; hp.visible = !!this.sound.phones && (!ride || !!ride.t.quiet);
    this.sound.frame(this.started ? this.p.car || this.p.boat || this.p.plane || (this.fall.on ? this.fall : null) : null, this.p.car?.slip || 0, this.sky, this.paused || !this.started, this.police.siren(), this.raptors.roar(), this.raptors.hurt(), this.raptors.heard()); this.sound.air?.frame(this.fall, this.paused || !this.started, this.sound.phones); this.sound.street?.frame(this, dt, this.paused || !this.started, this.sound.phones);
    if (this.paused && !this.live && this.redraw-- <= 0) return; this.drawn = (this.drawn || 0) + 1; /* live: the graphics panel is open, so you see what a setting does and what it costs */ // nothing moves behind a list or a dialog, so the last picture can stay up
    if (this.view) { /* from up high you see further, on the fastest setting too */ const far = this.view * (1 + 1.2 * Math.min(1, Math.max(0, this.away && !this.p.boat ? (this.camPos.y - 12) / 50 : 0))), c = this.cam; if (Math.abs(far - c.far) > .5) { c.far += (far - c.far) * .06; if (Math.abs(far - c.far) < 1) c.far = far; this.sky.thick = 1.7 / c.far; c.updateProjectionMatrix(); } } this.sky.follow(this.cam, this.renderer.getPixelRatio()); const look = this.camAt.clone().sub(this.camPos).setY(0).normalize(); this.p.look = this.started ? { x: look.x, z: look.z } : null; if ((this.tick = (this.tick || 0) + 1) % 30 === 1) this.traffic.crowd(this.sky.hours, this.sky.now.dim, this.p); this.sight.look(this.cam, this.sky.sun.position, this.sky.sun.castShadow); this.sight.cull(); this.fleet.draw(this.vehicles, this.lot, this.cam.position, this.sight); this.world.meadow.update(look.clone().multiplyScalar(30).add(this.camPos), this.sight); const ex = (.86 + this.sky.night * .34) * (1 + (1 - this.sky.now.dim) * (1 - this.sky.night) * .9); this.renderer.toneMappingExposure = ex; (this.mirror ||= new Mirror(this)).frame(dt); if (this.pipe) this.pipe.render(dt, ex); else this.renderer.render(this.scene, this.cam); this.cracks.frame(dt, this.renderer);
  }
  updateLights() {
    const L = this.sky.lights, on = L > .12; Vehicle.lights = L; Vehicle.beamMat.opacity = L * .3; const h = materials().head; h.color.setRGB(1, .95, .82).multiplyScalar(.7 + L * 3.2);
    for (const v of this.vehicles) v.beamOn = on && !v.air && v.mode !== 'parked' && v.mode !== 'off' && v.root.visible; const lit = inSquare(this.p.x, this.p.z) ? 2.9 : this.p.z > 238 && this.p.z < 266 ? 1.7 : 1; this.glow.intensity += (L * 9 * lit - this.glow.intensity) * .06; this.glow.color.setHSL(lit > 1 ? .5 + .48 * Math.sin(this.time * .35) : .092, lit > 1 ? .4 : 1, .84); /* among the neon the light is brighter and changes colour */ this.glow.position.set(this.p.x, this.p.y + 6.5, this.p.z); const c = this.p.car; if (!c) this.spot.intensity = 0; if (c) { this.lampRig.position.copy(c.root.position); this.lampRig.rotation.set(c.root.rotation.x, c.h, 0, 'YXZ'); this.spot.position.set(0, .9, c.t.L / 2 - .4); this.spot.intensity = L * 260; }
  }
  // Comes in quickly when something is in the way, and goes back out gently
  ease(k, to, dt) { const v = this[k] ?? to; this[k] = this.snap ? to : v + (to - v) * (1 - Math.exp(-dt * (to < v ? 20 : 4))); }
  camera(dt) {
    const cam = this.cam, pos = new V3(), at = new V3(), p = this.p, L = this.look; let fov = 58;
    if (!this.started) {
      const t = this.calm ? 0 : this.time * .035; pos.set(-36 + Math.sin(t) * 26, 60 + Math.sin(t * 1.7) * 5, 268 + Math.cos(t) * 12); at.set(-34 + Math.sin(t) * 12, 44, -100); this.camPos.copy(pos); this.camAt.copy(at); fov = 46;
    } else {
      L.idle += dt; const c = p.car || p.boat, fly = p.plane; if (p.boat) this.walker.torso.visible = this.camMode !== 2;
      if (fly) fov = this.wings.camera(pos, at, L, this.camMode, dt, this.snap);
      else if (c) {
        if (L.idle > 1.6 && c.speed > 3) { const k = Math.exp(-dt * 2.6); L.yaw *= k; L.pitch *= k; } const v = c.speed, drift = v > 6 ? wrap(Math.atan2(c.vx, c.vz) - c.h) : 0, head = Math.abs(drift) < 1.4 ? drift * .45 : 0;
        this.cy = this.cy === undefined || this.snap ? c.h : this.cy + wrap(c.h + head - (c.t.bike ? c.yaw * .13 : 0) - this.cy) * (1 - Math.exp(-dt * 5.5)); /* on a bike you look where you are going to turn */ const y = this.cy + L.yaw, m = this.camMode;
        if (m === 2 && c.eye) { const A = c.h + L.yaw; pos.copy(c.eye); at.set(pos.x + Math.sin(A) * 10, pos.y - .5 - L.pitch * 6, pos.z + Math.cos(A) * 10); }
        else if (m === 2) { pos.set(c.x + Math.sin(c.h) * .3, c.y + c.t.roof + .12, c.z + Math.cos(c.h) * .3); at.set(pos.x + Math.sin(c.h + L.yaw) * 10, pos.y - .7 - L.pitch * 6, pos.z + Math.cos(c.h + L.yaw) * 10); }
        else { const big = Math.max(0, c.t.roof - 1.6), d = (m ? 10.5 : 6.7) + v * .035 + (c.t.L - 4.5) * (c.t.bike ? .75 : 1) + big, el = .24 + L.pitch * .9, up = 1.35 + big * .85; at.set(c.x + Math.sin(this.cy) * 1.5, c.y + up, c.z + Math.cos(this.cy) * 1.5); pos.set(c.x - Math.sin(y) * d * Math.cos(el), c.y + up - .2 + Math.sin(el) * d, c.z - Math.cos(y) * d * Math.cos(el)); }
        fov = 58 + Math.min(20, v * .42) + (c.burning ? 9 : 0);
      } else { const chat = this.chat = clamp((this.chat || 0) + (this.talk.active ? dt : -dt) * 2.5, 0, 1), ch = chat * chat * (3 - 2 * chat), w = this.walker, rest = this.rest = clamp((this.rest || 0) + (w.seat && !w.seat.out ? dt : -dt) * 1.4, 0, 1), F = this.fall, far = this.back = (this.back || 0) + ((F.on === 'glide' ? 8.5 : F.on ? 3 : 0) - (this.back || 0)) * Math.min(1, dt * 1.8), d = 4.4 - ch + rest * .8 + far, el = .12 + L.pitch * .9 + rest * .06 + Math.min(1, far / 3) * .1; if (L.idle > 2.2 && w.v > 2) L.yaw += wrap(w.h - L.yaw) * Math.min(1, dt * .8) * (Math.abs(wrap(w.h - L.yaw)) < 2 ? 1 : 0); const y = L.yaw; const up = w.y + 1.6 - ch * .72 - rest * .5 + Math.min(2.6, far * .34), to = .35 + ch * .25, S = Math.sin(y), C = Math.cos(y), col = this.world.col; let ox = -C * to, oz = S * to; // over the shoulder. Talking: a little closer, with both of you above the panel
        for (const [back, free] of [[0, .9], [1.5, .75], [3, .6]]) col.test(w.x - S * back, w.y, w.z - C * back, 1.5, (nx, nz, k, o) => { if (o.r || o.h < up || k > 1.5) return; const t = clamp((S * nx + C * nz + .6) / .6, 0, 1), push = (free - (1.5 - k) - ox * nx - oz * nz) * t * t * (3 - 2 * t); if (push > 0) { ox += nx * push; oz += nz * push; } }); // a wall beside or behind you: look past the other shoulder, that leaves room for the camera
        const q = this.shoulder ||= [ox, oz], f = this.snap ? 1 : 1 - Math.exp(-dt * 9); q[0] += (ox - q[0]) * f; q[1] += (oz - q[1]) * f; const room = col.reach(w.x, up, w.z, w.x + q[0], up, w.z + q[1], .3); at.set(w.x + q[0] * room, up, w.z + q[1] * room);
        pos.set(at.x - Math.sin(y) * d * Math.cos(el), at.y + Math.sin(el) * d, at.z - Math.cos(y) * d * Math.cos(el)); }
      // Pull in if a building is in the way
      const o = c || fly ? new V3(p.x, p.y + (fly ? fly.t.roof : 1.4), p.z) : at.clone(), col = this.world.col, full = pos.clone(), dx = pos.x - o.x, dz = pos.z - o.z; let far = 1; for (const a of c || fly ? [0] : [0, -.15, .15, -.3, .3]) { const s = Math.sin(a), k = Math.cos(a); far = Math.min(far, col.reach(o.x, o.y, o.z, o.x + dx * k - dz * s, pos.y, o.z + dz * k + dx * s, .3) + Math.abs(a) * 1.6); } far = Math.max(c || fly ? .12 : .04, far); /* it also looks a little to both sides, to start moving before a wall gets there */ this.ease('far', far, dt); pos.lerpVectors(o, full, this.far); if (this.far > far && col.blocked(pos.x, pos.y, pos.z, .1)) { this.far = far; pos.lerpVectors(o, full, far); } if (!c && !fly) { const t = this.walker.torso, d = Math.hypot(pos.x - p.x, pos.z - p.z); t.visible = d > (t.visible ? .62 : .72); } /* with your back to a wall the camera would be inside your head */ if (p.boat) { const d = Math.abs(pos.z + 252); if (d < 24 && !c.t.tall && pos.x > -418 && pos.x < -370) pos.y = Math.min(pos.y, .3 + Math.max(0, d - 13) * .3); /* duck under the bridge */ pos.y = Math.max(pos.y, Math.max(-1, bed(pos.x, pos.z, this.world.bridge)) + .45); } else pos.y = Math.max(pos.y, Math.max(-1, groundHeight(pos.x, pos.z)) + .45);
      this.blend = Math.min(1, this.blend + dt / (this.calm ? .01 : 1.9)); const e = this.blend >= 1 || this.snap ? 1 : 1 - Math.pow(1 - this.blend, 3); this.camPos.lerp(pos, this.blend < 1 ? e * .16 + .02 : 1); this.camAt.lerp(at, this.blend < 1 ? e * .16 + .02 : 1); if (this.snap) { this.camPos.copy(pos); this.camAt.copy(at); this.snap = false; this.blend = 1; }
    }
    if (this.scope) { const t = this.scope, y = L.yaw, e = L.pitch; this.camPos.set(t.x + Math.sin(y) * .5, t.y + 1.55, t.z + Math.cos(y) * .5); this.camAt.set(this.camPos.x + Math.sin(y) * 10, this.camPos.y - Math.sin(e) * 10, this.camPos.z + Math.cos(y) * 10); fov = 13; }
    // A crash throws the camera forward on a spring and rattles it; hard ones for longer
    cam.position.copy(this.camPos); const q = this.shake * this.shake, w = this.time * 1.0, n = (a, b) => Math.sin(w * a) * .6 + Math.sin(w * b + 1.7) * .4; this.shake = Math.max(0, this.shake - dt * (.55 + (1 - this.shake) * .5)); const st = Math.min(dt, .03); this.kick.addScaledVector(this.lean, -130 * st).multiplyScalar(Math.exp(-st * 11)); this.lean.addScaledVector(this.kick, st);
    const aim = this.camAt.clone(); let roll = 0; if (!this.calm && this.started) { cam.position.add(this.lean).add(new V3(n(71, 113), n(83, 127), n(67, 101)).multiplyScalar(q * .34)); aim.add(new V3(n(59, 97), n(73, 109), n(89, 61)).multiplyScalar(q * .3)); roll = n(47, 79) * q * .075; } if (p.plane && this.started) roll += this.wings.tilt || 0;
    cam.lookAt(aim); cam.rotateZ(roll); if (this.aspect < 1) fov += 12; if (Math.abs(cam.fov - fov) > .05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); }
  }

  /* ---------- quality ---------- */
  // q: 0 High, 1 Medium, 2 Fast, 3 Fast without shadows, with gfx.mine, your own settings, on top. What belongs to each is in tuning.js, what this machine gets in device.js
  async setQuality(q, tell) {
    if (this.switching) { this.want = q; return; } this.switching = true; this.aim = q; this.want = null; const g = this.gfx, mine = g.mine; try {
    const r = this.renderer, m = this.world.meadow, L = LEVELS[q], E = settle({ ...g }, q).effects, sun = this.sky.sun, dark = !!E.shadows, keep = !!this.pipe && E.pipe && this.pipe.key === Pipeline.key(E), pipe = keep ? this.pipe : E.pipe ? new Pipeline(r, this.scene, this.cam, this.sky, this.world.boxes, E) : null;
    const jobs = [], all = tell && kinds(this.scene).length * 2, one = () => tell?.('paint', all), near = this.q !== undefined && !!pipe === !!this.pipe && sun.castShadow === dark; /* the city is drawn with the same shaders as now, so nothing has to be loaded again */
    if (!near) for (const o of kinds(this.scene)) { const was = sun.castShadow, old = r.getRenderTarget(), kids = o.children; o.children = []; r.setRenderTarget(pipe ? pipe.gb : null); r.shadowMap.enabled = sun.castShadow = dark; /* as the new level will have them */ { const job = r.compileAsync(o, this.cam, this.scene); jobs.push(job); if (tell) job.then(one, () => {}); } r.shadowMap.enabled = sun.castShadow = was; r.setRenderTarget(old); o.children = kids; one(); await breathe(); }
    if (pipe && !keep) jobs.push(...pipe.compile()); r.setRenderTarget(null); await Promise.all(jobs); if (pipe && !keep) { const s = r.getDrawingBufferSize(new THREE.Vector2()); pipe.setSize(s.x, s.y); await pipe.warm(near); } this.q = q; { const now = g.mine; g.mine = mine; settle(g, q); g.mine = now; } this.world.haze = E.lamps; openShops(E.shops); this.sky.ripples = E.ripples; r.shadowMap.enabled = sun.castShadow = dark; this.sky.sharp(E.shadows); m.thin(E.blades, E.flowers); this.view = E.view; this.cam.far = E.view || 3000; this.sky.thick = E.view ? 1.7 / E.view : 0; { const w = this.world, k = !!L.simple; if (k !== !!w.plain) { w.plain = k; w.rich ||= w.crown.geometry; w.crown.geometry = k ? w.poor ||= plainCrown() : w.rich; } }
    if (!keep) this.pipe?.dispose(); this.pipe = pipe; this.resize(); this.pace.rest(1.5); if (this.paused && this.time) { this.sky.update(0, this.started ? this.p : this.camAt.clone().setY(0)); this.world.update(0, this.sky, this.time); } /* the city stands still behind the panel, but its light follows the settings */
    } finally { this.switching = false; this.aim = this.q; } const w = this.want; this.want = null; if (w !== null && (w !== this.q || g.mine !== mine)) return this.setQuality(w); // chosen while this one was still loading
  }
  // Your own choice, kept for the next visit. From now on only the sharpness of the picture may still change by itself, and not even that once you have set it
  pick(q, id) { const g = this.gfx; g.manual = true; g.forced = false; g.pick = id; g.scale = 1; this.persist(); this.pace.reset(); return this.setQuality(q).catch(e => console.warn('Could not change the graphics', e)); }
  // One of the three levels: 0 High, 1 Medium, 2 Fast. Your own settings are put away, not thrown away
  preset(q) { const g = this.gfx; q = Math.max(g.best, q); g.mine = null; return this.pick(q === 2 ? g.fast : q, LEVELS[q].id); }
  // Change one setting, starting from what is on now
  tune(id, value) { const g = this.gfx, q = this.want ?? this.aim; g.mine = { ...(g.mine || standard(g, q)), [id]: value }; g.kept = { level: q, set: g.mine }; return this.pick(q, 'custom'); }
  // Back to the settings you made before
  custom() { const g = this.gfx; if (!g.kept) return; g.mine = g.kept.set; return this.pick(g.kept.level, 'custom'); }
  // G: Fast, Medium, High, and round again
  cycleQuality() {
    const g = this.gfx, own = !!g.mine, now = Math.min(this.want ?? this.aim, 2), q = now <= g.best ? 2 : now - 1; this.preset(q);
    return g.best === 2 ? 'Graphics: Fast. This browser has nothing more' : `Graphics: ${LEVELS[q].name}${own ? '. Your own settings are still behind the gear' : ''}`;
  }
  // The page decides how big the picture is shown, gfx how many pixels are drawn for it. The buttons and signs on top are part of the page, so they stay sharp
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, d = density(this.gfx, w, h, devicePixelRatio) * (1 + 1e-9), r = this.renderer; this.aspect = w / h; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); r.setPixelRatio(d); r.setSize(w, h, false); const s = r.getDrawingBufferSize(new THREE.Vector2()); this.pipe?.setSize(s.x, s.y); this.ppx.value = h * d * .8; this.redraw = 2;
  }
  // Too slow for a while? First fewer pixels, then an easier level. pace.js decides, this carries it out
  watchSpeed(raw) {
    if (this.switching || this.paused || document.hidden) return; const c = this.pace.add(raw); if (!c) return;
    this.gfx.scale = c.scale; if (c.level !== this.q) this.setQuality(c.level).catch(e => console.warn('Could not change the graphics', e)); else this.resize();
  }

  place() { return district(this.p.x, this.p.z); }
  weatherLabel() { return WEATHER[this.sky.weather].label; }
}
