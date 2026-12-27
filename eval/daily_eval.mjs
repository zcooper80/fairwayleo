#!/usr/bin/env node
// FAIRWAY daily evaluation — read-only health, SEO, accessibility, and
// integrity checks. Zero dependencies (Node 20+ global fetch). Never writes to
// the site, never calls POST/PUT/DELETE, never calls /api/cron or mutating
// endpoints. It only GETs public routes and reads built HTML.
//
// Usage:
//   node eval/daily_eval.mjs                      # check live site (default base)
//   node eval/daily_eval.mjs --base https://...   # check a specific origin (e.g. a Vercel preview)
//   node eval/daily_eval.mjs --target local       # check ./dist built HTML instead of the network
//   node eval/daily_eval.mjs --json findings.json # also write findings as JSON
//
// Exit code is the number of FAILs (0 = clean), so CI and the daily task can gate on it.
//
// What it enforces maps 1:1 to CLAUDE.md:
//   §2 no-fabrication  -> DEMO-label integrity, data-endpoint reality
//   §1 scope boundary  -> "screening not Pc" language present on every risk surface
//   §3 house voice     -> no em dashes in copy (parentheses instead), no banned phrases
//   §5 SEO             -> title/description/h1/canonical/OG/structured-data/sitemap/robots
//   §4 accessibility   -> lang, skip-link, img alt, reduced-motion, theme toggle, color-not-alone hints

import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const DEFAULT_BASE = 'https://fairwayleo.com';
const ROUTES = ['/', '/console', '/map', '/about', '/methodology', '/donate'];
// Surfaces that present a risk reading must keep the scope boundary visible (§1).
const RISK_ROUTES = ['/', '/console', '/methodology'];
const DATA_GROUPS = ['stations']; // small group; never fetch the ~6MB active set in eval

const args = process.argv.slice(2);
const getArg = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const base = getArg('--base', DEFAULT_BASE).replace(/\/$/, '');
const target = getArg('--target', 'live'); // live | local
const jsonOut = getArg('--json', null);
// The Vercel adapter writes prerendered HTML to .vercel/output/static; a plain
// static build writes to dist. Auto-detect unless --dist is given.
const distDir = getArg(
  '--dist',
  existsSync('.vercel/output/static') ? '.vercel/output/static' : 'dist',
);

const findings = [];
const add = (level, check, route, detail) =>
  findings.push({ level, check, route, detail });
const PASS = (c, r, d) => add('PASS', c, r, d);
const WARN = (c, r, d) => add('WARN', c, r, d);
const FAIL = (c, r, d) => add('FAIL', c, r, d);

// ---- fetch helpers -----------------------------------------------------------
async function getLive(path) {
  const t0 = Date.now();
  try {
    const res = await fetch(base + path, {
      redirect: 'follow',
      headers: { 'user-agent': 'FAIRWAY-eval/1.0 (+read-only health check)' },
    });
    const body = await res.text();
    return { status: res.status, body, ms: Date.now() - t0, headers: res.headers };
  } catch (e) {
    return { status: 0, body: '', ms: Date.now() - t0, error: String(e) };
  }
}

