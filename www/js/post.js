// Chaîne d'image : occlusion ambiante + brume volumétrique -> bloom -> flou de vitesse, ACES, étalonnage
import * as THREE from 'three';
import { SUN, HALF, CELL } from './terrain.js';
import { U, SKY } from './materials.js';
import { CFG, v3 } from './maps.js';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.q);
    const mk = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + f, depthTest: false, depthWrite: false });
    const cu = { uIP: { value: new THREE.Matrix4() }, uCW: { value: new THREE.Matrix4() }, uD: { value: null }, uCam: { value: new THREE.Vector3() }, uP: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2() } }; this.cu = cu;
    const POS = `uniform sampler2D uD; uniform mat4 uIP,uCW; uniform vec3 uCam; uniform vec2 uRes,uP;
      vec3 vpos(vec2 u){ vec4 p=uIP*vec4(vec3(u,texture2D(uD,u).r)*2.-1.,1.); return p.xyz/p.w; }`;
    this.aux = mk({ ...cu, uMap: U.map, uSun: U.sun, uAO: { value: 1 } }, `${POS} uniform sampler2D uMap; uniform vec3 uSun; uniform float uAO;
      float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){ vec2 px=1./uRes, u0=(floor(gl_FragCoord.xy)*2.+.5)*px; vec3 p=vpos(u0); float n=ign(gl_FragCoord.xy); float ao=1.;
        if(uAO>.5&&-p.z<160.){ vec3 a=vpos(u0+vec2(px.x,0.))-p,b=p-vpos(u0-vec2(px.x,0.)),c=vpos(u0+vec2(0.,px.y))-p,d=p-vpos(u0-vec2(0.,px.y));
          vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d)); float R=.45+min(-p.z*.03,2.5), o=0.;
          for(int i=0;i<11;i++){ float f=(float(i)+n)/11., g=(float(i)+n)*2.4; vec2 s=vec2(cos(g),sin(g))*f*R*uP*.5/-p.z; vec3 v=vpos(u0+s)-p; float l=length(v); o+=max(dot(v,N)/(l+1e-3)-.10,0.)*smoothstep(R*2.2,R*.4,l); }
          ao=clamp(1.-o/11.*2.3,0.,1.); }
        vec3 w=(uCW*vec4(p,1.)).xyz-uCam; float L=min(length(w),420.); vec3 dir=normalize(w); float s=0.,t=0.;
        for(int i=0;i<14;i++){ float f=(float(i)+n)/14.; f*=f; vec3 q=uCam+dir*L*f; float v=1.; if(max(abs(q.x),abs(q.z))<${HALF.toFixed(1)}){ float h=texture2D(uMap,(q.xz+${HALF.toFixed(1)}+${(CELL/2).toFixed(2)})/${(2 * HALF + CELL).toFixed(1)}).g; v=smoothstep(-5.,5.,q.y-h); } s+=v*f; t+=f; }
        gl_FragColor=vec4(ao,s/t,0.,1.); }`);
    this.fog = mk({ ...cu, uC: { value: null }, uA: { value: null }, uSun: U.sun, uDetail: U.detail, uTime: U.time }, `${POS} ${SKY} uniform sampler2D uC,uA,uDetail; uniform vec3 uSun; uniform float uTime;
      void main(){ vec3 c=min(texture2D(uC,vUv).rgb,vec3(80.)); vec2 px=2./uRes, a=vec2(0.); for(int i=0;i<4;i++) for(int j=0;j<4;j++) a+=texture2D(uA,vUv+(vec2(i,j)-1.5)*px).rg; a/=16.;
        vec3 vp=vpos(vUv), w=(uCW*vec4(vp,1.)).xyz-uCam; float L=length(w); vec3 d=w/L; float m=max(dot(d,uSun),0.); bool sky=texture2D(uD,vUv).r>.99999;
        c*=mix(mix(vec3(.30,.20,.16),vec3(1.),a.x),vec3(1.),sky?1.:0.);
        float H=26., k=.0030, y0=max(uCam.y,0.), dy=d.y*(sky?900.:L); L=sky?900.:L; float od=k*exp(-y0/H)*L*(abs(dy)>.01?(1.-exp(-dy/H))/(dy/H):1.);
        od+=L*.00035; od*=${CFG.fog.k.toFixed(2)}*(.75+.6*texture2D(uDetail,(uCam.xz+d.xz*min(L,90.))*.006+uTime*.003).a); float f=(1.-exp(-od))*(sky?.55:.94);
        vec3 hz=mix(${v3(CFG.fog.a)},${v3(CFG.fog.b)},m)*mix(.42,1.,a.y)+${v3(CFG.fog.g)}*pow(m,9.)*a.y*.9;
        c=mix(c,hz,f); c+=${CFG.nuit ? 'vec3(.10,.13,.2)' : 'vec3(1.,.58,.25)'}*pow(m,24.)*a.y*.22; gl_FragColor=vec4(c,1.); }`);
    this.down = mk({ uC: { value: null }, uPx: { value: new THREE.Vector2() }, uT: { value: 0 } }, `uniform sampler2D uC; uniform vec2 uPx; uniform float uT; vec3 s(vec2 o){ return texture2D(uC,vUv+o*uPx).rgb; }
      void main(){ vec3 c=s(vec2(0.))*.25+(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.125+(s(vec2(2.,0.))+s(vec2(-2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625; float l=max(c.r,max(c.g,c.b)); if(uT>0.){ c*=smoothstep(uT,uT*2.6,l); c=min(c,vec3(14.)); } gl_FragColor=vec4(c,1.); }`);
    this.up = mk({ uC: { value: null }, uPx: { value: new THREE.Vector2() } }, `uniform sampler2D uC; uniform vec2 uPx; vec3 s(float x,float y){ return texture2D(uC,vUv+vec2(x,y)*uPx).rgb; } void main(){ gl_FragColor=vec4((s(0.,0.)*4.+(s(1.,0.)+s(-1.,0.)+s(0.,1.)+s(0.,-1.))*2.+s(1.,1.)+s(-1.,1.)+s(1.,-1.)+s(-1.,-1.))/16.,1.); }`); this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.fin = mk({ uC: { value: null }, uB: { value: null }, uT: U.time, uV: { value: 0 }, uAsp: { value: 1 }, uFl: { value: 0 } }, `uniform sampler2D uC,uB; uniform float uT,uV,uAsp,uFl;
      vec3 aces(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
      void main(){ vec2 c=vUv-vec2(.5,.46); float r=length(c*vec2(uAsp,1.)); vec3 h3=fract(vec3(gl_FragCoord.xyx+fract(uT)*61.)*.1031); h3+=dot(h3,h3.yzx+33.33); float n=fract((h3.x+h3.y)*h3.z); vec3 col;
        float mb=uV*smoothstep(.20,.75,r); if(mb>.002){ col=vec3(0.); for(int i=0;i<8;i++) col+=min(texture2D(uC,vUv-c*mb*(float(i)+n)/8.).rgb,vec3(20.)); col/=8.; } else col=texture2D(uC,vUv).rgb;
        col+=texture2D(uB,vUv).rgb*.11; col*=1.-.42*smoothstep(.35,1.05,r); col=aces(col*${CFG.light.exp.toFixed(3)});
        col=pow(col,vec3(1./2.2)); float l=dot(col,vec3(.3,.59,.11)); col=mix(col,col*${v3(CFG.light.tint)},.6); col=mix(vec3(l),col,1.06); col=mix(col,smoothstep(0.,1.,col),.22); col+=(n-.5)*.022; col=mix(col,vec3(1.,.93,.8),uFl); gl_FragColor=vec4(col,1.); }`);
  }
  size(w, h, q) {
    const HF = { type: THREE.HalfFloatType, depthBuffer: false };
    if (this.w === w && this.h === h && this.sm === q.msaa && this.main) { this.ao = q.ao; return; } this.sm = q.msaa;
    [this.main, this.a, this.f, ...(this.m || [])].forEach(t => t?.dispose());
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q.msaa, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    this.a = new THREE.WebGLRenderTarget(w >> 1, h >> 1, HF); this.f = new THREE.WebGLRenderTarget(w, h, HF); this.m = []; for (let i = 0, a = w >> 1, b = h >> 1; i < 6 && b > 8 && a > 8; i++, a >>= 1, b >>= 1) this.m.push(new THREE.WebGLRenderTarget(a, b, HF)); this.w = w; this.h = h; this.ao = q.ao; this.fin.uniforms.uAsp.value = w / h;
  }
  pass(mat, to, clear = true) { this.q.material = mat; this.r.setRenderTarget(to); const ac = this.r.autoClear; this.r.autoClear = clear; this.r.render(this.sc, this.cam); this.r.autoClear = ac; }
  render(scene, cam, speed) {
    const { r, cu, main } = this; r.setRenderTarget(main); r.render(scene, cam);
    cu.uD.value = main.depthTexture; cu.uIP.value.copy(cam.projectionMatrixInverse); cu.uCW.value.copy(cam.matrixWorld); cu.uCam.value.copy(cam.position); cu.uP.value.set(cam.projectionMatrix.elements[0], cam.projectionMatrix.elements[5]); cu.uRes.value.set(this.w, this.h);
    this.aux.uniforms.uAO.value = this.ao; this.pass(this.aux, this.a); this.fog.uniforms.uC.value = main.texture; this.fog.uniforms.uA.value = this.a.texture; this.pass(this.fog, this.f);
    let src = this.f; const M = this.m, d = this.down.uniforms, u = this.up.uniforms; M.forEach((t, i) => { d.uC.value = src.texture; d.uPx.value.set(1 / src.width, 1 / src.height); d.uT.value = i ? 0 : 1.5; this.pass(this.down, t); src = t; });
    for (let i = M.length - 1; i > 0; i--) { u.uC.value = M[i].texture; u.uPx.value.set(1 / M[i].width, 1 / M[i].height); this.pass(this.up, M[i - 1], false); }
    const f = this.fin.uniforms; f.uC.value = this.f.texture; f.uB.value = M[0].texture; f.uV.value = speed; this.pass(this.fin, null);
  }
}
