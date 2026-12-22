// 차량: 차체 셰이더(유리·전조등·문틈을 수식으로 그림), 바퀴, 주행 물리
import * as THREE from 'three';
import { geom, META, NOISE } from './human.js';
let WG = null;
function wheelGeo() {
  if (WG) return WG; const P = [], add = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); P.push([g.attributes.position.array, g.attributes.normal.array, a]); };
  add(new THREE.LatheGeometry([[.60, -.30], [.92, -.33], [1, -.22], [1, .22], [.92, .33], [.60, .30]].map(p => new THREE.Vector2(...p)), 26).rotateZ(Math.PI / 2), '#16181a'); add(new THREE.CylinderGeometry(.62, .62, .44, 22, 1, true).rotateZ(Math.PI / 2), '#6f7678'); add(new THREE.CylinderGeometry(.60, .60, .05, 22).rotateZ(Math.PI / 2).translate(0, 0, 0), '#3a3e40');
  for (let k = 0; k < 5; k++)for (const s of [-1, 1]) add(new THREE.BoxGeometry(.07, .60, .15).translate(s * .235, .30, 0).rotateX(k * Math.PI * 2 / 5), '#c9cfcf'); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.14, .14, .08, 12).rotateZ(Math.PI / 2).translate(s * .25, 0, 0), '#e4e8e6');
  const n = P.reduce((a, p) => a + p[0].length, 0), g = new THREE.BufferGeometry();['position', 'normal', 'color'].forEach((k, i) => { const a = new Float32Array(n); let o = 0; for (const p of P) { a.set(p[i], o); o += p[i].length; } g.setAttribute(k, new THREE.BufferAttribute(a, 3)); }); return WG = g;
}
const WM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .35 });
function carMat(m, paint, o) {
  const mt = new THREE.MeshStandardMaterial({ roughness: .3, metalness: .25, envMapIntensity: 1.25 }), gh = m.gh, n = gh.length;
  const U = mt.userData.u = { uC: { value: new THREE.Color(paint) }, uS: { value: new THREE.Color(o.stripe || '#000') }, uSt: { value: o.stripe ? 1 : 0 }, uL: { value: 0 }, uBr: { value: 0 }, uDm: { value: 0 }, uD: { value: new THREE.Vector4(m.L, m.W, m.ax, m.r) }, uTr: { value: o.truck ? 1 : 0 } };
  const top = Math.max(...gh.map(p => p[1])), belt = Math.max(gh[0][1], gh[n - 1][1]) + .03, pil = m.pil[0] ?? -9;
  mt.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB,vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;vN2=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vB,vN2;uniform vec3 uC,uS;uniform float uSt,uL,uBr,uDm,uTr;uniform vec4 uD;float gR,gM;vec3 gE;${NOISE}
float sdG(vec2 p){vec2 v[${n}];${gh.map((p, i) => `v[${i}]=vec2(${p[0].toFixed(3)},${p[1].toFixed(3)});`).join('')}float d=dot(p-v[0],p-v[0]),s=1.;for(int i=0,j=${n - 1};i<${n};j=i,i++){vec2 e=v[j]-v[i],w=p-v[i],b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);d=min(d,dot(b,b));bvec3 c=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s=-s;}return s*sqrt(d);}`)
      .replace('#include <color_fragment>', `
