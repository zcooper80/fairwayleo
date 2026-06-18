# FAIRWAY: case study

**A conjunction-screening console for low Earth orbit.** Live at [fairwayleo.com](https://fairwayleo.com).

Solo design and build, roughly two weeks, end to end: product thinking, interface design, the orbital math, the front end, and the deployment. Built entirely on public data.

---

## The problem

Low Earth orbit is crowded and getting more so. Surveillance networks now track tens of thousands of objects, and operators face the same decision over and over: a close approach is coming, do you spend fuel and interrupt service to move, or do you hold and accept the pass. The tooling around that decision is fragmented, and most public "satellite tracker" visualizations are built to look impressive rather than to help anyone decide anything.

I wanted to build the opposite: a calm, legible instrument that helps a person make the hold-or-move call, and that is honest about exactly what it can and cannot tell them.

## The decision that defined the project: screening, not probability

The most important call was about honesty. A rigorous probability of collision needs each object's covariance, the uncertainty volume around its predicted position, and that covariance is not published in the open catalog. A lot of tools paper over this and show a probability anyway. That is false precision.

FAIRWAY refuses to. It computes and shows what public data can support honestly: geometric miss distance, time to closest approach, and relative velocity. It frames its output as screening, the same way professional services describe their own: advance notice so a human can plan, not an automated go or no-go. That boundary is not a disclaimer in a footer. It is visible on every risk surface, by design.

This honesty became the spine of the whole product. No fabricated values reach the screen. Every figure carries its source and the age of the data it came from. Sample data is labelled as sample data. The constraint made the tool more trustworthy, not less useful.

## The insight that shaped the data layer

The public catalog is running out of 5-digit object numbers in mid-2026. After that, new objects get 6-digit numbers that the legacy fixed-width TLE text format physically cannot hold. Most trackers parse TLE text and will break at that cutover.

So I built the data layer on the modern OMM (GP) JSON format from the first commit. FAIRWAY is on the right side of a change that will break a lot of the sector weeks after it ships. It also caches and screens in the browser rather than re-fetching, which respects the nonprofit data provider's bandwidth limits. Frugality with a shared resource is on-thesis for a stewardship tool.

## The design thesis: a field instrument, not a cockpit

The sector defaults to a black void with neon-green monospace, a sci-fi HUD. I went the other way. The reference points were a public weather service and a precision field instrument. The globe is dark and quiet with clean coastline outlines, not a glowing marble. Color is a risk language, not decoration: a four-step ramp (nominal, advisory, warning, critical) that is colorblind-safe and never carried by hue alone. Risk always reads by color, icon, label, and position together.

The signature element is the **Clearance Caliper**: two jaws that close on the predicted miss distance against a fixed threshold line. It renders the core question literally, how much room is left. It is the one place I spent boldness; everything else stays disciplined.

## What I built

- **The console** is the operator instrument. You pick a fleet of your own objects, screen them against the full public catalog over a forward window, and get a ranked, sortable, keyboard-navigable queue of close approaches. Selecting one opens a decision view: the Clearance Caliper, a separation-versus-time approach curve, the miss distance, time to closest approach, relative velocity, and the age of each object's elements (staleness is operationally critical), with honest decision affordances that take no automated action.
- **The situational map** is a 3D globe of the live catalog with the close approaches flagged by risk, for context rather than decisions.
- **Methodology and about** pages explain the screening method, the scope boundary, and the data sources plainly, the credibility surface a technical reviewer reads first.
- A clickable glossary explains every term in plain language, in place.

## Engineering worth noting

- **The orbital math runs in the browser.** SGP4 propagation runs in a Web Worker so the interface never blocks. The screening uses the standard pattern: an apogee/perigee shell sieve to cut the catalog, a coarse sweep to find each pair's closest approach, then a fine refine. It screens hundreds of candidate pairs in a fraction of a second.
- **I caught a real dependency trap.** The library everyone reaches for ships, on npm, as a Node-only WASM build that throws in the browser. I found it by inspecting the built bundle, switched to a browser-safe, OMM-native library, and validated the propagation against a known reference vector before trusting it.
- **The data reaches the browser through an edge function.** The public data provider does not allow direct cross-origin requests, so a small cached edge proxy fetches it server-side. That also means one cached fetch every few hours instead of one per visitor.
- **The globe is vector coastlines on a dark sphere,** the way real situational-awareness tools render it, after textured and triangulated approaches both produced artifacts at the poles. Recognizable, clean at every angle, and honest about being a reference view.

## Accessibility and honesty as floors, not features

Built to WCAG 2.1 AA: legible contrast, full keyboard operation, visible focus, motion that respects the reduced-motion setting, and risk never conveyed by color alone. These were treated as floors the build could not breach, alongside the no-fabrication rule and the permanent scope boundary. A public instrument should work for everyone who needs it, and should never claim more certainty than it has.

## Outcome

Live and public at [fairwayleo.com](https://fairwayleo.com), screening the real catalog: a fleet of crewed and station objects against roughly nineteen thousand candidate pairs, surfacing genuine close approaches with real miss distances, times, and closing speeds. Static, fast, accessible, and honest by construction.

## What I would do next

Validate the screening against the public conjunction-assessment service and surface any divergence rather than hide it. Widen the screening window and add relative-velocity-aware screening volumes. Add shareable per-event pages with their own preview images. None of it changes the thesis: lead with the decision, be honest about the limits.

---

*Data courtesy of CelesTrak. Coastline geometry from Natural Earth. Built with Astro and TypeScript, SGP4 via ootk-core, deployed on Vercel.*
