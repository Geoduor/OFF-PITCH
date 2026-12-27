// GET /blog/<post id> (rewritten here by vercel.json)
//
// Gives every on-site blog post its own page with the full text in the HTML.
// Posts used to open in an overlay at /blog#<id>. Google generally ignores
// everything after "#", and crawlers that don't run JavaScript saw no text at
// all, so no post could be found on its own.
//
// - The frame (head, header, footer, chat) comes from blog.html, so changes to the
//   site's header or footer reach these pages without touching this file.
// - Content comes only from data/blog.json and data/events.json, which the dashboard
//   edits. Every save is a new deployment, so the pages are always current.
// - Post text is escaped before anything else happens to it, and links must be https.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SITE, SLUG_RE, dateRange, hasPage, isoDate } from './_posts.js';

const read = file => readFileSync(join(process.cwd(), file), 'utf8');
const readList = file => {
  try {
    const list = JSON.parse(read(file));
    return Array.isArray(list) ? list : [];
  } catch (err) {
    console.error(`post: could not read ${file}`, err);
    return [];
  }
};

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ESCAPES[c]);
const jsonLd = data => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

function isHttps(url) {
  try { return new URL(url).protocol === 'https:'; } catch { return false; }
}

// Images are site files ("assets/img/…") or https URLs, as the dashboard enforces.
const imagePath = src => (isHttps(src) ? src : '/' + String(src || 'assets/img/logo.webp').replace(/^\/+/, ''));
function shareImage(src) {
  if (isHttps(src)) return src;
  // Some apps can't preview WebP, so use the .jpg next to the cover when there is one.
  const jpg = String(src || '').replace(/\.webp$/i, '.jpg');
  const best = jpg && existsSync(join(process.cwd(), jpg)) ? jpg : src;
  return SITE + imagePath(best);
}

// **bold**, and scorelines such as 6–5 that must not break across two lines.
const inline = text => esc(text)
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/\d{1,3} ?[–—-] ?\d{1,3}(?!\d)/g, '<span class="nowrap">$&</span>');

// One line per paragraph. "## " starts a heading and "- " a list item.
export function bodyToHtml(body) {
  const lines = (Array.isArray(body) ? body : [])
    .filter(line => typeof line === 'string')
    .flatMap(line => line.split('\n'))
    .map(line => line.trim())
    .filter(Boolean);
  const out = [];
  let items = [];
  const endList = () => {
    if (items.length) out.push(`<ul>${items.map(i => `<li>${inline(i)}</li>`).join('')}</ul>`);
    items = [];
  };
  for (const line of lines) {
    if (line.startsWith('- ')) { items.push(line.slice(2).trim()); continue; }
    endList();
    out.push(line.startsWith('## ') ? `<h2>${inline(line.slice(3).trim())}</h2>` : `<p>${inline(line)}</p>`);
  }
  endList();
  return out.join('\n');
}

// Event details for Google, when an event in data/events.json links to this post.
function eventData(post, url, events) {
  const event = events.find(e => e && e.active !== false && e.registerLink === url);
  const dates = event && dateRange(event.date);
  if (!dates || !event.venue) return null;
  const venue = event.venue.split(',').map(part => part.trim()).filter(Boolean); // "Stadium, Club, City"
  return {
    '@context': 'https://schema.org',
    '@type': 'SportsEvent',
    name: event.title,
    description: post.excerpt || undefined,
    startDate: dates.start,
    endDate: dates.end,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      name: venue[0],
      address: { '@type': 'PostalAddress', streetAddress: venue.slice(1, -1).join(', ') || venue[0], addressLocality: venue[venue.length - 1] }
    },
    image: [shareImage(post.image)],
    url
  };
}

function card(post) {
  const onSite = hasPage(post);
  if (!onSite && !isHttps(post.url)) return '';
  const link = onSite ? `href="/blog/${post.id}"` : `href="${esc(post.url)}" target="_blank" rel="noopener"`;
  return `<a class="article-card" ${link}>
        <div class="article-img"><img src="${esc(imagePath(post.image))}" alt="" loading="lazy"><span class="article-tag">${esc(post.date || 'Playbook')}</span></div>
        <div class="article-body"><h3>${esc(post.title)}</h3><span class="article-link">${onSite ? 'READ POST' : 'READ ON SUBSTACK'} →</span></div>
      </a>`;
}

