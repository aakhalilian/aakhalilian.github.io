// The picture pipeline. The scene is drawn once into colour + surface data, then:
//   1. ambient occlusion     soft contact shading in corners and under cars
//   2. reflections           rays traced across the screen, then through the city's real building
//                            boxes when they leave it, then into the sky
//   3. haze and shafts of light
//   4. bloom, colour grade, and a brush filter that gathers detail into dabs of paint
import * as THREE from '../lib/three.js';
import { SKY_GLSL } from './sky.js';
import { PITCH } from './world.js';
// The whole map in blocks of the same size, not just the city: the harbor is to the west, the estates north-east
const X0 = -936, Z0 = -684, COLS = 22, ROWS = 13;

const SLOTS = 26;
// Pack every building into a texture, one row per city block, so a shader can find them quickly.
export function packBoxes(boxes) {
  const W = SLOTS * 2, data = new Float32Array(W * COLS * ROWS * 4), n = new Uint16Array(COLS * ROWS), c = new THREE.Color();
  for (const b of [...boxes].sort((p, q) => q.w * q.d * (q.y1 - q.y0) - p.w * p.d * (p.y1 - p.y0))) {
    const i = Math.floor((b.x - X0) / PITCH), j = Math.floor((b.z - Z0) / PITCH); if (i < 0 || j < 0 || i >= COLS || j >= ROWS) continue;
    const k = j * COLS + i; if (n[k] >= SLOTS) continue; c.set(b.col); const pack = Math.floor(c.r * 63) + Math.floor(c.g * 63) * 64 + Math.floor(c.b * 63) * 4096;
    data.set([b.x - b.w / 2, b.y0, b.z - b.d / 2, pack, b.x + b.w / 2, b.y1, b.z + b.d / 2, b.glass ? 1 : 0], (k * W + n[k]++ * 2) * 4);
  }
  const t = new THREE.DataTexture(data, W, COLS * ROWS, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}

// The brush: eight overlapping wedges around each pixel. How much every neighbour counts in every wedge is the same
// all over the picture, so it is worked out here once, and only the ones that count at all end up in the shader.
function dabs(R) {
  const z = 2 / R, eta = (z + .8365) / .3003, W = Array(8).fill(0), S = [], q = v => Math.max(0, v) ** 2; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const a = x / R, b = y / R; if (a * a + b * b > 1.2) continue; const four = (u, v) => { const A = z - eta * u * u, B = z - eta * v * v; return [q(v + A), q(-u + B), q(-v + A), q(u + B)]; }, p = four(a, b), d = four(Math.SQRT1_2 * (a - b), Math.SQRT1_2 * (a + b)), w = p.flatMap((v, k) => [v, d[k]]);
    const e = Math.exp(-3.125 * (a * a + b * b)) / Math.max(w.reduce((m, v) => m + v), 1e-4); w.forEach((v, k) => { W[k] += w[k] = v * e; }); S.push([x, y, w]);
  }
  const n = v => v.toExponential(7), K = [...W.keys()]; return `vec3 c,d,r=vec3(0.); float t=0.; vec3 ${K.map(k => `m${k}=vec3(0.),s${k}=vec3(0.)`).join(',')};\n` + S.map(([x, y, w]) => `c=textureLodOffset(tL,vUv,0.,ivec2(${x},${y})).rgb; d=c*c;` + w.map((v, k) => v / W[k] > 1e-7 ? ` m${k}+=c*${n(v / W[k])}; s${k}+=d*${n(v / W[k])};` : '').join('')).join('\n')
    + '\n' + K.map(k => `d=abs(s${k}-m${k}*m${k}); d.x=900.*(d.x+d.y+d.z); d.x*=d.x; d.x=1./(1.+d.x*d.x); r+=m${k}*d.x; t+=d.x;`).join('\n') + '\no=mix(src,r/max(t,1e-20),amt);';
}

