// legaturile fara adresa nu duc nicaieri, pana primesc una
document.addEventListener('click', e => {
  if (e.target.closest('a[href="#"]')) e.preventDefault();
});

// formularele nu sunt legate de niciun serviciu de e-mail: spun asta, in loc sa para ca au trimis mesajul
for (const f of document.forms) f.addEventListener('submit', e => {
  e.preventDefault();
  let p = f.querySelector('.netrimis');
  if (!p) {
    p = document.createElement('p');
    p.className = 'netrimis';
    p.setAttribute('role', 'status');
    f.querySelector('button[type=submit]').parentElement.after(p);
  }
  p.textContent = 'Mesajul nu a fost trimis: formularul nu este încă legat de o adresă de e-mail.';
});

// pagina lucrarii: miniaturile schimba imaginea mare. Fiecare poza se arata intreaga, deci rama ia forma celei noi (--r)
const mini = [...document.querySelectorAll('[data-miniatura]')];
const rama = mini.length && mini[0].parentElement.previousElementSibling, mare = rama && rama.querySelector('img');
if (mare) for (const b of mini) b.addEventListener('click', () => {
  const i = b.querySelector('img');
  if (i.src === mare.src) return;
  if (i.srcset) mare.srcset = i.srcset; else mare.removeAttribute('srcset');      // pozele catalogului au doua marimi
  mare.src = i.src;
  mare.alt = i.alt;
  mare.width = i.width;
  mare.height = i.height;
  mare.style.aspectRatio = `${i.getAttribute('width')} / ${i.getAttribute('height')}`;
  rama.style.setProperty('--r', i.getAttribute('width') / i.getAttribute('height'));
  for (const x of mini) x.setAttribute('aria-pressed', x === b);
  mare.dispatchEvent(new CustomEvent('alta-poza', { bubbles: true }));      // viata.js: focul se reaprinde la poza lui
});

// filmul atelierului (20_film.py) si filmele lucrarilor (23_filme.py, data-film="nume"): porneste la clic sau la Enter,
// in aceeasi rama, peste poza; la sfarsit revine poza.
// Nu se incarca nimic pana atunci.
for (const s of document.querySelectorAll('[data-film]')) {
  const rama = s.firstElementChild;
  const porneste = () => {
    if (s.classList.contains('pornit')) return;
    const v = document.createElement('video');
    Object.assign(v, { controls: true, autoplay: true, muted: true, playsInline: true, preload: 'auto' });
    v.setAttribute('aria-label', s.dataset.eticheta || 'Filmul atelierului');
    v.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#16161a;z-index:3';
    for (const t of ['webm', 'mp4']) {
      const x = document.createElement('source');
      x.src = `assets/video/${s.dataset.film || 'atelier-film'}.${t}`; x.type = `video/${t}`;
      v.append(x);
    }
    v.addEventListener('ended', () => { v.remove(); s.classList.remove('pornit'); });
    rama.append(v);
    s.classList.add('pornit');
    v.play().catch(() => {});
    v.focus({ preventScroll: true });
  };
  s.addEventListener('click', porneste);
  s.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === s) { e.preventDefault(); porneste(); } });
}

// banda neagra cu alte lucrari: sagetile o duc cu o fereastra mai departe
for (const b of document.querySelectorAll('[data-sir]')) {
  const banda = b.closest('.sir').querySelector('.sir-banda');
  const capete = () => {
    const max = banda.scrollWidth - banda.clientWidth - 2;
    for (const x of document.querySelectorAll('[data-sir]')) x.disabled = +x.dataset.sir < 0 ? banda.scrollLeft <= 2 : banda.scrollLeft >= max;
  };
  b.addEventListener('click', () => banda.scrollBy({ left: +b.dataset.sir * banda.clientWidth * .8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }));
  banda.addEventListener('scroll', capete, { passive: true });
  capete();
}

// cuprinsul galeriei: duce lin la sectiune
for (const a of document.querySelectorAll('[data-cuprins] a')) a.addEventListener('click', e => {
  const t = document.querySelector(a.getAttribute('href'));
  if (!t) return;
  e.preventDefault();
  t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  history.replaceState(null, '', a.getAttribute('href'));
});

