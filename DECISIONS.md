# DECISIONS.md — Architecture Decision Record

Append-only. One entry per decision. Status: `ACCEPTED` / `SUPERSEDED` / `REJECTED` / `OPEN`.
Format: Context (why this came up) → Decision → Consequence (what it costs / unlocks).

---

### ADR-020 — Daily automated evaluation + fix loop  ·  ACCEPTED
**Context.** FAIRWAY is live and is Zane's portfolio case study, but nothing watched it after launch. Zane asked (2026-12-24) for daily auto-evaluation, fixes, and improvements that keep it always functional and keep improving the UI/UX and features.
**Decision.** A read-only harness (`eval/daily_eval.mjs`, zero-dependency Node) checks route health, SEO, the live data endpoint, §1 scope-boundary presence, §2 DEMO-label integrity, and §4 accessibility floors (live + local modes; exit code = FAIL count). A daily cloud-only scheduled task ("FairwayLEO daily evaluation", 4:17 AM PT, auto mode) runs it, fixes FAILs at root, and makes one weekday-rotating improvement, publishing via branch → PR → Vercel preview → eval the preview → auto-merge only tested small changes. It holds redesigns, non-trivial new features, data/API-contract changes, anything with a cost, and anything untestable for Zane's explicit yes. This mirrors the house pattern already running on Mood of the World and SCOTUS Lens.
**Consequence.** The site is continuously checked and compounds small improvements without manual effort, while the guardrails (no fabrication, AA, scope boundary, house voice) and the "big changes need a yes" rule keep autonomous changes safe. Cost: a daily session; larger features still wait for Zane. The harness must be extended whenever a new class of error slips through (the Sunday rotation).

