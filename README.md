# FAIRWAY

*(working codename — the navigable lane kept clear of hazards. Final name TBD.)*

A conjunction-screening decision console that treats low-Earth orbit as a shared commons. It reads public orbital data, screens for close approaches between active satellites and the catalog, and shows how much room is left, with active alert and warning states, in a calm light/dark interface that does not look like the rest of the sector.

Built on accessible public data. Designed as a portfolio case study for space-sector interface work (NASA / JPL / SpaceX), and as a genuinely useful public utility.

## What it is (and is not)
- **Is:** a screening and decision-support instrument on public orbital data, for operators, analysts, journalists, educators, and the public.
- **Is not:** an operational collision-avoidance system. It computes geometric miss distance and time-to-closest-approach. It does not compute probability of collision, because the covariance data that requires is not public. The interface says so plainly.

## Why it's different
- **Cutover-proof data layer.** Built OMM/GP-JSON-native, ahead of CelesTrak's mid-2026 move to 6-digit catalog numbers that break the legacy TLE format.
- **Stewardship, not cockpit.** The visual language references a public-weather service and a precision field instrument, not a neon HUD. Color means risk; the signature element is a Clearance Caliper.
- **Honest by construction.** No fabricated values, visible provenance, a permanent scope boundary on every risk surface.
- **Accessible.** WCAG 2.1 AA, keyboard-first, reduced-motion respected, alerts never carried by color alone.

## The project brain
This repo is run with Claude Code against a persistent brain. Read these in order:
1. `CLAUDE.md` — operating loop, rules, design + SEO + accessibility spec, ZMC integration, hard guardrails.
2. `PROGRESS.md` — two-week phase tracker, memory log, error log.
3. `DECISIONS.md` — architecture decision record (seeded).
4. `docs/DESIGN.md` — full visual language and the Clearance Caliper spec.
5. `docs/DATA.md` — data sources, resource discipline, scope boundary.

## House design reference (ZMC SECOND DESIGN BRAIN)
Symlink your design brain in, gitignored (see `CLAUDE.md` §6):
```
ln -s "$HOME/Library/Mobile Documents/com~apple~CloudDocs/Documents/Claude/Projects/ZMC SECOND DESIGN BRAIN" ./design-brain
echo "design-brain" >> .gitignore
```
Make sure the iCloud folder is fully downloaded first, or the symlink points at a placeholder alias.

## Stack (proposed, see ADR-009)
Astro + TypeScript (static HTML for SEO-critical routes, a hydrated island for the console), satellite.js (SGP4) in a Web Worker, self-hosted Poppins + IBM Plex Mono.

## Quickstart (after Phase 0)
```
npm install
npm run dev
```
Data sources are public; no API key required for the core CelesTrak path.

## Scope
Two weeks, solo + Claude Code. Phases and current status in `PROGRESS.md`.
