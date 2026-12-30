// The picture pipeline. The scene is drawn once into colour + surface data, then:
//   1. ambient occlusion     soft contact shading in corners and under cars
//   2. reflections           rays traced across the screen, then through the city's real building
//                            boxes when they leave it, then into the sky
//   3. bloom, colour grade, and a brush filter that gathers detail into dabs of paint
import * as THREE from '../lib/three.js';
import { SKY_GLSL } from './sky.js';
import { PITCH, X0, Z0, COLS, ROWS } from './world.js';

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

const VERT = 'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}';
const COMMON = `varying vec2 vUv; uniform sampler2D tC,tG,tD; uniform mat4 uP,uPI,uVI; uniform vec2 uRes; uniform float uTime;
  vec3 vpos(vec2 uv){vec4 p=uPI*vec4(vec3(uv,textureLod(tD,uv,0.).x)*2.-1.,1.); return p.xyz/p.w;}
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;

export class Pipeline {
  constructor(renderer, scene, cam, sky, boxes, { rays = true } = {}) {
    Object.assign(this, { r: renderer, scene, cam, sky }); const type = THREE.HalfFloatType;
    this.gb = new THREE.WebGLRenderTarget(4, 4, { count: 2, type, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.gb.textures[1].minFilter = this.gb.textures[1].magFilter = THREE.NearestFilter;
    const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, type, ...o }); this.ao = rt({ type: THREE.UnsignedByteType }); this.lit = rt(); this.ldr = rt({ type: THREE.UnsignedByteType });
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
      uniform sampler2D tA,tB; uniform vec3 uSunDir,uSunLight,uAmb,uFog; uniform float uFogD,uLights;
      float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      #ifdef RAYS
      // March a ray across what is already on screen. Returns hit uv and confidence.
      vec3 screenRay(vec3 P,vec3 R){
        float t=.12, dt=.18+ -P.z*.012, last=0.; t+=dt*ign(gl_FragCoord.xy+fract(uTime)*0.);
        for(int i=0;i<34;i++){
          vec3 q=P+R*t; if(q.z>-.2) break; vec4 c=uP*vec4(q,1.); vec2 uv=c.xy/c.w*.5+.5; if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) break;
          float d=vpos(uv).z-q.z;
          if(d>0.&&d<.5+dt*1.6){
            float lo=last, hi=t; for(int k=0;k<6;k++){float m=(lo+hi)*.5; q=P+R*m; c=uP*vec4(q,1.); uv=c.xy/c.w*.5+.5; if(vpos(uv).z>q.z) hi=m; else lo=m;}
            if(textureLod(tD,uv,0.).x>=1.) return vec3(0.); vec2 e=smoothstep(vec2(0.),vec2(.09),uv)*smoothstep(vec2(0.),vec2(.09),1.-uv); return vec3(uv,e.x*e.y);
          }
          last=t; dt*=1.13; t+=dt;
        }
        return vec3(0.);
      }
      // Trace a ray through the real buildings, block by block, and shade what it meets.
      vec4 cityRay(vec3 o,vec3 d){
        vec3 inv=1./(d+vec3(1e-5)); vec2 cell=floor((o.xz-vec2(${X0}.,${Z0}.))/${PITCH}.), stp=sign(d.xz), edge=(vec2(${X0}.,${Z0}.)+(cell+max(stp,0.))*${PITCH}.-o.xz)*inv.xz, del=${PITCH}.*abs(inv.xz);
        vec4 none=vec4(0.); float best=1e9, face=0.; vec4 A=vec4(0.),B=vec4(0.); 
        for(int s=0;s<9;s++){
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
        float gt=d.y<-.001?-o.y/d.y:1e9; vec3 col; vec3 n;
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
          #endif
        }
        gl_FragColor=vec4(c,1.);
      }`, { ...sky.u, tA: { value: this.ao.texture }, tB: { value: packBoxes(boxes) }, uSunDir: { value: new THREE.Vector3() }, uSunLight: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uFog: { value: scene.fog.color }, uFogD: { value: 0 }, uLights: { value: 0 } }, rays ? { RAYS: 1 } : {});

    this.gradeMat = mk(`${COMMON} uniform sampler2D tL; uniform float uExp;
      vec3 tone(vec3 c){float s=.8-.04, d=.15; float x=min(c.r,min(c.g,c.b)), o=x<.08?x-6.25*x*x:.04; c-=o; float p=max(c.r,max(c.g,c.b)); if(p<s) return c; float n=1.-s, q=1.-n*n/(p+n-s); c*=q/p; float g=1.-1./(d*(p-q)+1.); return mix(c,vec3(q),g);}
      void main(){
        vec3 c=tone(textureLod(tL,vUv,0.).rgb*uExp); float l=dot(c,vec3(.27,.6,.13));
        c=max(mix(vec3(l),c,1.2),0.); c+=vec3(-.006,.002,.022)*(1.-smoothstep(0.,.4,l)); c=mix(c,c*c*(3.-2.*c),.16); // richer colour, blue in the shadows
        gl_FragColor=vec4(mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)),1.);
      }`, { tL: { value: this.lit.texture }, uExp: { value: 1 } });

    // Generalised Kuwahara filter: each pixel takes the colour of the calmest of eight neighbouring wedges.
    this.paintMat = mk(`${COMMON} uniform sampler2D tL;
      void main(){
        vec2 px=1./uRes; vec3 src=textureLod(tL,vUv,0.).rgb; vec4 g=textureLod(tG,vUv,0.); float z=textureLod(tD,vUv,0.).x, sky=step(1.,z), D=sky>.5?900.:-vpos(vUv).z;
        float amt=sky>.5?1.:(dot(g.xyz,g.xyz)<.1?.0:mix(.62,1.,smoothstep(4.,45.,D)));
        vec3 o=src;
        if(amt>.01){
          const float R=float(RAD), zeta=2./R, eta=(zeta+.8365)/.3003; vec4 m[8]; vec3 s[8]; for(int k=0;k<8;k++){m[k]=vec4(0.);s[k]=vec3(0.);}
          for(int y=-RAD;y<=RAD;y++) for(int x=-RAD;x<=RAD;x++){
            vec2 v=vec2(x,y)/R; if(dot(v,v)>1.2) continue; vec3 c=textureLod(tL,vUv+vec2(x,y)*px,0.).rgb; float w[8]; float sum=0.; 
            float a=zeta-eta*v.x*v.x, b=zeta-eta*v.y*v.y, q; q=max(0.,v.y+a);w[0]=q*q; q=max(0.,-v.x+b);w[2]=q*q; q=max(0.,-v.y+a);w[4]=q*q; q=max(0.,v.x+b);w[6]=q*q;
            v=.70710678*vec2(v.x-v.y,v.x+v.y); a=zeta-eta*v.x*v.x; b=zeta-eta*v.y*v.y; q=max(0.,v.y+a);w[1]=q*q; q=max(0.,-v.x+b);w[3]=q*q; q=max(0.,-v.y+a);w[5]=q*q; q=max(0.,v.x+b);w[7]=q*q;
            for(int k=0;k<8;k++) sum+=w[k]; float e=exp(-3.125*dot(v,v))/max(sum,1e-4); for(int k=0;k<8;k++){float f=w[k]*e; m[k]+=vec4(c*f,f); s[k]+=c*c*f;}
          }
          vec4 r=vec4(0.); for(int k=0;k<8;k++){vec3 a=m[k].rgb/max(m[k].w,1e-5), v=abs(s[k]/max(m[k].w,1e-5)-a*a); float f=1./(1.+pow(900.*(v.r+v.g+v.b),4.)); r+=vec4(a*f,f);} o=mix(src,r.rgb/max(r.w,1e-6),amt);
        }
        if(sky<.5&&D<160.){ // a soft drawn edge where surfaces meet
          vec3 N=g.xyz; float e=0.; for(int k=0;k<4;k++){vec2 d=k==0?vec2(1,0):k==1?vec2(-1,0):k==2?vec2(0,1):vec2(0,-1); vec2 u=vUv+d*px*1.2; vec3 n=textureLod(tG,u,0.).xyz; float dz=D+vpos(u).z; e+=step(.35,1.-dot(N,n))*step(.1,dot(n,n))*.35+smoothstep(.02,.07,-dz/D-.0)*.0+smoothstep(.03,.12,(-vpos(u).z-D)/D);}
          o*=1.-min(e,1.)*.3*(1.-smoothstep(40.,160.,D))*step(.1,dot(N,N));
        }
        float v=length((vUv-.5)*vec2(1.,.8)); gl_FragColor=vec4(o*(1.-v*v*.24),1.);
      }`, { tL: { value: this.ldr.texture } }, { RAD: 3 });
    this.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), .3, .5, 1.45); const hp = this.bloom.materialHighPassFilter; hp.fragmentShader = hp.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = min( texture2D( tDiffuse, vUv ), vec4( 3. ) );');
  }
  setSize(w, h) {
    this.gb.setSize(w, h); this.lit.setSize(w, h); this.ldr.setSize(w, h); this.ao.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.bloom.setSize(w, h); this.base.uRes.value.set(w, h);
    const rad = THREE.MathUtils.clamp(Math.round(h / 330), 2, 5); if (this.paintMat.defines.RAD !== rad) { this.paintMat.defines.RAD = rad; this.paintMat.needsUpdate = true; }
  }
  compile() { // must match the targets used in render()
    const jobs = [], r = this.r; for (const [m, t] of [[this.aoMat, this.ao], [this.litMat, this.lit], [this.gradeMat, this.ldr], [this.paintMat, null]]) { this.quad.material = m; r.setRenderTarget(t); jobs.push(r.compileAsync(this.quadScene, this.quadCam)); } return jobs;
  }
  // The graphics driver only finishes a shader the first time it is drawn into this kind of buffer, about a
  // tenth of a second each. Draw one object per material, a frame apart, so nothing freezes.
  async warm() {
    const seen = new Set(), L = 7, cam = this.cam.clone(), r = this.r, auto = r.shadowMap.autoUpdate, rest = () => new Promise(ok => setTimeout(ok, 24)); cam.layers.set(L); const lights = [], one = []; cam.updateMatrixWorld();
    this.scene.traverse(o => { if (o.isLight) lights.push(o); else if (o.material && !seen.has(o.material)) { seen.add(o.material); one.push(o); } }); lights.forEach(l => l.layers.enable(L));
    const programs = new Set();
    for (const o of one) {
      const p = r.properties.get(o.material).currentProgram; if (p && programs.has(p)) continue; programs.add(p);
      const cull = o.frustumCulled, up = []; for (let q = o; q; q = q.parent) if (!q.visible) { q.visible = true; up.push(q); } const none = o.isInstancedMesh && !o.count; if (none) o.count = 1; o.layers.enable(L); o.frustumCulled = false; r.shadowMap.autoUpdate = false;
      r.setRenderTarget(this.gb); r.render(this.scene, cam); r.setRenderTarget(null); o.layers.disable(L); if (none) o.count = 0; o.frustumCulled = cull; up.forEach(q => { q.visible = false; }); r.shadowMap.autoUpdate = auto; await rest();
    }
    lights.forEach(l => l.layers.disable(L)); this.prepare(1); for (const [m, t] of [[this.aoMat, this.ao], [this.litMat, this.lit], [this.gradeMat, this.ldr]]) { this.pass(m, t); r.setRenderTarget(null); await rest(); } this.bloom.render(r, null, this.lit, 0, false); r.setRenderTarget(null); await rest();
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.quadScene, this.quadCam); }
  prepare(exposure) {
    const u = this.litMat.uniforms, s = this.sky; u.uSunDir.value.copy(s.dir); u.uSunLight.value.copy(s.sun.color).multiplyScalar(s.sun.intensity); u.uAmb.value.copy(s.hemi.color).multiplyScalar(s.hemi.intensity * .34); u.uFogD.value = this.scene.fog.density; u.uLights.value = s.lights; this.gradeMat.uniforms.uExp.value = exposure;
  }
  render(dt, exposure) {
    const r = this.r; this.prepare(exposure); r.setRenderTarget(this.gb); r.render(this.scene, this.cam); this.pass(this.aoMat, this.ao); this.pass(this.litMat, this.lit); this.bloom.render(r, null, this.lit, dt, false); this.pass(this.gradeMat, this.ldr); this.pass(this.paintMat, null);
  }
  dispose() { for (const t of [this.gb, this.ao, this.lit, this.ldr]) t.dispose(); this.gb.depthTexture.dispose(); this.bloom.dispose(); for (const m of [this.aoMat, this.litMat, this.gradeMat, this.paintMat]) m.dispose(); }
}
