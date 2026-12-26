/// <reference lib="webworker" />
// propagator.ts — the screening engine, off the main thread (ADR-005).
//
// Operator workflow: screen a fleet of primaries against the catalog over a
// forward window and return a ranked queue of conjunction events. Method:
//   1. Sieve by apogee/perigee shell overlap (cuts the catalog hard, cheap).
//   2. Coarse sweep: propagate the surviving objects on a fixed step, track each
//      pair's running minimum separation.
//   3. Refine the minimum at a fine step to get miss distance + TCA + rel. velocity.
//
// ootk-core SGP4, OMM-native (ADR-001/013). Positions are TEME km. We compute and
// present geometric miss distance and TCA, never probability of collision (DATA.md).

import { Sgp4 } from 'ootk-core';
import type { OmmRecord, ConjunctionEvent, ApproachDetail, RiskState } from '../lib/types';

type Vec = { x: number; y: number; z: number };
type Satrec = ReturnType<typeof Sgp4.createSatrecFromOmm>;

const MU = 398600.4418;
const COARSE_S = 120;   // coarse sweep step
const FINE_S = 5;       // refine step
const MAX_PAIRS = 400000;

let satrecs: (Satrec | null)[] = [];
let names: string[] = [];
let norads: number[] = [];
let epochMs: number[] = [];
let perigee: Float64Array = new Float64Array(0);
let apogee: Float64Array = new Float64Array(0);

function stateFromRatio(missKm: number, thresholdKm: number): RiskState {
  const r = missKm / thresholdKm;
  if (r <= 1) return 'critical';
  if (r <= 1.5) return 'warning';
  if (r <= 3) return 'advisory';
  return 'nominal';
}

function parseEpoch(iso: string) {
  const d = new Date(iso.endsWith('Z') ? iso : iso + 'Z');
  const jan0 = Date.UTC(d.getUTCFullYear(), 0, 0);
  const midnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const dayFrac = (d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds() + d.getUTCMilliseconds() / 1000) / 86400;
  return {
    year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(),
    hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds() + d.getUTCMilliseconds() / 1000,
    doy: (midnight - jan0) / 86400000 + dayFrac,
  };
}

function ommToSatrec(rec: OmmRecord): Satrec | null {
  try {
    const omm: Record<string, unknown> = {};
    const src = rec as unknown as Record<string, unknown>;
    for (const k in src) omm[k] = String(src[k]);
    omm.epoch = parseEpoch(rec.EPOCH);
    const sr = Sgp4.createSatrecFromOmm(omm as unknown as Parameters<typeof Sgp4.createSatrecFromOmm>[0]);
    return sr ?? null;
  } catch { return null; }
}

function semiMajorKm(rec: OmmRecord): number {
  const nRadS = (rec.MEAN_MOTION * 2 * Math.PI) / 86400;
  return Math.cbrt(MU / (nRadS * nRadS));
}

interface JD { jd: number; jdFrac: number; }
function jdAt(ms: number): JD {
  const r = Sgp4.jday(new Date(ms)) as unknown as { jd: number; jdFrac: number };
  return { jd: r.jd, jdFrac: r.jdFrac };
}
function stateVec(i: number, jd: JD): { p: Vec; v: Vec } | null {
  const rec = satrecs[i];
  if (!rec) return null;
  const tsince = ((jd.jd - (rec as unknown as { jdsatepoch: number }).jdsatepoch) + jd.jdFrac) * 1440;
  try {
    const pv = Sgp4.propagate(rec, tsince) as unknown as { position?: Vec | false; velocity?: Vec | false };
    const p = pv && pv.position, v = pv && pv.velocity;
    if (!p || typeof p === 'boolean' || !isFinite(p.x)) return null;
    return { p, v: (v && typeof v !== 'boolean') ? v : { x: 0, y: 0, z: 0 } };
  } catch { return null; }
}
function dist(a: Vec, b: Vec): number { return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); }

function refine(a: number, b: number, nowMs: number, tCoarse: number): { missKm: number; tcaSec: number } {
  let best = Infinity, bestT = tCoarse;
  const lo = Math.max(0, tCoarse - COARSE_S), hi = tCoarse + COARSE_S;
  for (let t = lo; t <= hi; t += FINE_S) {
    const jd = jdAt(nowMs + t * 1000);
    const pa = stateVec(a, jd)?.p, pb = stateVec(b, jd)?.p;
    if (!pa || !pb) continue;
    const d = dist(pa, pb);
    if (d < best) { best = d; bestT = t; }
  }
  return { missKm: best, tcaSec: bestT };
}

function relVelKmS(a: number, b: number, ms: number): number {
  const jd = jdAt(ms);
  const sa = stateVec(a, jd), sb = stateVec(b, jd);
  if (!sa || !sb) return NaN;
  return Math.hypot(sa.v.x - sb.v.x, sa.v.y - sb.v.y, sa.v.z - sb.v.z);
}

