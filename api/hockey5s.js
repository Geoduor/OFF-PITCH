// Off Pitch Africa — FIH Youth Hockey5s World Cup 2026 (Cairo): live scores,
// fixtures, results and pool tables.
//
// Where the data comes from: the KHU Live app's public tournament API
// (https://khu-edge.geoduor.workers.dev), which reads FIH's official schedule and
// match-centre feeds. This function only READS that public API server-side, cleans
// every field, and hands the browser a small, predictable shape. Nothing here is
// invented: if the upstream is unreachable the page simply hides the section.
//
//   GET /api/hockey5s              -> tournament, matches, pool tables, live count
//   GET /api/hockey5s?match=<id>   -> one game's match centre (scorers, cards, periods)
//
// Optional env vars:
//   KHU_API_BASE        default https://khu-edge.geoduor.workers.dev (must be https)
//   HOCKEY5S_TOURNAMENT default fih-youth-hockey5s-world-cup-2026-cairo
//
// SECURITY
// - Only `?match=<id>` is accepted, and only for a game id that is in the current
//   tournament list, so nobody can make this function fetch arbitrary URLs or
//   create unlimited cache entries (each would be a fresh upstream call).
// - Upstream JSON is untrusted: strings are stripped of control characters and
//   angle brackets and length-capped, numbers must be small whole numbers, and
//   only known fields are passed on. The browser renders everything with
//   textContent anyway.
// - Responses are size-capped and time-limited; on failure the last good copy is
//   served (marked stale) rather than an error, when one exists.

const DEFAULT_BASE = 'https://khu-edge.geoduor.workers.dev';
const BASE = (() => {
  const v = (process.env.KHU_API_BASE || DEFAULT_BASE).replace(/\/+$/, '');
  try { return new URL(v).protocol === 'https:' ? v : DEFAULT_BASE; } catch { return DEFAULT_BASE; }
})();
const TOURNAMENT = /^[A-Za-z0-9_-]{1,100}$/.test(process.env.HOCKEY5S_TOURNAMENT || '')
  ? process.env.HOCKEY5S_TOURNAMENT
  : 'fih-youth-hockey5s-world-cup-2026-cairo';

const MAX_BYTES = 1_500_000;
const TIMEOUT_MS = 8000;
const MATCH_ID_RE = /^[A-Za-z0-9_-]{1,120}$/;
const YT_RE = /^[A-Za-z0-9_-]{6,20}$/;
const EVENT_KINDS = ['goal', 'green', 'yellow', 'red', 'stroke_scored', 'stroke_missed'];

// Per-instance memory: the latest good copy of the tournament and of each game.
let memo = { at: 0, body: null };
const matchMemo = new Map();

const txt = (v, n = 80) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const int = (v, max = 999) => {
  const n = typeof v === 'number' ? v : (/^\d{1,3}$/.test(String(v ?? '').trim()) ? Number(v) : NaN);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : null;
};
const sint = (v) => (Number.isInteger(v) && Math.abs(v) <= 999 ? v : 0);

