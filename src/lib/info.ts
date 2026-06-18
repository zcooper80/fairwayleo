// info.ts — clickable "?" glossary. `infoBtn(key)` returns a small button you can
// drop next to any term (in an Astro template or an innerHTML string); `initInfo()`
// wires one shared popover that explains the term in plain language on click.
// Keyboard accessible, dismissable with Escape or an outside click.

export const GLOSSARY: Record<string, { term: string; def: string }> = {
  conjunction: { term: 'Conjunction', def: 'A predicted close approach between two objects in orbit. It is a near miss to assess, not a collision.' },
  miss: { term: 'Miss distance', def: 'The smallest distance between the two objects at closest approach, in kilometres. Larger is safer.' },
  tca: { term: 'Time to closest approach (TCA)', def: 'How long from now until the two objects reach their minimum separation.' },
  relvel: { term: 'Relative velocity', def: 'How fast the two objects close on each other at the encounter, in km/s. Higher speed leaves less time to react and does more damage in a hit.' },
  threshold: { term: 'Threshold', def: 'The clearance you treat as the line for concern. An approach at or below it is flagged critical.' },
  screen: { term: 'Screening distance', def: 'The wider distance used to gather approaches worth looking at. Everything under it is screened; risk is then judged against the tighter threshold.' },
  window: { term: 'Forward window', def: 'How far ahead the screen searches for close approaches, in hours.' },
  fleet: { term: 'Fleet', def: 'Your own objects (the primaries), screened against the full public catalog.' },
  caliper: { term: 'Clearance Caliper', def: 'The gauge at the top: two jaws close on the predicted miss distance against the fixed threshold line. Jaws shut means the clearance is gone.' },
  epochage: { term: 'Element age', def: 'How old an object’s orbital data is. Older elements mean a more uncertain prediction; very stale data is flagged.' },
  state: { term: 'Risk state', def: 'Nominal, advisory, warning, or critical — from the ratio of miss distance to your threshold. Shown by colour, icon, label, and position together.' },
  pc: { term: 'Probability of collision (Pc)', def: 'A rigorous collision probability. FAIRWAY does NOT compute it: it needs each object’s covariance (position uncertainty), which the public catalog does not publish. We screen on geometry instead.' },
  omm: { term: 'OMM / GP data', def: 'The modern orbit-data format (Orbit Mean-elements Message) FAIRWAY ingests instead of legacy TLE text, so it survives the 2026 move to 6-digit catalog numbers.' },
};

export function infoBtn(key: string): string {
  const g = GLOSSARY[key];
  const label = g ? `What is ${g.term}?` : 'More information';
  return `<button type="button" class="info" data-info="${key}" aria-label="${label}">?</button>`;
}

let pop: HTMLDivElement | null = null;

export function initInfo(): void {
  if (pop) return;
  pop = document.createElement('div');
  pop.className = 'info-pop';
  pop.setAttribute('role', 'tooltip');
  pop.hidden = true;
  document.body.appendChild(pop);

  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const btn = target.closest('.info') as HTMLElement | null;
    if (btn) {
      e.preventDefault();
      const g = GLOSSARY[btn.dataset.info ?? ''];
      if (!g || !pop) return;
      pop.innerHTML = `<strong>${g.term}</strong><span>${g.def}</span>`;
      pop.hidden = false;
      const r = btn.getBoundingClientRect();
      const pw = Math.min(280, window.innerWidth - 24);
      pop.style.width = `${pw}px`;
      const left = Math.max(12, Math.min(r.left + r.width / 2 - pw / 2, window.innerWidth - pw - 12));
      pop.style.left = `${left}px`;
      pop.style.top = `${r.bottom + 8}px`;
      requestAnimationFrame(() => {
        if (!pop) return;
        const ph = pop.offsetHeight;
        if (r.bottom + 8 + ph > window.innerHeight) pop.style.top = `${Math.max(12, r.top - ph - 8)}px`;
      });
      return;
    }
    if (pop && !pop.hidden && !target.closest('.info-pop')) pop.hidden = true;
  });

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && pop && !pop.hidden) pop.hidden = true; });
  window.addEventListener('scroll', () => { if (pop && !pop.hidden) pop.hidden = true; }, true);
}
