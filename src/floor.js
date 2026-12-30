// What covers the ground between the blades: photographed grass tufts out to where the eye gives up, and fallen leaves around your feet.
// Both wrap round the walker, so nothing outside their circle is held or drawn.
import * as THREE from 'three';
import { raw, texture, OUT } from './core.js';
import { LAND } from './terrain.js';
import { rng } from './util.js';
/** where grass grows, and how thick: shared by the blades and the tufts */
export const LUSH = /* glsl */`float lush(vec2 xz,vec4 B,vec4 cv,vec4 det,vec4 zn,vec3 N,float y,float n){float w=B.w*(1.-saturate(cv.g*.8-.2+(n-.5)*.6)*.8)+B.z*.34*smoothstep(.42,.62,n)+B.y*smoothstep(.6,.72,n)*.1+zn.a*.62*smoothstep(.3,.55,n);w*=smoothstep(.5,.2,det.b)*smoothstep(.76,.88,N.y)*mix(smoothstep(1.5,2.5,y+(n-.5)*1.4),smoothstep(.3,.7,y),zn.a)*mix(smoothstep(.86,.7,det.g),1.,step(300.,length(xz)));w*=smoothstep(.45,.8,det.a+(n-.5)*.3)*(1.-saturate(zn.r*1.6))*mix(1.,.25,zn.g);return w;}
vec3 blade(vec2 xz,vec4 B,float r2){vec3 g=vec3(.088,.122,.034)*meadow(xz);float dr=texture2D(tNoise,xz*.019+.41).r;g=mix(g,vec3(.215,.18,.09),saturate(smoothstep(.74,1.,r2)*.7+smoothstep(.52,.74,dr)*.34));g=mix(g,vec3(.05,.092,.026),B.z);return mix(g,vec3(.27,.24,.12),B.y);}
`;
const cloud = (n, seed, group = 1, near = 0) => { const A = new Float32Array(n * 4), r = rng(seed); for (let i = 0; i < n; i += group) { const x = r(), z = r(); for (let k = 0; k < group && i + k < n; k++) A.set([x + (r() - 0.5) * near, z + (r() - 0.5) * near, r(), r()], (i + k) * 4); } return new THREE.InstancedBufferAttribute(A, 4); };
export class Floor {
  static async load(q) { return Promise.all([texture('tex/tuft.webp', { srgb: true, flip: true, clamp: true, size: 1024, bleed: true, aniso: q.aniso }), texture('tex/fallen.webp', { srgb: true, flip: true, clamp: true, size: 512, bleed: true, aniso: q.aniso })]); }
  constructor(scene, q, [tt, tl]) {
    this.q = q; this.obj = new THREE.Group(); scene.add(this.obj); this.f = 1;
    { // tufts
      const g = new THREE.InstancedBufferGeometry(), n = 34000; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 3, 0, 3, 2]); g.setAttribute('b', cloud(n, 31)); g.instanceCount = n; this.n0 = n; this.g0 = g;
      const m = raw({ side: 2, alphaToCoverage: true, defines: { SUNMAP: 1 }, uniforms: { tTuft: { value: tt }, uS: { value: new THREE.Vector4(172, 4, 15, 86) } }, vertexShader: /* glsl */`attribute vec4 b;uniform vec4 uS;varying vec3 vP,vC,vN;varying vec4 vU;
//GLSL
${LAND}${LUSH}void main(){vec2 o=b.xy*uS.x;vec2 xz=o+floor((uCam.xz-o)/uS.x+.5)*uS.x;float d=length(xz-uCam.xz);gl_Position=vec4(2.,2.,2.,1.);float fa=smoothstep(uS.y,uS.z,d)*smoothstep(uS.w,uS.w*.84,d);if(fa<=.02)return;
 vec4 B=biomeAt(xz),det=texture2D(tDetail,mapUv(xz)),cv=texture2D(tCover,mapUv(xz)),zn=texture2D(tZone,mapUv(xz));vec3 N=texture2D(tNormal,mapUv(xz)).xyz*2.-1.;float y=landAt(xz),n=texture2D(tNoise,xz*.05).g;float w=lush(xz,B,cv,det,zn,N,y,n);float r2=fract(b.w*7.31+b.z*3.7);if(w<r2*.8+.12)return;
 float tall=mix(.3,.78,n*n+.1)*(.72+b.w*.62)*smoothstep(0.,.4,w)*mix(.55,1.,fa),wid=mix(.62,.98,b.z);float a=b.w*43.;vec2 f=vec2(cos(a),sin(a)),c=normalize(uCam.xz-xz+1e-3);c=vec2(-c.y,c.x);vec2 s=normalize(mix(f,c*sign(dot(f,c)+1e-4),.62));
 float gust=texture2D(tNoise,(xz-uTime*vec2(3.4,1.6))*.012).r;vec2 wd=vec2(.9,.42)*(gust*1.5-.35+.12*sin(uTime*3.+a))*uWind;vec2 q=xz+s*position.x*wid;vec3 p=vec3(q.x,landAt(q)-.05+position.y*tall,q.y);p.xz+=wd*.62*position.y*tall;
 float h=fract(b.z*17.3+b.w*5.1);float dry=saturate(smoothstep(.8,1.,r2)*.6+B.y*.8+smoothstep(.6,.8,texture2D(tNoise,xz*.019+.41).r)*.5);float row=h<dry?2.:fract(h*7.7)<.3?0.:fract(h*7.7)<.6?1.:3.;
 vU=vec4((step(.5,fract(h*3.3))+.004+(position.x*.5+.5)*.992)*.5,1.-(row+1.)*.25+.002+position.y*.246,fa,position.y);vP=p;vN=normalize(mix(N,vec3(s.x*position.x,1.1,s.y*position.x),.4));vC=mix(vec3(1.),blade(xz,B,.4)/vec3(.088,.122,.034),.7)*(.8+.4*b.w)*(1.-cv.r*.3);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader: /* glsl */`uniform sampler2D tTuft;varying vec3 vP,vC,vN;varying vec4 vU;
//GLSL
void main(){if(give(gl_FragCoord.xy)>vU.z)discard;vec2 q=vU.xy*vec2(textureSize(tTuft,0));vec2 a0=dFdx(q),a1=dFdy(q);float l=max(0.,.5*log2(max(dot(a0,a0),dot(a1,a1))));vec4 c=texture2D(tTuft,vU.xy,-.6);float a=c.a*(1.+l*.3);a=(a-.42)/max(fwidth(a),1e-4)+.5;if(a<.25)discard;
 vec3 V=normalize(cameraPosition-vP),n=normalize(vN);float nl=dot(n,uLit),w=saturate(nl*.7+.3);float sv=sunVis(vP)*sunMap(vP);float b=pow(saturate(dot(V,-uLit)),4.)*1.2+.26;vec3 al=c.rgb*vC*mix(.42,1.25,vU.w);vec3 o=al*.3183*(uSunCol*(1.-uStorm*.93)*sv*(w+b*vU.w*vec3(1.3,1.2,.45))+ambient(n)*skyOpen(vP+vec3(0.,.3,0.))*mix(.5,1.,vU.w));gl_FragColor=vec4(aerial(o,vP),clamp(a,0.,1.));${OUT}}` });
      this.s0 = m.uniforms.uS; const me = new THREE.Mesh(g, m); me.frustumCulled = false; this.obj.add(me);
    }
    { // fallen leaves, each curled its own way
      const g = new THREE.InstancedBufferGeometry(), n = 15000, p = []; for (let j = 0; j < 3; j++) p.push(-1, j / 2, 0, 1, j / 2, 0); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4]); g.setAttribute('b', cloud(n, 77, 3, 0.02)); g.instanceCount = n; this.n1 = n; this.g1 = g;
      const m = raw({ side: 2, alphaToCoverage: true, defines: { SUNMAP: 1 }, uniforms: { tLeaf: { value: tl }, uS: { value: 27 } }, vertexShader: /* glsl */`attribute vec4 b;uniform float uS;varying vec3 vP,vN;varying vec3 vU;
//GLSL
${LAND}void main(){vec2 o=b.xy*uS;vec2 xz=o+floor((uCam.xz-o)/uS+.5)*uS;float d=length(xz-uCam.xz)/(uS*.5);gl_Position=vec4(2.,2.,2.,1.);if(d>1.)return;vec4 A,Z;float red;groundAt(xz,A,Z,red);vec4 cv=texture2D(tCover,mapUv(xz)),det=texture2D(tDetail,mapUv(xz));vec3 N=texture2D(tNormal,mapUv(xz)).xyz*2.-1.;float y=landAt(xz),k=texture2D(tNoise,xz*.13).g;
 float w=(Z.x*1.05+A.z*.8+A.w*cv.g*.55+A.y*cv.g*.22*step(1.2,y))*(1.-.7*smoothstep(.3,.8,det.b))*smoothstep(.7,.85,N.y)*(1.-saturate(texture2D(tZone,mapUv(xz)).r*2.))*smoothstep(.3,.7,det.a)*(.45+k*1.1);if(w<b.z*.96+.03||y<.35)return;
 float ju=A.z/max(A.z+Z.x+A.w*.6,.01),s=(.042+.05*b.w*b.w)*mix(1.,1.5,ju)*smoothstep(1.,.85,d),a=b.w*43.+b.z*17.,h=fract(b.z*13.7+b.w*5.1);float id=h<ju?4.+floor(fract(h*9.1)*6.):fract(h*5.7)<.55?floor(fract(h*11.3)*4.):7.+floor(fract(h*7.9)*6.);if(fract(h*31.)<.05)id=13.+floor(fract(h*17.)*2.99);id=min(id,15.);
 vec3 n=normalize(N+vec3(cos(a*3.),0.,sin(a*3.))*(.12+.55*pow(fract(b.z*9.),2.)));vec3 T=normalize(cross(n,vec3(sin(a),0.,cos(a)))),S=cross(n,T);float v=position.y*2.-1.,cu=(fract(b.w*5.3)-.25)*1.1;vec3 p=vec3(xz.x,y+.012+.02*fract(b.z*21.),xz.y)+T*v*s+S*position.x*s+n*s*(v*v*cu*.6+.12);
 vP=p;vN=normalize(n-T*v*cu*.9);vU=vec3((mod(id,4.)+.5+position.x*.485)*.25,1.-(floor(id*.25)+1.)*.25+.004+position.y*.242,.8+.4*fract(h*3.));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader: /* glsl */`uniform sampler2D tLeaf;varying vec3 vP,vN,vU;
//GLSL
void main(){vec4 c=texture2D(tLeaf,vU.xy);float a=(c.a-.42)/max(fwidth(c.a),1e-4)+.5;if(a<.3)discard;vec3 V=normalize(cameraPosition-vP),n=normalize(vN);if(dot(n,V)<0.)n=-n;float nl=dot(n,uLit);float sv=sunVis(vP)*sunMap(vP);vec3 H=normalize(V+uLit),S=uSunCol*(1.-uStorm*.93)*sv;vec3 o=c.rgb*vU.z*.3183*(S*(saturate(nl)+.3*saturate(-nl)*vec3(1.4,1.,.4))+ambient(n)*skyOpen(vP)*.8)+S*pow(saturate(dot(n,H)),30.)*.02;gl_FragColor=vec4(aerial(o,vP),clamp(a,0.,1.));${OUT}}` });
      const me = new THREE.Mesh(g, m); me.frustumCulled = false; this.obj.add(me); this.leaves = me; this.s1 = m.uniforms.uS;
    }
    this.part(this.f);
  }
  /** in the headset: the same thickness on the ground, over a smaller round */
  vr(on) { this.head = on; this.s0.value.set(on ? 66 : 172, 4, on ? 12 : 15, on ? 33 : 86); this.s1.value = on ? 17 : 27; this.part(this.f); }
  part(f) { this.f = f; const h = this.head; if (this.g0) { this.g0.instanceCount = Math.floor(this.n0 * (h ? 0.147 : 1) * Math.min(1, f + 0.12)); this.g1.instanceCount = Math.floor(this.n1 * (h ? 0.33 : 1) * f); } }
}
