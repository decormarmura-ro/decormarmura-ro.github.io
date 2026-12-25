/* Trecerile dintre pagini. Pagina urmatoare se deschide din timp intr-un cadru, sub cea de acum; toata miscarea se
   petrece peste ele, fara nicio schimbare de pagina, deci nimic nu se poticneste. Abia dupa ce totul s-a asezat se
   deschide pagina adevarata, care arata la fel pana la ultimul pixel: schimbarea nu se vede.
     1. butoanele de pe prima pagina: spirala de aur, apoi piatra se deschide in patratele de aur;
     2. logo-ul, din orice pagina: cariera cade din cer, iar praful se asaza pe prima pagina;
     3. celelalte legaturi: o vana de aur strabate pagina, care se desparte in lungul ei, ca o placa taiata;
     4. lucrarile din colectie: fotografia apasata zboara ea insasi la locul ei din pagina lucrarii.
   Desenul lor este in motor.js. Fisierul se incarca in <head>, fara defer, ca pagina sa stie de la inceput cum a fost deschisa. */
(() => {
  const radacina = document.documentElement;
  const faraMiscare = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cateva = ms => new Promise(r => setTimeout(r, ms));
  const cadre = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const limita = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const toate = s => [...document.querySelectorAll(s)];

  // fotografiile care se vad aproape intregi: numele, locul, cum sunt taiate (le imbraca viata.js)
  const numePoza = i => (i.src || i.currentSrc).split('/').pop();          // src, nu marimea aleasa din srcset: aceeasi poza are acelasi nume in ambele pagini
  const pozeVazute = () => toate('.rama > .poza').map(e => {
    const r = e.getBoundingClientRect(), i = e.querySelector('img');
    return { e, nume: numePoza(i), loc: [r.left, r.top, r.width, r.height], strat: e.firstChild.style.transform, taietura: getComputedStyle(i).objectPosition, vazut: (Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / r.height };
  }).filter(p => p.vazut > .55);

  // ================================================================ cum a fost deschisa pagina
  // .cadru: sta in cadrul unei treceri; .sosit: tocmai a luat locul cadrului; .direct: deschisa obisnuit
  const cadru = parent !== window && location.hash.match(/^#cadru(?::([\w-]+))?$/), inCadru = !!cadru;
  const sosit = location.hash.match(/^#sosit=(\d+)$/);
  radacina.classList.add(inCadru ? 'cadru' : sosit ? 'sosit' : 'direct');
  if (sosit) {
    history.replaceState(null, '', location.pathname + location.search);      // la reincarcare nu se mai repeta nimic
    const y = +sosit[1];
    radacina.dataset.derulat = y;
    if (y) {
      history.scrollRestoration = 'manual';
      document.addEventListener('DOMContentLoaded', () => scrollTo({ top: y, behavior: 'instant' }));
    }
  }
  if (inCadru) {
    const spune = (semn, date) => parent.postMessage({ nomad: semn, ...date }, '*');
    document.head.append(Object.assign(document.createElement('base'), { target: '_top' }));      // legaturile deschid pagina intreaga
    radacina.style.overscrollBehavior = 'contain';               // derularea ajunsa la capat nu trece in pagina veche, de dedesubt
    document.addEventListener('DOMContentLoaded', async () => {
      const vazute = [...document.images].filter(i => { const r = i.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0 && r.width; });
      await Promise.race([Promise.all([document.fonts.ready, ...vazute.map(i => i.decode().catch(() => {}))]), cateva(2500)]);
      if (cadru[1]) document.getElementById(cadru[1])?.scrollIntoView({ behavior: 'instant' });
      await cadre();
      const l = document.querySelector('.acasa img')?.getBoundingClientRect(), a = document.querySelector('header');
      spune('gata', { logo: l && [l.left, l.top, l.width, l.height], antet: a?.offsetHeight, poze: pozeVazute().map(({ e, ...p }) => p) });
    });
    // pagina isi porneste intrarea cand i se spune (pagini.js); cat timp cineva o foloseste deja, schimbarea asteapta
    const ocupata = (ms) => spune('folosita', { y: Math.round(scrollY), ms });
    addEventListener('message', ({ data: d }) => {
      if (d?.nomad === 'aur' || d?.nomad === 'intra') radacina.classList.toggle('fara-legaturi', d.nomad === 'aur');      // meniul apare dupa ce bara primei pagini s-a asezat
      if (d?.nomad) document.dispatchEvent(new CustomEvent(d.nomad, { detail: d }));                                      // intra, zbor, aterizat: viata.js
    });
    document.addEventListener('asezat', () => spune('asezat'));
    addEventListener('scroll', () => ocupata(220), { passive: true });
    addEventListener('pointerdown', () => ocupata(700), { passive: true });
    addEventListener('keydown', () => ocupata(400), { passive: true });
    return;
  }
  if (faraMiscare) return;       // cu miscarea redusa paginile se deschid direct

  // ================================================================ pagina urmatoare, pregatita in cadru
  const pagini = new Map();
  const uita = cheie => { const p = pagini.get(cheie); removeEventListener('message', p.auzi); p.a.remove(); pagini.delete(cheie); };
  function pregateste(adresa) {
    if (pagini.has(adresa)) return pagini.get(adresa);
    if (pagini.size > 1) uita(pagini.keys().next().value);       // cel mult doua pagini tinute pregatite
    const [cheie, loc] = adresa.split('#'), f = document.createElement('iframe'), a = document.createElement('div'), b = document.createElement('div'), p = { a, b, f, y: 0, liniste: 0 }, asculta = {};
    a.className = 'trecere';
    f.inert = true;
    f.setAttribute('aria-hidden', 'true');
    // bara de derulare a cadrului cade sub cea a paginii, deci randurile au exact latimea din pagina adevarata
    a.style.cssText = `position:fixed;left:0;top:0;width:${innerWidth}px;height:100%;z-index:-1;pointer-events:none`;
    b.style.cssText = 'position:absolute;inset:0';
    // will-change: cadrul e decupat o singura data, ca un intreg; altfel browserul repeta decupajul pentru fiecare text care apare (17 cadre pe secunda in loc de 60)
    f.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;border:0;background:#f4f1eb;will-change:opacity';
    f.src = cheie + '#cadru' + (loc ? ':' + loc : '');
    for (const s of ['gata', 'asezat']) p[s] = new Promise(r => asculta[s] = r);
    p.spune = (s, date) => f.contentWindow.postMessage({ nomad: s, ...date }, '*');
    addEventListener('message', p.auzi = e => {
      if (e.source !== f.contentWindow || !e.data?.nomad) return;
      if (e.data.nomad === 'folosita') { p.y = e.data.y; p.liniste = performance.now() + e.data.ms; }
      asculta[e.data.nomad]?.(e.data);
    });
    b.append(f);
    a.append(b);
    document.body.append(a);      // ultimul: la „inapoi", browserul regaseste locul din pagina dupa ordinea elementelor
    pagini.set(adresa, p);
    return p;
  }
  // locul cadrului e luat de pagina adevarata
  async function deschide(adresa, p) {
    for (;;) {
      const r = p.liniste - performance.now();
      if (r <= 0) break;
      await cateva(r);
    }
    location.href = `${adresa.split('#')[0]}#sosit=${p.y}`;
  }

  // ================================================================ motorul de desen, in worker
  const scripturi = {};
  const incarca = s => scripturi[s] ||= new Promise((gata, esec) => {
    const e = document.createElement('script');
    e.src = s;
    e.onload = gata;
    e.onerror = esec;
    document.head.append(e);
  });
  const motoare = {};
  // pregateste desenul (programul si imaginile) inainte sa fie nevoie de el; null daca nu se poate
  function motor(fel) {
    return motoare[fel] ||= (async () => {
      await Promise.all([incarca('motor.js'), fel === 'aur' && incarca('assets/trecere.js')]);
      const e = document.createElement('canvas'), pietre = fel === 'praf' ? document.createElement('canvas') : null;
      const asteapta = {}, primite = {};
      const auzi = ({ data }) => { primite[data.semn] = data; asteapta[data.semn]?.(data); };
      const m = {
        e, pietre,
        semn: s => primite[s] ? Promise.resolve(primite[s]) : new Promise(r => asteapta[s] = r),
        scoate() { e.remove(); pietre?.remove(); m.inchide?.(); delete motoare[fel]; },
      };
      const date = { fel, poza: window.PIATRA?.poza, relief: window.PIATRA?.relief };
      let w = null;
      try {
        w = new Worker(URL.createObjectURL(new Blob([`(${MUNCA})(${MOTOR},self)`], { type: 'text/javascript' })));
        w.onmessage = auzi;
        w.onerror = () => auzi({ data: { semn: 'salut', rau: true } });
        w.postMessage({ salut: 1 });
        const r = await Promise.race([m.semn('salut'), cateva(600)]);
        if (!r || r.rau || !e.transferControlToOffscreen) { w.terminate(); w = null; }
      } catch { w = null; }
      if (w) {
        const c = [e, pietre].filter(Boolean).map(x => x.transferControlToOffscreen());
        w.postMessage({ pregateste: { ...date, panze: c } }, c);
        m.trimite = x => w.postMessage(x);
        m.inchide = () => w.terminate();
      } else {
        const port = { postMessage: data => auzi({ data }) };       // browser fara OffscreenCanvas: pe firul paginii
        MUNCA(MOTOR, port);
        m.trimite = data => port.onmessage({ data });
        m.trimite({ pregateste: { ...date, panze: [e, pietre].filter(Boolean) } });
      }
      const r = await Promise.race([m.semn('pregatit'), cateva(4000)]);
      if (!r || r.rau) { m.scoate(); return null; }
      return m;
    })().catch(() => null);
  }
  function asazaPanza(m, pixeli, z) {
    // cel mult atatia pixeli cat duce lin o placa video de laptop
    const W = innerWidth, H = innerHeight, K = Math.min(devicePixelRatio || 1, Math.sqrt(pixeli / (W * H)));
    for (const e of [m.pietre, m.e]) if (e) {
      e.className = 'trecere';
      e.style.cssText = `position:fixed;inset:0;width:100%;height:100%;z-index:${z};pointer-events:none`;
    }
    return { W, H, K, lat: Math.round(W * K), inalt: Math.round(H * K) };
  }

  let ocupat = false;
  // cat tine o trecere, pagina de acum sta pe loc. Bucatile ei sunt decupate pentru locul de acum; o derulare le-ar muta,
  // iar o parte din pagina veche ar iesi din nou la vedere, peste cea noua. Rotita, atingerea si tastele nu o mai
  // deruleaza, iar orice alta derulare (bara din dreapta) e intoarsa pe loc. Ascultatorii se pun abia la plecare,
  // ca in rest derularea sa ramana la fel de lina.
  const TASTE = new Set([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);
  let pePozitie = 0;
  const tine = e => { if (e.cancelable) e.preventDefault(); };
  const tineTaste = e => { if (TASTE.has(e.key) && !e.target.closest?.('input, textarea, select, [contenteditable]')) e.preventDefault(); };
  const tineLoc = () => { if (Math.abs(scrollY - pePozitie) > .5) scrollTo({ top: pePozitie, behavior: 'instant' }); };
  const derulare = [['wheel', tine, { passive: false }], ['touchmove', tine, { passive: false }], ['keydown', tineTaste], ['scroll', tineLoc, { passive: true }]];
  let paza = 0;
  function opresteDerularea() {
    pePozitie = scrollY;
    for (const [s, f, o] of derulare) addEventListener(s, f, o);
    paza = setTimeout(lasaDerularea, 15000);                     // daca trecerea s-ar opri undeva, pagina nu ramane blocata
  }
  function lasaDerularea() {
    clearTimeout(paza);
    for (const [s, f, o] of derulare) removeEventListener(s, f, o);
  }
  const animatii = [];
  function anima(e, cadre, optiuni) {
    if (!e) return null;
    const a = e.animate(cadre, { fill: 'forwards', easing: 'ease', ...optiuni });
    animatii.push(a);
    return a;
  }
  const laLoc = [];                                                    // ce trebuie refacut daca omul se intoarce la pagina aceasta
  const ascunse = [];
  // prin opacitate, nu prin visibility: norul si semnul de scroll si-o pun singure la loc
  function ascunde(s) { for (const e of toate(s)) { ascunse.push(e); e.style.opacity = 0; e.style.pointerEvents = 'none'; } }

  // ================================================================ 1. spirala de aur
  const AUR = { start: .5, trasare: 2.7, deschide: 1.95, ultima: 3.05, greu: 1.65, stinge: .5 };      // secunde
  async function pleacaAur(a, adresa) {
    const p = pregateste(adresa), r = a.getBoundingClientRect();
    p.gata.then(() => p.spune('aur'));
    // scrisul se aduna in mijlocul butonului, iar restul textelor se sting odata cu ziua
    anima(a.querySelector('.scris'), [{ opacity: 1 }, { opacity: 0, transform: 'scaleX(.12)', filter: 'blur(3px)' }], { duration: 420, easing: 'cubic-bezier(.6,0,.9,.5)' });
    const m = await Promise.race([motor('aur'), cateva(1500)]);
    if (!m) { location.href = adresa; return; }
    const W = innerWidth, H = innerHeight, ex = r.left + r.width / 2, ey = r.top + r.height / 2, bara = document.querySelector('.bara').offsetHeight;
    const dreapta = ex > W / 2, depl = dreapta ? ex : W - ex, picioare = W / H < 1.25, sc = document.querySelector('.scena').getBoundingClientRect();
    const o = asazaPanza(m, 2.7e6, 2);
    document.body.append(m.e);
    m.trimite({ porneste: {
      ...o, ex, ey, picioare, oglinda: dreapta ? 1 : -1, timp: AUR,
      // dreptunghiul de aur incape intre bara si marginea ecranului; din butonul drept se intinde spre stanga, din cel stang spre dreapta
      scara: picioare ? Math.min((ey - bara) / 1.17082, depl / .72361) : Math.min((ey - bara) / .72361, depl / 1.17082),
      scena: [sc.left, sc.top, sc.width, sc.height], buton: [r.width, r.height],
      chenar: W > 900 ? [64.5, W - 64.5] : null,                  // liniile broderiei de pe pagina noua
      semne: { acoperit: .56, intra: AUR.ultima + .5 }, poarta: AUR.deschide - .45,
    } });
    anima(a, [{ opacity: 1 }, { opacity: 0 }], { duration: 320, delay: 60 });
    for (const e of toate('.titlu, .concept, .indiciu.vizibil, .buton')) if (e !== a) anima(e, { opacity: 0 }, { duration: 480 });
    await m.semn('acoperit');
    toate('video').forEach(v => v.pause());
    ascunde('.erou, .piatra, .meniu');
    const g = await Promise.race([p.gata, cateva(6000)]);
    if (!g) { location.href = adresa; return; }
    await cadre();
    m.trimite({ deschide: 1 });
    await m.semn('intra');
    p.spune('intra');
    mutaBara(g);
    await m.semn('gata');
    m.scoate();
    p.f.inert = false;
    await Promise.race([p.asezat, cateva(3000)]);
    deschide(adresa, p);
  }
  // bara de sus se asaza peste antetul paginii noi: logo-ul ramane acelasi, doar se micsoreaza
  function mutaBara({ logo, antet }) {
    const bara = document.querySelector('.bara'), s = bara.querySelector('.sigla'), r = s.getBoundingClientRect();
    const lin = { duration: 900, easing: 'cubic-bezier(.5,0,.15,1)' };
    for (const e of bara.querySelectorAll('.nume, .liniute')) anima(e, { opacity: 0 }, { duration: 420 });
    if (logo) anima(s, { transform: `translate(-50%,-50%) translate(${logo[0] + logo[2] / 2 - r.left - r.width / 2}px,${logo[1] + logo[3] / 2 - r.top - r.height / 2}px) scale(${logo[3] / r.height})` }, lin);
    if (antet < 100) anima(bara, { height: antet + 'px', backgroundColor: '#232428', borderColor: 'transparent transparent #b8995c' }, lin);
    anima(bara, { opacity: 0 }, { duration: 420, delay: 760 });
  }

  // ================================================================ 2. cariera cade din cer
  const PRAF = { cade: .78, ridica: .5, acoperit: 1.32, aseaza: 2.75 };       // secunde; izbirea e la .78
  const CUTREMUR = 24;                                                          // pixeli
  const STIL = `.cade{--s:max(100vw,177.78vh);position:fixed;z-index:2147482000;left:0;right:0;top:0;height:100%;transform:translateY(-140%);will-change:transform;pointer-events:none}
.cade>div{position:absolute;inset:-40px -40px 0;overflow:hidden;background:#2a2622}
.cade i{position:absolute;left:50%;top:calc(40px + (100vh - var(--s)*.5625)*.35);width:var(--s);aspect-ratio:16/9;transform:translateX(-50%) scale(1.06);
background:url(assets/img/cariera.webp) 0 0/100% 100%,url(assets/img/lac.webp) 80.31% 81.82%/33.125% 32.7778% no-repeat,linear-gradient(#70879a,#d8d2c6 22%)}
.cade u{position:absolute;left:-3%;right:-3%;top:calc(100% - 3.5vh);height:40vh;background:linear-gradient(rgb(20 16 12/.12),rgb(16 13 10/.5) 34%,rgb(9 7 5/.93) 78%),url(assets/img/cariera.webp) 0 47%/390% auto}
.cade-umbra{position:fixed;z-index:2147481000;inset:0;pointer-events:none;opacity:0;background:linear-gradient(rgb(14 11 8/.95),rgb(14 11 8/.72))}`;

  // piatra rupta: colturi mari, peste care vin ciobituri din ce in ce mai marunte
  function margineRupta() {
    const linie = (n, asprime) => {
      let v = [Math.random(), Math.random()];
      for (let a = asprime; v.length < n; a *= .56) v = v.flatMap((x, i) => i ? [(v[i - 1] + x) / 2 + (Math.random() - .5) * a, x] : [x]);
      return v;
    };
    const sus = linie(200, .9), jos = linie(260, 1.1), N = jos.length - 1;
    return `polygon(${[
      ...sus.map((y, i) => `${(i / (sus.length - 1) * 100).toFixed(2)}% ${(3 + 4 * y).toFixed(2)}%`),
      ...jos.map((y, i) => `${((N - i) / N * 100).toFixed(2)}% ${(46 + 26 * Math.sin(i / N * Math.PI) + 24 * y).toFixed(2)}%`),
    ].join(',')})`;
  }
  // zguduitura: cateva oscilatii neregulate, care se sting; calculata dinainte, ca sa ruleze separat de pagina
  function zguduitura(putere, secunde, dupa = () => '') {
    const n = Math.round(secunde * 60);
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = i / 60, p = putere * Math.exp(-t * 4.2) * (1 - i / n);
      const x = p * (.6 * Math.sin(t * 71) + .4 * Math.sin(t * 113 + 1)), y = p * (.75 * Math.cos(t * 83) + .35 * Math.sin(t * 131));
      return { transform: `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${(p * .02 * Math.sin(t * 57)).toFixed(4)}deg) ${dupa(i / n)}` };
    });
  }
  async function pleacaCaderea(adresa) {
    const p = pregateste(adresa), m = await Promise.race([motor('praf'), cateva(1500)]);
    if (!m) { location.href = adresa; return; }
    const stil = document.createElement('style'), bloc = document.createElement('div'), umbra = document.createElement('div');
    stil.textContent = STIL;
    stil.className = 'trecere';
    umbra.className = 'trecere cade-umbra';
    bloc.className = 'trecere cade';
    bloc.innerHTML = '<div><i></i></div><u></u>';
    bloc.lastChild.style.clipPath = margineRupta();
    const o = asazaPanza(m, 9e5, 2147483000);       // praful e moale: ajunge jumatate din rezolutie
    radacina.append(stil, umbra, bloc, m.pietre, m.e);
    await cariera();
    m.trimite({ porneste: { ...o, timp: PRAF, semne: { acoperit: PRAF.cade + PRAF.ridica * .86 }, poarta: PRAF.acoperit + .04 } });
    const H = innerHeight, ms = PRAF.cade * 1000, n = 24;
    anima(bloc, Array.from({ length: n + 1 }, (_, i) => { const q = limita((i / n * PRAF.cade - .16) / (PRAF.cade - .16)); return { transform: `translateY(${(-1.36 * H * (1 - q * q)).toFixed(1)}px)` }; }), { duration: ms, easing: 'linear' });
    anima(bloc, zguduitura(CUTREMUR, .7), { duration: 700, delay: ms, easing: 'linear', fill: 'none' });
    anima(umbra, { opacity: .9 }, { duration: ms, easing: 'cubic-bezier(.5,0,.8,.6)' });
    // pamantul tremura tot mai tare pe masura ce se apropie
    anima(document.querySelector('.mar, .mard, main'), Array.from({ length: 48 }, (_, i) => ({ transform: `translate(${(Math.sin(i * 1.55) * 3 * i / 48).toFixed(2)}px,${(Math.cos(i * 1.96) * 3 * i / 48).toFixed(2)}px)` })), { duration: ms, easing: 'linear', fill: 'none' });
    await m.semn('acoperit');
    // sub praf, prima pagina ia locul celei vechi; praful pluteste mai departe cat dureaza
    const g = await Promise.race([p.gata, cateva(6000)]);
    if (!g) { location.href = adresa; return; }
    radacina.style.overflow = 'hidden';                         // prima pagina nu are bara de derulare
    p.a.style.zIndex = 2147480000;
    bloc.remove();
    umbra.remove();
    anima(p.a, zguduitura(CUTREMUR * .5, 1.5, q => `scale(${(1 + .012 * (1 - limita(q * 1.05)) ** 2).toFixed(5)})`), { duration: 1500, easing: 'linear', fill: 'none' });
    await cadre();
    m.trimite({ deschide: 1 });
    await m.semn('gata');
    m.scoate();
    p.f.inert = false;
    deschide(adresa, p);
  }
  let imagineaCarierei = null;
  const cariera = () => imagineaCarierei ||= Promise.race([cateva(900), (() => {
    const i = new Image();
    i.src = 'assets/img/cariera.webp';
    return i.decode().catch(() => {});
  })()]);

  // ================================================================ 3. vana de aur
  const VANA = { trasare: .62, desface: 1.3, intra: .34 };                      // secunde; pagina noua se trezeste dupa atat din desfacere
  const CURBA = 'cubic-bezier(.72,0,.14,1)';
  const SVG = 'http://www.w3.org/2000/svg';
  // vana trece prin locul apasat, dintr-o margine in cealalta; din meniu coboara in diagonala prin toata pagina
  function vanaPrin(x, y, W, H) {
    const f = Math.random() * 6, sensul = x < W / 2 ? 1 : -1, oblic = y < H * .3 || y > H * .7;
    const u = oblic ? Math.atan2((y < H / 2 ? H : 0) - y, (x < W / 2 ? .74 : .26) * W - x) : (Math.random() < .5 ? -1 : 1) * (.12 + .12 * Math.random());
    const dx = Math.cos(u), dy = Math.sin(u), nx = -dy, ny = dx;                 // directia vanei si perpendiculara ei
    const unda = t => 22 * Math.sin(t * .0062 + f) + 10 * Math.sin(t * .019 + 2 * f) + 4 * Math.sin(t * .053 + f);
    const afara = (a, b, m) => a < -m || a > W + m || b < -m || b > H + m;
    const ramura = sens => {
      const L = [[x, y]];
      L.vazute = 0;
      for (let t = 0, a = x, b = y; !afara(a, b, Math.max(W, H));) {
        if (!L.vazute && afara(a, b, 40)) L.vazute = L.length;
        t += sens * 34 * (.6 + .8 * Math.random());
        const d = unda(t) - unda(0) + (Math.random() - .5) * 9;
        L.push([a = x + dx * t + nx * d, b = y + dy * t + ny * d]);
      }
      return L;
    };
    const lunga = [ramura(-1), ramura(1)], intreaga = [...lunga[0].slice(1).reverse(), ...lunga[1]], [inapoi, inainte] = lunga.map(L => L.slice(0, L.vazute));
    const vazuta = [...inapoi.slice(1).reverse(), ...inainte];
    const ramuri = Array.from({ length: 8 }, (_, i) => {
      const [a, b] = vazuta[Math.min(vazuta.length - 1, Math.floor((i + .5 + (Math.random() - .5) * .7) / 8 * vazuta.length))], v = u + (Math.random() < .5 ? -1 : 1) * (.45 + .5 * Math.random()), L = [[a, b]];
      for (let k = 1, n = 3 + Math.floor(Math.random() * 5); k <= n; k++) L.push([a + Math.cos(v) * 26 * k + (Math.random() - .5) * 12, b + Math.sin(v) * 26 * k + (Math.random() - .5) * 12]);
      return { L, d: Math.hypot(a - x, b - y) };
    });
    // cat are de mers fiecare jumatate ca sa iasa din ecran, pe perpendiculara
    const colturi = [[0, 0], [W, 0], [0, H], [W, H]].map(([a, b]) => (a - x) * nx + (b - y) * ny);
    return { inapoi, inainte, intreaga, ramuri, d: [dx, dy], n: [nx, ny], drumuri: [Math.max(...colturi) + 90, Math.min(...colturi) - 90] };
  }
  const drum = L => 'M' + L.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
  function desen(W, H) {
    const s = document.createElementNS(SVG, 'svg');
    s.setAttribute('viewBox', `0 0 ${W} ${H}`);
    s.setAttribute('class', 'trecere');
    s.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;z-index:2147482000;pointer-events:none;fill:none;overflow:visible;stroke-linejoin:round`;
    radacina.append(s);
    return s;
  }
  const FIR = [[9, 'rgb(240 200 120 / .20)'], [3.2, '#b8893c'], [1.3, '#fdeec2']];      // lumina din jur, aurul, miezul
  const MUCHIE = [[30, 'rgb(40 28 12 / .07)'], [16, 'rgb(40 28 12 / .12)'], ...FIR];      // marginea placii: umbra, apoi aurul
  const fir = (s, L, subtire = 1, straturi = FIR) => straturi.map(([g, c]) => {
    const p = document.createElementNS(SVG, 'path');
    p.setAttribute('d', drum(L));
    p.setAttribute('pathLength', 1);
    p.style.cssText = `stroke:${c};stroke-width:${g * subtire}`;
    s.append(p);
    return p;
  });
  const trage = (p, o) => { p.style.strokeDasharray = 1; return anima(p, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { fill: 'both', ...o }); };
  // copia exacta a paginii, cu tot cu ce s-a desenat in ea (focul, ce s-a scris in formulare)
  function copie(e) {
    const c = e.cloneNode(true), panze = [...e.querySelectorAll('canvas, video')], campuri = [...e.querySelectorAll('input, select, textarea')];
    [...c.querySelectorAll('canvas, video')].forEach((x, i) => {
      const o = panze[i], k = document.createElement('canvas');
      k.width = o.videoWidth || o.width;
      k.height = o.videoHeight || o.height;
      k.className = x.className;
      k.style.cssText = x.style.cssText;
      try { k.getContext('2d').drawImage(o, 0, 0, k.width, k.height); } catch { /* panza goala */ }
      x.replaceWith(k);
    });
    [...c.querySelectorAll('input, select, textarea')].forEach((x, i) => x.value = campuri[i].value);
    c.querySelectorAll('.vana').forEach(x => x.remove());
    return c;
  }
  // pozele din copie apar odata cu ea, nu cu un cadru mai tarziu
  const pozeGata = c => Promise.race([cateva(400), Promise.all([...c.querySelectorAll('img')].map(i => { i.decoding = 'sync'; return i.decode().catch(() => {}); }))]);
  async function pleacaVana(adresa, x, y) {
    if (window.seteaza) { seteaza(true); laLoc.push(() => seteaza(false)); }      // pe prima pagina, apa si norul stau cat se deschide cealalta
    const p = pregateste(adresa), W = radacina.clientWidth, H = innerHeight, v = vanaPrin(x, y, W, H), s = desen(W, H), ms = VANA.trasare * 1000;
    const lungime = L => Math.hypot(L.at(-1)[0] - x, L.at(-1)[1] - y), lung = Math.max(lungime(v.inapoi), lungime(v.inainte));
    for (const L of [v.inapoi, v.inainte]) fir(s, L).forEach(e => trage(e, { duration: ms * Math.max(.3, lungime(L) / lung), easing: 'cubic-bezier(.45,0,.75,.65)' }));
    for (const r of v.ramuri) fir(s, r.L, .42).forEach(e => trage(e, { duration: 340, delay: ms * Math.min(.95, .25 + r.d / lung) }));
    const [g] = await Promise.all([Promise.race([p.gata, cateva(6000)]), cateva(ms + 60)]);
    if (!g) { location.href = adresa; return; }
    const V = v.intreaga, m = 1000 * VANA.desface, pag = document.querySelector('body > .mar, body > .mard'), o = { duration: m, easing: CURBA };
    const pleaca = i => [{ transform: 'none' }, { transform: `translate(${v.drumuri[i].toFixed(1) * v.n[0]}px,${v.drumuri[i].toFixed(1) * v.n[1]}px)` }];
    const muchii = [0, 1].map(() => { const e = desen(W, H); e.style.opacity = 0; fir(e, V, 1, MUCHIE); return e; });
    const px = ([a, b]) => `${a.toFixed(1)}px ${b.toFixed(1)}px`, capete = [[V[0], -1], [V.at(-1), 1]].map(([[a, b], k]) => [a + v.d[0] * k * 3000, b + v.d[1] * k * 3000]);
    const taietura = [capete[0], ...V, capete[1]], departe = i => capete.toReversed().map(([a, b]) => [a + v.n[0] * (i ? -4000 : 4000), b + v.n[1] * (i ? -4000 : 4000)]);
    const taie = (i, dy) => `polygon(${[...taietura, ...departe(i)].map(([a, b]) => px([a, b + dy])).join(',')})`;
    const jumatati = [];
    if (pag) {
      // pagina de acum este o jumatate, iar o copie a ei, cealalta
      const yy = scrollY - pag.offsetTop, c = copie(pag), cutie = document.createElement('div'), vechi = pag.style.clipPath;
      cutie.className = 'trecere';
      cutie.inert = true;
      cutie.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;z-index:2;will-change:transform;clip-path:${taie(1, 0)}`;
      c.style.marginTop = -yy + 'px';
      cutie.append(c);
      await pozeGata(c);
      document.body.append(cutie);
      pag.style.clipPath = taie(0, yy);
      laLoc.push(() => pag.style.clipPath = vechi);
      jumatati.push(pag, cutie);
    } else {
      // prima pagina ramane pe loc, iar pagina noua se vede prin crapatura care se largeste: doua decupaje fixe se
      // departeaza odata cu muchiile, iar cadrul dinauntrul lor se misca exact invers, deci sta pe loc
      const D = v.drumuri, muta = k => [{ transform: 'none' }, { transform: `translate(${k * v.n[0]}px,${k * v.n[1]}px)` }];
      p.a.style.clipPath = taie(1, 0);
      p.b.style.clipPath = taie(0, 0);
      p.a.style.zIndex = 2147480000;
      jumatati.deschide = () => [[p.a, D[0]], [p.b, D[1] - D[0]], [p.f, -D[1]]].map(([e, k]) => anima(e, muta(k), o));
    }
    await cadre();
    await cateva(40);
    muchii.forEach((e, i) => { e.style.opacity = 1; anima(e, pleaca(i), o); });
    cadre().then(() => s.remove());                              // vana pleaca abia dupa ce i-au luat locul muchiile
    jumatati.forEach((e, i) => anima(e, pleaca(i), o));
    const gura = jumatati.deschide?.() || [];
    await cateva(m * VANA.intra);
    p.spune('intra');
    await cateva(m * (1 - VANA.intra) + 40);
    if (gura.length) { p.a.style.clipPath = p.b.style.clipPath = ''; gura.forEach(e => e.cancel()); }
    await predaPagina(p, adresa);
  }
  // pagina noua se vede toata: cadrul poate fi folosit pana ii ia locul pagina adevarata
  async function predaPagina(p, adresa) {
    document.body.style.pointerEvents = 'none';
    laLoc.push(() => document.body.style.pointerEvents = '');
    p.f.style.pointerEvents = 'auto';
    p.f.inert = false;
    await Promise.race([p.asezat, cateva(3000)]);
    deschide(adresa, p);
  }

  // ================================================================ 4. fotografia lucrarii trece ea insasi in pagina noua
  const ZBOR = 1150;
  async function pleacaPoza(adresa, de, la) {
    const p = pregateste(adresa), z = document.createElement('div'), s = copie(de.e.firstChild), i = s.querySelector('img'), pag = document.querySelector('body > .mar, body > .mard');
    const [ax, ay, aw, ah] = de.loc, [bx, by, bw, bh] = la.loc, o = { duration: ZBOR, easing: 'cubic-bezier(.5,0,.1,1)' };
    z.className = 'trecere';
    z.style.cssText = `position:fixed;left:${bx}px;top:${by}px;width:${bw}px;height:${bh}px;overflow:hidden;z-index:2147481000;pointer-events:none;transform-origin:0 0;will-change:transform`;
    s.style.height = i.style.height = '100%';
    i.style.aspectRatio = 'auto';
    i.decoding = 'sync';
    for (const e of s.querySelectorAll('.foc, .soare')) for (const [k, m] of [['left', aw], ['top', ah], ['width', aw], ['height', ah]]) if (e.style[k]) e.style[k] = parseFloat(e.style[k]) / m * 100 + '%';
    z.append(s);
    await pozeGata(z);
    document.body.append(z);
    // aceeasi forma: doar se muta si creste, ceea ce nu depinde de restul paginii; altfel se schimba si cutia
    if (Math.abs(aw / ah - bw / bh) < .03) anima(z, [{ transform: `translate(${ax - bx}px,${ay - by}px) scale(${aw / bw},${ah / bh})` }, { transform: 'none' }], o);
    else anima(z, [{ left: ax + 'px', top: ay + 'px', width: aw + 'px', height: ah + 'px' }, { left: bx + 'px', top: by + 'px', width: bw + 'px', height: bh + 'px' }], o);
    anima(s, [{ transform: de.strat }, { transform: la.strat }], o);
    if (de.taietura !== la.taietura) anima(i, [{ objectPosition: de.taietura }, { objectPosition: la.taietura }], o);
    s.querySelectorAll('canvas, .soare').forEach(e => anima(e, { opacity: 0 }, { duration: 500 }));
    p.spune('zbor', { poza: la.nume });                          // locul ei din pagina noua ramane liber pana ajunge
    await cadre();
    anima(pag, { opacity: 0 }, { duration: 620, easing: 'ease-in-out' });
    await cateva(ZBOR * .55);
    p.spune('intra');
    await cateva(ZBOR * .45 + 30);
    p.spune('aterizat', { poza: la.nume });
    await cadre();
    z.remove();
    pag.style.pointerEvents = 'none';
    ascunse.push(pag);
    await predaPagina(p, adresa);
  }

  // ================================================================ cand pornesc
  // online, multe gazduiri scot „.html” din adresa (/atelier.html → /atelier); numele se pune la loc, ca sa se potriveasca cu legaturile
  const aici = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '') + '.html';
  const tinta = e => {
    const a = e.target.closest?.('a[href]');
    return a && !a.target && /^[\w-]+\.html(#[\w-]+)?$/.test(a.getAttribute('href')) ? a : null;
  };
  // fotografia de langa legatura, daca pagina urmatoare o are si ea in primul ecran
  async function pozaComuna(a, adresa) {
    const bloc = a.closest('.rama') || a.closest('section, article'), de = pozeVazute().find(p => bloc?.contains(p.e));
    if (!de) return null;
    const g = await Promise.race([pregateste(adresa).gata, cateva(700)]), la = g?.poze?.find(p => p.nume === de.nume);
    return la ? [de, la] : null;
  }
  document.addEventListener('click', e => {
    const a = tinta(e);
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const adresa = a.getAttribute('href');
    e.preventDefault();
    if (ocupat) return;
    if (adresa === aici) { scrollTo({ top: 0, behavior: 'smooth' }); return; }
    ocupat = true;
    opresteDerularea();
    clearTimeout(intentie);
    if (a.classList.contains('acasa')) pleacaCaderea(adresa);
    else if (a.classList.contains('buton')) pleacaAur(a, adresa);
    else {
      const r = a.getBoundingClientRect();
      const x = limita(e.clientX || r.left + r.width / 2, 4, innerWidth - 4), y = limita(e.clientY || r.top + r.height / 2, 4, innerHeight - 4);      // de la tastatura: mijlocul legaturii
      pozaComuna(a, adresa).then(c => c ? pleacaPoza(adresa, ...c) : pleacaVana(adresa, x, y));
    }
  });
  // totul se pregateste cand cursorul se apropie, ca la click miscarea sa porneasca imediat
  let intentie = 0;
  const dinTimp = e => {
    const a = tinta(e), adresa = a?.getAttribute('href');
    clearTimeout(intentie);
    if (!a || ocupat || adresa === aici) return;
    // peste un meniu cursorul trece in graba: se pregateste doar legatura la care se opreste
    intentie = setTimeout(() => {
      pregateste(adresa);
      if (a.classList.contains('acasa')) { motor('praf'); cariera(); }
      else if (a.classList.contains('buton')) motor('aur');
    }, e.type === 'pointerover' ? 90 : 0);
  };
  for (const s of ['pointerover', 'apropiere', 'focusin', 'pointerdown']) document.addEventListener(s, dinTimp, { passive: true });
  // inapoi din browser: pagina revine cum era, fara resturile trecerii
  addEventListener('pageshow', e => {
    if (!e.persisted) return;
    ocupat = false;
    lasaDerularea();
    animatii.splice(0).forEach(a => a.cancel());
    ascunse.splice(0).forEach(x => x.style.opacity = x.style.pointerEvents = '');
    laLoc.splice(0).forEach(f => f());
    [...pagini.keys()].forEach(uita);
    for (const k in motoare) delete motoare[k];
    toate('.trecere').forEach(x => x.remove());
    radacina.style.overflow = '';
  });
})();
