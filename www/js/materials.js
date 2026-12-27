// Textures procédurales + matériaux PBR enrichis (bruit, normales, rugosité, translucidité, caustiques)
import * as THREE from 'three';
import { SUN, HALF, CELL, noise3, rng } from './terrain.js';
import { CFG, v3 } from './maps.js';

const PL = CFG.pal, c2 = k => `${v3(PL[k][0])},${v3(PL[k][1])}`, NEIGE = 'vec3(.80,.82,.88)', SNOW = CFG.snowy.toFixed(1);

export const U = { time: { value: 0 }, map: { value: null }, map2: { value: null }, map3: { value: null }, detail: { value: null }, norm: { value: null }, sun: { value: SUN } };

export function makeTextures(aniso) {
  const S = 512, D = new Float32Array(S * S * 4);
  const tn = (x, y, p, s) => { // bruit de valeur raccordable
    const h = (a, b) => noise3(((a % p) + p) % p + s, ((b % p) + p) % p, s * 1.0), xi = Math.floor(x), yi = Math.floor(y), f = x - xi, g = y - yi, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
    return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
  };
  const fb = (x, y, p, o, s) => { let r = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { r += a * tn(x * p, y * p, p, s + i * 17); t += a; a *= .52; p *= 2; } return r / t; };
  const R = rng(5), G = 9, pts = Array.from({ length: G * G }, () => [R(), R()]);
  const crack = (x, y) => { x *= G; y *= G; const xi = Math.floor(x), yi = Math.floor(y); let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = pts[((yi + j + G) % G) * G + (xi + i + G) % G], d = Math.hypot(xi + i + p[0] - x, yi + j + p[1] - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return Math.min(1, (b - a) * 3.2); };
  const sand = new Float32Array(S * S), rock = new Float32Array(S * S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = i / S, y = j / S, k = j * S + i, f = fb(x, y, 6, 6, 1), w = fb(x, y, 5, 3, 40) - .5, c = crack((x + w * .16 + (f - .5) * .1 + 2) % 1, (y - w * .13 + (f - .5) * .1 + 2) % 1), g = fb(x, y, 64, 2, 80), b = fb(x, y, 3, 6, 120);
    D[k * 4] = f; D[k * 4 + 1] = c; D[k * 4 + 2] = g; D[k * 4 + 3] = b;
    const rip = Math.sin((x * 14 + w * 1.6 + Math.sin(y * 6.283) * .25) * 6.283) * .5 + .5;
    sand[k] = rip * .42 + f * 1.1 + g * .32; rock[k] = f * 3.2 + Math.min(c, .5) * .5 + g * .5;
  }
  const a = new Uint8Array(S * S * 4), n = new Uint8Array(S * S * 4), q = v => Math.max(0, Math.min(255, v * 127.5 + 127.5));
  for (let k = 0; k < a.length; k++) { let v = D[k]; if (k % 4 !== 1) v = (v - .5) * 1.7 + .5; a[k] = Math.max(0, Math.min(255, v * 255)); }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = j * S + i, r = j * S + (i + 1) % S, d = ((j + 1) % S) * S + i; n[k * 4] = q((sand[k] - sand[r]) * 5); n[k * 4 + 1] = q((sand[k] - sand[d]) * 5); n[k * 4 + 2] = q((rock[k] - rock[r]) * 5); n[k * 4 + 3] = q((rock[k] - rock[d]) * 5); }
  const mk = d => { const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; };
  U.detail.value = mk(a); U.norm.value = mk(n);
}

