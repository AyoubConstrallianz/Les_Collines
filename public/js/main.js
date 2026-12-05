/* Les Collines — site public : en-tête, menu mobile, onglets, planning, animations */
(() => {
  document.documentElement.classList.add('js');
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  const header = $('#navbar'), backTop = $('#backTop'), mobileCta = $('.mobile-cta');

  /* ── En-tête au défilement, bouton haut de page, barre d'action mobile ── */
  const surDefilement = () => {
    const y = window.scrollY;
    if (header) header.classList.toggle('scrolled', y > 40);
    if (backTop) backTop.classList.toggle('visible', y > 600);
    if (mobileCta) mobileCta.classList.toggle('visible', y > window.innerHeight * .6);
  };
  window.addEventListener('scroll', surDefilement, { passive: true });
  surDefilement();
  if (backTop) backTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  /* ── Menu mobile ── */
  const burger = $('#hamburger'), menu = $('#mobileMenu');
  const ouvrirMenu = ouvert => {
    if (!burger || !menu) return;
    burger.setAttribute('aria-expanded', String(ouvert));
    burger.setAttribute('aria-label', ouvert ? 'Fermer le menu' : 'Ouvrir le menu');
    menu.classList.toggle('open', ouvert);
    menu.setAttribute('aria-hidden', String(!ouvert));
    document.body.classList.toggle('menu-open', ouvert);
    if (ouvert) { const a = $('a', menu); if (a) a.focus({ preventScroll: true }); }
  };
  if (burger && menu) {
    burger.addEventListener('click', () => ouvrirMenu(burger.getAttribute('aria-expanded') !== 'true'));
    $$('a', menu).forEach(a => a.addEventListener('click', () => ouvrirMenu(false)));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { ouvrirMenu(false); burger.focus(); } });
    window.addEventListener('resize', () => { if (window.innerWidth > 1080) ouvrirMenu(false); });
  }

  /* ── Onglets des disciplines (clic, clavier, liens des pôles) ── */
  const onglets = $$('.tab[data-tab]');
  const choisirOnglet = (cle, focus) => {
    onglets.forEach(t => {
      const actif = t.dataset.tab === cle;
      t.classList.toggle('active', actif);
      t.setAttribute('aria-selected', String(actif));
      t.tabIndex = actif ? 0 : -1;
      if (actif && focus) t.focus();
      const panneau = document.getElementById('panel-' + t.dataset.tab);
      if (panneau) { panneau.hidden = !actif; panneau.classList.toggle('active', actif); }
    });
  };
  onglets.forEach((t, i) => {
    t.addEventListener('click', () => choisirOnglet(t.dataset.tab));
    t.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      choisirOnglet(onglets[(i + d + onglets.length) % onglets.length].dataset.tab, true);
    });
  });
  $$('[data-tab-link]').forEach(a => a.addEventListener('click', () => choisirOnglet(a.dataset.tabLink)));

  /* ── Planning : un jour à la fois sur mobile (jour du jour par défaut) ── */
  const joursTabs = $$('.day-tab'), joursBlocs = $$('.planning-day');
  const choisirJour = jour => {
    joursTabs.forEach(b => { const a = b.dataset.jour === jour; b.classList.toggle('active', a); b.setAttribute('aria-selected', String(a)); });
    joursBlocs.forEach(d => d.classList.toggle('active', d.dataset.jour === jour));
  };
  joursTabs.forEach(b => b.addEventListener('click', () => choisirJour(b.dataset.jour)));
  if (joursTabs.length) {
    const noms = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
    const auj = noms[new Date().getDay()];
    if (joursTabs.some(b => b.dataset.jour === auj)) choisirJour(auj);
  }

  /* ── Lien actif du menu selon la section visible ── */
  const liens = $$('.main-nav a[data-nav]');
  const sections = liens.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window && sections.length) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        liens.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(s => io.observe(s));
  }

  /* ── Apparition douce au défilement ── */
  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); } });
    }, { threshold: .12, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach(el => obs.observe(el));
  } else reveals.forEach(el => el.classList.add('visible'));
})();
