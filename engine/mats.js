// Procedural textures (no image files): colour variation and relief computed in the shader from the object's own shape.
import * as THREE from 'three';
export const NOISE = `float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.5+vn(p*2.03+7.)*.27+vn(p*4.1+3.)*.15+vn(p*8.3)*.08;}\n`;
// H = height for the relief, T = colour multiplier/tint. n = object normal.
const KIND = {
  plaster: [`return fbm(p*9.)*.5+vn(p*46.)*.25+smoothstep(.55,.75,fbm(p*2.3))*.18;`, `c*=.86+.26*fbm(p*2.2); c=mix(c,c*vec3(.86,.78,.72),smoothstep(.5,.8,fbm(p*1.1+4.))*.45);`, .02, 40.],
  tile: [`vec2 g=abs(fract(p.xz/.7)-.5); return -smoothstep(.455,.49,max(g.x,g.y))*1.5+fbm(p*14.)*.35;`, `vec3 id=vec3(floor(p.xz/.7),1.); vec2 g=abs(fract(p.xz/.7)-.5); float e=smoothstep(.45,.485,max(g.x,g.y)); c*=.84+.26*h1(id*7.3); c=mix(c,c*vec3(1.06,.86,.72),h1(id*3.1)*.7); c*=.88+.22*fbm(p*7.); c=mix(c,vec3(.55,.37,.27),e*.8);`, .02, 30.],
  wood: [`vec3 q=p*vec3(3.,34.,34.);return fbm(q)*.8+sin((p.y+p.z+fbm(p*vec3(1.2,7.,7.))*.35)*60.)*.12;`, `float w=fbm(p*vec3(2.4,26.,26.)); c*=.68+.6*w; c=mix(c,c*vec3(.7,.55,.42),smoothstep(.6,.75,fbm(p*vec3(1.,9.,9.)))*.6);`, .012, 40.],
  roof: [`float u=(abs(n.x)>abs(n.z)?p.z:p.x),r=floor(p.y*6.5),x=fract(u*4.2+mod(r,2.)*.5)-.5;return sqrt(max(0.,.25-x*x))*1.5-fract(p.y*6.5)*.9;`, `float u=(abs(n.x)>abs(n.z)?p.z:p.x),r=floor(p.y*6.5); float id=h1(vec3(floor(u*4.2+mod(r,2.)*.5),r,3.)); float x=fract(u*4.2+mod(r,2.)*.5)-.5; c*=.76+.4*id; c*=mix(.55,1.,smoothstep(.5,.3,abs(x)))*mix(1.05,.72,smoothstep(.75,1.,fract(p.y*6.5)));`, .05, 14.],
  brick: [`float r=floor(p.y*9.);vec2 q=vec2(fract((abs(n.x)>.5?p.z:p.x)*4.+mod(r,2.)*.5),fract(p.y*9.));return -max(smoothstep(.44,.5,abs(q.x-.5)),smoothstep(.36,.48,abs(q.y-.5)))+fbm(p*30.)*.3;`, `float r=floor(p.y*9.),k=(abs(n.x)>.5?p.z:p.x)*4.+mod(r,2.)*.5;float m=max(smoothstep(.44,.5,abs(fract(k)-.5)),smoothstep(.36,.48,abs(fract(p.y*9.)-.5)));c*=.75+.45*h1(vec3(floor(k),r,1.));c=mix(c,vec3(.8,.72,.62),m*.8);`, .02, 24.],
  fabric: [`return (sin(p.x*420.)*sin(p.y*420.)+sin(p.z*420.)*sin(p.y*420.+1.))*.07+fbm(p*8.)*1.1;`, `c*=.82+.3*fbm(p*9.)+.05*sin(p.x*260.)*sin(p.y*260.+p.z*260.)*clamp(1.4-length(fwidth(p))*160.,0.,1.);`, .012, 60.],
  paint: [`return fbm(p*7.)*.35+vn(p*60.)*.08-smoothstep(.72,.8,fbm(p*11.+9.))*.5;`, `c*=.9+.18*fbm(p*4.); float s=smoothstep(.66,.72,fbm(p*vec3(13.,5.,13.)+9.)); c=mix(c,c*.55+vec3(.18,.15,.13),s*.5);`, .01, 40.],
  felt: [`return vn(p*150.)*.5+vn(p*320.)*.4+fbm(p*30.)*.4;`, `c*=.74+.34*vn(p*170.)+.16*fbm(p*24.);`, .006, 90.],
  nose: [`vec3 q=p*95.;return -smoothstep(.2,.8,vn(q))*.32;`, `c*=.8+.3*vn(p*95.);`, .006, 90.],
  tongue: [`return vn(p*190.)*.5-exp(-p.x*p.x*9000.)*1.6;`, `c*=.86+.2*vn(p*70.); c*=1.-.3*exp(-p.x*p.x*7000.);`, .006, 90.],
  leaf: [`return vn(p*50.)*.4;`, `c*=.72+.5*vn(p*5.+vI*9.); c=mix(c,c*vec3(1.35,1.2,.6),vI*.35);`, .004, 60.],
};
export function tex(color, kind, o = {}) { const { bump = 1, world = false, sway = 0, ...rest } = o, [H, T, B, F] = KIND[kind], m = new THREE.MeshPhysicalMaterial({ color, roughness: .82, ...rest }); m.userData.u = { uT: { value: 0 }, uGust: { value: 0 } };
  m.onBeforeCompile = s => { s.uniforms.uBump = { value: B * bump }; s.uniforms.uT = m.userData.u.uT; s.uniforms.uGust = m.userData.u.uGust;
    s.vertexShader = 'varying vec3 vT,vTN; varying float vI; uniform float uT,uGust;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vT=${world ? '(modelMatrix*vec4(position,1.)).xyz' : 'position'}; vTN=normal; vI=0.;
      #ifdef USE_INSTANCING
        vI=fract(instanceMatrix[3].x*13.7+instanceMatrix[3].y*7.3+instanceMatrix[3].z*3.1);
      #endif
      ${sway ? `float sw=uT*(1.6+uGust*9.)+vI*6.28; transformed+=vec3(sin(sw),cos(sw*1.3)*.4,cos(sw*.8))*${sway.toFixed(3)}*(1.+uGust*3.);` : ''}`);
    s.fragmentShader = 'varying vec3 vT,vTN; varying float vI; uniform float uBump;\n' + NOISE + `float H(vec3 p,vec3 n){${H}}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{vec3 p=vT,n=normalize(vTN),c=diffuseColor.rgb;${T} diffuseColor.rgb=c;}`)
      .replace('#include <normal_fragment_maps>', `{float fade=clamp(1.2-length(fwidth(vT))*1.6*${F.toFixed(1)},0.,1.),hh=H(vT,normalize(vTN))*uBump*fade;vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1);vec3 gr=sign(det)*(dFdx(hh)*r1+dFdy(hh)*r2);normal=normalize(abs(det)*normal-gr);}`); };
  m.customProgramCacheKey = () => 'tex' + kind + world + sway; return m; }
