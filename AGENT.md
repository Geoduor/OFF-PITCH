# AGENT.md — Off Pitch Africa Website

Context file for any AI agent (or human developer) working on this codebase.
Read this before making changes — it exists so future edits stay consistent
with how this project is actually built, and so real content never gets
quietly replaced with invented content.

---

## 1. What this project is

A 9-file marketing website for **Off Pitch Africa**, a Kenyan sports media
and storytelling platform (podcast, sports coverage, digital content,
events, analysis, brand partnerships). Founded by **Bonphace Odhiambo
Otieno**. Plain HTML/CSS/JS — no framework, no build step, no bundler.
Deployed on **Vercel**, which also hosts two serverless functions.

7 main content pages (Home, Events, About [includes What We Do], Gallery
[includes Videos], Merch, Blog, Contact) plus 2 utility pages (Privacy
Policy, 404). Live at `https://offpitchafrica.com`.

**`services.html` and `videos.html` no longer exist as separate pages** —
merged into `about.html` and `gallery.html` respectively (client wanted a
shorter nav). Both old URLs 301-redirect to their merged destination via
`vercel.json`, so old links/bookmarks/social posts still work.

As of the most recent session: **PageSpeed Insights (mobile)** — Performance
93, Accessibility 100, Best Practices 100, SEO 100. See section 9 for the
optimization history if you're asked to push Performance further — most of
what's easy has been done; what's left involves real tradeoffs.

## 2. The single most important rule

**Never invent facts, numbers, testimonials, team members, post titles, or
stats for this client.** Every piece of content on this site — mission,
vision, values, service descriptions, contact info, social handles, photo
captions, video links — was sourced from one of:
- The client's company profile PDF
- Their live Linktree
- Direct fetches of their real Instagram/YouTube/Facebook/Substack/Spotify
- Photos the client uploaded directly
- URLs the client pasted directly (e.g. specific YouTube video links)

If new content is needed and no real source exists yet, **leave a clearly
labeled placeholder and ask the client for the real information** — the
same pattern already used for the Blog page's post list and the Home page's
stats strip. Do not fill gaps with plausible-sounding invented content, even
temporarily "to see how it looks."

---

## 3. File structure

```
/
├── index.html            Home — hero, live social slideshow, featured
│                          coverage cards, watch row, events/fixtures
│                          teaser, playbook CTA
├── events.html            Events & Fixtures — the full Fixtures & Results
│                          board (grouped by competition, then by day) plus
│                          our own one-off events like "Off The Pitch, On
│                          The Record". §9d has the details.
├── about.html             Mission, vision, founder, core values, PLUS
│                          "What We Do" (all 6 services + featured
│                          coverage badges) — merged into one page, one
│                          nav link. `services.html` no longer exists;
│                          301-redirects to this page via vercel.json.
├── gallery.html           Filterable hex-grid photo gallery, PLUS Videos
│                          (YouTube grid + Spotify podcast) — merged into
│                          one page, one nav link. `videos.html` no longer
│                          exists; 301-redirects to this page via vercel.json.
├── merch.html             Official merch — Hoodie, T-Shirt, Tank Top,
│                          Bucket Hat, real photos + prices, orders go via
│                          call/WhatsApp (no online checkout). §9e
├── blog.html              OffPitch Africa Playbook (Substack)
├── contact.html           Working contact form + all contact details
├── admin.html             Password-protected content dashboard (see §9a)
├── privacy.html           Privacy Policy (real data-flow disclosures)
├── 404.html               Branded error page (Vercel auto-serves this)
├── (sitemap.xml)          Built by api/sitemap.js: 7 main pages + every on-site post
├── robots.txt             Allows crawling, points to sitemap.xml —
│                           blocks admin.html and /api/ from indexing
├── package.json           Minimal — no dependencies at all
├── vercel.json            Global security headers (CSP, HSTS, etc.)
├── SECURITY.md            Full security posture — read before touching
│                          api/*.js or vercel.json
├── README.md              Setup/deployment instructions for the client
├── AGENT.md               This file
├── data/
│   ├── events.json         Upcoming events (Home page) — see §9a
│   ├── gallery.json         Gallery photos + captions
│   ├── blog.json            Individual blog post links (empty = none yet)
│   ├── videos.json          YouTube video IDs (Videos page)
│   └── live.json            Manual Facebook/Instagram/TikTok live toggle
├── assets/
│   ├── css/style.css       ONE shared stylesheet for all 9 public pages
│   ├── css/admin.css       Styles for admin.html only
│   ├── js/main.js          ONE shared script: nav, chat widget, contact
│   │                        form, gallery filter, live social feed,
│   │                        non-blocking font/CSS swap logic, and reading
│   │                        the /data/*.json files above (see §9a)
│   ├── js/admin.js         Admin dashboard behavior (login, item editor,
│   │                        client-side image compression, save/upload)
│   └── img/                Logo (png+webp), real client photos (webp,
│                            with .jpg kept only for OG/social-share tags),
│                            favicons/, uploads/ (dashboard-uploaded images)
└── api/
    ├── chat.js             AI chat assistant (calls Anthropic API)
    ├── social-feed.js      Live social media feed (YouTube/Instagram/
    │                        Facebook official APIs, not scraping)
    ├── admin.js            Admin dashboard backend — auth + commits
    │                        content changes to this repo via GitHub's API
    ├── ai-assist.js        AI content-assist for the dashboard (alt text,
    │                        category, blog excerpt suggestions), §9c
    └── live-status.js      Checks YouTube for an active live broadcast
                             (powers the live-stream banner on Home, §9b)
```