// The graphics driver only finishes a shader the first time it is drawn into this kind of buffer, about a
// tenth of a second each. Draw one object per material, with a rest in between, so nothing freezes.
// The same material needs its own shader for single things, for copies and for coloured copies
export const kinds = scene => { const seen = new Set(), one = []; scene.traverse(o => { const k = o.material && `${o.material.id} ${!!o.isInstancedMesh} ${!!o.instanceColor}`; if (k && !seen.has(k)) { seen.add(k); one.push(o); } }); return one; };
export async function rehearse(r, scene, view, target, rest) {
  const L = 7, cam = view.clone(), auto = r.shadowMap.autoUpdate; cam.layers.set(L); const lights = [], one = kinds(scene); cam.updateMatrixWorld(); scene.traverse(o => { if (o.isLight) lights.push(o); }); lights.forEach(l => l.layers.enable(L));
  const programs = new Set(), key = o => { const p = r.properties.get(o.material).currentProgram; return p && `${p.id} ${!!o.isInstancedMesh} ${!!o.instanceColor}`; }, keys = one.map(key), of = new Set(keys.filter(Boolean)).size + keys.filter(k => !k).length; // of: how many will be drawn
  for (const o of one) {
    const k = key(o); if (k && programs.has(k)) continue; programs.add(k);
    const cull = o.frustumCulled, up = []; for (let q = o; q; q = q.parent) if (!q.visible) { q.visible = true; up.push(q); } const none = o.isInstancedMesh && !o.count; if (none) o.count = 1; o.layers.enable(L); o.frustumCulled = false; r.shadowMap.autoUpdate = false;
    r.setRenderTarget(target); r.render(scene, cam); r.setRenderTarget(null); o.layers.disable(L); if (none) o.count = 0; o.frustumCulled = cull; up.forEach(q => { q.visible = false; }); r.shadowMap.autoUpdate = auto; await rest(of);
  }
  lights.forEach(l => l.layers.disable(L));
}

