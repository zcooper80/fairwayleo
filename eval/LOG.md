# FAIRWAY eval log

Dated entries, newest at top. Each daily run appends: the numbers before, what
changed, and what to watch next. A check that did not run is recorded as not run,
never as a pass.

---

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
