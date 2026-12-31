// Time of day, weather, light, rain and snow.
import { steady } from './steady.js';
import * as THREE from '../lib/three.js';
import { rng } from './textures.js';
import { Clouds } from './clouds.js';
import { DAY } from './tuning.js';
import { time } from './units.js';

// House style, applied to every three.js material before any are compiled.
const SC = THREE.ShaderChunk;
// Each surface also reports its direction and how mirror-like it is, for the reflection pass.
SC.clipping_planes_pars_fragment += '\nlayout(location=1) out highp vec4 gG;\n';
SC.opaque_fragment += `
#if defined(STANDARD)
  gG = vec4(normalize(normal), pow(1.-roughnessFactor, 2.));
#else
  gG = vec4(0.);
#endif
`;
// Shadows leave out whatever is within about a metre of a surface, or thin things such as awnings and leaves would shimmer in
// their own shade. On ground you can stand on that loses feet and the bottom of posts, and people seem to float, so there it is 6 cm.
SC.shadowmap_pars_fragment = SC.shadowmap_pars_fragment.replace('vSunShadowWorldNormal * sunLightShadow.shadowNormalBias', 'vSunShadowWorldNormal * sunLightShadow.shadowNormalBias * mix( 1., .33, underfoot )').replace('sunLightShadow.shadowBias,', 'sunLightShadow.shadowBias * mix( 1., .06, underfoot ),').replace('vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz', '#ifdef UNDERFOOT\nfloat underfoot = 1.;\n#else\nfloat underfoot = smoothstep( .9, .97, vSunShadowWorldNormal.y );\n#endif\n\t\t\tvec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz');
// Light falls off the way a painter blocks it in: a broad lit side, a quick turn, then shade.
SC.lights_physical_pars_fragment = SC.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;',
  'vec3 irradiance = mix( dotNL, smoothstep( .0, .42, dotNL ) * ( .66 + .34 * dotNL ), .8 ) * directLight.color;');

// Without shadows (the lowest level, for machines that draw with the processor) light is worked out the short way: sun, sky and a hint of shine.
const plain = (chunk, short = '') => { SC[chunk] = `#if defined(USE_SHADOWMAP) || defined(PHYSICAL) || !defined(STANDARD)\n${SC[chunk]}\n#else\n${short}\n#endif`; };
plain('lights_physical_fragment'); plain('lights_fragment_maps'); plain('lights_fragment_end');
plain('lights_fragment_begin', `{ IncidentLight l; vec3 sky=vec3(0.); float shine=1.-roughnessFactor; shine*=shine;
  #if NUM_HEMI_LIGHTS > 0
    sky=getHemisphereLightIrradiance(hemisphereLights[0],normal); reflectedLight.indirectSpecular+=hemisphereLights[0].skyColor*shine*(.06+.3*metalnessFactor)*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
  #endif
  reflectedLight.indirectDiffuse+=(sky*1.4+ambientLightColor)*RECIPROCAL_PI*diffuseColor.rgb;
  #if NUM_SUN_LIGHTS > 0
    getSunLightInfo(sunLights[0],l); float d=max(dot(normal,l.direction),0.); reflectedLight.directDiffuse+=l.color*smoothstep(0.,.42,d)*(.66+.34*d)*RECIPROCAL_PI*diffuseColor.rgb;
  #endif
}`);

const C = h => new THREE.Color(h);

