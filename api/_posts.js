// Shared helpers for the blog pages (api/post.js) and the sitemap (api/sitemap.js).
// The leading underscore keeps Vercel from turning this file into an endpoint.

export const SITE = 'https://offpitchafrica.com';
export const SLUG_RE = /^[A-Za-z0-9_-]{1,100}$/;

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const monthIndex = name => MONTHS.indexOf(String(name).slice(0, 3).toLowerCase());
const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// Dates are typed by hand in the dashboard ("22 Dec 2026", "Thursday, 8th October 2026").
// Returns YYYY-MM-DD, or null when there is no full date in the text.
export function isoDate(text) {
  const m = /(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\s+(\d{4})/.exec(text || '');
  const month = m ? monthIndex(m[2]) : -1;
  return month < 0 ? null : iso(m[3], month, m[1]);
}

// "Friday 22 – Saturday 30 January 2027" -> { start: '2027-01-22', end: '2027-01-30' }
export function dateRange(text) {
  const [first, last] = String(text || '').split(/\s*[–—]\s*|\s+-\s+/);
  const end = isoDate(last || first);
  if (!end) return null;
  if (!last) return { start: end, end };
  // The first half often leaves out the month and year it shares with the second.
  const m = /(\d{1,2})(?:st|nd|rd|th)?(?:\s+([A-Za-z]{3,9}))?/.exec(first);
  if (isoDate(first) || !m) return { start: isoDate(first) || end, end };
  const [year, endMonth] = end.split('-').map(Number);
  const month = m[2] && monthIndex(m[2]) >= 0 ? monthIndex(m[2]) : endMonth - 1;
  return { start: iso(month > endMonth - 1 ? year - 1 : year, month, m[1]), end };
}

// A post gets its own page only when its full text is on the site. Substack
// cross-posts (a url and no body) link straight to Substack instead.
export function hasPage(post) {
  return Boolean(post && post.title) && typeof post.id === 'string' && SLUG_RE.test(post.id) &&
    Array.isArray(post.body) && post.body.some(line => typeof line === 'string' && line.trim());
}