`data/fixtures.json` (Hockey5s Youth Africa Cup 2026 schedule/results, §9d)
lives alongside `data/events.json`, `data/gallery.json`, etc.

Every page is a **fully self-contained HTML file** — there's no templating
system or includes. The header, footer, and chat widget markup is
duplicated identically across all 9 files. **When changing shared UI (nav
links, footer columns, chat widget), you must edit all 9 HTML files
identically** — a script-based find/replace across all files at once is the
reliable way to do this without missing one.

### Important: critical CSS is ALSO duplicated (read this before touching header/nav/hero styles)

Every page's `<head>` contains an inlined, minified `<style>` block with
"critical" CSS (header, nav incl. mobile drawer, both hero types, buttons,
ticker, chat toggle button) — this renders above-the-fold content instantly
without waiting on a network request. The **full** stylesheet
(`assets/css/style.css`) then loads non-blocking via a `media="print"` →
JS-swap trick (handled in `main.js`, see section 6) and covers everything
else (About/Services/Gallery content, footer, forms, cards, etc.).

**This means header/nav/hero/button/ticker/chat-toggle styles now exist in
TWO places: the inline `<style>` block in every page's `<head>`, AND
`assets/css/style.css`.** If you change any of those specific rules, you
must update both, or the two will drift out of sync (the inline version
wins on first paint; the external one applies once it swaps in a moment
later, so a mismatch causes a visible flash/jump). This was a deliberate
tradeoff accepted by the client to push Performance from 77 to 92+ — don't
"simplify" it away without checking with the client first, since reverting
it will measurably hurt the Performance score again.

Google Fonts and the site's own stylesheet both use this same non-blocking
pattern with `id="gfonts-link"` and `id="site-css"` respectively — both get
swapped from `media="print"` to `media="all"` by an IIFE at the very top of
`main.js` that runs immediately (not inside `DOMContentLoaded`). **Every
page must include `<script src="assets/js/main.js">` for this to work** —
this was once forgotten on `404.html` and silently broke its fonts/CSS for
a while; don't repeat that mistake on any future new page.

---

## 4. Design system

All colors are CSS variables in `assets/css/style.css` **and** duplicated in
the inline critical CSS block (`:root` block appears in both places — see
section 3). Never hardcode a hex color for a surface/background — use the
variable so a future palette change only requires editing it in both spots.

```css
--pitch-red:#C8102E;        /* primary brand red */
--pitch-red-deep:#7A0C1E;   /* darker red for gradients */
--ink:#0B0B0D;               /* primary near-black background */
--navy:#171212;              /* secondary surface — warm near-black,
                                NOT blue-tinted (this was a real bug fixed
                                once already — don't reintroduce indigo) */
--studio-blue:#0E6BA8;       /* small accent only — matches the logo's mic */
--signal-teal:#4FD1D9;       /* small accent only — matches the logo's dot */
--chalk:#F4F1EC;              /* off-white text on dark backgrounds */
--paper:#FBFAF7;              /* light section background (Services) */
```

