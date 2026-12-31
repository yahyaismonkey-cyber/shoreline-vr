// Shared uniforms, shader functions and file loading for every part of the island.
import * as THREE from 'three';
const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }), n1 = (v = 0) => ({ value: v }), tx = () => ({ value: null });
/** sun shadows in rings (rings.js) instead of one map: decided once, before any material is made */
export const RING = { on: false };
export const U = {
  uTime: n1(), uCam: v3(), uSunDir: v3(0, 1, 0), uLit: v3(0, 1, 0), uSunCol: v3(), uSkyA: v3(), uGndA: v3(), uHaze: n1(0.0011), uStorm: n1(), uNight: n1(), uWind: n1(0.5), uNear: n1(52), uEye: n1(1), uShadeK: n1(1), uUnder: n1(0), uJit: n1(0), uHard: n1(1), uMist: n1(0.5), uClear: n1(0), uFill: n1(0), uToe: n1(0), uMip: n1(0), uMipK: n1(1), uStormC: v3(0.92, 0.98, 1.06), uRain: n1(0), uWet: n1(0), uFog: n1(0), uFlash: n1(0), uBow: n1(0), uBlow: { value: new THREE.Vector2(2, 3) }, uDrift: { value: new THREE.Vector2() },
  tHeight: tx(), tNormal: tx(), tBiome: tx(), tZone: tx(), tMacro: tx(), uWin: { value: new THREE.Vector2() }, tDetail: tx(), tCover: tx(), tShade: tx(), tSky: tx(), tNoise: tx(),
  tFarH: tx(), tFarN: tx(), tFarA: tx(), tFarB: tx(), tFarS: tx(),
  tPano0: tx(), tPano1: tx(), uPano: v3(1, 0, 0), uSky: { value: new THREE.Vector4(0.46, 0, 0, 0.5) }, uCloudSun: v3(),
  tSunMap: tx(), uSunM: { value: new THREE.Matrix4() }, uSunT: { value: new THREE.Vector3(1 / 4096, 1, 0.0004) },
  uRays4: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 1, 0.01)) }, uRaysM: { value: [0, 1, 2, 3].map(() => new THREE.Matrix3()) }, uRaysO: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
  tCol: tx(), tDep: tx(), tVol: tx(), tGlass: tx(), uGlassM: { value: new THREE.Matrix4() }, uGlass: { value: new THREE.Vector2(0, 0) }, uRes: { value: new THREE.Vector2(1, 1) },
};
export const CELL = 0.5625, SPAN = 288, RIM = [70, 121]; // the ground that exists right now is 288 m across; you see 125 m every way
// GLSL shared by all materials. sky(): the atmosphere, also used as the colour of distance.
// gaps between the leaves high up: the same ones put sun flecks on the floor and beams into the air
export const GAP = /* glsl */`float gap(vec3 p){vec2 q=p.xz-uLit.xz/max(uLit.y,.2)*p.y+uWind*.16*vec2(sin(uTime*.8+p.x*.05),cos(uTime*.66+p.z*.05));return smoothstep(.61,.66,texture2D(tNoise,q*.037).r*.55+texture2D(tNoise,q*.13+.3).g*.45);}`;
/** how strong daylight from the sky is against the sun: from how bright the sky itself looks */
export const AMB = 1.2;
export const GLSL = /* glsl */`
uniform float uTime,uHaze,uStorm,uNight,uWind,uNear,uShadeK,uUnder,uJit,uHard,uMist,uClear,uFill,uMip,uMipK,uRain,uWet,uFog,uFlash,uBow; uniform vec2 uBlow,uDrift; uniform vec3 uStormC; uniform vec2 uWin; uniform sampler2D tZone,tFarN,tFarA,tFarB,tFarS; uniform highp sampler2D tFarH; uniform sampler2D tPano0,tPano1; uniform vec3 uPano,uCloudSun; uniform vec4 uSky; uniform vec3 uCam,uSunDir,uLit,uSunCol,uSkyA,uGndA; uniform highp sampler2D tHeight; uniform sampler2D tNormal,tBiome,tDetail,tCover,tShade,tSky,tNoise;
#ifndef saturate
#define saturate(a) clamp(a,0.,1.)
#endif
float hash12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float landAt(vec2 xz){vec2 g=xz/.5625-.5;vec2 b=floor(g);vec2 f=g-b;ivec2 i=ivec2(b);return mix(mix(texelFetch(tHeight,i&511,0).r,texelFetch(tHeight,(i+ivec2(1,0))&511,0).r,f.x),mix(texelFetch(tHeight,(i+ivec2(0,1))&511,0).r,texelFetch(tHeight,(i+ivec2(1,1))&511,0).r,f.x),f.y);}
vec2 mapUv(vec2 xz){return xz/288.;}
bool inWin(vec2 q){vec2 d=q-uWin;return d.x>1.&&d.y>1.&&d.x<287.&&d.y<287.;}
// height of the whole country at 4 m, for what lies past the ground that is really there
vec2 farUv(vec2 p){return (p+vec2(4096.,6796.))/8192.;}
float farH(vec2 p){return textureLod(tFarH,farUv(p),0.).r;}
${GAP}
// noise laid on from three sides, so steep faces get no streaks
float nz3(vec3 p,vec3 n){vec3 w=n*n;return (texture2D(tNoise,p.zy).g*w.x+texture2D(tNoise,p.xz).g*w.y+texture2D(tNoise,p.xy).g*w.z)/(w.x+w.y+w.z);}
float dither(vec2 p){return fract(52.9829189*fract(dot(floor(p)+uJit,vec2(.06711056,.00583715))));}
// one thing giving way to another: grain that the smoothing over time melts together, or, where there is none (light setting, headset), a clean switch
float give(vec2 p){return uHard>.5?.5:dither(p);}
const vec3 SEA_ABS=vec3(.34,.058,.042);const vec3 SEA_SCAT=vec3(.012,.21,.27);
// rings where the drops land
vec2 rings(vec2 p){vec2 r=vec2(0.);for(int k=0;k<2;k++){vec2 q=p*(k==0?2.7:4.6)+float(k)*.37,i=floor(q),f=q-i-.5;float t=uTime*1.6+hash12(i+float(k)*31.)*9.,n=floor(t),a=t-n;if(hash12(i+n*5.13)>uRain)continue;vec2 d=f-(hash22(i+n*17.)-.5)*.5;float l=length(d),e=l-a*.42;r+=d/max(l,.02)*sin(e*44.)*smoothstep(.08,.0,abs(e))*(1.-a);}return r;}
vec3 seaGlow(){return SEA_SCAT*(uSunCol*(1.-uStorm*.93)*saturate(uLit.y+.1)*.34+uSkyA*.42);}
// light nets on the seabed: two layers of a folded wave, brightest where they cross
float caustic(vec2 p,float t){const mat2 m=mat2(.8,.6,-.6,.8);vec2 i=p;float c=1.;for(int n=0;n<4;n++){float q=t*(1.-(2.6/float(n+1)));i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x));c+=1./length(vec2(p.x/(sin(i.x+q)/.006),p.y/(cos(i.y+q)/.006)));}c/=4.;c=1.16-pow(c,1.4);return pow(abs(c),8.);}
float seaLight(vec3 p){if(p.y>-.02||uUnder<-.5)return 1.;float d=-p.y;vec2 q=p.xz-uLit.xz/max(uLit.y,.25)*d*.7;float c=caustic(mod(q*1.3,6.2831853)-250.,uTime*.6);float c2=caustic(mod(q.yx*.67+2.,6.2831853)-250.,uTime*.42+7.);float k=smoothstep(0.,.5,d)*exp(-d*.07)*smoothstep(70.,20.,length(p-cameraPosition));return mix(1.,.42+min(c*3.6+c2*1.8,5.),k);}
vec3 skyLut(vec3 d){vec2 a=normalize(d.xz+vec2(1e-5)),s=normalize(uSunDir.xz+vec2(1e-5));float u=acos(clamp(dot(a,s),-1.,1.))/3.14159265,e=asin(clamp(d.y,-1.,1.))/1.5707963;float v=.5+.5*sign(e)*sqrt(abs(e));return texture2D(tSky,vec2(u*.992+.004,v*.984+.008)).rgb;}
vec3 stormTint(vec3 c,float y){float l=dot(c,vec3(.3,.5,.2));return mix(c,uStormC*l*(.62+.2*saturate(y*2.)),uStorm*.85);}
vec3 rimCol(vec3 r){return stormTint(skyLut(normalize(vec3(r.x,max(r.y,.02),r.z))),max(r.y,0.));}
vec3 air(vec3 c,vec3 p){vec3 v=p-cameraPosition;float d=length(v);vec3 r=v/max(d,.001);
 if(uUnder>.5){float e=max(0.,-cameraPosition.y);vec3 tr=exp(-(SEA_ABS*.5+.012)*d);float sun=pow(saturate(dot(r,normalize(uLit+vec3(0.,.35,0.)))),5.);vec3 g=seaGlow()*(.36+r.y*.55+max(0.,r.y)*.5+sun*1.5)*exp(-SEA_ABS*e*.8);if(p.y<0.)c*=exp(SEA_ABS*p.y*.8);return c*tr+g*(1.-tr);}
 if(p.y<0.){float w=-p.y;float ry=sqrt(1.-(1.-r.y*r.y)*.565);c*=exp(-SEA_ABS*(w/ry+w*.9));d*=.999;}float low=exp(-max(0.,min(p.y,cameraPosition.y))*.012);float t=d*uHaze*(.35+.65*low);t*=1.+uStorm*4.+uRain*(10.+uRain*12.)+uFog*42.;float f=1.-exp(-t*(1.+t*.35));vec3 s=mix(skyLut(normalize(vec3(r.x,max(r.y*.5,.025),r.z))),vec3(dot(uSkyA,vec3(.33)))*uStormC*.62,uStorm);return mix(c,s,vec3(f*.94,f*.97,f));}
// the real country ends 121 m out and hands over to its likeness (far.js) through a fine scatter of dots. Under water it is murk
vec3 aerial(vec3 c,vec3 p){c=air(c,p);if(uUnder<.5)return c;float k=smoothstep(60.,115.,length(p.xz-cameraPosition.xz));return k<=0.?c:mix(c,air(vec3(0.),cameraPosition+normalize(p-cameraPosition)*400.),k);}
#define EDGE(P) {float ed=length((P).xz-uCam.xz);if(ed>113.&&uUnder<.5&&give(gl_FragCoord.xy)<smoothstep(113.,121.,ed))discard;}
// where clouds stand (x) and how tall they grow (y). uSky: how cloudy, today's own corner of the noise, high wisps
vec2 cloudCover(vec2 q){float a=texture2D(tNoise,q*.0000375+uSky.yz).g,b=texture2D(tNoise,q*.000121+uSky.zy+.31).r,c=texture2D(tNoise,q*.0000093+uSky.yz*.7).r;float n=a*.52+b*.33+c*.24;return vec2(smoothstep(1.-uSky.x-.1,1.-uSky.x+.3,n)*.86,saturate((n-.45)*2.4));}
float cloudShade(vec2 p){vec2 q=p+uLit.xz/max(uLit.y,.16)*1900.+uTime*vec2(9.,4.);float c=cloudCover(q).x*smoothstep(.36,.6,texture2D(tNoise,q*.00031+.17).g*.55+.28);return mix(1.,.3,smoothstep(.16,.5,c)*(1.-uStorm));}
// the finished clouds in one direction: three kinds of light (straight, scattered, from the sky) and how solid
vec4 panoAt(sampler2D t,vec3 d,float age){vec2 q=d.xz/max(d.y,.03)+vec2(9.,4.)*age/2100.*smoothstep(.0,.12,d.y);vec3 e=normalize(vec3(q.x,1.,q.y));if(d.y<.03)e=normalize(vec3(d.x,max(d.y,.0005),d.z));vec4 c=textureLod(t,vec2(atan(e.z,e.x)/6.2831853+.5,pow(asin(clamp(e.y,0.,1.))/1.5707963,.625)),0.);return vec4(c.rgb*c.rgb,c.a);}
vec4 clouds(vec3 d){return mix(panoAt(tPano0,d,uPano.y),panoAt(tPano1,d,uPano.z),smoothstep(0.,1.,uPano.x));}
vec3 cloudLight(vec4 k,vec3 d){float c=dot(d,uLit);float f=.62*(1.-.5625)/pow(1.+.5625-1.5*c,1.5)+.38*(1.-.09)/pow(1.+.09+.6*c,1.5);vec3 a=uSkyA*.5+skyLut(normalize(vec3(d.x,.3,d.z)))*.34;a=mix(vec3(dot(a,vec3(.3,.5,.2))),a,.62);return uCloudSun*(k.r*(.1+.1*min(f,4.2))+k.g*.25)+a*k.b*.8;}
vec3 overClouds(vec3 c,vec3 d,vec4 k){float far=exp(-.055/max(d.y+.012,.01));return mix(c,cloudLight(k,d)/max(k.a,.04),k.a*far*(1.-uStorm));}
// the sky as a mirror sees it
vec3 skyRef(vec3 d){d.y=max(d.y,.012);d=normalize(d);vec3 c=skyLut(d);return stormTint(overClouds(c,d,clouds(d)),d.y);}
// how much sun reaches a point: hills and clouds everywhere, tree cover beyond the reach of the shadow map
float sunVis(vec3 p){vec2 s=texture2D(tShade,mapUv(p.xz)).rg;float gl=landAt(p.xz);float up=saturate((p.y-gl)*.05);float far=smoothstep(uNear*.72,uNear*.95,length(p.xz-uCam.xz));return mix(s.r,1.,up*up*.5)*mix(1.,mix(s.g,1.,saturate((p.y-gl)*.12)),far*uShadeK)*cloudShade(p.xz)*seaLight(p);}
vec3 ambient(vec3 n){return mix(uGndA,uSkyA,n.y*.5+.5)*${AMB};}
#ifdef RINGS
// four rings of sun shadow in one picture: take the sharpest that covers this spot, and let it melt into the next near its edge
uniform vec4 uRays4[4];uniform mat3 uRaysM[4];uniform vec3 uRaysO[4];
float ringTap(highp sampler2DShadow m,vec3 q,vec3 n,int i,float wide){vec4 R=uRays4[i];float t=R.w;q+=uRaysM[i]*n*t*1.6;vec2 d=(q.xy-R.xy)*R.z;vec2 o=vec2(float(i&1),float(i>>1))*.5,uv=(d*.5+.5)*.5+o;float z=q.z+.498807-(i==0?2.5e-5:i==1?6e-5:i==2?1.5e-4:4e-4),e=.5*R.z*.5*t,s=0.;
 if(uHard>.5){float r=wide*1.25;for(int b=-1;b<2;b++)for(int a=-1;a<2;a++)s+=texture(m,vec3(uv+vec2(a,b)*e*r,z))*(a==0?2.:1.)*(b==0?2.:1.);return s/16.;}
 float f=dither(gl_FragCoord.xy)*6.2831853;for(int k=0;k<6;k++){float r=sqrt((float(k)+.5)/6.),g=float(k)*2.3999632+f;s+=texture(m,vec3(uv+vec2(cos(g),sin(g))*r*e*2.3*wide,z));}return s/6.;}
float ringShade(highp sampler2DShadow m,vec3 p,vec3 n,float wide){if(dot(n,uLit)<0.)n=-n;for(int i=0;i<4;i++){vec3 q=uRaysM[i]*(p-uRaysO[i]);vec2 d=abs(q.xy-uRays4[i].xy)*uRays4[i].z;float e=max(d.x,d.y);if(e<.97){float s=ringTap(m,q,n,i,wide),k=smoothstep(.84,.97,e);if(k>0.)s=mix(s,i<3?ringTap(m,uRaysM[i+1]*(p-uRaysO[i+1]),n,i+1,wide):1.,k);return s;}}return 1.;}
#endif
#if defined(SUNMAP) && defined(PIXELS) && defined(RINGS)
uniform highp sampler2DShadow tSunMap;
float sunMap(vec3 p){return ringShade(tSunMap,p,vec3(0.),1.);}
// one look only, for the air: there are many steps along a line of sight, and they are smoothed afterwards
float sunBeam(vec3 p){for(int i=1;i<4;i++){vec3 q=uRaysM[i]*(p-uRaysO[i]);vec2 d=(q.xy-uRays4[i].xy)*uRays4[i].z;if(max(abs(d.x),abs(d.y))<.96)return texture(tSunMap,vec3((d*.5+.5)*.5+vec2(float(i&1),float(i>>1))*.5,q.z+.498807-2e-4));}return 1.;}
#elif defined(SUNMAP) && defined(PIXELS)
// the close shadow map, for things that draw themselves: grass, tufts, fallen leaves
uniform highp sampler2DShadow tSunMap;uniform mat4 uSunM;uniform vec3 uSunT;
float sunMap(vec3 p){vec4 c=uSunM*vec4(p,1.);vec3 q=c.xyz/c.w;if(q.x<.004||q.y<.004||q.x>.996||q.y>.996||q.z>1.)return 1.;q.z-=uSunT.z;float k=smoothstep(uNear*.98,uNear*.8,length(p.xz-uCam.xz));if(k<=0.)return 1.;float s=texture(tSunMap,q);if(uSunT.y>.5){float a=dither(gl_FragCoord.xy)*6.2831853;vec2 o=vec2(cos(a),sin(a))*uSunT.x*1.7;s=(s+texture(tSunMap,vec3(q.xy+o,q.z))+texture(tSunMap,vec3(q.xy-o,q.z))+texture(tSunMap,vec3(q.xy+vec2(-o.y,o.x),q.z)))*.25;}return mix(1.,s,k);}
#endif
// how much open sky a point sees: under a closed canopy it is dim and green, at the top of it bright
vec3 skyOpen(vec3 p){vec4 c=texture2D(tCover,mapUv(p.xz));float k=smoothstep(.08,.85,c.r)*(1.-saturate((p.y-landAt(p.xz))/max(c.b*44.,1.5)))*smoothstep(125.,60.,length(p.xz-uCam.xz));return mix(vec3(1.),mix(vec3(.68,.78,.57),vec3(1.62,1.6,1.12)+vec3(.5,.52,.2)*smoothstep(.05,.5,uLit.y),uFill),k);}
// sun on a leaf. s: how much reaches it straight; the rest comes strained green through the leaves above it, less when the sun is low or the roof is closed
// the crater lake lights the walls round it
vec3 lavaGlow(vec3 p,vec3 n){vec3 l=vec3(2450.,203.,-4950.)-p;float e=max(length(l.xz)-84.,0.);if(e>190.)return vec3(0.);vec3 L=normalize(vec3(l.x,l.y*.4-6.,l.z));return vec3(3.1,.9,.19)*(1.02*exp(-e/36.)*exp(-max(-l.y,0.)/40.)*(.1+.9*saturate(dot(n,L)*1.05+.12))*(.94+.06*sin(uTime*1.7+l.x*.05)));}
// snow on a crown: it lies in clumps on whatever faces up, most at the top, and leaves the undersides green. up: how far this bit faces the sky. a: how open it lies
float rime(vec3 p,float up,float a){float g=texture2D(tNoise,p.xz*.42+p.y*vec2(.31,.17)).r,h=texture2D(tNoise,p.xz*2.3+p.y*vec2(1.7,-1.3)).r;return smoothstep(.5,.62,.32+(g-.5)*1.5+(h-.5)*.9+up*.3+a*.14);}
vec3 leafSun(vec3 p,float s){vec3 o=skyOpen(p);return mix(vec3(.16,.21,.055)*smoothstep(.02,.45,uLit.y)*mix(o*o*o,vec3(1.7),uFill),vec3(1.),s);}
`;
// Every surface gets its daylight from one sky (uSkyA above, uGndA below). Left alone, the engine adds the sky picture's own light on top,
// brightest from under the horizon, and washes all shade out; only its mirror images are kept
THREE.ShaderChunk.lights_fragment_maps = THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '#ifdef OWN_SKY\niblIrradiance += getIBLIrradiance( geometryNormal );\n#endif');
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= sunVis(vWPos);') + '\n#if defined( RE_IndirectDiffuse )\nirradiance *= skyOpen(vWPos);\n#endif\n';
// leaves: light wraps around and glows through from behind
const LEAF = /* glsl */`
float gRime=0.; // how much of it is snow: white, and no light comes through
void RE_Leaf(const in IncidentLight dl,const in vec3 gp,const in vec3 gn,const in vec3 gv,const in vec3 gc,const in LambertMaterial m,inout ReflectedLight r){
  float nl=dot(gn,dl.direction);float w=saturate(nl*.7+.3);w*=w;float back=pow(saturate(dot(gv,-dl.direction)),4.)*.9+.62*saturate(-nl*.85+.1);
  r.directDiffuse+=dl.color*BRDF_Lambert(m.diffuseColor)*w*1.2;r.directDiffuse+=dl.color*BRDF_Lambert(m.diffuseColor*mix(vec3(1.42,1.24,.34),vec3(.4,.44,.5),gRime))*back;
#ifdef WAX
  vec3 h=normalize(dl.direction+gv);float f=.04+.96*pow(1.-saturate(dot(gv,h)),5.);r.directDiffuse+=dl.color*f*pow(saturate(abs(dot(gn,h))),26.)*1.35*saturate(nl*1.6)*(1.-gRime)*(WAX);
#endif
}
#undef RE_Direct
#define RE_Direct RE_Leaf
`;
const LEAFY = (s) => { const i = s.indexOf('directLight.color *= sunVis(vWPos);'), a = s.slice(0, i), b = s.slice(i).replace('directLight.color *= sunVis(vWPos);', 'float thru = sunVis(vWPos);').replace('directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow(', 'thru *= ( directLight.visible && receiveShadow ) ? getShadow(').replace('RE_Direct( directLight,', `{vec3 ls=leafSun(vWPos, thru);directLight.color *= mix(ls,vec3(ls.g),gRime);}\n\t\tRE_Direct( directLight,`); return a + b; };
// people: light soaks into skin and comes out red past the edge of the shade, hair glows from behind, folds stay dark
const FLESH = /* glsl */`
float gSkin=0.,gHair=0.,gAo=1.;
void RE_Flesh(const in IncidentLight dl,const in vec3 gp,const in vec3 gn,const in vec3 gv,const in vec3 gc,const in PhysicalMaterial m,inout ReflectedLight r){
  float nl=dot(gn,dl.direction);IncidentLight d=dl;d.color*=mix(1.,saturate(abs(nl)+2.*gAo*gAo-.62),.8);vec3 sp=r.directSpecular;RE_Direct_Physical(d,gp,gn,gv,gc,m,r);r.directSpecular=mix(r.directSpecular,sp+(r.directSpecular-sp)*(m.diffuseColor*9.+.06),gHair);
  vec3 k=vec3(.3,.15,.09),w=saturate((nl+k)/(1.+k));r.directDiffuse+=gSkin*d.color*BRDF_Lambert(m.diffuseColor)*max(vec3(0.),w*w*vec3(1.06,1.,.98)-saturate(nl));
  float bk=pow(saturate(dot(gv,-dl.direction)*.6+.4),5.)*pow(1.-saturate(dot(gn,gv)),2.);r.directDiffuse+=d.color*m.diffuseColor*bk*(gHair*.9+(1.-gSkin)*.16);
}
#undef RE_Direct
#define RE_Direct RE_Flesh
`;
/** Hook a standard three.js material into the island's light and air. */
export function wire(m, o = {}) {
  m.fog = false; let lights = o.amb ? LIGHTS.replace('irradiance *= skyOpen(vWPos);', `irradiance *= skyOpen(vWPos);\n${o.amb}`) : LIGHTS; if (o.leaf) lights = LEAFY(lights); if (o.lamp) lights = lights.replace(/(getPointLightInfo\([^;]*;)/, `$1 directLight.color /= 1. + max(directLight.color.r, directLight.color.g) * ${o.lamp};`); if (RING.on) lights = lights.replace(/getShadow\( directionalShadowMap\[ i \][^)]*\)/, 'ringShade( directionalShadowMap[ i ], vWPos, ( vec4( geometryNormal, 0. ) * viewMatrix ).xyz, 1. )'); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\n${o.vertGlsl ? GLSL : ''}${o.vPars || ''}`).replace('#include <fog_vertex>', `vWPos=transpose(mat3(viewMatrix))*mvPosition.xyz+cameraPosition;\n${o.vEnd || ''}`);
    if (o.vNormal) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vNormal}`);
    if (o.vert) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vert}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\n${RING.on ? '#define RINGS\n' : ''}${GLSL}${o.pars || ''}`).replace('#include <opaque_fragment>', `${o.end || ''}\n#include <opaque_fragment>\n${o.noAir ? '' : 'gl_FragColor.rgb=aerial(gl_FragColor.rgb,vWPos);'}`).replace('void main() {', 'void main() {\nEDGE(vWPos)');
    f = f.replace('#include <lights_fragment_begin>', lights).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined( RE_IndirectSpecular )\nradiance *= skyOpen(vWPos);\n#endif'); if (o.flesh) f = f.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${FLESH}`).replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular*=gAo*gAo*mix(1.,.3,gHair);'); if (o.leaf) f = f.replace('#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\n${LEAF}`);
    f = f.replace('#include <map_fragment>', o.map || (m.map ? 'vec4 sampledDiffuseColor=texture2D(map,vMapUv,uMip);diffuseColor*=sampledDiffuseColor;' : '')); if (o.color) f = f.replace('#include <color_fragment>', `#include <color_fragment>\n${o.color}`); if (o.normal) f = f.replace('#include <normal_fragment_maps>', o.normal); if (o.normal0) f = f.replace('#include <normal_fragment_begin>', o.normal0); if (o.rough) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.rough}`); if (o.metal) f = f.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${o.metal}`);
    if (o.top) f = f.replace('void main() {', `void main() {\n${o.top}`);
    s.fragmentShader = f;
  };
  const key = o.key || Math.random().toString(36); m.customProgramCacheKey = () => key; return m;
}
export const raw = (o) => new THREE.ShaderMaterial({ ...o, uniforms: { ...U, ...(o.uniforms || {}) }, vertexShader: o.vertexShader.replace('//GLSL', GLSL), fragmentShader: o.fragmentShader.replace('//GLSL', '#define PIXELS\n' + (RING.on ? '#define RINGS\n' : '') + GLSL) });
export const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
// the same for thin see-through layers: the colour itself is developed first and thinned out afterwards, so stacked smoke does not glow
export const THIN = '\n{float A=gl_FragColor.a>0.?gl_FragColor.a:1.;gl_FragColor.rgb/=A;' + OUT + 'gl_FragColor.rgb*=A;}\n';

