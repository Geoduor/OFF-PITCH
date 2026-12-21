/* Home page "Matchday" strip. By default it is a plain link to the Events page.
   While the FIH Youth Hockey5s World Cup data is available (and up to two weeks
   after the final), it shows Kenya's real latest results / next games from
   /api/hockey5s (official FIH data via KHU Live). Rendered with DOM nodes and
   textContent only; if the request fails, the static link stays as it is. */
(function () {
  'use strict';
  const card = document.getElementById('mdCard');
  const games = document.getElementById('mdGames');
  if (!card || !games) return;

  const FLAGS = { austria: 'at', bangladesh: 'bd', brazil: 'br', chile: 'cl', china: 'cn', egypt: 'eg', india: 'in', iran: 'ir',
    kazakhstan: 'kz', kenya: 'ke', nigeria: 'ng', poland: 'pl', 'south africa': 'za', switzerland: 'ch', ukraine: 'ua', uruguay: 'uy' };
  const isKenya = n => /^kenya\b/i.test(String(n || '').trim());
  const when = s => { const d = new Date(String(s || '').replace(' ', 'T') + (s && s.length > 10 ? ':00+03:00' : 'T00:00:00+03:00')); return isNaN(d) ? null : d; };
  const fmt = (d, o) => d ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', ...o }).format(d) : '';

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function flag(name) {
    const code = FLAGS[String(name || '').trim().toLowerCase()];
    if (!code) return el('span', 'md-flag md-flag-mono', String(name || '?').slice(0, 2).toUpperCase());
    const img = el('img', 'md-flag');
    img.src = `assets/img/flags/${code}.svg`; img.alt = ''; img.width = 22; img.height = 16;
    return img;
  }
  function gameRow(m) {
    const row = el('div', 'md-game' + (m.live ? ' is-live' : ''));
    const hs = m.live ? m.live.home_score : m.home_score, as = m.live ? m.live.away_score : m.away_score;
    const status = m.live ? 'LIVE' : m.state === 'FT' ? 'FT' : fmt(when(m.date), { day: 'numeric', month: 'short' });
    row.append(el('span', 'md-status', status));
    const teams = el('span', 'md-teams');
    [[m.home, hs], [m.away, as]].forEach(([name, sc]) => {
      const t = el('span', 'md-team' + (isKenya(name) ? ' is-kenya' : ''));
      t.append(flag(name), el('span', 'md-name', name), el('strong', 'md-score', sc == null ? '' : String(sc)));
      teams.append(t);
    });
    row.append(teams, el('span', 'md-stage', m.stage || ''));
    return row;
  }

  fetch('/api/hockey5s')
    .then(r => (r.ok ? r.json() : null))
    .then(d => {
      if (!d || !Array.isArray(d.matches) || !d.matches.length) return;
      const end = when(d.tournament && d.tournament.end_date);
      if (end && Date.now() - end > 14 * 86400000) return;
      const kenya = d.matches.filter(m => isKenya(m.home) || isKenya(m.away));
      const pool = kenya.length ? kenya : d.matches;
      const live = pool.filter(m => m.live);
      const done = pool.filter(m => m.state === 'FT').sort((a, b) => (when(b.date) || 0) - (when(a.date) || 0));
      const next = pool.filter(m => m.state !== 'FT' && !m.live).sort((a, b) => (when(a.date) || 0) - (when(b.date) || 0));
      const pick = [...live, ...done.slice(0, Math.max(0, 2 - live.length)), ...next.slice(0, 1)].slice(0, 3);
      if (!pick.length) return;

      document.getElementById('mdEyebrow').textContent = live.length ? '● LIVE NOW' : (kenya.length ? 'KENYA AT THE WORLD CUP' : 'WORLD CUP');
      document.getElementById('mdTitle').textContent = d.tournament.name || 'FIH Youth Hockey5s World Cup';
      document.getElementById('mdLede').textContent = [d.tournament.venue, `${d.played} of ${d.matches.length} games played`].filter(Boolean).join(' · ');
      games.replaceChildren(...pick.map(gameRow));
      games.hidden = false;
      card.href = '/events#hockey5s';
      card.classList.add('has-games');
      if (live.length) card.classList.add('is-live');
      card.querySelector('.md-cta').textContent = 'All scores & tables →';
    })
    .catch(() => { /* keep the static link */ });
})();
