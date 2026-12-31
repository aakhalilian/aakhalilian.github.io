// Shops you can look into. The front of a shop is one flat picture (frontAtlas, in signs.js). Where Shop interiors is on (see KNOBS in tuning.js), its glass opens up:
// a frame set back into the wall, a shelf with goods in the window, a counter with somebody behind it, and a room around them, all seen at the angle you look in.
// Goods and furniture are cut-out pictures standing one behind the other (insideAtlas, in signs.js), painted the first time they are needed.
import * as THREE from '../lib/three.js';
import { insideAtlas } from './signs.js';

const none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true;
const U = { uShops: { value: 0 }, uInside: { value: none } }; let painted = null;
export function openShops(on) { if (on && !painted) painted = insideAtlas(); U.uInside.value = painted || none; U.uShops.value = on ? 1 : 0; }

// The floor of each shop, and how it is laid: 0 planks, 1 tiles, 2 chequered
const FLOOR = [['#d9d4c8', 2], ['#c9a77c', 0], ['#8a5c38', 0], ['#ecdcc4', 1], ['#5a4038', 0], ['#2a1c4c', 1], ['#7a5232', 0], ['#96683f', 0], ['#b4b6a4', 1], ['#5a6478', 1], ['#d4e4e4', 2], ['#c8c4bc', 1], ['#d8d2c6', 2], ['#8a3a34', 1], ['#553a28', 0], ['#d2ae84', 0]];
const floors = FLOOR.map(([c, k]) => { const q = new THREE.Color(c); return `vec4(${[q.r, q.g, q.b, k].map(v => v.toFixed(4)).join(',')})`; }).join(',');

