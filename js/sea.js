// The sea. Swell that steepens and breaks as it reaches the beach, a waterline that runs up the sand and slides back,
// and rings around anyone who walks in. The same wave formula runs here and on the graphics card, so things can float and splash.
import * as THREE from '../lib/three.js';
import { surface } from './sky.js';
import { rng } from './textures.js';
import { COASTS } from './land.js';

export const LEVEL = -1.55, SLOPE = .062, SAND = 285; // still water, how steep the beach is, and where it starts to fall
const S = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const crest = p => { const s = .5 + .5 * Math.sin(p + .45 * Math.sin(p)); return s * s; }, phase = (x, z, t) => .36 * z + 1.15 * t + .9 * Math.sin(x * .021) + .5 * Math.sin(x * .047 + 1.3);
// Height of the water at a point
export function seaLevel(x, z, t = surface.uTime.value) {
  const near = S(296, 306, z) * (1 - S(430, 520, z)) * (1 - S(400, 520, Math.abs(x))), a = (.05 + .25 * S(307, 326, z)) * (1 - .45 * S(340, 420, z));
  return LEVEL + near * (a * (crest(phase(x, z, t)) - .375) + (.1 * (crest(phase(x, 309, t)) - .375) + .035 * Math.sin(x * .093) + .03 * Math.sin(x * .21 + 2)) * (1 - S(309, 322, z)) + S(312, 330, z) * (.05 * Math.sin(.21 * x + .52 * z + 1.5 * t) + .04 * Math.sin(-.33 * x + .4 * z + 1.3 * t + 2)));
}
export const depth = (x, z, ground) => (z < 266 || Math.abs(x) > 345 ? 0 : Math.max(0, seaLevel(x, z) - ground));

const WAVES = `
float crest(float p){float s=.5+.5*sin(p+.45*sin(p));return s*s;}
float phase(vec2 q){return .36*q.y+1.15*uTime+.9*sin(q.x*.021)+.5*sin(q.x*.047+1.3);}
float swell(vec2 q){float z=q.y, near=smoothstep(296.,306.,z)*(1.-smoothstep(430.,520.,z))*(1.-smoothstep(400.,520.,abs(q.x))), a=(.05+.25*smoothstep(307.,326.,z))*(1.-.45*smoothstep(340.,420.,z));
 return near*(a*(crest(phase(q))-.375)+(.1*(crest(phase(vec2(q.x,309.)))-.375)+.035*sin(q.x*.093)+.03*sin(q.x*.21+2.))*(1.-smoothstep(309.,322.,z))+smoothstep(312.,330.,z)*(.05*sin(.21*q.x+.52*z+1.5*uTime)+.04*sin(-.33*q.x+.4*z+1.3*uTime+2.)));}`;

// Foam: a web of thin lines round bubbles (red), and soft blotches (green)
let foam = null; export function foamTexture() {
  if (foam) return foam;
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), r = rng(12), C = 9, pts = Array.from({ length: C * C }, () => [r(), r()]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * C, v = y / N * C, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9; for (let q = -1; q <= 1; q++) for (let w = -1; w <= 1; w++) { const p = pts[((j + w + C) % C) * C + (i + q + C) % C], d = Math.hypot(i + q + p[0] - u, j + w + p[1] - v); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    const T = Math.PI * 2 / N, soft = .5 + .25 * Math.sin(3 * x * T + 2 * Math.sin(2 * y * T)) + .25 * Math.sin(4 * y * T + 2 * Math.sin(3 * x * T + 1)), k = (y * N + x) * 4; im.data[k] = 255 * Math.max(0, 1 - (b - a) * 2.6); im.data[k + 1] = 255 * soft; im.data[k + 2] = 0; im.data[k + 3] = 255;
  }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return foam = t;
}

