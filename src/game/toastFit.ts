/**
 * NUM-88 (Kal's screenshot: "Ash: Whoa, evie! Not without a sword A[cut off]" ran off the right edge): the helper
 * whisper box must always sit fully on screen. Pure helpers (no DOM) so node tests can check them.
 */
/** Margin kept from every viewport edge, px. */
export const TOAST_MARGIN = 12;
/** Widest the box gets on a big screen, px (two short lines for a long tip). */
export const TOAST_MAX_W = 340;

/** Width cap for a viewport: never wider than the screen minus both margins. */
export function toastMaxWidth(viewportW: number): number {
  return Math.max(120, Math.min(TOAST_MAX_W, Math.floor(viewportW - TOAST_MARGIN * 2)));
}

/** How far (px) to slide a box already laid out at [left, right] so it stays inside [margin, vw - margin]. */
export function toastShiftX(left: number, right: number, viewportW: number, margin = TOAST_MARGIN): number {
  if (right > viewportW - margin) {
    const shift = viewportW - margin - right;
    // never push the left edge off the other side
    return Math.max(shift, margin - left);
  }
  if (left < margin) return margin - left;
  return 0;
}
