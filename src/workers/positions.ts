/// <reference lib="webworker" />
// positions.ts — live position feed for the situational map (/map).
// Propagates the catalog to ECI on a fixed cadence so the globe can draw it.
// Screening lives in the operator console, not here (this is just the SA display).

import { Sgp4 } from 'ootk-core';
import type { OmmRecord } from '../lib/types';

type Vec = { x: number; y: number; z: number };
type Satrec = ReturnType<typeof Sgp4.createSatrecFromOmm>;

const TICK_MS = 500;
let satrecs: (Satrec | null)[] = [];
let tracked: number[] = [];
let timer: ReturnType<typeof setInterval> | null = null;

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
    return Sgp4.createSatrecFromOmm(omm as unknown as Parameters<typeof Sgp4.createSatrecFromOmm>[0]) ?? null;
  } catch { return null; }
}

function eciAt(rec: Satrec | null, jd: number, jdFrac: number): Vec | null {
  if (!rec) return null;
  const tsince = ((jd - (rec as unknown as { jdsatepoch: number }).jdsatepoch) + jdFrac) * 1440;
  try {
    const pv = Sgp4.propagate(rec, tsince) as unknown as { position?: Vec | false };
    const p = pv && pv.position;
    if (!p || typeof p === 'boolean' || !isFinite(p.x)) return null;
    return p;
  } catch { return null; }
}

function tick() {
  const now = new Date();
  const j = Sgp4.jday(now) as unknown as { jd: number; jdFrac: number };
  const n = satrecs.length;
  const buf = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const p = eciAt(satrecs[i], j.jd, j.jdFrac);
    if (p) { buf[i * 3] = p.x; buf[i * 3 + 1] = p.y; buf[i * 3 + 2] = p.z; }
    else { buf[i * 3] = NaN; buf[i * 3 + 1] = NaN; buf[i * 3 + 2] = NaN; }
  }
  const gmst = Sgp4.gstime(j.jd + j.jdFrac) as unknown as number;
  (self as unknown as Worker).postMessage({ type: 'positions', gmst, buffer: buf.buffer }, [buf.buffer]);
}

self.onmessage = (e: MessageEvent) => {
  const msg = e.data as { type: 'init'; records: OmmRecord[] } | { type: 'track'; indices: number[] } | { type: 'stop' };
  if (msg.type === 'init') {
    satrecs = msg.records.map((r) => ommToSatrec(r));
    (self as unknown as Worker).postMessage({ type: 'ready', count: satrecs.length });
    if (timer) clearInterval(timer);
    tick();
    timer = setInterval(tick, TICK_MS);
  } else if (msg.type === 'track') {
    tracked = msg.indices.slice(0, 8);
    void tracked;
  } else if (msg.type === 'stop') {
    if (timer) clearInterval(timer);
    timer = null;
  }
};
