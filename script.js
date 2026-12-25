const erou = document.querySelector('.erou');
const video = document.querySelector('.scena > .lac');
const videoUmbra = document.querySelector('.nor .lac');
const indiciu = document.querySelector('.indiciu');

// Norul apare abia cand merge si lacul umbrit; pana atunci (sau cu miscarea redusa) ramane doar soarele.
videoUmbra.addEventListener('playing', () => erou.classList.add('gata'), { once: true });

// Varianta umbrita tine pasul cu cea insorita doar prin viteza de redare, fara derulare:
// serverele simple (python -m http.server) nu permit saltul la un moment anume.
function aliniazaUmbra() {
  const durata = video.duration;
  if (!durata || video.paused || videoUmbra.paused) return;
  let avans = videoUmbra.currentTime - video.currentTime;
  if (avans > durata / 2) avans -= durata;
  if (avans < -durata / 2) avans += durata;
  videoUmbra.playbackRate = Math.abs(avans) < 0.03 ? 1 : Math.min(3, Math.max(0.3, 1 - avans));
}
setInterval(aliniazaUmbra, 250);

let ascuns = false;   // blocul de marmura acopera toata imaginea
let inghetatMeniu = false; // la fel, cat timp se leagana placile meniului
let inghetat = false; // sub nor, apa sta pe loc cat timp se da scroll

function joaca() {
  if (ascuns || inghetat || inghetatMeniu || erou.classList.contains('oprit')) {
    video.pause();
    videoUmbra.pause();
  } else {
    video.play().catch(e => { 
      if (e.name !== 'NotAllowedError') return;
      seteaza(true);   // browserul cere intai un gest (de ex. telefon cu economie de baterie)
      addEventListener('pointerup', () => seteaza(false), { once: true });
    });
    videoUmbra.play().catch(() => {});
  }
}

function seteaza(oprit) {
  erou.classList.toggle('oprit', oprit);
  joaca();
}

const faraMiscare = matchMedia('(prefers-reduced-motion: reduce)').matches;
const inCadru = document.documentElement.classList.contains('cadru');   // deschisa sub praf (tranzitii.js): sta pe loc pana ii ia locul pagina adevarata
seteaza(faraMiscare || inCadru);

// semnul de scroll: apare dupa 4 secunde, doar daca nu s-a dat inca scroll, si dispare definitiv la primul scroll
const aparitie = inCadru ? 0 : setTimeout(() => indiciu.classList.toggle('vizibil', scrollY < 2), 4000);
addEventListener('scroll', function ascunde() {
  if (scrollY < 2) return;
  clearTimeout(aparitie);
  indiciu.classList.remove('vizibil');
  removeEventListener('scroll', ascunde);
}, { passive: true });

// la intoarcerea cu butonul „inapoi” al browserului apa porneste din nou
addEventListener('pageshow', e => { if (e.persisted) joaca(); });

document.querySelector('.an').textContent = new Date().getFullYear();
// legaturile care inca nu au adresa nu duc nicaieri
document.addEventListener('click', e => {
  if (e.target.closest('a[href="#"]')) e.preventDefault();
});

