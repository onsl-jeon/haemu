// 인물: 메시 해독, 재질(얼굴·옷감 셰이더), 뼈대, 절차적 동작
import * as THREE from 'three';
import { META, SIZE } from './meta.js';
let RAW = null; const GEO = {};
export async function loadModels(cb = () => { }) {
  const r = await fetch(new URL('../data/models.txt', import.meta.url)); if (!r.ok) throw new Error('모형 파일을 받지 못했습니다'); let s = '', n = 0; const rd = r.body.getReader(), td = new TextDecoder('latin1'); for (; ;) { const { done, value } = await rd.read(); if (done) break; s += td.decode(value, { stream: true }); n += value.length; cb(Math.min(1, n / SIZE)); }
  const bin = Uint8Array.from(atob(s.trim()), c => c.charCodeAt(0));
  RAW = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export function geom(name) {
  if (GEO[name]) return GEO[name];
  const m = META[name], g = new THREE.BufferGeometry(), n = m.n; let o = m.o;
  const q = new Uint16Array(RAW, o, n * 3), pos = new Float32Array(n * 3); o += n * 6;
  for (let i = 0; i < n * 3; i++) { const k = i % 3; pos[i] = m.lo[k] + q[i] / 65535 * (m.hi[k] - m.lo[k]); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(RAW, o, n * 3), 3, true)); o += n * 3;
  if (m.k === 'h') {
    g.setAttribute('region', new THREE.BufferAttribute(new Uint8Array(RAW, o, n), 1)); o += n;
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(RAW, o, n * 4), 4)); o += n * 4;
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(RAW, o, n * 4), 4, true)); o += n * 4;
  }
  o = m.o + Math.ceil((o - m.o) / 4) * 4;
  g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(RAW, o, m.t * 3) : new Uint32Array(RAW, o, m.t * 3), 1));
  g.computeBoundingSphere(); g.boundingSphere.radius *= 1.5; g.userData.meta = m; return GEO[name] = g;
}
export { META };
const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return vn(p)*.55+vn(p*2.1)*.3+vn(p*4.3)*.15;}`;
export { NOISE };
// 색 배열 순서: 0피부 1머리 2상의 3겉옷 4바지 5신발 6밑창 7눈 8홍채 9입술 10치마 11벨트 12모자 13강조 14조끼 15소품
export function humanMaterial(pal, o = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0 });
  const U = m.userData.u = { uPal: { value: pal.map(c => new THREE.Color(c)) }, uFem: { value: o.fem ? 1 : 0 }, uStub: { value: o.stub || 0 }, uPat: { value: new THREE.Vector4(...(o.pat || [0, 0, 0, 0])) }, uHit: { value: 0 }, uJaw: { value: o.jaw || 1 }, uShav: { value: o.shav ? 1 : 0 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float region;varying vec3 vB;varying float vR;varying vec3 vBN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;vR=region;vBN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uPal[16];uniform float uFem,uStub,uHit,uJaw,uShav;uniform vec4 uPat;varying vec3 vB;varying float vR;varying vec3 vBN;${NOISE}
float gR,gM,gBump;`)
      .replace('#include <color_fragment>', `
int R=int(vR+.5);vec3 P=vB,C=uPal[R];gR=.86;gM=0.;gBump=0.;float ax=abs(P.x);
if(R==0){ // 피부와 얼굴
  float n=fb(P*90.);C*=.95+.10*n;gR=.52+.12*n;
  if(P.y>1.50&&P.z>.0){
    vec2 e=vec2(ax-.0315,P.y-1.6715);
    C=mix(C,C*vec3(1.05,.80,.76),.40*exp(-dot(vec2(ax-.045,P.y-1.632),vec2(ax-.045,P.y-1.632))/.00030));
    C=mix(C,C*vec3(1.05,.80,.76),.35*smoothstep(.098,.110,P.z));
    C*=1.-.22*exp(-(e.x*e.x/.00034+(e.y+.004)*(e.y+.004)/.00012));
    // 속눈썹 선
    float lidr=length(vec2(e.x/.0150,(e.y-e.x*.10)/.0070));C=mix(C,uPal[1]*.35,(.55+.4*uFem)*smoothstep(.20,.0,abs(lidr-1.02))*smoothstep(-.004,.003,e.y+uFem*.0008)*step(.055,P.z));
    // 눈썹
    float bx=(ax-.0105)/.0365,by=1.6935+.0075*sin(clamp(bx,0.,1.)*2.3)-.0030*bx+uFem*.0018;float bw=mix(.0046,.0016,clamp(bx,0.,1.))*(1.-.30*uFem);
    float hair=.6+.6*vn(vec3(P.x*900.+P.y*700.,P.y*260.,1.));
    C=mix(C,uPal[1]*.72,clamp(smoothstep(bw*1.35,bw*.4,abs(P.y-by))*step(0.,bx)*smoothstep(1.06,.92,bx)*hair,0.,.92)*step(.03,P.z));
    // 입술
    float lx=ax/.0245;float up=1.6112+.0072*(1.-lx*lx)*(1.+.18*uFem)-.0022*exp(-ax*ax/.000012),lo=1.6108-.0100*(1.-lx*lx)*(1.+.12*uFem);
    float lm=smoothstep(.0012,-.0006,max(P.y-up,lo-P.y))*step(lx,1.)*step(.06,P.z);
    C=mix(C,mix(uPal[9],uPal[9]*vec3(.74,.62,.62),step(1.6112,P.y)),lm*(.62+.3*uFem));gR=mix(gR,.34,lm);
    C=mix(C,vec3(.10,.03,.03),lm*smoothstep(.0014,.0,abs(P.y-1.6110-.012*lx*lx*.15))*.75);
    // 수염 자국
    float st=smoothstep(1.632,1.612,P.y-.045*smoothstep(.03,.06,ax))*smoothstep(1.535,1.56,P.y);C=mix(C,C*vec3(.62,.64,.68),st*uStub*(.55+.6*vn(P*1400.))*(1.-lm));
  }
  if(uShav>.5){float hl=smoothstep(.0,.012,P.y-mix(1.600,1.705,smoothstep(-.03,.055,P.z)))*step(ax,.0765);C=mix(C,uPal[1]*(.6+.6*vn(P*900.)),hl*.93);}
}else if(R==1){float s=vn(vec3(P.x*420.,P.y*60.,P.z*420.));C*=.55+.85*s;gR=.44+.2*s;gBump=s*.6;}
else if(R==7){ // 눈
  vec2 e=vec2(ax-.0310,P.y-1.6713);float r=length(e);vec3 w=vec3(.86,.84,.82)*(1.-.45*smoothstep(.004,.014,abs(e.x)))*(1.-.45*smoothstep(-.001,.006,e.y));
  float a=atan(e.y,e.x);vec3 ir=uPal[8]*(.55+.8*vn(vec3(a*7.,r*900.,2.)));ir=mix(ir,uPal[8]*.18,smoothstep(.0046,.0062,r));
  C=mix(ir,w,smoothstep(.0060,.0066,r));C=mix(vec3(.012),C,smoothstep(.0022,.0028,r));
  C+=vec3(1.)*smoothstep(.0014,.0007,length(vec2(P.x-sign(P.x)*.0310-.0022,e.y-.0024)));gR=.12;}
else{
  float weave=vn(P*620.);
  float pt=R==2?uPat.x:R==3?uPat.y:R==4?uPat.z:R==14?uPat.w:0.;
  C*=.84+.26*weave;C*=.90+.18*fb(P*9.);gBump=weave*.5;gR=.88;
  if(pt==1.){C=mix(C,uPal[13],smoothstep(.012,.010,abs(fract(P.y*11.)-.5)*.0909));}
  if(pt==2.){float g=smoothstep(.62,.66,fract(P.x*15.))*.34+smoothstep(.62,.66,fract(P.y*15.))*.34+smoothstep(.06,.03,abs(fract(P.x*15.)-.3))*.18+smoothstep(.06,.03,abs(fract(P.y*15.)-.3))*.18;C=mix(C,uPal[13],g);}
  if(pt==3.){C*=.80+.42*vn(vec3(P.x*900.,P.y*110.,P.z*900.));float f=smoothstep(.09,.0,abs(P.y-.70)-.10)*smoothstep(.0,.09,P.z);C=mix(C,C*1.75+.02,f*.45);}
  if(pt==4.){float rib=.5+.5*sin(P.x*520.);C*=.80+.28*rib;gBump=rib;}
  if(pt==5.){float b=smoothstep(.016,.014,abs(P.y-1.17));C=mix(C,vec3(.78,.80,.76),b);gR=mix(gR,.30,b);C=mix(C,uPal[13],smoothstep(.034,.032,abs(P.y-1.17))*(1.-b));}
  if(pt==6.){float q=smoothstep(.10,.0,abs(sin(P.y*42.)));C*=1.-.30*q;gR=.58;}
  if(pt==7.){gR=.50;C*=.86+.24*fb(P*16.);}
  if(R==3&&pt!=1.){float zp=smoothstep(.0024,.0014,abs(ax-(.036+.018*smoothstep(1.15,1.45,P.y))-.008))*step(.02,P.z);C=mix(C,C*.45,zp);}
  if(R==5||R==11||R==15){gR=.46;}
  if(R==5){float lc=step(.05,P.y)*step(ax,.118)*step(.086,ax)*smoothstep(.02,.05,P.z)*step(P.z,.125);C=mix(C,uPal[13],lc*step(.55,fract(P.z*62.)));}
  if(R==11&&abs(P.x)<.024&&P.z>.0){C=vec3(.75,.68,.5);gM=.9;gR=.3;}
}
C=mix(C,vec3(1.,.25,.18),uHit);
diffuseColor.rgb=C;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);float bx=dFdx(gBump),by=dFdy(gBump);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);
float fw=length(fwidth(vB))*620.;normal=normalize(normal-(bx*r1+by*r2)*sign(dt)/max(abs(dt),1e-9)*.00035*clamp(1.4-fw,0.,1.));}`)
      .replace('#include <opaque_fragment>', `if(int(vR+.5)==0){float w=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=diffuseColor.rgb*vec3(.55,.16,.10)*w*.35*(ambientLightColor+.15);}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'human1'; return m;
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const t1 = V(), t2 = V(), t3 = V(), t4 = V(), q1 = Q(), q2 = Q(), q3 = Q(), eu = new THREE.Euler();
const BN = ['hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'uarmL', 'farmL', 'handL', 'clavR', 'uarmR', 'farmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
const PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 0, 16, 17];
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export class Human {
  constructor(name, pal, opt = {}) {
    const g = geom(name), m = g.userData.meta, J = m.j; this.name = name; this.opt = opt;
    const mat = humanMaterial(pal, opt), bones = BN.map((n, i) => { const b = new THREE.Bone(); b.name = n; const p = PAR[i]; b.position.set(...(p < 0 ? J[i] : J[i].map((v, k) => v - J[p][k]))); return b; });
    bones.forEach((b, i) => PAR[i] >= 0 && bones[PAR[i]].add(b));
    this.b = Object.fromEntries(BN.map((n, i) => [n, bones[i]])); this.J = Object.fromEntries(BN.map((n, i) => [n, V(...J[i])]));
    this.mesh = new THREE.SkinnedMesh(g, mat); this.mesh.add(bones[0]); this.mesh.bind(new THREE.Skeleton(bones)); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = true;
    this.root = new THREE.Group(); this.root.add(this.mesh); this.root.rotation.order = 'YXZ'; const s = opt.scale || 1; this.root.scale.setScalar(s); this.scale = s;
    this.hi = g; this.lo = META[name + '_l'] ? geom(name + '_l') : g; this.mat = mat;
    const jo = this.J; this.la1 = jo.uarmL.distanceTo(jo.farmL); this.la2 = jo.farmL.distanceTo(jo.handL); this.ll1 = jo.thighL.distanceTo(jo.shinL); this.ll2 = jo.shinL.distanceTo(jo.footL);
    this.bd = {}; for (const s of ['L', 'R']) { this.bd['u' + s] = jo['farm' + s].clone().sub(jo['uarm' + s]).normalize(); this.bd['f' + s] = jo['hand' + s].clone().sub(jo['farm' + s]).normalize(); this.bd['t' + s] = jo['shin' + s].clone().sub(jo['thigh' + s]).normalize(); this.bd['s' + s] = jo['foot' + s].clone().sub(jo['shin' + s]).normalize(); }
    this.phase = Math.random() * 6; this.t = Math.random() * 9; this.act = null; this.actT = 0; this.aim = 0; this.pitch = 0; this.fall = 0; this.fallDir = 1; this.guard = 0; this.lean = 0; this.sit = 0; this.cower = 0; this.stag = 0; this.air = 0; this.gun = null; this.long = 0; this.recoil = 0; this.sp = 0;
    this.hR = V(); this.hL = V(); this.tw = 0;
  }
  lod(d) { const g = d > 26 ? this.lo : this.hi; if (this.mesh.geometry !== g) this.mesh.geometry = g; this.mesh.castShadow = d < 45; }
  // 두 마디 역기구학: 손·발 위치를 정하면 관절각을 구한다
  ik(a, b, l1, l2, d1, d2, org, tgt, pole, parentQ) {
    const v = t1.copy(tgt).sub(org); let L = v.length(); const mx = (l1 + l2) * .9985; if (L > mx) { v.multiplyScalar(mx / L); L = mx; } if (L < .06) L = .06; v.normalize();
    const c = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), s = Math.sqrt(1 - c * c);
    const p = t2.copy(pole).addScaledVector(v, -pole.dot(v)).normalize(); const u = t3.copy(v).multiplyScalar(c).addScaledVector(p, s);
    const f = t4.copy(v).multiplyScalar(L).addScaledVector(u, -l1).normalize();
    q1.setFromUnitVectors(d1, u); a.quaternion.copy(q1); q2.setFromUnitVectors(d2, f); b.quaternion.copy(q1).invert().multiply(q2); return q2;
  }
  play(n) { this.act = n; this.actT = 0; }
  update(dt, speed = 0, o = {}) {
    const B = this.b, J = this.J; this.t += dt; this.sp += (speed - this.sp) * Math.min(1, dt * 10); const sp = this.sp, run = sm((sp - 2.2) / 2.8), mv = sm(sp / .9);
    const stride = lerp(1.35, 2.55, run); this.phase += dt * sp / stride * Math.PI * 2 * (o.back ? -1 : 1); const ph = this.phase, s1 = Math.sin(ph), c1 = Math.cos(ph);
    const T = this.t, br = Math.sin(T * 1.7), aim = this.aim, sit = this.sit, G = this.guard, cw = this.cower; this.recoil *= Math.exp(-dt * 14); this.stag *= Math.exp(-dt * 5);
    // 몸통
    const crouch = cw * .30 + G * .045 + this.air * -.02;
    B.hips.position.set(mv * s1 * .016 * (1 - run) + Math.sin(T * .6) * .008 * (1 - mv), J.hips.y - .012 * mv - run * .045 - crouch + Math.abs(c1) * lerp(.018, .055, run) * mv - sit * .0, 0);
    let twist = mv * s1 * lerp(.10, .20, run), hipY = -twist * .6, spX = run * .16 + cw * .55 + G * .10 + this.lean, spY = 0, spZ = 0, hdX = 0, hdY = 0;
    let act = this.act, at = 0; if (act) { this.actT += dt; const du = { jab: .30, cross: .36, hook: .42, kick: .56, swing: .46, reload: 1.5, eat: 1.6, lift: 1.8, talk: 2.4 }[act] || .4; at = this.actT / du; if (at >= 1) { act = this.act = null; } }
    const pk = act ? (at < .38 ? sm(at / .38) : sm(1 - (at - .38) / .62)) : 0; // 뻗었다가 거두는 곡선
    if (act === 'jab') { spY -= .35 * pk; hipY -= .12 * pk; } if (act === 'cross') { spY += .75 * pk; hipY += .3 * pk; spX += .1 * pk; } if (act === 'hook') { spY -= .85 * pk - .4 * sm(at < .2 ? at / .2 : 0); hipY -= .35 * pk; }
    if (act === 'swing') { const w = at < .3 ? -sm(at / .3) : lerp(-1, 1, sm((at - .3) / .3)); spY += .7 * w * (at < .75 ? 1 : 1 - (at - .75) * 4); }
    if (act === 'kick') { spX -= .35 * pk; hipY += .3 * pk; }
    spY += this.tw; spX -= this.stag * .5; hdX += this.stag * .35; spX -= sit * .16;
    spY += aim * (this.long ? -.42 : -.10); const px = this.pitch * aim;
    eu.set(run * .05, hipY, mv * c1 * .03, 'YXZ'); B.hips.quaternion.setFromEuler(eu);
    eu.set(spX * .45 - px * .55, (twist + spY) * .5 - hipY * .5, 0, 'YXZ'); B.spine.quaternion.setFromEuler(eu);
    eu.set(spX * .55 + br * .012 - px * .55, (twist + spY) * .5 - hipY * .5, spZ, 'YXZ'); B.chest.quaternion.setFromEuler(eu);
    const bodyY = twist + spY - this.tw; eu.set(-spX * .45 + hdX * .5, -bodyY * .5 + (this.look || 0) * .4, 0, 'YXZ'); B.neck.quaternion.setFromEuler(eu); eu.set(-spX * .35 + hdX * .5 + cw * .5, -bodyY * .5 + (this.look || 0) * .5 + Math.sin(T * .43) * .10 * (1 - aim) * (1 - mv), 0, 'YXZ'); B.head.quaternion.setFromEuler(eu);
    // 다리: 발이 땅을 딛는 궤적을 역산
    for (const s of ['L', 'R']) {
      const sg = s === 'L' ? 1 : -1, p = ((ph / (Math.PI * 2) + (sg > 0 ? 0 : .5)) % 1 + 1) % 1, stance = lerp(.60, .38, run), half = stride * stance * .5;
      let fz, fy, pit; if (p < stance) { const k = p / stance; fz = lerp(half, -half, k); fy = 0; pit = k > .65 ? (k - .65) / .35 * lerp(.55, .8, run) : k < .12 ? -(1 - k / .12) * .3 * (1 - run) : 0; if (k > .65) fy = Math.sin(pit) * .09; }
      else { const k = (p - stance) / (1 - stance); fz = lerp(-half, half, sm(k)); fy = Math.sin(k * Math.PI) * lerp(.085, .30, run) + (1 - k) * .05; pit = lerp(lerp(.55, .8, run), -.25, sm(k * 1.15)); }
      const wide = .012 + G * .055 + aim * .05 + cw * .03, st = G * .15 + aim * .10; fz = fz * mv + (1 - mv) * (sg * st); fy *= mv; pit *= mv; let fx = sg * (J.footL.x + (1 - mv * .6) * wide - run * .035);
      let ty = J.footL.y + fy; if (this.air) { fz = lerp(fz, sg * .16, this.air); ty = lerp(ty, .24 + sg * .07, this.air); pit = lerp(pit, .5, this.air); }
      if (act === 'kick' && s === 'R') { ty = lerp(ty, .92, pk); fz = lerp(fz, .72, pk); fx *= 1 - pk * .8; pit = lerp(pit, -.5, pk); }
      if (sit) { fz = lerp(fz, .50, sit); ty = lerp(ty, J.hips.y - .36, sit); fx = lerp(fx, sg * .13, sit); }
      if (this.fall) { const k = this.fall; fz = lerp(fz, sg * .10 + .04, k); ty = lerp(ty, .11 + (sg > 0 ? .10 : 0), k); }
      const h = B['thigh' + s], org = t1.copy(J['thigh' + s]).sub(J.hips).applyQuaternion(B.hips.quaternion).add(B.hips.position).clone(), iq = q3.copy(B.hips.quaternion).invert();
      const tg = V(fx, ty, fz - .02).sub(org).applyQuaternion(iq); const w = this.ik(h, B['shin' + s], this.ll1, this.ll2, this.bd['t' + s], this.bd['s' + s], V(), tg, V(sg * .12, 0, 1).applyQuaternion(iq));
      eu.set(pit, 0, 0); B['foot' + s].quaternion.copy(w).invert().multiply(iq).multiply(q1.setFromEuler(eu));
    }
    // 팔: 가슴 좌표계에서 손 목표점
    for (const s of ['L', 'R']) {
      const sg = s === 'L' ? 1 : -1, sw = (s === 'L' ? -1 : 1) * s1 * mv, S = t2.copy(J['uarm' + s]).sub(J.chest);
      const shX = S.x, shY = S.y; let h = V(sg * (Math.abs(shX) + .065 - run * .05), shY - lerp(.505, .27, run) + Math.abs(sw) * run * .05 + br * .004, S.z + .05 + run * .17 + sw * lerp(.21, .27, run)); const pole = V(sg * lerp(.35, .55, run), -.15, -1);
      const set = (x, y, z, k) => { h.x = lerp(h.x, x, k); h.y = lerp(h.y, y, k); h.z = lerp(h.z, z, k); };
      if (G) { set(sg * .10, shY + .055 + br * .01, s === 'L' ? .37 : .27, G * (1 - aim)); pole.lerp(V(sg * .5, -1, -.2), G); }
      if (cw) { set(sg * .10, shY + .25, .13, cw); pole.lerp(V(sg * .9, -.2, .4), cw); }
      if (sit) { set(sg * .17, shY - .13 + sg * (this.wheel || 0) * .10, .43, sit * (o.drive ? 1 : 0)); if (!o.drive) set(sg * .13, shY - .42, .30, sit); }
      if (aim) { const rk = this.recoil; if (this.long) { if (s === 'R') { set(-.085, shY - .085, .20 - rk * .05, aim); pole.lerp(V(-1, -.7, -.2), aim); } else { set(-.02, shY - .055 + rk * .02, .46 - rk * .05, aim); pole.lerp(V(.6, -1, 0), aim); } const yc = Math.cos(.42 * aim), ys = Math.sin(.42 * aim), hx = h.x; h.x = hx * yc + h.z * ys; h.z = -hx * ys + h.z * yc; } else { set(s === 'R' ? -.030 : .012, shY + .012 + rk * .07 - (s === 'L' ? .02 : 0), .50 - rk * .07 - (s === 'L' ? .03 : 0), aim); pole.lerp(V(sg * .7, -1, -.1), aim); } }
      else if (this.gun && this.long && !act) { if (s === 'R') set(-.16, shY - .33, .15, .9); else set(.03, shY - .23, .31, .9); pole.set(sg * .8, -.5, -.6); }
      if (act === 'jab' && s === 'L') { set(.02, shY + .06, .60, pk); pole.lerp(V(.6, -1, 0), pk); } if (act === 'cross' && s === 'R') { set(.06, shY + .05, .62, pk); pole.lerp(V(-.6, -1, 0), pk); }
      if (act === 'hook' && s === 'L') { const w = at < .22 ? sm(at / .22) : 1; set(lerp(.42, -.08, sm((at - .15) / .25)), shY + .06, lerp(.18, .46, sm((at - .1) / .28)), w * (at > .6 ? sm((1 - at) / .4) : 1)); pole.set(1, .1, -.2); }
      if (act === 'swing') { const w = sm((at - .25) / .35), k = at > .75 ? sm((1 - at) / .25) : sm(at / .15); set(lerp(-.36, .18, w) + sg * .03, shY + lerp(.16, -.10, w), lerp(.08, .48, Math.sin(w * 1.9)), s === 'R' ? k : k * .92); pole.lerp(V(sg, -.6, -.2), .7); }
      if (act === 'reload') { if (s === 'L') set(lerp(-.02, .12, Math.sin(at * Math.PI)), shY - .12 - .22 * Math.sin(at * Math.PI), .30, .95); else set(-.09, shY - .12, .30, .95); pole.set(sg * .8, -1, 0); }
      if (act === 'eat' && s === 'R') set(-.02, shY + lerp(-.1, .16, Math.abs(Math.sin(at * 9))), .22, sm(at * 6) * sm((1 - at) * 6));
      if (act === 'lift') { const k = Math.sin(at * Math.PI); set(sg * .22, shY + lerp(-.05, .50, k), .14, sm(at * 8) * sm((1 - at) * 8)); pole.set(sg, -.6, -.2); }
      if (act === 'talk' || o.talk) { const w = T * 3 + sg; set(sg * (.20 + .05 * Math.sin(w)), shY - .22 + .07 * Math.sin(w * 1.3), .30, (s === 'R' ? .85 : .35)); }
      if (o.phone && s === 'R') { set(-.10, shY - .02, .25, .95); pole.set(-1, -1, 0); }
      if (this.fall) { const k = this.fall; set(sg * .46, shY + (sg > 0 ? .10 : -.20), .06, k); pole.lerp(V(sg * .3, 1, -.6), k); }
      if (this.air) set(sg * .40, shY - .12, .12, this.air * .6 * (1 - aim));
      this.ik(B['uarm' + s], B['farm' + s], this.la1, this.la2, this.bd['u' + s], this.bd['f' + s], S.clone(), h, pole); if (s === 'R' || s === 'L') { const f = B['farm' + s]; B['hand' + s].quaternion.identity(); void f; }
    }
    // 쓰러짐·착석은 몸 전체를 옮긴다
    const F = sm(this.fall); this.mesh.rotation.x = -F * 1.5 * this.fallDir; this.mesh.position.y = F * .125 - F * 0; this.mesh.position.z = F * .3 * this.fallDir;
    const h = this.mat.userData.u.uHit; h.value *= Math.exp(-dt * 9);
  }
  hand(s, out) { this.b['hand' + s].updateWorldMatrix(true, false); return out.set((s === 'L' ? .050 : -.050), -.060, .0).applyMatrix4(this.b['hand' + s].matrixWorld); }
  headPos(out) { this.b.head.updateWorldMatrix(true, false); return out.set(0, .10, .01).applyMatrix4(this.b.head.matrixWorld); }
  dispose() { this.mat.dispose(); this.mesh.skeleton.dispose(); }
}
