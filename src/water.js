// The sea, rivers, lakes and falls. On a screen the water is drawn after everything else, so it can bend the picture of what lies under it
// and mirror what stands above it. In a headset (and on the light setting) it is a thinner sheet with shine and foam laid over the seabed.
import * as THREE from 'three';
import { U, raw, texture, OUT } from './core.js';
import { TILE, key } from './gen.js';
import { rng, clamp, smooth } from './util.js';
const PRE = { transparent: true, depthWrite: false, side: 2, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, SOLID = { side: 2, blending: THREE.NoBlending };
const HAZE = 'vec3 veil(vec3 c,float a,vec3 p){return air(c,p)-air(vec3(0.),p)*(1.-a);}';
// The thin sheet lies over a picture that is already squeezed for the display, where light no longer adds up. So work out
// how the bed below would look with the water and without, and lay on just the difference. est: the light from the bed
const LAY = `void layOn(vec3 c,float a,vec3 est){
#ifdef TONE_MAPPING
 vec3 T=linearToOutputTexel(vec4(toneMapping(c+est*(1.-a)),1.)).rgb,D=linearToOutputTexel(vec4(toneMapping(est),1.)).rgb;gl_FragColor=vec4(max(T-D*(1.-a),0.),a);
#else
 gl_FragColor=vec4(c,a);
#endif
}\n`;
// the swell: length in metres, height, heading in degrees
const WAVES = [[46, 0.15, 10], [29, 0.115, -28], [19, 0.085, 35], [12.5, 0.06, -8], [8.1, 0.04, 52], [5.3, 0.026, -47], [3.4, 0.016, 20], [2.2, 0.0095, -75]].map(([l, a, d]) => ({ l, a, k: 6.2831853 / l, w: Math.sqrt(9.81 * 6.2831853 / l), x: Math.cos(d * 0.0174533), z: Math.sin(d * 0.0174533) }));
const SWELL = /* glsl */`uniform vec4 uWv[8];uniform vec2 uSea;uniform sampler2D tF;
// foot: how much sea one sample covers, so waves too small to show turn into shimmer instead
vec3 swell(vec2 x,float dep,float foot,out vec2 sl,out vec2 cr,out float lost){vec3 o=vec3(0.);sl=cr=vec2(0.);lost=0.;for(int i=0;i<8;i++){vec4 w=uWv[i];float L=6.2831853/w.z,a=w.w*uSea.x*smoothstep(0.,L*.16,dep),f=smoothstep(L*.5,L*.16,foot),th=w.z*dot(w.xy,x)-sqrt(9.81*w.z)*uTime+float(i)*1.7,s=sin(th),c=cos(th);lost+=w.z*w.z*a*a*.5*(1.-f);a*=f;o.y+=a*s;o.xz+=w.xy*uSea.y*a*c;sl-=w.xy*w.z*a*c;cr+=uSea.y*w.z*a*vec2(s,sin(th+1.1));}return o;}
// waves that roll in and break. x: height, y: time since the crest passed (0 to 1), z: strength of this stretch, w: how near the front
vec4 surf(vec2 p,float dep){float n=textureLod(tNoise,p*.0063,4.6).r,m=textureLod(tNoise,p*.017+.3,5.).g;float ph=dep*.7+uTime*.19+n*2.1+m*.32,w=fract(ph),id=floor(ph+.5);float run=smoothstep(.34,.6,textureLod(tNoise,p*.0125+id*.37,3.5).g);float front=smoothstep(.9,1.,w),back=exp(-w*6.)*smoothstep(.5,.3,w);float h=max(front*front,back)*smoothstep(4.2,1.5,dep)*smoothstep(.0,.85,dep)*(.34+.3*run)*(.55+uWind*.7)*smoothstep(-.25,.55,uWind);return vec4(h,w,run,smoothstep(.93,1.,w));}
// the thin sheet that runs up the beach and slides back
float wash(vec2 p,float dep){return (.1+.13*sin(uTime*.55+textureLod(tNoise,p*.0111,0.).r*9.))*smoothstep(.9,.05,dep)*texture2D(tBiome,mapUv(p)).g;}
`;
const WN = 'uniform sampler2D tW;vec2 wn(vec2 p){return texture2D(tW,p).xy*2.-1.;}\n';
// reading the picture already drawn: what is under the surface, what a mirror would show, and the mist in front
const SEEN = /* glsl */`uniform sampler2D tCol,tVol;uniform highp sampler2D tDep;uniform vec2 uRes;uniform mat4 projectionMatrix;uniform float uSsr;uniform vec3 uBed;
float lin(float z){return projectionMatrix[3][2]/(z*2.-1.+projectionMatrix[2][2]);}
vec4 mirror(vec3 P,vec3 R,float d){if(uSsr<.5)return vec4(0.);mat4 M=projectionMatrix*viewMatrix;float s=.25+d*.012,g=dither(gl_FragCoord.xy+17.);s*=1.+g*.4;float l0=0.;vec2 u=vec2(0.);for(int i=0;i<26;i++){vec4 h=M*vec4(P+R*s,1.);if(h.w<.1)break;u=h.xy/h.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float z=textureLod(tDep,u,0.).r,q=lin(z);if(h.w>q&&h.w-q<1.2+s*.3){float a=l0,b=s;for(int k=0;k<5;k++){float m=(a+b)*.5;h=M*vec4(P+R*m,1.);vec2 v=h.xy/h.w*.5+.5;if(h.w>lin(textureLod(tDep,v,0.).r)){b=m;u=v;}else a=m;}
 vec2 e=smoothstep(vec2(0.),vec2(.07),u)*smoothstep(vec2(1.),vec2(.93),u);return vec4(min(textureLod(tCol,u,0.).rgb,vec3(18.)),e.x*e.y);}l0=s;s*=1.24;}return vec4(0.);}
// what lies under the surface here, bent by it. w: metres of water looked through
vec4 below(vec3 P,vec3 N,float d,vec2 uv,float still){float D=1./gl_FragCoord.w;vec3 vn=mat3(viewMatrix)*vec3(N.x,0.,N.z);float t0=max(0.,lin(texture2D(tDep,uv).r)-D);vec2 o=vn.xy*vec2(uRes.y/uRes.x,1.)*min(t0*.55,.5)*still/(1.+D*.22);vec2 u=clamp(uv+o,.002,.998);float q=lin(textureLod(tDep,u,0.).r);if(q<D){u=uv;q=D+t0;}return vec4(textureLod(tCol,u,0.).rgb,max(0.,(q-D)/D*d));}
vec3 mist(vec3 c,vec2 uv){vec4 v=texture2D(tVol,uv);return c*v.a+v.rgb;}
float sheen(vec3 N,vec3 V,float nv,float s2){vec3 H=normalize(V+uLit);float a=s2*2.+.0007,nh=saturate(dot(N,H)),k=nh*nh*(a-1.)+1.;return min(a/(3.1416*k*k)*(.02+.98*pow(1.-saturate(dot(V,H)),5.))*.25/max(nv,.12),26.);}
float fres(float nv,float s2){float s=sqrt(s2);return .02+.98*pow(1.-nv,5.*exp(-2.69*s))/(1.+22.7*pow(s,1.5));}
`;
// when a mirrored ray leaves the picture: the lie of the land and the height of the trees along it
// (coloured from the map of the whole country: a Mac allows 16 pictures in one shader, and the sea reads 15 as it is)
const LAND = /* glsl */`vec3 echo(vec3 P,vec3 R,vec3 sk,float d,int N){float s=2.+dither(gl_FragCoord.xy)*2.;vec3 q;float cov=0.;for(int i=0;i<24;i++){if(i>=N)break;q=P+R*s;if(!inWin(q.xz))break;vec4 c=texture2D(tCover,mapUv(q.xz));float g=landAt(q.xz);float top=g+c.b*46.*smoothstep(.1,.45,c.r);if(q.y<top&&g>P.y-.3){cov=step(g,q.y);vec2 fu=farUv(q.xz);vec4 Z=texture2D(tFarA,fu);vec3 gn=vec3(texture2D(tFarN,fu).rg*2.-1.,0.).xzy;gn.y=sqrt(max(0.,1.-dot(gn.xz,gn.xz)));vec3 a=mix(vec3(.26,.24,.2),vec3(.09,.13,.04),smoothstep(.6,.82,gn.y));a=mix(a,vec3(.6,.52,.4),max(Z.z,smoothstep(3.4,1.7,g)*(1.-Z.w)));a=mix(a,vec3(.75,.8,.86),max(Z.w,smoothstep(120.,165.,g)));a=mix(a,vec3(.05,.085,.03),max(Z.x,cov));float l=texture2D(tShade,mapUv(q.xz)).r;vec3 o=a*.3183*(uSunCol*(1.-uStorm*.93)*saturate(dot(gn,uLit))*l+ambient(gn));return air(o,q);}s*=N>16?1.17:1.3;s+=.5;}
 // past the ground that is really here, the far hills
 if(uUnder<.5){s=max(s,60.);float k=0.,bh=0.;vec3 b=P;for(int i=0;i<9;i++){q=P+R*s;if(q.y>260.)break;float h=farH(q.xz),m=h>1.?saturate((h-q.y)/(s*.05+1.)+.5):0.;if(m>k){k=m;b=q;bh=h;if(k>.99)break;}s*=1.5;}if(k>0.){q=b;float h=bh;vec4 f=texture2D(tFarN,farUv(q.xz));vec4 A=texture2D(tFarA,farUv(q.xz));vec3 a=mix(vec3(.05,.075,.028),vec3(.3,.22,.14),A.z);a=mix(a,vec3(.7,.77,.85),max(A.w,smoothstep(120.,165.,h)));vec3 n=vec3(f.r*2.-1.,.7,f.g*2.-1.);sk=mix(sk,air(a*.3183*(uSunCol*(1.-uStorm*.93)*saturate(dot(normalize(n),uLit))*.85+uSkyA*.8),q),k);}}
 return sk;}
`;
export class Water {
  constructor(scene, land, q) { this.scene = scene; this.land = land; this.q = q; this.t = { value: null }; this.f = { value: null }; this.sea_ = { value: new THREE.Vector2(1, 2.6) }; this.ssr = { value: 1 }; this.deep = false;
    this.u = { uBed: { value: new THREE.Vector3(0.3, 0.27, 0.21) }, tW: this.t, tF: this.f, uSea: this.sea_, uSsr: this.ssr, uWv: { value: WAVES.map((w) => new THREE.Vector4(w.x, w.z, w.k, w.a)) }, tCol: U.tCol, tDep: U.tDep, tVol: U.tVol, uRes: U.uRes }; }
  async load() { [this.t.value, this.f.value] = await Promise.all([texture('tex/water_n.jpg', { aniso: this.q.aniso, size: 512 }), texture('tex/foam.webp', { aniso: this.q.aniso, size: this.q.low ? 512 : 1024 })]); }
  /** How high the sea stands here right now, above its resting level. */
  swell(x, z) { const h = this.land.height(x, z); if (h > -0.05) return 0; const t = U.uTime.value, A = this.sea_.value.x, Q = this.sea_.value.y; let qx = x, qz = z, y = 0; for (let n = 0; n < 3; n++) { let dx = 0, dz = 0; y = 0; WAVES.forEach((w, i) => { const th = w.k * (w.x * qx + w.z * qz) - w.w * t + i * 1.7, a = w.a * A * smooth(0, w.l * 0.16, -h); y += a * Math.sin(th); const c = Q * a * Math.cos(th); dx += w.x * c; dz += w.z * c; }); qx = x - dx; qz = z - dz; } return y; }
  /** wind and weather set the size of the sea. calm: 0 to 1, small waves for the headset */
  weather(wind, storm, calm) { const a = (0.42 + wind * 0.95) * (1 + storm * 0.6) * (calm ? 0.3 : 1); this.sea_.value.set(a, Math.min(2.6, 0.72 / (0.222 * a))); }
  /** deep: draw as a second pass that can read the picture underneath */
  mode(deep) { if (this.deep === deep) return; this.deep = deep; this.obj.material = this.mats[deep ? 1 : 0]; this.fm = this.fms[deep ? 1 : 0]; this.poolM.material = this.fm; for (const m of this.tiles.values()) m.material = this.fm; }
  sea(hi) {
    return raw({ ...(hi ? SOLID : PRE), uniforms: this.u, vertexShader: /* glsl */`varying vec3 vP;varying vec2 vX;varying float vW;
//GLSL
${SWELL}
void main(){vec3 p=vec3(position.x,0.,position.z)+vec3(floor(uCam.x/4.)*4.,0.,floor(uCam.z/4.)*4.);float d=length(p.xz-uCam.xz);float g=d<119.?mix(landAt(p.xz),farH(p.xz),smoothstep(88.,112.,d)):farH(p.xz);float dep=max(0.,-g);vec2 sl,cr;float lost;vec3 o=swell(p.xz,dep,length(position.xz)*${hi ? '.036' : '.07'},sl,cr,lost);vX=p.xz;p+=o;if(d<119.&&dep<4.5&&g<1.2){p.y+=surf(vX,dep).x+wash(vX,dep);}vW=o.y;vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: /* glsl */`varying vec3 vP;varying vec2 vX;varying float vW;
//GLSL
${WN}${SWELL}${LAND}${hi ? SEEN : 'uniform vec3 uBed;\n'}${HAZE}${hi ? '' : LAY}
void main(){vec3 V=cameraPosition-vP;float d=length(V);V/=d;vec2 p=vX;float t=uTime;float hd=length(vP.xz-uCam.xz);float g=hd<119.?mix(landAt(vP.xz),farH(vP.xz),smoothstep(88.,112.,hd)):farH(vP.xz);float dep=max(0.,-g),col=max(0.,vP.y-g);if(g>vP.y+.4)discard;
 float foot=max(length(dFdx(p)),length(dFdy(p)));vec2 sl,cr;float lost;swell(p,dep,foot,sl,cr,lost);vec4 sf=vec4(0.);float mv=smoothstep(119.,100.,hd);if(dep<4.5&&hd<119.){sf=surf(p,dep);float e=.35;float hx=surf(p+vec2(e,0.),max(0.,-landAt(p+vec2(e,0.)))).x,hz=surf(p+vec2(0.,e),max(0.,-landAt(p+vec2(0.,e)))).x;sl-=clamp(vec2(hx-sf.x,hz-sf.x)/e,-.9,.9)*mv;}
 float gale=.45+uWind*1.1;vec2 n=wn(p*.24+t*vec2(.033,.018))*.5+wn(p.yx*.095-t*vec2(.013,.02))*.6+wn(p*.71+t*vec2(-.05,.06))*.42;n+=wn(p*.031+t*vec2(.004,-.003))*.55*smoothstep(1.,8.,dep);n*=.145*gale*mix(.45,1.,smoothstep(.2,6.,dep));float s2=lost+.0005+.011*gale*smoothstep(.05,2.2,foot)*smoothstep(0.,4.,dep);
 if(uUnder>.5)n=n*2.2+wn(p*1.3+t*vec2(.07,-.06))*.16;if(uRain>.05&&uUnder<.5&&d<34.)n+=rings(p)*vec2(1.,-1.)*.5*smoothstep(34.,8.,d);vec3 N=normalize(vec3(sl.x+n.x,1.-cr.x*.5,sl.y-n.y));float sv=sunVis(vec3(p.x,.02,p.y));vec3 S=uSunCol*(1.-uStorm*.93)*sv;vec3 c;float a=1.;
 if(uUnder>.5){vec3 I=-V;vec3 r=refract(I,-N,1.33);float F=1.;vec3 up=vec3(0.);if(dot(r,r)>.01){float ct=saturate(dot(r,N));F=.02+.98*pow(1.-ct,5.);up=skyRef(normalize(vec3(r.x,max(r.y,.03),r.z)))*1.05;up+=uSunCol*(1.-uStorm*.93)*(pow(saturate(dot(r,uLit)),260.)*7.+pow(saturate(dot(r,uLit)),16.)*.35);}
  vec3 dn=seaGlow()*(.9+.5*saturate(n.x*6.+.3));c=mix(up,dn,F);float fo=smoothstep(.5,.0,dep);c=mix(c,vec3(.8,.9,.95)*(S*.25+uSkyA*.4),fo*.5);gl_FragColor=vec4(aerial(c,vec3(vP.x,min(vP.y,-.001),vP.z)),${hi ? '1./gl_FragCoord.w+16.' : '1.'});${OUT} return;}
 float nv=dot(N,V);if(nv<.04){N=normalize(N+V*(.08-nv));nv=max(dot(N,V),.02);}float sg=sqrt(s2);
 float F=${hi ? 'fres(nv,s2)' : '.02+.98*pow(1.-nv,5.)/(1.+22.7*pow(sg,1.5))'};vec3 R=reflect(-V,N);R.y=abs(R.y)+sg*1.15*(1.-V.y)+.004;R=normalize(R);vec3 sk=skyRef(R);
 float film=smoothstep(0.,.05,col);F*=film;
 ${hi ? `vec2 uv=gl_FragCoord.xy/uRes;if(F>.03){vec4 m=mirror(vP+vec3(0.,.03,0.),R,d);if(m.a<.98&&hd<119.)sk=echo(vP,R,sk,d,14);sk=mix(sk,m.rgb,m.a);}
 vec4 u=below(vP,N,d,uv,1.);vec3 body=seaGlow()*sv0(sv);float w=u.w;vec3 tr=exp(-SEA_ABS*w*.8);float ry=sqrt(1.-(1.-V.y*V.y)*.565);vec3 bed=mix(uBed,uBed*vec3(.62,.74,.5),smoothstep(.35,.7,texture2D(tNoise,p*.0077).r))*.3183*(S*max(uLit.y,.05)+uSkyA);vec3 far_=bed*exp(-SEA_ABS*(dep/ry+dep*.9))+body*(1.-exp(-SEA_ABS*.8*dep/ry));float out_=smoothstep(92.,111.,hd);if(u.w>600.)u.rgb=vec3(0.);vec3 uc=mix(u.rgb+body*(1.-tr),far_,out_);
 // the swell lights up from behind just before it breaks
 float back=pow(saturate(dot(V,-normalize(uLit*vec3(1.,.15,1.)))*.5+.5),4.);uc+=vec3(.03,.2,.17)*S*(smoothstep(.02,.5,vW)*.045+smoothstep(.05,.4,sf.x)*.13)*back*(1.-nv*.5)*film;
 // stirred up water is full of air and pale
 uc=mix(uc,vec3(.2,.46,.42)*.3183*(S*.8+uSkyA),saturate((max(sf.w*smoothstep(1.9,1.,dep),(1.-smoothstep(.0,.8,sf.y))*smoothstep(2.4,.9,dep)*.6))*sf.z*mv)*.5*smoothstep(.03,.42,col));
 c=mix(uc,sk,F)+S*sheen(N,V,nv,s2)*film;` : `if(hd<119.)sk=echo(vP,R,sk,d,${this.q.low ? 0 : 16});c=sk*F;a=F;vec3 H=normalize(V+uLit);c+=S*pow(saturate(dot(N,H)),mix(900.,260.,smoothstep(10.,400.,d)))*1.8*(.3+F)*film;vec3 body=seaGlow()*mix(.55,1.,sv);float ry=sqrt(1.-(1.-V.y*V.y)*.565);vec3 in_=body*(1.-exp(-SEA_ABS*.8*dep/ry));c+=in_*(1.-F)*film;vec3 bed=mix(uBed,uBed*vec3(.62,.74,.5),smoothstep(.35,.7,texture2D(tNoise,p*.0077).r))*.3183*(S*max(uLit.y,.05)+uSkyA);float out_=smoothstep(72.,101.,hd+dep*sqrt(1.-V.y*V.y)/max(V.y,.02));c=mix(c,mix(bed*exp(-SEA_ABS*(dep/ry+dep*.9))+in_,sk,F),out_);a=mix(a,1.,out_);`}
 // foam: the roller, the net of bubbles it leaves behind, the edge of the sheet on the sand, and white horses out at sea
 vec2 q=p+n*1.4;vec3 f1=texture2D(tF,q*.115+t*vec2(.004,-.003)).rgb,f2=texture2D(tF,q.yx*.34-t*vec2(.006,.004)+.37).rgb;float lace=mix(f1.r,f2.r,.38),fine=mix(f1.b,f2.b,.6);float nr=smoothstep(16.,3.,d),em=0.;if(nr>0.){vec3 f3=texture2D(tF,q*1.05+t*vec2(.011,-.008)).rgb,f4=texture2D(tF,q.yx*2.7-t*vec2(.013,.01)).rgb;lace=mix(lace,lace*.62+(f3.r*.6+f4.r*.4)*.42,nr);fine=mix(fine,fine*.35+(f3.b*.5+f4.b*.5)*.72,nr);em=(f3.b-texture2D(tF,(q+uLit.xz*.05)*1.05+t*vec2(.011,-.008)).b+(f3.r-texture2D(tF,(q+uLit.xz*.09)*1.05+t*vec2(.011,-.008)).r)*.6)*nr;}
 float shoal=smoothstep(2.9,1.1,dep)*mv,age=sf.y;float roll=sf.w*smoothstep(1.9,1.,dep)*sf.z,trail=(1.-smoothstep(.0,.62,age))*smoothstep(2.1,.9,dep)*mix(.45,1.,sf.z);float cover=max(roll*.8,trail*.46)*shoal;cover=max(cover,.17*f1.g*smoothstep(3.2,.8,dep)*mv);
 cover=max(cover,smoothstep(.15,.02,col)*(.46+.26*sin(t*.55+texture2D(tNoise,p*.0111).r*9.+1.2))*mv);if(mv<1.){vec4 fn=texture2D(tFarN,farUv(p));vec2 g2=fn.rg*2.-1.;cover=max(cover,smoothstep(9.,2.,dep/clamp(length(g2),.012,.5))*(1.-mv)*(.35+.65*smoothstep(.3,.62,texture2D(tNoise,p*.009+t*.004).g))*(1.-fn.b));}
 float cap=smoothstep(.27,.5,max(cr.x,cr.y*.8)+(f1.g-.5)*.16)*smoothstep(.45,1.05,uWind)*smoothstep(2.,7.,dep);cover=max(cover,cap*.62);
 float fo=smoothstep(1.-cover,1.-cover+.3,lace)*step(.004,cover)*(.62+.5*fine);fo=max(fo,roll*smoothstep(.2,.7,fine)*.95);fo=min(fo,1.)*mix(1.,.5+.55*fine,nr);fo*=mix(1.,smoothstep(0.,.016,col-.02*(1.-lace)*(1.-lace)),mv);
 vec3 fc=vec3(.84,.88,.89)*.3183*(S*(.4+.62*saturate(dot(N,uLit)))+uSkyA*.92)*mix(.66+.5*fine,(.34+.86*fine)*clamp(1.+em*2.4,.45,1.5),nr);c=mix(c,fc,fo);a=max(a,fo);
 ${hi ? 'c=mist(air(c,vec3(vP.x,.01,vP.z)),uv);gl_FragColor=vec4(c,1./gl_FragCoord.w+16.);' : 'layOn(veil(c,a,vec3(vP.x,.01,vP.z)),a,air(bed*exp(-SEA_ABS*(dep/ry+dep*.9)),vec3(vP.x,.01,vP.z)));'}${hi ? OUT : ''}}`.replace('sv0(sv)', 'mix(.55,1.,sv)') });
  }
  fresh(hi) {
    return raw({ ...(hi ? SOLID : PRE), uniforms: this.u, vertexShader: 'attribute vec2 fl;varying vec3 vP;varying vec2 vF;\n//GLSL\nvoid main(){vF=fl;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
      fragmentShader: /* glsl */`varying vec3 vP;varying vec2 vF;uniform sampler2D tF;
//GLSL
${WN}${LAND}${hi ? SEEN : ''}${HAZE}${hi ? '' : LAY}
void main(){EDGE(vP)vec3 V=cameraPosition-vP;float d=length(V);V/=d;vec2 p=vP.xz;float dep=vP.y-landAt(p);if(dep<-.02)discard;dep=max(dep,0.);float sp=length(vF);float k0=fract(uTime*.45),k1=fract(uTime*.45+.5);vec2 f=vF*3.4;
 vec2 A=wn(p*.55-f*k0*.55+uTime*.02)+wn(p*1.3-f*k0*1.3)*.5,B=wn(p*.55-f*k1*.55+uTime*.02+.4)+wn(p*1.3-f*k1*1.3+.4)*.5;float bl=abs(k0*2.-1.);vec2 n=mix(A,B,bl)*(.03+uWind*.03+sp*.17);n+=wn(p*.13+uTime*vec2(.01,.006))*.03;
 vec2 q=p-vec2(-14.9,-25.9);float rd=length(q);n+=normalize(q+1e-4)*sin(rd*5.5-uTime*6.)*.09*exp(-rd*.22);vec3 N=normalize(vec3(n.x,1.,-n.y));float nv=dot(N,V);if(nv<.04){N=normalize(N+V*(.08-nv));nv=max(dot(N,V),.02);}
 float sv=sunVis(vP+vec3(0.,.05,0.));vec3 S=uSunCol*(1.-uStorm*.93)*sv;float F=.02+.98*pow(1.-nv,5.);vec3 R=reflect(-V,N);R.y=abs(R.y)+.01;R=normalize(R);vec3 sk=skyRef(R)*mix(vec3(1.),skyOpen(vP+vec3(0.,.3,0.)),.5);float e=smoothstep(0.,.05,dep);vec3 c;float a=1.;
 ${hi ? `vec2 uv=gl_FragCoord.xy/uRes;F*=e;if(F>.02){vec4 m=mirror(vP+vec3(0.,.02,0.),R,d);if(m.a<.98)sk=echo(vP,R,sk,d,16);sk=mix(sk,m.rgb,m.a);}
 vec4 u=below(vP,N,d,uv,1.);vec3 body=vec3(.022,.15,.115)*(S*saturate(uLit.y+.12)*.42+uSkyA*.36);vec3 tr=exp(-vec3(.62,.2,.27)*(u.w+dep*.6));c=mix(u.rgb*tr+body*(1.-tr),sk,F)+S*sheen(N,V,nv,.0012+sp*.004)*e;` : `sk=echo(vP,R,sk*.9,d,${this.q.low ? 0 : 24});float path=dep/max(.25,V.y+.12);vec3 tr=exp(-vec3(.75,.2,.27)*path);vec3 body=vec3(.02,.17,.13)*(S*saturate(uLit.y+.12)*.42+uSkyA*.36);float al=1.-dot(tr,vec3(.34,.4,.26));c=body*(1.-tr)*(1.-F)+sk*F;a=mix(al,1.,F);vec3 H=normalize(V+uLit);c+=S*pow(saturate(dot(N,H)),500.)*3.*(.3+F);`}
 // white water where it runs fast or shallow, and round the foot of the falls
 vec2 q0=p-f*k0*.9,q1=p-f*k1*.9+.4;vec3 f0=mix(texture2D(tF,q0*.3).rgb,texture2D(tF,q1*.3).rgb,bl),f1=mix(texture2D(tF,q0*.85+.3).rgb,texture2D(tF,q1*.85+.3).rgb,bl);float lace=mix(f0.r,f1.r,.42);sp=min(sp,1.6);float rapid=smoothstep(.5,1.5,sp),lip=smoothstep(.16,.02,dep);float cover=saturate(rapid*(.32+.5*f0.g)+lip*(.16+sp*.5)+exp(-rd*.42)*1.15+rapid*exp(-dep*3.)*.4);
 float fo=smoothstep(1.-cover,1.-cover+.22,lace)*step(.01,cover);vec3 fc=vec3(.84,.89,.9)*.3183*(S*.95+uSkyA*1.05)*(.75+.4*f1.b);c=mix(c,fc,fo);a=max(a,fo);
 ${hi ? 'gl_FragColor=vec4(mist(air(c,vP),uv),1./gl_FragCoord.w+16.);' : 'c*=e;a*=e;layOn(veil(c,a,vP),a,air(vec3(.2,.165,.115)*.3183*(S*max(uLit.y,.05)+uSkyA),vP));'}${hi ? OUT : ''}}` });
  }
  build(isle) {
    this.u.uBed.value.set(...this.land.stack.avg[4]);
    const add = (g, m, o = 1) => { const me = new THREE.Mesh(g, m); me.renderOrder = o; me.frustumCulled = false; me.layers.set(3); this.scene.add(me); return me; }, low = this.q.low;
    const g = new THREE.BufferGeometry(), p = [], I = [], A = low ? 128 : 256, R = [0]; let r = 0.6; while (r < 6400) { R.push(r); r *= low ? 1.075 : 1.036; r += low ? 0.1 : 0.06; } R.forEach((q) => { for (let i = 0; i < A; i++) { const a = i / A * 6.28318; p.push(Math.cos(a) * q, 0, Math.sin(a) * q); } }); for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < A; i++) { const a = j * A + i, b = j * A + (i + 1) % A; I.push(a, b, a + A, b, b + A, a + A); } this.mats = low ? [this.sea(false)] : [this.sea(false), this.sea(true)]; this.fms = low ? [this.fresh(false)] : [this.fresh(false), this.fresh(true)]; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(I); this.obj = add(g, this.mats[0]);
    // pool and stream: the map's own water, with the direction it runs in
    const W = this.reach({ p: [...isle.water.p], i: [...isle.water.i] }), f = new THREE.BufferGeometry(), n = W.p.length / 3, F = new Float32Array(n * 2), C = new Float32Array(n); f.setAttribute('position', new THREE.Float32BufferAttribute(W.p, 3)); f.setIndex(W.i); const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); this.tri = []; for (let i = 0; i < W.i.length; i += 3) { const q = [W.i[i], W.i[i + 1], W.i[i + 2]]; a.fromArray(W.p, q[0] * 3); b.fromArray(W.p, q[1] * 3); c.fromArray(W.p, q[2] * 3); this.tri.push([a.x, a.z, a.y, b.x, b.z, b.y, c.x, c.z, c.y]); const u = b.clone().sub(a).cross(c.clone().sub(a)); if (u.y < 0) u.negate(); if (u.y < 1e-6) continue; const s = [u.x / u.y, u.z / u.y], l = Math.hypot(...s), k = l < 0.004 ? 0 : clamp(0.25 + l * 1.6) / l; for (const v of q) { F[v * 2] += s[0] * k; F[v * 2 + 1] += s[1] * k; C[v]++; } } for (let i = 0; i < n; i++) if (C[i]) { F[i * 2] /= C[i]; F[i * 2 + 1] /= C[i]; }
    f.setAttribute('fl', new THREE.BufferAttribute(F, 2)); this.fm = this.fms[0]; const keep = this.scene, H = keep.children.length; this.poolM = add(f, this.fm, 2); this.falls(); this.pool = keep.children.slice(H);  this.tiles = new Map(); this.land.on.free.push((i, j, k) => this.free(k));
  }
  // rivers and lakes of one tile: a sheet at the level of the water, cut off by the ground itself
  tile(ci, cj, k) {
    this.free(k); const L = this.land, G = L.gen, S = G.seg.get(key(ci, cj)), n = 16, d = TILE / n, x0 = ci * TILE, z0 = cj * TILE; if (Math.hypot(x0 + 18, z0 + 18) < 190) return; let any = S?.r.length > 0; if (!any) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]]) if (G.lake(x0 + a * 35, z0 + b * 35) > -90) any = true; if (!any) return;
    const lv = [], fl = [], p = [], F = [], I = [], id = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = x0 + i * d, z = z0 + j * d; let l = G.lake(x, z), fx = 0, fz = 0, best = 9; if (S) for (const r of S.r) { const ax = r[2] - r[0], az = r[3] - r[1], q = ax * ax + az * az || 1, t = clamp(((x - r[0]) * ax + (z - r[1]) * az) / q), e = Math.hypot(x - r[0] - ax * t, z - r[1] - az * t) - (r[6] + (r[7] - r[6]) * t) / 2, y = r[4] + (r[5] - r[4]) * t; if (e < best) { best = e; if (l < -90 || y > l - 0.3 || G.macro(x, z) > l + 0.4) { l = Math.max(y, 0.02); const m = Math.sqrt(q), g = clamp(0.3 + (r[4] - r[5]) / m * 9, 0.3, 1.6); fx = ax / m * g; fz = az / m * g; } } } lv.push(l); fl.push([fx, fz]); id.push(-1); }
    const N = n + 1, vert = (i, j) => { const a = j * N + i; if (id[a] < 0) { id[a] = p.length / 3; p.push(x0 + i * d, lv[a], z0 + j * d); F.push(...fl[a]); } return id[a]; }; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = [lv[j * N + i], lv[j * N + i + 1], lv[j * N + N + i], lv[j * N + N + i + 1]]; if (Math.min(...a) < -90) continue; const hi = Math.max(...a); if (L.height(x0 + (i + 0.5) * d, z0 + (j + 0.5) * d) > hi + 1.6) continue; const A = vert(i, j), B = vert(i + 1, j), C = vert(i, j + 1), D = vert(i + 1, j + 1); I.push(A, C, B, B, C, D); }
    if (!I.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('fl', new THREE.Float32BufferAttribute(F, 2)); g.setIndex(I); g.computeBoundingSphere(); const m = new THREE.Mesh(g, this.fm); m.renderOrder = 2; m.layers.set(3); this.scene.add(m); this.tiles.set(k, m);
  }
  // the pool's sheet as it was drawn stops short of its bank here and there: carry its rim on until it meets the ground
  reach(W) {
    const L = this.land, K = (v) => `${W.p[v * 3].toFixed(2)},${W.p[v * 3 + 1].toFixed(2)},${W.p[v * 3 + 2].toFixed(2)}`, E = new Map(), N = new Map();
    for (let i = 0; i < W.i.length; i += 3) for (let k = 0; k < 3; k++) { const a = W.i[i + k], b = W.i[i + (k + 1) % 3], c = W.i[i + (k + 2) % 3], A = K(a), B = K(b); if (A === B) continue; const id = A < B ? A + '|' + B : B + '|' + A; E.has(id) ? E.set(id, null) : E.set(id, [a, b, c]); }
    const P = (v, k) => W.p[v * 3 + k], T0 = W.i.slice(), within = (x, z, no) => { for (let i = 0; i < T0.length; i += 3) { if (i === no) continue; const [a, b, c] = [T0[i], T0[i + 1], T0[i + 2]], s = (u, v) => (P(v, 0) - P(u, 0)) * (z - P(u, 2)) - (P(v, 2) - P(u, 2)) * (x - P(u, 0)), p = s(a, b), q = s(b, c), r = s(c, a); if ((p >= 0 && q >= 0 && r >= 0) || (p <= 0 && q <= 0 && r <= 0)) return true; } return false; };
    // a true edge has no water on its far side
    const rim = [...E.values()].filter(Boolean).filter(([a, b, c]) => { let x = P(b, 2) - P(a, 2), z = P(a, 0) - P(b, 0); const l = Math.hypot(x, z); if (l < 1e-3) return false; if (x * (P(c, 0) - P(a, 0)) + z * (P(c, 2) - P(a, 2)) > 0) { x = -x; z = -z; } return ![0.25, 0.5, 0.75].some((t) => within(P(a, 0) + (P(b, 0) - P(a, 0)) * t + x / l * 0.06, P(a, 2) + (P(b, 2) - P(a, 2)) * t + z / l * 0.06, -1)); });
    for (const [a, b, c] of rim) { let x = P(b, 2) - P(a, 2), z = P(a, 0) - P(b, 0); const l = Math.hypot(x, z); if (l < 1e-3) continue; if (x * (P(c, 0) - P(a, 0)) + z * (P(c, 2) - P(a, 2)) > 0) { x = -x; z = -z; } for (const v of [a, b]) { const n = N.get(K(v)) || [0, 0]; n[0] += x / l; n[1] += z / l; N.set(K(v), n); } }
    const out = new Map(), far = (v) => { const k = K(v); if (!out.has(k)) { const n = N.get(k), x = P(v, 0), y = P(v, 1), z = P(v, 2), l = n && Math.hypot(...n); let to = -1; if (l > 0.2 && L.height(x, z) < y - 0.03) for (let t = 0.3; t < 4.6; t += 0.3) { const h = L.height(x + n[0] / l * t, z + n[1] / l * t); if (h < y - 1.6) break; if (h > y + 0.03) { to = t; break; } } if (to > 0) { to += 0.3; W.p.push(x + n[0] / l * to, y, z + n[1] / l * to); out.set(k, W.p.length / 3 - 1); } else out.set(k, v); } return out.get(k); };
    for (const [a, b] of rim) { const A = far(a), B = far(b); if (A !== a) W.i.push(a, b, A); if (B !== b) W.i.push(b, B, A); } return W;
  }
  near(on) { for (const m of this.pool) m.visible = on; }
  free(k) { const m = this.tiles.get(k); if (m) { this.scene.remove(m); m.geometry.dispose(); this.tiles.delete(k); } }
  // surface height of the pool or stream here, or null
  fresh_(x, z) { if (x < -35 || x > -4 || z < -31 || z > 37) { const l = this.land.water(x, z); return l > -90 ? l : null; } for (const [ax, az, ay, bx, bz, by, cx, cz, cy] of this.tri) { const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) continue; const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (u >= -0.001 && v >= -0.001 && u + v <= 1.001) return ay * u + by * v + cy * (1 - u - v); } return null; }
  /** Falling water that follows the map's own drop: over the lip, down a step, then free. */
  falls() {
    const P = [[28.75, -39.4], [28.65, -38], [28.45, -37.3], [27.1, -36.1], [25.1, -34.7], [23.4, -33.5], [21.9, -32.2], [21.25, -31.2], [20.95, -30.4], [20.6, -29.8], [19.8, -29.3], [18.35, -28.75], [16.6, -28.4], [14.8, -28.1], [13.1, -27.8], [11.4, -27.5], [9.8, -27.1], [8.2, -26.7], [6.6, -26.1]], K = P.length - 1, M = 18, L = this.land; let len = 0; const S = P.map((q, i) => (i ? (len += Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1])) : 0));
    for (const k of [0, 1, 2]) { const g = new THREE.BufferGeometry(), p = [], u = [], I = []; for (let j = 0; j <= K; j++) for (let i = 0; i <= M; i++) { const e = i / M - 0.5, wide = (2.9 + (j / K) * 1.25) * (1 - k * 0.2), x = -14.9 + e * wide + Math.sin(j * 1.1 + k) * 0.12, z = P[j][1] + k * 0.24 - Math.abs(e) * 0.5, y = P[j][0] + k * 0.1, air = j > 11; p.push(x, air ? y : Math.max(y, L.height(x, z) + 0.05 + k * 0.05), z); u.push(i / M, S[j] / len); } for (let j = 0; j < K; j++) for (let i = 0; i < M; i++) { const a = j * (M + 1) + i; I.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(I);
      const m = raw({ transparent: true, depthWrite: false, side: 2, uniforms: { uK: { value: k } }, vertexShader: 'varying vec2 vUv;varying vec3 vP;uniform float uK;\n//GLSL\nvoid main(){vUv=uv;vec3 q=position;q.x+=sin(uv.y*21.+uTime*2.3+uK*2.)*.05*uv.y;q.z+=sin(uv.y*13.-uTime*3.1+uK)*.05*uv.y;vP=q;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}', fragmentShader: `varying vec2 vUv;varying vec3 vP;uniform float uK;
//GLSL
void main(){float v=vUv.y;float f=pow(v,.72)*2.6;vec2 q=vec2(vUv.x*1.9+uK*.37,f*.8-uTime*(.62+uK*.14));float n=texture2D(tNoise,q*vec2(1.,.3)).r;float n2=texture2D(tNoise,q*vec2(3.9,.55)+.3).g;float n3=texture2D(tNoise,vec2(vUv.x*8.5+uK*.2,f*1.1-uTime*1.15)).r;float s=n*.46+n2*.36+n3*.34;float e=smoothstep(0.,.2,vUv.x+(n-.5)*.24)*smoothstep(1.,.8,vUv.x+(n2-.5)*.24);float a=smoothstep(.42,.72,s+v*.05)*e*mix(.97,.5,uK*.5);a=max(a,e*.5*step(uK,.5));a*=smoothstep(0.,.05,v)*smoothstep(1.,.965,v);float sv=sunVis(vP+vec3(0.,3.,1.));vec3 c=mix(vec3(.24,.42,.43),vec3(.93,.97,.98),smoothstep(.42,.76,s));vec3 S=uSunCol*(1.-uStorm*.93)*sv;vec3 V=normalize(cameraPosition-vP);vec3 o=c*.3183*(S*(.7+.5*pow(saturate(dot(V,-uLit)*.5+.5),3.))+uSkyA*1.2);gl_FragColor=vec4(aerial(o,vP),a);${OUT}}` }); const me = new THREE.Mesh(g, m); me.renderOrder = 3 + k; me.layers.set(4); this.scene.add(me); }
    // mist, thrown up where it lands and drifting off the step
    const n = 90, s = new THREE.InstancedBufferGeometry(), B = new Float32Array(n * 4), R = rng(8); for (let i = 0; i < B.length; i++) B[i] = R(); s.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); s.setIndex([0, 1, 2, 0, 2, 3]); s.setAttribute('b', new THREE.InstancedBufferAttribute(B, 4)); s.instanceCount = n;
    const m = raw({ transparent: true, depthWrite: false, vertexShader: `attribute vec4 b;varying vec2 q;varying float a;varying vec3 vP;
//GLSL
void main(){q=position.xy;float l=fract(uTime*(.14+b.y*.13)+b.x);a=sin(l*3.1416)*.105;bool hi=b.w>.84;vec3 c=hi?vec3(-14.9+(b.z-.5)*3.,20.6-l*3.,-29.4+l*1.6):vec3(-14.9+(b.z-.5)*4.6,6.6+l*(.8+b.w*3.6),-26.+(b.w-.4)*2.+l*3.2);float k=(.35+l*2.)*(.35+b.y*1.1)*(hi?.6:1.);vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),T=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vP=c+(R*q.x+T*q.y)*k;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, fragmentShader: `varying vec2 q;varying float a;varying vec3 vP;
//GLSL
void main(){float r=length(q);float n=texture2D(tNoise,q*.16+vP.xz*.21-vec2(0.,uTime*.05)).r,n2=texture2D(tNoise,q*.42+vP.xy*.3).g;float k=smoothstep(1.,.15,r+(n-.5)*1.1)*smoothstep(.28,.74,n*.6+n2*.4+.1*(1.-r))*a*1.5;gl_FragColor=vec4(vec3(.9,.95,1.)*.3183*(uSunCol*(1.-uStorm*.9)*.65*sunVis(vP)+uSkyA*1.2),k);${OUT}}` }); const me = new THREE.Mesh(s, m); me.renderOrder = 6; me.layers.set(4); me.frustumCulled = false; this.scene.add(me);
  }
}