### ADR-021 — Export screening results as a provenance-carrying CSV  ·  ACCEPTED (2026-12-25)
**Context.** The console is a triage surface, but an analyst who wants to keep, share, or re-check a screen had no way to take the results with them. Operators and analysts (the target audience) work in spreadsheets and notebooks; a close-approach table they cannot export is a dead end. The risk was a plain data dump that strips the §1 scope boundary and §2 provenance, so the numbers could later be mistaken for a probability-of-collision product.
**Decision.** Add an "Export CSV" button to the console control bar (hidden until a screen produces at least one event). The CSV carries a commented header block before the data: the screening-not-Pc scope line, the export time, the data source (with a DEMO marker when the synthetic set is in use), the exact `/api/gp` request and its retrieval time, and the screening parameters (fleet, threshold, screen distance, window). Then a header row and one row per event (state, both objects' names + NORAD ids, miss km, absolute TCA, relative velocity, both element ages, and any acknowledge/flag decision). All client-side: a Blob download, no new dependency, no API change, nothing stored.
**Consequence.** The readings stay honest once they leave the console — the exported file restates the scope boundary and its own provenance, so it cannot be passed off as more than a geometric screen (CLAUDE §1/§2/§7). Advances the Phase 4 "optional public-data tools" intent (a shareable, cited artifact) without the heavier shareable-conjunction-page work. Tested end to end against real CelesTrak data (17 k objects, crewed+stations fleet, 10 events) via a browser download capture, plus a Vercel preview.

### ADR-001 — Data format: OMM / GP-JSON, not TLE  ·  ACCEPTED
**Context.** CelesTrak runs out of 5-digit catalog numbers around 2026-07-12; new objects then get 6-digit numbers (100000+) that the fixed-width TLE format cannot represent. A tracker built on TLE parsing breaks at the cutover.
**Decision.** Ingest and store orbital data in the modern GP formats (OMM, JSON) from the start. Never parse fixed-field TLEs.
**Consequence.** Survives the cutover. Slightly more work upfront (OMM field mapping) but the propagator (satellite.js) accepts the underlying elements either way.

### ADR-002 — Primary data source: CelesTrak (public, nonprofit)  ·  ACCEPTED
**Context.** Need accessible public orbital data. Space-Track is government-gated (registration, terms). CelesTrak is an independent 501(c)(3) serving the same GP data freely with developer-friendly JSON.
**Decision.** CelesTrak GP data is the core source. Space-Track is an optional, user-supplied-credentials enhancement, not a dependency.
**Consequence.** Zero gating for the public utility. We inherit CelesTrak's bandwidth limits (see ADR-003).

### ADR-003 — Cache-first, screen client-side  ·  ACCEPTED
**Context.** CelesTrak now throttles above ~100 MB/day per IP and asks users to respect resource limits. GP data only updates a few times daily.
**Decision.** Fetch GP sets at most as often as they update, cache aggressively (ETag / last-modified, local cache), and compute conjunction screening ourselves client-side with satellite.js (SGP4) rather than re-fetching or scraping SOCRATES live. SOCRATES is a validation reference, not a runtime dependency.
**Consequence.** Self-contained, respectful of the commons (which is on-brand for a stewardship product), and not dependent on scraping an HTML page whose format may change. Cost: we own the screening math and must validate it against SOCRATES output.

### ADR-004 — Screening, not probability of collision  ·  ACCEPTED
**Context.** Rigorous Pc requires covariance data that is not publicly available.
**Decision.** Compute and present geometric miss distance and time-to-closest-approach over a forward window. Do NOT present a probability of collision. Make the scope boundary a visible, permanent part of any risk surface.
**Consequence.** Honest (satisfies the no-fabrication law). We trade false precision for trust. The brand thesis ("how much room is left") fits miss-distance framing perfectly.

### ADR-005 — Propagation: satellite.js (SGP4 in the browser)  ·  ACCEPTED
**Context.** Need SGP4 propagation; CelesTrak itself is moving toward validated SGP4 in JavaScript for on-demand, client-side runs.
**Decision.** Use satellite.js for propagation and screening in a Web Worker to keep the UI thread free.
**Consequence.** No backend propagation server needed for the MVP. Worker messaging adds some plumbing.

### ADR-006 — Design register: shared-commons instrument, not cockpit  ·  ACCEPTED
**Context.** The sector defaults to black-void + neon-mono HUD aesthetics; that is exactly what we must not look like.
**Decision.** Reference register is a public-weather service / field instrument. Calm neutral base in both light and dark, risk-as-color language, one bold signature (the Clearance Caliper).
**Consequence.** Distinctive, accessible, legible to non-experts. Risk: must execute the restraint precisely or it reads as plain. See `docs/DESIGN.md`.

### ADR-007 — Type: Poppins + IBM Plex Mono  ·  ACCEPTED
**Context.** Poppins is mandated. It is geometric and civic, the opposite of mil-mono, which supports the thesis.
**Decision.** Poppins for all human-facing text; IBM Plex Mono only for tabular figures, designators, coordinates, timers (tabular-nums). Two roles, used deliberately.
**Consequence.** Clear hierarchy and aligned data columns. Self-host both for performance and offline reliability.

### ADR-008 — Risk color ramp is colorblind-safe and never color-alone  ·  ACCEPTED
**Context.** Pure red/green fails for color-vision deficiency and is a cliché. Alerts must be unambiguous.
**Decision.** 4-step ramp (nominal / advisory / warning / critical) drawn from a colorblind-safe set, always paired with an icon, a text label, and position. Tokens in `docs/DESIGN.md`.
**Consequence.** Accessible and distinctive. No state is ever conveyed by hue alone.

### ADR-009 — Stack: Astro + TypeScript (islands)  ·  ACCEPTED (2026-06-14)
**Context.** The SEO requirement (CLAUDE.md §5) needs real HTML in the response for the public/marketing/methodology routes, while the live console wants client-side propagation. A plain Vite SPA would push everything client-side and weaken SEO.
**Decision.** Astro in `output: 'static'`. Public routes render to HTML at build time; the console will hydrate as one island. TypeScript throughout. satellite.js (SGP4) runs in a Web Worker (ADR-005). Fonts self-hosted via @fontsource (Poppins + IBM Plex Mono), bundled to woff2.
**Consequence.** Strong SEO and fast first paint by default, with hydration scoped to where it is needed. Cost: the console island must be authored to hydrate cleanly (no SSR-only assumptions). Phase 0 scaffold built and verified clean against this choice.

### ADR-012 — Self-host fonts via @fontsource, not a CDN  ·  ACCEPTED (2026-06-14)
**Context.** DESIGN.md mandates self-hosting Poppins + IBM Plex Mono for performance and offline reliability. Hand-converting TTFs to woff2 is possible (Zane's SDB carries Poppins TTFs) but fragile to maintain.
**Decision.** Use the `@fontsource/poppins` and `@fontsource/ibm-plex-mono` packages, importing only the needed weights. Astro/Vite bundles the woff2 into the build output (`/_astro/`), so the fonts ship with the site (genuinely self-hosted, no third-party request).
**Consequence.** Reproducible, version-pinned, no external font CDN dependency. If Zane wants the exact SDB Poppins files instead, swap the import for local `@font-face` against `public/fonts/`.

### ADR-013 — Orbital library: ootk-core, not satellite.js  ·  ACCEPTED (2026-06-14) — supersedes ADR-005's library choice
**Context.** ADR-005 named satellite.js. In practice the current npm `satellite.js` (v7) is a Node/WASM build that loads its core via `node:fs` / `node:worker_threads`; it runs in Node but breaks in the browser (those builtins externalize to nothing). The classic pure-JS `satellite.js` v5 is browser-safe but exposes only `twoline2satrec` (no OMM path), and formatting OMM into fixed-field TLE strings reintroduces the exact 5-digit catalog limit ADR-001 exists to avoid.
**Decision.** Use `ootk-core` (`Sgp4.createSatrecFromOmm` + `Sgp4.propagate`). It is browser-safe (no Node/WASM deps), OMM-native, and ships Alpha-5 / 6-digit catalog-number helpers, so it is on the right side of the 2026-07-12 cutover. The SGP4-in-a-Web-Worker intent of ADR-005 is unchanged; only the library changed.
**Consequence.** ADR-001 honored end to end. Validated against the canonical ISS test vector (radius 6735.8 km, agreement ~0.5 km) and the full demo set (800/800 propagate, LEO radius band 6675-7677 km). SGP4 outputs TEME; we render it as quasi-ECI and spin the Earth by GMST (the TEME-vs-J2000 difference is sub-degree, immaterial for a visual map). The adapter parses OMM `EPOCH` into ootk's `{year..doy}` shape and passes `NORAD_CAT_ID` as a string (ootk runs Alpha-5 conversion on it).

### ADR-014 — Worker as ES module + dev-only CelesTrak proxy  ·  ACCEPTED (2026-06-14)
**Context.** The propagator is a Web Worker that imports an orbital library; bundlers need a format, and local dev needs to reach CelesTrak without a CORS surprise.
**Decision.** `vite.worker.format = 'es'` (module worker). A dev-only Vite proxy maps `/celestrak/*` to `celestrak.org/NORAD/elements/*`; production fetches CelesTrak directly (it serves permissive CORS) or via a host proxy once ADR-010 lands. `catalog.ts` picks the base URL from `import.meta.env.DEV`.
**Consequence.** Clean worker bundling and friction-free local data fetch. Production CORS is assumed-good and must be re-verified at deploy (ADR-010).

### ADR-015 — Primary surface is the operator triage console, not the globe  ·  ACCEPTED (2026-06-14)
**Context.** A first pass built a 3D globe of the catalog as the centrepiece. Zane redirected: build the functional tool something NASA / JPL / SpaceX would actually use. A globe of dots is the sector cliché DESIGN.md bans and is situational eye-candy, not a decision surface; operators live in a conjunction queue and a per-event decision view.
**Decision.** `/console` is the operator instrument: screen a fleet (primaries) against the catalog, produce a ranked conjunction queue (sortable table: state, primary, secondary, miss, TCA, relative velocity), and a decision detail (live Clearance Caliper, separation-vs-time approach curve, miss/TCA/relative-velocity, primary and secondary element age, honest decision affordances that take no automated action). The globe is retained but demoted to `/map` as a situational view with its own lightweight positions worker.
**Consequence.** Reads as a credible instrument, not a demo. Two propagation workers now exist (`propagator.ts` screening, `positions.ts` map feed); a small duplication accepted for separation of concerns.

### ADR-016 — Screening method: shell sieve, then coarse sweep, then fine refine  ·  ACCEPTED (2026-06-14)
**Context.** Full N-by-N screening of the catalog in the browser is infeasible, and operators screen their own assets, not everything against everything.
**Decision.** Fleet (primaries) vs catalog (secondaries). (1) Sieve candidate pairs by apogee/perigee shell overlap plus the screening distance. (2) Coarse sweep at 120 s over the window, tracking each pair's running minimum separation (propagate the union of involved objects once per step). (3) Refine the minimum at 5 s. Report geometric miss distance, TCA, relative velocity at TCA, and the age of each object's elements (staleness is operationally critical). Threshold and screening distance are operator inputs.
**Consequence.** Fast and honest: the demo set screens 697 candidate pairs across 720 steps in ~0.2 s and finds 12 real events spanning all four risk states. Remaining: relative-velocity-aware screening volumes, longer-window performance, and validation against CelesTrak SOCRATES (CLAUDE §7).

### ADR-017 — Globe map: coastline vector lines on a dark sphere, no texture  ·  ACCEPTED (2026-06-15)
**Context.** Several attempts to render continents as a filled equirectangular CANVAS texture all produced pole artifacts (mip-LOD rings, aliasing rings, or a dark cap disc) because an equirectangular texture has an unavoidable singularity at the poles. Filling land as earcut geometry instead broke at the antimeridian (globe-spanning triangles). Both looked unprofessional.
**Decision.** Render the globe the way real SSA tools do (LeoLabs, Ansys/AGI STK, Cesium without imagery): a solid dark ocean sphere plus crisp coastline **vector lines** drawn as 3D `LineSegments` from the world-atlas polygons. No texture, no land fill, no graticule.
**Consequence.** Recognizable continents, clean at every angle, zero pole/antimeridian artifacts (lines have no texture singularity). Trade-off: land and ocean are the same fill tone, distinguished by the coastline outline rather than a shaded fill. If a subtle fill is ever wanted, it needs antimeridian-aware polygon clipping, not a naive texture or earcut. Logged after a long debugging loop (see PROGRESS error log).

### ADR-010 — Hosting: Vercel, static first  ·  ACCEPTED (2026-06-15)
**Context.** Need a host for the static SEO routes plus the client-side console/map. Zane has Vercel + GitHub.
**Decision.** Deploy the Astro `static` build to Vercel from a GitHub repo (auto-deploy on push). Launch with the browser fetching CelesTrak GP directly in production (the code already switches off the dev proxy via `import.meta.env.DEV`). If CelesTrak CORS blocks the browser, or to be politer to their bandwidth at scale, add a Vercel Edge Function that proxies + caches GP as a fast follow (this is the deferred "edge cache" half of this ADR).
**Consequence.** Fastest path live. Production data loading must be verified right after first deploy; if it fails, the labelled synthetic fallback shows and the edge proxy becomes the next task.

### ADR-011 — Name + domain: FAIRWAY, fairwayleo.com  ·  ACCEPTED (2026-06-15)
**Context.** FAIRWAY was a working title. Every single dictionary word (fairway, leeway, clearway, apsis, keepout) is taken on `.com`/`.org`/`.io`, and on `.space` too.
**Decision.** Keep the built brand FAIRWAY (the wordmark and all copy stay). Domain is `fairwayleo.com` (Fairway + LEO, low Earth orbit), registered through Squarespace 2026-06-15. `fairwayleo.space` and `.org` were available too; `.com` chosen for trust and stable renewal.
**Consequence.** No rebrand work thrown away; the domain adds the LEO context. `astro.config` `site`, `robots.txt`, and `sitemap.xml` updated to the domain.

### ADR-018 — Unify data path on `/api/gp` + gzip the active set  ·  ACCEPTED (2026-06-18) — refines ADR-014
**Context.** Production live data was confirmed loading (active set, ~15.8k objects), but a user saw the labelled DEMO set. Two causes: (1) dev used the Vite `/celestrak` proxy while prod used `/api/gp`, so localhost behaved differently and could fall back to demo; (2) the active OMM JSON is ~6 MB, over Vercel's ~4.5 MB serverless response limit, so a cold/uncached edge region could 500 and degrade to the synthetic set.
**Decision.** `catalog.ts` `url()` always returns `/api/gp` (dev and prod alike; `astro dev` serves the endpoint locally). `/api/gp` gzips the body in production (`import.meta.env.PROD`), keeping the response near ~1 MB; dev returns plain JSON to avoid dev-server encoding quirks.
**Consequence.** Localhost and production take the identical, server-side, CORS-free path. Cold edge requests for the active set stay well under the size limit, so real data loads reliably and the demo fallback only triggers when CelesTrak is genuinely unreachable. ADR-014's dev-only proxy is retired.

### ADR-019 — Downloadable caliper widget + interactive methodology demo; live tree is source of truth  ·  ACCEPTED (2026-06-18)
**Context.** A bundle (FairwayLeo.zip) arrived from a separate, parallel chat session that never had filesystem or live-site access. On inspection it was an EARLIER fork of FAIRWAY (2 routes, 16 ADRs, Cloudflare-style `functions/gp.ts`, IndexedDB, `site: fairway.example`, no screening engine, no globe, not deployed) — behind the live project on every axis. It did, however, carry three ideas the live tree lacked: a self-contained downloadable/embeddable Clearance Caliper widget, an orbital-motif device, and an interactive caliper demo.
**Decision.** The deployed project (`~/Documents/Claude/Projects/fairway`) is the single source of truth; the bundle is NOT extracted over it (that would discard the screening engine, globe, console pivot, and Vercel deploy). Per Zane, salvage only the downloadable widget and the interactive demo, and rebuild both to the live design before adding them. The widget ships as `public/caliper-widget.html` (self-contained, own palette mirroring the tokens, theme via prefers-color-scheme + `?theme=`, links to fairwayleo.com). The demo ships as `src/components/CaliperDemo.astro` on the methodology page. Both reuse the live `ClearanceCaliper` geometry, risk bands, and icon shapes verbatim (rejecting the bundle's divergent log-scale toy); the demo renders its initial frame server-side so it works with no JavaScript. The orbital-motif device was not adopted.
**Consequence.** The caliper becomes a distributable artifact (embed in a brief or dashboard) without forking the design, and the methodology page gains a hands-on teaching device, with zero regression to the live build. Reconciling divergent forks from parallel sessions is now a known hazard: inspect before extracting, never overwrite the deployed tree.

### ADR-022 — Live tracking globe in the console detail panel  ·  ACCEPTED (2026-12-26)
**Context.** Zane asked that clicking an object in the console pull up a live view over the map, track it, and show the close-pass partner and both trajectories. The console already screens and shows the caliper, figures, and separation chart, but there was no spatial view: an operator could not see where the two objects are or how their orbits relate.
**Decision.** Reuse the existing `OrbitGlobe` engine as a focused, two-object view in the detail panel. The selected pair is treated as a tiny 2-object catalog: `setCatalog([primary, secondary])`, `setTracked([0,1])`, `setApproaches([{0,1,state}])` for the separation link. Added `OrbitGlobe.setOrbits(paths, colors)` to draw each object's orbit path in the ECI frame (new). Extended the console's existing propagator worker with a `focus` mode: compute each orbit path once (one period, 160 samples) and stream only the two objects' live ECI positions + GMST on a 500 ms cadence (reuses the worker's satrecs, nothing rebuilt). three.js and the land outline load via dynamic import on the first row selection, so the console's first paint stays light (CLAUDE §5). Primary trajectory is neutral ink; the close-pass partner and the separation link carry the live risk colour (legend bound to it). Positions are geometric SGP4 output with the scope line kept on the view (CLAUDE §1/§2).
**Consequence.** The console gains the spatial "where and with what" view without a second globe implementation or a heavier always-on position feed. Cost: three.js now loads in the console on first selection (deferred, so no first-paint cost). Also hardened the console for mobile in the same change: `min-width:0` containment on con/grid/queue plus a table `min-width` so the six-column queue side-scrolls inside its own box instead of drifting the page (0 overflow at 390/360). Verified by build, a headless-WebGL browser test (globe renders, streams, no errors), and desktop + mobile screenshots.

### ADR-023 — House-voice copy checks in the eval harness (em dashes + banned phrases)  ·  ACCEPTED (2026-12-27)
**Context.** The harness enforced SEO, accessibility, the §1 scope boundary, and §2 DEMO-label integrity, but nothing on §3 house voice. House voice was held by eye alone, so a stray em dash or a banned phrasing could ship unnoticed. It had: the three page titles and the OG image alt used an em dash as a separator, the risk-state glossary definition used an em dash mid-sentence, and both caliper demo labels (the methodology demo and the downloadable widget) read "Predicted miss distance &mdash; N km". CLAUDE.md §3 is explicit ("parentheses instead of em dashes") and §4 lists em dashes in copy as an AI-design tell.
**Decision.** Add two per-route checks to `eval/daily_eval.mjs` (Sunday error-checking rotation): `voice-no-emdash` FAILs on an em dash (U+2014) or horizontal bar (U+2015) anywhere in visible copy, the title, or the meta description; `voice-no-banned-phrase` FAILs on the exact §3 banned phrasings. Both scan a tag/script/style/SVG-stripped view of the page with the `&mdash;` entity decoded, so code comments and SVG path data never trip them, and en dashes (number ranges) are allowed. The check surfaced the real violations above; all were fixed in the same change (titles and the widget title now use a middle dot, the OG alt uses a comma, the glossary definition and both caliper labels use parentheses).
**Consequence.** House voice is now enforced by the daily run, not just reviewed by eye, closing a gap in the §3 coverage the harness header claimed. Kept to exact, unambiguous strings so the phrase check never fights a legitimate sentence; the dash check is strict (zero em dashes in the DOM) because this is a house-voice portfolio piece. Live eval went from 65/0/0 (old checks) to a clean run on the extended set once the four em-dash FAILs it caught were fixed.

### ADR-024 — Sort-direction indicator on the console queue headers  ·  ACCEPTED (2026-12-28)
**Context.** The console queue's four sortable columns (State, Miss km, TCA, Rel km/s) reordered the table on click but gave no feedback: nothing marked which column currently ordered the queue or in which direction. The default sort (miss distance, ascending) was also invisible. For a decision instrument whose audience works in tables, "which column am I sorted by" is a basic affordance, and screen-reader users had no `aria-sort` signal at all.
**Decision.** (Monday UI/UX polish rotation.) The active sort header now carries the column emphasis (bold, full-ink) and a direction caret, and every sortable `<th>` carries `aria-sort` (`ascending`/`descending`/`none`), updated on each sort click and initialised to reflect the default. The caret is a CSS border-triangle on a `::after` pseudo-element (up for ascending, down for descending), not a text glyph, so it stays flat and typographic and adds no character to the visible copy (the house-voice checks never see it). Reserved caret space (`padding-right`) on all four buttons so toggling causes no layout shift.
**Consequence.** Both sighted and assistive-tech users can now read the queue's sort state at a glance, and the default ordering is self-evident. Console-only change, no data, API, or screening behaviour touched; no vertical rule lines or decorative glyphs introduced (§4). Verified: build clean, local eval 76/0/0, and a browser run on live CelesTrak data (17,002 objects, 19 events) confirmed the caret renders and `aria-sort` cycles State/Miss km/TCA/Rel correctly with zero page errors.

---

### OPEN / to decide
- (none open) — stack, data, design, hosting, and name are all decided. Remaining work is execution (deploy, edge proxy if needed, SEO/Lighthouse polish), tracked in PROGRESS.
