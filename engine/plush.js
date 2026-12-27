// Plush characters: smooth blended shapes (signed distance fields) turned into meshes, plus short shell fur.
import * as THREE from 'three'; import { tex, NOISE } from './mats.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
// Blob: {c:[x,y,z], r:[rx,ry,rz], q?:[ax,ay,az]} (q = rotation in radians), or a limb {a:[..], b:[..], r:[ra,rb]}.
function compileBlob(b) {
  if (b.a) { const a = V(...b.a), d = V(...b.b).sub(a), L = d.lengthSq(); return p => { const x = p.x - a.x, y = p.y - a.y, z = p.z - a.z, t = Math.min(1, Math.max(0, (x * d.x + y * d.y + z * d.z) / L)); return Math.hypot(x - d.x * t, y - d.y * t, z - d.z * t) - (b.r[0] + (b.r[1] - b.r[0]) * t); }; }
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(b.q || [0, 0, 0]))).invert(), v = V(0, 0, 0), [rx, ry, rz] = b.r;
  return p => { v.set(p.x - b.c[0], p.y - b.c[1], p.z - b.c[2]).applyMatrix4(m); const k0 = Math.hypot(v.x / rx, v.y / ry, v.z / rz), k1 = Math.hypot(v.x / rx / rx, v.y / ry / ry, v.z / rz / rz); return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
}
// Naive surface nets: one vertex per crossed cell, averaged edge crossings.
// Height field of a blob body seen from the front: z of the skin at (x, y), with optional balls resting on it
export function front(blobs, k = .12, balls = []) { const fs = blobs.map(compileBlob), p = V(0, 0, 0), f = (x, y, z) => { let d = 1e9; p.set(x, y, z); for (const q of fs) d = smin(d, q(p), k); for (const b of balls) d = Math.min(d, Math.hypot(x - b[0], y - b[1], z - b[2]) - b[3]); return d; }; return (x, y) => { let z = 1.2; for (let i = 0; i < 90 && z > -.6; i++) { const d = f(x, y, z); if (d < .0008) break; z -= Math.max(.0008, d * .7); } return z; }; }
const HQ = +(new URLSearchParams(globalThis.location?.search).get('hq') || 1); // finer meshes for stills
export function blobGeometry(blobs, { k = .12, res = 54, color = '#ffffff', paint = [], trim = [] } = {}) {
  res = Math.round(res * HQ);
  const fs = blobs.map(compileBlob), sdf = p => { let d = 1e9; for (const f of fs) d = smin(d, f(p), k); return d; };
  const box = new THREE.Box3(); for (const b of blobs) for (const [c, r] of b.a ? [[b.a, b.r[0]], [b.b, b.r[1]]] : [[b.c, Math.max(...b.r)]]) { box.expandByPoint(V(...c).addScalar(r + .06)); box.expandByPoint(V(...c).addScalar(-r - .06)); }
  const size = box.getSize(V(0, 0, 0)), h = Math.max(size.x, size.y, size.z) / res, n = [size.x, size.y, size.z].map(s => Math.ceil(s / h) + 2), at = (i, j, l) => i + n[0] * (j + n[1] * l), g = new Float32Array(n[0] * n[1] * n[2]), p = V(0, 0, 0);
  for (let l = 0; l < n[2]; l++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) g[at(i, j, l)] = sdf(p.set(box.min.x + i * h, box.min.y + j * h, box.min.z + l * h));
  const pos = [], idx = [], cell = new Int32Array(g.length).fill(-1);
  for (let l = 0; l < n[2] - 1; l++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let x = 0, y = 0, z = 0, c = 0; const v = (a, b, d) => g[at(i + a, j + b, l + d)];
    for (let e = 0; e < 12; e++) { const ax = e >> 2, u = e & 1, w = (e >> 1) & 1, s = ax === 0 ? [0, u, w] : ax === 1 ? [u, 0, w] : [u, w, 0], t = [...s]; t[ax] = 1; const p0 = v(...s), p1 = v(...t); if ((p0 < 0) !== (p1 < 0)) { const f = p0 / (p0 - p1); x += s[0] + (t[0] - s[0]) * f; y += s[1] + (t[1] - s[1]) * f; z += s[2] + (t[2] - s[2]) * f; c++; } }
    if (c) { cell[at(i, j, l)] = pos.length / 3; pos.push(box.min.x + (i + x / c) * h, box.min.y + (j + y / c) * h, box.min.z + (l + z / c) * h); }
  }
  const quad = (a, b, c, d, f) => { if (Math.min(a, b, c, d) < 0) return; f ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let l = 1; l < n[2] - 1; l++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const s = g[at(i, j, l)] < 0;
    if (s !== g[at(i + 1, j, l)] < 0) quad(cell[at(i, j - 1, l - 1)], cell[at(i, j, l - 1)], cell[at(i, j, l)], cell[at(i, j - 1, l)], s);
    if (s !== g[at(i, j + 1, l)] < 0) quad(cell[at(i - 1, j, l - 1)], cell[at(i - 1, j, l)], cell[at(i, j, l)], cell[at(i, j, l - 1)], s);
    if (s !== g[at(i, j, l + 1)] < 0) quad(cell[at(i - 1, j - 1, l)], cell[at(i, j - 1, l)], cell[at(i, j, l)], cell[at(i - 1, j, l)], s); }
  const nor = [], col = [], base = new THREE.Color(color), e = h * .7, q = V(0, 0, 0), marks = paint.map(m => ({ f: compileBlob(m), c: new THREE.Color(m.col), s: m.soft ?? .05 })), cuts = trim.map(m => ({ f: compileBlob(m), l: m.l ?? .4 })), fl = [];
  for (let i = 0; i < pos.length; i += 3) { const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]], d = (a, b, c) => sdf(q.set(x + a, y + b, z + c)) - sdf(q.set(x - a, y - b, z - c)), v = V(d(e, 0, 0), d(0, e, 0), d(0, 0, e)).normalize(); nor.push(v.x, v.y, v.z);
    const c = base.clone(); q.set(x, y, z); for (const m of marks) c.lerp(m.c, THREE.MathUtils.smoothstep(-m.f(q), -m.s, m.s)); const ao = Math.min(1, Math.max(0, sdf(q.set(x + v.x * .13, y + v.y * .13, z + v.z * .13)) / .13)); c.multiplyScalar(.62 + .38 * ao); col.push(c.r, c.g, c.b); let L = 1; q.set(x, y, z); for (const m of cuts) L = Math.min(L, THREE.MathUtils.lerp(m.l, 1, THREE.MathUtils.smoothstep(m.f(q), -.02, .07))); fl.push(L); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('aL', new THREE.Float32BufferAttribute(fl, 1)); geo.setIndex(idx); return geo;
}
const SHELLS = 32;
// Every furry part can bend at two soft joints (elbow and wrist, knee and ankle, tail, ear). r = rotation vector of each joint.
const BEND = `uniform vec4 uP[3],uA[3]; uniform vec3 uR[3]; uniform vec4 uF; uniform float uX;
vec3 rv(vec3 v,vec3 r){float a=length(r);if(a<1e-4)return v;vec3 k=r/a;return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.-cos(a));}
void bendIt(inout vec3 p,inout vec3 n){float q0=(p.x-uF.x)*uF.y/uF.z;if(uF.w>0.){float ix=(1.-smoothstep(-.44,-.26,q0))*uF.w,ft=max(0.,dot(p-uP[2].xyz,uA[2].xyz));p+=uA[2].xyz*ft*uX*ix;}for(int i=2;i>=0;i--){float w=smoothstep(-uA[i].w,uA[i].w,dot(p-uP[i].xyz,uA[i].xyz));if(i==2)w*=mix(1.,smoothstep(-.44,-.26,q0),uF.w);vec3 r=uR[i]*w;p=uP[i].xyz+rv(p-uP[i].xyz,r);n=rv(n,r);}}\n`;
// A mouth sculpted into the head: the lips are a fold in the surface, the jaw drops, corners and cheeks follow the smile.
// uM = (0, y, z, half width) of the lips at rest; uJ = open, smile, wide (ee) or round (oo), sneer (one corner)
const MOUTHV = `uniform vec4 uM,uJ;
float mcv(float x){float q=x/uM.w;return uM.y+uM.w*(.26*q*q+.13*exp(-q*q*16.));}
vec3 mdef(vec3 p){float w=uM.w,x=p.x,ax=abs(x),q=ax/w,d=p.y-mcv(clamp(x,-w*1.1,w*1.1)),fz=smoothstep(uM.z-2.3*w,uM.z-1.1*w,p.z);if(fz<=0.)return p;
 float e=.016,L=smoothstep(e,-e,d),T=pow(max(0.,1.-q*q),.55),T2=exp(-q*q*.6),t=smoothstep(0.,w,-d),fall=smoothstep(-3.4*w,-1.2*w,d);
 float jaw=uJ.x*.95*w*mix(T,T2,t)*fall*L*fz,up=uJ.x*.14*w*T*(1.-L)*exp(-d*d/(w*w*.5))*fz;vec3 r=p;r.y+=up-jaw;r.z-=jaw*.32;
 float sg=sign(x),s=uJ.y+uJ.w*sg,c=exp(-((ax-w)*(ax-w)+d*d)/(w*w*.36))*fz;r+=vec3(sg*.17,.42,-.1)*s*w*c;
 float ch=exp(-((ax-w*1.45)*(ax-w*1.45)+(d-w*.75)*(d-w*.75))/(w*w*.45))*fz;r+=vec3(sg*.1,.12,.2)*max(0.,s)*w*ch;
 float G=exp(-(x*x+d*d)/(w*w*1.7))*fz;r.x+=x*uJ.z*.2*G;r.z+=max(0.,-uJ.z)*.34*w*G;
 float in1=smoothstep(1.12,.9,q),fold=exp(-d*d/.00022)*in1*(1.-smoothstep(0.,.2,uJ.x)*.8),lip=exp(-(abs(d)-.036)*(abs(d)-.036)/.0005)*in1;r.z+=(-.026*fold+.011*lip)*fz;return r;}
float mfur(vec3 p){float w=uM.w,d=p.y-mcv(clamp(p.x,-w,w)),o=max(0.,abs(p.x)-w);return mix(1.,mix(.02,1.,smoothstep(.02,.1,sqrt(d*d+o*o))),smoothstep(uM.z-2.3*w,uM.z-1.1*w,p.z));}
void mbend(inout vec3 p,inout vec3 n){vec3 a=normalize(cross(n,vec3(.31,.9,.2))),b=cross(n,a),o=mdef(p),A=mdef(p+a*.014)-o,B=mdef(p+b*.014)-o,m=cross(A,B);p=o;if(dot(m,m)>1e-12)n=normalize(mix(n,normalize(m),.85));}\n`;
const MOUTHF = `uniform vec4 uM,uJ;float mcv(float x){float q=x/uM.w;return uM.y+uM.w*(.26*q*q+.13*exp(-q*q*16.));}
void mpaint(vec3 p,inout vec3 c){float w=uM.w,q=abs(p.x)/w,d=p.y-mcv(clamp(p.x,-w,w));if(p.z<uM.z-1.9*w)return;float gap=.016*smoothstep(0.,.2,uJ.x)*pow(max(0.,1.-q*q),.3);if(q<1.&&abs(d)<gap)discard;
 float in1=smoothstep(1.05,.93,q),k=abs(d)-gap,ln=1.-smoothstep(.002,.0085,k),sh=exp(-k*k/.0009);vec3 lip=mix(c*vec3(.62,.42,.42),vec3(.42,.13,.13),.35);c=mix(c,lip,sh*in1*(.45+.35*smoothstep(0.,.3,uJ.x)));c=mix(c,vec3(.1,.035,.035),ln*in1*(1.-.55*smoothstep(0.,.3,uJ.x)));
 float ph=(1.-smoothstep(.0025,.007,abs(p.x)))*step(0.,d)*smoothstep(w*1.1,w*.7,d);c=mix(c,c*.45,ph*.7);}\n`;
