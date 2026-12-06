/* =====================================================================
   E3D – eigener, schlanker WebGL2-Renderer (keine Fremdbibliothek)
   Funktionen: PBR-nahe Beleuchtung (GGX-Glanz, Stoff-Sheen, Haut-Wrap),
   weiche Schatten (Shadow Map + PCF), Studioboden, prozedurale
   Stoffstrukturen mit Bump, Passform-Zonenfärbung, GPU-Picking,
   Orbit-Kamera für Maus und Touch.
   Einheiten: Zentimeter, y = oben, z = vorne.
   ===================================================================== */
'use strict';

const E3D = (() => {
  /* ---------- Vektor- und Matrixmathematik ---------- */
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const V3 = { sub, add, scl, dot, cross, len, norm };
  const M4 = {
    persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2), nf = 1 / (n - f); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * nf, -1, 0, 0, 2 * f * n * nf, 0]); },
    ortho(l, r, b, t, n, f) { return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]); },
    lookAt(e, c, u) { const z = norm(sub(e, c)), x = norm(cross(u, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); },
    mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
  };
  const srgb2lin = c => c.map(v => Math.pow(v, 2.2));
  const hex2lin = h => { const n = parseInt(h.slice(1), 16); return srgb2lin([(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]); };

  /* ---------- Geometrie ---------- */
  class Geo {
    constructor() { this.pos = []; this.uv = []; this.uvc = []; this.zone = []; this.idx = []; this.n = 0; }
    /* rows: Array von Ringen; jeder Ring: Array von N Punkten [x,y,z] (geschlossen).
       o.v: v-Werte je Ring (0..1), o.zone(row, col) -> Zone, o.capTop/capBottom, o.flip */
    loft(rows, o = {}) {
      const R = rows.length, N = rows[0].length, base = this.n;
      // Bogenlänge für cm-Koordinaten
      let vAcc = 0;
      for (let r = 0; r < R; r++) {
        const ring = rows[r];
        if (r > 0) { const a = rows[r - 1], b = ring; let s = 0; for (let k = 0; k < N; k += Math.max(1, N >> 3)) s += len(sub(a[k], b[k])); vAcc += s / Math.ceil(N / Math.max(1, N >> 3)); }
        let uAcc = 0;
        for (let c = 0; c <= N; c++) {
          const p = ring[c % N];
          if (c > 0) uAcc += len(sub(p, ring[c - 1]));
          this.pos.push(p[0], p[1], p[2]);
          const v = o.v ? o.v[r] : r / (R - 1);
          this.uv.push(c / N, v);
          this.uvc.push(uAcc, vAcc);
          this.zone.push(o.zone ? o.zone(r, c % N, p) : 0);
          this.n++;
        }
      }
      const W = N + 1;
      for (let r = 0; r < R - 1; r++) for (let c = 0; c < N; c++) {
        const a = base + r * W + c, b = a + 1, d = a + W, e = d + 1;
        if (o.flip) this.idx.push(a, d, b, b, d, e); else this.idx.push(a, b, d, b, e, d);
      }
      const cap = (r, top) => {
        const ring = rows[r]; let cx = 0, cy = 0, cz = 0; ring.forEach(p => { cx += p[0]; cy += p[1]; cz += p[2]; });
        const ci = this.n; this.pos.push(cx / N, cy / N, cz / N); this.uv.push(0.5, top ? 0 : 1); this.uvc.push(0, 0); this.zone.push(o.zone ? o.zone(r, 0, ring[0]) : 0); this.n++;
        for (let c = 0; c < N; c++) { const a = base + r * W + c, b = a + 1; if (top !== !!o.flip) this.idx.push(ci, b, a); else this.idx.push(ci, a, b); }
      };
      if (o.capTop) cap(0, true);
      if (o.capBottom) cap(R - 1, false);
      this.seams = this.seams || []; this.seams.push([base, R, W]);
      return this;
    }
    normals() {
      const P = this.pos, Nn = new Float32Array(P.length), I = this.idx;
      for (let i = 0; i < I.length; i += 3) {
        const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
        const e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], e2 = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
        const n = cross(e1, e2);
        for (const k of [a, b, c]) { Nn[k] += n[0]; Nn[k + 1] += n[1]; Nn[k + 2] += n[2]; }
      }
      (this.seams || []).forEach(([base, R, W]) => { // Naht an u=0/u=1 glätten
        for (let r = 0; r < R; r++) { const a = (base + r * W) * 3, b = (base + r * W + W - 1) * 3; for (let k = 0; k < 3; k++) { const s = Nn[a + k] + Nn[b + k]; Nn[a + k] = s; Nn[b + k] = s; } }
      });
      for (let i = 0; i < Nn.length; i += 3) { const l = Math.hypot(Nn[i], Nn[i + 1], Nn[i + 2]) || 1; Nn[i] /= l; Nn[i + 1] /= l; Nn[i + 2] /= l; }
      this.nrm = Nn;
      return this;
    }
    bounds() {
      const P = this.pos, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], P[i + k]); mx[k] = Math.max(mx[k], P[i + k]); }
      return { mn, mx };
    }
  }

  /* ---------- Shader ---------- */
  const VS = `#version 300 es
  in vec3 aPos; in vec3 aNrm; in vec2 aUv; in vec2 aUvc; in float aZone;
  uniform mat4 uVP; uniform mat4 uLVP;
  out vec3 vPos; out vec3 vNrm; out vec2 vUv; out vec2 vUvc; out float vZone; out vec4 vL;
  void main(){ vPos=aPos; vNrm=aNrm; vUv=aUv; vUvc=aUvc; vZone=aZone; vL=uLVP*vec4(aPos,1.0); gl_Position=uVP*vec4(aPos,1.0); }`;

  const FS = `#version 300 es
  precision highp float;
  in vec3 vPos; in vec3 vNrm; in vec2 vUv; in vec2 vUvc; in float vZone; in vec4 vL;
  out vec4 outC;
  uniform vec3 uCam; uniform vec3 uColor; uniform float uRough; uniform float uSpec; uniform float uSheen; uniform float uSkin;
  uniform int uPat; uniform float uPatS; uniform float uBump; uniform float uPatP;
  uniform sampler2D uMap; uniform float uHasMap;
  uniform vec4 uCut; uniform float uCutOn;
  uniform highp sampler2DShadow uShadow;
  uniform float uFit; uniform vec3 uZC[16]; uniform float uSel; uniform float uTime; uniform float uInner;
  uniform vec3 uLk; uniform vec3 uLf; uniform vec3 uLr;
  uniform vec3 uCol2; uniform float uFaceK;
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  float sst(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.0,1.0); return t*t*(3.0-2.0*t); } // wie smoothstep, auch mit fallender Flanke
  float pat(vec2 c){
    c*=uPatS;
    if(uPat==1){ // Denim: Köper diagonal + Garnungleichmässigkeit
      float tw=0.5+0.5*sin((c.x*0.9+c.y)*34.9); float sl=noise(c*vec2(0.6,6.0)); return tw*0.65+sl*0.35; }
    if(uPat==2){ // Grobstrick: V-Maschen
      vec2 g=vec2(c.x/0.55,c.y/0.62); vec2 f=fract(g); float x=abs(f.x-0.5)*2.0; float v=1.0-abs(f.y-x*0.5-0.25)*2.4; return clamp(v,0.0,1.0)*0.9+noise(c*3.0)*0.1; }
    if(uPat==3){ return 0.5+0.5*sin(c.x*14.0); } // Rippe
    if(uPat==4){ vec2 g=vec2(c.x/0.28,c.y/0.3); vec2 f=fract(g); float x=abs(f.x-0.5)*2.0; return clamp(1.0-abs(f.y-x*0.5-0.25)*2.4,0.0,1.0); } // Feinstrick
    if(uPat==5){ return noise(c*vec2(1.8,22.0))*0.5+noise(c*vec2(22.0,1.8))*0.5; } // Leinen
    if(uPat==7){ return noise(c*9.0)*0.6+noise(c*22.0)*0.4; } // Jersey
    if(uPat==8){ return 0.5+0.25*sin((c.x+c.y)*30.0)+0.25*noise(c*12.0); } // Twill/Canvas/Anzug
    if(uPat==11){ return noise(c*6.0)*0.6+noise(c*18.0)*0.4; } // Velours
    if(uPat==12){ vec2 f=fract(c*3.2); return (f.x<0.5)!=(f.y<0.5)?1.0:0.35; } // Oxford
    if(uPat==13){ vec2 f=fract(c*2.6)-0.5; return 1.0-smoothstep(0.15,0.32,length(f)); } // Piqué
    if(uPat==14){ return noise(vec2(c.x*13.0,c.y*0.22))*0.6+noise(vec2(c.x*42.0,c.y*0.5))*0.4; } // Haar: feine Längsfasern
    if(uPat==15){ return noise(c*4.0)*0.6+noise(c*15.0)*0.4; } // Haut
    return 0.5;
  }
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
  float shadow(vec4 l){ vec3 p=l.xyz/l.w*0.5+0.5; if(p.x<0.0||p.x>1.0||p.y<0.0||p.y>1.0) return 1.0;
    float s=0.0; vec2 t=vec2(1.0/2048.0)*1.6;
    for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++) s+=texture(uShadow,vec3(p.xy+vec2(i,j)*t,p.z-0.0018));
    return s/25.0; }
  float ggx(vec3 N,vec3 H,float r){ float a=r*r; float a2=a*a; float d=max(dot(N,H),0.0); d=d*d*(a2-1.0)+1.0; return a2/(3.14159*d*d); }
  void main(){
    if(uCutOn>0.5){ float hw=uCut.w*(1.0-vUv.y/uCut.z); float du=abs(vUv.x-uCut.x); if(vUv.y<uCut.z && vUv.y>uCut.y && du<hw) discard; }
    // Haar: Strähnen (ca. 4 mm) und Büschel (ca. 2 cm); die Spitzen laufen unregelmässig aus statt als glatte Kante
    float hsid=0.0, hclump=0.0; vec3 Th=vec3(0.0,-1.0,0.0);
    if(uPat==14){ float lay=floor(vZone+0.5); float xs=vUvc.x*2.6+0.9*noise(vec2(vUvc.x*0.9,5.0+lay)); // ungleich breite Strähnen
      hsid=floor(xs)+lay*37.0; hclump=floor(vUvc.x*0.55)+lay*11.0;
      if(lay<2.5){ float fx=abs(fract(xs)-0.5)*2.0, f2=abs(fract(xs*2.9+0.3)-0.5)*2.0; // jede Strähne läuft spitz aus
        float len=(0.03+0.09*lay)*(0.3+0.7*noise(vec2(vUvc.x*0.55,3.0+lay)))+0.05*hash(vec2(hsid,7.0));
        float tip=1.0-len*(0.2+0.8*fx)-0.02*f2; if(vUv.y>tip) discard; } }
    vec3 N=normalize(vNrm);
    bool back=!gl_FrontFacing; if(back) N=-N;
    // Struktur + Bump
    float h=pat(vUvc); vec3 alb=uColor;
    float aa=clamp(1.0-length(fwidth(vUvc))*uPatS/(uPatP*0.6),0.0,1.0); h=mix(0.5,h,aa);
    if(uPat>0){
      float e=0.035; float hx=pat(vUvc+vec2(e,0.0)), hy=pat(vUvc+vec2(0.0,e));
      vec3 dpx=dFdx(vPos), dpy=dFdy(vPos); vec2 dtx=dFdx(vUvc), dty=dFdy(vUvc);
      vec3 Tr=dpx*dty.y-dpy*dtx.y;
      if(uPat==14){ vec3 Tv=vec3(0.0,-1.0,0.0)+N*N.y+vec3(N.x,0.0,N.z)*0.15; if(dot(Tv,Tv)>1e-8) Th=normalize(Tv); } // Faserrichtung: am Kopf entlang nach unten (glatt, nicht je Dreieck)
      if(dot(Tr,Tr)>1e-12){ vec3 T=normalize(Tr-N*dot(N,Tr)); vec3 B=cross(N,T);
        hx=mix(0.5,hx,aa); hy=mix(0.5,hy,aa); vec3 Np=N-uBump*((hx-h)/e*T+(hy-h)/e*B)*0.02; if(dot(Np,Np)>1e-8) N=normalize(Np); }
      if(uPat==1) alb=mix(alb,alb*1.45+0.03,h*0.35);
      else if(uPat==14) alb*=(0.86+0.28*h)*(0.84+0.26*hash(vec2(hsid,1.0)))*(0.95+0.1*hash(vec2(hclump,2.0)));
      else if(uPat==15) alb*=0.96+0.08*h;
      else alb*=0.9+0.2*h;
    }
    if(uPat==16){ // Gesicht auf dem Körper-Netz: Brauen, Wimpernlinie, Lippen (vUv = cm ab Augenmitte)
      float fr=sst(0.05,0.4,vNrm.z); vec2 fc=vec2(abs(vUv.x),vUv.y); float thK=mix(0.82,1.02,uFaceK);
      float bu=(fc.x-1.15)/5.0; float yb=mix(1.62,1.45,uFaceK)+mix(0.95,0.7,uFaceK)*pow(max(bu,0.0),0.8)-1.0*pow(max(bu,0.0),2.6);
      float bt=mix(0.56,0.12,pow(clamp(bu,0.0,1.0),1.2))*thK*(0.8+0.4*noise(vec2(fc.x*13.0,1.0)));
      float bm=sst(bt,bt*0.6,abs(fc.y-yb))*sst(-0.05,0.2,bu)*sst(1.0,0.85,bu);
      bm*=0.72+0.28*noise(vec2(fc.x*30.0-fc.y*26.0,fc.y*7.0));
      alb=mix(alb,uCol2*0.5,bm*0.92*fr);
      float dx=fc.x-3.23, s=(dx-0.2)/1.3, yl=0.5-0.55*s*s; float inX=sst(-1.2,-0.9,dx)*sst(1.5,1.3,dx);
      float lash=sst(-0.1,-0.02,fc.y-yl)*sst(0.3,0.12,fc.y-yl)*inX*(0.55+0.45*sst(-0.6,1.0,dx));
      float crease=sst(0.75,0.25,fc.y-yl)*sst(-0.05,0.1,fc.y-yl)*inX;
      float lowl=sst(0.07,0.02,abs(fc.y+0.47-0.3*s*s))*inX*0.3;
      alb=mix(alb,alb*vec3(0.78,0.7,0.68),crease*0.45*fr);
      alb=mix(alb,vec3(0.035,0.025,0.02),max(lash*0.9,lowl)*fr);
      float lx=fc.x/2.5, cy=-7.12-0.12*lx*lx; // Lippen
      float yu=mix(-5.95+0.16*exp(-pow((fc.x-0.48)/0.4,2.0))-0.1*exp(-pow(fc.x/0.25,2.0)),cy,pow(clamp(lx,0.0,1.0),1.7));
      float ylo=mix(-8.2,cy,pow(clamp(lx,0.0,1.0),2.2));
      float lm=sst(yu+0.1,yu-0.08,fc.y)*sst(ylo-0.1,ylo+0.08,fc.y)*sst(1.02,0.9,lx);
      vec3 lipc=mix(alb*vec3(0.86,0.6,0.58),vec3(0.6,0.2,0.22),0.36);
      alb=mix(alb,lipc,lm*mix(0.8,0.42,uFaceK)*fr);
      alb=mix(alb,alb*0.55,sst(0.09,0.02,abs(fc.y-cy))*sst(1.0,0.8,lx)*0.6*fr);
      alb=mix(alb,alb*vec3(1.04,0.9,0.88),0.5*fr*exp(-pow((fc.x-4.6)/1.9,2.0)-pow((fc.y+3.6)/1.5,2.0))); }
    float eyeHi=0.0;
    if(uPat==17){ // Auge: Lederhaut, Iris mit Fasern und dunklem Rand, Pupille, Glanzpunkt (vUv = Blickrichtung)
      float r=length(vUv); vec2 dn=vUv/max(r,1e-4); float ir=r/0.43;
      vec3 scl=vec3(0.9,0.88,0.86)*(1.0-0.3*sst(0.45,1.0,r)); scl=mix(scl,vec3(0.8,0.55,0.52),0.2*sst(0.6,1.0,r));
      vec3 iris=uColor*(0.6+0.8*(noise(dn*6.0)*0.6+noise(dn*17.0)*0.4))*(0.6+0.7*sst(0.3,0.85,ir));
      iris=mix(iris,iris*vec3(1.3,1.15,0.9),0.35*sst(0.75,0.4,ir)); iris*=1.0-0.8*sst(0.8,1.0,ir);
      alb=mix(iris,scl,sst(0.41,0.45,r)); alb=mix(vec3(0.004),alb,sst(0.13,0.165,r));
      alb*=1.0-0.4*sst(0.05,0.4,vUv.y);
      eyeHi=sst(0.06,0.03,length(vUv-vec2(-0.11,0.1))); }
    if(uHasMap>0.5){ vec4 m=texture(uMap,vUv); alb=mix(alb,pow(m.rgb,vec3(2.2)),m.a); }
    if(uFit>0.5){ int z=int(vZone+0.5);
      if(z>0){ vec3 zc=uZC[z]; float st=0.5+0.5*sin((vUvc.x+vUvc.y)*1.3); alb=mix(alb,zc*0.9,0.86+0.06*st);
        if(abs(vZone-uSel)<0.5) alb=mix(alb,vec3(1.0),0.18+0.12*sin(uTime*5.0)); }
      else alb=mix(alb,vec3(0.55),0.55); }
    if(back) alb*=uInner;
    vec3 V=normalize(uCam-vPos);
    float ro=uRough; vec3 col=vec3(0.0);
    float sh=uPat==17?1.0:shadow(vL);
    vec3 Ls[3]; Ls[0]=uLk; Ls[1]=uLf; Ls[2]=uLr; vec3 Lc[3]; Lc[0]=vec3(2.05,1.95,1.8)*sh; Lc[1]=vec3(0.45,0.5,0.6); Lc[2]=vec3(0.9,0.86,0.82);
    for(int i=0;i<3;i++){ vec3 L=normalize(Ls[i]); float nl=dot(N,L);
      float d= uSkin>0.5 ? max((nl+0.45)/1.45,0.0) : uPat==17 ? max((nl+0.8)/1.8,0.0) : max(nl,0.0);
      vec3 H=normalize(L+V); float sp=ggx(N,H,max(ro,0.08))*uSpec*0.25*max(nl,0.0);
      vec3 dif=alb*d; if(uSkin>0.5) dif+=alb*vec3(0.22,0.05,0.02)*max(0.0,1.0-abs(nl))*0.6;
      vec3 spc=vec3(sp);
      if(uPat==14){ // Haarglanz: zwei Bänder quer zur Faser (hell und in Haarfarbe), je Strähne leicht versetzt
        float sh2=(noise(vec2(vUvc.x*0.3,2.0))-0.5)*0.2+(noise(vec2(vUvc.x*2.6,5.0))-0.5)*0.06; vec3 T1=normalize(Th+N*(sh2-0.10)), T2=normalize(Th+N*(sh2+0.24));
        float a1=dot(T1,H), a2=dot(T2,H), w=smoothstep(-0.25,0.35,nl);
        spc=(vec3(0.13)*pow(max(1.0-a1*a1,0.0),60.0)+alb*0.7*pow(max(1.0-a2*a2,0.0),14.0))*w*uSpec;
        dif=alb*max((nl+0.3)/1.3,0.0); }
      col+=(dif+spc)*Lc[i]; }
    float fres=pow(1.0-max(dot(N,V),0.0),4.0);
    col+=alb*uSheen*fres*1.2;
    vec3 sky=vec3(0.95,0.93,0.9), gnd=vec3(0.55,0.5,0.45);
    col+=alb*mix(gnd,sky,N.y*0.5+0.5)*0.36;
    col+=vec3(3.0)*eyeHi;
    col=aces(col*0.9); col=pow(col,vec3(1.0/2.2));
    outC=vec4(col,1.0);
  }`;

  const FLOOR_FS = `#version 300 es
  precision highp float; in vec3 vPos; in vec4 vL; out vec4 outC;
  uniform highp sampler2DShadow uShadow; uniform vec3 uColor;
  void main(){ vec3 p=vL.xyz/vL.w*0.5+0.5; float s=0.0; vec2 t=vec2(1.0/2048.0)*2.6;
    for(int i=-3;i<=3;i++) for(int j=-3;j<=3;j++) s+=texture(uShadow,vec3(p.xy+vec2(i,j)*t,p.z-0.002));
    s/=49.0; float r=length(vPos.xz); float a=1.0-smoothstep(45.0,120.0,r);
    float ao=smoothstep(0.0,30.0,r)*0.25+0.75;
    vec3 c=uColor*(0.55+0.45*s)*ao; outC=vec4(c*a,a); }`;

  const DEPTH_FS = `#version 300 es
  precision highp float; out vec4 o; void main(){ o=vec4(1.0); }`;

  const PICK_FS = `#version 300 es
  precision highp float; in float vZone; out vec4 o; uniform float uId; void main(){ o=vec4(uId/255.0, floor(vZone+0.5)/255.0, 0.0, 1.0); }`;

  const PATP = { 1: 0.18, 2: 0.6, 3: 0.45, 4: 0.3, 5: 0.12, 7: 0.1, 8: 0.21, 11: 0.2, 12: 0.31, 13: 0.38, 14: 0.15, 15: 0.25 };
  const PATS = { none: 0, denim: 1, knit: 2, rib: 3, wool: 4, linen: 5, satin: 0, cotton: 7, canvas: 8, twill: 8, suiting: 8, nylon: 0, leather: 0, suede: 11, oxford: 12, pique: 13, hair: 14, skin: 15, face: 16, eye: 17 };

  /* ---------- Renderer ---------- */
  function create(canvas, opt = {}) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: !!opt.preserve });
    if (!gl) return null;
    const compile = (vs, fs) => {
      const p = gl.createProgram();
      for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('Shader: ' + gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      ['aPos', 'aNrm', 'aUv', 'aUvc', 'aZone'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Link: ' + gl.getProgramInfoLog(p));
      const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const inf = gl.getActiveUniform(p, i); u[inf.name.replace('[0]', '')] = gl.getUniformLocation(p, inf.name); }
      return { p, u };
    };
    const prog = compile(VS, FS), floorP = compile(VS, FLOOR_FS), depthP = compile(VS, DEPTH_FS), pickP = compile(VS, PICK_FS);

    // Shadow Map
    const SM = 2048;
    const shTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, shTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SM, SM);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const shFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shFb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const white = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, white); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 0]));

    function mesh(geo) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const bufs = [];
      const put = (i, data, size) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data instanceof Float32Array ? data : new Float32Array(data), gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 0, 0); bufs.push(b); };
      put(0, geo.pos, 3); put(1, geo.nrm, 3); put(2, geo.uv, 2); put(3, geo.uvc, 2); put(4, geo.zone, 1);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geo.idx), gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return { vao, count: geo.idx.length, bufs, ib, del() { gl.deleteVertexArray(vao); bufs.forEach(b => gl.deleteBuffer(b)); gl.deleteBuffer(ib); } };
    }
    const floorGeo = (() => { const g = new Geo(); const rows = []; for (const r of [0.01, 30, 70, 130]) { const ring = []; for (let k = 0; k < 64; k++) { const a = k / 64 * Math.PI * 2; ring.push([Math.cos(a) * r, 0, Math.sin(a) * r]); } rows.push(ring); } g.loft(rows, { flip: true }); g.normals(); return g; })();
    const floorMesh = mesh(floorGeo);
    const texCache = new Map();
    function texture(cv) {
      if (!cv) return null;
      if (texCache.has(cv)) return texCache.get(cv);
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      const ext = gl.getExtension('EXT_texture_filter_anisotropic'); if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      texCache.set(cv, t);
      if (texCache.size > 80) { const [k, v] = texCache.entries().next().value; gl.deleteTexture(v); texCache.delete(k); }
      return t;
    }

    const Lk = norm([-0.55, 1.0, 0.75]), Lf = norm([0.8, 0.35, 0.6]), Lr = norm([0.2, 0.6, -1.0]);
    const lightVP = (() => { const c = [0, 95, 0], e = add(c, scl(Lk, 300)); return M4.mul(M4.ortho(-120, 120, -120, 120, 50, 600), M4.lookAt(e, c, [0, 1, 0])); })();

    function draws(items, P, setMat) {
      for (const it of items) {
        if (!it.mesh) continue;
        setMat && setMat(it);
        gl.bindVertexArray(it.mesh.vao); gl.drawElements(gl.TRIANGLES, it.mesh.count, gl.UNSIGNED_INT, 0);
      }
    }
    /* scene: {items:[{mesh, mat, id}], cam:{eye,target}, fov, floor:bool, fit:bool, sel, time, floorColor} */
    function render(scene, target) {
      const w = target ? target.w : canvas.width, h = target ? target.h : canvas.height;
      // 1) Schatten
      gl.bindFramebuffer(gl.FRAMEBUFFER, shFb); gl.viewport(0, 0, SM, SM);
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.colorMask(false, false, false, false);
      gl.useProgram(depthP.p); gl.uniformMatrix4fv(depthP.u.uVP, false, lightVP);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
      draws(scene.items.filter(i => !i.noShadow), depthP);
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true);
      // 2) Hauptbild
      gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null); gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const VP = M4.mul(M4.persp(scene.fov || 0.5, w / h, 10, 2000), M4.lookAt(scene.cam.eye, scene.cam.target, [0, 1, 0]));
      if (scene.floor !== false) {
        gl.useProgram(floorP.p); gl.uniformMatrix4fv(floorP.u.uVP, false, VP); gl.uniformMatrix4fv(floorP.u.uLVP, false, lightVP);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shTex); gl.uniform1i(floorP.u.uShadow, 1);
        gl.uniform3fv(floorP.u.uColor, scene.floorColor || [0.93, 0.9, 0.85]);
        gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(floorMesh.vao); gl.drawElements(gl.TRIANGLES, floorMesh.count, gl.UNSIGNED_INT, 0);
        gl.depthMask(true); gl.disable(gl.BLEND);
      }
      const U = prog.u; gl.useProgram(prog.p);
      gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniformMatrix4fv(U.uLVP, false, lightVP);
      gl.uniform3fv(U.uCam, scene.cam.eye); gl.uniform3fv(U.uLk, Lk); gl.uniform3fv(U.uLf, Lf); gl.uniform3fv(U.uLr, Lr);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shTex); gl.uniform1i(U.uShadow, 1);
      gl.uniform1i(U.uMap, 0); gl.uniform1f(U.uTime, scene.time || 0);
      draws(scene.items, prog, it => {
        const m = it.mat;
        gl.uniform3fv(U.uColor, m.color); gl.uniform1f(U.uRough, m.rough ?? 0.7); gl.uniform1f(U.uSpec, m.spec ?? 0.3); gl.uniform1f(U.uSheen, m.sheen ?? 0.2);
        gl.uniform1f(U.uSkin, m.skin ? 1 : 0); gl.uniform1i(U.uPat, PATS[m.pat] || 0); gl.uniform1f(U.uPatP, PATP[PATS[m.pat]] || 0.3); gl.uniform1f(U.uPatS, m.patS || 1); gl.uniform1f(U.uBump, m.bump ?? 1);
        gl.uniform1f(U.uInner, m.inner ?? 0.45); gl.uniform3fv(U.uCol2, m.color2 || [0.05, 0.035, 0.03]); gl.uniform1f(U.uFaceK, m.faceK || 0);
        const tx = texture(m.map); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx || white); gl.uniform1f(U.uHasMap, tx ? 1 : 0);
        gl.uniform1f(U.uCutOn, m.cut ? 1 : 0); if (m.cut) gl.uniform4fv(U.uCut, m.cut);
        const fit = scene.fit && m.zc; gl.uniform1f(U.uFit, fit ? 1 : 0);
        if (fit) { gl.uniform3fv(U.uZC, m.zc); gl.uniform1f(U.uSel, scene.sel || -1); }
      });
      gl.bindVertexArray(null);
      return VP;
    }
    let pickFb = null, pickTex = null, pickDepth = null, pw = 0, ph = 0;
    function pick(scene, x, y) {
      const w = canvas.width, h = canvas.height;
      if (!pickFb || pw !== w || ph !== h) {
        pickFb = gl.createFramebuffer(); pickTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, pickTex);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
        pickDepth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, pickDepth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, pickFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pickTex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, pickDepth);
        pw = w; ph = h;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, pickFb); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      const VP = M4.mul(M4.persp(scene.fov || 0.5, w / h, 10, 2000), M4.lookAt(scene.cam.eye, scene.cam.target, [0, 1, 0]));
      gl.useProgram(pickP.p); gl.uniformMatrix4fv(pickP.u.uVP, false, VP);
      scene.items.forEach((it, i) => { if (!it.mesh) return; gl.uniform1f(pickP.u.uId, it.pickId || 0); gl.bindVertexArray(it.mesh.vao); gl.drawElements(gl.TRIANGLES, it.mesh.count, gl.UNSIGNED_INT, 0); });
      const px = new Uint8Array(4); gl.readPixels(Math.round(x), Math.round(h - y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null);
      return { id: px[0], zone: px[1] };
    }
    return { gl, canvas, mesh, render, pick, texture };
  }

  return { Geo, create, M4, V3, hex2lin, srgb2lin };
})();
