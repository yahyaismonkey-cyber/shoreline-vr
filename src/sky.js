// Air: sun and moon light scattered through a real atmosphere, clouds, stars and aurora.
import * as THREE from 'three';
import { U, raw, OUT, AMB } from './core.js';
import { Clouds } from './clouds.js';
import { clamp, smooth, lerp } from './util.js';
const BR = [5.8e-3, 13.5e-3, 33.1e-3], BM = 5e-3, BO = [0.65e-3, 1.88e-3, 0.085e-3], RG = 6360, RT = 6440;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// ---- the same scattering in JavaScript, for the light itself ----
const hit = (r, mu, R) => -r * mu + Math.sqrt(Math.max(0, r * r * (mu * mu - 1) + R * R));
function depth(r, mu) { if (mu < -0.12) return [1e3, 1e3, 1e3]; const L = hit(r, mu, RT); let a = 0, m = 0, o = 0; const n = 24; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * L, h = Math.max(0, Math.sqrt(r * r + t * t + 2 * r * mu * t) - RG); a += Math.exp(-h / 8); m += Math.exp(-h / 1.2); o += Math.max(0, 1 - Math.abs(h - 25) / 15); } const k = L / n; return [0, 1, 2].map((i) => BR[i] * a * k + BM * 1.1 * m * k + BO[i] * o * k); }
export const sunTint = (y) => depth(RG + 0.05, y).map((d) => Math.exp(-d));
const LUT = /* glsl */`
varying vec2 vUv;uniform vec3 uL,uM;uniform float uMoon;
const vec3 BR=vec3(5.8e-3,13.5e-3,33.1e-3),BO=vec3(.65e-3,1.88e-3,.085e-3);const float BM=5e-3,RG=6360.,RT=6440.;
float ex(float r,float mu,float R){return -r*mu+sqrt(max(0.,r*r*(mu*mu-1.)+R*R));}
vec3 od(float r,float mu){float L=ex(r,mu,RT);vec3 s=vec3(0.);for(int i=0;i<10;i++){float t=(float(i)+.5)/10.*L,h=max(0.,sqrt(r*r+t*t+2.*r*mu*t)-RG);s+=vec3(exp(-h/8.),exp(-h/1.2),max(0.,1.-abs(h-25.)/15.));}s*=L/10.;return BR*s.x+BM*1.1*s.y+BO*s.z;}
vec3 scatter(vec3 d,vec3 l){float r0=RG+.06,mu=d.y;float dsc=r0*r0*(mu*mu-1.)+RG*RG;float L=(mu<0.&&dsc>0.)?-r0*mu-sqrt(dsc):ex(r0,mu,RT);vec3 o=vec3(0.),sR=o,sM=o,ms=o;float px=0.;
 for(int i=0;i<28;i++){float x=(float(i)+.5)/28.,t=x*x*L,dt=(t-px>0.)?((float(i)+1.)*(float(i)+1.)-float(i*i))/784.*L:0.;px=t;vec3 p=vec3(0.,r0,0.)+d*t;float r=length(p),h=max(0.,r-RG);vec3 up=p/r;float ml=dot(up,l);
  vec3 dn=vec3(exp(-h/8.),exp(-h/1.2),max(0.,1.-abs(h-25.)/15.));vec3 e=BR*dn.x+vec3(BM*1.1*dn.y)+BO*dn.z;o+=e*dt*.5;float sh=smoothstep(-.012,.012,ml+sqrt(max(0.,1.-RG*RG/(r*r))));vec3 T=exp(-o-od(r,max(ml,-.1)))*sh;
  sR+=T*dn.x*dt;sM+=T*dn.y*dt;ms+=exp(-o)*(dn.x*BR+dn.y*BM)*dt*(exp(-od(r,max(ml,.02))*.45)*smoothstep(-.16,.25,ml));o+=e*dt*.5;}
 float c=dot(d,l);float pR=.0597*(1.+c*c),g=.78;float pM=.1194*(1.-g*g)*(1.+c*c)/((2.+g*g)*pow(1.+g*g-2.*g*c,1.5));return sR*BR*pR+sM*BM*pM+ms*.052;}
void main(){float a=vUv.x*3.14159265,q=(vUv.y-.5)*2.;float e=sign(q)*q*q*1.5707963;vec2 s=normalize(uL.xz+vec2(1e-5));vec2 h=vec2(s.x*cos(a)-s.y*sin(a),s.x*sin(a)+s.y*cos(a));vec3 d=vec3(h.x*cos(e),sin(e),h.y*cos(e));if(d.y<0.)d.y*=.35;
 vec3 c=scatter(normalize(d),uL)*24.+scatter(normalize(d),uM)*uMoon*vec3(.62,.78,1.)+vec3(.0011,.0019,.0042)*(1.4-.5*abs(d.y));
 // evening and morning: gold round the sun, rose above it, violet overhead, dusty blue at your back
 float g=smoothstep(.4,.09,uL.y)*smoothstep(-.17,-.015,uL.y);if(g>0.){float y=max(d.y,0.),t=dot(normalize(d.xz+vec2(1e-5)),s)*.5+.5,m=dot(c,vec3(.27,.53,.2));vec3 p=mix(vec3(1.9,.78,.2),vec3(1.72,.68,.6),smoothstep(.015,.17,y));p=mix(p,vec3(1.12,.76,1.3),smoothstep(.13,.42,y));p=mix(vec3(1.18,.8,1.12),p,smoothstep(.15,.8,t));c=mix(c,m*p*(1.+.55*t*t*exp(-y*7.)),g*mix(.5,.92,t)*smoothstep(.95,.25,y));}gl_FragColor=vec4(c,1.);}`;