const VERT = 'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}';
const COMMON = `varying vec2 vUv; uniform sampler2D tC,tG,tD; uniform mat4 uP,uPI,uVI; uniform vec2 uRes; uniform float uTime;
  vec3 vpos(vec2 uv){vec4 p=uPI*vec4(vec3(uv,textureLod(tD,uv,0.).x)*2.-1.,1.); return p.xyz/p.w;}
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;

const WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); WHITE.needsUpdate = true; // no corner shading

export class Pipeline {
  // Everything the shaders are made for. Two looks with the same key can share a pipeline
  static key(e) { return [e.rays, e.wet, e.blocks, e.paint, e.ao, e.light, e.smooth, e.grade, e.haze, e.shafts, e.glow].join(); }
  constructor(renderer, scene, cam, sky, boxes, look) { // look: gfx.effects, see device.js
    const rays = look.rays > 0; this.key = Pipeline.key(look); Object.assign(this, { r: renderer, scene, cam, sky, look, v: new THREE.Vector3() }); const type = THREE.HalfFloatType;
    this.gb = new THREE.WebGLRenderTarget(4, 4, { count: 2, type, samples: look.smooth, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.gb.textures[1].minFilter = this.gb.textures[1].magFilter = THREE.NearestFilter;
    const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, type, ...o }); this.ao = rt({ type: THREE.UnsignedByteType }); this.lit = rt(); this.ldr = rt({ type: THREE.UnsignedByteType }); this.beams = rt({ type: THREE.UnsignedByteType });
    this.quadScene = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.quadScene.add(this.quad); this.quadCam = new THREE.Camera();
    const base = { tC: { value: this.gb.textures[0] }, tG: { value: this.gb.textures[1] }, tD: { value: this.gb.depthTexture }, uP: { value: cam.projectionMatrix }, uPI: { value: cam.projectionMatrixInverse }, uVI: { value: cam.matrixWorld }, uRes: { value: new THREE.Vector2() }, uTime: sky.u.uTime };
    const mk = (fragmentShader, uniforms = {}, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms: { ...base, ...uniforms }, defines, depthTest: false, depthWrite: false, toneMapped: false }); this.base = base;

    this.aoMat = mk(`${COMMON}
      void main(){
        vec4 g=textureLod(tG,vUv,0.); float z=textureLod(tD,vUv,0.).x; if(z>=1.||dot(g.xyz,g.xyz)<.1){gl_FragColor=vec4(1.);return;}
        vec3 P=vpos(vUv), N=normalize(g.xyz); float R=1.7, px=clamp(R*uP[1][1]*.5/-P.z,.004,.16), a0=ign(gl_FragCoord.xy)*6.283, s=0.;
        for(int i=0;i<14;i++){float f=(float(i)+.5)/14., a=a0+float(i)*2.39996; vec2 o=vec2(cos(a)*uRes.y/uRes.x,sin(a))*px*f; vec3 v=vpos(vUv+o)-P; float vv=dot(v,v); s+=max(0.,dot(v,N)-.02+P.z*.0012)/(vv+.12)*step(vv,R*R*2.2);}
        gl_FragColor=vec4(vec3(clamp(1.-s*.19,0.,1.)),1.);
      }`);

    this.litMat = mk(`${COMMON} ${SKY_GLSL}
      uniform sampler2D tA,tB; uniform vec3 uSunDir,uSunLight,uAmb,uFog; uniform float uFogD,uLights,uHaze,uWet;
      float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      // March a ray across what is already on screen. Returns hit uv and confidence.
      vec3 screenRay(vec3 P,vec3 R){
        float t=.12, dt=.18+ -P.z*.012, last=0.; t+=dt*ign(gl_FragCoord.xy+fract(uTime)*0.);
        for(int i=0;i<STEPS;i++){
          vec3 q=P+R*t; if(q.z>-.2) break; vec4 c=uP*vec4(q,1.); vec2 uv=c.xy/c.w*.5+.5; if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) break;
          float d=vpos(uv).z-q.z;
          if(d>0.&&d<.5+dt*1.6){
            float lo=last, hi=t; for(int k=0;k<6;k++){float m=(lo+hi)*.5; q=P+R*m; c=uP*vec4(q,1.); uv=c.xy/c.w*.5+.5; if(vpos(uv).z>q.z) hi=m; else lo=m;}
            if(textureLod(tD,uv,0.).x>=1.) return vec3(0.); vec2 e=smoothstep(vec2(0.),vec2(.09),uv)*smoothstep(vec2(0.),vec2(.09),1.-uv); return vec3(uv,e.x*e.y);
          }
          last=t; dt*=GROW; t+=dt;
        }
        return vec3(0.);
      }
      #ifdef RAYS
      // Trace a ray through the real buildings, block by block, and shade what it meets.
      vec4 cityRay(vec3 o,vec3 d){
        vec3 inv=1./(d+vec3(1e-5)); vec2 cell=floor((o.xz-vec2(${X0}.,${Z0}.))/${PITCH}.), stp=sign(d.xz), edge=(vec2(${X0}.,${Z0}.)+(cell+max(stp,0.))*${PITCH}.-o.xz)*inv.xz, del=${PITCH}.*abs(inv.xz);
        vec4 none=vec4(0.); float best=1e9, face=0.; vec4 A=vec4(0.),B=vec4(0.); 
        for(int s=0;s<BLOCKS;s++){
          if(cell.x>=0.&&cell.y>=0.&&cell.x<${COLS}.&&cell.y<${ROWS}.){
            int row=int(cell.y)*${COLS}+int(cell.x);
            for(int k=0;k<${SLOTS};k++){
              vec4 b=texelFetch(tB,ivec2(k*2+1,row),0); if(b.y<=0.) break; vec4 a=texelFetch(tB,ivec2(k*2,row),0);
              vec3 t0=(a.xyz-o)*inv, t1=(b.xyz-o)*inv, mn=min(t0,t1), mx=min(max(t0,t1).xyz,1e9); float n=max(mn.x,max(mn.y,mn.z)), f=min(mx.x,min(mx.y,mx.z));
              if(n<f&&n>.05&&n<best){best=n;A=a;B=b;face=n==mn.y?1.:(n==mn.x?0.:2.);}
            }
          }
          float leave=min(edge.x,edge.y); if(best<leave||leave>700.||o.y+d.y*leave>130.) break;
          if(edge.x<edge.y){edge.x+=del.x;cell.x+=stp.x;}else{edge.y+=del.y;cell.y+=stp.y;}
        }
        float gt=d.y<-.001?(abs(o.x)<345.&&o.z>-274.?-o.y:-min(o.y+1.5,5.))/d.y:1e9; // on the hills: street level is a little below you
        vec3 col; vec3 n;
        if(gt<best&&gt<600.){col=vec3(.16,.17,.19);n=vec3(0.,1.,0.);best=gt;}
        else if(best<900.){
          vec3 h=o+d*best; float p=A.w; col=vec3(mod(p,64.),mod(floor(p/64.),64.),floor(p/4096.))/63.; n=face>.5&&face<1.5?vec3(0.,1.,0.):(face<.5?vec3(-sign(d.x),0.,0.):vec3(0.,0.,-sign(d.z)));
          if(n.y<.5){vec2 w=vec2((face<.5?h.z:h.x)/3.2,h.y/3.4), q=fract(w); float m=step(.18,q.x)*step(q.x,.82)*step(.25,q.y)*step(q.y,.78); col=mix(col,vec3(.12,.2,.28),m*.8); col+=m*step(.6,h2(floor(w)+A.xz))*uLights*vec3(1.,.72,.38)*2.2;}
        } else return vec4(0.);
        col*=uAmb+uSunLight*max(dot(n,uSunDir),0.)*.32; float f=uFogD*best; return vec4(mix(col,uFog,1.-exp(-f*f)),1.);
      }
      #endif
      void main(){
        vec3 c=textureLod(tC,vUv,0.).rgb; float z=textureLod(tD,vUv,0.).x; vec4 g=textureLod(tG,vUv,0.); c=min(c,vec3(24.));
        if(z<1.&&dot(g.xyz,g.xyz)>.1){
          vec3 P=vpos(vUv); float a=0.,w=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){vec2 u=vUv+vec2(x,y)*2./uRes; float d=exp(-abs(vpos(u).z-P.z)*2.5/(1.-P.z*.05)); a+=textureLod(tA,u,0.).r*d; w+=d;}
          float haze=exp(-uFogD*uFogD*P.z*P.z); c*=mix(vec3(1.),mix(vec3(.36,.40,.58),vec3(1.),a/w),haze);
          float k=g.a*haze;
          #ifdef RAYS
          if(k>.03){
            vec3 V=normalize(P), N=normalize(g.xyz), R=reflect(V,N); float fr=pow(1.-max(dot(-V,N),0.),4.); float F=k*mix(.24,.96,fr);
            vec3 wo=(uVI*vec4(P+N*.06,1.)).xyz, wd=normalize(mat3(uVI)*R), rc; vec3 h=screenRay(P+N*.04,R);
            vec4 city=h.z<.98?cityRay(wo,wd):vec4(0.); vec3 far=mix(skyCol(vec3(wd.x,abs(wd.y)+.01,wd.z)),city.rgb,city.a);
            rc=mix(far,min(textureLod(tC,h.xy,0.).rgb,vec3(6.)),h.z); c=mix(c,rc,clamp(F,0.,.96));
          }
          #else
          if(uWet>.05&&k>.05&&P.z>-90.){ // wet streets show the signs and lamps above them, as far as those are on screen
            vec3 N=normalize(g.xyz); if((mat3(uVI)*N).y>.8){ vec3 V=normalize(P), h=screenRay(P+N*.04,reflect(V,N)); float fr=pow(1.-max(dot(-V,N),0.),4.); c=mix(c,min(textureLod(tC,h.xy,0.).rgb,vec3(6.)),clamp(k*mix(.3,.96,fr)*h.z*uWet,0.,.9)); }
          }
          #endif
        }
        if(z<1.&&uHaze>0.){
          vec3 P=vpos(vUv), d=mat3(uVI)*normalize(P); float far=length(P), s=max(dot(d,uSun),0.), clear=(1.-uCloud*uCloud)*uHaze;
          c=mix(c,uHor,(1.-exp(-max(far-60.,0.)*.0011))*.4*clear); c+=uGlow*(1.-uNight)*(1.-exp(-far*.007))*(pow(s,8.)*.42+pow(s,3.)*.1)*clear;
        }
        gl_FragColor=vec4(c,1.);
      }`, { ...sky.u, tA: { value: look.ao ? this.ao.texture : WHITE }, tB: { value: packBoxes(boxes) }, uSunDir: { value: new THREE.Vector3() }, uSunLight: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uFog: { value: scene.fog.color }, uFogD: { value: 0 }, uLights: { value: 0 }, uHaze: { value: look.haze }, uWet: { value: 0 } }, { STEPS: look.wet, GROW: rays ? '1.13' : '1.35', ...(rays && { RAYS: 1, BLOCKS: look.blocks }) });

    // Light streaming past whatever stands in front of the sun: how much open sky lies between each point and the sun
    this.beamMat = mk(`${COMMON} uniform vec2 uAt;
      void main(){ vec2 d=uAt-vUv; d*=min(1.,.8/max(length(d),.001))/24.; float j=ign(gl_FragCoord.xy), s=0., w=1.; for(int i=0;i<24;i++){ vec2 u=vUv+d*(float(i)+j); if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) break; s+=step(1.,textureLod(tD,u,0.).x)*w; w*=.95; } gl_FragColor=vec4(vec3(s/14.2),1.); }`, { uAt: { value: new THREE.Vector2() } });

    this.gradeMat = mk(`${COMMON} uniform sampler2D tL,tS; uniform float uExp,uShaft,uSat; uniform vec3 uLow,uHigh,uSunny; uniform vec2 uAt;
      vec3 tone(vec3 c){float s=.8-.04, d=.15; float x=min(c.r,min(c.g,c.b)), o=x<.08?x-6.25*x*x:.04; c-=o; float p=max(c.r,max(c.g,c.b)); if(p<s) return c; float n=1.-s, q=1.-n*n/(p+n-s); c*=q/p; float g=1.-1./(d*(p-q)+1.); return mix(c,vec3(q),g);}
      void main(){
        vec3 c=textureLod(tL,vUv,0.).rgb*uExp; if(uShaft>.001) c+=uSunny*uShaft*textureLod(tS,vUv,0.).r*exp(-length((vUv-uAt)*vec2(uRes.x/uRes.y,1.))*2.2);
        c=tone(c); float l=dot(c,vec3(.27,.6,.13));
        c=max(mix(vec3(l),c,uSat),0.); c*=mix(vec3(1.),uHigh,smoothstep(.1,.7,l)); c+=uLow*(1.-smoothstep(0.,.4,l)); c=mix(c,c*c*(3.-2.*c),.16); // richer colour, blue in the shadows
        gl_FragColor=vec4(mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)),1.);
      }`, { tL: { value: this.lit.texture }, tS: { value: this.beams.texture }, uExp: { value: 1 }, uShaft: { value: 0 }, uSat: { value: 1.2 }, uLow: { value: new THREE.Vector3() }, uHigh: { value: new THREE.Vector3() }, uSunny: { value: new THREE.Color() }, uAt: this.beamMat.uniforms.uAt });

    // Generalised Kuwahara filter: each pixel takes the colour of the calmest of eight neighbouring wedges.
    this.paintMat = mk(`${COMMON} uniform sampler2D tL;
      void main(){
        vec2 px=1./uRes; vec3 src=textureLod(tL,vUv,0.).rgb; vec4 g=textureLod(tG,vUv,0.); float z=textureLod(tD,vUv,0.).x, sky=step(1.,z), D=sky>.5?900.:-vpos(vUv).z;
        float amt=PAINT==0?0.:sky>.5?1.:(dot(g.xyz,g.xyz)<.1?.0:mix(.62,1.,smoothstep(4.,45.,D)));
        vec3 o=src;
        if(amt>.01){
          //DABS
        }
        if(amt>.01&&sky<.5&&D<160.){ // a soft drawn edge where surfaces meet
          vec3 N=g.xyz; float e=0.; for(int k=0;k<4;k++){vec2 d=k==0?vec2(1,0):k==1?vec2(-1,0):k==2?vec2(0,1):vec2(0,-1); vec2 u=vUv+d*px*1.2; vec3 n=textureLod(tG,u,0.).xyz; float dz=D+vpos(u).z; e+=step(.35,1.-dot(N,n))*step(.1,dot(n,n))*.35+smoothstep(.02,.07,-dz/D-.0)*.0+smoothstep(.03,.12,(-vpos(u).z-D)/D);}
          o*=1.-min(e,1.)*.3*(1.-smoothstep(40.,160.,D))*step(.1,dot(N,N));
        }
        float v=length((vUv-.5)*vec2(1.,.8)); gl_FragColor=vec4(o*(1.-v*v*.24),1.);
      }`, { tL: { value: this.ldr.texture } }, { PAINT: look.paint ? 1 : 0 }); this.brush = this.paintMat.fragmentShader; this.load(3);
    this.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), .3, .5, 1.45); const hp = this.bloom.materialHighPassFilter; hp.fragmentShader = hp.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = min( texture2D( tDiffuse, vUv ), vec4( 3. ) );');
  }
  setSize(w, h) {
    this.gb.setSize(w, h); this.lit.setSize(w, h); this.ldr.setSize(w, h); this.ao.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.beams.setSize(Math.ceil(w / 4), Math.ceil(h / 4)); this.bloom.setSize(w, h); this.base.uRes.value.set(w, h);
    const rad = THREE.MathUtils.clamp(Math.round(h / 330), 2, 5); if (this.rad !== rad) this.load(rad);
  }
  load(rad) { if (this.rad && !this.look.paint) return; this.rad = rad; this.paintMat.fragmentShader = this.brush.replace('//DABS', this.look.paint ? dabs(rad) : ''); this.paintMat.needsUpdate = true; } // how thick the brush is, in pixels
  compile() { // must match the targets used in render()
    const jobs = [], r = this.r; for (const [m, t] of [[this.aoMat, this.ao], [this.litMat, this.lit], [this.beamMat, this.beams], [this.gradeMat, this.ldr], [this.paintMat, null]]) { this.quad.material = m; r.setRenderTarget(t); jobs.push(r.compileAsync(this.quadScene, this.quadCam)); } return jobs;
  }
  async warm(known = false) {
    const r = this.r, rest = () => new Promise(ok => setTimeout(ok, 24)); if (!known) await rehearse(r, this.scene, this.cam, this.gb, rest);
    this.prepare(1); for (const [m, t] of [[this.aoMat, this.ao], [this.litMat, this.lit], [this.beamMat, this.beams], [this.gradeMat, this.ldr]]) { this.pass(m, t); r.setRenderTarget(null); await rest(); } this.bloom.render(r, null, this.lit, 0, false); r.setRenderTarget(null); await rest();
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.quadScene, this.quadCam); }
  prepare(exposure) {
    const u = this.litMat.uniforms, s = this.sky; u.uSunDir.value.copy(s.dir); u.uSunLight.value.copy(s.sun.color).multiplyScalar(s.sun.intensity); u.uAmb.value.copy(s.hemi.color).multiplyScalar(s.hemi.intensity * .34); u.uFogD.value = this.scene.fog.density; u.uLights.value = s.lights; u.uWet.value = s.wet; this.gradeMat.uniforms.uExp.value = exposure; this.mood();
  }
  // The colours follow the clock: plain by day, gold with violet shade when the sun is low, blue-green shade at night
  mood() {
    const s = this.sky, L = this.look, g = this.gradeMat.uniforms, S = THREE.MathUtils.smoothstep, low = s.u.uSun.value.y, clear = 1 - s.now.cloud ** 2, gold = this.gold = (1 - S(Math.abs(low - .06), .06, .36)) * clear * (1 - s.night * .5), a = gold * L.grade, b = s.night * L.grade, m = (d, w, n) => { const v = d + (w - d) * a; return v + (n - v) * b; };
    g.uLow.value.set(m(-.006, .010, -.007), m(.002, -.001, .004), m(.022, .026, .022)); g.uHigh.value.set(m(1, 1.07, 1.03), m(1, 1, 1), m(1, .88, .96)); g.uSat.value = m(1.2, 1.26, 1.26); this.bloom.strength = .3 + L.glow * (s.night * .1 + s.wet * s.lights * .1 + gold * .05);
  }
  // Is the sun in view, or nearly? Returns how strong its beams are
  shafts() {
    const s = this.sky, sun = s.u.uSun.value, v = this.v.copy(sun).transformDirection(this.cam.matrixWorldInverse), S = THREE.MathUtils.smoothstep; if (!this.look.shafts || v.z > -.15 || sun.y < -.06) return 0; const f = this.cam.projectionMatrix.elements, x = v.x * f[0] / -v.z, y = v.y * f[5] / -v.z;
    this.beamMat.uniforms.uAt.value.set(x * .5 + .5, y * .5 + .5); this.gradeMat.uniforms.uSunny.value.copy(s.u.uSunCol.value); return this.look.shafts * (1 - S(Math.max(Math.abs(x), Math.abs(y)), .9, 1.7)) * (1 - s.night) * S(sun.y, -.06, .02) * (1 - s.now.cloud ** 2) * (.16 + .62 * this.gold);
  }
  render(dt, exposure) {
    const r = this.r; this.prepare(exposure); r.setRenderTarget(this.gb); r.render(this.scene, this.cam); if (this.look.ao) this.pass(this.aoMat, this.ao); this.pass(this.litMat, this.lit); const k = this.gradeMat.uniforms.uShaft.value = this.shafts(); if (k > .001) this.pass(this.beamMat, this.beams); if (this.look.light) this.bloom.render(r, null, this.lit, dt, false); this.pass(this.gradeMat, this.ldr); this.pass(this.paintMat, null);
  }
  dispose() { for (const t of [this.gb, this.ao, this.lit, this.ldr, this.beams]) t.dispose(); this.gb.depthTexture.dispose(); this.litMat.uniforms.tB.value.dispose(); this.quad.geometry.dispose(); this.bloom.dispose(); for (const m of [this.aoMat, this.litMat, this.beamMat, this.gradeMat, this.paintMat]) m.dispose(); }
}