const HEAD = `
uniform sampler2D uMap,uMap2,uMap3,uDetail,uNorm; uniform float uTime;
vec4 isle(vec2 p){ return texture2D(uMap,(p+${HALF.toFixed(1)}+${(CELL/2).toFixed(2)})/${(HALF * 2 + CELL).toFixed(1)}); }
vec4 zone(vec2 p){ return texture2D(uMap2,(p+${HALF.toFixed(1)}+${(CELL/2).toFixed(2)})/${(HALF * 2 + CELL).toFixed(1)}); }
float sunVis(vec3 p){ float s=isle(p.xz).g; return smoothstep(-1.6,1.8,p.y-s+1.2); }
vec3 triW(vec3 n){ vec3 w=pow(abs(n),vec3(5.)); return w/(w.x+w.y+w.z); }
vec4 triD(vec3 p,vec3 w){ return texture2D(uDetail,p.zy)*w.x+texture2D(uDetail,p.xz)*w.y+texture2D(uDetail,p.xy)*w.z; }
vec3 triN(vec3 p,vec3 n,vec3 w,float k,float rock){
  vec4 a=texture2D(uNorm,p.zy)*2.-1.,b=texture2D(uNorm,p.xz)*2.-1.,c=texture2D(uNorm,p.xy)*2.-1.;
  vec2 x=mix(a.xy,a.zw,rock)*k*w.x,y=mix(b.xy,b.zw,rock)*k*w.y,z=mix(c.xy,c.zw,rock)*k*w.z;
  return normalize(n+vec3(0.,x.y,x.x)+vec3(y.x,0.,y.y)+vec3(z.x,z.y,0.)); }
float caust(vec2 p){ float t=uTime*.6; vec2 q=p*.55; float c=0.; for(int i=0;i<3;i++){ float f=float(i)*1.7; q+=vec2(sin(q.y*1.3+t+f),cos(q.x*1.2-t*.8+f))*.55; c+=1./(1.+22.*abs(sin(q.x+f)*cos(q.y))); } return c*c*.55; }
`;
// Chaque « kind » modifie couleur, rugosité et normale. P = position, Nn = normale, dans l'espace choisi.
const KIND = {
  terrain: `
  vec4 I=isle(P.xz), Z=zone(P.xz); float slope=1.-Nn.y; vec3 w=triW(Nn);
  vec4 d1=triD(P*.11,w), d2=triD(P*.021,w), d3=texture2D(uDetail,P.xz*.42); float loin=smoothstep(60.,420.,length(vViewPosition)); d1=mix(d1,triD(P*.0047+.31,w),loin*.75); d3=mix(d3,vec4(.5),loin*.8);
  float rockM=smoothstep(.17,.36,slope+(d1.r-.5)*.22), sable=1.-smoothstep(1.2,4.2,P.y+(d2.r-.5)*3.), alt=smoothstep(62.,96.,P.y+(d2.r-.5)*30.);
  vec3 sand=mix(${c2('sand')},d1.r*.6+d3.b*.4)*(.82+.3*d2.r); sand=mix(sand,${v3(PL.sable)},sable);
  float br=.62+.75*d3.b;
  vec3 herbe=mix(${c2('herbe')},d1.a*.55+d2.a*.45)*br; herbe=mix(herbe,${v3(PL.sec)}*br,smoothstep(.55,.85,d2.r)*.65);
  vec3 sousbois=mix(${c2('sous')},smoothstep(.35,.65,d1.a))*br;
  vec3 alpage=mix(${c2('alp')},d1.r)*br;
  // parcelles cultivées
  vec2 g=mat2(.94,.34,-.34,.94)*P.xz/vec2(74.,56.); vec2 id=floor(g), gf=abs(fract(g)-.5); float hh=fract(sin(dot(id,vec2(41.3,289.1)))*4375.5), bord=smoothstep(.485,.46,max(gf.x,gf.y)), cult=Z.a*step(.38,hh)*bord*smoothstep(4.,7.,I.b)*(1.-smoothstep(.06,.15,slope))*(1.-sable)*smoothstep(100.,125.,length(P.xz-vec2(0.,228.)));
  vec2 dr=hh>.7?vec2(.94,.34):vec2(-.34,.94); float sil=sin(dot(P.xz,dr)*(hh>.82?2.1:hh>.6?3.4:6.))*.5+.5, prox=1./(1.+length(vViewPosition)*.015); sil=mix(.5,sil,prox);
  vec3 ble=mix(vec3(.50,.33,.10),vec3(.80,.58,.23),d3.b*.6+sil*.4), lav=mix(vec3(.27,.20,.10),vec3(.36,.19,.52),smoothstep(.35,.7,sil+(d3.r-.5)*.4)), lab=mix(vec3(.16,.085,.045),vec3(.34,.20,.115),sil*.7+d3.r*.3), vert=mix(vec3(.24,.17,.08),vec3(.15,.26,.05),smoothstep(.3,.65,sil+(d3.r-.5)*.5));
  vec3 cu=hh>.84?lav:hh>.68?ble:hh>.53?lab:vert; herbe=mix(herbe,cu,cult);
  vec3 sol=mix(herbe,sousbois,Z.b); sol=mix(sol,alpage,alt); sol=mix(sol,sand,max(Z.g*smoothstep(.75,.45,d2.a*.6+d1.r*.4),sable));
  float band=mix(sin(P.y*1.25+d2.r*7.+d1.r*2.)*.5+.5,sin(P.y*.21+d2.r*5.)*.5+.5,loin);
  vec3 rr=mix(${c2('rr')},band*.65+d1.r*.4), rg=mix(${c2('rg')},band*.35+d1.r*.65), rock=mix(rg,rr,Z.g)*(.6+.55*d1.g);
  vec3 col=mix(sol,rock,rockM);
  float neige=smoothstep(${PL.neige[0].toFixed(1)},${PL.neige[1].toFixed(1)},P.y+(d2.r-.5)*36.+(d1.r-.5)*12.)*smoothstep(.42,.22,slope); col=mix(col,mix(vec3(.90,.86,.84),${NEIGE},${SNOW})*(.85+.2*d3.r),neige);
  // chaussée : I.b = distance au bord (négative sur la route), Z.r = revêtue ou non
  vec4 m3=texture2D(uMap3,(P.xz+${HALF.toFixed(1)}+${(CELL/2).toFixed(2)})/${(HALF * 2 + CELL).toFixed(1)}); float net=smoothstep(.3,.7,m3.r), lisse=min(fwidth(I.b),.5), edge=I.b+((d1.r-.5)*mix(1.9,.9,Z.r)+(d3.r-.5)*.6)*mix(1.,.10,net), road=1.-smoothstep(mix(-.7,-.05-lisse,net),mix(.45,.05+lisse,net),edge), dry=smoothstep(-.2,.6,P.y), pav=smoothstep(.4,.6,Z.r), cob=smoothstep(.4,.6,m3.g), neuf=smoothstep(.3,.7,m3.b), clair=smoothstep(.3,.7,m3.a);
  float cr=smoothstep(.0,.16,d1.g)*.5+.5;
  vec3 asph=mix(${c2('asph')},d3.b*.6+d2.r*.45)*mix(.72,1.,cr); asph=mix(asph,sol*.8,smoothstep(.62,.9,d2.r+(d1.r-.5)*.7)*.35*smoothstep(-3.,-.3,edge)*mix(1.,.25,net));
  vec3 terre=mix(${c2('terre')},d1.r*.55+d3.b*.45); terre=mix(terre,mix(${c2('terre2')},d3.b),Z.g);
  float mil=smoothstep(-1.45,-1.95,I.b), orn=exp(-pow((I.b+1.1)*2.6,2.)); terre=mix(terre,mix(sol,herbe,.4),mil*.75*smoothstep(.3,.6,d1.a+.12)); terre*=1.-.32*orn;
  asph=mix(asph,asph*vec3(.52,.53,.56),neuf*.85); asph=mix(asph,vec3(dot(asph,vec3(.33)))*vec3(1.75,1.6,1.42),clair*.8); terre=mix(terre,terre*vec3(.58,.54,.50),neuf*.8); terre=mix(terre,vec3(dot(terre,vec3(.33)))*vec3(1.55,1.45,1.28),clair*.75);
  float stone=max(1.-smoothstep(88.,100.,length(P.xz-vec2(0.,228.))),cob); pav=max(pav,cob);
  vec2 sq=P.xz*1.5; sq.x+=step(.5,fract(sq.y*.5))*.5; vec2 sf=abs(fract(sq)-.5); float joint=smoothstep(.5,.40,max(sf.x,sf.y)), sh=fract(sin(dot(floor(sq),vec2(12.9,78.2)))*43758.5);
  asph=mix(asph,mix(vec3(.42,.30,.21),vec3(.63,.48,.35),sh)*(.45+.55*joint)*(.8+.3*d3.r),stone);
  col=mix(col,mix(terre,asph,pav),road*dry); float bas=smoothstep(2.2,.2,edge)*(1.-road); col=mix(col,terre*.9,bas*.55*(1.-sable)*(1.-net));
  // bord net : accotement de gravier clair le long des routes, liseré d'herbe sombre le long des chemins
  float larg=.75+(d1.r-.5)*.5, acc=net*(1.-road)*dry*(1.-smoothstep(larg-.12,larg+.12,I.b)); col=mix(col,mix(sol*.5,mix(terre,vec3(dot(terre,vec3(.33))),.45)*(.85+.55*d3.b),pav),acc*mix(.8,.95,pav));
  float ns=mix(mix(.55,1.35,rockM),.28,road*pav), fade=1./(1.+length(vViewPosition)*.012); ns*=mix(1.,.12,loin);
  vec3 nn=triN(P*.075,Nn,w,ns,rockM); nn=normalize(nn+(triN(P*.31,Nn,w,mix(.6,.3,road*pav)*fade,max(rockM,road))-Nn));
  nn.xz+=(fract(sq)-.5)*(1.-joint)*stone*road*1.2*fade+dr*cos(dot(P.xz,dr)*3.4)*cult*(1.-road)*.3*fade; float neig2=neige*.7; nn=normalize(mix(nn,Nn,neig2));
  Nn=normalize(nn);
  float wet=1.-smoothstep(.0,.55,P.y+(d1.r-.5)*.5);
  col*=mix(1.,.52,wet); roughnessFactor=mix(mix(.95,.74,road*pav*(1.-d3.b*.4)),.34,wet); roughnessFactor=mix(roughnessFactor,.8,rockM*.6*(1.-wet)); roughnessFactor=mix(roughnessFactor,.5,neige);
  col*=I.a;
  if(P.y<0.){ float dep=-P.y; col*=exp(-dep*vec3(.55,.18,.13)); caus=caust(P.xz)*exp(-dep*.35)*smoothstep(0.,.25,dep); }
  diffuseColor.rgb=col;`,
  rock: `
  vec3 w=triW(Nn); vec4 d1=triD(P*.13,w),d2=triD(P*.028,w),d3=triD(P*.5,w);
  float band=sin(P.y*1.55+d2.r*6.+d1.r*2.)*.5+.5;
  float cz=zone(P.xz).g; vec3 rock=mix(mix(${c2('rg')},band*.35+d1.r*.65),mix(${c2('rr')},band*.6+d1.r*.45),cz)*(.68+.38*smoothstep(0.,.7,d1.g))*(.72+.56*d3.r);
  rock=mix(rock,mix(vec3(.24,.26,.10),vec3(.74,.48,.28),cz),smoothstep(.55,.95,Nn.y+(d1.r-.5)*.5)*.55);
  diffuseColor.rgb*=rock; roughnessFactor=.72+.25*d3.b;
  diffuseColor.rgb*=smoothstep(-1.5,3.,P.y-isle(P.xz).r)*.45+.55;
  Nn=triN(P*.09,Nn,w,1.5,1.); Nn=normalize(Nn+(triN(P*.37,Nn,w,.9,1.)-Nn)*.8);
  if(P.y<.4) diffuseColor.rgb*=.5; diffuseColor.rgb=mix(diffuseColor.rgb,${NEIGE},${SNOW}*smoothstep(.42,.66,Nn.y+(d1.r-.5)*.4));`,
  plaster: `
  vec3 w=triW(Nn); vec4 d1=triD(P*.16,w),d2=triD(P*.7,w); float g=P.y-isle(P.xz).r;
  float worn=smoothstep(.60,.72,d1.a+(1.-smoothstep(0.,1.6,g))*.22);
  diffuseColor.rgb*=.80+.3*d1.r; diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.42,.27,.18),vec3(.56,.38,.26),d2.g),worn*.85);
  diffuseColor.rgb*=mix(.55,1.,smoothstep(-.1,.9,g+d1.r*.4)); roughnessFactor=.88;
  Nn=triN(P*.35,Nn,w,.45+worn*.8,.6);`,
  peint: `
  vec3 w=triW(Nn); vec4 d1=triD(P*.16,w),d2=triD(P*.7,w); float g=P.y-isle(P.xz).r;
  float worn=smoothstep(.76,.86,d1.a+(1.-smoothstep(0.,1.6,g))*.22);
  diffuseColor.rgb*=.92+.2*d1.r; diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.42,.27,.18),vec3(.56,.38,.26),d2.g),worn*.7);
  diffuseColor.rgb*=mix(.55,1.,smoothstep(-.1,.9,g+d1.r*.4)); roughnessFactor=.88;
  Nn=triN(P*.35,Nn,w,.45+worn*.8,.6);`,
  roof: `
  vec3 hz=normalize(vec3(-Nn.z,0.,Nn.x)+1e-4); vec2 t=vec2(dot(P,hz)*3.2,P.y*4.4); float row=floor(t.y); float cx=fract(t.x)-.5; float fy=fract(t.y);
  float id=fract(sin(dot(vec2(floor(t.x),row),vec2(12.9,78.2)))*43758.5); vec4 d1=triD(P*.2,triW(Nn));
  float onR=smoothstep(.1,.35,Nn.y)*(1.-smoothstep(.97,1.,Nn.y));
  diffuseColor.rgb*=mix(1.,(.62+.6*id)*(.45+.55*smoothstep(0.,.25,fy))*(1.-1.3*cx*cx),onR)*(.7+.55*d1.r); roughnessFactor=.8; diffuseColor.rgb=mix(diffuseColor.rgb,${NEIGE},${SNOW}*smoothstep(.30,.45,Nn.y+(d1.r-.5)*.35));
  Nn=normalize(Nn+hz*cx*1.5*onR+vec3(0.,-.5,0.)*onR*(1.-smoothstep(0.,.2,fy)));`,
  wood: `
  vec3 w=triW(Nn); vec4 d1=triD(P*vec3(.9,.12,.9),w),d2=triD(P*.5,w);
  diffuseColor.rgb*=.5+.85*d1.r; diffuseColor.rgb*=.85+.3*d2.b; roughnessFactor=.82; Nn=triN(P*vec3(.9,.2,.9),Nn,w,.5,1.);`,
  paint: `
  vec3 w=triW(Nn); vec4 d1=triD(P*.33+.17,w),d2=triD(P*1.4,w),d3=triD(P*.09+.3,w);
  float low=1.-smoothstep(.45,1.1,P.y);
  float rust=smoothstep(.66,.73,d1.a*.62+d2.r*.3+low*.10+uRust*.13);
  float dirt=clamp(low*.7+d3.r*.35+ (d2.b-.5)*.2,0.,1.)*.62;
  vec3 rc=mix(vec3(.13,.045,.02),vec3(.42,.16,.05),d2.r);
  diffuseColor.rgb*=.85+.3*d1.r; diffuseColor.rgb=mix(diffuseColor.rgb,rc,rust); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.30,.17),dirt*.5);
  roughnessFactor=mix(mix(.28,.5,d2.b),.95,max(rust,dirt*.8)); metalnessFactor=mix(.25,.05,rust);
  Nn=triN(P*1.1,Nn,w,rust*.9+.05,1.);`,
  chrome: `
  vec3 w=triW(Nn); vec4 d1=triD(P*.5,w),d2=triD(P*2.,w); float ru=smoothstep(.62,.74,d1.a*.7+d2.r*.35);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.11,.05),ru*.85); roughnessFactor=mix(.16+.2*d2.b,.9,ru); metalnessFactor=mix(1.,.2,ru); Nn=triN(P*1.3,Nn,w,.10+ru*.6,1.);`,
  rubber: `
  vec4 d2=triD(P*1.3,triW(Nn)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.19,.11),d2.r*.55); roughnessFactor=.92;`,
  cloth: `
  vec4 d2=triD(P*2.,triW(Nn)); diffuseColor.rgb*=.75+.4*d2.r; roughnessFactor=.9;`,
  leaf: `
  diffuseColor.rgb/=clamp(diffuseColor.a,.6,1.); // compense l'assombrissement des bords transparents
  diffuseColor.rgb*=.8+.4*texture2D(uDetail,P.xz*.05).r; roughnessFactor=.97; diffuseColor.rgb=mix(diffuseColor.rgb,${NEIGE},${SNOW}*smoothstep(.40,.85,abs(Nn.y)*.6+texture2D(uDetail,P.xz*.35+P.y*.2).r*.6)*.8);`,
  asph: `
  vec3 w=triW(Nn); vec4 d1=triD(P*.11,w),d3=triD(P*.42,w); diffuseColor.rgb*=mix(${c2('asph')},d3.b*.6+d1.r*.45)*2.6; roughnessFactor=.78; Nn=triN(P*.31,Nn,w,.25,0.);`,
  stone: `
  vec3 w=triW(Nn); vec4 d1=triD(P*.23,w),d2=triD(P*.9,w); vec3 hz=normalize(vec3(-Nn.z,0.,Nn.x)+1e-4); vec2 t=vec2(dot(P,hz)*1.55,P.y*3.3); t.x+=floor(t.y)*.5+d1.r*.35; t.y+=(d1.a-.5)*.35; vec2 e=abs(fract(t)-.5); float id=fract(sin(dot(floor(t),vec2(12.9,78.2)))*43758.5), mur=1.-smoothstep(.45,.7,abs(Nn.y)), j=smoothstep(.40,.49,max(e.x*1.02,e.y*.98))*mur/(1.+length(vViewPosition)*.02);
  diffuseColor.rgb*=(.72+.4*d1.r)*(.85+.3*d2.b)*mix(1.,.82+.36*id,mur)*(1.-.55*j); roughnessFactor=.9; Nn=triN(P*.3,Nn,w,.45,1.);
  diffuseColor.rgb=mix(diffuseColor.rgb,${NEIGE},${SNOW}*smoothstep(.55,.8,Nn.y+(d1.r-.5)*.5));`,
  none: ``
};
export function pbr(kind, params = {}, opt = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: .8, ...params }), trans = opt.trans || 0, obj = !!opt.obj;
  const rust = { value: opt.rust ?? .5 }; m.userData.rust = rust;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uMap: U.map, uMap2: U.map2, uMap3: U.map3, uDetail: U.detail, uNorm: U.norm, uTime: U.time, uRust: rust });
    let v = s.vertexShader, f = s.fragmentShader;
    v = v.replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vOP,vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP=position; vON=normal;' + (opt.vertex || ''));
    f = f.replace('#include <common>', '#include <common>\nvarying vec3 vOP,vON; uniform float uRust; uniform mat3 normalMatrix;' + HEAD);
    f = f.replace('#include <normal_fragment_maps>', `
      vec3 wP=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz; float caus=0.;
      { vec3 P=${obj ? 'vOP' : 'wP'}; vec3 Nn=${obj ? 'normalize(vON)' : 'normalize((vec4(normal,0.)*viewMatrix).xyz)'};
      ${KIND[kind]}
      ${kind === 'none' || kind === 'leaf' || kind === 'cloth' ? '' : obj ? 'normal=normalize(normalMatrix*Nn);' : 'normal=normalize((viewMatrix*vec4(Nn,0.)).xyz);'} }
      ${opt.soft ? 'if(length(vViewPosition)<3.+3.5*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))) discard; normal=faceDirection<0.?-normal:normal;' : ''}${opt.up ? 'normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);' : ''}
      float sv=sunVis(wP);`);
    f = f.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=sv*(1.+caus*2.2);'));
    f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      ${CFG.lave ? 'reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(2.6,.55,.07)*exp(-max(wP.y,0.)*.42)*(.75+.25*sin(uTime*.7+wP.x*.05));' : ''}
      #if NUM_DIR_LIGHTS > 0
      { vec3 L=directionalLights[0].direction, V=normalize(vViewPosition); float back=pow(max(dot(-V,L),0.),3.);
      ${trans ? `reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*sv*${trans.toFixed(2)}*(max(dot(-normal,L),0.)*.5+back*.8);` : ''}
      ${obj ? 'reflectedLight.directSpecular+=directionalLights[0].color*sv*pow(1.-max(dot(normal,V),0.),4.)*back*.35;' : ''} }
      #endif`);
    s.vertexShader = v; s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => kind + obj + trans + !!opt.up + !!opt.soft + (opt.vertex || '');
  return m;
}

