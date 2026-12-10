/* Off Pitch Africa — FIH Youth Hockey5s World Cup 2026 section (events.html).
   Reads /api/hockey5s (our own serverless function, which reads the KHU Live app's
   public API — official FIH data). Everything is rendered with textContent /
   DOM nodes; no HTML from the network is ever inserted.

   Live updates: polls every 15 s while a game is live or about to start/just
   finished, every 2 min otherwise, and pauses while the tab is hidden. */
(function () {
  'use strict';
  const section = document.getElementById('hockey5s');
  if (!section) return;

  const API = '/api/hockey5s';
  const FLAGS = {
    austria: 'at', bangladesh: 'bd', brazil: 'br', chile: 'cl', china: 'cn', egypt: 'eg', india: 'in',
    iran: 'ir', kazakhstan: 'kz', kenya: 'ke', nigeria: 'ng', poland: 'pl', 'south africa': 'za',
    switzerland: 'ch', ukraine: 'ua', uruguay: 'uy'
  };
  const FAST_MS = 15000, SLOW_MS = 120000, MATCH_MS = 15000;
  // Keep showing the section (final results and tables) for two weeks after the last day.
  const SHOW_DAYS_AFTER_END = 14;

  const els = {
    body: document.getElementById('h5sBody'),
    meta: document.getElementById('h5sMeta'),
    stats: document.getElementById('h5sStats'),
    pill: document.getElementById('h5sLivePill'),
    liveCount: document.getElementById('h5sLiveCount'),
    updated: document.getElementById('h5sUpdated'),
    tabs: document.getElementById('h5sTabs'),
    filters: document.getElementById('h5sFilters'),
    kenya: document.getElementById('h5sKenya'),
    days: document.getElementById('h5sDays')
  };

  const state = { data: null, tab: 'fixtures', gender: 'All', kenya: false, open: new Set(), details: {}, timer: null, matchTimer: null, day: { fixtures: null, results: null } };

  /* ---------- helpers ---------- */
  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    if (props) for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const c of children.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
    return el;
  }
  // Match dates are East Africa Time ("2026-12-09 16:50").
  const when = s => { const d = new Date(String(s || '').replace(' ', 'T') + (s && s.length > 10 ? ':00+03:00' : 'T00:00:00+03:00')); return isNaN(d) ? null : d; };
  const fmt = (d, opts) => d ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', ...opts }).format(d) : '';
  const dayLabel = d => fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });
  const timeLabel = d => fmt(d, { hour: '2-digit', minute: '2-digit', hour12: false });
  const isKenya = n => /^kenya\b/i.test(String(n || '').trim());
  function flag(name) {
    const code = FLAGS[String(name || '').trim().toLowerCase()];
    if (code) return h('img', { class: 'h5s-flag', src: `assets/img/flags/${code}.svg`, alt: '', width: 24, height: 18, loading: 'lazy' });
    return h('span', { class: 'h5s-flag h5s-flag-mono', 'aria-hidden': 'true', text: String(name || '?').trim().slice(0, 2).toUpperCase() });
  }

  /* ---------- filtering ---------- */
  function visibleMatches() {
    const ms = (state.data && state.data.matches) || [];
    return ms.filter(m => (state.gender === 'All' || m.gender === state.gender) && (!state.kenya || isKenya(m.home) || isKenya(m.away)));
  }

  /* ---------- match rows (compact, stacked like a scores app) ---------- */
  function statusCell(m) {
    if (m.live) return h('div', { class: 'h5s-when is-live' }, h('span', { class: 'h5s-live-tag' }, h('span', { class: 'h5s-dot' }), 'LIVE'), h('small', { text: m.live.status || '' }));
    if (m.state === 'FT') return h('div', { class: 'h5s-when' }, h('strong', { text: 'FT' }));
    return h('div', { class: 'h5s-when' }, h('strong', { text: timeLabel(when(m.date)) || 'TBC' }), h('small', { text: 'EAT' }));
  }

  function line(name, score, cls) {
    return h('div', { class: `h5s-line${isKenya(name) ? ' is-kenya' : ''}${cls ? ' ' + cls : ''}` },
      flag(name), h('span', { class: 'h5s-name', text: name }), h('span', { class: 'h5s-pts', text: score == null ? '' : score }));
  }

  function matchRow(m) {
    const open = state.open.has(m.id);
    const hs = m.live ? m.live.home_score : m.home_score, as = m.live ? m.live.away_score : m.away_score;
    const done = m.state === 'FT';
    const btn = h('button', {
      type: 'button', class: 'h5s-row-btn', 'aria-expanded': open ? 'true' : 'false',
      'aria-label': `${m.home} ${hs ?? ''} ${m.away} ${as ?? ''}, ${m.stage}. Show match details`,
      onclick: () => toggleMatch(m.id)
    },
      statusCell(m),
      h('div', { class: 'h5s-lines' },
        line(m.home, hs, done && hs < as ? 'is-loser' : ''),
        line(m.away, as, done && as < hs ? 'is-loser' : '')),
      h('div', { class: 'h5s-round', text: m.round || m.stage }),
      h('span', { class: 'h5s-chev', 'aria-hidden': 'true' }));
    const row = h('div', { class: `h5s-row${m.live ? ' is-live' : ''}${open ? ' is-open' : ''}${isKenya(m.home) || isKenya(m.away) ? ' has-kenya' : ''}`, 'data-id': m.id }, btn);
    if (open) row.append(matchCentre(m));
    return row;
  }

  const KIND = { goal: 'Goal', green: 'Green card', yellow: 'Yellow card', red: 'Red card', stroke_scored: 'Penalty stroke scored', stroke_missed: 'Penalty stroke missed' };

  function matchCentre(m) {
    const box = h('div', { class: 'h5s-centre' });
    const det = state.details[m.id];
    if (det === undefined) { box.append(h('p', { class: 'h5s-muted', text: 'Loading match centre…' })); return box; }
    const d = det && det.details;
    if (d && d.periods && d.periods.length) {
      box.append(h('div', { class: 'h5s-periods' }, d.periods.map(p => h('div', { class: 'h5s-period' },
        h('span', { text: p.label }), h('strong', { text: `${p.home ?? '–'} – ${p.away ?? '–'}` })))));
    }
    if (d && d.events && d.events.length) {
      box.append(h('ul', { class: 'h5s-events' }, d.events.map(e => h('li', { class: `h5s-ev h5s-ev-${e.team} h5s-k-${e.kind}` },
        h('span', { class: 'h5s-ev-time', text: e.time || e.period || '' }),
        h('span', { class: 'h5s-ev-icon', 'aria-hidden': 'true' }),
        h('span', { class: 'h5s-ev-text' }, h('strong', { text: e.player || (e.team === 'home' ? m.home : m.away) }),
          ` · ${KIND[e.kind]}${e.bib != null ? ` (#${e.bib})` : ''} — ${e.team === 'home' ? m.home : m.away}`)))));
    } else if (m.state === 'FT' || m.live) {
      box.append(h('p', { class: 'h5s-muted', text: 'Scorers and cards will appear here once FIH publishes them.' }));
    }
    const facts = [m.stage, fmt(when(m.date), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }) + ' EAT', m.venue].filter(Boolean);
    box.append(h('p', { class: 'h5s-muted', text: facts.join(' · ') }));
    if (m.highlight) {
      box.append(h('a', { class: 'btn btn-ghost h5s-hl', href: `https://www.youtube.com/watch?v=${encodeURIComponent(m.highlight.youtube_id)}`, target: '_blank', rel: 'noopener' },
        `▶ Watch highlights${m.highlight.credit ? ' · ' + m.highlight.credit : ''}`));
    }
    return box;
  }

  async function loadMatch(id) {
    try {
      const r = await fetch(`${API}?match=${encodeURIComponent(id)}`);
      state.details[id] = r.ok ? await r.json() : null;
    } catch { state.details[id] = null; }
  }

  async function toggleMatch(id) {
    if (state.open.has(id)) { state.open.delete(id); render(); return; }
    state.open.add(id);
    render();
    if (state.details[id] === undefined) { await loadMatch(id); render(); }
  }

  // Keep open, live games' match centres fresh.
  function scheduleMatchRefresh() {
    clearTimeout(state.matchTimer);
    const liveOpen = ((state.data && state.data.matches) || []).filter(m => m.live && state.open.has(m.id));
    if (!liveOpen.length || document.hidden) return;
    state.matchTimer = setTimeout(async () => {
      await Promise.all(liveOpen.map(m => loadMatch(m.id)));
      render();
      scheduleMatchRefresh();
    }, MATCH_MS);
  }

  /* ---------- views ---------- */
  function byDay(list) {
    const days = new Map();
    for (const m of list) {
      const d = when(m.date);
      const key = d ? fmt(d, { year: 'numeric', month: '2-digit', day: '2-digit' }) : 'TBC';
      if (!days.has(key)) days.set(key, { key, label: d ? dayLabel(d) : 'Date to be confirmed', short: d ? fmt(d, { weekday: 'short', day: 'numeric', month: 'short' }) : 'TBC', items: [] });
      days.get(key).items.push(m);
    }
    return [...days.values()];
  }

  const todayKey = () => fmt(new Date(), { year: 'numeric', month: '2-digit', day: '2-digit' });

  function dayChips(days, tab) {
    const keys = days.map(d => d.key);
    let pick = state.day[tab];
    if (pick !== 'all' && !keys.includes(pick)) {
      const today = todayKey();
      pick = keys.includes(today) ? today : (tab === 'results' ? keys[0] : keys[0]) || 'all';
      state.day[tab] = pick;
    }
    const chip = (key, label, sub) => h('button', {
      type: 'button', class: `h5s-day${pick === key ? ' active' : ''}`, 'aria-pressed': pick === key ? 'true' : 'false',
      onclick: () => { state.day[tab] = key; render(); }
    }, h('strong', { text: label }), sub ? h('small', { text: sub }) : null);
    els.days.replaceChildren(
      ...days.map(d => chip(d.key, d.key === todayKey() ? 'Today' : d.short, `${d.items.length} game${d.items.length === 1 ? '' : 's'}`)),
      days.length > 1 ? chip('all', 'All days', '') : null);
    els.days.hidden = days.length === 0;
    return pick;
  }

  function listView(list, empty, tab) {
    const days = byDay(list);
    const pick = dayChips(days, tab);
    if (!list.length) return h('p', { class: 'h5s-muted h5s-empty', text: empty });
    const shown = pick === 'all' ? days : days.filter(d => d.key === pick);
    return h('div', null, shown.map(day => h('div', { class: 'h5s-day-block' },
      pick === 'all' ? h('h3', { class: 'h5s-day-title', text: day.label }) : null,
      h('div', { class: 'h5s-grid' }, day.items.map(matchRow)))));
  }

  function tablesView() {
    let groups = (state.data.tables || []).filter(g => state.gender === 'All' || g.group.toLowerCase().startsWith(state.gender.toLowerCase() + ' '));
    if (state.kenya) groups = groups.filter(g => g.rows.some(r => isKenya(r.team)));
    if (!groups.length) return h('p', { class: 'h5s-muted h5s-empty', text: 'No pool tables yet.' });
    return h('div', { class: 'h5s-tables' }, groups.map(g => h('div', { class: 'h5s-table-card' },
      h('h3', { text: g.group }),
      h('div', { class: 'h5s-table-scroll' }, h('table', { class: 'h5s-table' },
        h('thead', null, h('tr', null, ['#', 'Team', 'P', 'W', 'D', 'L', 'GF', 'GA', 'GD', 'Pts'].map((c, i) => h('th', { scope: 'col', class: i === 1 ? 'team' : null, text: c })))),
        h('tbody', null, g.rows.map(r => h('tr', { class: isKenya(r.team) ? 'is-kenya' : null },
          h('td', { text: r.position ?? '' }),
          h('td', { class: 'team' }, flag(r.team), h('span', { text: r.team })),
          [r.played, r.won, r.drawn, r.lost, r.goals_for, r.goals_against, r.goal_diff > 0 ? '+' + r.goal_diff : r.goal_diff].map(v => h('td', { text: v })),
          h('td', { class: 'pts', text: r.points })))))))));
  }

  function render() {
    const d = state.data;
    if (!d) return;
    const live = d.live_count || 0;
    els.pill.hidden = live === 0;
    els.liveCount.textContent = live === 1 ? 'LIVE' : `${live} LIVE`;
    const navDot = document.getElementById('evSubnavLive');
    if (navDot) navDot.hidden = live === 0;

    const s = d.tournament;
    const range = [when(s.start_date), when(s.end_date)].map(x => fmt(x, { day: 'numeric', month: 'short' })).filter(Boolean).join(' – ');
    els.meta.textContent = [range, s.venue].filter(Boolean).join(' · ');
    els.stats.replaceChildren(
      h('div', { class: 'h5s-stat' }, h('strong', { text: d.played }), h('span', { text: 'played' })),
      h('div', { class: 'h5s-stat' }, h('strong', { text: d.matches.length - d.played }), h('span', { text: 'to play' })),
      h('div', { class: `h5s-stat${live ? ' is-live' : ''}` }, h('strong', { text: live }), h('span', { text: 'live now' })));

    const list = visibleMatches();
    let view;
    if (state.tab === 'results') {
      const res = list.filter(m => m.state === 'FT').sort((a, b) => (when(b.date) || 0) - (when(a.date) || 0));
      view = listView(res, 'No results yet for this selection.', 'results');
    } else if (state.tab === 'tables') {
      els.days.hidden = true;
      view = tablesView();
    } else {
      const up = list.filter(m => m.state !== 'FT').sort((a, b) => (b.live ? 1 : 0) - (a.live ? 1 : 0) || (when(a.date) || 0) - (when(b.date) || 0));
      view = listView(up, 'No upcoming games for this selection — see Results.', 'fixtures');
    }
    els.body.replaceChildren(view);

    const t = new Date(d.fetched_at);
    els.updated.textContent = isNaN(t) ? '' : `Updated ${timeLabel(t)}${d.stale ? ' (reconnecting…)' : ''}.`;
  }

  /* ---------- polling ---------- */
  function nextDelay() {
    const d = state.data;
    if (!d) return SLOW_MS;
    if (d.live_count > 0) return FAST_MS;
    const now = Date.now();
    // A game starting within 30 min or kicked off in the last 2 h (waiting on the feed): poll fast.
    const busy = d.matches.some(m => {
      if (m.state === 'FT') return false;
      const t = when(m.date);
      return t && t - now < 30 * 60000 && now - t < 2 * 3600000;
    });
    return busy ? FAST_MS : SLOW_MS;
  }

  async function refresh() {
    clearTimeout(state.timer);
    try {
      const r = await fetch(API);
      if (r.ok) {
        const data = await r.json();
        if (data && Array.isArray(data.matches) && data.matches.length) {
          const end = when(data.tournament && data.tournament.end_date);
          if (end && Date.now() - end > SHOW_DAYS_AFTER_END * 86400000) { section.hidden = true; return; }
          state.data = data;
          if (section.hidden) { section.hidden = false; document.dispatchEvent(new CustomEvent('opa:section-shown', { detail: 'hockey5s' })); }
          render();
          scheduleMatchRefresh();
        }
      }
    } catch { /* keep the last good view */ }
    if (!document.hidden) state.timer = setTimeout(refresh, nextDelay());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { clearTimeout(state.timer); clearTimeout(state.matchTimer); }
    else refresh();
  });

  /* ---------- controls ---------- */
  els.tabs.addEventListener('click', e => {
    const b = e.target.closest('button[data-tab]');
    if (!b) return;
    state.tab = b.dataset.tab;
    els.tabs.querySelectorAll('button').forEach(x => { const on = x === b; x.classList.toggle('active', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); });
    render();
  });
  els.filters.addEventListener('click', e => {
    const b = e.target.closest('button[data-gender]');
    if (!b) return;
    state.gender = b.dataset.gender;
    els.filters.querySelectorAll('button[data-gender]').forEach(x => x.classList.toggle('active', x === b));
    render();
  });
  els.kenya.addEventListener('click', () => {
    state.kenya = !state.kenya;
    els.kenya.classList.toggle('active', state.kenya);
    els.kenya.setAttribute('aria-pressed', state.kenya ? 'true' : 'false');
    render();
  });

  refresh();
})();
