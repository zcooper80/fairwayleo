# FAIRWAY eval log

Dated entries, newest at top. Each daily run appends: the numbers before, what
changed, and what to watch next. A check that did not run is recorded as not run,
never as a pass.

---

## 2026-12-26 — Sat (data-layer robustness: harden /api/gp)

- Build: passes. Production deploy `dpl_52YqdvUqQMsS9MBCDb63jmvS4WvB` (commit
  cf37d67, CSV export #7) **READY** and matching main — live site is current.
- Live eval (`https://fairwayleo.com`): **65 PASS, 0 WARN, 0 FAIL — clean**
  (flat vs the 12-25 entry, same harness). No FAILs to fix.
- Visual check ran at 390px and 1280px, light and dark, all six routes (24
  captures). Clean: real data (17,001 objects, retrieved 12-26), globe renders a
  flagged approach, mobile hamburger works, scope lines present, DEMO caliper
  labelled, no vertical rules or AI-design tropes, no console errors anywhere.
- Shipped (Sat rotation = data-layer robustness): hardened the `/api/gp`
  CelesTrak proxy (ADR-022). Shape-checks the upstream body before trusting a 200
  (`isValidGpBody`) and bounds the fetch with a 12 s timeout. A bad-but-200
  upstream (rate-limit text, "Invalid query", HTML) now returns a 502 that is
  never edge-cached, instead of being cached for 6 h and degrading every visitor
  to DEMO. Success contract unchanged (no API/embed break). Added one honest
  methodology sentence about the DEMO fallback.
- Tested: isValidGpBody across 12 cases (all pass), build passes, dev-server
  smoke test returned 17 real station records and 400 on an unknown group, local
  eval 64/0/0 clean, preview eval clean (see PR).
- Not run: nothing material — build, live eval, visual check, unit test, and a
  dev-server endpoint smoke test all ran.
- Still watching: Node drift (harmless, runtime-rewrite step holds); the
  pre-existing `node:zlib` check-only type error in gp.ts (build unaffected).

## 2026-12-25 — Fri (feature: console CSV export)

- Build: passes. Production deploy `dpl_CLoc2U6agwxyX4M7NKKGDvkppmYY` (commit
  b102f2d) **READY** — live site is updating normally.
- Live eval (`https://fairwayleo.com`): **65 PASS, 0 WARN, 0 FAIL — clean**
  (12-24 baseline was 56 PASS; same harness, more checks passing). No FAILs to
  fix.
- Visual check ran at 390px and 1280px, light and dark, all six routes. Clean:
  globe renders real data (17,004 objects, retrieved 12-25), no vertical rules,
  no AI-design tropes.
- Shipped (Fri rotation = feature): "Export CSV" on `/console`. Downloads the
  current screening results with a commented provenance + scope header block
  (screening-not-Pc line, source/URL/retrieval time, DEMO marker when synthetic,
  screening params) then one row per event. Client-side Blob, no dependency, no
  API change, nothing stored. ADR-021. Local eval after the change: 64/0/0 clean.
- Not run: nothing — build, live eval, visual check, and a browser download test
  all ran.
- Still watching: Node drift (harmless, runtime-rewrite step holds); the
  pre-existing `node:zlib` check-only type error in gp.ts (build unaffected).

## 2026-12-24 — baseline

- Harness added (`eval/daily_eval.mjs`): read-only checks for route health, SEO
  (title/description/h1/canonical/OG/structured-data/sitemap/robots), the live
  data endpoint, scope-boundary presence on risk surfaces, DEMO-label integrity,
  and accessibility floors (lang, skip link, img alt, reduced-motion).
- Live (`https://fairwayleo.com`): **56 PASS, 0 WARN, 0 FAIL — clean.**
- Local build (`.vercel/output/static`): **55 PASS, 0 WARN, 0 FAIL — clean.**
  (Local run skips the one live-only data-endpoint check.)
- Production deploy `dpl_7sJPbW9viny3Z1P5aqSfNbVR1Cou` is READY; last commit on
  `main` was the caliper widget + methodology demo (ADR-019).
- Node drift noted (not fixed): Vercel project is 24.x, `package.json` engines is
  20.x, adapter warns it falls back to 18 for the function. Candidate for a future
  low-risk alignment, not a FAIL.
- Next to watch: first automated daily run; whether `/api/gp` cold-start latency
  ever pushes a route past the 3s WARN threshold.