**Brand identity is black + red**, with blue/teal used only sparingly as
accents (they appear in the actual logo mark, so they're legitimate, but
should never become a dominant surface color).

Fonts: **Anton** (headings/display), **Space Mono** (eyebrows, labels,
badges, ticker), **Inter** (body text), loaded from Google Fonts with
**`font-display:optional`** (not `swap`) — a deliberate client choice: zero
layout shift from font-swapping, at the cost of occasionally showing a
fallback system font permanently on very slow connections. Don't change
this back to `swap` without checking with the client — they explicitly
chose `optional` after seeing the CLS tradeoff named in Lighthouse's
"Agentic Browsing" check.

**Contrast**: every text/background color pair on this site has been
verified against real WCAG contrast math (not eyeballed) — see section 9.
If you introduce a new text color, compute its contrast ratio before
shipping; this project has caught and fixed 4 real failures this way
already, most recently the WhatsApp pill (white text on bright green was
nearly unreadable — fixed by switching to dark text on that same green).

---

## 5. Real content reference (so it's never re-fabricated)

- **Founder**: Bonphace Odhiambo Otieno (also hosts the Off Pitch Podcast)
- **Phone**: +254 704 10 7373 · **Email**: offpitchafrica@gmail.com
- **Location**: Nairobi, Kenya
- **Instagram**: instagram.com/offpitchafrica
- **YouTube**: youtube.com/@offpitchAfrica (channel ID `UC9KSYu8ggh9TSEtn8PSYj1A`)
- **TikTok**: tiktok.com/@podcastoffpitch
- **X**: x.com/PodcastoffPitch
- **Facebook**: facebook.com/OffPitchAfrica
- **Spotify**: open.spotify.com/show/2E5mgDfKByqyDlk3zeuVN2
- **Substack**: offpitchafricaplaybook.substack.com ("OffPitch Africa
  delivers powerful, human-centered stories from athletes across the
  continent — from major arenas to emerging grassroots talent.")
- **6 services**: Off Pitch Podcast, Sports Coverage, Digital Content
  Creation, Events Organization, Sports Analysis, Brand Partnerships
- **4 core values**: Authenticity, Excellence, Community, Innovation
- **Real featured coverage**: AFCON Hockey (commentators), Kenya Hockey
  Union League (experts), Kenyatta University Annual KU Opens, MMA & Boxing
- **Partners**: YIDP, Nairobi County Hockey Association, Ikinai Media, Mombasa County
  Hockey Association, Mombasa Sports Club (MSC)
- **Events**: Off The Pitch, On The Record (Nairobi Edition recap, Aug 29, 2026;
  Mombasa Edition upcoming, Oct 8, 2026 at MSC Mombasa)
- **4 real YouTube video IDs** in use: `onYddyoXVA8`, `DPB-AwIypSI`,
  `plkNXmQ96tk`, `ikjlL1JYTzw` (client-provided, used on Home's Watch row
  and the Videos page; thumbnails pulled live from `img.youtube.com`)

All photos in `assets/img/` are real client photos (event coverage, the
founder/host, branded merchandise) — not stock imagery. Filenames describe
their real content (e.g. `trophy_handshake.webp`, `host_ku_gate.webp`).
Most are `.webp` now (converted for file-size savings); the matching `.jpg`
is kept alongside for Open Graph/Twitter Card meta tags specifically, since
some social-media link-preview crawlers are inconsistent with WebP — don't
delete the `.jpg` files even though pages no longer display them directly.

---

## 6. The two serverless functions

### `api/chat.js`
AI chat widget on every page. Calls the Anthropic API server-side (key
never touches the frontend). System prompt is grounded strictly in section
5's facts above — if you add new real facts to the site, add them to this
prompt too so the assistant stays accurate. Has CORS restriction, input
length limits, and a best-effort in-memory rate limiter (see SECURITY.md
for why it's "best-effort" and what the real production fix would be).
**Not functional yet** — returns errors until the client adds Anthropic
billing/credit (see section 10).

### `api/social-feed.js`
Live-fetches recent photos from YouTube/Instagram/Facebook's **official
APIs** (never scraping — this was a deliberate decision after discussing
ToS/reliability tradeoffs with the client) and feeds the Home page's hero
slideshow + Featured Coverage cards. Falls back silently to static content
if a platform isn't configured. The fetch itself is deliberately **deferred
until after the `window.load` event** (plus a 200ms buffer) in `main.js` —
this was a performance fix so it doesn't compete with critical resources
during initial page load. Requires env vars — none are set yet (client
paused mid-setup on Google Cloud's mandatory 2FA requirement for the
YouTube key; Instagram/Facebook need a Meta Developer app + tokens, not yet
started).

**Environment variables** (set in Vercel dashboard, never in code):
`ANTHROPIC_API_KEY`, `YOUTUBE_API_KEY`, `YOUTUBE_CHANNEL_ID` (optional),
`IG_ACCESS_TOKEN`, `FB_PAGE_ID`, `FB_PAGE_ACCESS_TOKEN`.

---

## 7. Deployment

Client deploys via Vercel CLI: `vercel --prod` from the project root after
any change. No CI/build pipeline — Vercel serves the static HTML/CSS/JS
directly and runs `api/*.js` as serverless functions. `package.json` has no
dependencies, so there's nothing to `npm install`.

`ALLOWED_ORIGINS` in both `api/chat.js` and `api/social-feed.js` is
hardcoded to `https://offpitchafrica.com` — **update this if the
client ever adds a custom domain**, or the API endpoints will reject
requests from the new domain. `SITE` in `api/_posts.js` (blog pages and
sitemap) and `robots.txt` also hardcode this domain and would need the same
update.

**Environment files**: `.env.example` (committed) documents every env var;
a local `.env` (gitignored — `.gitignore` covers `.env` and every `.env.*`
variant except `.env.example`) holds the real values and is auto-loaded by
`vercel dev` for local testing only. Vercel Functions never read `.env`
files in production — production values must be set in the Vercel dashboard
(or via `vercel env add`), never committed.

### Recurring workflow gotcha worth knowing up front
Files get generated/edited in an isolated sandbox, not directly in the
client's real project folder. **Every time a new binary asset (image,
favicon, etc.) is introduced, the client must manually download it and
place it in their actual local folder before redeploying** — code changes
alone aren't enough if they reference a file that doesn't exist locally yet.
This has caused "nothing changed" / "images are broken" confusion multiple
times in this project already (most recently with the WebP conversions).
When introducing any new binary file, explicitly tell the client the exact
target path and confirm they've added it before assuming a deploy will show
the change.

---

## 8. Security posture

Full detail in `SECURITY.md` — read it before touching `vercel.json` or
either file in `api/`. Summary: CSP + standard security headers globally,
CORS + rate limiting + input validation on both API endpoints, honeypot +
bot-speed-trap on the contact form, no database/SQL anywhere (so no SQLi
surface), no user auth system (so no session/CSRF surface in the classic
sense — protected the actual relevant thing instead, which is the API
endpoints and the accounts that operate the site).

**CSP note relevant to future changes**: `script-src` is `'self'` with no
`'unsafe-inline'` — this already caused one near-miss (an inline
`onload="..."` attribute for the font-swap trick would have been silently
blocked; the fix was moved into `main.js` instead, see section 3). Any
future inline event handler or `<script>` block will be silently blocked by
this CSP. `style-src` DOES allow `'unsafe-inline'` (needed for the many
inline `style=""` attributes throughout the HTML, and for the critical CSS
`<style>` blocks) — so inline styles are fine, inline scripts are not.

---

## 9. Performance/accessibility optimization history

Started at Performance 70 / Accessibility 95 (mobile, PageSpeed Insights)
and was pushed to **93 / 100** through several real, measured fixes (not
guesses) — useful precedent if asked to optimize further:

1. **WebP conversion** of all real photos (~34% smaller) + logo.png
   shrunk from 1129×1160/260KB down to 194×200/13KB (WebP) — it was being
   served at full source resolution while displayed at ~90px.
2. **Google Fonts + own stylesheet made non-blocking** via the
   `media="print"` → JS-swap trick (see section 3).
3. **Critical CSS inlined** per page — the single biggest win (77→92).
4. **`/api/social-feed` fetch deferred** until after `window.load`.
5. **Accessibility fixes**: found via real Lighthouse audit output, not
   guessed — 3 genuine WCAG contrast failures (stats note text, footer
   text, WhatsApp pill text) computed and fixed with verified ratios.
6. **`font-display:optional`** (see section 4) traded a small chance of
   fallback-font display for zero layout shift.

**Remaining gap to 100 Performance involves real tradeoffs, not easy
wins** — e.g. YouTube thumbnail cache headers (third-party, not fixable by
us), and serving different image sizes per viewport (would need real
responsive-image infrastructure). Don't promise the client an easy path to
100 without flagging these tradeoffs honestly, same as was done here.

---

## 9a. Admin dashboard (content management without code)

As of this session, `/admin.html` is a password-protected dashboard that
lets the client manage **Events, Fixtures, Gallery, Blog posts, and Videos**
without touching code. This changed how content flows through the site — read this
before editing any of `index.html`'s events section or `gallery.html`
(which now holds both the photo gallery AND the videos grid — they were
merged into one page, see §9f).

**Architecture**: the four JSON files in `/data` (`events.json`,
`gallery.json`, `blog.json`, `videos.json`) are now the real content source
for these sections — not the HTML. Each public page fetches its
corresponding JSON file client-side (see the new functions in `main.js`,
just above the social-feed code) and rebuilds the section from it. If the
fetch fails or the file is empty/missing, the **static HTML already in the
page** (marked `data-fallback="true"`) is left untouched — same fail-safe
pattern already used for the live social feed, applied consistently here.

**This means**: the static markup still sitting in `index.html` (events)
and `gallery.html` (both the hex-grid AND the media-row, since Videos now
lives on this page too) is not dead code — it's the fallback shown before
JS runs / if the fetch fails, so it must stay in sync with reality about as
much as before. But the **source of truth** for what's actually displayed
(once JS runs) is the JSON files.

**Writing** to those JSON files happens two ways:
1. Through `/admin.html` → `api/admin.js`, which authenticates (signed
   session cookie, password in `ADMIN_PASSWORD` env var) and commits changes
   straight to this GitHub repo via GitHub's REST API (`GITHUB_TOKEN` env
   var, scoped to Contents: Read/write only on this repo). Every save is a
   real commit — check git history if content ever needs to be traced back.
