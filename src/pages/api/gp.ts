import type { APIRoute } from 'astro';

// Server-side proxy for CelesTrak GP data. CelesTrak does not send CORS headers,
// so the browser cannot fetch it directly; this same-origin endpoint fetches it
// server-side and caches the result at Vercel's edge (GP updates a few times a
// day), which also respects CelesTrak's bandwidth limits (DATA.md, ADR-010).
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
    return new Response(body, {
      status: 200,
      headers: {
        'content-type': 'application/json',
        // cache at the edge for 6 h, serve stale for a day while revalidating
        'cache-control': 'public, s-maxage=21600, stale-while-revalidate=86400',
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'fetch failed' }), {
      status: 502,
      headers: { 'content-type': 'application/json' },
    });
  }
};
