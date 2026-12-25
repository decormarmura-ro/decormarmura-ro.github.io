/* Desenul celor doua treceri, pe placa video. Functia MOTOR ruleaza intr-un worker, separat de pagina: oricat ar fi
   pagina de ocupata (cand se incarca pagina urmatoare), miscarea ramane fluida. Nu foloseste nimic din afara ei.
     fel 'aur'   spirala de aur si constructia ei, apoi piatra se deschide in patratele de aur
     fel 'praf'  praful ridicat de cariera cand cade
   Intoarce { porneste(masuri) }, care intoarce { cadru(t, viu), sfarsit }: t = secunda din miscare, viu = ceasul care nu sta. */
window.MOTOR = function (panza, d) {
  const g = panza.getContext('webgl', { antialias: false, depth: false, alpha: true, powerPreference: 'high-performance' });
  if (!g) return null;
  const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lin = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };

  function program(sursa) {
    const p = g.createProgram();
    for (const [t, s] of [[g.VERTEX_SHADER, 'attribute vec2 v; void main(){ gl_Position=vec4(v,0.,1.); }'], [g.FRAGMENT_SHADER, sursa]]) {
      const x = g.createShader(t);
      g.shaderSource(x, s);
      g.compileShader(x);
      if (!g.getShaderParameter(x, g.COMPILE_STATUS)) { console.error(g.getShaderInfoLog(x)); return null; }
      g.attachShader(p, x);
    }
    g.bindAttribLocation(p, 0, 'v');
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) { console.error(g.getProgramInfoLog(p)); return null; }
    g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    const loc = {};
    return new Proxy({}, { get: (_, n) => (n in loc ? loc[n] : loc[n] = g.getUniformLocation(p, n)) });
  }
  function textura(i, imagine) {
    g.activeTexture(g.TEXTURE0 + i);
    g.bindTexture(g.TEXTURE_2D, g.createTexture());
    g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, imagine);
    for (const [n, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, n, v);
  }
  const ZGOMOT = `
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float z(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }`;

  // ======================================================================== trecerea de aur
  if (d.fel === 'aur') {
    const FI = (1 + Math.sqrt(5)) / 2, I = 1 / FI, N = 12, NA = 13, NL = 20;
    const PX = 1 + I ** 4 / (1 - I ** 4), PY = I / (1 - I ** 4);          // polul: ochiul spiralei, in dreptunghiul [0,fi]x[0,1]
    const U = `precision highp float;
#define N ${N}
#define NA ${NA}
#define NL ${NL}
uniform vec2 Rz, E, O; uniform float K, U, Zo, T;      // panza, polul, oglindirea; pixeli pe unitate css; scara; apropierea; timpul
uniform vec4 Sc, Pl[N], Ar[NA], Ca[NA], Li[NL];        // scena; lespezile; arcele: centru, raza, cercul intreg / directiile capetelor; liniile
uniform vec2 De[N], Ls[NL], Vf, Bt;                    // deplasarea lespezilor; taria si grosimea liniilor; varful; butonul (jumatati)
uniform float Cr[N], Me[N], V, Al, No, Ae, Ag, Fr, Fu, Oc, De2, Ve, Ln, Ra;   // crapatura si mersul fiecarei lespezi; cat e trasat; ...
uniform vec4 Ch;                                       // chenarul care ramane: stanga, dreapta, taria, grosimea
uniform sampler2D Tp, Tr;
const vec2 P=vec2(${PX.toFixed(7)}, ${PY.toFixed(7)});
const vec3 AUR=vec3(1.,.66,.27), ALB=vec3(1.,.93,.74);
${ZGOMOT}
vec2 can(vec2 p){ vec2 c=(p-E)/U; c.x*=O.x; if(O.y>.5) c=c.yx; return c+P; }
vec2 ecr(vec2 v){ if(O.y>.5) v=v.yx; v.x*=O.x; return v; }
float cr(vec2 a, vec2 b){ return a.x*b.y-a.y*b.x; }
float fir(float x, float w){ return smoothstep(w+.75, w-.25, x); }
void main(){
  vec2 p=vec2(gl_FragCoord.x, Rz.y-gl_FragCoord.y)/K;
  float px=U*Zo, bob=h(gl_FragCoord.xy+fract(T)*61.);
  vec2 c=can(E+(p-E)/Zo), q=c; vec4 rr=vec4(0.); float lovit=0., cra=0.;
  for(int i=0;i<N;i++){ vec4 r=Pl[i];
    if(c.x>=r.x&&c.y>=r.y&&c.x<r.z&&c.y<r.w){ q=c-De[i]; rr=r; cra=Cr[i]; lovit=1.; break; } }
  vec3 col=vec3(0.), plus=vec3(0.); float al=0.;

  if(lovit>.5){
    // ---------- fata pietrei: cariera, in noaptea care se lasa, luminata de linii
    float dm=1e5, cerc=0., fm=0.; vec2 vm=vec2(1e3);
    for(int i=0;i<NA;i++){ vec4 a=Ar[i]; if(a.z<=0.) continue;
      vec2 e=q-a.xy; float l=length(e), dd=abs(l-a.z)*px;
      cerc+=a.w*fir(dd, .42);
      vec4 s=Ca[i]; vec2 w=vec2(1e3);
      if(cr(s.zw,e)>=0.&&cr(e,s.xy)>=0.) w=e*(a.z/max(l,1e-5)-1.);
      else { vec2 w1=s.xy*a.z-e, w2=s.zw*a.z-e; w=dot(w1,w1)<dot(w2,w2)?w1:w2; }
      float m=dot(w,w); if(m<dm){ dm=m; vm=w; fm=float(i); } }
    dm=sqrt(dm)*px;
    // unde suntem pe spirala: cate arce in urma varfului
    float ras=length(q-P), urma=max(V-(log(max(ras,1e-4)/.0062)/${Math.log(FI).toFixed(6)}), 0.);
    float cometa=.42+1.9*exp(-urma*1.15)+.16*sin(urma*2.4-T*3.);
    float li=0., aur=0.;
    for(int i=0;i<NL;i++){ if(Ls[i].x<=0.) continue; vec4 s=Li[i]; vec2 a=q-s.xy, b=s.zw-s.xy;
      float x=length(a-b*clamp(dot(a,b)/dot(b,b),0.,1.))*px; li+=Ls[i].x*fir(x,Ls[i].y); aur+=Ls[i].x/(1.+x*x*.02); }
    vec2 uv=(E+ecr(q-P)*U-Sc.xy)/Sc.zw; uv=1.-abs(1.-abs(uv));
    vec3 s=texture2D(Tp,uv).rgb; s*=s;
    float uy=clamp(uv.y,.001,.999)/3.;
    vec3 n=vec3(texture2D(Tr,vec2(uv.x,uy)).r*2.-1., texture2D(Tr,vec2(uv.x,uy+.3333333)).r*2.-1., 0.); n.z=sqrt(max(0.,1.-dot(n,n)));
    float pr=texture2D(Tr,vec2(uv.x,uy+.6666667)).r, k=U/870.;
    vec2 ds=ecr(vm)*px, dv=ecr(Vf-q)*px, de=ecr(P-q)*px;
    float ls=length(ds), lv=length(dv), le=length(de);
    float l1=max(dot(n,vec3(ds,46.*k)/sqrt(ls*ls+2116.*k*k)),0.)/(1.+ls*ls/(6400.*k*k))*cometa*Ln;
    float l2=max(dot(n,vec3(dv,70.*k)/sqrt(lv*lv+4900.*k*k)),0.)/(1.+lv*lv/(36000.*k*k))*Ve;
    float l3=max(dot(n,vec3(de,90.*k)/sqrt(le*le+8100.*k*k)),0.)/(1.+le*le/(30000.*k*k))*Ae;
    vec3 noapte=mix(vec3(1.), vec3(.082,.104,.158), No);
    col=s*(noapte+pr*(AUR*(l1*2.6+l3*3.2)+vec3(1.,.74,.38)*l2*4.4));
    // muchia lespezii: cand se deschide, lumina de dedesubt ii prinde marginea
    vec2 m1=min(c-rr.xy, rr.zw-c); float mu=min(m1.x,m1.y)*px;
    plus+=(ALB*exp(-mu*.9)*1.1+AUR*exp(-mu/15.)*.26)*cra;
    // liniile
    float lat=1.15+.45*exp(-urma*.9);
    plus+=ALB*fir(dm,lat)*min(1.15,.62+cometa*.45)*Ln+AUR*(cometa*Ln*(.34/(1.+dm*dm*.045)+.075/(1.+dm*dm*.0011)));
    plus+=mix(AUR,ALB,.5)*(li*.78+cerc)+AUR*aur*.15;
    plus+=(ALB/(1.+lv*lv*.055)+AUR*.5/(1.+lv*lv*.0016))*max(Ve,.0)*.9;
    al=Al; col*=Al;
  } else {
    // ---------- prin deschidere: grosimea lespezii, apoi pagina urmatoare
    vec2 X=P+(c-P)/(1.-Oc); float per=0., s=0., me=0.;
    for(int i=0;i<N;i++){ vec4 r=Pl[i];
      if(X.x>=r.x&&X.y>=r.y&&X.x<r.z&&X.y<r.w){ vec2 o=max(r.xy-c,c-r.zw)/max(abs(X-c),1e-6); s=clamp(max(o.x,o.y),0.,1.); q=X-De[i]; per=1.; me=Me[i]; break; } }
    if(per>.5){
      vec2 uv=(E+ecr(q-P)*U-Sc.xy)/Sc.zw; uv=1.-abs(1.-abs(uv));
      vec3 t=texture2D(Tp,uv).rgb; t*=t;
      float st=1.-smoothstep(0.,.10,me);                      // cat e doar crapata, toata lumina iese prin crapatura
      col=(t*.6+.06)*(vec3(.12,.12,.14)+vec3(1.,.78,.46)*(.16+1.9*s*s)); al=1.; plus=ALB*exp(-s*9.)*.5+(ALB*.9+AUR*.5)*st;
    } else {
      float d1=1e5, d2=1e5; vec2 cu=can(E+(p+vec2(-9.,-13.)*U/870.-E)/Zo);       // umbra cade spre dreapta-jos, ca soarele din cariera
      for(int i=0;i<8;i++){ vec4 r=Pl[i]; vec2 o=max(r.xy-X,X-r.zw), o2=max(r.xy-cu,cu-r.zw);
        d1=min(d1,length(max(o,0.))); d2=min(d2,length(max(o2,0.))); }
      d1*=px; d2*=px;
      al=1.-(1.-.46*exp(-d2/30.))*(1.-.30*exp(-d1/9.))*(1.-De2);
      col=vec3(.21,.105,.030)*al;                             // intai in lumina de chihlimbar, apoi curata
      plus=AUR*(.30*exp(-d1/80.)+.5*exp(-d1/13.))*Ra;
    }
  }
  // raze: lumina de dupa piatra, in praful din aer
  vec2 w=p-E; float rw=length(w)+1., th=atan(w.y,w.x);
  float rz=z(vec2(th*9.,T*.22))*.6+z(vec2(th*23.+4.,-T*.3))*.4;
  plus+=AUR*Ra*(.10+.42*smoothstep(.42,.95,rz))*exp(-rw/(340.*U/870.))*lovit;
  // rama butonului, care se strange pana devine ochiul spiralei
  if(Fr>0.){ vec2 b=abs(w)-Bt+Fu; float x=abs(length(max(b,0.))+min(max(b.x,b.y),0.)-Fu);
    plus+=(ALB*fir(x,1.05)+AUR*(.42/(1.+x*x*.05)+.12/(1.+x*x*.002)))*Fr; }
  plus+=(ALB*1.3/(1.+rw*rw*.10)+AUR*.42/(1.+rw*rw*.006))*Ag;
  // chenarul care ramane pe pagina noua
  if(Ch.z>0.){ float x=min(abs(p.x-Ch.x),abs(p.x-Ch.y)); plus+=(ALB*.8*fir(x,Ch.w)+AUR*(.30/(1.+x*x*.05)+.05/(1.+x*x*.002)))*Ch.z; }
  // aurul se aduna ca lumina, nu ca vopsea: cat e deja luminos se satureaza spre alb
  col=sqrt(max(col,0.)); plus=1.-exp(-plus*1.25);
  vec3 o=col+plus*(1.-col*.6)+(bob-.5)/255.;
  gl_FragColor=vec4(clamp(o,0.,1.), clamp(al,0.,1.));
}`;
    const u = program(U);
    if (!u) return null;
    textura(0, d.poza);
    textura(1, d.relief);
    return { porneste };

    function porneste(d) {
      const { W, H, K, ex, ey, scara, oglinda, picioare } = d;
      g.viewport(0, 0, panza.width, panza.height);
      g.uniform2f(u.Rz, panza.width, panza.height);
      g.uniform1f(u.K, K);
      g.uniform2f(u.E, ex, ey);
      g.uniform1f(u.U, scara);
      g.uniform2f(u.O, oglinda, picioare ? 1 : 0);
      g.uniform4f(u.Sc, ...d.scena);
      g.uniform1i(u.Tp, 0);
      g.uniform1i(u.Tr, 1);

      // ---- constructia: patratele k = 0 (cel mare) ... 11, in patru directii: stanga, sus, dreapta, jos
      const BAZA = [
        { r: [0, 0, 1, 1], c: [1, 1], raza: 1 },
        { r: [1, 0, FI, I], c: [1, I], raza: I },
        { r: [1 + I ** 3, I, FI, 1], c: [1 + I ** 3, I], raza: I * I },
        { r: [1, 1 - I ** 3, 1 + I ** 3, 1], c: [1 + I ** 3, 1 - I ** 3], raza: I ** 3 },
      ];
      const DIR = [[-1, 0], [0, -1], [1, 0], [0, 1]], PE = 99;
      function patrat(k) {
        const j = ((k % 4) + 4) % 4, s = I ** (4 * Math.floor(k / 4)), b = BAZA[j];
        const x = v => PX + s * (v - PX), y = v => PY + s * (v - PY);
        return { j, r: [x(b.r[0]), y(b.r[1]), x(b.r[2]), y(b.r[3])], c: [x(b.c[0]), y(b.c[1])], raza: b.raza * s };
      }
      const P = Array.from({ length: N }, (_, k) => patrat(k));
      // lespezile din afara se intind pana dincolo de ecran
      const L = P.map(p => [...p.r]);
      L[0] = [-PE, -PE, 1, PE]; L[1] = [1, -PE, PE, I]; L[2] = [1 + I ** 3, I, PE, PE]; L[3] = [1, 1 - I ** 3, 1 + I ** 3, PE];
      const A = Array.from({ length: NA }, (_, i) => patrat(i - 1));       // arcul -1 iese din ecran
      // cat are de mers fiecare lespede pana nu se mai vede: unde e marginea ecranului, in unitatile constructiei
      const can = (x, y) => { let a = (x - ex) / scara * oglinda, b = (y - ey) / scara; if (picioare) [a, b] = [b, a]; return [a + PX, b + PY]; };
      const c1 = can(0, 0), c2 = can(W, H), X0 = Math.min(c1[0], c2[0]), X1 = Math.max(c1[0], c2[0]), Y0 = Math.min(c1[1], c2[1]), Y1 = Math.max(c1[1], c2[1]);
      const peste = 70 / scara;
      const drum = P.map((p, k) => (k === 0 ? 1 - X0 : k === 1 ? I - Y0 : k === 2 ? X1 - (1 + I ** 3) : k === 3 ? Y1 - (1 - I ** 3) : p.raza) + (k < 4 ? peste : p.raza * .08));

      // ---- timpul, in secunde
      const T = d.timp, G = 1.2;
      const t0 = T.trasare * (G - 1) / (G ** N - 1);
      const varf = t => t <= T.start ? 0 : Math.log(1 + (t - T.start) * (G - 1) / t0) / Math.log(G);    // cate arce sunt trasate
      // cand porneste fiecare lespede si cat merge: cele mici repede, una dupa alta; cele mari rar si greu
      const porneste = k => T.deschide + (T.ultima - T.deschide) * (1 - (N - 1 - k) / (N - 1) < 1 ? ((N - 1 - k) / (N - 1)) ** 1.55 : 0);
      const tine = k => .42 + (T.greu - .42) * ((N - 1 - k) / (N - 1)) ** 1.5;
      const piatra = x => { x = lim(x); const a = x ** 2.7, b = (1 - x) ** 2.15; return a / (a + b); };   // se urneste greu, se opreste lin
      const sfarsit = porneste(0) + tine(0);

      const Pl = new Float32Array(N * 4), De = new Float32Array(N * 2), Cr = new Float32Array(N), Ar = new Float32Array(NA * 4), Ca = new Float32Array(NA * 4), Li = new Float32Array(NL * 4), Ls = new Float32Array(NL * 2);
      const neted = (a, b, k) => { const q = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + q * q * k * .25; };     // maxim, fara colt

      function cadru(t, viu) {
        const v = varf(t);
        // lespezile: fiecare trage cu ea si pe cele ascunse dedesubt
        const mers = P.map((_, k) => piatra((t - porneste(k)) / tine(k)));
        const crapa = P.map((_, k) => lin(porneste(k) - .42, porneste(k) + .1, t));
        for (let k = 0; k < N; k++) {
          let o = 0;
          for (let a = k; a >= 0; a -= 4) o += mers[a] * drum[a] + crapa[a] * (1.6 + 2.4 * P[a].raza) / scara;
          const [dx, dy] = DIR[P[k].j], ox = dx * o, oy = dy * o;
          Pl.set([L[k][0] + ox, L[k][1] + oy, L[k][2] + ox, L[k][3] + oy], k * 4);
          De.set([ox, oy], k * 2);
          Cr[k] = crapa[k];
        }
        // arcele si cercurile lor
        let vx = PX, vy = PY;
        for (let i = 0; i < NA; i++) {
          const p = A[i], f = lim(v - (NA - 1 - i)), a0 = (p.j - 1) * Math.PI / 2, a1 = a0 - f * Math.PI / 2;
          const varsta = v - (NA - 1 - i);
          Ar.set([p.c[0], p.c[1], f > 0 ? p.raza : 0, i < 1 || i > 8 ? 0 : .34 * lin(0, .8, varsta) * (1 - .62 * lin(1.2, 3.4, varsta)) * (1 - lin(T.ultima - .3, T.ultima + .5, t))], i * 4);
          Ca.set([Math.cos(a0), Math.sin(a0), Math.cos(a1), Math.sin(a1)], i * 4);
          if (f > 0 && f < 1) { vx = p.c[0] + p.raza * Math.cos(a1); vy = p.c[1] + p.raza * Math.sin(a1); }
        }
        // liniile: bratul compasului la fiecare patrat, dreptunghiul mare, diagonalele prin pol
        const seg = (i, a, b, f, tarie, gros) => { f = lim(f); Li.set([a[0], a[1], a[0] + (b[0] - a[0]) * Math.max(f, .0001), a[1] + (b[1] - a[1]) * Math.max(f, .0001)], i * 4); Ls.set([f > 0 ? tarie : 0, gros], i * 2); };
        const stinge = 1 - .55 * lin(T.ultima - .2, T.ultima + .9, t);
        for (let k = 0; k < N; k++) {
          const p = P[k], a0 = (p.j - 1) * Math.PI / 2, e = [p.c[0] + p.raza * Math.cos(a0), p.c[1] + p.raza * Math.sin(a0)], x = v - (N - 1 - k) - 1;
          seg(k, e, p.c, lin(-.25, .62, x), (1 - .35 * lin(1, 4, x)) * stinge, .7);
        }
        const rama = k => lin(0, 1, v - k);
        seg(12, [FI, I], [FI, 0], rama(10.15), .7 * stinge, .62);
        seg(13, [FI, I], [FI, 1], rama(9.6), .7 * stinge, .62);
        seg(14, [FI, 0], [0, 0], rama(11), .7 * stinge, .62);
        seg(15, [1 + I ** 3, 1], [0, 1], rama(11.5), .7 * stinge, .62);
        const departe = lin(0, 1, (t - T.start - .05) / (T.trasare * .78)) ** 1.6, dg = .34 * stinge * (1 - .5 * lin(T.deschide, T.ultima, t));
        const raza = (i, x, y) => { const l = Math.hypot(x - PX, y - PY), m = 2.6; seg(i, [PX, PY], [PX + (x - PX) / l * m, PY + (y - PY) / l * m], departe, dg, .34); };
        raza(16, 0, 0); raza(17, FI, 1); raza(18, FI, 0); raza(19, 1, 1);

        g.uniform4fv(u['Pl[0]'], Pl); g.uniform2fv(u['De[0]'], De); g.uniform1fv(u['Cr[0]'], Cr); g.uniform1fv(u['Me[0]'], mers);
        g.uniform4fv(u['Ar[0]'], Ar); g.uniform4fv(u['Ca[0]'], Ca); g.uniform4fv(u['Li[0]'], Li); g.uniform2fv(u['Ls[0]'], Ls);
        g.uniform2f(u.Vf, vx, vy);
        g.uniform1f(u.V, v);
        g.uniform1f(u.T, viu);
        g.uniform1f(u.Zo, 1 + .05 * lin(T.start, T.deschide + .6, t) + .16 * piatra((t - T.deschide) / (sfarsit - T.deschide)));
        g.uniform1f(u.Al, lin(.12, .52, t));
        g.uniform1f(u.No, lin(.06, 1.0, t));
        const strans = lin(0, 1, t / T.start) ** 1.3, bw = d.buton[0] / 2, bh = d.buton[1] / 2;
        g.uniform2f(u.Bt, bw + (3.2 - bw) * strans, bh + (2 - bh) * strans);
        g.uniform1f(u.Fu, 6 * (1 - strans));
        g.uniform1f(u.Fr, lin(0, .16, t) * (1 - lin(T.start - .06, T.start + .14, t)) * (1 + .9 * strans));
        // ochiul: lumina soarelui, adunata in mijlocul butonului; intai straluceste, apoi doar lumineaza piatra din jur
        g.uniform1f(u.Ae, .62 * lin(T.start * .5, T.start + .1, t) * (1 - .72 * lin(T.start + .1, T.start + 1.2, t)) * (1 - lin(T.deschide - .1, T.deschide + .4, t)));
        g.uniform1f(u.Ag, 1.2 * lin(T.start * .6, T.start, t) * (1 - .86 * lin(T.start, T.start + .42, t)) * (1 - lin(T.deschide - .3, T.deschide, t)));
        g.uniform1f(u.Ve, v > 0 && v < NA ? (.16 + .84 * lin(5.5, 10, v)) * lin(0, 1.2, v) * (1 - lin(N, NA, v)) : 0);      // cat e mica, spirala nu trebuie sa orbeasca
        g.uniform1f(u.Ln, lin(0, .6, v) * stinge);
        g.uniform1f(u.Oc, .03);
        g.uniform1f(u.Ra, lin(T.deschide - .15, T.deschide + .7, t) * (1 - lin(T.ultima + .35, sfarsit - .1, t)));
        g.uniform1f(u.De2, .62 * (1 - lin(T.deschide + .5, sfarsit - .25, t)));
        // marginile lespezilor mari se opresc pe chenarul paginii si raman acolo
        if (d.chenar) {
          const z = 1 + .05 + .16 * piatra((t - T.deschide) / (sfarsit - T.deschide));
          const st = oglinda > 0 ? 0 : 2, dr = oglinda > 0 ? 2 : 0;
          const margine = k => ex + oglinda * ((k === 0 ? L[0][2] : L[2][0]) + De[k * 2] - PX) * scara * z;
          const a = neted(margine(st), d.chenar[0], 60), b = -neted(-margine(dr), -d.chenar[1], 60);
          g.uniform4f(u.Ch, a, b, lin(porneste(2) + .2, porneste(2) + .7, t) * (1 - lin(sfarsit - .1, sfarsit + T.stinge, t)) * .9, .62);
        } else g.uniform4f(u.Ch, 0, 0, 0, 1);
        g.drawArrays(g.TRIANGLES, 0, 3);
      }
      return { cadru, sfarsit: sfarsit + T.stinge };
    }
  }

  // ======================================================================== praful de la caderea carierei
  const u = program(`precision highp float;
uniform vec2 Rz; uniform float A, Z, S, V, C;     // ridicarea, asezarea, secunde de la izbire, ceasul, cat urca norul
${ZGOMOT}
float nor(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*z(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.; a*=.5; } return s; }
void main(){
  vec2 u=gl_FragCoord.xy/Rz.y; float y=u.y, x=abs(gl_FragCoord.x/Rz.x-.5)*2.;
  vec2 q=vec2((u.x-.5*Rz.x/Rz.y)*(2.3+.9*exp(-S*2.6))+4., u.y*2.3-C);                 // rotocoalele se umfla pe masura ce urca
  float n=nor(q+1.6*vec2(nor(q*1.3+V*.16), nor(q*1.3+5.2-V*.13)));
  float m=nor(u*6.5+vec2(n*2.5, -C*1.45));
  n=smoothstep(.18, .78, n);
  float sus=smoothstep(0., .42, A*2.3-y*(1.-.3*x)-(1.-n)*.75);
  float jos=1.-smoothstep(0., .55, Z*1.85-(1.-y)*.62-n*.66);
  float l=clamp(.30+.50*n+.28*(m-.5)+.10*y, 0., 1.);
  vec3 c=mix(vec3(.33,.30,.27), vec3(.86,.81,.74), l)*(.97+.06*h(gl_FragCoord.xy));
  float a=sus*jos; gl_FragColor=vec4(c*a, a);
}`);
  if (!u) return null;
  const c = d.pietre.getContext('2d');
  return { porneste(o) {
    const { W, H, timp: T } = o, K = d.pietre.width / W;
    g.viewport(0, 0, panza.width, panza.height);
    g.uniform2f(u.Rz, panza.width, panza.height);
    // pietricelele: intai cele care cad inaintea blocului, apoi aschiile aruncate la izbire
    const piatra = (x, y, vx, vy, r) => ({ x, y, vx, vy, r, a: Math.random() * 6, va: (Math.random() - .5) * 14, g: 60 + Math.random() * 110, f: Array.from({ length: 7 }, () => .6 + Math.random() * .5) });
    let pietre = Array.from({ length: 46 }, () => piatra(Math.random() * W, -20 - Math.random() * H * .7, (Math.random() - .5) * 60, 300 + Math.random() * 500, 1.5 + Math.random() ** 3 * 11));
    let inainte = 0, izbit = false, sterse = false;
    function aschii(t) {
      const dt = Math.min(.05, Math.max(0, t - inainte));
      inainte = t;
      if (t >= T.cade && !izbit) {
        izbit = true;
        pietre = Array.from({ length: 90 }, () => {
          const x = Math.random() * W, f = Math.random();
          return piatra(x, H + 10, (x / W - .5) * 900 + (Math.random() - .5) * 500, -H * (.7 + 1.5 * f), 2 + Math.random() ** 3 * 20);
        });
      }
      if (sterse) return;
      c.setTransform(K, 0, 0, K, 0, 0);
      c.clearRect(0, 0, W, H);
      if (izbit && pietre.every(p => p.y > H + 40 && p.vy > 0)) { sterse = true; return; }
      for (const p of pietre) {
        p.vy += 2600 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.a += p.va * dt;
        c.fillStyle = `rgb(${p.g + 12} ${p.g + 5} ${p.g - 4})`;
        c.beginPath();
        p.f.forEach((f, i) => c.lineTo(p.x + Math.cos(p.a + i * .898) * p.r * f, p.y + Math.sin(p.a + i * .898) * p.r * f));
        c.fill();
      }
    }
    return {
      // t se poate opri cat timp pagina noua nu e gata; viu curge mereu, deci praful nu ingheata niciodata
      cadru(t, viu) {
        aschii(t);
        const s = Math.max(0, t - T.cade), sv = Math.max(0, viu - T.cade);
        g.uniform1f(u.S, s);
        g.uniform1f(u.V, viu);
        g.uniform1f(u.C, .62 * (1 - Math.exp(-sv * 2.4)) + .26 * sv);        // tasneste, apoi pluteste: viteza scade fara salt
        g.uniform1f(u.A, 1 - (1 - lim(s / T.ridica)) ** 2.4);
        const w = Math.max(0, t - T.acoperit), q = lim(w * w / (w + .2) / (T.aseaza * T.aseaza / (T.aseaza + .2)));      // porneste lin, din loc
        g.uniform1f(u.Z, 1 - (1 - q) ** 1.7);
        g.drawArrays(g.TRIANGLES, 0, 3);
      },
      sfarsit: T.acoperit + T.aseaza,
    };
  } };
};