vec3 p=vB,n=normalize(vN2),C=uC;gR=.26+.05*vn(p*3.);gM=.30;gE=vec3(0.);float ax=abs(p.x),L=uD.x,W=uD.y;float aa=fwidth(p.y)+fwidth(p.z)+.002;
float g=sdG(p.zy);bool bed=uTr>.5&&p.z<.58;
if(bed){C=p.y>.77?vec3(.20,.33,.42):vec3(.05);gR=.6;float rb=step(.86,fract(p.z*2.4));C*=1.-.3*rb;}
else{
 if(uSt>.5){float b=smoothstep(aa,0.,abs(p.y-.72)-.11);C=mix(C,uS,b*step(ax,9.));}
 bool gl=false;
 if(p.y>${belt.toFixed(3)}){
  if(abs(n.x)>.55){gl=g<-.062&&abs(p.z-(${pil.toFixed(2)}))>.035;}
  else if(p.y<${(top - .05).toFixed(3)}&&abs(n.z)>.18){float hw=W*${o.truck ? '.97' : '.90'}-(p.y-.92)*${o.truck ? '.10' : '.36'}-.10;gl=ax<hw;}
 }
 if(gl){C=vec3(.012,.018,.021);gR=.05;gM=0.;float sh=smoothstep(.0,.5,vn(p*2.));C+=.01*sh;}
 else{
  float seam=0.;if(abs(n.x)>.5&&p.y>.30){${(o.truck ? [.78, 1.72] : m.L > 2 ? [.62, -.42, -1.22] : [.55, -.55]).map(z => `seam=max(seam,smoothstep(.009+aa*.5,.004,abs(p.z-(${z.toFixed(2)}))));`).join('')}seam*=step(p.y,${(belt + .02).toFixed(2)});
   ${(o.truck ? [.95] : m.L > 2 ? [-.28, -1.08] : [-.40]).map(z => `if(abs(p.z-(${z.toFixed(2)}))<.085&&abs(p.y-${(belt - .13).toFixed(3)})<.016){C=vec3(.6);gM=.9;gR=.2;}`).join('')}}
  C=mix(C,vec3(.01),seam*.85);
  float tz=min(length(vec2(p.z-uD.z,p.y-uD.w)),length(vec2(p.z+uD.z,p.y-uD.w)));if(tz<uD.w+.085&&ax>W*.62){C=vec3(.018);gR=.7;gM=0.;}
  if(p.y<.34){C=vec3(.02);gR=.65;gM=0.;}
  float fr=p.z-(L-.42),rr=-(p.z+(L-.34));float fy=${o.truck ? '.78' : m.H < 1.35 ? '.58' : '.70'};
  if(fr>0.&&n.z>.15){
   vec2 h=vec2(ax-W*.70,p.y-fy-.05*(ax-W*.7));float hl=max(abs(h.x)-W*.21,abs(h.y)-.062);
   if(hl<0.){float k=smoothstep(0.,-.02,hl);C=mix(vec3(.02),vec3(.75,.80,.82),step(.35,fract(h.x*14.))*k);gR=.08;gM=.4;gE=vec3(1.,.93,.78)*uL*4.*k;}
   else if(ax<W*.47&&abs(p.y-fy+.01)<.055){C=vec3(.015);gE=vec3(0.);C+=.25*step(.7,fract(p.y*42.));gM=.6;}
   else if(ax<W*.62&&p.y>.36&&p.y<fy-.13){C=vec3(.02)+.03*step(.5,fract(p.y*30.));gR=.6;}
   if(ax<.25&&abs(p.y-.47)<.055){C=vec3(.88);gM=0.;gR=.5;if(p.x>.20)C=vec3(.05,.2,.55);if(ax<.18&&abs(p.y-.47)<.03)C*=step(.45,vn(vec3(floor(p.x*34.),floor(p.y*70.),1.)*3.7));}
  }
  if(rr>0.&&n.z<-.15&&uTr<.5){
   vec2 h=vec2(ax-W*.66,p.y-fy-.10);if(max(abs(h.x)-W*.26,abs(h.y)-.048)<0.){C=vec3(.45,.02,.015);gR=.12;gE=vec3(1.,.04,.02)*(uL*.8+uBr*3.5);}else if(ax<W*.42&&abs(h.y)<.012){C=vec3(.45,.02,.015);gE=vec3(1.,.04,.02)*(uL*.8+uBr*2.);}
   if(ax<.25&&abs(p.y-.56)<.055){C=vec3(.88);gM=0.;if(ax<.18&&abs(p.y-.56)<.03)C*=step(.45,vn(vec3(floor(p.x*34.),floor(p.y*70.),1.)*3.7));}
  }
 }
}
float dst=fb(p*4.);C=mix(C,vec3(.20,.18,.15),smoothstep(.75,.25,p.y)*.35*dst);gR=mix(gR,.8,smoothstep(.7,.25,p.y)*.4*dst);
C=mix(C,vec3(.03),uDm*smoothstep(.35,.7,fb(p*3.)));gR=mix(gR,.9,uDm*.8);
diffuseColor.rgb=C;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE;');
  }; mt.customProgramCacheKey = () => 'car' + (o.truck ? 't' : '') + m.o; return mt;
}
export const KINDS = { sedan: { max: 36, acc: 9.5, grip: 7.5, hp: 220 }, hatch: { max: 31, acc: 8, grip: 8.5, hp: 180 }, coupe: { max: 46, acc: 14, grip: 8, hp: 200 }, truck: { max: 26, acc: 6, grip: 6.5, hp: 320 }, taxi: { base: 'sedan', max: 37, acc: 10, grip: 7.6, hp: 220 }, police: { base: 'sedan', max: 41, acc: 13, grip: 9, hp: 300 } };
const PAINT = ['#d9dcda', '#1c1f21', '#7f8a8d', '#1f4d57', '#8a2f25', '#c7bda5', '#2f3d4f', '#5a6b52', '#d7a63a'];
export class Car {
  constructor(scene, kind, paint) {
    this.kind = kind; const K = this.K = KINDS[kind], b = K.base || kind, m = this.m = META[b]; this.L = m.L; this.W = m.W; paint = paint || (kind === 'taxi' ? '#d97a1f' : kind === 'police' ? '#e8ebe8' : kind === 'truck' ? ['#d9dcda', '#2f5d8a', '#c9cdc6'][Math.random() * 3 | 0] : PAINT[Math.random() * PAINT.length | 0]); this.paint = paint;
    this.g = new THREE.Group(); this.body = new THREE.Group(); this.g.add(this.body); this.mat = carMat(m, paint, { truck: b === 'truck', stripe: kind === 'police' ? '#0f5c63' : 0 }); const me = this.mesh = new THREE.Mesh(geom(b), this.mat); me.castShadow = me.receiveShadow = true; this.body.add(me);
    this.wh = []; for (const z of [1, -1])for (const x of [1, -1]) { const w = new THREE.Mesh(wheelGeo(), WM); w.scale.set(.62 * m.r / .33 * .55, m.r, m.r); w.position.set(x * (m.W - .13), m.r, z * m.ax); w.castShadow = true; w.rotation.order = 'YXZ'; this.g.add(w); this.wh.push(w); }
    if (kind === 'taxi') { const s = new THREE.Mesh(new THREE.BoxGeometry(.55, .15, .2), new THREE.MeshStandardMaterial({ color: '#fff3d0', emissive: '#ffd070', emissiveIntensity: .8 })); s.position.set(0, m.H + .06, -.3); this.body.add(s); }
    if (kind === 'police') { this.bar = [-1, 1].map(k => { const s = new THREE.Mesh(new THREE.BoxGeometry(.5, .12, .24), new THREE.MeshStandardMaterial({ color: k < 0 ? '#a01810' : '#0f5c8a', emissive: k < 0 ? '#ff2010' : '#1090ff', emissiveIntensity: 0 })); s.position.set(k * .28, m.H + .05, -.25); this.body.add(s); return s; }); }
    this.pos = this.g.position; this.yaw = 0; this.v = new THREE.Vector3(); this.w = 0; this.st = 0; this.hp = K.hp; this.rot = 0; this.roll = 0; this.pit = 0; this.driver = null; this.dead = 0; this.y = 0; this.siren = 0; scene.add(this.g);
  }
  f(o = new THREE.Vector3()) { return o.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  // 운전 물리: 앞뒤 가속과 옆 미끄러짐을 나누어 다룬다
  drive(dt, th, st, hb) {
    const K = this.K, s = Math.sin(this.yaw), c = Math.cos(this.yaw); let vf = this.v.x * s + this.v.z * c, vr = this.v.x * c - this.v.z * s; const d = this.hp < 60 ? .7 : 1;
    if (th > 0) vf += (vf < 0 ? 20 : K.acc * d * (1 - Math.min(1, vf / K.max))) * th * dt; else if (th < 0) vf += (vf > .5 ? -22 : -K.acc * .6 * (1 - Math.min(1, -vf / 11))) * -th * dt; else vf -= Math.sign(vf) * Math.min(Math.abs(vf), 1.6 * dt); vf *= 1 - .06 * dt; if (hb) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 9 * dt);
    this.st += (st * .58 / (1 + Math.abs(vf) * .045) - this.st) * Math.min(1, dt * 9); const tgt = vf * Math.tan(this.st) / (this.m.ax * 2) * (hb ? 1.5 : 1); this.w += (tgt - this.w) * Math.min(1, dt * (hb ? 4 : 9)); vr *= Math.exp(-dt * (hb ? 1.4 : K.grip)); this.yaw += this.w * dt;
    const s2 = Math.sin(this.yaw), c2 = Math.cos(this.yaw); this.v.set(s2 * vf + c2 * vr, 0, c2 * vf - s2 * vr); this.pos.addScaledVector(this.v, dt); this.br = th < 0 && vf > .5 || hb ? 1 : 0; this.slip = Math.abs(vr); this.vf = vf; this.ac = (th > 0 ? 1 : th < 0 ? -1 : 0);
  }
  corners() { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), W = this.W, L = this.L, r = []; for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1], [1, .5], [-1, .5], [1, -.5], [-1, -.5]]) r.push([this.pos.x + c * x * W + s * z * L, this.pos.z - s * x * W + c * z * L]); return r; }
  has(x, z, m = 0) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), dx = x - this.pos.x, dz = z - this.pos.z, a = dx * c - dz * s, b = dx * s + dz * c; return Math.abs(a) < this.W + m && Math.abs(b) < this.L + m ? [a, b] : null; }
  bump(px, pz, nx, nz, e = .25) { const rx = px - this.pos.x, rz = pz - this.pos.z, vx = this.v.x + this.w * rz, vz = this.v.z - this.w * rx, vn = vx * nx + vz * nz; if (vn >= 0) return 0; const rn = rz * nx - rx * nz, I = 2.2, j = -(1 + e) * vn / (1 + rn * rn / I * .35); this.v.x += nx * j; this.v.z += nz * j; this.w += rn * j / I * .28; return -vn; }
  collide(world) { let imp = 0; for (const [x, z] of this.corners()) for (const b of world.near(x, z)) { if (b.y1 < .35 || b.y0 > 1.4 || x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue; const a = [x - b.x0, b.x1 - x, z - b.z0, b.z1 - z], m = a.indexOf(Math.min(...a)), nx = m === 0 ? -1 : m === 1 ? 1 : 0, nz = m === 2 ? -1 : m === 3 ? 1 : 0; this.pos.x += nx * (a[m] + .005); this.pos.z += nz * (a[m] + .005); imp = Math.max(imp, this.bump(x, z, nx, nz)); }
    // 기둥처럼 가는 물체
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw); for (const b of world.around(this.pos.x, this.pos.z, this.L)) { if (b.x1 - b.x0 > .8 || b.z1 - b.z0 > .8 || b.y1 < .35) continue; const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, h = this.has(x, z, .1); if (!h) continue; const ex = this.W + .1 - Math.abs(h[0]), ez = this.L + .1 - Math.abs(h[1]); let nx, nz, e; if (ex < ez) { const k = -Math.sign(h[0]); nx = c * k; nz = -s * k; e = ex; } else { const k = -Math.sign(h[1]); nx = s * k; nz = c * k; e = ez; } this.pos.x += nx * e; this.pos.z += nz * e; imp = Math.max(imp, this.bump(x, z, nx, nz)); } return imp; }
  view(dt, world, t) {
    const vf = this.vf || 0, m = this.m; this.rot += vf / m.r * dt; this.wh.forEach((w, i) => { w.rotation.x = this.rot; w.rotation.y = i < 2 ? this.st : 0; }); const gy = world ? world.ground(this.pos.x, this.pos.z) : 0; this.y += (gy - this.y) * Math.min(1, dt * 12); this.pos.y = this.y; this.g.rotation.y = this.yaw; this.roll += (-(this.w * vf) * .006 - this.roll) * Math.min(1, dt * 7); this.pit += (-(this.ac || 0) * .022 * Math.min(1, 8 / (Math.abs(vf) + 4)) - this.pit) * Math.min(1, dt * 6); this.body.rotation.set(this.pit, 0, this.roll); this.body.position.y = Math.sin(t * 34) * .002 * (this.driver ? 1 : 0);
    const u = this.mat.userData.u; u.uL.value = this.dead ? 0 : this.driver && world && world.night > .15 || this.lights ? 1 : 0; u.uBr.value = this.dead ? 0 : this.br || 0; u.uDm.value = this.dead ? 1 : Math.max(0, .55 - this.hp / this.K.hp) * .8; if (this.bar) this.bar.forEach((b, i) => b.material.emissiveIntensity = this.siren && (Math.floor(t * 7) + i) % 2 ? 7 : .15);
  }
  dispose(scene) { scene.remove(this.g); this.mat.dispose(); }
}
