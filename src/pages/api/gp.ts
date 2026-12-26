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

// How long we wait on CelesTrak before giving up. A hung upstream must not hold
// the serverless function open to its own timeout; failing fast returns a 502 so
// the client falls back to its cache or the labelled synthetic set quickly.
const UPSTREAM_TIMEOUT_MS = 12000;

// CelesTrak sometimes answers 200 with a plain-text notice ("Invalid query",
// a rate-limit message) or an HTML page instead of GP data. Forwarding that as a
// 200 would poison the 6 h edge cache and silently degrade every visitor to the
// DEMO set for hours (ADR-018, CLAUDE §2). So we shape-check the body before
// trusting it: it must be a non-empty JSON array whose first record carries the
// GP fields we rely on (a catalog id and an epoch). Anything else is treated as
// an upstream failure, returned as a 502 that is never cached.
export function isValidGpBody(body: string): boolean {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return false;
  }
  if (!Array.isArray(parsed) || parsed.length === 0) return false;
  const first = parsed[0] as Record<string, unknown> | null;
  if (!first || typeof first !== 'object') return false;
  const id = first.NORAD_CAT_ID;
  const epoch = first.EPOCH;
  const idOk = typeof id === 'number' || typeof id === 'string';
  return idOk && typeof epoch === 'string' && epoch.length > 0;
}

export const GET: APIRoute = async ({ url }) => {
  const group = url.searchParams.get('group') ?? 'active';
  if (!ALLOWED.has(group)) {
    return new Response(JSON.stringify({ error: 'unknown group' }), {
      status: 400,
      headers: { 'content-type': 'application/json' },
    });
  }

  const target = `https://celestrak.org/NORAD/elements/gp.php?GROUP=${encodeURIComponent(group)}&FORMAT=JSON`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const res = await fetch(target, {
      headers: { accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      return new Response(JSON.stringify({ error: 'upstream', status: res.status }), {
        status: 502,
        headers: { 'content-type': 'application/json' },
      });
    }
    const body = await res.text();

    // A 200 with a non-GP body (rate-limit notice, HTML, empty array) must not be
    // cached or forwarded as real data. Treat it as an upstream failure.
    if (!isValidGpBody(body)) {
      return new Response(JSON.stringify({ error: 'upstream returned non-GP data' }), {
        status: 502,
        headers: { 'content-type': 'application/json' },
      });
    }

    // cache at the edge for 6 h, serve stale for a day while revalidating
    const cacheControl = 'public, s-maxage=21600, stale-while-revalidate=86400';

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
        },
      });
    }
    return new Response(body, {
      status: 200,
      headers: { 'content-type': 'application/json', 'cache-control': cacheControl },
    });
  } catch {
    // network error or the upstream timeout fired: fail to a 502 (never cached),
    // and the client degrades to its cache or the labelled synthetic set.
    return new Response(JSON.stringify({ error: 'fetch failed' }), {
      status: 502,
      headers: { 'content-type': 'application/json' },
    });
  } finally {
    clearTimeout(timer);
  }
};