async function getJson(path) {
  const r = await fetch(BASE + path, {
    headers: { Accept: 'application/json', 'User-Agent': 'OffPitchAfrica/1.0 (+https://offpitchafrica.com)' },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!r.ok) throw new Error(`upstream ${r.status}`);
  const buf = await r.arrayBuffer();
  if (buf.byteLength > MAX_BYTES) throw new Error('upstream too large');
  return JSON.parse(Buffer.from(buf).toString('utf8'));
}

function cleanTournament(raw) {
  const t = (raw && raw.tournament) || {};
  const matches = (Array.isArray(raw && raw.matches) ? raw.matches : []).slice(0, 300).map(m => {
    if (!m || typeof m !== 'object' || !MATCH_ID_RE.test(String(m.match_id || ''))) return null;
    const stage = txt(m.stage, 60);
    const gender = /^women\b/i.test(stage) ? 'Women' : /^men\b/i.test(stage) ? 'Men' : '';
    const hs = int(m.home_score, 99), as = int(m.away_score, 99);
    const out = {
      id: m.match_id,
      stage,
      round: txt(stage.split(/\s[–-]\s/).slice(1).join(' – ') || stage, 50),
      gender,
      group: txt(m.group_name, 40),
      home: txt(m.home_team, 60),
      away: txt(m.away_team, 60),
      date: /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/.test(String(m.date || '')) ? m.date : '',
      venue: txt(m.venue, 80),
      state: hs !== null && as !== null ? 'FT' : 'NS',
      home_score: hs,
      away_score: as
    };
    if (out.state !== 'FT' && m.live && typeof m.live === 'object') {
      const lh = int(m.live.home_score, 99), la = int(m.live.away_score, 99);
      if (lh !== null && la !== null) out.live = { home_score: lh, away_score: la, status: txt(m.live.status, 30) };
    }
    if (m.highlight && YT_RE.test(String(m.highlight.youtube_id || ''))) {
      out.highlight = { youtube_id: m.highlight.youtube_id, credit: txt(m.highlight.credit, 60) };
    }
    return out.home && out.away ? out : null;
  }).filter(Boolean);

  const tables = (Array.isArray(raw && raw.group_tables) ? raw.group_tables : []).slice(0, 20).map(g => ({
    group: txt(g && g.group, 40),
    rows: (Array.isArray(g && g.rows) ? g.rows : []).slice(0, 12).map(r => ({
      position: int(r.position, 99),
      team: txt(r.team, 60),
      played: int(r.played) ?? 0, won: int(r.won) ?? 0, drawn: int(r.drawn) ?? 0, lost: int(r.lost) ?? 0,
      goals_for: int(r.goals_for) ?? 0, goals_against: int(r.goals_against) ?? 0,
      goal_diff: sint(r.goal_diff), points: int(r.points) ?? 0
    })).filter(r => r.team)
  })).filter(g => g.group && g.rows.length);

  return {
    tournament: {
      id: TOURNAMENT,
      name: txt(t.name, 120) || 'FIH Youth Hockey5s World Cup 2026',
      start_date: /^\d{4}-\d{2}-\d{2}$/.test(String(t.start_date || '')) ? t.start_date : '',
      end_date: /^\d{4}-\d{2}-\d{2}$/.test(String(t.end_date || '')) ? t.end_date : '',
      venue: txt(t.venue, 100)
    },
    matches,
    tables,
    live_count: matches.filter(m => m.live).length,
    played: matches.filter(m => m.state === 'FT').length,
    fetched_at: new Date().toISOString()
  };
}

function cleanMatch(raw) {
  const d = raw && raw.details;
  if (!d || typeof d !== 'object') return { details: null };
  return {
    details: {
      status: txt(d.status, 30),
      is_final: d.is_final === true,
      periods: (Array.isArray(d.periods) ? d.periods : []).slice(0, 10).map(p => ({
        label: txt(p && p.label, 8), home: int(p && p.home, 99), away: int(p && p.away, 99)
      })).filter(p => p.label),
      events: (Array.isArray(d.events) ? d.events : []).slice(0, 80).map(e => (e && EVENT_KINDS.includes(e.kind) && (e.team === 'home' || e.team === 'away')) ? {
        kind: e.kind, team: e.team, player: txt(e.player, 60), bib: int(e.bib, 999),
        period: txt(e.period, 8), time: /^\d{2,3}:\d{2}$/.test(String(e.time || '')) ? e.time : ''
      } : null).filter(Boolean)
    }
  };
}

async function loadTournament(maxAgeMs) {
  if (memo.body && Date.now() - memo.at < maxAgeMs) return memo.body;
  try {
    const raw = await getJson(`/api/tournaments/${encodeURIComponent(TOURNAMENT)}`);
    memo = { at: Date.now(), body: cleanTournament(raw) };
    return memo.body;
  } catch (err) {
    console.error('hockey5s: tournament fetch failed:', err && err.message);
    if (memo.body) return { ...memo.body, stale: true };
    throw err;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const url = new URL(req.url || '/', 'https://offpitchafrica.com');
  const keys = [...url.searchParams.keys()];
  if (keys.some(k => k !== 'match') || url.searchParams.getAll('match').length > 1) {
    return res.status(400).json({ error: 'Bad request' });
  }
  const matchId = url.searchParams.get('match');

  try {
    if (matchId === null) {
      const body = await loadTournament(8000);
      // Short edge cache while games are live; longer otherwise.
      res.setHeader('Cache-Control', body.live_count > 0
        ? 'public, s-maxage=10, stale-while-revalidate=20'
        : 'public, s-maxage=30, stale-while-revalidate=60');
      return res.status(200).json(body);
    }

    if (!MATCH_ID_RE.test(matchId)) return res.status(400).json({ error: 'Bad request' });
    const t = await loadTournament(60000);
    const game = t.matches.find(m => m.id === matchId);
    if (!game) return res.status(404).json({ error: 'Game not found' });

    const ttl = game.live ? 10000 : 60000;
    const hit = matchMemo.get(matchId);
    let body;
    if (hit && Date.now() - hit.at < ttl) {
      body = hit.body;
    } else {
      try {
        body = cleanMatch(await getJson(`/api/tournaments/${encodeURIComponent(TOURNAMENT)}/match/${encodeURIComponent(matchId)}`));
        matchMemo.set(matchId, { at: Date.now(), body });
        if (matchMemo.size > 400) matchMemo.clear();
      } catch (err) {
        console.error('hockey5s: match fetch failed:', err && err.message);
        if (!hit) throw err;
        body = hit.body;
      }
    }
    res.setHeader('Cache-Control', game.live
      ? 'public, s-maxage=10, stale-while-revalidate=20'
      : 'public, s-maxage=60, stale-while-revalidate=120');
    return res.status(200).json({ id: matchId, ...body });
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ error: 'Live data is temporarily unavailable.' });
  }
}