async function getLocal(path) {
  // /api/* is a serverless function, not prerendered HTML — skip in local mode.
  if (path.startsWith('/api/')) return { status: 0, body: '', ms: 0, error: 'skipped (function)' };
  const clean = path.replace(/^\//, '').replace(/\/$/, '');
  const lastSeg = clean.split('/').pop() || '';
  const candidates =
    path === '/'
      ? ['index.html']
      : lastSeg.includes('.') // a real file like robots.txt or sitemap.xml
        ? [clean]
        : [`${clean}/index.html`, `${clean}.html`];
  for (const rel of candidates) {
    const file = join(distDir, rel);
    if (existsSync(file)) return { status: 200, body: await readFile(file, 'utf8'), ms: 0 };
  }
  return { status: 404, body: '', ms: 0 };
}

const get = target === 'local' ? getLocal : getLive;

// ---- tiny HTML inspectors (regex; no DOM dep) --------------------------------
const countTag = (html, tag) =>
  (html.match(new RegExp(`<${tag}[\\s>]`, 'gi')) || []).length;
const titleOf = (html) => (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.trim() || '';
const metaContent = (html, name, attr = 'name') => {
  const re = new RegExp(`<meta[^>]*${attr}=["']${name}["'][^>]*>`, 'i');
  const tag = (html.match(re) || [])[0] || '';
  return (tag.match(/content=["']([^"']*)["']/i) || [])[1] || '';
};
const hasLink = (html, rel) =>
  new RegExp(`<link[^>]*rel=["']${rel}["']`, 'i').test(html);

// ---- house-voice copy helpers (§3) ------------------------------------------
// The visible prose of a page, with scripts, styles, and markup stripped and the
// few entities that can hide a banned glyph decoded. SVG/JS strings never reach
// the reader as copy, so they are not scanned (avoids false positives from, e.g.,
// a minified chunk or a path command).
function visibleText(html) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&mdash;|&#8212;|&#x2014;/gi, '\u2014')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&');
}
// Phrases CLAUDE.md §3 bans outright. Kept to exact, unambiguous strings so the
// check never fights a legitimate sentence. En dashes (number ranges) are fine;
// only the em dash (U+2014) / horizontal bar (U+2015) are banned as copy.
const BANNED_PHRASES = [
  'at the intersection of',
  'ship the work',
  "let's build the future",
  'build the future',
];

// ---- per-route checks --------------------------------------------------------
async function checkRoute(path) {
  const r = await get(path);
  if (r.status !== 200) {
    FAIL('route-200', path, `status ${r.status}${r.error ? ' — ' + r.error : ''}`);
    return { path, title: '' };
  }
  PASS('route-200', path, target === 'live' ? `200 in ${r.ms}ms` : 'built HTML present');
  if (target === 'live' && r.ms > 3000) WARN('route-latency', path, `${r.ms}ms (slow)`);

  const html = r.body;

  // SEO: one h1
  const h1s = countTag(html, 'h1');
  if (h1s === 1) PASS('seo-h1', path, 'exactly one <h1>');
  else FAIL('seo-h1', path, `${h1s} <h1> elements (want 1)`);

  // SEO: title
  const title = titleOf(html);
  if (title.length >= 10) PASS('seo-title', path, `"${title.slice(0, 60)}"`);
  else FAIL('seo-title', path, `title too short or missing ("${title}")`);

  // SEO: meta description
  const desc = metaContent(html, 'description');
  if (desc.length >= 50) PASS('seo-description', path, `${desc.length} chars`);
  else FAIL('seo-description', path, `description too short or missing (${desc.length} chars)`);

  // SEO: canonical
  if (hasLink(html, 'canonical')) PASS('seo-canonical', path, 'present');
  else FAIL('seo-canonical', path, 'no <link rel="canonical">');

  // SEO: Open Graph
  const ogTitle = metaContent(html, 'og:title', 'property');
  const ogImg = metaContent(html, 'og:image', 'property');
  if (ogTitle && ogImg) PASS('seo-opengraph', path, 'og:title + og:image present');
  else WARN('seo-opengraph', path, `missing ${!ogTitle ? 'og:title ' : ''}${!ogImg ? 'og:image' : ''}`.trim());

  // A11y: html lang
  if (/<html[^>]*\blang=/i.test(html)) PASS('a11y-lang', path, 'html[lang] set');
  else FAIL('a11y-lang', path, 'no lang on <html>');

  // A11y: skip link
  if (/class=["'][^"']*skip-link/i.test(html) || /#main["'][^>]*>\s*skip/i.test(html))
    PASS('a11y-skip-link', path, 'skip link present');
  else WARN('a11y-skip-link', path, 'no skip-to-content link found');

  // A11y: images have alt
  const noAlt = (html.match(/<img\b[^>]*>/gi) || []).filter((t) => !/\balt=/i.test(t)).length;
  if (noAlt === 0) PASS('a11y-img-alt', path, 'all <img> have alt (or none present)');
  else FAIL('a11y-img-alt', path, `${noAlt} <img> without alt`);

  // §1 scope boundary on risk surfaces
  if (RISK_ROUTES.includes(path)) {
    const hasScope = /probability of collision/i.test(html) && /(does not|not a|screening)/i.test(html);
    if (hasScope) PASS('scope-boundary', path, 'screening-not-Pc boundary present');
    else FAIL('scope-boundary', path, 'risk surface is missing the screening-not-Pc scope statement (CLAUDE.md §1)');
  }

  // §2 DEMO-label integrity: a fabricated/placeholder *value* presented as real
  // must carry a visible DEMO label. We look only for placeholder data markers
  // (SAMPLE-A/B designators, an explicit data-demo attribute) — NOT BEM class
  // names like `demo__jaw`, which belong to the legitimately interactive,
  // user-driven CaliperDemo widget and are not fabricated readings.
  const looksSample = /SAMPLE-[AB]\b|\bdata-demo=/i.test(html);
  const hasDemoTag = /\bDEMO\b/.test(html);
  if (looksSample && !hasDemoTag)
    FAIL('demo-label', path, 'placeholder values present without a visible DEMO label (CLAUDE.md §2)');
  else if (looksSample) PASS('demo-label', path, 'placeholder values carry a DEMO label');

  // §3 house voice: no em dashes in copy (parentheses instead), and no banned
  // phrasings. Scanned over visible prose plus the title + meta description,
  // which are copy the reader sees in a tab and a search result.
  const copy = `${visibleText(html)} ${title} ${desc}`;
  const dashHit = /[\u2014\u2015]/.test(copy);
  if (!dashHit) PASS('voice-no-emdash', path, 'no em dashes in copy');
  else {
    const near = (copy.match(/.{0,24}[\u2014\u2015].{0,24}/) || [])[0] || '';
    FAIL('voice-no-emdash', path, `em dash in copy (use parentheses, CLAUDE.md §3): "…${near.trim()}…"`);
  }
  const lower = copy.toLowerCase();
  const banned = BANNED_PHRASES.filter((p) => lower.includes(p));
  if (banned.length === 0) PASS('voice-no-banned-phrase', path, 'no banned house-voice phrasing');
  else FAIL('voice-no-banned-phrase', path, `banned phrasing (CLAUDE.md §3): ${banned.join(', ')}`);

  return { path, title };
}

// ---- site-wide checks --------------------------------------------------------
async function checkSitewide(routeResults) {
  // unique titles
  const titles = routeResults.map((x) => x.title).filter(Boolean);
  const dupes = titles.filter((t, i) => titles.indexOf(t) !== i);
  if (dupes.length === 0) PASS('seo-unique-titles', 'site', `${titles.length} unique route titles`);
  else FAIL('seo-unique-titles', 'site', `duplicate titles: ${[...new Set(dupes)].join(' | ')}`);

  // robots.txt
  const robots = await get('/robots.txt');
  if (robots.status === 200 && /sitemap/i.test(robots.body)) PASS('seo-robots', 'site', 'robots.txt references a sitemap');
  else if (robots.status === 200) WARN('seo-robots', 'site', 'robots.txt present but no Sitemap line');
  else FAIL('seo-robots', 'site', `robots.txt status ${robots.status}`);

  // sitemap.xml
  const sm = await get('/sitemap.xml');
  if (sm.status === 200 && /<urlset|<sitemapindex/i.test(sm.body)) {
    const missing = ROUTES.filter((rt) => {
      const u = base + (rt === '/' ? '/' : rt);
      return !sm.body.includes(u) && !sm.body.includes(u.replace(/\/$/, ''));
    });
    if (missing.length === 0) PASS('seo-sitemap', 'site', 'sitemap lists all public routes');
    else WARN('seo-sitemap', 'site', `sitemap missing: ${missing.join(', ')}`);
  } else FAIL('seo-sitemap', 'site', `sitemap.xml status ${sm.status}`);

  // structured data on home
  const home = await get('/');
  if (/application\/ld\+json/i.test(home.body)) PASS('seo-structured-data', '/', 'ld+json present');
  else WARN('seo-structured-data', '/', 'no ld+json structured data on home');

  // theme toggle + reduced-motion (light/dark + a11y motion floor, §4)
  if (/theme-toggle|data-theme/i.test(home.body)) PASS('ui-theme-toggle', '/', 'theme toggle present');
  else WARN('ui-theme-toggle', '/', 'no theme toggle markup found');

  // data endpoint reality (§2) — live only
  if (target === 'live') {
    for (const g of DATA_GROUPS) {
      const d = await getLive(`/api/gp?group=${g}`);
      if (d.status === 200) {
        let ok = false;
        try { const j = JSON.parse(d.body); ok = Array.isArray(j) && j.length > 0 && 'NORAD_CAT_ID' in j[0]; } catch {}
        if (ok) PASS('data-endpoint', `/api/gp?group=${g}`, `live OMM data (${d.ms}ms)`);
        else WARN('data-endpoint', `/api/gp?group=${g}`, 'responded but body is not the expected OMM array');
      } else FAIL('data-endpoint', `/api/gp?group=${g}`, `status ${d.status} — console would fall back to DEMO data`);
    }
  }
}

// ---- reduced-motion floor (source-level, §4) ---------------------------------
async function checkSourceFloors() {
  // Only meaningful when run inside the repo. Confirms the reduced-motion guard exists.
  const css = ['src/styles/global.css', 'src/styles/tokens.css'];
  let found = false;
  for (const f of css) {
    if (existsSync(f) && /prefers-reduced-motion/i.test(await readFile(f, 'utf8'))) found = true;
  }
  if (found) PASS('a11y-reduced-motion', 'source', 'prefers-reduced-motion guard present in CSS');
  else WARN('a11y-reduced-motion', 'source', 'no prefers-reduced-motion rule found in styles (run from repo root)');
}

// ---- run ---------------------------------------------------------------------
const started = new Date().toISOString();
const routeResults = [];
for (const path of ROUTES) routeResults.push(await checkRoute(path));
await checkSitewide(routeResults);
if (existsSync('src/styles')) await checkSourceFloors();

const counts = findings.reduce((a, f) => ((a[f.level] = (a[f.level] || 0) + 1), a), {});
const fails = counts.FAIL || 0;

// ---- report ------------------------------------------------------------------
const icon = { PASS: 'ok  ', WARN: 'WARN', FAIL: 'FAIL' };
console.log(`\nFAIRWAY daily eval — ${target} — ${base}`);
console.log(`run ${started}\n`);
for (const f of findings) {
  if (f.level === 'PASS') continue; // keep the console focused on what needs attention
  console.log(`  [${icon[f.level]}] ${f.check} ${f.route}: ${f.detail}`);
}
console.log(`\n  PASS ${counts.PASS || 0}   WARN ${counts.WARN || 0}   FAIL ${fails}`);
console.log(fails === 0 ? '\n  verdict: clean\n' : `\n  verdict: ${fails} failure(s) need a fix\n`);

if (jsonOut) {
  const { writeFile } = await import('node:fs/promises');
  await writeFile(jsonOut, JSON.stringify({ started, base, target, counts, findings }, null, 2));
  console.log(`  findings written to ${jsonOut}\n`);
}

process.exit(Math.min(fails, 250));
