// caliper.ts — the Clearance Caliper as an SVG string, for the live console.
// Same geometry as the static ClearanceCaliper.astro: two jaws close on the
// predicted miss distance against a fixed threshold line. Geometry alone encodes
// danger, so it reads with no colour vision (ADR-008). Colour comes from the
// wrapper's --state variable; this returns only the inner markup.

export function caliperSvg(missKm: number, thresholdKm: number): string {
  const VB_W = 320, VB_H = 150;
  const cx = VB_W / 2, edgePad = 22;
  const maxHalf = cx - edgePad;
  const scaleMaxKm = Math.max(thresholdKm * 3, missKm, 0.001);
  const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
  const missHalf = clamp((missKm / scaleMaxKm) * maxHalf, 0, maxHalf);
  const thHalf = clamp((thresholdKm / scaleMaxKm) * maxHalf, 0, maxHalf);
  const leftTip = cx - missHalf, rightTip = cx + missHalf;
  const beamY = VB_H * 0.46;

  return `
  <svg class="caliper-svg" viewBox="0 0 ${VB_W} ${VB_H}" role="img" aria-hidden="true">
    <g class="cal-threshold">
      <line x1="${cx - thHalf}" y1="18" x2="${cx - thHalf}" y2="${VB_H - 34}"></line>
      <line x1="${cx + thHalf}" y1="18" x2="${cx + thHalf}" y2="${VB_H - 34}"></line>
    </g>
    <line class="cal-gap" x1="${leftTip}" y1="${beamY}" x2="${rightTip}" y2="${beamY}"></line>
    <path class="cal-jaw" d="M ${edgePad} ${beamY - 30} L ${edgePad} ${beamY + 30} M ${edgePad} ${beamY} L ${leftTip} ${beamY} L ${leftTip} ${beamY - 14} M ${leftTip} ${beamY} L ${leftTip} ${beamY + 14}"></path>
    <path class="cal-jaw" d="M ${VB_W - edgePad} ${beamY - 30} L ${VB_W - edgePad} ${beamY + 30} M ${VB_W - edgePad} ${beamY} L ${rightTip} ${beamY} L ${rightTip} ${beamY - 14} M ${rightTip} ${beamY} L ${rightTip} ${beamY + 14}"></path>
  </svg>`;
}
