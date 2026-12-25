/* Meniul de pe prima pagina: cinci placi de marmura coborate din bara pe doua funii.
   Nu e o animatie desenata dinainte, ci o mica simulare: placile cad, funiile se intind, apoi totul se leagana si se opreste.
   Cand nu se misca nimic, nu ruleaza nimic. */
(() => {
  const liniute = document.querySelector('.liniute'), meniu = document.querySelector('.meniu'), lista = meniu.querySelector('ul');
  const placi = [...lista.children], N = placi.length;
  const PAS = 1 / 120, GREUTATE = 3400, FRECARE = .9855, RIGID = 14;
  const limita = (x, a, b) => Math.min(b, Math.max(a, x));

  const funii = Array.from({ length: 2 * N }, () => {
    const f = document.createElement('li');
    f.className = 'funie';
    f.setAttribute('aria-hidden', 'true');
    lista.prepend(f);
    return f;
  });

  // marginile placilor, ciobite de dalta, fiecare altfel (dar la fel la fiecare incarcare)
  let s = 7;
  const zar = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (const p of placi) {
    const v = [], n = 26, c = () => zar() < .17 ? 2.5 + 5 * zar() : .9 * zar();      // muchie dreapta, din loc in loc o ciobitura
    for (let i = 0; i <= n; i++) v.push(`${(i / n * 100).toFixed(1)}% ${c().toFixed(1)}%`);
    for (let i = 1; i < 6; i++) v.push(`${(100 - c() * .3).toFixed(1)}% ${(i / 6 * 100).toFixed(1)}%`);
    for (let i = n; i >= 0; i--) v.push(`${(i / n * 100).toFixed(1)}% ${(100 - c()).toFixed(1)}%`);
    for (let i = 5; i > 0; i--) v.push(`${(c() * .3).toFixed(1)}% ${(i / 6 * 100).toFixed(1)}%`);
    p.querySelector('.placa').style.clipPath = `polygon(${v.join(',')})`;
  }

  // ---------- marimi ----------
  let m;
  function masoara() {
    const W = meniu.offsetWidth, H = meniu.offsetHeight, margine = document.querySelector('.nume').getBoundingClientRect().left;
    const inalt = Math.round(limita(Math.min(W * .0312, H * .115), 48, 84)) - (H < 400 ? 4 : 0);
    const lat = Math.round(inalt * 3.95), gol = Math.round(inalt * (H < 400 ? .22 : .3));
    meniu.style.setProperty('--inalt', inalt + 'px');
    meniu.style.setProperty('--lat', lat + 'px');
    m = { inalt, lat, gol, prima: Math.round(inalt * (H < 400 ? .3 : .55)), x: W - margine - lat / 2, brat: lat * .41 };
    m.tot = m.prima + N * (inalt + gol);
  }

  // ---------- simularea ----------
  // fiecare placa are 4 puncte, in locurile unde se prind funiile: stanga-sus, dreapta-sus, stanga-jos, dreapta-jos
  let P, carlig, tras, stare = 'inchis', cadru = 0, inainte = 0, rest = 0, linistit = 0;
  const punct = (x, y, vx, vy) => ({ x, y, px: x - vx * PAS, py: y - vy * PAS });

  function aseaza(adunate) {
    P = placi.map((_, i) => {
      // la inceput stau una peste alta, ascunse in spatele barei
      const y = adunate ? -(N - i) * (m.inalt + 2) - 4 : m.prima + i * (m.inalt + m.gol);
      const vx = adunate ? -120 - 45 * i : 0, vy = adunate ? 260 : 0, d = adunate ? (i % 2 ? 2.5 : -2.5) : 0;
      return [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([a, b]) => punct(m.x + a * m.brat, y + b * m.inalt + a * d, vx, vy));
    });
    carlig = 0;
    tras = 0;
    linistit = 0;
  }

  // tine doua puncte la distanta l; o funie (lat = true) trage, dar nu impinge
  function leaga(a, b, l, funie, fixA) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .001;
    if (funie && d <= l) return;
    const k = (d - l) / d * (fixA ? 1 : .5);
    if (!fixA) { a.x += dx * k; a.y += dy * k; }
    b.x -= dx * k;
    b.y -= dy * k;
  }

  // placa e rigida: cele 4 puncte revin la dreptunghiul cel mai apropiat, care nu se poate rasturna
  function intareste(p) {
    const [a, b, c, d] = p, x = (a.x + b.x + c.x + d.x) / 4, y = (a.y + b.y + c.y + d.y) / 4, L = m.brat, h = m.inalt / 2;
    const cosin = L * (b.x + d.x - a.x - c.x) + h * (c.y + d.y - a.y - b.y), sinus = L * (b.y + d.y - a.y - c.y) - h * (c.x + d.x - a.x - b.x);
    const u = limita(Math.atan2(sinus, cosin), -.5, .5), C = Math.cos(u), S = Math.sin(u);
    p.forEach((q, i) => {
      const ox = i % 2 ? L : -L, oy = i > 1 ? h : -h;
      q.x = x + ox * C - oy * S;
      q.y = y + ox * S + oy * C;
    });
  }

  function pas() {
    if (stare === 'se inchide') { tras += 9000 * PAS; carlig -= tras * PAS; }      // funiile sunt trase inapoi in bara
    let miscare = 0;
    for (const p of P) for (const q of p) {
      const vx = (q.x - q.px) * FRECARE, vy = (q.y - q.py) * FRECARE;
      q.px = q.x;
      q.py = q.y;
      q.x += vx;
      q.y += vy + GREUTATE * PAS * PAS;
    }
    for (let n = 0; n < RIGID; n++) {
      for (let i = 0; i < N; i++) {
        const [a, b, c, d] = P[i];
        for (const [k, q] of [[0, a], [1, b]]) {
          if (i) leaga(P[i - 1][2 + k], q, m.gol, true, false);
          else leaga({ x: m.x + (k ? 1 : -1) * m.brat, y: carlig }, q, m.prima, true, true);
        }
        intareste(P[i]);
      }
    }
    for (const p of P) for (const q of p) miscare = Math.max(miscare, Math.abs(q.x - q.px), Math.abs(q.y - q.py));
    linistit = miscare < .02 ? linistit + 1 : 0;
  }

  function deseneaza() {
    P.forEach(([a, b, c, d], i) => {
      const x = (a.x + b.x + c.x + d.x) / 4, y = (a.y + b.y + c.y + d.y) / 4, u = Math.atan2(b.y - a.y + d.y - c.y, b.x - a.x + d.x - c.x);
      placi[i].style.transform = `translate(${(x - m.lat / 2).toFixed(2)}px, ${(y - m.inalt / 2).toFixed(2)}px) rotate(${u.toFixed(5)}rad)`;
      for (const k of [0, 1]) {
        const s = i ? P[i - 1][2 + k] : { x: m.x + (k ? 1 : -1) * m.brat, y: carlig }, j = P[i][k], f = funii[2 * i + k];
        const dx = j.x - s.x, dy = j.y - s.y;
        // capetele intra putin in spatele placilor
        f.style.height = (Math.hypot(dx, dy) + 16).toFixed(1) + 'px';
        f.style.transform = `translate(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px) rotate(${(-Math.atan2(dx, dy)).toFixed(5)}rad) translateY(-8px)`;
        f.style.visibility = dy > 0 ? '' : 'hidden';
      }
    });
  }

  function ruleaza(t) {
    rest += Math.min(.05, (t - (inainte || t)) / 1000);
    inainte = t;
    while (rest >= PAS) { pas(); rest -= PAS; }
    deseneaza();
    if (stare === 'se inchide' && carlig < -m.tot - 30) return gata('inchis');
    if (stare === 'deschis' && linistit > 40) return gata('deschis');
    cadru = requestAnimationFrame(ruleaza);
  }
  function gata(s) {
    cadru = 0;
    stare = s;
    if (s === 'inchis') meniu.classList.remove('deschis');
    ingheataApa(false);
  }
  function porneste() {
    linistit = 0;
    if (cadru || faraMiscare) return;
    inainte = rest = 0;
    ingheataApa(true);
    cadru = requestAnimationFrame(ruleaza);
  }
  // sub nor merg doua video-uri deodata, iar placile s-ar misca sacadat: apa asteapta pana se linistesc
  function ingheataApa(da) {
    if (da && getComputedStyle(document.querySelector('.nor')).visibility === 'hidden') return;
    if (da === inghetatMeniu) return;
    inghetatMeniu = da;
    joaca();
  }

  // ---------- deschis, inchis ----------
  function deschide() {
    const oprit = stare === 'inchis';
    masoara();
    stare = 'deschis';
    liniute.setAttribute('aria-expanded', 'true');
    liniute.setAttribute('aria-label', 'Închide meniul');
    meniu.classList.add('deschis');
    if (faraMiscare) { aseaza(false); deseneaza(); return; }
    if (oprit) aseaza(true); else { carlig = 0; tras = 0; }      // redeschis in timp ce urca: cad din nou
    deseneaza();
    porneste();
  }
  function inchide(peLoc) {
    if (stare !== 'deschis') return;
    liniute.setAttribute('aria-expanded', 'false');
    liniute.setAttribute('aria-label', 'Deschide meniul');
    if (meniu.contains(document.activeElement)) liniute.focus({ preventScroll: true });
    if (faraMiscare || peLoc) { cancelAnimationFrame(cadru); gata('inchis'); return; }
    stare = 'se inchide';
    tras = 0;
    porneste();
  }

  liniute.hidden = false;
  liniute.addEventListener('click', () => stare === 'deschis' ? inchide() : deschide());
  addEventListener('keydown', e => { if (e.key === 'Escape') inchide(); });
  document.addEventListener('click', e => { if (!e.target.closest('.meniu a, .liniute')) inchide(); });
  addEventListener('scroll', () => inchide(), { passive: true });
  addEventListener('resize', () => { if (stare === 'deschis') { masoara(); aseaza(false); deseneaza(); porneste(); } });
  addEventListener('pageshow', e => { if (e.persisted) inchide(true); });

  // cursorul care trece peste o placa o impinge usor
  placi.forEach((p, i) => p.addEventListener('pointermove', e => {
    if (stare !== 'deschis' || faraMiscare || e.pointerType === 'touch') return;
    const v = limita(e.movementX, -24, 24) * .022, jos = (e.offsetY > m.inalt / 2) ? 1 : .6;
    for (const q of P[i]) q.px -= v * jos;
    porneste();
  }));
})();
