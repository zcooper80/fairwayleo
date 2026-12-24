# eval/ — FAIRWAY daily evaluation

A read-only health, SEO, accessibility, and integrity harness. It is the first
step of the daily automated run: evaluate, then fix what failed.

## Run it

```bash
node eval/daily_eval.mjs                      # check the live site (fairwayleo.com)
node eval/daily_eval.mjs --base https://<preview>.vercel.app   # check a preview
node eval/daily_eval.mjs --target local       # check the local build (.vercel/output/static)
node eval/daily_eval.mjs --json findings.json # also write findings as JSON
```

Exit code = number of FAILs (0 = clean), so CI and the scheduled task can gate on it.

## What it checks (maps to CLAUDE.md)

- **§1 scope boundary** — every risk surface (`/`, `/console`, `/methodology`)
  states screening, not probability of collision.
- **§2 no-fabrication** — placeholder values (`SAMPLE-*`, `data-demo`) carry a
  visible `DEMO` label; the live `/api/gp` endpoint returns real OMM data.
- **§5 SEO** — one `<h1>`, a real `<title>` and meta description (unique per
  route), canonical link, Open Graph, `ld+json`, `robots.txt`, `sitemap.xml`.
- **§4 accessibility** — `html[lang]`, skip link, `img[alt]`, a theme toggle,
  and a `prefers-reduced-motion` guard in the CSS.

It never writes to the site and never calls a mutating endpoint. It only GETs
public routes and reads built HTML.

## Extending it

When a daily run finds a class of error the harness missed, add a check here in
the same change, so the next run catches it. Keep it zero-dependency (Node 20+).
