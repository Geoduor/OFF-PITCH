/* Events page: the "On this page" bar. Shows a link only when its section is
   visible (the World Cup and Upcoming Events sections appear only when they
   have data) and highlights the section currently on screen. */
(function () {
  'use strict';
  const nav = document.getElementById('evSubnav');
  if (!nav) return;
  const links = [...nav.querySelectorAll('a[data-target]')];
  const sectionFor = a => document.getElementById(a.dataset.target);
  const isShown = el => el && !el.hidden && getComputedStyle(el).display !== 'none';

  function sync() {
    links.forEach(a => { a.hidden = !isShown(sectionFor(a)); });
    nav.hidden = links.filter(a => !a.hidden).length < 2;
  }

  // Sections are revealed by other scripts after their data loads.
  const mo = new MutationObserver(sync);
  links.forEach(a => { const el = sectionFor(a); if (el) mo.observe(el, { attributes: true, attributeFilter: ['hidden', 'style'] }); });
  document.addEventListener('opa:section-shown', sync);
  sync();

  if ('IntersectionObserver' in window) {
    const visible = new Map();
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => visible.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0));
      let best = null, bestRatio = 0;
      links.forEach(a => { const r = visible.get(a.dataset.target) || 0; if (!a.hidden && r > bestRatio) { best = a; bestRatio = r; } });
      links.forEach(a => {
        const on = a === best;
        a.classList.toggle('active', on);
        if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
      });
    }, { rootMargin: '-120px 0px -45% 0px', threshold: [0, 0.1, 0.3, 0.6] });
    links.forEach(a => { const el = sectionFor(a); if (el) io.observe(el); });
  }
})();
