// chart.ts — the approach curve: separation (km) vs time over the window.
// This is the read operators want: a clean V says a real squeeze, a shallow
// trough says a glancing pass. Threshold line and TCA marker are drawn in.
// Returns an SVG string; colours come from the wrapper's --state variable.

import type { ApproachDetail } from './types';

export function approachChart(detail: ApproachDetail, thresholdKm: number): string {
  const W = 320, H = 150, padL = 38, padR = 8, padT = 10, padB = 22;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const pts = detail.series;
  if (pts.length < 2) return '<svg viewBox="0 0 320 150" role="img" aria-hidden="true"></svg>';

  const tMax = pts[pts.length - 1].tSec || 1;
  // Clamp the vertical scale to the decision-relevant band so the trough and the
  // threshold line are legible. Most of the window the objects are thousands of km
  // apart; plotting that range would bury the close approach. Values above clip.
  const sepMax = Math.max(thresholdKm * 5, detail.missKm * 3, 40);
  const x = (t: number) => padL + (t / tMax) * plotW;
  const y = (s: number) => padT + plotH - (Math.min(s, sepMax) / sepMax) * plotH;

  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(p.tSec).toFixed(1)} ${y(p.sepKm).toFixed(1)}`).join(' ');
  const thY = y(thresholdKm).toFixed(1);
  const tcaX = x(detail.tcaSeconds).toFixed(1);
  const tcaY = y(detail.missKm).toFixed(1);

  // y-axis ticks (0, threshold, sepMax)
  const ticks = [0, thresholdKm, sepMax].map((v) => {
    const yy = y(v).toFixed(1);
    return `<text x="2" y="${(+yy + 3).toFixed(1)}" class="ax">${v >= 100 ? v.toFixed(0) : v.toFixed(0)}</text><line class="grid" x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}"></line>`;
  }).join('');

  return `
  <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Separation versus time. Miss ${detail.missKm.toFixed(1)} kilometres at closest approach.">
    ${ticks}
    <line class="threshold" x1="${padL}" y1="${thY}" x2="${W - padR}" y2="${thY}"></line>
    <path class="curve" d="${path}"></path>
    <line class="tca" x1="${tcaX}" y1="${padT}" x2="${tcaX}" y2="${H - padB}"></line>
    <circle class="tca-dot" cx="${tcaX}" cy="${tcaY}" r="3.5"></circle>
    <text x="${padL}" y="${H - 6}" class="ax">now</text>
    <text x="${W - padR}" y="${H - 6}" class="ax" text-anchor="end">+${(tMax / 3600).toFixed(0)} h</text>
  </svg>`;
}
