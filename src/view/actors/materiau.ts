// Matières des acteurs : la peau, les cheveux et TOUTES les armures partagent une seule matière et trois piles de textures,
// donc un personnage complet = un seul appel de dessin. Les effets (éclat, dissolution, aura) valent aussi pour les monstres.
import * as THREE from 'three';
import type { ViewCtx } from '../types';

/** uImpact : point touché (repère monde) et rayon de l'éclat ; rayon nul = éclat sur tout le corps, en liseré */
export interface Effets { uFlash: { value: THREE.Vector4 }; uImpact: { value: THREE.Vector4 }; uDiss: { value: number }; uAura: { value: THREE.Vector4 }; uTemps: { value: number }; uOpac: { value: number } }
export const nouveauxEffets = (uTemps: { value: number }): Effets => ({ uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uImpact: { value: new THREE.Vector4() }, uDiss: { value: 0 }, uAura: { value: new THREE.Vector4(0, 0, 0, 0) }, uTemps, uOpac: { value: 1 } });
/** lumière de lisibilité, commune à tous les corps : appoint et liseré teintés par l'ambiance du lieu, pour qu'une armure noire se détache dans une crypte ou la nuit */
export const LISIBLE = { value: new THREE.Color(0, 0, 0) };
const COUL = new THREE.Color(), PARTOUT = new THREE.Vector4();
export function eclaire(e: Effets, couleur: string, impact = PARTOUT) { COUL.set(couleur); e.uFlash.value.set(COUL.r, COUL.g, COUL.b, 1); e.uImpact.value.copy(impact); }

const BRUIT = /* glsl */`
uniform vec3 uLisible; uniform vec4 uFlash; uniform vec4 uImpact; uniform float uDiss; uniform vec4 uAura; uniform float uTemps; uniform float uOpac; varying vec3 vRepos;
float hA(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float bA(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hA(i),hA(i+vec3(1,0,0)),f.x),mix(hA(i+vec3(0,1,0)),hA(i+vec3(1,1,0)),f.x),f.y),mix(mix(hA(i+vec3(0,0,1)),hA(i+vec3(1,0,1)),f.x),mix(hA(i+vec3(0,1,1)),hA(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;
// tramage pour l'apparition et le camouflage : pas de tri de transparence
const COUPE = /* glsl */`
float dissB=0.; if(uDiss>0.){ float nD=bA(vRepos*9.)*.7+bA(vRepos*27.)*.3-vRepos.y*.12; float s=uDiss*1.25-.22; if(nD<s) discard; dissB=1.-smoothstep(0.,.07,nD-s); }
if(uOpac<.995){ vec2 pD=mod(gl_FragCoord.xy,4.); float dD=fract(dot(floor(pD),vec2(.5,.25))+floor(pD.y*.5)*.125+floor(pD.x*.5)*.0625); if(dD>=uOpac) discard; }
`;
const FIN = /* glsl */`
{ float fr=pow(1.-saturate(dot(nonPerturbedNormal,normalize(vViewPosition))),3.);
  vec3 baseL=diffuseColor.rgb+.035; totalEmissiveRadiance+=uLisible*(baseL*(.55+.45*normal.y)+fr*(.08+baseL*1.6));
  totalEmissiveRadiance+=uAura.rgb*uAura.a*fr*(.75+.25*sin(uTemps*3.+vRepos.y*4.));
  totalEmissiveRadiance+=vec3(1.,.42,.1)*dissB*4.;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.04,.03,.03),dissB*.8);
  if(uFlash.a>0.) totalEmissiveRadiance+=uFlash.rgb*uFlash.a*(uImpact.w>0.?(.5+fr)*pow(saturate(1.-distance((viewMatrix*vec4(uImpact.xyz,1.)).xyz,-vViewPosition)/uImpact.w),1.5):.06+fr*1.1); }