// Where the new shores are: how close to land (red), and how close to a beach or rocks, not a quay (green). One dot is 4 metres
const SHORE = { x: -1000, z: -700, w: 432, h: 280, m: 4 };
function shoreMap() {
  const { x, z, w, h, m } = SHORE, a = new Uint8Array(w * h * 4), R = 11; for (const k in COASTS) COASTS[k].forEach((p, n, P) => { if (k === 'estates' && (p[1] < -585 || p[0] < 330) || p[1] > 250 || k === 'airport' && p[0] < 345) return; const q = P[(n + 1) % P.length], soft = p[2] > 1, px = ((p[0] + q[0]) / 2 - x) / m, pz = ((p[1] + q[1]) / 2 - z) / m; for (let j = Math.max(0, Math.floor(pz - R)); j < Math.min(h, pz + R); j++) for (let i = Math.max(0, Math.floor(px - R)); i < Math.min(w, px + R); i++) { const d = Math.hypot(i + .5 - px, j + .5 - pz) * m, o = (j * w + i) * 4, v = Math.max(0, 1 - d / 42); a[o] = Math.max(a[o], v * v * (soft ? 255 : 110)); if (soft) a[o + 1] = Math.max(a[o + 1], Math.max(0, 1 - d / 15) * 255); } });
  const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

export class Sea {
  constructor(scene, normals) {
    // One sheet to the horizon: fine where the waves break, coarse far away
    const xs = [-2600, -1700, -1100, -760, -600], zs = [-2600, -1500, -800, -500, -274, -150, 0, 150, 262, 280, 296]; for (let x = -520; x <= 520; x += 6.5) xs.push(x); xs.push(600, 760, 1100, 1700, 2600); for (let z = 300; z < 345; z += 1.25) zs.push(z); for (let z = 345, d = 1.6; z < 540; z += d, d *= 1.07) zs.push(z); zs.push(620, 800, 1100, 1700, 2600);
    const X = xs.length, Z = zs.length, pos = new Float32Array(X * Z * 3), nor = new Float32Array(X * Z * 3), ix = []; for (let j = 0; j < Z; j++) for (let i = 0; i < X; i++) { const k = (j * X + i) * 3; pos[k] = xs[i]; pos[k + 2] = zs[j]; nor[k + 1] = 1; if (i < X - 1 && j < Z - 1) { const q = j * X + i; if (!(zs[j] >= -500 && zs[j + 1] <= 262 && xs[i] >= -340 && xs[i + 1] <= 340)) ix.push(q, q + X, q + 1, q + 1, q + X, q + X + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(ix);
    this.rings = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)); this.n = 0; const m = new THREE.MeshStandardMaterial({ roughness: .1, metalness: 0 }), tex = foamTexture();
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTime: surface.uTime, tN: { value: normals }, tF: { value: tex }, tS: { value: shoreMap() }, uRing: { value: this.rings }, uFocus: this.focus, uWake: { value: this.wakes }, uWakeOn: this.wakeOn, uWakeBox: this.wakeBox, uWakeWide: this.wakeWide });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vSea; varying vec3 vWave; uniform float uTime;${WAVES}`)
        .replace('#include <begin_vertex>', 'vec3 transformed=position; vWave=vec3(0.,1.,0.); if(position.z>290.&&position.z<540.&&abs(position.x)<530.){float h=swell(position.xz); transformed.y+=h; vWave=normalize(vec3((h-swell(position.xz+vec2(.6,0.)))/.6,1.,(h-swell(position.xz+vec2(0.,.6)))/.6));}')
        .replace('#include <project_vertex>', 'vSea=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSea; varying vec3 vWave; uniform float uTime; uniform sampler2D tN,tF,tS; uniform vec4 uRing[8]; uniform vec2 uFocus; uniform vec4 uWake[24],uWakeBox; uniform int uWakeOn; uniform float uWakeWide; float foamy; vec2 ringN;${WAVES}`)
        .replace('#include <map_fragment>', `
          float bend=clamp((abs(vSea.x)-264.)/80.,0.,1.); bend=1.-sqrt(1.-bend*bend); bool bay=abs(vSea.x)<345.&&vSea.z>262.; float deep=bay?vSea.y+(vSea.z-${SAND}.+24.*bend)*1.55/(25.-22.*bend):3.; vec2 sh=texture2D(tS,(vSea.xz-vec2(${SHORE.x}.,${SHORE.z}.))/vec2(${SHORE.w * SHORE.m}.,${SHORE.h * SHORE.m}.)).rg*step(vSea.z,260.); float out2=bay?max(vSea.z-309.,0.):max(max(max(abs(vSea.x)-344.,0.),vSea.z-309.),-vSea.z-884.);
          vec2 drift=vec2(sin(uTime*.11),uTime*.06); vec4 f1=texture2D(tF,vSea.xz*.21-drift*.6), f2=texture2D(tF,vSea.zx*.083+drift*.35); float web=f1.r*.65+f2.r*.45, blot=f1.g*.5+f2.g*.5;
          float wob=(blot-.5)*9.; vec3 sea=mix(vec3(.085,.50,.55),vec3(.014,.18,.40),smoothstep(5.,95.,out2+wob*1.6)); sea=mix(sea,vec3(.10,.55,.57),clamp(sh.r*1.15+(blot-.5)*.25*sh.r,0.,.85)); float thin=exp(-max(deep,0.)*2.1);
          sea=mix(sea,vec3(.56,.47,.31)*mix(vec3(.62,.98,.92),vec3(1.),thin),thin*.86)+vec3(.10,.16,.13)*pow(web,3.)*smoothstep(.05,.3,deep)*(1.-smoothstep(.5,1.6,deep)); // the bottom shows through, with light playing on it
          foamy=0.; ringN=vec2(0.);
          if(sh.g>.01){ float lap=.5+.5*sin(uTime*.9+sh.g*9.+blot*5.); foamy=smoothstep(.98,1.3,web*.75+blot*.35+sh.g*(.42+.2*lap))*smoothstep(.12,.5,sh.g); }
          if(bay&&vSea.z<352.){
            float p=phase(vSea.xz)+(blot-.5)*.9, c=crest(p), q=fract(p/6.2831853), surf=smoothstep(309.,313.,vSea.z)*(1.-smoothstep(322.,338.,vSea.z+wob))*(1.-smoothstep(262.,318.,abs(vSea.x)+wob));
            float head=smoothstep(.70,.96,c)*surf, tail=smoothstep(.24,.30,q)*(1.-smoothstep(.34,.98,q))*surf; // the breaking crest, and the lace it leaves behind
            float edge=(1.-smoothstep(.015,.11,deep+(blot-.5)*.05)), wash=(1.-smoothstep(.04,.34,deep))*(.12+.42*crest(p+.8)); 
            foamy=clamp(max(head*smoothstep(.18,.55,web+blot*.55)*1.1,max(smoothstep(1.04-tail*.6,1.25-tail*.45,web+blot*.45),max(edge*smoothstep(.25,.6,web+blot*.4),smoothstep(1.05-wash*.75,1.25-wash*.55,web+blot*.4)))),0.,1.);
          }
          if(distance(vSea.xz,uFocus)<26.) for(int i=0;i<8;i++){ vec4 r=uRing[i]; float age=uTime-r.z; if(age>2.2||age<0.) continue; vec2 d=vSea.xz-r.xy; float l=length(d), k=age*1.5+.18, e=(l-k)*5., w=exp(-e*e)*(1.-age/2.2)*r.w; ringN+=d/max(l,.05)*sin((l-k)*16.)*w*.7; foamy=max(foamy,w*(1.-smoothstep(.0,.9,age))*smoothstep(.35,.7,web+blot*.5)); }
          if(uWakeOn>1&&vSea.x>uWakeBox.x&&vSea.z>uWakeBox.y&&vSea.x<uWakeBox.z&&vSea.z<uWakeBox.w){ float mid=0., arm=0., age0=0.; vec2 tilt=vec2(0.);
            for(int i=0;i<23;i++){ if(i>=uWakeOn-1) break; vec4 p=uWake[i], q=uWake[i+1]; vec2 pq=q.xy-p.xy, d=vSea.xz-p.xy; float t=clamp(dot(d,pq)/max(dot(pq,pq),1e-4),0.,1.); d-=pq*t; float l=length(d), age=uTime-mix(p.z,q.z,t), k=mix(p.w,q.w,t)*(1.-smoothstep(3.,9.,age)); if(k<=0.) continue;
              float w=uWakeWide*.42+age*.9, e=(l-w)/(.24+age*.11), a=exp(-e*e)*k; mid=max(mid,(1.-smoothstep(uWakeWide*.12,uWakeWide*.5+age*.08,l))*k*(1.-smoothstep(.4,5.,age)*.9)); if(a>arm){ arm=a; age0=age; tilt=d/max(l,.05)*sin(e*2.2)*a; } }
            float m=clamp(max(mid*1.05,arm*.5*(1.-smoothstep(1.5,6.,age0)*.6)),0.,1.); foamy=max(foamy,m*smoothstep(.78-m*.6,1.12-m*.5,web*.7+blot*.62)); ringN+=tilt*.55; }
          diffuseColor.rgb=mix(sea,vec3(.93,.97,1.),foamy*.92);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.1,.85,foamy);')
        .replace('#include <normal_fragment_maps>', `
          float away=length(vViewPosition), calm=1./(1.+away*.011); vec2 n1=texture2D(tN,vSea.xz*.061+vec2(uTime*.016,uTime*.023)).xy-.5, n2=texture2D(tN,vSea.zx*.023+vec2(-uTime*.011,uTime*.009)).xy-.5, n3=texture2D(tN,vSea.xz*.0071-vec2(uTime*.003)).xy-.5;
          vec2 chop=(n1*.55+n2*.6)*calm+n3*.2; chop*=mix(.35,1.,smoothstep(0.,.5,deep)); normal=normalize((viewMatrix*vec4(normalize(vWave+vec3(chop.x-ringN.x,0.,chop.y-ringN.y)),0.)).xyz);`);
    }; m.customProgramCacheKey = () => 'sea';
    this.mesh = new THREE.Mesh(g, m); this.mesh.position.y = LEVEL; this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  focus = { value: new THREE.Vector2(0, 9999) };
  // The track a boat leaves: white water behind it, and two waves running outwards. Newest first: x, z, when, how strong
  wake = []; wakes = Array.from({ length: 24 }, () => new THREE.Vector4()); wakeOn = { value: 0 }; wakeBox = { value: new THREE.Vector4() }; wakeWide = { value: 2 };
  trail(x, z, k, wide) {
    const W = this.wake, t = surface.uTime.value; while (W.length && t - W.at(-1)[2] > 9) W.pop(); if (x !== null) { this.wakeWide.value = wide; const p = [x, z, t, k]; if (W.length < 2 || Math.hypot(W[1][0] - x, W[1][1] - z) > 2 + wide * .5) W.unshift(p); else W[0] = p; W.length = Math.min(W.length, 24); }
    const n = this.wakeOn.value = W.length > 1 ? W.length : 0; if (!n) return; const b = this.wakeBox.value.set(1e9, 1e9, -1e9, -1e9); W.forEach((p, i) => { this.wakes[i].set(...p); const r = this.wakeWide.value + (t - p[2]) * 1.4 + 2; b.x = Math.min(b.x, p[0] - r); b.y = Math.min(b.y, p[1] - r); b.z = Math.max(b.z, p[0] + r); b.w = Math.max(b.w, p[1] + r); });
  }
  // Someone's foot came down in the water
  ring(x, z, k = 1) { const r = this.rings[this.n = (this.n + 1) % 8]; r.set(x, z, surface.uTime.value, k); }
}
export const WET_SAND = `
  float damp=smoothstep(-1.24,-1.42,vWP.y)*step(300.,vWP.z), grit=vnoise(vWP.xz*7.)*.6+vnoise(vWP.xz*23.)*.4, dune=vnoise(vec2(vWP.x*.35+vnoise(vWP.xz*.2)*3.,vWP.z*1.6)); diffuseColor.rgb*=(.90+.16*grit)*(.95+.1*dune); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.60,.62,.68),damp); roughnessFactor=mix(roughnessFactor,.22,damp*damp);`;