2. Through a future Claude session editing the JSON files directly (fine to
   do — they're just files, same no-fabrication rule applies to their
   content as everything else on this site).

**Image uploads** from the dashboard go through client-side canvas
compression (max 1200px, JPEG ~82% quality) before being committed to
`assets/img/uploads/` — so images landing there via the dashboard are
already web-optimized; don't assume they need the same WebP-conversion pass
as manually-added photos (though converting to WebP later is still fine).

**Full setup/usage instructions**: see README.md section 7 — includes exact
steps for the client to generate their GitHub token, password, and session
secret.

---

## 9b. Live stream banner

A banner (`#liveBanner` on `index.html`, populated by `main.js`) shows when
Off Pitch is broadcasting live — hidden the rest of the time. Two sources,
checked independently:

1. **YouTube** — auto-detected via `api/live-status.js`, which calls the
   YouTube Data API's `search.list` with `eventType=live`. Uses the same
   `YOUTUBE_API_KEY` / `YOUTUBE_CHANNEL_ID` env vars already documented for
   the (paused) social feed — no new setup needed once those are set. When
   live, the actual video is embedded directly on the page (real YouTube
   iframe player, not just a link).
   **Quota note**: this check is expensive (100 units/call against a
   10,000/day default quota), so the response is edge-cached for 15 minutes
   (`Cache-Control` in `live-status.js`) — this caps it around ~96 calls/day
   total *regardless of visitor count*, safely under quota. Don't shorten
   that cache window without requesting a quota increase from Google Cloud
   first, or the key will start failing silently once quota runs out.
