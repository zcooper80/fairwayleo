# DATA.md — Data layer

All sources are public. The instrument respects the resources it depends on (cache-first), and it states its own limits honestly.

## Primary source: CelesTrak (nonprofit, public)

CelesTrak is a 501(c)(3) providing free public General Perturbations (GP) orbital data and the SOCRATES conjunction-assessment service.

### GP / OMM data (our runtime input)
- Endpoint family: `https://celestrak.org/NORAD/elements/gp.php`
- Query by `GROUP` (e.g. `active`, or a named constellation), `CATNR`, `INTDES`, or `NAME`.
- **Use `FORMAT=JSON` (OMM), not the TLE format.** See ADR-001: 5-digit catalog numbers run out around 2026-07-12, after which 6-digit numbers (100000+) break TLE. OMM/JSON survives this.
- Store the element epoch with every record; show it as provenance in the UI.

### SOCRATES (validation reference, not a runtime dependency)
- SOCRATES screens active payloads against the full public catalog three times daily over a 7-day forward window. A recent run considered roughly 14,000 primaries against ~30,000 secondaries, producing on the order of 100,000+ flagged conjunctions at a 5 km threshold.
- We do NOT scrape it live (its page format can change, and live scraping wastes the commons' bandwidth). We use it to sanity-check our own client-side screening during Phase 2, then periodically.
- If our screening diverges materially from SOCRATES, surface it — do not hide it (CLAUDE.md §7).

### Resource discipline (required)
CelesTrak enforces bandwidth limits (throttling above ~100 MB/day per IP) and asks users not to re-download data more often than it updates. GP data refreshes only a few times daily.
- Cache with ETag / Last-Modified; never re-fetch unchanged data.
- For dev, work against a small named GROUP, not the full `active` set.
- This frugality is on-brand: a stewardship product that respects a shared resource.

## Propagation & screening (we own this)
- `satellite.js` (SGP4) runs in a Web Worker. CelesTrak itself is moving toward validated SGP4 in JavaScript for client-side runs, so this is the supported direction.
- Screen: propagate primaries vs catalog over the forward window, coarse-sieve, then fine-search for minima. Output per conjunction: miss distance, TCA, relative velocity, both objects' identity + epoch.

## Scope boundary (state it in the UI, permanently)
- We compute **geometric miss distance and TCA**. We do **not** compute probability of collision (Pc).
- Rigorous Pc requires orbital **covariance** data, which is not publicly available. Showing a Pc from public data alone would be false precision (violates CLAUDE.md §2).
- Frame outputs as **screening / triage**, the same job SOCRATES describes for itself: advance notice so a human can plan, not an automated go/no-go.

## Optional enhancements (only if they add real utility, all cited)
- **Space-Track.org** — government portal with richer data behind registration. Optional, user supplies their own credentials. Never a core dependency; never gate the public tool behind it.
- **NASA open APIs** (`api.nasa.gov`) — e.g. space-weather feeds for context. Use only if genuinely useful; cite.
- **Deep Space Network Now** — public live feed of which antennas are talking to which spacecraft. Candidate for ambient/educational flavor on the public pages, clearly attributed.

## Provenance contract
Every value that reaches the UI carries: source, fetch timestamp, and the epoch of the elements it derives from. No value renders without it. Demo/offline data is labeled `DEMO` in the DOM, never silently substituted for real data.