// A shop is 6.5 metres wide and the picture 4.2 high; the glass and the door are where frontAtlas paints them. x and y are metres along the front and up, z is how far in
export function shopRooms(mat) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uShops; uniform sampler2D uInside; const vec4 FLOORS[16]=vec4[16](${floors});
      // One layer of the shop in column and row id, at x and y: 0 the back wall, 1 the furniture, 2 the window
      vec4 layer(float n,vec2 id,vec2 q,vec2 gx,vec2 gy){ vec2 a=vec2(q.x/6.5,q.y/3.25), k=vec2(.25,1./12.); if(n>.5&&(a.x<0.||a.x>1.||a.y<0.||a.y>1.)) return vec4(0.); a=clamp(a,.006,.994);
        vec4 t=textureGrad(uInside,vec2((id.x+a.x)*.25,1.-(n*4.+id.y+1.-a.y)/12.),gx*k,gy*k); return vec4(t.rgb/max(pow(t.a,2.2),.01),smoothstep(.25,.75,t.a)); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      float glass=0., hole=0.; vec3 inside=vec3(0.);
      if(uShops>.5){ vec2 at=vMapUv*4., dx=dFdx(at), dy=dFdy(at); float d=length(vViewPosition), near=1.-smoothstep(70.,110.,d);
        if(near>.01){
          vec2 cell=floor(at), c=at-cell, id=vec2(mod(cell.x,4.),3.-mod(cell.y,4.)); vec3 p=vec3(c.x*6.5,c.y*4.2,0.); bool odd=mod(id.x,2.)>.5;
          vec4 win=odd?vec4(1.79,.45,6.18,3.03):vec4(.27,.45,4.66,3.03), door=odd?vec4(.395,.02,1.53,2.955):vec4(4.965,.02,6.10,2.955), w=win; bool isDoor=false;
          if(p.x>door.x&&p.x<door.z&&p.y>door.y&&p.y<door.w){ w=door; isDoor=true; }
          if(p.x>w.x&&p.x<w.z&&p.y>w.y&&p.y<w.w){ hole=near;
            vec3 up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz, N=normalize(vNormal), T=normalize(cross(up,N)), e=-vViewPosition/d, v=vec3(dot(e,T),dot(e,up),max(.06,-dot(e,N))); v/=v.z; // one metre in
            vec3 old=diffuseColor.rgb; vec2 q=p.xy+v.xy*.14, lo=q-w.xy, hi=w.zw-q; float edge=min(min(lo.x,hi.x),min(lo.y,hi.y)), px=max(fwidth(p.x),fwidth(p.y));
            float rim=isDoor?.075:.055, bar=abs(q.x-(w.x+w.z)*.5)-(isDoor?.035:.028), frame=1.-smoothstep(-px,px,min(edge-rim,bar)); // the frame, and the bar in the middle
            if(edge<0.){ diffuseColor.rgb=mix(old,vec3(.30,.29,.28)*(hi.y<0.?.45:lo.y<0.?1.25:.8),near); } // the side of the hole in the wall
            else {
              float L=clamp((emissive.r-.08)/.72,0.,1.), H=3.1, D=5.2, k=1.+D/max(d,1.); vec2 gx=dx*k, gy=dy*k; int shop=int(id.y*4.+id.x+.5);
              // The room itself: floor, ceiling and three walls
              float ty=v.y>0.?(H-p.y)/v.y:p.y/max(-v.y,1e-4), tx=v.x>0.?(6.5-p.x)/v.x:p.x/max(-v.x,1e-4), t=min(D,min(tx,ty)); vec3 r=p+v*t, col; float glow=0.;
              if(t==ty&&v.y>0.){ vec2 l=abs(fract(vec2(r.x/1.625,r.z/1.7))-.5)*vec2(1.625,1.7); float lamp=1.-smoothstep(.13,.19,length(l)); col=vec3(.62,.60,.56)*(.75+.5*exp(-2.5*length(l))); glow=lamp*1.5; }
              else if(t==ty){ vec4 F=FLOORS[shop]; vec2 g=F.w<.5?vec2(r.x*5.,r.z*.6+floor(r.x*5.)*.37):r.xz*2., f=abs(fract(g)-.5); float blur=clamp(max(fwidth(at.x),fwidth(at.y))*60.*(1.+r.z),0.,1.);
                col=F.rgb*(F.w>1.5?mix(mod(floor(g.x)+floor(g.y),2.)*.75+.35,.72,blur):1.-.13*fract(sin(dot(floor(g),vec2(12.9,78.2)))*437.5)*(1.-blur))*(1.-.35*step(.47,max(f.x,F.w<.5?0.:f.y))*(1.-blur));
                col*=1.-.55*layer(1.,id,vec2(r.x,.35),gx,gy).a*(1.-smoothstep(.1,.75,abs(r.z-2.6))); } // under the furniture it is dark
              else { vec2 a=t==tx?vec2(v.x>0.?6.5-(D-r.z):D-r.z,r.y):r.xy; col=layer(0.,id,a,gx,gy).rgb*(t==tx?.78:1.); } // the side walls carry on from the back one
              vec3 far=vec3(r.x,min(r.y,H-r.y),D-r.z); col*=.62+.38*smoothstep(0.,.7,min(min(far.x,6.5-far.x)+(t==tx?1.:0.),min(far.y+(t==ty?1.:0.),far.z+(t==D?1.:0.)))); // corners
              vec3 lampC=mix(vec3(1.,.93,.82)*.50,vec3(1.,.80,.55)*1.02,L), dayC=vec3(.80,.92,1.05)*(1.-L)*.62;
              #define LIT(z) (lampC+dayC*exp(-(z)*.62))
              col=col*LIT(r.z)+vec3(1.,.86,.62)*glow*(.55+.6*L);
              // Furniture: the same cut-out twice, the one behind in shade, which gives it a side
              vec4 m=layer(1.,id,p.xy+v.xy*2.75,gx,gy); col=mix(col,m.rgb*.42*LIT(2.7),m.a); m=layer(1.,id,p.xy+v.xy*2.5,gx,gy); col=mix(col,m.rgb*LIT(2.4),m.a);
              if(!isDoor){ // the shelf in the window, and what stands on it
                float ts=v.y<0.?(p.y-.46)/-v.y:9.; vec2 a=p.xy+v.xy*.86, b=p.xy+v.xy*.72; m=layer(2.,id,a,gx,gy); if(ts>.86) col=mix(col,m.rgb*.45*LIT(.8),m.a);
                if(ts<1.15){ float x=p.x+v.x*ts, sh=layer(2.,id,vec2(x,.56),gx,gy).a*(1.-smoothstep(.05,.42,abs(ts-.8))); col=mix(vec3(.60,.50,.40),vec3(.50,.49,.47),mod(id.x+id.y,2.))*(1.-.5*sh)*LIT(ts); if(ts>.86) col=mix(col,m.rgb*.45*LIT(.8),m.a); }
                m=layer(2.,id,b,gx,gy); if(ts>.72) col=mix(col,m.rgb*LIT(.6),m.a); }
              bool sign=isDoor&&mod(float(shop),3.)>.5&&mod(float(shop),3.)<1.5; if(sign){ vec2 o=abs(q-vec2(door.x+.57,2.33))-vec2(.38,.165); if(max(o.x,o.y)<0.){ vec2 u=(cell+q/vec2(6.5,4.2))*.25; col=mix(textureGrad(map,u,dx*.25,dy*.25).rgb*.8,textureGrad(emissiveMap,u,dx*.25,dy*.25).rgb,L); } } // OPEN hangs on the door
              glass=(1.-frame)*near; inside=col; vec3 steel=vec3(.026,.030,.036); if(isDoor&&abs(q.x-(w.x+w.z)*.5+.11)<.022&&abs(q.y-1.2)<.24){ steel=vec3(.75,.52,.2); glass=0.; }
              diffuseColor.rgb=mix(old,mix(vec3(.012),steel,glass>0.?frame:1.),near);
            } } } }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.1,glass);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance=totalEmissiveRadiance*(1.-hole)+inside*glass;');
  }; return mat;
}
