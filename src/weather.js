// What drifts by: rain in a storm, pollen under the trees, fireflies after dark, specks in the water.
import * as THREE from 'three';
import { U, raw, OUT } from './core.js';
import { rng } from './util.js';
export class Weather {
  constructor(scene, q) {
    const n = Math.round(q.flakes * 2), g = new THREE.InstancedBufferGeometry(), A = new Float32Array(n * 4), r = rng(3); for (let i = 0; i < A.length; i++) A[i] = r(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('b', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = n; this.n = n; this.geo = g;
    this.u = { uIn: { value: 0 }, uKind: { value: new THREE.Vector4() } };
    const m = raw({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: /* glsl */`attribute vec4 b;uniform float uIn;uniform vec4 uKind;varying vec2 q;varying vec4 vC;varying float vR;
//GLSL
void main(){q=position.xy;gl_Position=vec4(2.,2.,2.,1.);vec3 S=vec3(26.,17.,26.);vec3 base=b.xyz*S;float rk=fract(b.w*57.3+b.x*13.),pick=fract(b.w*31.7+b.z*7.);vec3 w=vec3(0.),o=vec3(0.);float size,al,a=0.;vec3 col=uSkyA*.42+uSunCol*(1.-uStorm*.9)*.12;vR=0.;bool fly=false;float life=0.;
 // uKind: snow, sand, ash, greenery. rain is what is left. w: how it falls, a: how much the wind takes it along, o: its own dance
 if(uUnder>.5){if(rk>.5)return;w.y=-.03;o=.35*vec3(sin(uTime*.2+b.x*20.),sin(uTime*.3+b.y*30.),cos(uTime*.17+b.z*20.));size=.0035+.004*b.y;al=.5;col=seaGlow()*2.+uSunCol*.06;}
 else if(pick<uKind.x){if(rk>.08+uRain*.92)return;w.y=-1.15-.5*b.x;a=.7;o=.4*vec3(sin(uTime*.9+b.x*20.),0.,cos(uTime*.7+b.z*20.));size=.01+.012*b.y;al=.85;col=uSkyA*.75+uSunCol*(1.-uStorm*.9)*.2;}
 else if(pick<uKind.x+uKind.y){if(rk>.02+uRain*.95)return;w.y=-.35;a=1.05;o.y=.5*sin(uTime+b.x*20.);size=mix(.004,.035,b.y*b.y);al=mix(.5,.16,b.y);vR=2.;col=(uSkyA*.5+uSunCol*.2)*vec3(1.25,.86,.52);}
 else if(pick<uKind.x+uKind.y+uKind.z){if(rk>.22+uRain*.6)return;w.y=-.6;a=.45;o=.3*vec3(sin(uTime*.6+b.x*20.),0.,sin(uTime*.4+b.z*20.));size=.006+.012*b.y;al=.8;col=mix(uSkyA*.2,vec3(3.4,.9,.12),step(.9,b.x));}
 else if(uRain>.04&&rk<uRain){if(fract(b.w*91.7)<.3){float t=uTime*(2.4+b.y)+b.z*9.,n=floor(t);life=t-n;base.xz=hash22(b.xz*97.+n*3.1)*S.xz;vR=3.;size=.018+.05*life;al=.5*(1.-life);}else{w.y=-9.-2.5*b.x;a=.55;size=mix(.004,.009,uRain*b.y);al=.42;vR=1.;col=uSkyA*.95+uSunCol*(1.-uStorm*.9)*.16;}}
 else{if(uKind.w*(1.-uRain)<.05&&rk>.05||rk>.05+uKind.w*.13||uRain>.2)return;a=.22;o=.4*vec3(sin(uTime*.4+b.x*20.),.8*sin(uTime*.7+b.y*30.),cos(uTime*.33+b.z*20.));size=.006;al=.4*(1.-uNight);if(uNight>.3){fly=true;a=.05;if(uKind.w<.3)return;size=.036;al=pow(max(0.,sin(uTime*(1.1+b.y)+b.x*40.)),3.)*(1.-uStorm);col=vec3(1.4,2.2,.35);}}
 vec3 v=vec3(uBlow.x*a,0.,uBlow.y*a)+w;vec3 p=mod(base+(vec3(uDrift.x*a,0.,uDrift.y*a)+w*uTime)*(.8+.4*b.x)+o-uCam,S)-S*.5+uCam;float g=landAt(p.xz);if(vR>2.5){p.y=max(g,0.)+.012+.05*life*(1.-life);}else if(uUnder>.5){if(p.y>-.1||p.y<g)return;}else if(p.y<max(g,0.))return;if(uUnder<.5&&uIn>.5&&length(p-uCam)<3.8)return;if(fly&&p.y>g+3.5)return;
 vec3 f=p-uCam;float d=length(f);if(fly){size*=saturate(d*.36);vR=-1.;}vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),T=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);if(vR>2.5)p+=(R*q.x+T*(q.y*.55+.4))*size;else if(vR>.5){vec3 u=normalize(v);if(vR<1.5)size=max(size,d*.0014);p+=vR>1.5?u*q.x*size*7.+T*q.y*size:normalize(cross(f,u))*q.x*size*.8+u*q.y*(.16+.2*uRain);}else p+=(R*q.x+T*q.y)*size;vC=vec4(col,al*smoothstep(.5,1.6,d)*smoothstep(13.,vR>.5&&vR<1.5?11.:8.,d));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec2 q;varying vec4 vC;varying float vR;
void main(){float r=length(q);float a=vR>2.5?exp(-pow(abs(abs(q.x)-(.3+.35*max(q.y,0.))),2.)*40.)*smoothstep(-1.,-.4,q.y)*smoothstep(1.,.1,q.y)+exp(-q.y*q.y*30.)*smoothstep(1.,.5,abs(q.x))*.6:vR>.5?(1.-abs(q.x))*(1.-abs(q.y)):vR<-.5?exp(-r*r*70.)+.13*pow(max(0.,1.-r),2.5):smoothstep(1.,.25,r);gl_FragColor=vec4(vC.rgb,vC.a*a);${OUT}}` });
    this.obj = new THREE.Mesh(g, m); this.obj.frustumCulled = false; this.obj.renderOrder = 20; this.obj.layers.set(4); scene.add(this.obj);
  }
  /** b: how much of each kind of ground is around. C: the weather, if it is running */
  update(b, dt, C) {
    const k = C?.w.jump > 0 || C?.w.quick ? 1 : Math.min(1, dt * 0.8), A = this.u.uKind.value, N = C?.now, r = U.uRain.value; const sn = N ? Math.max(N.snow, b[5] * (1 - r)) : b[5]; A.lerp((this.to ||= new THREE.Vector4()).set(sn, (1 - sn) * b[1] * 0.9, (1 - sn) * b[6], b[2] + b[3] + b[4] + b[7]), k); this.geo.instanceCount = Math.round(this.n * (0.5 + 0.5 * r));
    const s = b[1], a = b[6], n = sn, g = 1.0 - 0.24 * r, c = U.uStormC.value; c.lerp((this.c ||= new THREE.Vector3()).set((0.92 + s * 0.5 - a * 0.02 + n * 0.12) * g, (0.98 + s * 0.06 - a * 0.14 + n * 0.12) * g, (1.06 - s * 0.42 - a * 0.26 + n * 0.12) * g), k);
  }
}