// Our own film curve: soft shoulder, deep but coloured shadows. Used on screen and in the headset.
export const FILM = /* glsl */`vec3 filmic(vec3 x){x=max(vec3(0.),x);x=mat3(.842,.0423,.0423,.0784,.8787,.0784,.0792,.0791,.8791)*x;x=clamp((log2(max(x,vec3(1e-6)))+12.47393)/16.5,0.,1.);vec3 x2=x*x,x4=x2*x2;x=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;float l=dot(x,vec3(.2126,.7152,.0722));x=l+(pow(max(x,vec3(0.)),vec3(1.5))*1.12-l)*1.02;//TOE
x=mat3(1.1969,-.0529,-.0529,-.098,1.1519,-.098,-.099,-.099,1.1511)*x;return pow(clamp(x,0.,1.),vec3(2.2));}`;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `uniform float uToe;\n${FILM.replace('//TOE', 'x*=1.+uToe*.9*pow(1.-clamp(x.g,0.,1.),6.);')}\nvec3 CustomToneMapping( vec3 color ) { return filmic( color * toneMappingExposure ); }`);

// ---- files ----
let done = 0, total = 0; export const progress = { cb: null }; const tick = () => progress.cb?.(++done, total);
const JPG = new Set(['grass', 'gravel', 'litter', 'palmbark', 'rock', 'sail', 'sand', 'seabed', 'trail']); export const colour = (n) => `tex/${n}_c.${JPG.has(n) ? 'jpg' : 'webp'}`;
export async function bitmap(url) { total++; const r = await fetch(new URL(`../${url}`, import.meta.url)); if (!r.ok) throw new Error(`Could not load ${url}`); const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); tick(); return b; }
export function pixels(b, w = b.width, h = b.height, flip = false) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); x.imageSmoothingQuality = 'high'; if (flip) { x.translate(0, h); x.scale(1, -1); } x.drawImage(b, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; }
// give see-through pixels the colour of their nearest solid neighbours, so cut-out edges stay clean
function bleed(p, n) {
  const L = [[n, new Float32Array(n * n * 4)]]; for (let i = 0; i < n * n; i++) { const a = p[i * 4 + 3] / 255; for (let k = 0; k < 3; k++) L[0][1][i * 4 + k] = p[i * 4 + k] * a; L[0][1][i * 4 + 3] = a; }
  for (let s = n >> 1; s >= 1; s >>= 1) { const [m, a] = L[L.length - 1], b = new Float32Array(s * s * 4); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) for (let k = 0; k < 4; k++) { const q = (y * 2 * m + x * 2) * 4 + k; b[(y * s + x) * 4 + k] = a[q] + a[q + 4] + a[q + m * 4] + a[q + m * 4 + 4]; } L.push([s, b]); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, a = p[i + 3] / 255; if (a > 0.9) continue; let l = 1; while (l < L.length - 1 && L[l][1][((y >> l) * L[l][0] + (x >> l)) * 4 + 3] < 0.6) l++; const [m, b] = L[l], q = ((y >> l) * m + (x >> l)) * 4, w = b[q + 3] || 1, t = a < 0.35 ? 0 : (a - 0.35) / 0.55; for (let k = 0; k < 3; k++) p[i + k] = p[i + k] * t + b[q + k] / w * (1 - t); }
}
export async function texture(url, o = {}) { const b = await bitmap(url), wide = o.size && o.size * (o.wide || 1), px = pixels(b, wide, o.size, o.flip); if (o.bleed) bleed(px, o.size); const t = new THREE.DataTexture(new Uint8Array(px.buffer), wide || b.width, o.size || b.height, THREE.RGBAFormat); t.flipY = false; t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = o.aniso || 4; if (o.srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; b.close(); return t; }
// a stack of tiling materials: colour + height in one array, normal + height in the other
// how rough each kind of ground is, and what makes it so: r on the whole, h by how much more the hollows are than what stands proud, l by how much less the bright spots are, s glitter: grains that face the light
const ROUGH = { grass: { r: 0.68, h: 0.3, l: 0.5 }, jungle: { r: 0.66, h: 0.4, l: 0.55 }, trail: { r: 0.88, h: 0.2, l: 0.1 }, rock: { r: 0.72, h: 0.35, l: 0.25 }, seabed: { r: 0.72, h: 0.3, l: 0.2 }, sand: { r: 0.86, h: 0.16, l: 0.2, s: 0.004 }, litter: { r: 0.62, h: 0.45, l: 0.45 }, snow: { r: 0.62, h: 0.2, l: 0, s: 0.006 }, redrock: { r: 0.8, h: 0.3, l: 0.15 }, gravel: { r: 0.66, h: 0.5, l: 0.2 } };
/** a roughness map made from a ground's own height and colour, 0 to 255 */
function roughness(name, p, r, n) { const R = ROUGH[name] || { r: 0.8, h: 0.2, l: 0.2 }; let m = 0, c = 0; for (let k = 0; k < n; k += 148, c++) m += p[k] * 0.3 + p[k + 1] * 0.6 + p[k + 2] * 0.1; m /= c; let q = 7; for (let k = 0; k < n; k += 4) { let v = R.r + (0.5 - r[k + 2] / 255) * R.h - (p[k] * 0.3 + p[k + 1] * 0.6 + p[k + 2] * 0.1 - m) / 255 * R.l; if (R.s) { q = (q * 1103515245 + 12345) & 0x7fffffff; if (q < R.s * 0x7fffffff) v = 0.28; } r[k + 3] = v < 0.16 ? 41 : v > 1 ? 255 : v * 255; } }
export async function stack(names, size, aniso) {
  const n = size * size * 4, C = new Uint8Array(n * names.length), N = new Uint8Array(n * names.length), avg = [];
  await Promise.all(names.map(async (q, i) => { const [a, b] = await Promise.all([bitmap(colour(q)), bitmap(`tex/${q}_n.jpg`)]), p = pixels(a, size, size), r = pixels(b, size, size); for (let k = 0; k < n; k += 4) p[k + 3] = r[k + 2]; roughness(q, p, r, n); C.set(p, i * n); N.set(r, i * n); a.close(); b.close(); const m = [0, 0, 0]; let c = 0; for (let k = 0; k < n; k += 148, c++) for (let e = 0; e < 3; e++) m[e] += (p[k + e] / 255) ** 2.2; avg[i] = m.map((v) => v / c); }));
  const out = [C, N].map((d, i) => { const t = new THREE.DataArrayTexture(d, size, size, names.length); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (!i) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }); out.avg = avg; return out;
}
