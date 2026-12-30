// Tall painted cumulus. Clouds are ray-marched into a panorama a slice at a time, then the sky and
// the reflections both read from it, so the expensive part never runs per frame.
import * as THREE from '../lib/three.js';
import { rng } from './textures.js';

// Tileable 3D noise made of overlapping puffs: R is large and lumpy, G is fine.
function puffs() {
  const S = 64, data = new Uint8Array(S * S * S * 2), r = rng(12);
  const layer = n => { const p = new Float32Array(n * n * n * 3); for (let i = 0; i < p.length; i++) p[i] = r(); return p; };
  const near = (p, n, x, y, z) => { // distance to the closest puff centre, wrapping at the edges
    const fx = x * n, fy = y * n, fz = z * n, ix = fx | 0, iy = fy | 0, iz = fz | 0; let best = 9;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const k = (((ix + a + n) % n) * n * n + ((iy + b + n) % n) * n + (iz + c + n) % n) * 3, dx = ix + a + p[k] - fx, dy = iy + b + p[k + 1] - fy, dz = iz + c + p[k + 2] - fz, d = dx * dx + dy * dy + dz * dz; if (d < best) best = d;
    }
    return 1 - Math.min(1, Math.sqrt(best));
  };
  const A = layer(4), B = layer(9), C = layer(17); let i = 0;
  for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, w = z / S, a = near(A, 4, u, v, w), b = near(B, 9, u, v, w), c = near(C, 17, u, v, w); data[i++] = (a * .66 + b * .34) * 255; data[i++] = (b * .55 + c * .45) * 255;
  }
  const t = new THREE.Data3DTexture(data, S, S, S); t.format = THREE.RGFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

export class Clouds {
  constructor(renderer, sun, { small = false } = {}) {
    this.r = renderer; this.W = small ? 1024 : 2048; this.H = small ? 320 : 640; this.tiles = small ? 32 : 64; this.next = 0; this.due = 0;
    this.target = new THREE.WebGLRenderTarget(this.W, this.H, { depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.u = { uN: { value: puffs() }, uSun: sun, uOff: { value: new THREE.Vector2(3, 8) }, uX: { value: new THREE.Vector2(0, 1) } };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false, defines: { STEPS: small ? 72 : 170 },
      vertexShader: 'uniform vec2 uX; varying vec2 vUv; void main(){vUv=vec2(mix(uX.x,uX.y,uv.x),uv.y); gl_Position=vec4(vUv.x*2.-1.,uv.y*2.-1.,0.,1.);}',
      fragmentShader: `precision highp sampler3D; varying vec2 vUv; uniform sampler3D uN; uniform vec3 uSun; uniform vec2 uOff;
      const float B0=.75, HT=5.2; // kilometres
      float dens(vec3 p, float fine){
        float h=(p.y-B0)/HT; if(h<0.||h>1.05) return 0.;
        vec2 q=p.xz+uOff;
        float c=texture(uN,vec3(q*.021,.37)).r*.72+texture(uN,vec3(q*.063,.71)).r*.42;
        float top=smoothstep(.50,.83,c); if(top<=.001) return 0.;
        float d=top*1.02-h-.03+(texture(uN,vec3(q.x,p.y*1.1,q.y)*.155).r-.56)*.62*smoothstep(0.,.22,h+.06);
        d+=(texture(uN,vec3(q.x,p.y,q.y)*.52).g-.5)*.17*fine;
        return clamp(d*6.,0.,1.)*smoothstep(0.,.03,h);
      }
      // How far it is safe to move on from here without a cloud in the way, in kilometres. Clouds only grow so fast from
      // one place to the next, so well clear of one there is nothing to miss.
      float room(vec3 p){
        vec2 q=p.xz+uOff; float c=texture(uN,vec3(q*.021,.37)).r*.72+texture(uN,vec3(q*.063,.71)).r*.42;
        return max((.5-c)/.3,((p.y-B0)/HT-smoothstep(.50,.83,c)*1.02-.33)/1.3);
      }
      void main(){
        float az=(vUv.x-.5)*6.2831853, el=vUv.y*vUv.y*1.5707963; vec3 d=vec3(cos(az)*cos(el),max(sin(el),.012),sin(az)*cos(el));
        vec3 L=normalize(vec3(uSun.x,abs(uSun.y)+.16,uSun.z)); // by night this is the moon's side, close enough
        float t0=B0/d.y, t1=min((B0+HT)/d.y,40.); if(t0>38.){gl_FragColor=vec4(0.);return;}
        float n=float(STEPS), dt=(t1-t0)/n, T=1., lit=0., amb=0., dist=0., w=0.;
        float t, s0=t0+dt*fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)*.35;
        for(int i=0;i<STEPS;i++){
          t=s0+dt*float(i); vec3 p=d*t; float far=room(p)/dt; if(far>=1.){i+=int(far)-1;continue;} float a=dens(p,1.);
          if(a>.01){
            float s=0., st=.13; vec3 q=p; for(int k=0;k<6;k++){q+=L*st; s+=dens(q,k<2?1.:0.)*st; st*=1.55;}
            float l=exp(-s*1.5), al=1.-exp(-a*dt*5.5), g=T*al; lit+=g*l; amb+=g*clamp((p.y-B0)/HT*1.5+.12,0.,1.); dist+=g*t; w+=g; T*=1.-al; if(T<.02) break;
          }
        }
        if(w<.002){gl_FragColor=vec4(0.);return;}
        float D=dist/w; gl_FragColor=vec4(lit/w,amb/w,1.-exp(-D*D*.0011),smoothstep(0.,.92,1.-T)*(1.-smoothstep(31.,40.,D)));
      }`,
    });
    this.scene = new THREE.Scene(); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(.5, .5, 0), this.mat); this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.cam = new THREE.Camera();
    // The plane spans 0..1, so uv drives everything; only its slice of the panorama is drawn
    this.draw(0, this.tiles);
  }
  draw(from, count) {
    const r = this.r, old = r.getRenderTarget(), auto = r.autoClear; this.u.uX.value.set(from / this.tiles, Math.min(1, (from + count) / this.tiles)); r.autoClear = false; r.setRenderTarget(this.target); r.render(this.scene, this.cam); r.setRenderTarget(old); r.autoClear = auto;
  }
  update(dt, wind) { this.u.uOff.value.x -= dt * (.012 + wind * .02); this.due = Math.min(this.due + dt * 60, 1.5); if (this.due < .99) return; this.due--; this.draw(this.next, 1); this.next = (this.next + 1) % this.tiles; } // sixty slices a second at most, however fast the screen is
}