// Keyed by the sine of the sun's height: night -> twilight -> sunset -> morning -> noon
const KEYS = [
  { e: -.30, top: C('#050c2c'), hor: C('#1c2a5a'), glow: C('#000000'), sun: C('#9db8ff'), sky: C('#4560b0'), gnd: C('#26263e'), hemi: 1.0, dir: .7 },
  { e: -.12, top: C('#101c58'), hor: C('#5f3f78'), glow: C('#a8402c'), sun: C('#93acff'), sky: C('#5c64b4'), gnd: C('#332b44'), hemi: 1.05, dir: .35 },
  { e: .00, top: C('#2a4aa2'), hor: C('#f58a55'), glow: C('#ff5f22'), sun: C('#ff8040'), sky: C('#9a8cc8'), gnd: C('#54404a'), hemi: 1.15, dir: .9 },
  { e: .14, top: C('#2463bd'), hor: C('#ffc890'), glow: C('#ff9440'), sun: C('#ffb468'), sky: C('#a2b4e8'), gnd: C('#6e6258'), hemi: 1.25, dir: 3.2 },
  { e: .42, top: C('#1767cc'), hor: C('#8fcdf2'), glow: C('#ffe2b0'), sun: C('#fff0cc'), sky: C('#a3cbff'), gnd: C('#8a9274'), hemi: 1.75, dir: 4.4 },
  { e: 1.0, top: C('#0f5cc6'), hor: C('#7cc4f2'), glow: C('#fff2d8'), sun: C('#fff6dc'), sky: C('#a8d2ff'), gnd: C('#949d7a'), hemi: 1.85, dir: 4.8 },
];

export const WEATHER = {
  clear: { label: 'Clear', cloud: .2, rain: 0, snow: 0, fog: .00062, wind: .25, dim: 1 },
  cloudy: { label: 'Overcast', cloud: .8, rain: 0, snow: 0, fog: .0014, wind: .45, dim: .66 },
  rain: { label: 'Rain', cloud: .92, rain: .6, snow: 0, fog: .0030, wind: .7, dim: .45 },
  storm: { label: 'Thunderstorm', cloud: 1, rain: 1, snow: 0, fog: .0044, wind: 1.6, dim: .22 },
  fog: { label: 'Fog', cloud: .7, rain: 0, snow: 0, fog: .0125, wind: .1, dim: .42 },
  snow: { label: 'Snow', cloud: .85, rain: 0, snow: 1, fog: .0050, wind: .35, dim: .5 },
};
// Two roofs that keep rain and snow out. uDry: x from, x to, z from, z to. uDryY: height of the roof in its middle, where that is, and how it curves up
const DRY = 'uniform vec4 uDry[2]; uniform vec3 uDryY[2]; float open(vec3 p){for(int i=0;i<2;i++){vec4 d=uDry[i]; float k=(p.x-uDryY[i].y)*uDryY[i].z; if(p.x>d.x&&p.x<d.y&&p.z>d.z&&p.z<d.w&&p.y<uDryY[i].x+k*k)return 0.;} return 1.;}';
export const WEATHER_ORDER = ['clear', 'cloudy', 'rain', 'storm', 'fog', 'snow'];
const PHASES = [['Dawn', 6.4], ['Noon', 12], ['Sunset', 17.6], ['Night', 22]];

