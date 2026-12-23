// GET /sitemap.xml (rewritten here by vercel.json)
//
// Lists the public pages plus every blog post that has its own page, so a post
// published from the dashboard reaches Google without anyone editing a file.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SITE, hasPage, isoDate } from './_posts.js';

const PAGES = ['/', '/events', '/about', '/gallery', '/merch', '/blog', '/contact'];

export function buildSitemap(posts) {
  const entries = posts.filter(hasPage).map(p => ({ path: `/blog/${p.id}`, lastmod: isoDate(p.date) }));
  const newest = entries.map(e => e.lastmod).filter(Boolean).sort().pop();
  const urls = [
    ...PAGES.map(path => ({ path, lastmod: path === '/blog' ? newest : null })),
    ...entries
  ];
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(u => `  <url><loc>${SITE}${u.path}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n') +
    '\n</urlset>\n';
}

export default function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).send('Method not allowed');
  }
  let posts = [];
  try {
    posts = JSON.parse(readFileSync(join(process.cwd(), 'data/blog.json'), 'utf8'));
  } catch (err) {
    console.error('sitemap: could not read data/blog.json', err); // still list the main pages
  }
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800');
  return res.status(200).send(buildSitemap(Array.isArray(posts) ? posts : []));
}
