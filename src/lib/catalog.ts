// catalog.ts — get orbital data, honestly and frugally (DATA.md, ADR-002/003).
//
// Order of preference:
//   1. A fresh cached copy (younger than MIN_REFRESH_MS) -> no network at all.
//   2. A live fetch from CelesTrak GP (OMM JSON), then cached.
//   3. The labelled synthetic fallback set, when offline or blocked.
//
// We never re-download more often than the source updates, and we never present
// the synthetic set as real (its provenance.synthetic flag drives a DEMO badge).

import type { Catalog, OmmRecord, Provenance } from './types';

/** Fleet (primary) groups an operator might screen. Small, real CelesTrak groups. */
export const FLEET_GROUPS: { id: string; label: string }[] = [
  { id: 'stations', label: 'Crewed + stations' },
  { id: 'oneweb', label: 'OneWeb' },
  { id: 'planet', label: 'Planet' },
  { id: 'iridium-NEXT', label: 'Iridium NEXT' },
  { id: 'active', label: 'Entire active set (heavy)' },
];

const MIN_REFRESH_MS = 6 * 60 * 60 * 1000; // GP data updates only a few times daily
const CACHE_NS = 'fairway-gp-v1';

// CelesTrak does not allow cross-origin fetches from the browser, so we never hit
// it directly. Both dev and prod go through the same-origin `/api/gp` endpoint,
// which fetches CelesTrak server-side and caches it (ADR-010, ADR-014). `astro dev`
// serves this endpoint locally, so dev and prod behave identically.
function url(group: string): string {
  return `/api/gp?group=${encodeURIComponent(group)}`;
}

interface CacheMeta { fetchedAt: string; count: number; url: string; }

function metaKey(group: string) { return `${CACHE_NS}:meta:${group}`; }

function readMeta(group: string): CacheMeta | null {
  try {
    const raw = localStorage.getItem(metaKey(group));
    return raw ? (JSON.parse(raw) as CacheMeta) : null;
  } catch { return null; }
}

async function readCached(group: string): Promise<OmmRecord[] | null> {
  try {
    const cache = await caches.open(CACHE_NS);
    const hit = await cache.match(url(group));
    if (!hit) return null;
    return (await hit.json()) as OmmRecord[];
  } catch { return null; }
}

async function writeCached(group: string, records: OmmRecord[], retrievedAt: string): Promise<void> {
  try {
    const cache = await caches.open(CACHE_NS);
    await cache.put(url(group), new Response(JSON.stringify(records), {
      headers: { 'content-type': 'application/json' },
    }));
    const meta: CacheMeta = { fetchedAt: retrievedAt, count: records.length, url: url(group) };
    localStorage.setItem(metaKey(group), JSON.stringify(meta));
  } catch { /* cache is best-effort; a failure here is not fatal */ }
}

async function loadSynthetic(): Promise<Catalog> {
  const res = await fetch('/data/demo-catalog.omm.json');
  const records = (await res.json()) as OmmRecord[];
  const provenance: Provenance = {
    source: 'Synthetic demo set (not real tracking data)',
    url: null,
    fetchedAt: new Date().toISOString(),
    count: records.length,
    synthetic: true,
  };
  return { records, provenance };
}

export interface LoadOptions {
  group?: string;          // CelesTrak GROUP, default "active"
  forceNetwork?: boolean;  // ignore the freshness window
}

/**
 * Load the catalog. Resolves to real CelesTrak data when reachable and fresh,
 * otherwise the labelled synthetic set. Never throws to the caller; failures
 * degrade to the demo set so the map always has something honest to show.
 */
export async function loadCatalog(opts: LoadOptions = {}): Promise<Catalog> {
  const group = opts.group ?? 'active';
  const meta = readMeta(group);
  const fresh = meta && Date.now() - new Date(meta.fetchedAt).getTime() < MIN_REFRESH_MS;

  if (fresh && !opts.forceNetwork) {
    const cached = await readCached(group);
    if (cached && cached.length) {
      return {
        records: cached,
        provenance: { source: `CelesTrak GP (${group})`, url: url(group), fetchedAt: meta!.fetchedAt, count: cached.length, synthetic: false },
      };
    }
  }

  try {
    const res = await fetch(url(group), { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error(`CelesTrak responded ${res.status}`);
    const records = (await res.json()) as OmmRecord[];
    if (!Array.isArray(records) || records.length === 0) throw new Error('empty catalog');
    // Prefer the server's stamp of when CelesTrak was actually read. The proxy
    // caches at the edge, so this response may be a copy pulled hours ago; the
    // header travels with it and keeps the shown retrieval time honest. Fall
    // back to now only when the header is absent (e.g. the dev server).
    const retrievedAt = res.headers.get('x-fairway-retrieved') ?? new Date().toISOString();
    await writeCached(group, records, retrievedAt);
    return {
      records,
      provenance: { source: `CelesTrak GP (${group})`, url: url(group), fetchedAt: retrievedAt, count: records.length, synthetic: false },
    };
  } catch {
    // offline or blocked: fall back to a slightly-stale cache if we have one,
    // otherwise the labelled synthetic set.
    const cached = await readCached(group);
    if (cached && cached.length && meta) {
      return {
        records: cached,
        provenance: { source: `CelesTrak GP (${group}, cached)`, url: url(group), fetchedAt: meta.fetchedAt, count: cached.length, synthetic: false },
      };
    }
    return loadSynthetic();
  }
}

/**
 * Resolve the fleet (primary objects) as indices into the loaded catalog.
 * On the synthetic set, the fleet is the DEMO-FLEET objects. On real data, fetch
 * the chosen group and match by NORAD id. Returns [] if the fleet can't be
 * resolved (the console then reports it honestly).
 */
export async function loadFleet(catalog: Catalog, group: string): Promise<number[]> {
  if (catalog.provenance.synthetic) {
    return catalog.records.map((r, i) => (r.OBJECT_NAME.startsWith('DEMO-FLEET') ? i : -1)).filter((i) => i >= 0);
  }
  const fleetCat = await loadCatalog({ group });
  if (fleetCat.provenance.synthetic) return []; // fleet fetch failed; do not guess
  const ids = new Set(fleetCat.records.map((r) => r.NORAD_CAT_ID));
  return catalog.records.map((r, i) => (ids.has(r.NORAD_CAT_ID) ? i : -1)).filter((i) => i >= 0);
}