// Dessin -> texture : les pixels et toutes les tailles réduites sont calculés ici, car certains iPhone les laissent vides.
// ref = seuil de transparence : chaque taille réduite garde la même surface de feuillage, sinon les arbres disparaissent au loin.
export function canvasTex(c, aniso = 1, ref = 0) {
  let w = c.width, h = c.height; const src = c.getContext('2d').getImageData(0, 0, w, h).data; let d = new Uint8Array(w * h * 4); for (let j = 0; j < h; j++) d.set(src.subarray(j * w * 4, (j + 1) * w * 4), (h - 1 - j) * w * 4);
  const cover = (a, k) => { let n = 0; for (let i = 3; i < a.length; i += 4) if (a[i] * k > ref * 255) n++; return n / (a.length / 4); }, goal = ref ? cover(d, 1) : 0, mips = [{ data: d, width: w, height: h }];
  while (w > 1 || h > 1) {
    const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), o = new Uint8Array(W * H * 4);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let r = 0, g = 0, b = 0, a = 0; for (let q = 0; q < 4; q++) { const k = (Math.min(h - 1, j * 2 + (q >> 1)) * w + Math.min(w - 1, i * 2 + (q & 1))) * 4, m = d[k + 3] + .01; r += d[k] * m; g += d[k + 1] * m; b += d[k + 2] * m; a += m; } const k = (j * W + i) * 4; o[k] = r / a; o[k + 1] = g / a; o[k + 2] = b / a; o[k + 3] = a / 4; }
    d = o; w = W; h = H; let out = o; if (ref) { let lo = .5, hi = 6; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; cover(o, m) < goal ? lo = m : hi = m; } out = o.slice(); for (let i = 3; i < out.length; i += 4) out[i] = Math.min(255, o[i] * hi); } mips.push({ data: out, width: w, height: h });
  }
  const t = new THREE.DataTexture(mips[0].data, c.width, c.height, THREE.RGBAFormat); t.mipmaps = mips; t.generateMipmaps = false; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.needsUpdate = true; return t;
}

