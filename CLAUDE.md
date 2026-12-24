# CLAUDE.md — Project Brain (read this first, every session)

**Codename:** FAIRWAY (placeholder — the navigable lane kept clear of hazards; Zane owns final naming)
**One line:** A conjunction-screening decision console that treats orbit as a shared commons, built on public orbital data.
**Owner:** Zane. Solo build, Claude Code assisted. Target window: 2 weeks.

---

## 0. Session operating loop (do this in order)

1. Read this file.
2. Read `PROGRESS.md` — find the current phase and the next unchecked task. Do not jump ahead.
3. Read `DECISIONS.md` — do not re-litigate a decision marked `ACCEPTED` without flagging it.
4. Read the house design references (see §6, ZMC integration).
5. Do the work for the current task only.
6. Before ending: update `PROGRESS.md` (check off, add a dated note), append any new decision to `DECISIONS.md`, append any bug/fix to the Error Log in `PROGRESS.md`.
7. If you hit something you cannot verify (a data shape, an endpoint, a number), STOP and flag it. Do not invent it. See §2.

---

## 1. What we are building (and what we are NOT)

FAIRWAY ingests public orbital data, propagates it client-side, screens for close approaches (conjunctions) between active payloads and the catalog, and presents the results as a calm triage surface with active alert/warning states.

**We ARE building:** a decision-support / screening instrument on accessible public data, for a general technical audience (operators, analysts, journalists, educators, the curious public).

**We are NOT building:** an operational collision-avoidance system. We cannot compute rigorous probability of collision (Pc) because orbital covariance data is not public. We screen on geometric miss distance and time-to-closest-approach (TCA). Every surface that shows risk must make this boundary legible. This is not a disclaimer in a footer — it is a design principle. See `docs/DATA.md` §Scope.

---

## 2. The no-fabrication law (non-negotiable)

This is Zane's standing rule across all his work and it governs this repo absolutely.

- Never invent a statistic, a count, a probability, a source, or a capability.
- If a number is shown in the UI, it must trace to a real fetched value or a documented client-side computation. No placeholder figures that could be mistaken for real ones — if a value is mock/demo data, label it `DEMO` in the UI and in the code.
- If you are unsure whether an endpoint returns a field, fetch it and check, or flag it. Do not assume the shape.
- No inflated framing in copy ("trusted by", "real-time" if it is not, "official" if it is not).
- When in doubt, say less and show provenance.

---

## 3. House voice (all UI copy, labels, empty states, errors, and any marketing)

Zane's established copy rules. Apply them to every word that ships.

- Short declarative sentences.
- Parentheses instead of em dashes.
- No "at the intersection of X and Y."
- No "ship the work" / "let's build the future" closers.
- No vague aphoristic conviction statements.
- Confidence without puffery.
- Sentence case. Active voice. Name things by what the user controls, not how the system is built.
- Errors do not apologize and are never vague: say what happened and what to do next.
- An empty screen is an invitation to act, not a mood.

---

## 4. Design language (full spec in `docs/DESIGN.md` — summary here)

**Thesis:** orbit as a shared commons. Reference register: public-weather service / field instrument, NOT mission-control cockpit. Spend boldness in one place (the Clearance Caliper); keep everything else quiet.

**Anti-pattern list (the sector cliché — do NOT do these):**
- Pure-black void background with neon green/cyan monospace.
- Glowing starfield with thin lines and floating dots.
- Monospace-everything terminal cosplay.
- A single bright "brand accent" used decoratively.
- Vertical rule lines of any kind: decorative column dividers, 1px vertical separators between inline items, and the colored left-border "callout" bar on notes or quotes. Separate regions with spacing or a surface shift, never a line.
- Other obvious AI-design tells: emoji icons or bullets, gradient hero blobs, left-accent callout cards, pill-badge clutter, and em dashes in copy. Keep it flat, quiet, and typographic.

**Type:** Poppins for all human-facing text (display + body, set the weights deliberately). One data mono (IBM Plex Mono) for tabular figures, designators, coordinates, and timers — used only where alignment of digits matters.

**Color:** color is a risk-state language, not decoration. A calm neutral base (light AND dark), with a 4-step risk ramp (nominal / advisory / warning / critical) that is colorblind-safe and NEVER carried by color alone (always color + icon + text + position). Full tokens in `docs/DESIGN.md`.

**Signature:** the Clearance Caliper — two converging jaws measuring predicted miss distance against a hard threshold line. Sub-threshold = jaws closed = critical. Paired with a TCA countdown.

**Accessibility floor (build to it silently, do not announce it in UI):** WCAG 2.1 AA contrast on all text and UI states, visible keyboard focus, full keyboard operability, `prefers-reduced-motion` respected, `prefers-color-scheme` honored plus a manual light/dark toggle, alert states conveyed by more than color, live regions for incoming alerts (`aria-live`), real focus management on route/state change.

---

## 5. SEO requirements (build in, do not bolt on)

- Server-renderable or pre-rendered HTML for the public/marketing routes (the live console can hydrate client-side, but the index, about, methodology, and any shareable conjunction pages need real HTML in the response).
- One `<h1>` per page, honest semantic heading order.
- Unique `<title>` and meta description per route. Open Graph + Twitter card tags with a generated preview image per shareable view.
- `application/ld+json` structured data: `WebSite` + `WebApplication`; consider `Dataset` markup for the public data pages.
- `sitemap.xml`, `robots.txt`, canonical URLs.
- Fast: lazy-load the orbital math, ship the shell first, no layout shift. Lighthouse SEO + a11y both ≥ 95 is the gate.
- Honest titles. No keyword stuffing (violates §3 and §2).

---

## 6. ZMC SECOND DESIGN BRAIN integration (house reference)

Zane maintains a personal design knowledge base ("ZMC SECOND DESIGN BRAIN") at:
`~/Library/Mobile Documents/com~apple~CloudDocs/Documents/Claude/Projects/ZMC SECOND DESIGN BRAIN/`

**Setup (Zane does once):** symlink it into the repo as `design-brain/` and keep it gitignored:
```
ln -s "$HOME/Library/Mobile Documents/com~apple~CloudDocs/Documents/Claude/Projects/ZMC SECOND DESIGN BRAIN" ./design-brain
echo "design-brain" >> .gitignore
```
Make sure the iCloud folder is fully downloaded (no cloud icon) before symlinking, or you get a placeholder alias instead of the files.

**Claude Code instruction:** at session start, if `design-brain/` exists, read it. Treat it as the house authority on type, spacing, tone, and any reusable patterns. Where the brain and this file disagree on a house convention, the brain wins; where they disagree on this project's specific thesis (commons / caliper / risk-color), this file wins. The brain's contents have NOT been pre-loaded into this brief — discover them at build time and record what you adopted in `DECISIONS.md`.

---

## 7. Hard guardrails (structural floors the build cannot breach)

Carried over from Zane's subsumption thinking: generative/automated layers may not override these.

- A conjunction at or below the active threshold is NEVER silently hidden, collapsed, or de-emphasized below the fold. The alert layer cannot be suppressed by sorting, filtering, or "tidy" UI.
- The data-provenance and scope boundary (§1) cannot be removed from a risk surface to make it look cleaner.
- No fabricated values reach the DOM (§2).
- Reduced-motion and AA contrast are floors, not options.

If a feature request would breach one of these, refuse it in `DECISIONS.md` with the reason.