/* ---------- butoanele: in apropierea cursorului textul vine spre el, iar pe fir porneste o lumina ---------- */
const butoane = [...document.querySelectorAll('.buton')].map(e => ({ e, x: 0, y: 0, tx: 0, ty: 0 }));
if (!faraMiscare && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const RAZA = 110;       // cat de departe de margine se simte cursorul, in pixeli
  let cadruB = 0;

  // locul de pe contur cel mai apropiat de cursor, in procente din perimetru, din coltul stanga-sus
  function peContur(r, x, y) {
    const a = Math.min(r.width, Math.max(0, x - r.left)), b = Math.min(r.height, Math.max(0, y - r.top)), w = r.width, h = r.height;
    const d = [[b, a], [w - a, w + b], [h - b, 2 * w + h - a], [a, 2 * w + 2 * h - b]];
    return 100 * d.sort((p, q) => p[0] - q[0])[0][1] / (2 * (w + h));
  }
  function simte(x, y) {
    for (const b of butoane) {
      const r = b.e.getBoundingClientRect();
      const dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom);
      const apropiere = ascuns ? 0 : Math.max(0, 1 - Math.hypot(dx, dy) / RAZA);
      const aproape = apropiere > 0;
      if (aproape && !b.e.classList.contains('aproape')) {
        b.e.style.setProperty('--pornire', peContur(r, x, y).toFixed(1) + '%');
        b.e.dispatchEvent(new Event('apropiere', { bubbles: true }));      // tranzitii.js pregateste din timp pagina urmatoare
      }
      b.e.classList.toggle('aproape', aproape);
      const k = apropiere * (2 - apropiere), em = r.height / 102;      // la fel de mult pe orice ecran, proportional cu butonul
      const sx = (x - r.left - r.width / 2) / (r.width / 2 + RAZA), sy = (y - r.top - r.height / 2) / (r.height / 2 + RAZA);
      b.tx = 9 * em * k * sx;
      b.ty = 7 * em * k * sy;
    }
    if (!cadruB) cadruB = requestAnimationFrame(trageText);
  }
  function trageText() {
    let mai = false;
    for (const b of butoane) {
      b.x += (b.tx - b.x) * .11;
      b.y += (b.ty - b.y) * .11;
      if (Math.abs(b.tx - b.x) + Math.abs(b.ty - b.y) < .03) { b.x = b.tx; b.y = b.ty; } else mai = true;
      b.e.style.setProperty('--spre-x', b.x.toFixed(2) + 'px');
      b.e.style.setProperty('--spre-y', b.y.toFixed(2) + 'px');
    }
    cadruB = mai ? requestAnimationFrame(trageText) : 0;
  }
  let mx = -1e4, my = -1e4;
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; simte(mx, my); }, { passive: true });
  addEventListener('scroll', () => simte(mx, my), { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { mx = my = -1e4; simte(mx, my); });
}

/* ---------- scroll ---------- */
if (!faraMiscare) pornesteScroll();