// Shared by every surface that can get wet or snowy.
export const surface = { uWet: { value: 0 }, uSnow: { value: 0 }, uTime: { value: 0 }, uWind: { value: .2 }, uRain: { value: 0 } };

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vnoise(p);p=p*2.03+17.;a*=.5;}return s;}`;

// Sky colour in any direction. Used by the sky itself and by reflections of it.
export const SKY_GLSL = `
uniform vec3 uTop,uHor,uGlow,uSunCol,uSun; uniform float uNight,uCloud,uDim,uFlash,uFogK; uniform sampler2D uPano;
vec4 cumulus(vec3 d){ if(d.y<=.004) return vec4(0.); return textureLod(uPano,vec2(atan(d.z,d.x)/6.2831853+.5,sqrt(asin(min(d.y,1.))/1.5707963)),0.); }
vec3 skyBase(vec3 d){
  float h=max(d.y,0.), s=max(dot(d,uSun),0.), clear=1.-uCloud*uCloud; vec3 c=mix(uHor,uTop,pow(smoothstep(0.,.52,h),.62));
  return c+uGlow*(pow(s,5.)*.34*exp(-h*3.5)+pow(s,48.)*.5)*clear;
}
vec3 withCumulus(vec3 c,vec3 d){
  vec4 p=cumulus(d); float s=max(dot(d,uSun),0.), day=1.-uNight;
  float l=smoothstep(.10,.80,p.r); l=mix(l,floor(l*5.+.5)/5.,.45); // stepped a little, like layered washes
  vec3 shade=mix(uTop,uHor,.5+.42*p.g)*mix(.86,1.08,p.g)+vec3(.03,.05,.07)*day, lit=(mix(vec3(1.),uSunCol,.55)*1.12+uGlow*pow(s,4.)*.25)*day+vec3(.16,.2,.34)*uNight;
  vec3 k=mix(shade*mix(1.,.55,uNight),lit,l*(.62+.38*p.g))*mix(1.,.5,(1.-uDim)); k=mix(k,uHor,p.b*.85);
  return mix(c,k,p.a);
}
vec3 overcast(vec3 c,float up){ // how bad weather greys the sky, the same above you and mirrored in a wet street
  vec3 grey=vec3(dot(c,vec3(.3,.59,.11))); c=mix(c,grey*vec3(.9,.98,1.1),uCloud*uCloud*.55)*mix(1.,.7,(1.-uDim)*uCloud);
  return mix(c,uHor,uFogK*(1.-smoothstep(.1,.9,up)*.4))+uFlash*vec3(.55,.62,.85)*.5;
}
vec3 skyCol(vec3 d){
  float sheet=smoothstep(.45,.85,uCloud); return overcast(mix(withCumulus(skyBase(d),d),mix(uTop,uHor,.62)*.86,sheet*smoothstep(0.,.1,d.y)),max(d.y,0.));
}`;

// Drops falling into standing water: one ring per square, each in its own time
const RINGS = `
uniform float uTime,uRain;
vec2 rings(vec2 p){ vec2 i=floor(p), o=fract(p)-.5-(vec2(h21(i+3.),h21(i+7.))-.5)*.5; float n=h21(i), t=fract(uTime*(.9+n*.6)+n*7.), l=length(o), e=(l-t*.42)*13.; return o/max(l,.03)*sin(e*2.4)*exp(-e*e)*(1.-t)*.55; }`;

// Adds a watercolour wash, puddles and settled snow to a standard material. extra: more GLSL that may change diffuseColor.
export function weatherproof(mat, { puddles = 0, sway = 0, extra = '', head = '', key = '' } = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, surface);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uTime,uWind;')
      .replace('#include <project_vertex>', `
        ${sway ? `#ifdef USE_INSTANCING
          float ph=instanceMatrix[3].x*.13+instanceMatrix[3].z*.17, k=pow(max(position.y,0.)*.12,2.)*${sway.toFixed(2)};
          transformed.x+=(sin(uTime*1.7+ph)*.35+.35)*uWind*k; transformed.z+=cos(uTime*2.3+ph)*.25*uWind*k;
        #endif` : ''}
        vec4 wp0=vec4(transformed,1.); vec3 wn0=objectNormal;
        #ifdef USE_INSTANCING
          wp0=instanceMatrix*wp0; wn0=mat3(instanceMatrix)*wn0;
        #endif
        vWP=(modelMatrix*wp0).xyz; vWN=normalize(mat3(modelMatrix)*wn0);
        #include <project_vertex>`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uWet,uSnow;${NOISE}\n#ifndef USE_SHADOWMAP\n#define fbm vnoise\n#endif\n${head}${puddles ? RINGS : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float up=smoothstep(.55,.9,vWN.y); float wash=fbm(vWP.xz*.11+vWP.y*.17); diffuseColor.rgb*=mix(vec3(.80,.86,.96),vec3(1.12,1.08,1.0),wash);
        ${extra}
        float pud=0.,sn=0.; ${puddles ? 'if(uWet>.003) pud=smoothstep(.42,.62,fbm(vWP.xz*.16));' : ''} // dry streets don't look for puddles, nor warm ones for snow
        float wetK=uWet*up;
        diffuseColor.rgb*=1.-wetK*(.32+.3*pud);
        roughnessFactor=mix(roughnessFactor,mix(.42,.05,pud),wetK);
        if(uSnow>=.001&&up>0.) sn=up*smoothstep(1.-uSnow,1.25-uSnow,.25+.75*fbm(vWP.xz*.35+vWP.y*.2));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.96),sn*${puddles ? '.62' : '.92'});
        roughnessFactor=mix(roughnessFactor,.85,sn);`);
    if (puddles) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(uRain>.02&&wetK>.05){ float near=1.-smoothstep(14.,38.,length(vViewPosition)); if(near>0.){ vec2 r=(rings(vWP.xz*1.7)+rings(vWP.zx*2.3+9.))*near*uRain*(.25+.75*pud); normal=normalize(normal+(viewMatrix*vec4(r.x,0.,r.y,0.)).xyz); } }');
  };
  mat.customProgramCacheKey = () => `wp${puddles}-${sway}-${key}`;
  return mat;
}

export class Sky {
  constructor(scene, renderer, { calm = false, lite = false } = {}) {
    this.scene = scene; this.renderer = renderer; this.calm = calm;
    this.hours = 14.2; this.skip = 0; this.weather = 'clear';
    this.now = { ...WEATHER.clear }; this.wet = 0; this.snow = 0;
    this.nextChange = 95; this.flash = 0; this.nextBolt = 4; this.onThunder = null;
    this.r = rng(Date.now() & 0xffff);

    this.u = {
      uTop: { value: C(0) }, uHor: { value: C(0) }, uGlow: { value: C(0) }, uSunCol: { value: C(0) }, uSun: { value: new THREE.Vector3(0, 1, 0) },
      uNight: { value: 0 }, uCloud: { value: .3 }, uDim: { value: 1 }, uTime: surface.uTime, uFlash: { value: 0 }, uFogK: { value: 0 },
    };
    this.clouds = new Clouds(renderer, this.u.uSun, { small: lite }); this.u.uPano = { value: this.clouds.target.texture }; this.dir = new THREE.Vector3(0, 1, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vD; void main(){vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww;}',
      fragmentShader: `#include <clipping_planes_pars_fragment>
      varying vec3 vD; uniform float uTime;${SKY_GLSL}${NOISE}
      void main(){
        vec3 d=normalize(vD); float h=max(d.y,0.), s=max(dot(d,uSun),0.), clear=1.-uCloud*uCloud; vec3 c=skyBase(d);
        c+=uSunCol*smoothstep(.9989,.9995,s)*9.*clear*(1.-uNight);
        if(uNight>.01&&d.y>.015){
          vec2 q=vec2(atan(d.z,d.x)*60.,d.y*95.), id=floor(q); float r=h21(id); vec2 o=fract(q)-.5-(vec2(h21(id+3.),h21(id+7.))-.5)*.6;
          c+=vec3(.9,.95,1.)*step(.9,r)*smoothstep(.15,.0,length(o))*(.6+.4*sin(uTime*2.+r*99.))*uNight*1.6*smoothstep(.03,.3,d.y);
          vec3 mo=normalize(vec3(-uSun.x*.7,max(-uSun.y,.05)+.12,-uSun.z-.5)); float md=dot(d,mo);
          c+=(smoothstep(.9991,.99935,md)*vec3(1.1,1.12,1.05)*(.75+.35*fbm(d.xy*60.))*1.6+vec3(.25,.32,.5)*pow(max(md,0.),220.)*.7)*uNight*clear;
        }
        if(d.y>.01){
          vec2 uv=d.xz/(d.y+.12); float w=fbm(uv*vec2(1.1,3.4)+uTime*.004); c=mix(c,mix(uHor,vec3(1.),.4*(1.-uNight)),smoothstep(.62,.86,w)*.5*smoothstep(.1,.4,d.y)*(1.-uNight*.8)); // high wisps
          c=mix(withCumulus(c,d),c,smoothstep(.986,.9985,s)*(1.-smoothstep(.1,.35,uSun.y))*clear*.85); // a low sun burns through the cloud in front of it
          float sheet=smoothstep(.45,.85,uCloud); // flat grey cover for bad weather
          if(sheet>.01){float f=fbm(uv*1.4+uTime*.008), g=fbm(uv*1.4+uSun.xz*.16+uTime*.008); vec3 k=mix(uTop,uHor,.62)*mix(.62,1.05,clamp((g-f)*2.+.55,0.,1.)); c=mix(c,k,sheet*smoothstep(.12,.5,f+uCloud*.45)*smoothstep(0.,.1,d.y));}
        }
        c=overcast(c,h);
        gl_FragColor=vec4(c,1.); gG=vec4(0.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
    const geo = new THREE.SphereGeometry(10, 32, 24);
    this.dome = new THREE.Mesh(geo, mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10;
    scene.add(this.dome);
    this.envScene = new THREE.Scene(); this.envScene.add(new THREE.Mesh(geo, mat));
    this.pmrem = new THREE.PMREMGenerator(renderer); this.envKey = '';

    this.sun = new THREE.SunLight(0xffffff, 3); this.sun.castShadow = true; const sh = this.sun.shadow; // two cascades follow the camera
    sh.mapSize.set(lite ? 1536 : 3072, lite ? 1536 : 3072); sh.camera.far = lite ? 260 : 460; sh.radius = 1.6; sh.bias = -.0009; sh.normalBias = .06; steady(sh);
    this.sharp = n => { if (!n || sh.mapSize.x === n) return; sh.mapSize.set(n, n); sh.map?.dispose(); sh.map = null; }; // how many pixels the shadows are drawn with
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    scene.add(this.sun, this.hemi);
    scene.fog = new THREE.FogExp2(0xffffff, .001);

    this.makeRain(); this.makeSnow(); this.makeBolt();
    this.update(0, new THREE.Vector3());
  }

  makeRain() {
    const N = 3600, pos = new Float32Array(N * 6), end = new Float32Array(N * 2), r = rng(3);
    for (let i = 0; i < N; i++) {
      const p = [r() * 50, r() * 28, r() * 50]; pos.set([...p, ...p], i * 6); end[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('end', new THREE.BufferAttribute(end, 1));
    this.rainU = { uTime: surface.uTime, uCam: { value: new THREE.Vector3() }, uWind: surface.uWind, uFall: { value: new THREE.Vector3() }, uAmt: { value: 0 }, uCol: { value: C('#fff') }, uDry: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uDryY: { value: [new THREE.Vector3(), new THREE.Vector3()] } };
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      uniforms: this.rainU, transparent: true, depthWrite: false,
      vertexShader: `${DRY} attribute float end; uniform float uWind; uniform vec3 uCam,uFall; varying float vA;
        void main(){vec3 B=vec3(50.,28.,50.), v=vec3(uWind*5.,-30.,uWind*2.);
        vec3 r=mod(position+uFall-uCam,B)-B*.5; r-=v*end*.022; vA=(1.-end)*smoothstep(25.,12.,length(r.xz))*open(uCam+r);
        gl_Position=projectionMatrix*viewMatrix*vec4(uCam+r,1.);}`,
      fragmentShader: '#include <clipping_planes_pars_fragment>\nvarying float vA; uniform float uAmt; uniform vec3 uCol; void main(){gl_FragColor=vec4(uCol,vA*uAmt*.5); gG=vec4(0.);}',
    }));
    this.rain.frustumCulled = false; this.scene.add(this.rain);
  }

  makeSnow() {
    const N = 4200, pos = new Float32Array(N * 3), r = rng(4);
    for (let i = 0; i < N; i++) pos.set([r() * 60, r() * 30, r() * 60], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.snowU = { ...this.rainU, uFall: { value: new THREE.Vector3() }, uAmt: { value: 0 }, uPx: { value: 1 } };
    this.flakes = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.snowU, transparent: true, depthWrite: false,
      vertexShader: `${DRY} uniform float uTime,uPx; uniform vec3 uCam,uFall; varying float vA;
        void main(){vec3 B=vec3(60.,30.,60.); vec3 p=position+uFall+vec3(sin(uTime+position.y*3.),0.,cos(uTime*.8+position.x*3.))*.5;
        vec3 r=mod(p-uCam,B)-B*.5; vec4 mv=viewMatrix*vec4(uCam+r,1.); vA=smoothstep(30.,16.,length(r))*smoothstep(.5,2.5,-mv.z)*open(uCam+r);
        gl_Position=projectionMatrix*mv; gl_PointSize=min(uPx*70./max(-mv.z,1.),14.);}`,
      fragmentShader: '#include <clipping_planes_pars_fragment>\nvarying float vA; uniform float uAmt; uniform vec3 uCol; void main(){gG=vec4(0.); float d=length(gl_PointCoord-.5); gl_FragColor=vec4(uCol,smoothstep(.5,.12,d)*vA*uAmt);}',
    }));
    this.flakes.frustumCulled = false; this.scene.add(this.flakes);
  }

  makeBolt() {
    this.bolt = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: C('#dfe8ff').multiplyScalar(6), fog: false }));
    this.bolt.visible = false; this.bolt.frustumCulled = false; this.scene.add(this.bolt);
  }

  strike(focus) {
    const a = this.r() * 6.28, dist = 260 + this.r() * 260, pts = [];
    const x0 = focus.x + Math.cos(a) * dist, z0 = focus.z + Math.sin(a) * dist;
    const run = (x, y, z, n, spread) => {
      for (let i = 0; i < n && y > 0; i++) {
        const nx = x + (this.r() - .5) * spread, ny = y - 12 - this.r() * 10, nz = z + (this.r() - .5) * spread;
        pts.push(x, y, z, nx, ny, nz);
        if (this.r() < .22 && n > 8) run(nx, ny, nz, 5, spread * 1.3);
        x = nx; y = ny; z = nz;
      }
    };
    run(x0, 280, z0, 24, 20);
    this.bolt.geometry.dispose(); this.bolt.geometry = new THREE.BufferGeometry();
    this.bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.flash = 1; this.onThunder?.(dist / 340);
  }

  setWeather(name) { this.weather = name; this.nextChange = 100 + this.r() * 60; }
  cycleWeather() { this.setWeather(WEATHER_ORDER[(WEATHER_ORDER.indexOf(this.weather) + 1) % WEATHER_ORDER.length]); return WEATHER[this.weather].label; }
  nextPhase() {
    const h = (this.hours + this.skip) % 24, p = PHASES.find(([, t]) => t > h + .3) || PHASES[0];
    this.skip += (p[1] - h + 24) % 24; return p[0];
  }
  get clock() { return time(this.hours); }

  update(dt, focus) {
    // A full day lasts DAY seconds; skipping fast-forwards through it.
    const jump = Math.min(this.skip, dt * 5); this.skip -= jump;
    this.hours = (this.hours + dt * (this.slow ? .06 : 1) * 24 / DAY + jump) % 24;
    surface.uTime.value += dt;

    if ((this.nextChange -= dt) < 0) {
      const mix = ['clear', 'clear', 'clear', 'cloudy', 'rain', 'storm', 'fog', 'snow'].filter(w => w !== this.weather);
      this.setWeather(mix[(this.r() * mix.length) | 0]);
    }
    const W = WEATHER[this.weather], k = 1 - Math.exp(-dt * .55), n = this.now;
    for (const p of ['cloud', 'rain', 'snow', 'fog', 'wind', 'dim']) n[p] += (W[p] - n[p]) * k;
    this.wet += (Math.min(1, n.rain * 1.8) - this.wet) * (1 - Math.exp(-dt * (n.rain > this.wet * .5 ? .35 : .07)));
    this.snow += (n.snow - this.snow) * (1 - Math.exp(-dt * (n.snow > .5 ? .16 : .25)));
    if (this.snow < .02 && n.snow < .02) this.snow = 0;
    surface.uWet.value = this.wet; surface.uSnow.value = this.snow; surface.uWind.value = n.wind;
    // How far rain and snow have been blown so far. Added up bit by bit, so a change of wind bends their path instead of moving them all at once.
    const T = surface.uTime.value, b = this.blow = (this.blow || 0) + n.wind * dt; this.rainU.uFall.value.set(b * 5 % 50, -30 * T % 28, b * 2 % 50); this.snowU.uFall.value.set(b * 3 % 60, -2.6 * T % 30, b % 60);

    const a = (this.hours - 6) / 24 * Math.PI * 2, sun = this.u.uSun.value.set(Math.cos(a), Math.sin(a) * .92, .38).normalize(), e = Math.sin(a);
    let i = 0; while (i < KEYS.length - 2 && e > KEYS[i + 1].e) i++;
    const A = KEYS[i], B = KEYS[i + 1], t = THREE.MathUtils.clamp((e - A.e) / (B.e - A.e), 0, 1);
    const L = p => A[p].clone().lerp(B[p], t), N = p => A[p] + (B[p] - A[p]) * t;
    this.night = 1 - THREE.MathUtils.smoothstep(e, -.12, .1);
    this.lights = Math.max(this.night, (1 - n.dim) * .55); // street lights also come on in bad weather

    if (n.rain > .85 && (this.nextBolt -= dt) < 0) { this.nextBolt = 4 + this.r() * 9; this.strike(focus); }
    this.flash = Math.max(0, this.flash - dt * 2.4);
    const f = this.calm ? 0 : this.flash * this.flash * (.6 + .4 * Math.sin(this.flash * 40));
    this.bolt.visible = this.flash > .55;

    const u = this.u, hor = L('hor');
    const grey = (hor.r + hor.g + hor.b) / 3;
    u.uTop.value.copy(L('top')); u.uHor.value.copy(hor).lerp(C(0).setRGB(grey * .9, grey * .97, grey * 1.05), n.cloud * n.cloud * .7).multiplyScalar(.6 + .4 * n.dim);
    u.uGlow.value.copy(L('glow')); u.uSunCol.value.copy(L('sun'));
    u.uNight.value = this.night; u.uCloud.value = n.cloud; u.uDim.value = n.dim; u.uFlash.value = f;
    u.uFogK.value = THREE.MathUtils.smoothstep(n.fog, .003, .012);
    this.scene.fog.color.copy(u.uHor.value).addScalar(f * .18); this.scene.fog.density = Math.max(n.fog, this.thick || 0);

    // The one shadow-casting light is the sun by day and the moon by night.
    const moon = e < -.03, dir = moon ? new THREE.Vector3(-sun.x * .7, Math.max(-sun.y, .3) + .15, -sun.z - .2).normalize() : sun;
    const fade = THREE.MathUtils.smoothstep(Math.abs(e + .03), 0, .06);
    this.sun.color.copy(L('sun')); this.sun.intensity = N('dir') * n.dim * fade;
    this.dir.copy(dir); this.sun.position.copy(dir); this.sun.position.y = Math.max(dir.y, .09);
    this.hemi.color.copy(L('sky')); this.hemi.groundColor.copy(L('gnd'));
    this.hemi.intensity = N('hemi') * (.8 + .2 * n.dim) * (1 + this.snow * .2) + f * 2.2;

    this.clouds.update(dt, n.wind);
    surface.uRain.value = n.rain * (this.ripples ?? 1); this.rain.visible = n.rain > .02; this.rainU.uAmt.value = n.rain;
    this.flakes.visible = n.snow > .02; this.snowU.uAmt.value = Math.min(1, n.snow * 1.2);
    this.rainU.uCol.value.setScalar(.35 + .55 * (1 - this.night));

    // Reflections follow the sky, refreshed only when it has changed enough to notice.
    const key = `${Math.round(e * 14)}|${Math.cos(a) > 0}|${Math.round(n.cloud * 5)}|${Math.round(n.dim * 4)}`;
    if (key !== this.envKey) {
      this.envKey = key; const old = this.env;
      this.env = this.pmrem.fromScene(this.envScene, 0, .1, 100); this.scene.environment = this.env.texture; old?.dispose();
    }
    this.scene.environmentIntensity = .55;
  }

  follow(cam, px) { this.rainU.uCam.value.copy(cam.position); this.snowU.uPx.value = px; }
}