function postMain(post, url, others) {
  const date = isoDate(post.date);
  const sources = (Array.isArray(post.links) ? post.links : []).filter(l => l && l.label && isHttps(l.url));
  if (isHttps(post.url)) sources.unshift({ label: 'Read this edition on Substack', url: post.url });
  const more = others.map(card).filter(Boolean).slice(0, 3);
  const share = `https://wa.me/?text=${encodeURIComponent(`${post.title} ${url}`)}`;
  return `<main>
  <article>
    <div class="post-head">
      <div class="post-wrap">
        <div class="breadcrumb"><a href="/">Home</a><span class="sep">/</span><a href="/blog">Blog</a></div>
        <h1>${esc(post.title)}</h1>
        ${post.excerpt ? `<p class="post-lede">${inline(post.excerpt)}</p>` : ''}
        <p class="post-meta">Off Pitch Africa${post.date ? ` · <time${date ? ` datetime="${date}"` : ''}>${esc(post.date)}</time>` : ''}</p>
      </div>
    </div>
    <div class="post-paper">
      <div class="post-wrap">
        ${post.image ? `<img class="post-cover" src="${esc(imagePath(post.image))}" alt="${esc(post.title)}" width="1600" height="1000" fetchpriority="high">` : ''}
        <div class="post-body">
${bodyToHtml(post.body)}
        </div>
        <p class="post-actions"><a class="btn btn-primary" href="${esc(share)}" target="_blank" rel="noopener">Share on WhatsApp</a><a class="btn btn-ghost on-light" href="/blog">All stories</a></p>
        ${sources.length ? `<div class="post-sources"><h2>Sources and links</h2><ul>${sources.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a></li>`).join('')}</ul></div>` : ''}
      </div>
    </div>
  </article>
  ${more.length ? `<section class="post-more"><div class="wrap"><h2>More from Off Pitch Africa</h2><div class="card-grid">${more.join('\n')}</div></div></section>` : ''}
  <section class="partner">
    <div class="wrap partner-grid">
      <div>
        <div class="eyebrow">SPORTS COVERAGE</div>
        <h2>Got a match or tournament to cover?</h2>
        <p>Off Pitch Africa covers sport from community level to continental tournaments: live commentary, analysis, team reels and interviews.</p>
      </div>
      <div class="partner-box">
        <h3>Tell us about your event</h3>
        <p>Reach out and let's discuss coverage, content, or a brand partnership built for your organization.</p>
        <a href="/contact" class="btn btn-primary" style="width:100%;justify-content:center;">Get In Touch →</a>
      </div>
    </div>
  </section>
</main>`;
}

export function renderPost(post, { posts, events }) {
  const url = `${SITE}/blog/${post.id}`;
  const title = `${post.title} — Off Pitch Africa`;
  const description = post.excerpt || `${post.title}, from Off Pitch Africa.`;
  const image = shareImage(post.image);
  const date = isoDate(post.date);
  const publisher = {
    '@type': 'Organization', name: 'Off Pitch Africa', url: `${SITE}/`,
    logo: { '@type': 'ImageObject', url: `${SITE}/assets/img/logo.webp` }
  };
  const head = [
    jsonLd({
      '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title, description,
      image: [image], datePublished: date || undefined, mainEntityOfPage: url, author: publisher, publisher
    }),
    jsonLd({
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [['Home', `${SITE}/`], ['Blog', `${SITE}/blog`], [post.title, url]]
        .map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item }))
    })
  ];
  const event = eventData(post, url, events);
  if (event) head.push(jsonLd(event));

  // Swap blog.html's own details for this post's. Replacer functions keep "$" in
  // titles from being read as a pattern.
  const meta = (attr, name, value) => [new RegExp(`(<meta ${attr}="${name}" content=")[^"]*`), value];
  let html = read('blog.html');
  for (const [pattern, value] of [
    [/(<title>)[^<]*/, title],
    [/(<link rel="canonical" href=")[^"]*/, url],
    meta('name', 'description', description),
    meta('property', 'og:type', 'article'),
    meta('property', 'og:title', post.title),
    meta('property', 'og:description', description),
    meta('property', 'og:url', url),
    meta('property', 'og:image', image),
    meta('name', 'twitter:title', post.title),
    meta('name', 'twitter:description', description),
    meta('name', 'twitter:image', image)
  ]) html = html.replace(pattern, (_, before) => before + esc(value));

  return html
    .replace(/<meta property="og:image:(?:width|height)"[^>]*>\n?/g, '') // blog.html's image size, not this one's
    .replace(/((?:src|href)=")(?=assets\/)/g, '$1/') // these pages live one folder down
    .replace('</head>', () => `<style>${read('assets/css/post.css')}</style>\n${head.join('\n')}\n</head>`)
    .replace(/<main>[\s\S]*<\/main>/, () => postMain(post, url, posts.filter(p => p && p.id !== post.id)));
}

export default function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).send('Method not allowed');
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const slug = req.query && req.query.slug;
  const posts = readList('data/blog.json');
  const post = typeof slug === 'string' && SLUG_RE.test(slug) ? posts.find(p => p && p.id === slug && hasPage(p)) : null;
  if (!post) {
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60');
    return res.status(404).send(read('404.html').replace(/((?:src|href)=")(?=assets\/)/g, '$1/'));
  }
  // The CDN copy is dropped on every deployment, so a dashboard save shows up at once.
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800');
  return res.status(200).send(renderPost(post, { posts, events: readList('data/events.json') }));
}