// what the ground throws back up: rock, sand, jungle floor, grass, leaf litter, snow, ash, mud
const BOUNCE = [[1.05, 0.98, 0.88], [1.95, 1.58, 1.18], [0.62, 0.68, 0.42], [0.8, 0.92, 0.5], [0.76, 0.7, 0.48], [3, 3.2, 3.6], [0.42, 0.38, 0.38], [0.66, 0.66, 0.46]];
export class Sky {
  constructor(renderer, scene, q, still) { this.earth = [1, 1, 1];
    const low = q.low; this.q = q; this.still = still; this.r = renderer; this.key = ''; this.hi = !low; this.sun = V(0, 1, 0); this.moon = V(0, 1, 0); this.lightDir = V(0, 1, 0);
    this.lut = new THREE.WebGLRenderTarget(256, 160, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }); U.tSky.value = this.lut.texture;
    this.fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.fsq.frustumCulled = false; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.lm = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uL: { value: V() }, uM: { value: V() }, uMoon: { value: 0 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: LUT });
        this.dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), raw({
      side: THREE.BackSide, depthWrite: false, uniforms: { uMoonDir: { value: V() }, uAurora: { value: 0 }, uDisc: { value: 1 }, uDay: { value: 0 }, tC: { value: null } },
      vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: /* glsl */`varying vec3 vD;uniform vec3 uMoonDir;uniform float uAurora,uDisc,uDay;uniform highp sampler3D tC;
//GLSL
// the billows of a cloud, finer than its picture can hold, even in every direction across the sky
/*B1*/float billow(vec3 p,float f){vec3 a=vec3(p.x*.8-p.z*.6,p.y,p.x*.6+p.z*.8),b=vec3(p.x*.48+p.y*.36-p.z*.8,p.y*.8-p.x*.6,p.x*.64+p.y*.48+p.z*.6);return mix(texture(tC,p/.74).g*.5+texture(tC,a/.29+.37).g*.33+texture(tC,b/.117+.71).g*.17,texture(tC,a/.16+.37).g*.6+texture(tC,b/.083+.71).g*.4,f);}/*E1*/
float cl(vec2 p,float t){float a=texture2D(tNoise,p*.13+t*.0009).r;float b=texture2D(tNoise,p*.41+vec2(-t*.0016,t*.0005)).g;float c=texture2D(tNoise,p*1.37+t*.003).r;return a*.6+b*.27+c*.16;}
void main(){vec3 d=normalize(vD);vec3 c=skyLut(normalize(vec3(d.x,max(d.y,.022),d.z)));float y=max(d.y,0.);
 // stars, turning slowly
 if(uNight>.02&&d.y>-.02){float t=uTime*.0012;vec3 q=vec3(d.x*cos(t)-d.y*sin(t),d.x*sin(t)+d.y*cos(t),d.z);vec3 a=abs(q);vec2 uv=a.x>a.y&&a.x>a.z?q.yz/a.x+7.:a.y>a.z?q.xz/a.y+17.:q.xy/a.z+29.;float band=exp(-pow(dot(q,normalize(vec3(.5,.45,.74))),2.)*16.);for(int k=0;k<2;k++){float s=k==0?70.:150.;vec2 g=uv*s,i=floor(g);vec2 h=hash22(i+float(k)*91.);float m=pow(hash12(i+3.7),k==0?26.:18.)*(k==0?1.3:.3+1.1*band);vec2 f=fract(g)-.2-h*.6;float tw=.75+.25*sin(uTime*(2.+h.x*4.)+h.y*40.);c+=mix(vec3(.65,.78,1.),vec3(1.,.85,.65),h.x)*m*exp(-dot(f,f)*(k==0?260.:170.))*tw*1.5*uNight*smoothstep(-.02,.22,d.y)*(1.-uStorm);}
  float mw=texture2D(tNoise,q.xz*.8+q.y*.4).r*texture2D(tNoise,q.zy*1.7).g;c+=vec3(.55,.62,.9)*band*mw*mw*.075*uNight*(1.-uStorm)*smoothstep(0.,.3,d.y);}
 if(uAurora>.01&&d.y>.02){vec3 q=d/(d.y+.22);float al=0.;vec3 ac=vec3(0.);for(int i=0;i<16;i++){float k=(float(i)+dither(gl_FragCoord.xy))/16.;vec2 p=q.xz*(1.+k*.5)*.36;p.x+=.18*sin(p.y*3.+uTime*.05);float n=texture2D(tNoise,vec2(p.x*.9+uTime*.0016,p.y*.32)).r;float r=pow(1.-abs(n-.5)*2.,13.);ac+=mix(vec3(.12,1.,.5),vec3(.5,.24,1.),k)*r*(1.-k)*.075;}c+=ac*uAurora*smoothstep(.03,.3,d.y)*smoothstep(.55,-.35,d.z)*.55;}
 float m=dot(d,uMoonDir);if(m>.9996){vec3 r=normalize(cross(uMoonDir,vec3(0.,1.,0.)));vec2 q=vec2(dot(d,r),dot(d,cross(r,uMoonDir)))*48.;float a=texture2D(tNoise,q*.35+.3).r;c+=vec3(.95,.97,1.)*smoothstep(1.35,1.28,length(q))*(.55+.6*a)*1.1*uDisc*(.1+uNight);}c+=vec3(.5,.65,1.)*pow(saturate(m),900.)*.06*uNight;
 float s=dot(d,uSunDir);vec3 sun=uSunCol*uDisc;if(uNight<.6)c+=sun*(smoothstep(.99990,.99996,s)*26.+pow(saturate(s),1800.)*.5+pow(saturate(s),90.)*.018)*(1.-uStorm)*smoothstep(-.02,.01,d.y);
 c=stormTint(c,d.y);
// high thin ice cloud, drawn out by the wind, then the big ones below it
 if(d.y>.004){vec2 q=d.xz/(d.y+.1);vec2 w=texture2D(tNoise,q*.031+uSky.yz).rg-.5;vec2 a=vec2(.82*q.x+.57*q.y,.82*q.y-.57*q.x)*vec2(.036,.1)+w*.2+uTime*vec2(.00022,.0001)+uSky.zy;float pa=smoothstep(.5-uSky.w*.22,.92,texture2D(tNoise,a).g*.7+texture2D(tNoise,a*2.3+.4).r*.3);vec2 b=vec2(.82*q.x+.57*q.y,.82*q.y-.57*q.x)*vec2(.036,.1)+w*.03+uTime*vec2(.00022,.0001);float fi=texture2D(tNoise,b*vec2(2.6,7.)).r*.6+texture2D(tNoise,b*vec2(6.3,17.)+w*.08).g*.27+texture2D(tNoise,b*vec2(13.,39.)+w*.12).r*.13;float ci=pa*smoothstep(.28,1.,fi)*smoothstep(.22,.74,texture2D(tNoise,b*vec2(7.,2.6)+.3).g)*smoothstep(.02,.34,d.y)*(1.-uStorm);float cs=saturate(dot(d,uLit));c=c*(1.-.35*ci)+(uCloudSun*(.13+.18*pow(cs,10.)+.5*pow(cs,220.))+uSkyA*.16)*ci*.8;
  vec4 k=clouds(d);/*B2*/if(k.a>.003){vec3 P=d+vec3(uTime*.0011,0.,uTime*.0005),lt=uLit-d*dot(uLit,d);float f=smoothstep(.34,.08,d.y);${low ? 'float n1=texture(tC,P/.62).g,n=n1*.6+texture(tC,vec3(P.x*.8-P.z*.6,P.y,P.x*.6+P.z*.8)/.21+.37).g*.4,n2=n+texture(tC,(P+lt*.022)/.62).g*.8-n1*.8;' : 'float n=billow(P,f),n2=billow(P+lt*mix(.024,.013,f),f);'}
   float e=k.a*(1.-k.a)*4.,a2=saturate(k.a+(n-.47)*1.7*e);a2=mix(a2,smoothstep(.12,.8,a2),.75);float rel=clamp((n-n2)*3.4,-.6,.6),cr=(n-.5)*1.25;
   k.rgb*=(a2+.02)/(k.a+.02)*vec3(max(.25,1.+rel+cr),max(.4,1.+rel*.5+cr*.7),1.+cr*.5);k.a=a2;}/*E2*/c=overClouds(c,d,k);
  if(uStorm>.01){vec2 p=d.xz/(d.y+.16);float r=cl(p*.62,uTime*1.6)*.62+cl(p*1.9+3.,uTime*2.6)*.38;vec3 st=vec3(dot(uSkyA*.36+skyLut(vec3(0.,1.,0.))*.3,vec3(.33)))*uStormC*mix(.86+.26*smoothstep(.3,.7,r),.5+.72*smoothstep(.26,.74,r),uRain);c=mix(c,mix(st,vec3(dot(uSkyA,vec3(.33)))*uStormC*.62,smoothstep(.16,.0,d.y)),uStorm);}}
 if(uBow>.01&&d.y>-.02){float ra=degrees(acos(clamp(dot(d,-uSunDir),-1.,1.)));float w1=(ra-40.4)/2.1,w2=(54.-ra)/3.4;vec3 r1=saturate(vec3(1.5)-abs(w1*4.-vec3(3.4,2.1,.9)))*smoothstep(-.05,.2,w1)*smoothstep(1.1,.85,w1),r2=saturate(vec3(1.5)-abs(w2*4.-vec3(3.4,2.1,.9)))*smoothstep(0.,.2,w2)*smoothstep(1.,.8,w2);c+=(r1*.16+r2*.035+vec3(.02)*smoothstep(41.,34.,ra))*dot(uSkyA,vec3(.33))*uBow*smoothstep(-.02,.05,d.y)*(.75+.25*texture2D(tNoise,d.xz*.3).r);}
 if(d.y<=.004)c=mix(c,vec3(dot(uSkyA,vec3(.33)))*uStormC*.62,uStorm);
 if(uDisc<.5&&d.y<0.)c=mix(c,ambient(vec3(0.,-1.,0.))*.3183,smoothstep(0.,-.09,d.y));if(uUnder>.5)c=aerial(vec3(0.),cameraPosition+d*900.);gl_FragColor=vec4(c,1.);${OUT}}`,
    }));
    this.dome.frustumCulled = false; this.dome.renderOrder = 5; scene.add(this.dome);
    this.envScene = new THREE.Scene(); this.pmrem = new THREE.PMREMGenerator(renderer); this.env = null; this.envKey = '';
  }
  pass(mat, target) { const was = this.r.getRenderTarget(), xr = this.r.xr.enabled; this.r.xr.enabled = false; this.fsq.material = mat; this.r.setRenderTarget(target); this.r.render(this.fsq, this.cam); this.r.setRenderTarget(was); this.r.xr.enabled = xr; }
  /** hour: 0 sunrise, .25 noon, .5+ evening, .6 to 1 night. Returns true when the light moved enough to redo the shadows. */
  update(hour, light, hemi, day_ = 1, now) {
    const day = hour < 0.58, a = day ? hour / 0.58 * Math.PI : Math.PI + (hour - 0.58) / 0.42 * Math.PI, el = Math.sin(a) * 1.02 - 0.0, az = Math.cos(a);
    this.sun.set(az * 0.92, el * (el > 0 ? 0.86 : 0.7), 0.5 - 0.15 * Math.abs(az)).normalize(); this.moon.set(-az * 0.75 + 0.15, Math.max(0.12, -el * 0.8 + 0.1), -0.62 + az * 0.1).normalize();
    const n = smooth(0.06, -0.13, this.sun.y), key = `${this.sun.x.toFixed(3)},${this.sun.y.toFixed(3)}`; U.uNight.value = n;
    const useMoon = this.sun.y < -0.045, L = useMoon ? this.moon : this.sun; this.lightDir.copy(L); U.uSunDir.value.copy(this.sun); U.uLit.value.copy(L);
    const gold = useMoon ? 0 : smooth(0.4, 0.09, this.sun.y) * smooth(-0.17, -0.015, this.sun.y), T = sunTint(L.y).map((v, i) => v * lerp(1, [1.16, 0.9, 0.62][i], gold)), k = useMoon ? 0.62 * smooth(-0.045, -0.13, this.sun.y) : 7.4 * smooth(-0.045, 0.02, this.sun.y), st = 1 - U.uStorm.value * 0.93; const c = T.map((v, i) => v * k * (useMoon ? [0.62, 0.8, 1.15][i] : 1));
    light.color.setRGB(c[0], c[1], c[2]); light.intensity = st; U.uSunCol.value.set(...c); light.userData.dir = L;
    if (key !== this.key) { this.key = key; const u = this.lm.uniforms; u.uL.value.copy(this.sun); u.uM.value.copy(this.moon); u.uMoon.value = 0.85 * n; this.pass(this.lm, this.lut); this.sample(); this.moved = true; }
    const s = U.uStorm.value, mix = (q, r) => { const l = q[0] * 0.3 + q[1] * 0.5 + q[2] * 0.2; return q.map((v, i) => lerp(v, l * [0.95, 1, 1.05][i] * r, s)); }; const A = mix(this.a, 2.5 - 0.5 * U.uRain.value), fl = U.uFlash.value; if (fl > 0) { A[0] += fl * 1.5; A[1] += fl * 1.75; A[2] += fl * 2.6; } const G = mix(this.g, 2.4).map((v, i) => v * this.earth[i]); U.uSkyA.value.set(...A); U.uGndA.value.set(...G); hemi.color.setRGB(...A); hemi.groundColor.setRGB(...G); hemi.intensity = AMB;
    const D = this.dome.material.uniforms; D.uMoonDir.value.copy(this.moon); D.uAurora.value = 0; D.uDisc.value = 1; { const T2 = depth(RG + 2.6, Math.max(-0.119, this.sun.y)).map((d) => Math.exp(-d)), kk = useMoon ? 0.62 * smooth(-0.045, -0.13, this.sun.y) : 6.5 * smooth(-0.075, 0.0, this.sun.y); U.uCloudSun.value.set(...(useMoon ? c : T2.map((v, i) => v * kk * lerp(1, [1.3, 0.74, 0.7][i], gold)))); }
    // every day has its own sky
    if (this.day !== day_) { this.day = day_; const d = Math.round(day_), f = (n) => ((d * n) % 1 + 1) % 1; U.uSky.value.set([0.5, 0.43, 0.56, 0.38, 0.62, 0.47, 0.34][d % 7], f(0.618), f(0.381), [0.5, 0.75, 0.3, 0.6, 0.2, 0.9, 0.4][d % 7]); now = true; }
    if (this.cover !== undefined) U.uSky.value.x = this.cover;
    this.cl ||= new Clouds(this, /[?&]sky=low/.test(location.search) ? { low: true } : this.q, this.still); this.cl.update(L, 0, now);
  }
  /** what the ground round you throws back up, from the kind of country it is: [beach, desert, jungle, grass, lake, snow, ash, marsh] */
  ground(b, sea, k) { const e = [0, 0, 0]; b.forEach((w, i) => BOUNCE[i].forEach((v, c) => (e[c] += v * w))); const t = sea ? [0.55, 0.85, 0.95] : e; this.earth = this.earth.map((v, i) => lerp(v, t[i], k)); }
  // average the sky into light from above and light bounced off the ground
  sample() {
    const y = this.sun.y, d = smooth(-0.16, 0.42, y), T = sunTint(Math.max(0.0, y)), n = U.uNight.value, warm = smooth(0.35, 0.02, y) * smooth(-0.14, 0.03, y);
    const sky = [lerp(0.05, 0.98, d) + warm * 0.22, lerp(0.075, 1.4, d) + warm * 0.21, lerp(0.135, 2.2, d) + warm * 0.36]; const open = lerp(1, 0.74, smooth(-0.04, 0.2, y)); const gold = smooth(0.4, 0.09, y) * smooth(-0.17, -0.015, y); this.a = sky.map((v, i) => v * [1.06, 1, 0.94][i] * lerp(1, [1.12, 0.93, 0.98][i], gold) * open + n * [0.03, 0.052, 0.1][i]);
    const s = Math.max(0, y); this.g = [0, 1, 2].map((i) => (T[i] * 5.4 * s * 0.145 + this.a[i] * 0.2) * [1.12, 1, 0.8][i]);
  }
  environment(force) { const k = this.key + U.uStorm.value.toFixed(1); if (!force && k === this.envKey) return null; this.envKey = k; const xr = this.r.xr.enabled; this.r.xr.enabled = false; const p = this.dome.parent; this.envScene.add(this.dome); const d = this.dome.material.uniforms.uDisc; d.value = 0; const t = this.pmrem.fromScene(this.envScene, 0, 0.1, 10); d.value = 1; p?.add(this.dome); this.r.xr.enabled = xr; this.env?.dispose(); this.env = t; return t.texture; }
}