export function furMesh(geo, { len = .05, density = 60, droop = .35, rough = .8, bends = [], mouth = null, finger = null } = {}) {
  const v4 = (p, w) => new THREE.Vector4(p[0], p[1], p[2], w), B = [0, 1, 2].map(i => bends[i] || { p: [0, 0, 0], a: [0, 1, 0], s: 1 }), u = { uP: { value: B.map(b => v4(b.p, 0)) }, uA: { value: B.map(b => v4(b.a, b.s)) }, uR: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, uF: { value: finger || new THREE.Vector4(0, 1, 1, 0) }, uX: { value: .95 }, uM: { value: mouth || new THREE.Vector4(0, 0, 0, 1) }, uJ: { value: new THREE.Vector4() }, uG: { value: new THREE.Vector3(0, -droop, 0) }, uL: { value: len }, uD: { value: density } };
  const grp = new THREE.Group(); grp.userData = { u, droop }; const core = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); core.material.color.setScalar(.6); core.castShadow = core.receiveShadow = true; core.frustumCulled = false; grp.add(core); if (mouth) { const inner = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#4a0e18', side: THREE.BackSide })); inner.frustumCulled = false; grp.add(inner); }
  const vs = (s, shell) => { s.vertexShader = BEND + (mouth ? MOUTHV : '') + 'attribute float aL; uniform float uH,uL; uniform vec3 uG; varying vec3 vB,vN0; varying float vL;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 bp=position,bn=normal; bendIt(bp,bn); ' + (mouth ? 'mbend(bp,bn); ' : '') + 'vec3 objectNormal=bn;').replace('#include <begin_vertex>', `vB=position; vN0=normal; vL=aL; ${shell ? (mouth ? 'float fl=aL*mfur(position);' : 'float fl=aL;') + 'vec3 dir=normalize(bn+uG*uH*(.6+.8*uH)); vec3 transformed=bp+dir*uL*fl*uH;' : 'vec3 transformed=bp;'}`); };
  core.material.onBeforeCompile = s => { Object.assign(s.uniforms, u); vs(s, 0); s.fragmentShader = 'varying vec3 vB;\n' + (mouth ? MOUTHF : '') + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + (mouth ? 'mpaint(vB,diffuseColor.rgb);' : '')); }; core.material.customProgramCacheKey = () => 'furcore' + !!mouth;
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = BEND + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position,bn=normal; bendIt(transformed,bn);'); }; core.customDepthMaterial = dm;
  for (let i = 1; i <= SHELLS; i++) { const h = i / SHELLS, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u, { uH: { value: h } }); vs(s, 1);
      s.fragmentShader = (mouth ? MOUTHF : '') + `uniform float uH,uD,uL; varying vec3 vB,vN0; varying float vL; vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
        float sn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i).x,h3(i+vec3(1,0,0)).x,f.x),mix(h3(i+vec3(0,1,0)).x,h3(i+vec3(1,1,0)).x,f.x),f.y),mix(mix(h3(i+vec3(0,0,1)).x,h3(i+vec3(1,0,1)).x,f.x),mix(h3(i+vec3(0,1,1)).x,h3(i+vec3(1,1,1)).x,f.x),f.y),f.z);}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float tuft=sn(vB*13.),big=sn(vB*4.+5.);vec3 curl=vec3(sn(vB*9.+1.),sn(vB*9.+4.),sn(vB*9.+8.))-.5;
        vec3 N0=normalize(vN0),cd=vec3(0.,-1.,.0)+curl*1.5;cd-=N0*dot(cd,N0);vec3 g=(vB-cd*uL*vL*pow(uH,1.25)*1.15)*uD*1.3+curl*uH*uH*2.2,c0=floor(g-.5);if(uH>.88+.26*tuft)discard;float keep=0.,tone=1.,fw=length(fwidth(vB))*uD;for(int x=0;x<2;x++)for(int y=0;y<2;y++)for(int z=0;z<2;z++){vec3 c=c0+vec3(x,y,z),r=h3(c+17.);vec3 o=g-c-.12-.76*r;float d=length(o);float t=(.46+.4*r.x+.26*tuft)*(1.-d*1.04);if(t>uH&&t>keep){keep=t;tone=.76+.4*r.y+step(.93,r.z)*.22+dot(o,vec3(.42,.6,.45))*.42;}}tone=mix(tone,1.,smoothstep(.45,1.3,fw)*.8);float sh=smoothstep(.75,.2,vL);tone=mix(tone,1.,sh*.6);
        if(keep<=0.)discard; ${mouth ? 'mpaint(vB,diffuseColor.rgb);' : ''} float lum=mix(mix(.6,.9,sh),mix(1.24,1.1,sh),pow(uH,.75)); diffuseColor.rgb*=lum*tone*(.9+.2*big); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.1,1.02,.92),uH*.6);`)
      .replace('#include <emissivemap_fragment>', 'float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.5); vec3 VV=normalize(vViewPosition),LL=normalize((viewMatrix*vec4(5.2,6.6,5.4,0.)).xyz),HH=normalize(VV+LL),TT=normalize((viewMatrix*vec4(0.,-1.,0.,0.)).xyz+normal*.55);float kk=pow(max(0.,1.-dot(TT,HH)*dot(TT,HH)),26.)*max(0.,dot(normal,LL)+.25);totalEmissiveRadiance+=(diffuseColor.rgb*.8+.12)*fr*.3*uH+(diffuseColor.rgb*.7+.1)*kk*.2*uH*uH;'); };
    m.customProgramCacheKey = () => 'fur3' + !!mouth; const s = new THREE.Mesh(geo, m); s.receiveShadow = true; s.frustumCulled = false; s.renderOrder = -i - 2; grp.add(s); } core.renderOrder = -1; // characters first, tips before roots: whatever they hide is never shaded
  return grp;
}
export const smooth = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .45, clearcoat: .3, clearcoatRoughness: .4, ...o });
export function ball(r, mat, pos = [0, 0, 0], sc = [1, 1, 1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), mat); m.position.set(...pos); m.scale.set(...sc); m.castShadow = true; return m; }
// Big glossy eye with lids. look(x,y) in -1..1, open 0..1, pupil 0..1 (dilation), cheer lifts the lower lid
// Iris painted by angle and distance from the pupil: fibres, crypts, a dark outer ring and the light that gathers on the far side of the cornea
function irisMat(I) { const m = smooth('#ffffff', { roughness: .1, clearcoat: 1, clearcoatRoughness: .02 }); m.onBeforeCompile = s => { s.uniforms.uI = { value: I }; s.vertexShader = 'varying vec3 vE;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=position;'); s.fragmentShader = 'varying vec3 vE;uniform vec3 uI;\n' + NOISE + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 e=normalize(vE);float k=acos(clamp(e.y,-1.,1.))/.93;vec2 q=normalize(e.xz+1e-5);float f1=vn(vec3(q*9.,k*1.6)),f2=vn(vec3(q*24.+3.,k*2.2)),f3=vn(vec3(q*52.,k*3.));float fib=f1*.35+f2*.4+f3*.25;
    vec3 c=uI*(.42+1.15*fib);c=mix(c,uI*1.5+vec3(.16,.13,.08),smoothstep(.62,.5,k)*(.35+.6*f2));c=mix(c,c*.55,smoothstep(.55,.4,vn(vec3(q*5.+9.,k*5.)))*.45);
    float low=smoothstep(-.35,.95,q.y);c*=.62+.95*low;c+=uI*pow(low,3.)*smoothstep(.45,.72,k)*smoothstep(.96,.8,k)*.55;c*=1.-.93*smoothstep(.8,.97,k);c*=mix(.25,1.,smoothstep(.5,.6,k));diffuseColor.rgb=c; }`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*.22;'); }; m.customProgramCacheKey = () => 'iris'; return m; }
// White of the eye: warmer and darker towards the lids, never a flat white
function scleraMat() { const m = smooth('#fdfbff', { roughness: .08, clearcoat: 1, clearcoatRoughness: .03 }); m.onBeforeCompile = s => { s.vertexShader = 'varying vec3 vE;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=position;'); s.fragmentShader = 'varying vec3 vE;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 e=normalize(vE);diffuseColor.rgb*=mix(vec3(.78,.7,.74),vec3(1.),smoothstep(.75,.3,e.y));diffuseColor.rgb*=mix(vec3(.8,.7,.72),vec3(1.),smoothstep(.98,.6,length(e.xy))); }`); }; m.customProgramCacheKey = () => 'sclera'; return m; }
export function eye(r, iris, lid) {
  const g = new THREE.Group(), I = new THREE.Color(iris), gl = scleraMat(); g.add(ball(r, gl)); g.children[0].castShadow = false;
  const p = new THREE.Group(), cap = (ang, rr, mat, tilt = 0) => { const m = new THREE.Mesh(new THREE.SphereGeometry(rr, 48, 20, 0, 7, 0, ang), mat); m.rotation.x = Math.PI / 2 + tilt; return m; }, G = (c, o) => smooth(c, { roughness: .12, clearcoat: 1, clearcoatRoughness: .02, ...o });
  const pup = cap(.5, r * 1.03, G('#0b080b')); p.add(cap(.93, r * 1.008, irisMat(I)), pup);
  const w = new THREE.MeshBasicMaterial({ color: '#fff' }); const h1 = ball(r * .21, w, [r * .33, r * .42, r * .87]), h2 = ball(r * .085, w, [-r * .32, -r * .28, r * .95]); for (const h of [h1, h2]) { h.position.setLength(r * 1.035); h.lookAt(h.position.clone().multiplyScalar(2)); } g.add(h1, h2); /* glints lie flat on the cornea */ for (const c of g.children) c.castShadow = false; g.add(p);
  const mk = s => { const h = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(r * 1.075, 44, 22, 0, 7, 0, Math.PI / 2), tex(lid, 'felt', { roughness: .95, side: 2 })); if (s < 0) m.rotation.x = Math.PI; h.add(m); const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 1.075, r * (s > 0 ? .06 : .03), 10, 60), smooth(new THREE.Color(lid).multiplyScalar(s > 0 ? .22 : .6), { roughness: .8, clearcoat: 0 })); rim.rotation.x = Math.PI / 2; h.add(rim); g.add(h); return h; }; const up = mk(1), lo = mk(-1);
  g.userData = { look: (x, y) => p.rotation.set(-y * .45, x * .5, 0), pupil: k => pup.scale.set(1 + k * .3, 1, 1 + k * .3), open: (o, cheer = 0, slant = 0) => { up.rotation.x = THREE.MathUtils.lerp(.16, -1.3, o); up.rotation.z = slant; lo.rotation.x = THREE.MathUtils.lerp(.02, 1.4, Math.min(1, o * 1.1)) * (1 - cheer * .5); /* glints go out before a lid reaches them */ const a = THREE.MathUtils.smoothstep(-up.rotation.x, .42, .72), b = THREE.MathUtils.smoothstep(lo.rotation.x, .34, .5) * THREE.MathUtils.smoothstep(-up.rotation.x, -.12, .05); h1.visible = a > .01; h2.visible = b > .01; h1.scale.set(Math.max(a, .01), Math.max(a, .01), .22); h2.scale.set(Math.max(b, .01), Math.max(b, .01), .35); } }; g.userData.open(.85); return g;
}