2. **Facebook / Instagram / TikTok** — Meta doesn't offer a simple embed for
   live video, so this is a **manual toggle** in the admin dashboard's
   "Live" tab (`data/live.json`: `{active, platform, url, label}`). The
   client flips it on right before going live elsewhere, pastes the live
   post URL, and the banner shows a "Watch Live →" link-out button instead
   of an embed. They flip it off when done.

If YouTube live is detected, it takes priority over the manual toggle (an
embedded player is better than a link-out when both are technically
possible). If neither is active, the banner stays hidden — no fabricated
"upcoming" state, consistent with this project's no-fabrication rule.

---

## 9c. AI content-assist (admin dashboard)

Small "✨ Suggest" buttons next to certain fields in `admin.html`:
- **Gallery**: suggest alt text and a category (hockey/community/celebration)
  for an uploaded photo — vision call to Claude, describes only what's
  visible in the image, never invents names/events it can't see.
- **Blog**: suggest a short excerpt from just the post title (and nothing
  else it doesn't know) — the system prompt explicitly forbids inventing
  facts, quotes, or specifics not given to it.

**This never auto-saves.** A suggestion only fills the field in memory and
on screen — the section's existing **Save Changes** button is still the
only thing that commits anything, so human review is structural, not a
bolted-on checkbox. This matters for this project's no-fabrication rule:
AI-drafted text is a *draft*, always reviewed before it can reach the site.

**Backend**: `api/ai-assist.js` — reuses the same `ANTHROPIC_API_KEY` as
`api/chat.js` (same Claude Haiku model), and the same admin session cookie
as `api/admin.js` (the verify-session logic is duplicated rather than
shared, following this project's existing convention of self-contained
`/api` files). **Same billing dependency as the chat widget** — inactive
until `ANTHROPIC_API_KEY` has usable credit (see §10).

If asked to extend this to new fields, keep the same constraint: the model
must only describe/summarize what it's actually given (an image, a title) —
never invent event specifics, quotes, or claims. That's not a suggestion,
it's this project's core rule (§2) applied to AI-generated drafts too.

---

## 9d. Events & Fixtures page (`events.html`)

A dedicated page — not just a homepage section — because the client wants
it to grow: it holds the one-off **Events** list (e.g. "Off The Pitch, On
The Record") AND a **Fixtures & Results** board designed to hold more than
one competition at once. Right now that's just the **U18 Hockey5s Youth
Africa Cup**, 6–8 Aug 2026 at Sikh Union Nairobi Dashmesh Hockey Stadium
(Kenya, Ghana, Nigeria, South Africa, Uganda) — but the client has said
league fixtures/results are coming later, so the data model and rendering
already support multiple competitions side by side without a rebuild.

**Data**: `data/fixtures.json`, one flat array — each fixture has a
`competition` field (e.g. "Hockey5s Youth Africa Cup 2026"). `main.js`
groups rows by `competition` first, then by `date` within each, and renders
each competition as its own block with its own heading. **Adding a future
league is just adding more rows with a new `competition` value** — no code
changes needed, just new fixtures entered through the same admin panel.

Same architecture as Events/Gallery/Blog/Videos otherwise: no scraping, no
live sports API — Bonphace manually updates each match's score and status
(upcoming → live → final) in the "Fixtures & Results" admin panel after it
happens, then clicks Save Changes.

The full pre-tournament YAC schedule (20 matches) is already seeded in
`data/fixtures.json`, sourced from the African Hockey Federation's official
release via Mozzart Sport Kenya (31 Jul 2026). Medal-round matches (Sat 8
Aug) have `team1`/`team2` set to "TBD" since those teams are only decided
by the round-robin standings — fill them in once known.

**Homepage**: `index.html` no longer carries the full Fixtures/Events
content — just a compact teaser card (`.events-teaser-card`, near the top,
where the old sections used to be) linking to `events.html`. Keeps the
homepage light while the actual content lives in one place, not two
copies that could drift out of sync.

The static fallback on `events.html` (`data-fallback="true"`)
intentionally has **no scores** — only the real, unchanging schedule —
since a hardcoded score would go stale the moment the real one differs
and this project doesn't fabricate current-state facts (§2). If that
fallback is ever hit (JS/fetch failure), the live JSON-driven version is
what actually carries results day-to-day.

Once the YAC ends (after 8 Aug), this can either stay up as a historical
record (fill in all the real final scores first) or be archived once a new
competition is added — ask the client which they'd prefer rather than
assuming.

---

## 9e. Merch page (`merch.html`)

Static page, no admin panel (unlike Events/Gallery/Blog/Videos) — a
one-off product list. Real photos, cropped by AI from the client's
uploaded product-shot collages (each original had 2+ shots per image;
individual product images were cut out and converted to WebP for site
weight, matching this project's usual image-optimization standard).

**Four products confirmed and live**, in `assets/img/merch/`:
- **Hoodie** — Kshs 3,500 — `merch-hoodie-black.webp`, `merch-hoodie-white.webp`
- **T-Shirt** — Kshs 1,000 — `merch-tshirt-white.webp`, `merch-tshirt-black.webp`
  (also `merch-tshirt-white.jpg`, kept for the page's OG/social-share tag
  per this project's WebP+JPG convention, §5)
- **Tank Top** — Kshs 1,000 — `merch-tank-black.webp`, `merch-tank-white.webp`
- **Bucket Hat** — Kshs 1,000 — `merch-bucket-hat.webp`

**Deliberately left off** — don't add these without the client's explicit
go-ahead, since guessing on a real commercial listing risks a wrong
name/price pairing:
- A yellow/black mesh training vest the client sent — client said leave it
  out for now (not confirmed as a sellable product).
- A wristband the client sent — client wants to sell it but hasn't sent a
  price yet. Once they do: add a product card in `merch.html` (copy an
  existing `.merch-card` block) and crop/convert the wristband photo the
  same way (source collage: the one that also had the bucket hat).
- "Caps" (Kshs 1,000, on the client's original price list) — no photo was
  ever provided for this one. Ask the client for one before adding it.

No online checkout — orders go through the existing phone/WhatsApp number,
consistent with how this client actually does business (see §5). If the
client ever wants real e-commerce (cart, online payment), that's a much
bigger scope change — flag it as such rather than quietly building toward
it.

---

## 9f. Page merges: About+What We Do, Gallery+Videos

The client asked for a shorter nav. Two pairs of pages were merged into
one URL each — **content wasn't cut, just combined**:

- **`about.html`** now holds the original About content (mission, vision,
  founder, core values) followed directly by everything that used to be on
  `services.html` (the 6 services grid, featured coverage badges). One
  partner/CTA section at the end (kept the more specific brand-partnership
  copy from the old services page; dropped the more generic community CTA
  that used to close the About page, since having both back-to-back read
  as redundant).
- **`gallery.html`** now holds the photo hex-grid followed by everything
  that used to be on `videos.html` (YouTube grid + podcast blurb). One
  partner/CTA at the end (kept Gallery's "got footage?" CTA; the old
  Videos page's Spotify CTA was folded into the podcast blurb text
  instead, as an inline link, rather than a second full CTA block).

**`services.html` and `videos.html` are deleted from the repo.** Both URLs
301-redirect via `vercel.json` (`/services.html` → `/about.html`,
`/videos.html` → `/gallery.html`) so any existing bookmarks or social posts
linking to the old URLs still land somewhere correct instead of 404ing.

**Nothing changed under the hood for Gallery/Videos admin content** — the
`#hexGrid` and `#videosGrid` containers (and their JSON-backed rendering in
`main.js`, see §9a) work exactly the same, they're just two sections on one
page now instead of two separate pages. The admin dashboard's Gallery and
Videos panels are unaffected.

If a client ever asks for one of these to split back into its own page,
that's a straightforward reversal — the content sections themselves weren't
restructured, only their page grouping.

---

## 9g. Blog posts (full in-site posts, published from the dashboard)

The Blog panel in the admin dashboard now lets the client **publish full
posts directly on the site** — not just links out to Substack. Each post in
`data/blog.json` has:

- `title` (required)
- `date` (optional, free-text publish date such as "22 Dec 2026", shown on the card and page)
- `image` (optional cover image — same dashboard upload pipeline as Gallery,
  auto-compressed, committed to `assets/img/uploads/`)
- `excerpt` (optional short teaser shown on the card; the "✨ Suggest"
  excerpt draft still applies, see §9c)
- `body` (optional array of plain-text paragraphs — the full post text)
- `links` (optional array of `{label, url}` — sources, related reading,
  videos, etc.)
- `url` (optional — the Substack edition URL; shown as a
  "Read the full post on Substack" button when present)

Validation (in `api/admin.js`) requires at least one of `body` / `url` so a
post is always readable somewhere. The Blog page (`blog.html`, cards built in
`main.js`) links each card to where the post lives:

- **Posts with a `body`** have their own page at `/blog/<post id>`, rendered by
  `api/post.js` (rewrite in `vercel.json`) with the full text in the HTML, so
  Google and AI crawlers can read it. The page takes its head, header and
  footer from `blog.html`, inlines `assets/css/post.css`, and adds its own
  title, description, share image, `BlogPosting` data and, when an event in
  `data/events.json` has this post as its `registerLink`, `SportsEvent` data.
- **Posts with only a `url`** link straight to Substack.

Body text is one paragraph per line; a line starting with `## ` is a heading,
`- ` a list item, and `**words**` are bold. Everything is escaped first and
links must be https. For the share image, put a `.jpg` with the same name next
to a `.webp` cover (some apps can't preview WebP).

This replaced the overlay reader and its `/blog#<post id>` links on 23 Dec 2026:
Google generally ignores everything after `#`, so posts couldn't be found by
themselves. `main.js` still forwards old `#` links to the right page. Don't go
back to `#` addresses for content that should be found in search.

First on-site post (22 Dec 2026): `hockey5s-world-cup-2026`, Kenya's results
at the FIH Youth Hockey5s World Cup, Cairo, 9–12 Dec 2026. Sources: FIH match
records (tms.fih.ch/competitions/1958) and reports, the African Hockey
Federation's daily reports, and Mozzart Sport for the girls' scorers. The
cover (`assets/img/blog/hockey5s-world-cup-2026.webp`) is a typographic
graphic, not a photo.

Second on-site post (23 Dec 2026): `junior-africa-cup-2027-nairobi`, a guide to
the U21 Junior Africa Cup (Nairobi, 22–30 Jan 2027), also listed under "What's
Next" via `data/events.json`. It says fixtures, squads and results will be
added: update the post as they are published. Sources are listed on the page.

The two pre-existing Substack cross-posts in `data/blog.json` remain valid
under the new shape (`url`-only posts) and link straight to Substack —
nothing was invented for them. The no-fabrication rule
applies to dashboard-published posts exactly as it does everywhere else.

---

## 10. Known deferred/pending items

The client has explicitly chosen to defer these — don't build them
unprompted, but pick them back up if asked:

- **YouTube API key** — paused when Google Cloud demanded 2FA on the
  client's account; should be quick to finish once resumed.
- **Instagram/Facebook API credentials** for `social-feed.js` — needs a
  Meta Developer app + long-lived tokens; not yet started.
- **TikTok integration** for the social feed — agreed approach is
  oEmbed-per-URL (client pastes video links, same pattern as YouTube),
  not the full OAuth Display API (too much refresh-token maintenance
  overhead for this project's scale).
- **Anthropic billing** — chat assistant is built but returns errors until
  the client adds a payment method/credit at console.anthropic.com.
- **Formspree autoresponder** — a dashboard toggle (Workflow tab → Auto
  Response), not code; last known status was still pending confirmation
  from the client.
- **Upstash-based rate limiting** — current limiter is in-memory/best-effort;
  offered as the "real" production upgrade, not yet built.
- **Google reCAPTCHA v3** on the contact form — offered as a stronger
  spam-prevention layer beyond the current honeypot + bot-speed-trap.
- ~~**Individual Blog post links**~~ — **resolved**: the admin dashboard now
  publishes full posts (image, body text, links) straight onto the Blog
  page — see §9g. Substack remains a distribution channel, not the only
  place posts can be read.

---

---

## 11. Working conventions established in this project

- Prefer editing the shared `assets/css/style.css` / `assets/js/main.js`
  over inline styles/scripts when the change applies to more than one page
  — but remember the critical-CSS duplication from section 3 for
  header/nav/hero specifically.
- When adding a new page, copy the full header/footer/chat-widget block
  (including the critical `<style>` block and non-blocking stylesheet
  links) from an existing page exactly, then update: `<title>`, OG/Twitter
  meta tags, nav `active` class, breadcrumb text, and hero content — don't
  rebuild these from scratch, to avoid drift between pages.
- Always validate after edits: HTML tag-balance checks, `node --check` on
  any `.js` file, `json.load()`/`xml` parse on config files — this project
  has caught real bugs this way (the `backdrop-filter` containing-block bug
  that broke the mobile nav drawer; a missing `width:auto` that squished
  the footer logo after adding CLS-fix width/height attributes).
- When computing color contrast, do the actual WCAG math (relative
  luminance formula) rather than eyeballing it — this project's real
  accessibility fixes all came from computed ratios, and guessing wasted a
  full round-trip once (guessed the chat input label was the issue; the
  real failures were 3 unrelated contrast pairs).
- When something can't be verified as real (an image, a stat, a caption),
  say so explicitly to the client rather than silently proceeding — this
  has been the consistent pattern throughout the project and the client
  has responded well to it.
- Remember section 7's file-transfer gotcha — always tell the client
  exactly which new files need manual placement, and where.