export const SKY = `
vec3 skyCol(vec3 d,vec3 S){ float y=max(d.y,0.), m=max(dot(d,S),0.);
  vec3 c=mix(${v3(CFG.sky.h)},${v3(CFG.sky.m)},smoothstep(0.,.34,y)); c=mix(c,${v3(CFG.sky.t)},smoothstep(.25,.95,y));
  c=mix(c,c*vec3(.70,.78,.98),(1.-m)*.55*(1.-smoothstep(0.,.5,y)));
  c+=${v3(CFG.sky.g)}*pow(m,7.)*.75+${CFG.nuit ? 'vec3(.30,.36,.50)' : 'vec3(2.2,1.3,.55)'}*pow(m,60.)*.9; return c; }`;
export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uSun: U.sun, uDetail: U.detail, uTime: U.time, uDisc: { value: 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSun; uniform sampler2D uDetail; uniform float uTime,uDisc; ${SKY}
    void main(){ vec3 d=normalize(vD); vec3 c=skyCol(d,uSun); float m=max(dot(d,uSun),0.);
      if(d.y>0.){ vec2 q=d.xz/(d.y+.16); float a=texture2D(uDetail,q*.055+uTime*.0006).a, b=texture2D(uDetail,q*.21-uTime*.0004).r;
        float k=smoothstep(.50,.92,a*.72+b*.36)*smoothstep(.03,.24,d.y); vec3 cc=mix(${v3(CFG.sky.c)},${v3(CFG.sky.cl)},pow(m,3.)*.8+b*.28); c=mix(c,cc,k*.66); }
      ${CFG.nuit ? 'vec3 g3=d*170.; vec3 cl=floor(g3); float hs=fract(sin(dot(cl,vec3(12.9,78.2,37.7)))*43758.5); c+=vec3(.75,.82,1.)*step(.9965,hs)*smoothstep(.34,.0,length(fract(g3)-.5))*smoothstep(.02,.3,d.y)*1.5*uDisc;' : ''} c+=${CFG.nuit ? 'vec3(3.4,3.7,4.2)' : 'vec3(16.,9.,3.2)'}*smoothstep(${CFG.nuit ? '.9988,.9992' : '.9990,.9998'},m)*uDisc; if(d.y<0.) c=mix(c,${v3(CFG.sky.sol)},smoothstep(0.,-.12,d.y)); gl_FragColor=vec4(c,1.); }`
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat); s.frustumCulled = false; s.renderOrder = -10; return s;
}
