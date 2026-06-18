# DESIGN.md — Visual language

Execute this exactly. Derive every color and type decision from here. Where ZMC SECOND DESIGN BRAIN sets a house convention, defer to it and note the override in DECISIONS.md.

## Thesis

Orbit is a shared commons. This is a public instrument for reading how crowded a finite space is, not a cockpit. The register is closer to a national weather service or a field caliper than to mission control. Calm by default, loud only when something is genuinely close. Spend boldness in one place (the Clearance Caliper); keep everything else quiet and disciplined.

## What this must NOT look like (sector defaults to avoid)
- Pure-black void + neon green/cyan monospace HUD.
- Glowing starfield, thin lines, floating glow dots.
- Monospace everything.
- A single bright accent used as decoration rather than meaning.

## Color tokens

Color encodes risk state. The base is a calm neutral in both themes. Hues are reserved for data. The risk ramp is colorblind-safe (distinguishable by lightness + hue + always paired with icon, label, position). Verify every text/UI pairing at WCAG AA before shipping.

### Light theme
```
--base:        #EEF1F4;  /* cool clean-room paper, not warm cream */
--surface:     #FFFFFF;
--surface-2:   #E4E9EE;
--ink:         #141A22;  /* near-black slate, primary text */
--ink-muted:   #515D6B;  /* secondary text (verify AA on --base) */
--hairline:    #CBD3DB;
```
### Dark theme
```
--base:        #0E1218;  /* deep slate twilight, NOT pure black */
--surface:     #161C25;
--surface-2:   #1F2733;
--ink:         #E8ECF1;
--ink-muted:   #9AA7B5;  /* verify AA on --base */
--hairline:    #2A333F;
```
### Risk ramp (shared; tune per theme for AA)
```
--nominal:     #3E7CB1;  /* calm steel blue — "room to spare" */
--advisory:    #C9962B;  /* ochre — watch */
--warning:     #DD6B2C;  /* burnt orange — decision window */
--critical:    #C4365C;  /* deep magenta-red — act now (not pure red) */
```
Each risk state ALSO carries: an icon (distinct shapes, not just dots), a text label (nominal / advisory / warning / critical), and a position (sort order, caliper jaw position). Never hue alone.

## Type

Self-host both. Set `font-variant-numeric: tabular-nums` on all data.

- **Poppins** — all human-facing text. Display uses SemiBold/Bold with tight tracking at large sizes; body is Regular/Medium. Poppins' geometric roundness is the civic, non-military voice — lean into it, do not fight it with heavy letter-spacing everywhere.
- **IBM Plex Mono** — only for tabular figures, object designators (e.g., NORAD IDs), coordinates, miss distances, and timers. It is the instrument's readout, used where digit alignment carries meaning.

Type scale (rem, 1.25 ratio, adjust to taste): 0.75 / 0.875 / 1 / 1.25 / 1.5625 / 1.953 / 2.441 / 3.05.

## Layout

Information density without clutter. A persistent calm header (theme toggle, current data epoch + provenance, global orbit-health indicator). The console is a triage list + a detail panel. The list is scannable at a glance: state on the left as color + icon, object pair, miss distance and TCA in mono on the right. No purely decorative chrome.

Quality floor (silent): responsive to mobile, visible keyboard focus, AA contrast, `prefers-reduced-motion` and `prefers-color-scheme` honored plus manual toggle.

## Signature: the Clearance Caliper

The one memorable element. A precision-caliper metaphor that renders the thesis literally: how much room is left.

- A fixed **threshold line** (the screening distance, operator-adjustable, e.g. 5 km).
- A **moving mark** for the predicted miss distance.
- Two **jaws** that close as clearance shrinks toward zero. At/below threshold the jaws meet (critical state).
- A **TCA countdown** in IBM Plex Mono beneath the jaws.
- State color from the risk ramp, plus the jaw geometry itself encodes the danger (so it reads correctly with no color vision at all).
- Motion: jaws animate to position on data update; respect reduced-motion (snap, don't animate, when set). The closing motion is the page's one orchestrated moment — earn it, don't scatter it.

Use the caliper in three sizes: hero (home page, one illustrative conjunction), row-inline (compact, in the list), and full (detail view).

## Secondary ambient element: orbit-health indicator

A quiet, always-visible gauge of how crowded/cascade-prone the current environment is. If it references a published research metric (for example a cascade-risk "days" figure), label it as a cited research estimate, never as an authoritative real-time number (CLAUDE.md §2). Calm, small, top-of-shell. This is the ambient "weather" of the commons.

## Motion

One orchestrated page-load reveal, the caliper close on update, restrained hover feedback. Nothing else. Extra animation reads as AI-generated; cut it.

## Self-critique gate

Before calling a screen done: screenshot it, and remove one accessory. If any part looks like the generic default you'd produce for any dashboard, revise it and note why in DECISIONS.md.
