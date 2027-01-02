# FAIRWAY eval log

Dated entries, newest at top. Each daily run appends: the numbers before, what
changed, and what to watch next. A check that did not run is recorded as not run,
never as a pass.

---

## 2027-01-02 — Sat (data layer: true upstream retrieval time in provenance)

- Build: passes (runtime-rewrite emits nodejs22.x). Latest production deploy
  `dpl_BkTHf8Ev22GzSZHSScAZWyrGfSTJ` (commit 28cbbd2, #15) **READY** on the live
  HEAD. Live site updating normally.
- Live eval (`https://fairwayleo.com`): **77 PASS, 0 WARN, 0 FAIL — clean**
  (unchanged from 01-01). No FAILs to fix.
- Visual check RAN on the live site (the Vercel security checkpoint did not
  challenge the headless browser this run). All six routes at 390 and 1280,
  light and dark (24 combinations): home hero + caliper (DEMO Warning, scope
  line), console (control bar, sort caret, scope line, honest empty state,
  17,003 real objects, mobile hamburger), map globe (17,003 objects, CelesTrak
  GP active, provenance + legend + retrieval time), methodology/about/donate all
  clean. Zero horizontal overflow, zero page errors, zero vertical rule lines or
  AI-design tropes at every width/theme (checked programmatically too).
- Shipped (Sat rotation = data-layer robustness): the shown retrieval time is now
  the true upstream fetch, not the page-load time (ADR-029). `/api/gp` caches
  CelesTrak at the edge for 6 h (plus a day of stale-while-revalidate), but the
  client stamped `provenance.fetchedAt` with its own fetch time, so a cache hit
  read as "retrieved just now" — an inflated freshness claim on a risk surface
  (§2). The proxy now sets an `x-fairway-retrieved` header (the moment it really
  pulled CelesTrak) that is cached alongside the body; `catalog.ts` reads it for
  `provenance.fetchedAt` and the cache meta, falling back to now only when absent
  (dev server). Success body contract unchanged (no `/api/gp`/widget/embed
  break). One honest methodology sentence explains what the shown time means.
  Synthetic DEMO path untouched.
- Tested: build passes; dev endpoint returns the header with real data
  (`group=stations`, 18 records, ISS first, EPOCH 2027-01-02); a browser
  same-origin fetch reads the header value back exactly as `catalog.ts` does; the
  heavy `active` set that times out in the sandbox still degrades cleanly to the
  labelled synthetic set; local eval after the change **76/0/0** (the lone WARN
  is the sitemap check firing against a localhost base, not from this change).
  Vercel preview eval run before merge.
- Not run: nothing — build, live eval, and the live visual check all ran.
- Still watching: PR #8 (12-26 Saturday /api/gp shape-check + timeout) is open and
  conflicts with main — left for Zane (not opened by this run); its ADR-022 number
  also collides with the merged ADR-022. Node drift harmless (runtime-rewrite
  holds). Carryover cleanup candidate: the check-only `node:zlib` type error in
  gp.ts (add @types/node); build unaffected.

## 2027-01-01 — Fri (feature: shareable screening setup in the URL)

- Build: passes (runtime-rewrite emits nodejs22.x). Latest production deploy
  `dpl_FdsmRZQadjPGRcUMr5z5kQzpzDU9` (commit a986298, #14) **READY** on the live
  HEAD. Live site updating normally.
- Live eval (`https://fairwayleo.com`): **77 PASS, 0 WARN, 0 FAIL — clean**
  (unchanged from 12-31). No FAILs to fix.
- Visual check RAN on the live site (the Vercel security checkpoint did not
  challenge the headless browser this run). All six routes at 390 and 1280,
  light and dark: home hero + caliper (DEMO Warning, scope line), console
  (control bar, sort caret, scope line, honest empty state, mobile hamburger,
  17,018 real objects), map globe (17,018 objects, CelesTrak GP active,
  provenance + legend, flagged 11 / critical 0), methodology/about/donate all
  clean. Zero horizontal overflow, zero page errors, zero vertical rule lines or
  AI-design tropes at every width/theme (checked programmatically too).
- Shipped (Fri rotation = feature): shareable screening setup in the URL
  (ADR-028). The console now writes the four screening parameters (fleet,
  threshold km, screen km, window h) to the query string on every screen
  (`history.replaceState`) and reads them back on load: a shared link or bookmark
  pre-fills the controls and auto-runs the screen once the catalog is ready (the
  `screen` message queues behind `init`, so satrecs build first). Incoming values
  are validated — fleet must be a known group id, each number clamped to its
  input range (threshold 1–50, screen 5–100, window 1–72) — so a stale or
  hand-edited link cannot push the engine out of bounds. Added a "Copy link"
  button beside Export CSV (shown once a screen completes) that copies the URL
  and briefly confirms. Carries parameters only, never a sort/filter/hidden set,
  so no result can be suppressed by a link (§7 intact). Client-side only: no
  dependency, no API/data change, nothing stored, no screening/readings change
  (so no methodology copy change). Reversible.
- Tested: build passes; local `astro dev` browser run on real CelesTrak data — a
  shared link pre-filled and auto-screened (7 events, 17 primaries); bogus /
  out-of-range params clamped (fleet→stations default, threshold 999→50, screen
  abc→25, window −4→1); a manual Screen updated the URL; Copy link wrote the full
  URL to the clipboard and the button confirmed then restored; 0 page errors.
  Local eval after the change 76/0/0 (the single WARN is the sitemap check firing
  against a localhost base — the sitemap lists production URLs — not from this
  change). Vercel preview eval run before merge.
- Not run: nothing — build, live eval, and the live visual check all ran.
- Still watching: PR #8 (12-26 Saturday /api/gp hardening) is open and conflicts
  with main — left for Zane (not opened by this run). Node drift harmless
  (runtime-rewrite holds). Carryover cleanup candidate: the check-only
  `node:zlib` type error in gp.ts (add @types/node); build unaffected.

## 2026-12-31 — Thu (performance + code cleanup: Latin-only font subsets)

- Build: passes (runtime-rewrite emits nodejs22.x). Latest production deploy
  `dpl_9nqcU8TyLaxFykmovdJvugjvF9yk` (commit 39712d5, #13) **READY** on the live
  HEAD. Live site updating normally.
- Live eval (`https://fairwayleo.com`): **77 PASS, 0 WARN, 0 FAIL — clean**
  (unchanged from 12-30). No FAILs to fix.
- Visual check RAN. Live served all six routes at 390 (200, no overflow); the
  Vercel security checkpoint challenged the 1280 pass (datacenter IP), so desktop
  widths were captured on a local `astro dev` run on real data (17,026 objects).
  All six routes at 390 and 1280, light and dark: home hero + caliper (DEMO
  Warning, scope line), console (control bar, scope line, honest empty state,
  mobile hamburger), map globe (17,026 objects, CelesTrak GP active, provenance +
  legend, flagged 5 / critical 0), methodology/about/donate all clean. Zero
  overflow, zero page errors, zero vertical rule lines or AI-design tropes.
- Shipped (Thu rotation = performance + code cleanup): Latin-only font subsets
  (ADR-027). The `@fontsource` weight-level imports pulled every subset each
  family ships (Poppins: latin/latin-ext/devanagari; IBM Plex Mono:
  latin/latin-ext/cyrillic/cyrillic-ext/vietnamese), but the site renders only
  Latin. `Base.astro` now imports `latin-<weight>` + `latin-ext-<weight>` per
  weight (latin-ext kept as a safety net for extended-Latin catalog names),
  dropping the unused scripts. Emitted font files: **50 / 864 KB → 28 / 300 KB**
  (−564 KB, −65%); the critical CSS loses the dead `@font-face` rules. No type,
  weight, token, or copy change.
- Tested: build passes; local eval after the change **77/0/0 clean**; visual
  check confirmed Poppins display/body and IBM Plex Mono figures render
  identically (middle-dot title intact, no fallback/tofu). Vercel preview fetched
  and the eval run against it before merge.
- Not run: nothing — build, live eval, and the visual check all ran.
- Still watching: PR #8 (12-26 Saturday /api/gp hardening) is open and conflicts
  with main — left for Zane (not opened by this run). Node drift harmless
  (runtime-rewrite holds). Carryover cleanup candidate: the check-only
  `node:zlib` type error in gp.ts (add @types/node); build unaffected.

## 2026-12-30 — Wed (SEO + AEO: llms.txt)

- Build: passes (runtime-rewrite emits nodejs22.x). Latest production deploy
  `dpl_98owv4hRk3qfL1cyWwY6BCj3TZoT` (commit 66f3ee9, #12) **READY** on the live
  HEAD. Live site updating normally.
- Live eval (`https://fairwayleo.com`): **77 PASS, 0 WARN, 0 FAIL — clean**
  (unchanged from 12-28/12-29). No FAILs to fix.
- Visual check RAN on the live site (the Vercel security checkpoint did not
  challenge the headless browser this run). All six routes at 390 and 1280, light
  and dark: home hero + caliper (DEMO Warning, scope line), console (control bar,
  sort caret on Miss km, scope line, honest empty state, mobile hamburger +
  side-scroll queue), map globe (17,038 objects, provenance + legend, flagged 10 /
  critical 0), methodology, about, donate all clean. Zero horizontal overflow,
  zero console/page errors, zero vertical rule lines or left-bar callouts at every
  width/theme (checked programmatically too).
- Shipped (Wed rotation = SEO + AEO): `public/llms.txt` (ADR-026). The canonical
  AEO artifact was missing. The file leads with the §1 scope boundary (geometric
  miss distance + TCA, NOT probability of collision), states data provenance and
  the DEMO-label rule (§2), links every route, summarises the screening method,
  and ends with explicit correct/incorrect phrasings so an assistant quoting the
  site describes it honestly. House voice verified: 0 em dashes, 0 banned phrases.
  Static file, no dependency, no route/data change.
- Tested: build includes `llms.txt` in the static output; house-voice checks pass;
  local eval after the change **76/0/0 clean**. Vercel preview fetched to confirm
  `/llms.txt` serves 200 with real content before merge.
- Not run: nothing — build, live eval, and the live visual check all ran.
- Still watching: PR #8 (12-26 Saturday /api/gp hardening) is open and conflicts
  with main — left for Zane (not opened by this run). Node drift harmless
  (runtime-rewrite holds). Future SEO pass: per-route WebSite/Dataset JSON-LD.

## 2026-12-29 — Tue (accessibility depth: assertive critical alert)

- Build: passes (runtime-rewrite emits nodejs22.x). Latest production deploy
  `dpl_74p16pQJ1VKG4YsfFWvaewb2HA3h` (commit 29bb5eb, #11) **READY** on the live
  HEAD. Live site updating normally.
- Live eval (`https://fairwayleo.com`): **77 PASS, 0 WARN, 0 FAIL — clean**
  (unchanged from 12-28). No FAILs to fix.
- Visual check RAN at 390 and 1280, light and dark, all six routes. The live site
  was challenged by the Vercel security checkpoint again (headless/datacenter
  browser), so the check ran on a local `astro dev` serve on real data (17,019
  objects): home hero + caliper, console (scope line, sort caret, mobile
  hamburger + side-scroll), map globe (17,019 objects, provenance + legend),
  methodology, about, donate all clean. No vertical rules, no AI-design tropes,
  no overflow, no page errors.
- Shipped (Tue rotation = accessibility depth): assertive critical-alert live
  region on the console (ADR-025). A visually-hidden `role="alert"` +
  `aria-live="assertive"` region interrupts only when a screen surfaces critical
  events (miss at or below the active threshold, CLAUDE §7), naming the count and
  the closest pair; the polite bar status keeps the full summary. Clears then
  re-sets so repeat results re-announce; clears on no-criticals and on a new
  screen. Closes the Phase 3 "assertive escalation for new criticals" open item.
  Console-only, no data/API/screening change, nothing visual changed.
- Tested on live CelesTrak data (17,019 objects, 17-primary fleet): at 20 km
  threshold the region announced "27 critical close approaches ... Closest: ISS
  (ZARYA) versus JACKAL X-1L-002, miss 11.5 km." matching 27 critical rows; at
  1 km threshold (0 criticals) the channel cleared; 0 page errors. Local eval
  after the change: **76/0/0 clean.**
- Not run: nothing — build, live eval, and the (local) visual check all ran.
- Still watching: PR #8 (12-26 Saturday /api/gp hardening) is open and conflicts
  with main — left for Zane (not opened by this run). Node drift harmless
  (runtime-rewrite holds).

## 2026-12-28 — Mon (UI/UX polish: console sort indicators)

- Build: passes (runtime-rewrite emits nodejs22.x). Latest production deploy
  `dpl_84ZXMWVsT5dvfdMXUeB92FHog7z3` (commit 7f75f9c, #10) **READY** on the live
  HEAD. Live site updating normally.
- Live eval (`https://fairwayleo.com`): **77 PASS, 0 WARN, 0 FAIL — clean**
  (vs 76 on the Sunday local run; the live run adds the data-endpoint check). No
  FAILs to fix.
- Visual check RAN at 390 and 1280, light and dark, all six routes. The Vercel
  security checkpoint did not challenge the headless browser this run, so the
  live site was captured directly: home caliper, console (17,002 real objects),
  map globe (17,002 objects, provenance + legend), methodology, about, donate all
  clean. Mobile hamburger, scope line, DEMO labels present; no vertical rules, no
  AI-design tropes, no overflow.
- Shipped (Mon rotation = UI/UX polish): sort-direction indicator on the console
  queue headers (ADR-024). Active sort column is emphasised (bold, full-ink) with
  a CSS border-triangle caret (up=ascending, down=descending); every sortable
  `<th>` now carries `aria-sort`, updated per click and initialised to the default
  (miss distance, ascending). Console-only, no data/API/screening change, no glyph
  or rule line. Browser-tested on live data (17,002 objects, 19 events): caret
  renders, aria-sort cycles State/Miss/TCA/Rel correctly, 0 page errors. Local
  eval after the change: **76/0/0 clean.**
- Not run: nothing — build, live eval, and the live visual check all ran.
- Still watching: PR #8 (12-26 Saturday /api/gp hardening) is open and conflicts
  with main — left for Zane (not opened by this run). Node drift harmless
  (runtime-rewrite holds).

## 2026-12-27 — Sun (error-checking: house-voice copy checks)

- Build: passes (runtime-rewrite emits nodejs22.x). Production deploy
  `dpl_5k7i9WLD8cEMhfwf9iVPF61U468v` (commit 837a076, #9) **READY** on the live
  HEAD. Live site updating normally.
- Live eval (old checks, `https://fairwayleo.com`): **65 PASS, 0 WARN, 0 FAIL**
  before today's change.
- Visual check: live run **NOT RUN** — Vercel's security checkpoint (Code 21)
  challenges the proxied/datacenter headless browser, so it serves the challenge
  page, not the site. Ran a local check instead (astro dev, 17,004 real objects):
  all six routes clean at 390 and 1280, light and dark; caliper, mobile
  hamburger, scope line all good; no vertical rules; no overflow.
- Shipped (Sun rotation = extend the harness): two §3 house-voice checks,
  `voice-no-emdash` (fails on an em dash / horizontal bar in visible copy, title,
  or description) and `voice-no-banned-phrase` (the §3 banned phrasings), over a
  tag/script/style/SVG-stripped view with `&mdash;` decoded. ADR-023.
- The new check caught **4 real FAILs** on first run (all three page titles, the
  methodology + widget caliper labels, the OG image alt, the glossary definition,
  the five map placeholder cells all used em dashes). All fixed at root (titles +
  widget title → middle dot, OG alt → comma, glossary + caliper labels →
  parentheses). Local eval after the fix: **76/0/0 clean.**
- Not run: the live visual check (reason above). Everything else ran.
- Still watching: PR #8 (12-26 Saturday /api/gp hardening) is open and now
  conflicts with main — left for Zane (not opened by this run). Node drift
  harmless (runtime-rewrite holds).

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