function pornesteScroll() {
  const radacina = document.documentElement;
  const ia = s => document.querySelector(s);
  const bara = ia('.bara'), scena = ia('.scena'), titlu = ia('.titlu'), piatra = ia('.piatra'), bloc = ia('.bloc');
  const lespede = ia('.lespede'), desen = ia('.desen'), panza = ia('.spirala'), colofon = ia('.colofon');
  // in ordinea in care trece spirala prin ele: arcul 3 (retele) ... arcul 0 (artistul)
  const patrate = ['.artist', '.date', '.scurtaturi', '.retele'].map(ia);
  const FI = (1 + Math.sqrt(5)) / 2, ARCE = 11;
  const limita = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const intre = (a, b, x) => limita((x - a) / (b - a));
  const lin = x => x * x * (3 - 2 * x);
  radacina.classList.add('viu');

  // ---- geometria spiralei: aceleasi patrate ca in productie/11_spirala.py
  function arce(picioare) {
    const o = [], L = picioare ? 1440 : 2048;
    let x = 0, y = 0, w = L, h = L / FI;
    for (let i = 0; i < ARCE; i++) {
      const k = i % 4, s = k % 2 ? w : h;
      let c, linie;
      if (k === 0) { c = [x + s, y + s, 180]; linie = [x + s, y + h, x + s, y]; x += s; w -= s; }
      else if (k === 1) { c = [x, y + s, 270]; linie = [x, y + s, x + w, y + s]; y += s; h -= s; }
      else if (k === 2) { c = [x + w - s, y, 0]; linie = [x + w - s, y, x + w - s, y + h]; w -= s; }
      else { c = [x + s, y + h - s, 90]; linie = [x + w, y + h - s, x, y + h - s]; h -= s; }
      o.push({ x: c[0], y: c[1], r: s, a: c[2], linie });
    }
    if (picioare) for (const q of o) {
      const H = L / FI, rot = (a, b) => [H - b, a];
      [q.x, q.y] = rot(q.x, q.y);
      q.a += 90;
      q.linie = [...rot(q.linie[0], q.linie[1]), ...rot(q.linie[2], q.linie[3])];
    }
    return o;
  }
  // cat scroll primeste fiecare arc: cele mari mai mult, dar nu proportional cu lungimea
  const ponderi = Array.from({ length: ARCE }, (_, i) => FI ** (-.8 * i));
  const suma = ponderi.reduce((a, b) => a + b);
  // 0..1 -> 0..11, dinspre ochiul spiralei spre exterior
  function pozitie(q) {
    let t = q * suma;
    for (let i = ARCE - 1; i >= 0; i--) {
      if (t <= ponderi[i] || i === 0) return ARCE - 1 - i + limita(t / ponderi[i]);
      t -= ponderi[i];
    }
  }

  let m = null, fel = null, taiat = null, aurit = null, A = null, ultim = -1;
  const ctx = panza.getContext('2d');
  const foita = document.createElement('canvas'), fc = foita.getContext('2d');

  function incarca(picioare) {
    const f = picioare ? 'drept' : 'culcat';
    if (f === fel) return;
    fel = f;
    A = arce(picioare);
    taiat = aurit = null;
    const img = n => { const i = new Image(); i.src = `assets/img/spirala-${f}-${n}.webp`; return i.decode().then(() => i); };
    Promise.all([img('taiat'), img('aurit')]).then(([a, b]) => {
      if (fel !== f) return;
      taiat = a; aurit = b; ultim = -1; cere();
    }).catch(() => {});
  }

  function masoara() {
    const W = innerWidth, H = erou.offsetHeight, S = scena.offsetWidth;
    const picioare = matchMedia('(max-aspect-ratio: 5/4)').matches;
    const curge = picioare || matchMedia('(max-height: 619px)').matches;   // randurile vin sub spirala, nu in patrate
    incarca(picioare);
    const t = getComputedStyle(titlu).transform;
    const mutat = t === 'none' ? 0 : new DOMMatrix(t).f;
    const titluSus = titlu.getBoundingClientRect().top - (mutat + titlu.offsetHeight / 2) * !picioare - mutat * picioare - erou.getBoundingClientRect().top;
    // ochiul spiralei, in coordonatele blocului
    const r = { x: panza.offsetLeft, y: panza.offsetTop, w: panza.offsetWidth, h: panza.offsetHeight };
    let n = panza.parentElement;
    while (n && n !== bloc) { r.x += n.offsetLeft; r.y += n.offsetTop; n = n.offsetParent; }
    if (curge) { r.x -= r.w / 2; r.y -= r.h / 2; } else r.x -= ia('.aur').offsetWidth / 2;   // translate(-50%)
    const mg = picioare ? 34 : 40, lat = picioare ? 1440 / FI + 68 : 2128, o = A[ARCE - 1];
    const u = r.w / lat;
    const ochi = { x: r.x + (o.x + mg) * u, y: r.y + (o.y + mg) * u };
    const rez = Math.min(lat, Math.round(r.w * Math.min(devicePixelRatio || 1, 2) * 1.3));
    if (panza.width !== rez) {
      panza.width = foita.width = rez;
      panza.height = foita.height = Math.round(rez * r.h / r.w);
      ultim = -1;
    }
    const drum = piatra.offsetHeight - bloc.offsetHeight;      // cat sta blocul pe loc
    m = { W, H, S, T: scena.offsetTop, picioare, curge, titluSus, titluH: titlu.offsetHeight, ochi, mg, k: rez / lat, drum, B: bloc.offsetHeight };
  }

  // ---- desenul: o masca trasa pana la varful daltii, prin care se vede santul gata randat
  function trage(c, v, gros, alfa) {
    c.globalAlpha = alfa;
    for (let i = ARCE - 1; i >= 0; i--) {
      const f = limita(v - (ARCE - 1 - i));
      if (f <= 0) break;
      const q = A[i], a0 = (q.a + 90) * Math.PI / 180;
      c.lineWidth = gros(i + 1 - f);
      c.beginPath();
      c.arc(q.x, q.y, q.r, a0 + .012, a0 - f * Math.PI / 2, true);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  // cu cat coboara varful, in unitati de arc, pentru o lungime data in pixeli
  function inapoi(v, l) {
    const i = limita(ARCE - 1 - Math.floor(v), 0, ARCE - 1);
    return Math.max(0, v - l / (A[i].r * Math.PI / 2));
  }
  function sapa(v) {
    if (!taiat || Math.abs(v - ultim) < .0004) return;
    ultim = v;
    const w = panza.width, h = panza.height, k = m.k;
    const gata = v >= ARCE - .0005;
    if (gata) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(taiat, 0, 0, w, h);
      ctx.drawImage(aurit, 0, 0, w, h);
      linii(v, k);
      return;
    }
    for (const c of [ctx, fc]) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'source-over';
      c.clearRect(0, 0, w, h);
      c.setTransform(k, 0, 0, k, m.mg * k, m.mg * k);
      c.lineCap = 'butt';
      c.strokeStyle = '#000';
    }
    if (v <= 0) return;
    const lat = u => (m.picioare ? 21 : 24) * FI ** (-.3 * u);
    const raza = A[limita(ARCE - 1 - Math.floor(v), 0, ARCE - 1)].r;
    const varf = Math.min(70, raza * .5);
    // santul se ingusteaza spre varful daltii
    for (let j = 0; j < 7; j++) trage(ctx, inapoi(v, varf * j / 7), u => lat(u) * (.18 + .82 * (j + 1) / 7), 1);
    trage(ctx, inapoi(v, varf), u => lat(u) * 4.2, 1);
    // aurul vine in urma daltii si se aseaza treptat
    const urma = Math.min(260, raza * .75) * limita((ARCE - v) * 3);
    for (let j = 0; j < 8; j++) trage(fc, inapoi(v, urma * (.35 + .65 * j / 7)), u => lat(u) * 1.6, .34);
    for (const [c, i] of [[ctx, taiat], [fc, aurit]]) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'source-in';
      c.drawImage(i, 0, 0, w, h);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(foita, 0, 0);
    linii(v, k);
  }
  // patratele, zgariate fin in piatra inainte ca arcul sa intre in ele
  function linii(v, k) {
    ctx.setTransform(k, 0, 0, k, m.mg * k, m.mg * k);
    ctx.globalCompositeOperation = 'destination-over';
    const g = 1 / k;
    for (let i = 0; i < 8; i++) {
      const f = lin(intre(ARCE - 1 - i - .75, ARCE - 1 - i + .35, v));
      if (f <= 0) continue;
      const [x0, y0, x1, y1] = A[i].linie, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f;
      for (const [d, culoare] of [[0, 'rgb(70 58 46 / .34)'], [g, 'rgb(255 255 255 / .75)']]) {
        ctx.strokeStyle = culoare;
        ctx.lineWidth = g;
        ctx.beginPath();
        ctx.moveTo(x0 + d, y0 + d);
        ctx.lineTo(x + d, y + d);
        ctx.stroke();
      }
    }
  }

  function aplica(y) {
    const { W, H, S } = m;
    const p = limita(y / H);
    // ---- 1. imaginea coboara si se apropie, iar marmura urca peste ea
    const misca = p > 0;
    erou.classList.toggle('misca', misca);
    piatra.classList.toggle('urca', misca);
    if (misca) {
      const dy = .09 * H * p, k = 1 + .15 * p, ms = 1 + .075 * p, dt = (m.picioare ? .05 : .2) * H * p;
      const st = erou.style;
      st.setProperty('--coborare', dy.toFixed(2) + 'px');
      st.setProperty('--apropiere', k.toFixed(5));
      st.setProperty('--petic', limita(p * 13).toFixed(3));
      st.setProperty('--apropiere-statuie', ms.toFixed(5));
      st.setProperty('--coborare-titlu', dt.toFixed(2) + 'px');
      if (!m.picioare) {
        // conturul statuii, adus din cadrul scenei in cutia titlului (decupajul 900,480 660x850; piciorul la 1290,1190)
        const u = S / 2560;
        st.setProperty('--masca-x', (W / 2 + ((1290 + (900 - 1290) * ms) * u - S / 2) * k).toFixed(2) + 'px');
        st.setProperty('--masca-y', (m.T + dy + (1190 + (480 - 1190) * ms) * u * k - m.titluSus - dt).toFixed(2) + 'px');
        st.setProperty('--masca-lat', (660 * u * ms * k).toFixed(2) + 'px');
      }
    }
    bara.style.setProperty('--bara-fond', (.56 + .32 * lin(intre(.86, 1, p))).toFixed(3));
    const acum = scrollY >= H - 1;
    if (acum !== ascuns) {
      ascuns = acum;
      erou.classList.toggle('ascuns', ascuns);
      joaca();
    }

    // ---- 2. spirala se graveaza din mijlocul blocului, iar privirea se departeaza de piatra
    const start = .74 * H, sfarsit = H + m.drum * .9;
    const q = intre(start, sfarsit, y), v = pozitie(q);
    const c = lin(intre(0, .46, q));
    const z = 1.62 ** (1 - c), o = m.ochi;
    const px = limita(W / 2 + (o.x - W / 2) * c, W - (W - o.x) * z, o.x * z);
    const py = limita(H / 2 + (o.y - H / 2) * c, Math.max(H, m.B) - (m.B - o.y) * z, o.y * z);
    lespede.style.transform = c >= 1 ? 'none' : `translate(${(px - o.x * z).toFixed(2)}px, ${(py - o.y * z).toFixed(2)}px) scale(${z.toFixed(5)})`;
    lespede.style.setProperty('--lumina', (.02 + .62 * intre(.3 * H, sfarsit, y)).toFixed(4));
    sapa(v);
    if (!m.curge) patrate.forEach((e, i) => {
      const f = limita((v - (ARCE - 1 - i)) * 1.04);
      e.classList.toggle('nesapat', f <= 0);
      e.classList.toggle('gravat', f >= 1);
      if (f > 0 && f < 1) e.style.setProperty('--raza', (f * 104).toFixed(2) + 'deg');
    });
    if (m.curge) bloc.style.setProperty('--randuri', lin(intre(.45, .75, q)).toFixed(3));
    colofon.style.setProperty('--colofon-apare', lin(intre(.9, 1, q)).toFixed(3));
  }

  // ---- miscarea urmareste scrollul cu o usoara inertie
  let cur = scrollY, cadru = 0, inainte = 0, dezghet = 0;
  const nor = ia('.nor');
  // doua video-uri deodata injumatatesc fluiditatea (30 in loc de 60 de cadre pe secunda)
  function ingheata(da) {
    clearTimeout(dezghet);
    if (da === inghetat) return;
    if (da) {
      if (getComputedStyle(nor).visibility === 'hidden') return;
      inghetat = true;
      joaca();
    } else dezghet = setTimeout(() => { inghetat = false; joaca(); }, 140);
  }
  function pas(t) {
    const dt = Math.min(50, t - inainte || 16);
    inainte = t;
    const tinta = scrollY;
    cur += (tinta - cur) * (1 - Math.exp(-dt / 95));
    if (Math.abs(tinta - cur) < .25) cur = tinta;
    aplica(cur);
    cadru = cur === tinta ? 0 : requestAnimationFrame(pas);
    if (!cadru) ingheata(false);
  }
  function cere() {
    ingheata(true);
    if (!cadru) { inainte = 0; cadru = requestAnimationFrame(pas); }
  }
  function reia() { masoara(); cur = scrollY; aplica(cur); }

  addEventListener('scroll', cere, { passive: true });
  addEventListener('resize', reia);
  document.fonts.ready.then(reia);
  reia();
  // imaginile de la scroll se decodeaza din timp, ca prima miscare sa nu se poticneasca
  addEventListener('load', () => document.querySelectorAll('.plan, .marmura').forEach(i => i.decode().catch(() => {})));

  // ---- legaturile catre #contact si tasta Tab ajung direct la randurile gata gravate
  function laContact(lin) {
    const jos = m.curge ? H0() : piatra.offsetTop + m.drum;
    scrollTo({ top: jos, behavior: lin ? 'smooth' : 'instant' });
  }
  const H0 = () => piatra.offsetTop + m.drum + (desen.offsetHeight - 2 * bara.offsetHeight);
  document.addEventListener('click', e => {
    if (e.target.closest('a[href="#contact"]')) { e.preventDefault(); laContact(true); }
  });
  bloc.addEventListener('focusin', () => { if (!m.curge) laContact(false); });
  // browserul sare singur la inceputul blocului; dupa el, mergem la randurile gata gravate
  const dinAdresa = () => { if (location.hash === '#contact') setTimeout(() => laContact(false), 60); };
  if (document.readyState === 'complete') dinAdresa(); else addEventListener('load', dinAdresa);
  addEventListener('hashchange', dinAdresa);
}
