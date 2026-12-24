// Fond vivant : une illustration et sa carte de relief. La souris, le stick ou le temps y déplacent doucement l'œil ; le vent, la lumière et les cendres font le reste.
// Repli sans WebGL : l'image fixe. Une page masquée ne dessine plus.
import { IMAGES, reduit } from './commun';
import { h } from '../widgets';

const F = `#version 300 es
precision highp float;
uniform sampler2D im, re; uniform vec2 ecran, oeil; uniform float t, ratio, chaud; uniform vec2 soleil; out vec4 o;
float hz(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float bruit(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hz(i),hz(i+vec2(1,0)),f.x),mix(hz(i+vec2(0,1)),hz(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 q=gl_FragCoord.xy/ecran; q.y=1.-q.y; float r=ecran.x/ecran.y; vec2 uv=(q-.5)*(r>ratio?vec2(1.,ratio/r):vec2(r/ratio,1.))*.955+.5;
  vec2 d=oeil*vec2(.017,.011), p=uv+d*.5; float z=1.;
  for(int k=0;k<14;k++){ float v=texture(re,p).r; if(v>=z) break; z-=1./14.; p=uv+d*(.5-(1.-z)); }
  float pres=texture(re,p).r, vent=smoothstep(.45,.95,pres)*smoothstep(.55,1.,p.y);
  p.x+=vent*.0016*(sin(t*1.5+p.x*46.+p.y*20.)+.5*sin(t*2.7+p.x*90.)); 
  vec3 c=texture(im,p).rgb; float loin=1.-smoothstep(.0,.35,pres);
  float an=atan(p.y-soleil.y,(p.x-soleil.x)*ratio), ds=length((p-soleil)*vec2(ratio,1.));
  float rai=pow(bruit(vec2(an*7.,t*.10))*.6+bruit(vec2(an*17.-t*.05,3.))*.4,2.2);
  c+=chaud*vec3(1.,.66,.32)*rai*.26*exp(-ds*1.7)*(.06+1.2*loin);
  float br=bruit(p*vec2(5.,16.)+vec2(t*.05,0.))*bruit(p*vec2(9.,22.)-vec2(t*.03,0.)); c=mix(c,vec3(.93,.68,.45)*chaud+vec3(.7,.75,.82)*(1.-chaud),br*.24*smoothstep(.35,.6,p.y)*(1.-smoothstep(.6,.86,p.y))*loin);
  for(int k=0;k<3;k++){ float e=float(k), n=9.+e*7.; vec2 g=q*vec2(r,1.)*n+vec2(-t*(.32+.12*e)+oeil.x*(1.4-e*.4), t*(.22+.1*e)*(k==1?-1.:1.)); vec2 i=floor(g); float a=hz(i+e*17.);
    if(a>.86){ vec2 f=fract(g)-.5-vec2(sin(t*.9+a*40.),cos(t*.7+a*70.))*.28; float s=mix(.030,.075,hz(i+3.))*(1.+.3*sin(t*3.+a*90.)); float w=a>.955?1.:.45; c+=vec3(1.,.55,.2)*smoothstep(s,s*.1,length(f))*w*(.6+.4*sin(t*2.+a*60.)); } }
  o=vec4(c*(1.-.22*pow(length((q-.5)*vec2(1.,.8))*1.35,3.)),1.);
}`;
const V = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

export interface Fond { el: HTMLElement; detruit(): void }
const charge = async (u: string) => createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none' });
/** soleil : place de la lumière dans l'image, de 0 à 1 */
export function creeFond(cle: string, o: { soleil?: [number, number]; chaud?: number } = {}): Fond {
  const toile = h('canvas.fond-toile'), el = h('div.fond', { style: `background-image:url("${IMAGES[cle]}")` }, toile), g = toile.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  let vif = true, ox = 0, oy = 0, vx = 0, vy = 0;
  const souris = (e: PointerEvent) => { vx = (e.clientX / innerWidth) * 2 - 1; vy = (e.clientY / innerHeight) * 2 - 1; };
  addEventListener('pointermove', souris);
  const fin = { el, detruit() { vif = false; removeEventListener('pointermove', souris); g?.getExtension('WEBGL_lose_context')?.loseContext(); } };
  if (!g || !IMAGES[`${cle}.relief`]) { toile.remove(); return fin; }
  void Promise.all([charge(IMAGES[cle]), charge(IMAGES[`${cle}.relief`])]).then(([im, re]) => {
    if (!vif) return;
    const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, V], [g.FRAGMENT_SHADER, F]] as const) { const x = g.createShader(k)!; g.shaderSource(x, s); g.compileShader(x); g.attachShader(p, x); }
    g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) { console.warn('fond animé indisponible', g.getProgramInfoLog(p)); toile.remove(); return; }
    g.useProgram(p); const u = (n: string) => g.getUniformLocation(p, n);
    [im, re].forEach((b, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, b); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); });
    g.uniform1i(u('im'), 0); g.uniform1i(u('re'), 1); g.uniform1f(u('ratio'), im.width / im.height); g.uniform1f(u('chaud'), o.chaud ?? 1); g.uniform2f(u('soleil'), ...(o.soleil ?? [0.6, 0.4]));
    const [ue, uo, ut] = [u('ecran'), u('oeil'), u('t')], calme = reduit(); let avant = 0;
    const image = (ms: number) => {
      if (!vif) return; requestAnimationFrame(image);
      if (ms - avant < 15 || document.hidden) return;                        // 60 images par seconde suffisent à un fond
      const dt = Math.min(0.05, (ms - avant) / 1000); avant = ms;
      const s = navigator.getGamepads?.().find((x) => x?.connected)?.axes ?? [], L = Math.min(2560, Math.round(el.clientWidth * Math.min(devicePixelRatio, 1.5))), H = Math.round((L * el.clientHeight) / Math.max(1, el.clientWidth));
      if (toile.width !== L || toile.height !== H) { toile.width = L; toile.height = H; g.viewport(0, 0, L, H); }
      const t = calme ? 0 : ms / 1000, k = 1 - Math.exp(-dt * 2.2); ox += ((calme ? 0 : vx * 0.7 + (s[2] ?? 0) + Math.sin(t * 0.13) * 0.45) - ox) * k; oy += ((calme ? 0 : vy * 0.6 + (s[3] ?? 0) + Math.sin(t * 0.17 + 1) * 0.3) - oy) * k;
      g.uniform2f(ue, L, H); g.uniform2f(uo, ox, oy); g.uniform1f(ut, t); g.drawArrays(g.TRIANGLES, 0, 3); toile.classList.add('pret');
    };
    requestAnimationFrame(image);
  }, () => toile.remove());
  return fin;
}