function screen(primaries: number[], thresholdKm: number, screenKm: number, windowH: number) {
  const nowMs = Date.now();
  const windowS = windowH * 3600;
  const n = satrecs.length;

  // 1. sieve by shell overlap
  const pairs: [number, number][] = [];
  for (const p of primaries) {
    for (let q = 0; q < n; q++) {
      if (q === p || norads[q] === norads[p]) continue;
      if (apogee[p] + screenKm < perigee[q] || apogee[q] + screenKm < perigee[p]) continue;
      pairs.push([p, q]);
      if (pairs.length > MAX_PAIRS) break;
    }
  }

  // union of objects we must propagate
  const union: number[] = [];
  const seen = new Uint8Array(n);
  for (const [a, b] of pairs) { if (!seen[a]) { seen[a] = 1; union.push(a); } if (!seen[b]) { seen[b] = 1; union.push(b); } }

  // 2. coarse sweep
  const pos = new Float64Array(n * 3);
  const live = new Uint8Array(n);
  const best = new Map<number, { d: number; t: number; a: number; b: number }>();
  const steps = Math.max(1, Math.floor(windowS / COARSE_S));
  for (let step = 0; step <= steps; step++) {
    const t = step * COARSE_S;
    const jd = jdAt(nowMs + t * 1000);
    for (const i of union) {
      const s = stateVec(i, jd);
      if (s) { pos[i * 3] = s.p.x; pos[i * 3 + 1] = s.p.y; pos[i * 3 + 2] = s.p.z; live[i] = 1; }
      else live[i] = 0;
    }
    for (let k = 0; k < pairs.length; k++) {
      const a = pairs[k][0], b = pairs[k][1];
      if (!live[a] || !live[b]) continue;
      const dx = pos[a * 3] - pos[b * 3], dy = pos[a * 3 + 1] - pos[b * 3 + 1], dz = pos[a * 3 + 2] - pos[b * 3 + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const cur = best.get(k);
      if (!cur || d < cur.d) best.set(k, { d, t, a, b });
    }
    if (step % 20 === 0) (self as unknown as Worker).postMessage({ type: 'progress', pct: Math.round((step / steps) * 100) });
  }

  // 3. refine + build events
  // MIN_REL_VEL screens out co-located objects: a station and its own docked
  // modules, formation-flying members, or duplicate catalog entries sit at ~0 km
  // with ~0 relative velocity. Those are not conjunctions; a real close approach
  // has meaningful closing speed. This is the standard "own assets" exclusion.
  const MIN_REL_VEL = 0.05; // km/s (50 m/s)
  const seenPair = new Set<string>();
  const events: ConjunctionEvent[] = [];
  for (const { d, t, a, b } of best.values()) {
    if (d >= screenKm) continue;
    // dedupe the mirror pair (A vs B and B vs A, both primaries in the same fleet)
    const lo = Math.min(norads[a], norads[b]), hi = Math.max(norads[a], norads[b]);
    const pk = `${lo}_${hi}`;
    if (seenPair.has(pk)) continue;
    const r = refine(a, b, nowMs, t);
    const tcaMs = nowMs + r.tcaSec * 1000;
    const rv = relVelKmS(a, b, tcaMs);
    if (!isFinite(rv) || rv < MIN_REL_VEL) continue; // co-located, not a conjunction
    seenPair.add(pk);
    events.push({
      primaryIndex: a, secondaryIndex: b,
      primaryName: names[a], secondaryName: names[b],
      primaryNorad: norads[a], secondaryNorad: norads[b],
      missKm: r.missKm, tcaSeconds: r.tcaSec, tcaISO: new Date(tcaMs).toISOString(),
      relVelKmS: rv,
      state: stateFromRatio(r.missKm, thresholdKm),
      primaryEpochAgeDays: (nowMs - epochMs[a]) / 86400000,
      secondaryEpochAgeDays: (nowMs - epochMs[b]) / 86400000,
    });
  }
  events.sort((x, y) => x.missKm - y.missKm);
  (self as unknown as Worker).postMessage({ type: 'events', events, screenedPairs: pairs.length });
}

function detail(a: number, b: number, windowH: number, tcaAnchor: number) {
  const nowMs = Date.now();
  const windowS = windowH * 3600;
  // Anchor on the screening result's TCA and refine tightly, so the detail's
  // miss/TCA match the queue row exactly (a uniform re-sample would alias a fast
  // approach and disagree). Then build the curve: coarse context across the
  // window plus a dense cluster around TCA so the trough reaches the true minimum.
  const anchor = Math.min(Math.max(tcaAnchor, 0), windowS);
  const r = refine(a, b, nowMs, anchor);

  const times: number[] = [];
  const coarse = 180;
  for (let i = 0; i <= coarse; i++) times.push((i / coarse) * windowS);
  for (let t = r.tcaSec - 600; t <= r.tcaSec + 600; t += 8) if (t >= 0 && t <= windowS) times.push(t);
  times.sort((x, y) => x - y);

  const series: { tSec: number; sepKm: number }[] = [];
  for (const t of times) {
    const jd = jdAt(nowMs + t * 1000);
    const pa = stateVec(a, jd)?.p, pb = stateVec(b, jd)?.p;
    if (pa && pb) series.push({ tSec: t, sepKm: dist(pa, pb) });
  }

  const tcaMs = nowMs + r.tcaSec * 1000;
  const out: ApproachDetail = {
    primaryIndex: a, secondaryIndex: b, series,
    missKm: r.missKm, tcaSeconds: r.tcaSec, tcaISO: new Date(tcaMs).toISOString(),
    relVelKmS: relVelKmS(a, b, tcaMs),
  };
  (self as unknown as Worker).postMessage({ type: 'detail', detail: out });
}

// ---- focus mode: live tracking of one selected pair (for the console globe) ---
// Streams only the two objects' live ECI positions on a cadence, and computes
// each one's orbit path once (one period, sampled). Reuses this worker's satrecs
// so nothing is rebuilt. Positions are geometric SGP4 output, never a Pc.
const FOCUS_TICK_MS = 500;
let focusSet: number[] | null = null;
let focusTimer: ReturnType<typeof setInterval> | null = null;

function focusTick() {
  if (!focusSet) return;
  const jd = jdAt(Date.now());
  const idxs = focusSet;
  const buf = new Float32Array(idxs.length * 3);
  for (let k = 0; k < idxs.length; k++) {
    const s = stateVec(idxs[k], jd);
    if (s) { buf[k * 3] = s.p.x; buf[k * 3 + 1] = s.p.y; buf[k * 3 + 2] = s.p.z; }
    else { buf[k * 3] = NaN; buf[k * 3 + 1] = NaN; buf[k * 3 + 2] = NaN; }
  }
  const gmst = Sgp4.gstime(jd.jd + jd.jdFrac) as unknown as number;
  (self as unknown as Worker).postMessage({ type: 'focus-pos', gmst, buffer: buf.buffer, n: idxs.length }, [buf.buffer]);
}

function startFocus(indices: number[], periodsSec: number[]) {
  focusSet = indices.slice(0, 4);
  const nowMs = Date.now();
  const STEPS = 160;
  const paths: ArrayBuffer[] = [];
  focusSet.forEach((idx, k) => {
    const period = Math.max(60, periodsSec[k] || 5400); // guard; ~90 min default
    const path = new Float32Array((STEPS + 1) * 3);
    for (let s = 0; s <= STEPS; s++) {
      const t = (s / STEPS) * period;
      const sv = stateVec(idx, jdAt(nowMs + t * 1000));
      if (sv) { path[s * 3] = sv.p.x; path[s * 3 + 1] = sv.p.y; path[s * 3 + 2] = sv.p.z; }
      else { path[s * 3] = NaN; path[s * 3 + 1] = NaN; path[s * 3 + 2] = NaN; }
    }
    paths.push(path.buffer);
  });
  (self as unknown as Worker).postMessage({ type: 'orbits', paths, n: focusSet.length }, paths);
  if (focusTimer) clearInterval(focusTimer);
  focusTick();
  focusTimer = setInterval(focusTick, FOCUS_TICK_MS);
}

function stopFocus() {
  if (focusTimer) clearInterval(focusTimer);
  focusTimer = null;
  focusSet = null;
}

self.onmessage = (e: MessageEvent) => {
  const msg = e.data as
    | { type: 'init'; records: OmmRecord[] }
    | { type: 'screen'; primaries: number[]; thresholdKm: number; screenKm: number; windowH: number }
    | { type: 'detail'; a: number; b: number; windowH: number; tcaSeconds: number }
    | { type: 'focus'; indices: number[]; periodsSec: number[] }
    | { type: 'focusStop' };

  if (msg.type === 'init') {
    names = msg.records.map((r) => r.OBJECT_NAME);
    norads = msg.records.map((r) => r.NORAD_CAT_ID);
    epochMs = msg.records.map((r) => new Date(r.EPOCH.endsWith('Z') ? r.EPOCH : r.EPOCH + 'Z').getTime());
    perigee = new Float64Array(msg.records.length);
    apogee = new Float64Array(msg.records.length);
    let bad = 0;
    satrecs = msg.records.map((r, i) => {
      const a = semiMajorKm(r);
      perigee[i] = a * (1 - r.ECCENTRICITY);
      apogee[i] = a * (1 + r.ECCENTRICITY);
      const s = ommToSatrec(r);
      if (!s) bad++;
      return s;
    });
    (self as unknown as Worker).postMessage({ type: 'ready', count: satrecs.length, bad });
  } else if (msg.type === 'screen') {
    screen(msg.primaries, msg.thresholdKm, msg.screenKm, msg.windowH);
  } else if (msg.type === 'detail') {
    detail(msg.a, msg.b, msg.windowH, msg.tcaSeconds);
  } else if (msg.type === 'focus') {
    startFocus(msg.indices, msg.periodsSec);
  } else if (msg.type === 'focusStop') {
    stopFocus();
  }
};