`;

/** Greffe un traitement par-dessus celui de ctx.prepare sans l'écraser. */
function greffe<M extends THREE.Material>(m: M, cle: string, f: (s: THREE.WebGLProgramParametersWithUniforms) => void): M {
  const avant = m.onBeforeCompile, k = m.customProgramCacheKey.call(m);
  m.onBeforeCompile = (s, r) => { avant.call(m, s, r); f(s); };
  m.customProgramCacheKey = () => k + '|' + cle; return m;
}
const coeur = (s: THREE.WebGLProgramParametersWithUniforms, e: Effets) => {
  Object.assign(s.uniforms, e); s.uniforms.uLisible = LISIBLE;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRepos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRepos=position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + BRUIT).replace('#include <map_fragment>', COUPE + '#include <map_fragment>').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + FIN);
};
/** matière de monstre, monture, arme : copie propre à l'acteur, même programme pour tous */
export function matiereActeur(ctx: ViewCtx, src: THREE.Material, e: Effets): THREE.Material {
  const m = src.clone(); m.onBeforeCompile = () => {}; if (m.name === 'voile') translucide(m); ctx.prepare(m); return greffe(m, 'acteur3', (s) => coeur(s, e));
}

/** membrane d'aile : le soleil vu de l'autre côté colore la peau */
export function translucide(m: THREE.Material) {
  greffe(m, 'voile', (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{ vec3 lT=directionalLights[0].direction; float dT=saturate(-dot(normal,lT)),hT=pow(saturate(-dot(normalize(vViewPosition),lT)),6.); reflectedLight.directDiffuse+=directionalLights[0].color*pow(diffuseColor.rgb,vec3(.8))*(dT*RECIPROCAL_PI+hT*.12)*.6; }
#endif`); });
}
export interface Piles { coul: THREE.DataArrayTexture; rel: THREE.DataArrayTexture; mat: THREE.DataArrayTexture }
/** matière commune des héros : échantillonne les piles à la couche du sommet, applique les deux teintes et la lueur */
export function matiereHeros(ctx: ViewCtx, piles: Piles, e: Effets): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }); ctx.prepare(m);
  return greffe(m, 'heros3', (s) => {
    coeur(s, e); s.uniforms.pCoul = { value: piles.coul }; s.uniforms.pRel = { value: piles.rel }; s.uniforms.pMat = { value: piles.mat };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec2 aUv; attribute float aCouche; attribute vec4 aT1; attribute vec4 aT2; attribute vec4 aLueur; varying vec3 vP; flat varying vec3 vT1; flat varying vec3 vT2; flat varying vec4 vLu; flat varying float vPeau;`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvP=vec3(aUv,aCouche); vT1=pow(aT1.rgb,vec3(2.2)); vT2=pow(aT2.rgb,vec3(2.2)); vLu=vec4(pow(aLueur.rgb,vec3(2.2)),aLueur.a); vPeau=1.-aT1.a;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform highp sampler2DArray pCoul; uniform highp sampler2DArray pRel; uniform highp sampler2DArray pMat; varying vec3 vP; flat varying vec3 vT1; flat varying vec3 vT2; flat varying vec4 vLu; flat varying float vPeau;
mat3 repereA(vec3 p,vec3 N,vec2 uv){ vec3 q0=dFdx(p),q1=dFdy(p); vec2 a=dFdx(uv),b=dFdy(uv); vec3 q1p=cross(q1,N),q0p=cross(N,q0); vec3 T=q1p*a.x+q0p*b.x,B=q1p*a.y+q0p*b.y; float d=max(dot(T,T),dot(B,B)); float k=d==0.?0.:inversesqrt(d); return mat3(T*k,B*k,N); }`)
      .replace('#include <map_fragment>', `vec4 cA=texture(pCoul,vP); vec3 rA=texture(pRel,vP).rgb,mA=texture(pMat,vP).rgb; float cT=(cA.a-.35)/.65,c1=saturate(cT*2.-1.),c2=saturate(1.-cT*2.);
c1=smoothstep(.12,.88,c1); c2=smoothstep(.12,.88,c2);
diffuseColor.rgb=cA.rgb*mix(vec3(1.),vT1*1.6,c1)*mix(vec3(1.),vT2*1.6,c2);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rA.b,.08,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mA.r;')
      .replace('#include <normal_fragment_maps>', `{ vec3 nA=vec3(rA.r*2.-1.,1.-rA.g*2.,0.); nA.z=sqrt(saturate(1.-dot(nA.xy,nA.xy))); mat3 rp=repereA(-vViewPosition,normal,vP.xy); normal=normalize(rp*nA); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float pu=.8+.2*sin(uTemps*2.2+vRepos.y*5.); float gl=mA.b*mA.b*vLu.a; diffuseColor.rgb*=1.-.65*gl; totalEmissiveRadiance+=vLu.rgb*gl*2.4*pu;
  float nv=saturate(dot(normal,normalize(vViewPosition))); totalEmissiveRadiance+=diffuseColor.rgb*vPeau*pow(1.-nv,2.5)*.10*vec3(1.4,.8,.6); }`);
  });
}