/* Ceasul trecerii: ruleaza in worker (sau, la nevoie, pe firul paginii). La poarta asteapta, lin, pana cand pagina noua e gata. */
window.MUNCA = function (MOTOR, port) {
  let m = null, panze = null, liber = false;
  const imagine = s => {
    const b = atob(s), o = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i);
    return createImageBitmap(new Blob([o], { type: 'image/webp' }));
  };
  port.onmessage = async ({ data }) => {
    if (data.salut) port.postMessage({ semn: 'salut' });
    if (data.deschide) liber = true;
    if (data.pregateste) {
      const d = data.pregateste;
      panze = d.panze;
      try {
        if (d.poza) [d.poza, d.relief] = await Promise.all([imagine(d.poza), imagine(d.relief)]);
        m = MOTOR(panze[0], { ...d, pietre: panze[1] });
      } catch (e) { console.error(e); }
      port.postMessage({ semn: 'pregatit', rau: !m });
    }
    if (data.porneste) {
      const o = data.porneste, semne = Object.entries(o.semne);
      panze[0].width = o.lat;
      panze[0].height = o.inalt;
      if (panze[1]) { panze[1].width = Math.round(o.W * Math.min(1, o.K * 1.5)); panze[1].height = Math.round(o.H * Math.min(1, o.K * 1.5)); }
      const c = m.porneste(o);
      let t = 0, viu = 0, ultim = 0, viteza = 1;
      requestAnimationFrame(function pas(n) {
        const dt = ultim ? Math.min(.034, (n - ultim) / 1000) : 0;        // daca se pierde un cadru, miscarea nu sare
        ultim = n;
        viu += dt;
        viteza = liber ? Math.min(1, viteza + dt * 3) : Math.min(viteza, Math.max(0, (o.poarta - t) / .3));
        t = Math.min(t + dt * viteza, c.sfarsit);
        c.cadru(t, viu);
        for (const s of semne) if (s[1] !== null && t >= s[1]) { s[1] = null; port.postMessage({ semn: s[0] }); }
        if (t < c.sfarsit) requestAnimationFrame(pas); else port.postMessage({ semn: 'gata' });
      });
    }
  };
};
