import type { APIRoute } from 'astro';
import { gzipSync } from 'node:zlib';

// Server-side proxy for CelesTrak GP data. CelesTrak does not send CORS headers,
// so the browser cannot fetch it directly; this same-origin endpoint fetches it
// server-side and caches the result at Vercel's edge (GP updates a few times a
// day), which also respects CelesTrak's bandwidth limits (DATA.md, ADR-010).
//
// The active set is ~6 MB of JSON, which is over Vercel's ~4.5 MB serverless
// response limit. We gzip the body (orbital data compresses to ~1 MB) so cold,
// uncached requests succeed reliably instead of failing and degrading to the
// labelled demo set (ADR-014).
export const prerender = false;

const ALLOWED = new Set(['active', 'stations', 'oneweb', 'planet', 'iridium-NEXT']);

export const GET: APIRoute = async ({ url }) => {
  const group = url.searchParams.get('group') ?? 'active';
  if (!ALLOWED.has(group)) {
    return new Response(JSON.stringify({ error: 'unknown group' }), {
      status: 400,
      headers: { 'content-type': 'application/json' },
    });
  }

  const target = `https://celestrak.org/NORAD/elements/gp.php?GROUP=${encodeURIComponent(group)}&FORMAT=JSON`;
  try {
    const res = await fetch(target, { headers: { accept: 'application/json' } });
    if (!res.ok) {
      return new Response(JSON.stringify({ error: 'upstream', status: res.status }), {
        status: 502,
        headers: { 'content-type': 'application/json' },
      });
    }
    const body = await res.text();
    // cache at the edge for 6 h, serve stale for a day while revalidating
    const cacheControl = 'public, s-maxage=21600, stale-while-revalidate=86400';

    // Stamp the moment this function actually pulled CelesTrak. Because this
    // header is cached at the edge alongside the body, a cache HIT carries the
    // ORIGINAL upstream fetch time, not the time the visitor loaded the page.
    // The client shows this so the "Retrieved" time reflects when the catalog
    // was really read from CelesTrak (it can be a cached copy a few hours old),
    // never an inflated "just now" (DATA.md provenance contract, §2).
    const retrievedAt = new Date().toISOString();

    // In production (Vercel) gzip to stay under the serverless response limit.
    // In dev, return plain JSON so the local dev server handles encoding cleanly.
    if (import.meta.env.PROD) {
      return new Response(gzipSync(body), {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'content-encoding': 'gzip',
          'vary': 'accept-encoding',
          'cache-control': cacheControl,
          'x-fairway-retrieved': retrievedAt,
        },
      });
    }
    return new Response(body, {
      status: 200,
      headers: {
        'content-type': 'application/json',
        'cache-control': cacheControl,
        'x-fairway-retrieved': retrievedAt,
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'fetch failed' }), {
      status: 502,
      headers: { 'content-type': 'application/json' },
    });
  }
};
