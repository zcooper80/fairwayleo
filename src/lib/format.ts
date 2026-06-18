// format.ts — shared, dependency-free formatters. Keep display logic here so the
// caliper, the panel, and the globe labels all read the same.

import type { ObjectRole, RiskState } from './types';

export function fmtKm(n: number): string {
  if (!isFinite(n)) return '--';
  if (n >= 1000) return n.toFixed(0);
  if (n >= 100) return n.toFixed(0);
  if (n >= 10) return n.toFixed(1);
  return n.toFixed(2);
}

export function fmtTca(seconds: number | null | undefined): string {
  if (seconds == null || !isFinite(seconds)) return '--:--:--';
  const sign = seconds < 0 ? '-' : '';
  let t = Math.abs(Math.round(seconds));
  const h = Math.floor(t / 3600); t -= h * 3600;
  const m = Math.floor(t / 60); const s = t - m * 60;
  const p = (x: number) => String(x).padStart(2, '0');
  return `${sign}${p(h)}:${p(m)}:${p(s)}`;
}

/** Risk state from the miss/threshold ratio. Geometry, not vibe (ADR-008). */
export function stateFromRatio(missKm: number, thresholdKm: number): RiskState {
  const r = missKm / thresholdKm;
  if (r <= 1) return 'critical';
  if (r <= 1.5) return 'warning';
  if (r <= 3) return 'advisory';
  return 'nominal';
}

export const STATE_LABEL: Record<RiskState, string> = {
  nominal: 'Nominal',
  advisory: 'Advisory',
  warning: 'Warning',
  critical: 'Critical',
};

/**
 * Coarse role from the object name. CelesTrak does not ship an object-type field
 * in GP data, so this is a naming heuristic (debris / rocket-body markers in the
 * catalog name). It drives only the resting color, never a risk decision.
 */
export function roleFromName(name: string): ObjectRole {
  const n = name.toUpperCase();
  if (n.includes('DEB') || n.includes('DEBRIS') || n.includes('FRAG')) return 'debris';
  if (n.includes('R/B') || n.includes('ROCKET') || n.includes('AKM') || n.includes('PKM')) return 'rocket-body';
  if (n.trim().length === 0 || n.startsWith('TBA') || n.startsWith('OBJECT')) return 'unknown';
  return 'payload';
}
