// Off Pitch Africa — YouTube live-status check.
//
// Returns whether the channel currently has an active live broadcast, and
// if so, the video ID to embed. Uses the same env vars already documented
// in AGENT.md for the (paused) social feed:
//   YOUTUBE_API_KEY, YOUTUBE_CHANNEL_ID
//
// IMPORTANT — API quota: YouTube's search.list endpoint (the only way to
// check "is this channel live right now") costs 100 quota units per call,
// against a default free quota of 10,000 units/day — so only ~100 calls/day
// are available by default. This endpoint's response is cached at the edge
// for 15 minutes (Cache-Control below) so that ALL visitors share the same
// check, regardless of how many people have the site open — worst case
// ~96 calls/day, safely under the default quota. Don't lower the cache
// duration without requesting a quota increase from Google Cloud first,
// or the key will start failing once quota is exhausted.
//
// If YOUTUBE_API_KEY isn't set yet (it isn't, as of this session — see
// AGENT.md §10, still paused on Google Cloud's 2FA requirement), this
// endpoint returns { live: false } instead of erroring, so the site just
// behaves as if nothing is live. No visible breakage either way.

// SECURITY: the edge cache is keyed on the full URL, so `?x=1`, `?x=2`, ...
// would each miss the cache and spend 100 quota units. Reject any query
// string, and keep a per-instance copy of the last answer as a second guard.
const MEMO_TTL_MS = 15 * 60 * 1000;
let memo = { at: 0, body: null };
function send(res, body) {
  memo = { at: Date.now(), body };
  res.status(200).json(body);
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  if (req.url && req.url.includes('?')) {
    res.status(400).json({ error: 'Bad request' });
    return;
  }
  res.setHeader('Cache-Control', 'public, max-age=900, stale-while-revalidate=300');

  const apiKey = process.env.YOUTUBE_API_KEY;
  const channelId = process.env.YOUTUBE_CHANNEL_ID || 'UC9KSYu8ggh9TSEtn8PSYj1A';

  if (!apiKey) {
    res.status(200).json({ live: false });
    return;
  }

  if (memo.body && Date.now() - memo.at < MEMO_TTL_MS) {
    res.status(200).json(memo.body);
    return;
  }

  try {
    const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${encodeURIComponent(channelId)}&eventType=live&type=video&key=${encodeURIComponent(apiKey)}`;
    const ytRes = await fetch(url);
    if (!ytRes.ok) {
      send(res, { live: false });
      return;
    }
    const data = await ytRes.json();
    const item = Array.isArray(data.items) ? data.items[0] : null;
    if (item && item.id && item.id.videoId) {
      send(res, {
        live: true,
        videoId: item.id.videoId,
        title: item.snippet && item.snippet.title ? item.snippet.title : 'Live now'
      });
    } else {
      send(res, { live: false });
    }
  } catch (err) {
    console.error('live-status check failed:', err);
    send(res, { live: false });
  }
}
