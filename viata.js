/* Viata paginilor interioare. Nimic de aici nu tine de continut: fara viata.js si viata.css paginile arata la fel, dar stau pe loc.
   Efectele se prind singure de elementele paginii, dupa cum sunt facute (o poza este orice cutie cu cele patru colturi aurii),
   deci merg si pe ce se adauga mai tarziu.
   Atentie: scriptul nu scrie in atributul style al elementelor din pagina. Browserul il rescrie atunci intreg, in alta forma
   („font-size: 170px"), iar regulile din pagini.css care cauta in el („font-size:170px") nu se mai potrivesc. De aceea
   miscarile se fac prin clase, prin animate() sau pe elemente adaugate aici. */
(() => {
  const radacina = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const inCadru = radacina.classList.contains('cadru'), sosit = radacina.classList.contains('sosit');
  const pagina = document.querySelector('body > .mar, body > .mard');
  if (!pagina) return;
  radacina.classList.add('vie');

  const toate = (s, e = document) => [...e.querySelectorAll(s)];
  const limita = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lin = (a, b, x) => { x = limita((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const face = (e, clasa, parinte) => { const x = document.createElement(e); if (clasa) x.className = clasa; parinte?.append(x); return x; };
  const cateva = ms => new Promise(r => setTimeout(r, ms));
  const deLaInceput = +radacina.dataset.derulat || 0;                           // pagina care ia locul cadrului porneste de aici
  const pePartea = e => e.getBoundingClientRect().top + scrollY - deLaInceput < innerHeight * .98;      // e in primul ecran

  // ================================================================ ceasul comun: un singur ritm pentru tot ce se misca
  const vii = new Map();
  let cadru = 0, inainte = 0, sus = scrollY, viteza = 0;
  function bate(t) {
    const dt = limita(inainte ? (t - inainte) / 1000 : .016, .001, .05);        // doua cadre pot avea aceeasi ora: niciodata zero
    inainte = t;
    viteza += ((scrollY - sus) / dt - viteza) * (1 - Math.exp(-dt * 7));        // cat de repede se deruleaza, domolit
    sus = scrollY;
    let mai = false;
    for (const v of vii.values()) if (v.pe && v.pas(t / 1000, dt) !== false) mai = true;
    cadru = mai ? requestAnimationFrame(bate) : 0;
  }
  const trezeste = () => { if (!cadru) { inainte = 0; sus = scrollY; cadru = requestAnimationFrame(bate); } };
  const ochi = new IntersectionObserver(L => {
    for (const x of L) { const v = vii.get(x.target); v.pe = x.isIntersecting; v.schimba?.(v.pe); if (v.pe) trezeste(); }
  }, { rootMargin: '90px' });
  // pas(secunde, dt) ruleaza doar cat e elementul pe ecran; intoarce false cand nu mai are nimic de facut
  function viu(e, pas, schimba) { const v = { pe: false, pas, schimba }; vii.set(e, v); ochi.observe(e); return v; }
  addEventListener('scroll', trezeste, { passive: true });
  addEventListener('resize', trezeste);
  // in cadrul unei treceri ce se misca la nesfarsit sta pe loc, ca pagina adevarata sa poata incepe exact la fel
  const ambiant = (...a) => inCadru ? null : viu(...a);
  const pornire = performance.now() / 1000;
  const porneste = t => lin(.1, 2.2, t - pornire);                              // miscarile se aprind treptat

  // ================================================================ ce apare la derulare
  const asteapta = new Map(), primele = [];
  let deschisa = false, rand = {}, golire = 0;
  const vede = new IntersectionObserver(L => {
    for (const x of L) if (x.isIntersecting) {
      vede.unobserve(x.target);
      clearTimeout(golire);
      golire = setTimeout(() => rand = {}, 260);
      const L = asteapta.get(x.target) || [];
      asteapta.delete(x.target);
      for (const { incepe, fel } of L) primele.push(incepe(rand[fel] = (rand[fel] ?? -1) + 1));
    }
  }, { rootMargin: '0px 0px -9% 0px' });
  // incepe(rand) cand elementul intra pe ecran (al catelea de felul lui, din cele care intra deodata); intoarce true daca asteapta
  function laVedere(e, fel, incepe, gata) {
    if (sosit && pePartea(e)) { gata?.(); return false; }
    asteapta.set(e, [...asteapta.get(e) || [], { incepe, fel }]);
    return true;
  }
  async function deschide() {
    deschisa = true;
    radacina.classList.add('deschisa');
    asteapta.forEach((_, e) => vede.observe(e));
    await cateva(350);
    await Promise.race([Promise.all(primele), cateva(2600)]);
    document.dispatchEvent(new Event('asezat'));
  }

  // ================================================================ titlurile: trasate cu creionul auriu, apoi cioplite
  for (const h of toate('h1, h2')) {
    if (h.querySelector('input, svg') || h.closest('details')) continue;
    const copie = [...h.childNodes].map(n => n.cloneNode(true)), stil = h.getAttribute('style');
    if (laVedere(h, 'titlu', async r => {
      await cateva(r * 120);
      let i = 0;
      const texte = [], w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) texte.push(w.currentNode);
      for (const t of texte) {
        const f = document.createDocumentFragment();
        for (const c of t.data) {
          if (c === ' ') { f.append(' '); continue; }
          const s = face('span', 'litera', f);
          s.textContent = c;
          s.style.setProperty('--i', i++);
        }
        t.replaceWith(f);
      }
      h.setAttribute('aria-label', h.textContent);
      const [cr, cg, cb] = getComputedStyle(h).color.match(/[\d.]+/g).map(Number);
      if (cr + cg + cb > 450) h.style.setProperty('--creion', '226 201 143');        // pe fond inchis creionul e mai deschis
      h.style.setProperty('--pas', Math.min(34, 900 / Math.max(i, 1)).toFixed(1) + 'ms');
      h.classList.remove('nescris');
      await cateva(Math.min(34 * i, 900) + 1050);
      h.replaceChildren(...copie);                 // literele raman text obisnuit
      h.setAttribute('style', stil || '');
      h.removeAttribute('aria-label');
    })) h.classList.add('nescris');
  }
  // restul textelor apar linistit, fara sa se miste din loc
  const TEXTE = 'main p, main h3, main span[style*="text-transform:uppercase"], main figcaption, main details, main form > div, main aside > *, section > div p, main [style*="min-height:48px"], main nav, section > div > div > a, section > div > span, main button';
  for (const e of toate(TEXTE)) {
    if (e.closest('.tacut, h1, h2, summary, .sir-banda')) continue;      // banda neagra se deruleaza in lateral: textele ei stau la vedere
    if (laVedere(e, 'text', async () => {
      e.classList.add('spus');
      await cateva(1150);
      e.classList.remove('tacut', 'spus');
    })) e.classList.add('tacut');
  }

  // ================================================================ fotografiile
  // marmura, micsorata din timp pe alt fir, ca taierea placilor sa nu opreasca pagina
  const marmura = new Image();
  let blocul = null;
  marmura.src = 'assets/img/marmura.webp';
  const cuMarmura = Promise.race([cateva(1500), marmura.decode().then(() => createImageBitmap(marmura, { resizeWidth: 1500, resizeHeight: 844, resizeQuality: 'high' })).then(b => blocul = b).catch(() => {})]);
  const COLT = 'span[style*="width:14px;height:14px"]';
  const rame = [...new Set(toate(COLT).map(s => s.parentElement))];
  toate(COLT).forEach(s => s.classList.add('colt'));
  const poze = [];
  let placi = 0;
  // pozele din acelasi rand: lucrarile, pasii, tipurile de lucrari; pe telefon ele ajung una sub alta, dar raman un rand
  const locuri = new Map(rame.map(r => [r, r.getBoundingClientRect()])), ingust = matchMedia('(max-width: 900px)').matches;
  const inRand = r => {
    if (r.closest('article, a')) return true;
    const a = locuri.get(r), f = r.closest('figure');
    if (ingust) return !!f && f.parentElement.querySelectorAll('figure').length > 1;
    return rame.some(x => { const b = locuri.get(x); return x !== r && Math.abs(a.top + a.bottom - b.top - b.bottom) / 2 < a.height * .6 && (b.left >= a.right || b.right <= a.left) && b.width < a.width * 1.6 && b.height > a.height * .4; });
  };
  for (const r of rame) {
    r.classList.add('rama');
    const img = r.querySelector(':scope > img'), loc = r.querySelector(':scope > [data-picture-slot]');
    if (img) { poze.push(imbraca(r, img)); if (!pePartea(r)) img.decoding = 'async'; }
    const mostra = !img && !loc && r.childElementCount === r.querySelectorAll(':scope > .colt').length;       // probele de piatra
    if (!img && !loc && !mostra) { if (laVedere(r, 'cutie', async () => { r.classList.remove('inchisa'); await cateva(900); })) r.classList.add('inchisa'); continue; }
    // doar cele care stau singure ies din marmura; cele dintr-un rand sunt la vedere de la inceput
    if (mostra || inRand(r)) continue;
    if (laVedere(r, 'poza', async k => { await cateva(120 + k * 260); await sparge(r); })) acopera(r);
  }
  for (const img of toate('section > img[style*="inset:0"]')) poze.push(imbraca(null, img));                  // fotografia lata din colectie

  // placa de marmura din fata unei poze: alt loc din piatra pentru fiecare, destul de mare cat sa o cuprinda
  function acopera(r) {
    const p = face('i', 'placa-intreaga', r), w = r.clientWidth, h = r.clientHeight, L = Math.max(1500, w * 1.15, h * 1.15 * 16 / 9), k = ++placi;
    p.style.setProperty('--loc', `${-Math.round(k * .618 % 1 * (L - w))}px ${-Math.round(k * .382 % 1 * (L * 9 / 16 - h))}px`);
    p.style.setProperty('--mar', L.toFixed(0) + 'px');
    r.classList.add('inchisa');
    return p;
  }

  // poza primeste un strat care se misca putin la derulare; peste ea vine focul
  function imbraca(rama, img) {
    const p = face('div', 'poza'), s = face('div', 'strat', p), lat = getComputedStyle(img).position === 'absolute';
    if (lat) p.classList.add('lata');
    img.replaceWith(p);
    s.append(img);
    const o = { rama, img, p, s, foc: null };
    const aluneca = () => {
      const r = p.getBoundingClientRect(), q = limita((r.top + r.height / 2 - innerHeight / 2) / (innerHeight / 2 + r.height / 2), -1, 1);
      s.style.transform = `translate3d(0,${(q * -3.2).toFixed(3)}%,0) scale(1.07)`;
      return false;
    };
    viu(p, aluneca);
    aluneca();
    return o;
  }
  // unde cade fotografia in cutia ei (object-fit: cover)
  function asezare(img) {
    const W = img.offsetWidth, H = img.offsetHeight, w = img.naturalWidth, h = img.naturalHeight, k = Math.max(W / w, H / h);
    const [x, y] = getComputedStyle(img).objectPosition.split(' ').map(v => parseFloat(v) / 100);
    return { W, H, k, x: (W - w * k) * x, y: (H - h * k) * y, w: w * k, h: h * k };
  }

  // ---------------------------------------------------------------- dalta: placa de marmura crapa in aur si cade, bucata cu bucata
  const arie = p => Math.abs(p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * y; }, 0)) / 2;
  const mijloc = p => p.reduce(([a, b], [x, y]) => [a + x / p.length, b + y / p.length], [0, 0]);
  function cioburi(w, h, n) {
    const P = [[[0, 0], [w, 0], [w, h], [0, h]]];
    while (P.length < n) {
      P.sort((a, b) => arie(b) - arie(a));
      const p = P.shift(), [cx, cy] = mijloc(p);
      // se rupe de-a latul, pe unde e mai lung
      let lung = [0, 1, 0];
      p.forEach(([x, y]) => { const d = Math.hypot(x - cx, y - cy); if (d > lung[0]) lung = [d, x - cx, y - cy]; });
      const u = Math.atan2(lung[2], lung[1]) + Math.PI / 2 + (Math.random() - .5) * 1.1, nx = -Math.sin(u), ny = Math.cos(u);
      const ox = cx + (Math.random() - .5) * lung[0] * .35, oy = cy + (Math.random() - .5) * lung[0] * .35;
      const a = [], b = [];
      p.forEach((q, i) => {
        const r = p[(i + 1) % p.length], d = (q[0] - ox) * nx + (q[1] - oy) * ny, e = (r[0] - ox) * nx + (r[1] - oy) * ny;
        (d >= 0 ? a : b).push(q);
        if (d * e < 0) { const t = d / (d - e), m = [q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]; a.push(m); b.push(m); }
      });
      P.push(a, b);
    }
    return P;
  }
  const contur = (c, p) => { c.beginPath(); p.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); };

  // placa de marmura de deasupra fotografiei crapa si cade in bucati (doar la fotografiile care stau singure)
  async function sparge(rama) {
    const placa = rama.querySelector(':scope > .placa-intreaga'), W = rama.clientWidth, H = rama.clientHeight, M = 44;
    await cuMarmura;
    const K = Math.min(devicePixelRatio || 1, 1.5), e = face('canvas', 'dalta'), c = e.getContext('2d');
    e.width = Math.round((W + 2 * M) * K);
    e.height = Math.round((H + 2 * M) * K);
    e.style.cssText = `left:${-M}px;top:${-M}px;width:${W + 2 * M}px;height:${H + 2 * M}px`;
    const n = limita(Math.round(W * H / 15000), 9, 20), dinStanga = Math.random() < .6, ix = (dinStanga ? .2 : .8) * W, iy = .22 * H;       // locul primei lovituri
    // fiecare ciob se deseneaza o singura data, cu fata si muchiile lui
    const L = cioburi(W, H, n).map(p => {
      const m = mijloc(p), xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.floor(Math.min(...xs)) - 2, y0 = Math.floor(Math.min(...ys)) - 2;
      const s = document.createElement('canvas'), k = s.getContext('2d');
      s.width = Math.ceil((Math.max(...xs) - x0 + 4) * K);
      s.height = Math.ceil((Math.max(...ys) - y0 + 4) * K);
      k.setTransform(K, 0, 0, K, -x0 * K, -y0 * K);
      contur(k, p);
      k.save();
      k.clip();
      piatra(k, rama, W, H);
      k.restore();
      const dx = m[0] - ix, dy = m[1] - iy, d = Math.hypot(dx, dy);
      return { p, m, s, x0, y0, d, vx: dx / (d + 1) * (30 + 90 * Math.random()) + (Math.random() - .5) * 50, vy: -(30 + 90 * Math.random()), va: (Math.random() - .5) * 2.6, umbra: .08 + .2 * Math.random() };
    }).sort((a, b) => a.d - b.d);
    const departe = L[n - 1].d || 1;
    const LOV = [0, .17, .33, .47, .6];                                         // loviturile de dalta, din ce in ce mai dese
    L.forEach((o, i) => { o.t = .26 + LOV[Math.min(4, Math.floor(i / n * 5))] + Math.random() * .05; });
    const aschii = [];
    let urm = 0;
    const deseneaza = t => {
      c.setTransform(K, 0, 0, K, M * K, M * K);
      c.clearRect(-M, -M, W + 2 * M, H + 2 * M);
      for (let i = n - 1; i >= 0; i--) {
        const o = L[i], q = t - o.t;
        if (q > .74) continue;
        c.save();
        if (q > 0) {
          c.globalAlpha = 1 - lin(.26, .72, q);
          c.translate(o.m[0] + o.vx * q, o.m[1] + o.vy * q + 620 * q * q);
          c.rotate(o.va * q);
          c.scale(1 - .12 * q, 1 - .12 * q);
          c.translate(-o.m[0], -o.m[1]);
          // umbra ciobului desprins
          c.save(); c.translate(5 + 22 * q, 7 + 26 * q); c.fillStyle = `rgb(30 22 14 / ${.26 * (1 - q)})`; contur(c, o.p); c.fill(); c.restore();
        }
        c.drawImage(o.s, o.x0, o.y0, o.s.width / K, o.s.height / K);
        // crapatura: porneste din locul loviturii, ca o vana de aur, apoi ramane muchia ciobului
        const cr = lin(0, .10, t - .02 - o.d / departe * .2);
        if (cr > 0) {
          contur(c, o.p);
          c.lineWidth = 1.1; c.strokeStyle = `rgb(201 160 84 / ${.85 * cr * (1 - .5 * lin(0, .3, q))})`; c.stroke();
          if (q > 0) { c.fillStyle = `rgb(60 46 28 / ${o.umbra * lin(0, .12, q)})`; c.fill(); }
        }
        c.restore();
      }
      // la fiecare lovitura sar aschii si putin praf
      while (urm < n && t >= L[urm].t) {
        const o = L[urm++];
        for (let j = 0; j < 4; j++) aschii.push({ x: o.m[0] + (Math.random() - .5) * 40, y: o.m[1] + (Math.random() - .5) * 40, vx: (Math.random() - .5) * 260, vy: -60 - Math.random() * 200, r: 1 + Math.random() ** 2 * 3.6, a: Math.random() * 6, t });
        aschii.push({ praf: 1, x: o.m[0], y: o.m[1], r: 22 + Math.random() * 26, t });
      }
      for (const a of aschii) {
        const q = t - a.t;
        if (q > .7) continue;
        if (a.praf) {
          const r = a.r * (1 + 3 * q), g = c.createRadialGradient(a.x, a.y, 0, a.x, a.y, r);
          g.addColorStop(0, `rgb(236 230 218 / ${.34 * (1 - q / .7)})`); g.addColorStop(1, 'rgb(236 230 218 / 0)');
          c.fillStyle = g; c.fillRect(a.x - r, a.y - r, 2 * r, 2 * r);
        } else {
          const x = a.x + a.vx * q, y = a.y + a.vy * q + 700 * q * q;
          c.fillStyle = `rgb(214 206 190 / ${1 - lin(.4, .7, q)})`;
          c.beginPath(); for (let i = 0; i < 4; i++) c.lineTo(x + Math.cos(a.a + i * 1.6 + q * 9) * a.r * (i % 2 ? 1 : .6), y + Math.sin(a.a + i * 1.6 + q * 9) * a.r); c.fill();
        }
      }
    };
    deseneaza(0);
    rama.append(e);
    placa?.remove();
    rama.classList.remove('inchisa');
    let t = 0;
    await new Promise(gata => {
      let u = 0;
      requestAnimationFrame(function pas(a) {
        t += u ? Math.min(.05, (a - u) / 1000) : 0;
        u = a;
        deseneaza(t);
        if (t < 1.68) requestAnimationFrame(pas); else gata();
      });
    });
    e.remove();
  }

  // piatra unei placi, asa cum se vede in pagina; aceeasi socoteala ca .placa-intreaga din viata.css
  function piatra(k, r, W, H) {
    const p = r.querySelector(':scope > .placa-intreaga'), v = n => p?.style.getPropertyValue(n) || '', [x, y] = (v('--loc') || '0 0').split(' ').map(parseFloat), L = parseFloat(v('--mar')) || 1500;
    if (blocul) k.drawImage(blocul, x, y, L, L * 9 / 16); else { k.fillStyle = '#e4e1da'; k.fillRect(0, 0, W, H); }
    const g = k.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgb(255 250 240 / .22)');
    g.addColorStop(1, 'rgb(96 80 58 / .24)');
    k.fillStyle = g;
    k.fillRect(0, 0, W, H);
  }

  // ---------------------------------------------------------------- focul viu si soarele din inel
  const FOC = { 'semineu': [270, 520, 360, 424, 966], 'semineu-foc': [8, 60, 340, 310, 388] };        // decupajul din fotografie (productie/18_foc.py)
  const numePoza = i => (i.currentSrc || i.src).split('/').pop().replace(/\.\w+$/, '');
  function aprinde(o) {
    o.foc?.remove();
    o.foc = null;
    const n = numePoza(o.img), f = FOC[n];
    if (n === 'inelul-soarelui') { o.foc = face('i', 'soare', o.s); const a = asezare(o.img); o.foc.style.cssText = `left:${a.x + a.w * .515}px;top:${a.y + a.h * .375}px;width:${a.w * .9}px`; return; }
    if (!f || inCadru) return;
    const v = o.foc = face('video', 'foc');
    Object.assign(v, { muted: true, loop: true, playsInline: true, disablePictureInPicture: true, preload: 'auto' });
    for (const t of ['mp4', 'webm']) Object.assign(face('source', '', v), { src: `assets/video/foc-${n}.${t}`, type: `video/${t}` });
    const aseaza = () => {
      const a = asezare(o.img), k = a.k * o.img.naturalWidth / f[4];
      v.style.cssText = `left:${a.x + f[0] * k}px;top:${a.y + f[1] * k}px;width:${f[2] * k}px;height:${f[3] * k}px`;
    };
    aseaza();
    o.reaseaza = aseaza;
    o.img.after(v);
    v.addEventListener('playing', () => v.classList.add('arde'), { once: true });
    o.arde = pe => pe ? v.play().catch(() => {}) : v.pause();
    if (o.vede?.pe) o.arde(true);
  }

  // ================================================================ ornamentele
  // dracul dacic: capul sta pe prajina, trupul flutura in vant; cand derulezi repede, vantul se inteteste
  for (const d of toate('svg[viewBox="-18 -4 214 58"]')) {
    d.classList.add('drac');
    const c = toate('path', d).map(p => ({ p, d: p.getAttribute('d').match(/[a-zA-Z]|-?[\d.]+/g) })), b = toate('circle', d).map(e => ({ e, x: +e.getAttribute('cx'), y: +e.getAttribute('cy') }));
    const faza = Math.random() * 6;
    let vant = 0, f = 0;
    const muta = (x, y, t, k) => {
      const l = limita((146 - x) / 164, 0, 1), a = l ** 1.35 * k;
      return [x + a * 1.6 * Math.cos(x * .05 + t * 2.1), y + a * (6.2 * Math.sin(x * .047 + t * 2.5) + 2.4 * Math.sin(x * .09 + t * 3.9 + 1))];
    };
    ambiant(d, (t, dt) => {
      vant += (limita(Math.abs(viteza) / 1400, 0, 1.4) - vant) * (1 - Math.exp(-dt * 2.2));
      f += dt * (1 + vant * 1.7);
      const T = f + faza * porneste(t), k = porneste(t) * (.72 + vant * .75);
      for (const { p, d: q } of c) {
        let o = '', i = 0, rel = false;
        while (i < q.length) {
          if (/[a-zA-Z]/.test(q[i])) { rel = q[i] === q[i].toLowerCase() && q[i] !== 'Z' && q[i] !== 'z'; o += q[i++]; continue; }
          const x = +q[i++], y = +q[i++], [a, e] = rel ? [x, y] : muta(x, y, T, k);
          o += ` ${a.toFixed(2)} ${e.toFixed(2)}`;
        }
        p.setAttribute('d', o);
      }
      for (const { e, x, y } of b) { const [a, q] = muta(x, y, T, k); e.setAttribute('cx', a.toFixed(2)); e.setAttribute('cy', q.toFixed(2)); }
    });
  }
  // rozetele solare se rotesc incet, iar derularea le duce mai departe, ca pe niste roti
  for (const r of toate('svg[viewBox="0 0 52 52"]')) {
    if (r.closest('button, form')) continue;
    r.classList.add('roata');
    let a = 0;
    ambiant(r, (t, dt) => { a += dt * (5 * porneste(t) + viteza * .05); r.style.transform = `rotate(${a.toFixed(2)}deg)`; });
  }
  // liniile despartitoarelor cresc din mijloc spre margini
  for (const l of toate('span[style*="linear-gradient(90deg"][style*="height:1px"]')) {
    const dreapta = l.getAttribute('style').includes('#b8995c,transparent');
    if (dreapta) l.classList.add('spre-dreapta');
    if (laVedere(l, 'linie', () => { l.classList.add('creste'); l.classList.remove('stransa'); return cateva(1300); })) l.classList.add('stransa');
  }
  // un semn care se prinde la locul lui, cu o mica strangere
  const apare = (e, mic, delay) => { e.animate([{ scale: mic, opacity: 0 }, { scale: 1.06, opacity: 1, offset: .7 }, { scale: 1, opacity: 1 }], { duration: 760, delay, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'backwards' }); };
  // funia din „Cum lucram impreuna": se intinde de la un pas la altul, iar fiecare nod se strange cand ajunge la el
  for (const f of toate('.rope')) {
    const noduri = toate('li > span', f.parentElement);
    if (laVedere(f, 'funie', async () => {
      f.classList.add('trasa');
      noduri.forEach((n, i) => { n.classList.remove('nelegat'); apare(n, .3, i / noduri.length * 1750 + 50); });
      await cateva(2500);
    }, () => f.classList.add('trasa'))) noduri.forEach(n => n.classList.add('nelegat'));
    ambiant(f, () => { f.style.backgroundPositionX = (scrollY * -.12).toFixed(1) + 'px'; return false; });
  }
  // drumul artistului: linia coboara odata cu derularea, iar rozetele se aprind cand ajunge la ele
  for (const l of toate('div[style*="left:50%;top:0;bottom:0"]')) {
    const semne = toate('[style*="padding:6px"]', l.parentElement);
    l.classList.add('drum');
    const varf = face('i', 'varf', l.parentElement);
    let p = sosit ? 1 : 0;
    viu(l.parentElement, (t, dt) => {
      const r = l.getBoundingClientRect(), tinta = Math.max(p, limita((innerHeight * .68 - r.top) / r.height));
      p += (tinta - p) * (1 - Math.exp(-dt * 5));
      const y = p * r.height;
      l.parentElement.style.setProperty('--ramas', (r.height - y).toFixed(1) + 'px');
      varf.style.transform = `translate3d(-50%,${y.toFixed(1)}px,0)`;
      varf.style.opacity = p > .01 && p < .985 ? 1 : 0;
      for (const s of semne) s.classList.toggle('aprins', s.getBoundingClientRect().top + 24 < r.top + y);
      return tinta - p > .0005;
    });
  }
  // locurile prin care a trecut
  for (const l of toate('div[style*="top:50%;height:5px"]')) {
    const locuri = toate('[style*="top:50%;transform:translate(-50%,-50%)"]', l.parentElement);
    if (laVedere(l, 'linie', async () => {
      l.classList.remove('nedesenata');
      locuri.forEach((e, i) => { e.classList.remove('neajuns'); apare(e, .5, 120 + i * 260); });
      await cateva(2000);
    })) { l.classList.add('nedesenata'); locuri.forEach(e => e.classList.add('neajuns')); }
  }
  // literele NOMAD ies din piatra, una cate una
  const litere = toate('span[style*="font-size:170px"]');
  litere.forEach((s, i) => {
    if (laVedere(s, 'litera', async () => {
      s.classList.remove('ingropata');
      await s.animate([{ filter: 'brightness(.35) sepia(.6)', transform: 'translateY(16px)', maskPosition: '100% 0' }, { filter: 'brightness(1) sepia(0)', transform: 'none', maskPosition: '0 0' }],
        { duration: 1250, delay: i * 130, easing: 'cubic-bezier(.3,0,.15,1)', fill: 'backwards' }).finished.catch(() => {});
      s.classList.remove('iese');
    })) s.classList.add('ingropata', 'iese');
    if (!inCadru) s.classList.add('cu-vene');                  // vanele marmurei aluneca incet prin litere
  });

  // vanele de aur din marmura paginii: din cand in cand, lumina curge printr-una din ele
  if (!inCadru) {
    const VENE = ['M885 753 Q928 698 956 676 Q984 655 1005 627 Q1025 599 1047 571 Q1068 543 1085 513 Q1102 482 1104 447 Q1105 412 1090 380 Q1076 349 1054 321 Q1033 293 1006 271 Q979 249 956 222 Q933 196 925 162 Q916 128 906 94 Q896 61 901 26 Q906 -9 926 -37',
      'M265 120 Q295 184 319 209 Q342 235 363 263 Q383 292 391 326 Q398 360 394 395 Q390 430 387 465 Q383 499 374 533 Q366 567 347 597 Q329 627 324 661 Q319 696 309 730 Q299 763 276 790 Q253 816 224 835 Q195 855 162 866 Q128 877 96 889',
      'M689 233 Q739 183 761 156 Q783 129 803 100 Q822 71 852 53 Q882 35 916 24 Q949 14 977 -7'];
    const curge = () => {
      if (!document.hidden) {
        const v = VENE[Math.floor(Math.random() * 3)], rnd = Math.floor((scrollY + innerHeight * Math.random()) / 900), col = Math.floor(Math.random() * Math.ceil(innerWidth / 900));
        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        s.setAttribute('class', 'vana');
        s.setAttribute('viewBox', '0 0 1200 900');
        s.style.cssText = `left:${col * 900}px;top:${rnd * 900}px`;
        s.innerHTML = `<path d="${v}" pathLength="100"/><path d="${v}" pathLength="100"/>`;
        pagina.prepend(s);
        setTimeout(() => s.remove(), 6200);
      }
      setTimeout(curge, 4200 + Math.random() * 3600);
    };
    setTimeout(curge, 2600);
  }

  // ================================================================ butoanele, cursorul, antetul
  for (const b of toate('a[style*="border:1px solid"][style*="padding:15px 28px"], button[style*="border:1px solid"][style*="padding:15px"], button[type=submit][style*="background:#232428"]')) {
    b.classList.add('cu-fir');
    const f = face('i', 'fir', b);
    f.setAttribute('aria-hidden', 'true');
    b.addEventListener('pointerenter', m => {
      const r = b.getBoundingClientRect(), x = limita(m.clientX - r.left, 0, r.width), y = limita(m.clientY - r.top, 0, r.height), w = r.width, h = r.height;
      const d = [[y, x], [w - x, w + y], [h - y, 2 * w + h - x], [x, 2 * w + 2 * h - y]].sort((p, q) => p[0] - q[0])[0][1];
      f.style.setProperty('--pornire', (100 * d / (2 * (w + h))).toFixed(1) + '%');
    });
  }
  // fotografiile care duc undeva se deschid la clic (si la atingere, pe telefon); cu mouse-ul, cursorul capata o rozeta.
  // Pe pagina unei lucrari, fotografiile ei nu duc nicaieri; cele din banda neagra, de dupa ea, deschid lucrarea lor.
  const duce = e => { const a = e.closest('a[href]') || e.closest('section, article')?.querySelector('a[href$=".html"]'); return a && a.getAttribute('href') !== '#' ? a : null; };
  if (!inCadru) {
    const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
    let cu = null, x = 0, y = 0, tx = 0, ty = 0, r = 0;
    const pas = () => {
      x += (tx - x) * .18; y += (ty - y) * .18;
      cu.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      r = Math.abs(tx - x) + Math.abs(ty - y) > .1 ? requestAnimationFrame(pas) : 0;
    };
    if (mouse) {
      const roz = document.querySelector('svg[viewBox="0 0 52 52"]');
      cu = face('div', 'cursor', document.body);
      if (roz) cu.append(roz.cloneNode(true));
      cu.append(Object.assign(face('b'), { textContent: 'Vezi' }));
    }
    for (const o of poze) {
      if (!o.rama || /produs|lucrare-/.test(location.pathname) && !o.rama.closest('a') && o.rama.closest('main')) continue;
      const a = duce(o.rama);
      if (!a) continue;
      if (!o.rama.closest('a')) { o.rama.classList.add('duce'); o.rama.addEventListener('click', () => a.click()); }
      if (!mouse) continue;
      o.rama.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { x = tx = e.clientX; y = ty = e.clientY; cu.classList.add('vazut'); pas(); } });
      o.rama.addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; if (!r) r = requestAnimationFrame(pas); });
      o.rama.addEventListener('pointerleave', () => cu.classList.remove('vazut'));
    }
  }
  // antetul se da la o parte cand cobori si revine cand urci
  let ultim = scrollY;
  addEventListener('scroll', () => {
    const y = scrollY;
    if (Math.abs(y - ultim) < 6) return;
    radacina.classList.toggle('coborat', y > ultim && y > 220);
    ultim = y;
  }, { passive: true });

  // ================================================================ raspunsuri la ce face omul
  // intrebarile se deschid lin
  for (const d of toate('details')) {
    const s = d.querySelector('summary');
    s.addEventListener('click', e => {
      e.preventDefault();
      const stil = d.getAttribute('style'), deschis = d.open && !d.classList.contains('se-inchide'), h0 = d.offsetHeight;
      d.classList.toggle('se-inchide', deschis);
      d.open = true;
      const cs = getComputedStyle(d), mic = s.offsetHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
      d.getAnimations().forEach(a => a.cancel());
      Object.assign(d.style, { overflow: 'hidden', boxSizing: 'border-box' });
      const a = d.animate({ height: [h0 + 'px', (deschis ? mic : d.offsetHeight) + 'px'] }, { duration: 560, easing: 'cubic-bezier(.4,0,.1,1)' });
      a.onfinish = () => { if (deschis) { d.open = false; d.classList.remove('se-inchide'); } d.setAttribute('style', stil || ''); };
    });
  }
  // fotografia mare a lucrarii: cea noua ia locul celei vechi pe loc, fara spargere (ar fi prea mult la fiecare clic); focul se reaprinde la poza lui
  document.addEventListener('alta-poza', e => {
    const o = poze.find(p => p.img === e.target);
    if (o) o.img.decode().catch(() => {}).then(() => aprinde(o));
  });
  // pecetea de ceara se apasa la trimiterea scrisorii
  const pecete = document.querySelector('button span[style*="radial-gradient(circle"]');
  if (pecete) {
    pecete.classList.add('pecete');
    pecete.closest('form').addEventListener('submit', () => { pecete.classList.remove('apasata'); void pecete.offsetWidth; pecete.classList.add('apasata'); });
    const f = pecete.closest('form');
    if (laVedere(f, 'scrisoare', async () => { f.classList.remove('impaturita'); f.classList.add('desface'); await cateva(1500); f.classList.remove('desface'); })) f.classList.add('impaturita');
  }

  // o fotografie vine in zbor din pagina dinainte: locul ei ramane liber pana ajunge (tranzitii.js)
  const ceaVenita = e => poze.find(o => o.rama && o.img.src.endsWith('/' + e.detail.poza));
  document.addEventListener('zbor', e => {
    const o = ceaVenita(e);
    if (!o) return;
    asteapta.delete(o.rama);
    o.rama.querySelector('.placa-intreaga')?.remove();
    o.p.style.visibility = 'hidden';
  });
  document.addEventListener('aterizat', e => { const o = ceaVenita(e); if (o) { o.p.style.visibility = ''; o.rama.classList.remove('inchisa'); } });

  // ================================================================ pornirea
  poze.forEach(o => {
    const pregateste = () => { aprinde(o); };
    if (o.img.complete && o.img.naturalWidth) pregateste(); else o.img.addEventListener('load', pregateste, { once: true });
    o.vede = viu(o.s, () => false, pe => o.arde?.(pe));
  });
  addEventListener('resize', () => poze.forEach(o => o.reaseaza?.()));
  if (inCadru) document.addEventListener('intra', deschide, { once: true });
  else if (sosit) { deschisa = true; radacina.classList.add('deschisa'); asteapta.forEach((_, e) => vede.observe(e)); }
  else document.fonts.ready.then(() => requestAnimationFrame(deschide));
})();
